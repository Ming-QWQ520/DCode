//! Concurrent loopback gateway between the Tauri webview and the DCode Host.
//!
//! The webview loads every document from this loopback server. Each accepted connection is
//! served by its own Tokio task; there is no shared lock held across an await, so any number of
//! conversations (WebSocket tunnels and streamed HTTP responses) can run in parallel without
//! blocking or deadlocking each other. The gateway is the only place that knows the Host's
//! session cookie and the native renderer capability token.

use std::collections::HashMap;
use std::io;
use std::net::SocketAddr;
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::watch;

/// Fixed upstream credentials and authority for one Host generation.
#[derive(Clone, Debug)]
pub struct GatewayConfig {
    /// `127.0.0.1:<port>` of the owned Host web carrier.
    pub host_authority: String,
    /// Host-issued `dsh-auth-*` cookie value.
    pub cookie: String,
    /// Per-generation renderer capability sent as `x-dcode-renderer`.
    pub token: String,
}

impl GatewayConfig {
    pub fn host_origin(&self) -> String {
        format!("http://{}", self.host_authority)
    }
}

/// Live counters for concurrent conversation traffic through the gateway.
#[derive(Default, Debug)]
pub struct ConversationStats {
    pub active: AtomicUsize,
    pub total: AtomicU64,
    pub cancelled: AtomicU64,
    pub completed: AtomicU64,
}

impl ConversationStats {
    pub fn snapshot(&self) -> serde_json::Value {
        serde_json::json!({
            "active": self.active.load(Ordering::Relaxed),
            "total": self.total.load(Ordering::Relaxed),
            "cancelled": self.cancelled.load(Ordering::Relaxed),
            "completed": self.completed.load(Ordering::Relaxed),
        })
    }
}

/// One active conversation tunnel.
#[derive(Clone, Debug, Serialize)]
pub struct ConversationInfo {
    pub id: u64,
    pub kind: String,
    pub path: String,
    pub started_ms: u64,
}

struct Entry {
    info: ConversationInfo,
    cancel: watch::Sender<bool>,
}

/// Registry of active long-lived conversation tunnels.
///
/// The mutex is only ever held for a HashMap insert/remove/look-up; it is never held across an
/// await. Cancellation is a `watch` signal delivered without blocking the cancelling task.
pub struct Registry {
    next_id: AtomicU64,
    entries: Mutex<HashMap<u64, Entry>>,
}

impl Default for Registry {
    fn default() -> Self {
        Self::new()
    }
}

impl Registry {
    pub fn new() -> Self {
        Self {
            next_id: AtomicU64::new(1),
            entries: Mutex::new(HashMap::new()),
        }
    }

    pub fn register(&self, kind: &str, path: String) -> (u64, watch::Receiver<bool>) {
        let id = self.next_id.fetch_add(1, Ordering::Relaxed);
        let (tx, rx) = watch::channel(false);
        let started_ms = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        let info = ConversationInfo {
            id,
            kind: kind.to_string(),
            path,
            started_ms,
        };
        let mut guard = self.entries.lock().unwrap_or_else(|e| e.into_inner());
        guard.insert(id, Entry { info, cancel: tx });
        (id, rx)
    }

    pub fn unregister(&self, id: u64) {
        let mut guard = self.entries.lock().unwrap_or_else(|e| e.into_inner());
        guard.remove(&id);
    }

    /// Ask one conversation to stop. Returns false when it is already gone.
    pub fn cancel(&self, id: u64) -> bool {
        let guard = self.entries.lock().unwrap_or_else(|e| e.into_inner());
        match guard.get(&id) {
            Some(entry) => entry.cancel.send(true).is_ok(),
            None => false,
        }
    }

    pub fn cancel_all(&self) {
        let guard = self.entries.lock().unwrap_or_else(|e| e.into_inner());
        for entry in guard.values() {
            let _ = entry.cancel.send(true);
        }
    }

    pub fn list(&self) -> Vec<ConversationInfo> {
        let guard = self.entries.lock().unwrap_or_else(|e| e.into_inner());
        let mut list: Vec<ConversationInfo> = guard.values().map(|e| e.info.clone()).collect();
        list.sort_by_key(|c| c.id);
        list
    }

    pub fn active_count(&self) -> usize {
        self.entries.lock().unwrap_or_else(|e| e.into_inner()).len()
    }
}

/// A running gateway; dropping the frontend state without shutdown leaves the listener until
/// the process exits, so callers call [`Gateway::shutdown`] before replacing a Host generation.
pub struct Gateway {
    pub addr: SocketAddr,
    pub config: Arc<GatewayConfig>,
    pub stats: Arc<ConversationStats>,
    pub registry: Arc<Registry>,
    shutdown: watch::Sender<bool>,
}

impl Gateway {
    pub fn origin(&self) -> String {
        format!("http://{}", self.addr)
    }

    pub fn shutdown(&self) {
        let _ = self.shutdown.send(true);
    }

    /// Bind `bind` (use port 0 for an ephemeral loopback port) and start accepting connections.
    pub async fn start(
        bind: SocketAddr,
        config: GatewayConfig,
        stats: Arc<ConversationStats>,
        registry: Arc<Registry>,
    ) -> io::Result<Gateway> {
        let listener = TcpListener::bind(bind).await?;
        let addr = listener.local_addr()?;
        let (tx, mut rx) = watch::channel(false);
        let config = Arc::new(config);
        let stats_loop = stats.clone();
        let registry_loop = registry.clone();
        let config_loop = config.clone();
        tokio::spawn(async move {
            loop {
                tokio::select! {
                    _ = rx.changed() => break,
                    accepted = listener.accept() => {
                        match accepted {
                            Ok((stream, _peer)) => {
                                let _ = stream.set_nodelay(true);
                                let config = config_loop.clone();
                                let stats = stats_loop.clone();
                                let registry = registry_loop.clone();
                                tokio::spawn(async move {
                                    let _ = handle_connection(stream, config, stats, registry).await;
                                });
                            }
                            Err(_) => tokio::time::sleep(Duration::from_millis(20)).await,
                        }
                    }
                }
            }
        });
        Ok(Gateway {
            addr,
            config,
            stats,
            registry,
            shutdown: tx,
        })
    }
}

fn io_invalid(message: &str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, message.to_string())
}

/// Buffered HTTP head reader that never loses bytes read past the head terminator.
pub struct HeadStream<S> {
    inner: S,
    pending: Vec<u8>,
    max_head: usize,
}

impl<S: AsyncRead + Unpin> HeadStream<S> {
    pub fn new(inner: S) -> Self {
        Self {
            inner,
            pending: Vec::new(),
            max_head: 128 * 1024,
        }
    }

    pub fn with_pending(inner: S, pending: Vec<u8>) -> Self {
        Self {
            inner,
            pending,
            max_head: 128 * 1024,
        }
    }

    /// Read one CRLFCRLF-terminated HTTP head. `None` means a clean EOF before any byte.
    pub async fn read_head(&mut self) -> io::Result<Option<Vec<u8>>> {
        loop {
            if let Some(pos) = find_subsequence(&self.pending, b"\r\n\r\n") {
                let end = pos + 4;
                let head = self.pending[..end].to_vec();
                self.pending.drain(..end);
                return Ok(Some(head));
            }
            if self.pending.len() > self.max_head {
                return Err(io_invalid("HTTP head too large"));
            }
            let mut tmp = [0u8; 8192];
            let n = self.inner.read(&mut tmp).await?;
            if n == 0 {
                if self.pending.is_empty() {
                    return Ok(None);
                }
                return Err(io::Error::new(
                    io::ErrorKind::UnexpectedEof,
                    "truncated HTTP head",
                ));
            }
            self.pending.extend_from_slice(&tmp[..n]);
        }
    }

    /// Read one LF-terminated line including its terminator. Empty on EOF.
    pub async fn read_line(&mut self) -> io::Result<Vec<u8>> {
        loop {
            if let Some(pos) = self.pending.iter().position(|b| *b == b'\n') {
                let line = self.pending[..=pos].to_vec();
                self.pending.drain(..=pos);
                return Ok(line);
            }
            if self.pending.len() > self.max_head {
                return Err(io_invalid("HTTP line too large"));
            }
            let mut tmp = [0u8; 4096];
            let n = self.inner.read(&mut tmp).await?;
            if n == 0 {
                let rest = std::mem::take(&mut self.pending);
                return Ok(rest);
            }
            self.pending.extend_from_slice(&tmp[..n]);
        }
    }

    /// Take every byte already read past the last consumed boundary.
    pub fn take_pending(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.pending)
    }

    /// Borrow any unread buffered bytes.
    pub fn pending(&self) -> &[u8] {
        &self.pending
    }

    /// Read up to `max` bytes, preferring buffered bytes.
    pub async fn read_some(&mut self, max: usize) -> io::Result<Vec<u8>> {
        if !self.pending.is_empty() {
            let take = self.pending.len().min(max);
            let out = self.pending[..take].to_vec();
            self.pending.drain(..take);
            return Ok(out);
        }
        let mut tmp = vec![0u8; max.max(1)];
        let n = self.inner.read(&mut tmp).await?;
        tmp.truncate(n);
        Ok(tmp)
    }
}

fn find_subsequence(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    if needle.is_empty() || haystack.len() < needle.len() {
        return None;
    }
    haystack.windows(needle.len()).position(|w| w == needle)
}

/// One parsed HTTP/1.x request head.
pub struct HttpHead {
    pub method: String,
    pub target: String,
    pub headers: Vec<(String, String)>,
}

impl HttpHead {
    pub fn get(&self, name: &str) -> Option<&str> {
        self.headers
            .iter()
            .find(|(key, _)| key == name)
            .map(|(_, value)| value.as_str())
    }

    pub fn is_websocket(&self) -> bool {
        self.get("upgrade")
            .map(|v| v.to_ascii_lowercase().contains("websocket"))
            .unwrap_or(false)
    }
}

pub fn parse_request_head(raw: &[u8]) -> Option<HttpHead> {
    let text = String::from_utf8_lossy(raw);
    let mut lines = text.split("\r\n");
    let first = lines.next()?;
    let mut parts = first.split_whitespace();
    let method = parts.next()?.to_string();
    let target = parts.next()?.to_string();
    let headers = parse_header_lines(lines);
    Some(HttpHead {
        method,
        target,
        headers,
    })
}

fn parse_header_lines<'a>(lines: impl Iterator<Item = &'a str>) -> Vec<(String, String)> {
    let mut headers = Vec::new();
    for line in lines {
        if line.is_empty() {
            break;
        }
        if let Some((name, value)) = line.split_once(':') {
            headers.push((name.trim().to_ascii_lowercase(), value.trim().to_string()));
        }
    }
    headers
}

enum BodyKind {
    None,
    Length(u64),
    Chunked,
}

fn request_body_kind(head: &HttpHead) -> BodyKind {
    if let Some(te) = head.get("transfer-encoding") {
        if te.to_ascii_lowercase().contains("chunked") {
            return BodyKind::Chunked;
        }
    }
    if let Some(cl) = head.get("content-length") {
        if let Ok(n) = cl.trim().parse::<u64>() {
            return BodyKind::Length(n);
        }
    }
    BodyKind::None
}

/// Build the upstream request head, replacing Host/Origin/Cookie and adding the renderer token.
fn upstream_head(head: &HttpHead, config: &GatewayConfig, force_close: bool) -> String {
    let mut out = String::new();
    out.push_str(&format!("{} {} HTTP/1.1\r\n", head.method, head.target));
    for (name, value) in &head.headers {
        let skip = matches!(
            name.as_str(),
            "host"
                | "origin"
                | "cookie"
                | "x-dcode-renderer"
                | "sec-fetch-site"
                | "keep-alive"
                | "proxy-connection"
                | "expect"
        ) || (force_close && (name == "connection" || name == "upgrade"));
        if skip {
            continue;
        }
        out.push_str(&format!("{}: {}\r\n", name, value));
    }
    out.push_str(&format!("host: {}\r\n", config.host_authority));
    out.push_str(&format!("origin: {}\r\n", config.host_origin()));
    out.push_str(&format!("cookie: {}\r\n", config.cookie));
    out.push_str(&format!("x-dcode-renderer: {}\r\n", config.token));
    out.push_str("sec-fetch-site: same-origin\r\n");
    if force_close {
        out.push_str("connection: close\r\n");
    }
    out.push_str("\r\n");
    out
}

async fn handle_connection(
    mut client: TcpStream,
    config: Arc<GatewayConfig>,
    stats: Arc<ConversationStats>,
    registry: Arc<Registry>,
) -> io::Result<()> {
    let mut reader = HeadStream::new(&mut client);
    let head_raw = match reader.read_head().await? {
        Some(head) => head,
        None => return Ok(()),
    };
    let leftover = std::mem::take(&mut reader.pending);
    drop(reader);

    let head = match parse_request_head(&head_raw) {
        Some(head) => head,
        None => {
            write_simple(&mut client, 400, "Bad Request", "invalid request").await?;
            return Ok(());
        }
    };
    if head.is_websocket() {
        handle_websocket(client, head, leftover, config, stats, registry).await
    } else {
        handle_http(client, head, leftover, config, stats).await
    }
}

async fn handle_websocket(
    mut client: TcpStream,
    head: HttpHead,
    leftover: Vec<u8>,
    config: Arc<GatewayConfig>,
    stats: Arc<ConversationStats>,
    registry: Arc<Registry>,
) -> io::Result<()> {
    let mut upstream = TcpStream::connect(&config.host_authority).await?;
    let _ = upstream.set_nodelay(true);
    upstream
        .write_all(upstream_head(&head, &config, false).as_bytes())
        .await?;
    if !leftover.is_empty() {
        upstream.write_all(&leftover).await?;
    }
    upstream.flush().await?;

    let (id, mut cancel) = registry.register("websocket", head.target.clone());
    stats.active.fetch_add(1, Ordering::Relaxed);
    stats.total.fetch_add(1, Ordering::Relaxed);

    let result: io::Result<()> = tokio::select! {
        copied = tokio::io::copy_bidirectional(&mut client, &mut upstream) => {
            let outcome = copied.map(|_| ());
            if outcome.is_ok() {
                stats.completed.fetch_add(1, Ordering::Relaxed);
            }
            outcome
        }
        _ = wait_cancel(&mut cancel) => {
            stats.cancelled.fetch_add(1, Ordering::Relaxed);
            Ok(())
        }
    };
    registry.unregister(id);
    stats.active.fetch_sub(1, Ordering::Relaxed);
    let _ = client.shutdown().await;
    let _ = upstream.shutdown().await;
    result
}

async fn wait_cancel(rx: &mut watch::Receiver<bool>) {
    if *rx.borrow() {
        return;
    }
    let _ = rx.changed().await;
}

async fn handle_http(
    mut client: TcpStream,
    head: HttpHead,
    leftover: Vec<u8>,
    config: Arc<GatewayConfig>,
    stats: Arc<ConversationStats>,
) -> io::Result<()> {
    let mut upstream = match TcpStream::connect(&config.host_authority).await {
        Ok(stream) => stream,
        Err(error) => {
            write_simple(&mut client, 502, "Bad Gateway", &format!("Host unavailable: {error}")).await?;
            return Ok(());
        }
    };
    let _ = upstream.set_nodelay(true);
    let body_kind = request_body_kind(&head);

    let expects_continue = head
        .get("expect")
        .map(|v| v.eq_ignore_ascii_case("100-continue"))
        .unwrap_or(false);
    if expects_continue && !matches!(body_kind, BodyKind::None) {
        client.write_all(b"HTTP/1.1 100 Continue\r\n\r\n").await?;
    }

    upstream
        .write_all(upstream_head(&head, &config, true).as_bytes())
        .await?;

    {
        let mut source = HeadStream::with_pending(&mut client, leftover);
        forward_request_body(&mut source, &mut upstream, body_kind).await?;
    }
    let _ = upstream.flush().await;

    let mut up = HeadStream::new(upstream);
    let response_head = match up.read_head().await? {
        Some(head) => head,
        None => {
            write_simple(&mut client, 502, "Bad Gateway", "Host closed without a response").await?;
            return Ok(());
        }
    };
    let (status, response_headers) = parse_response_head(&response_head)
        .ok_or_else(|| io_invalid("invalid response head from Host"))?;
    let response_kind = response_body_kind(&status, &response_headers, &head.method);
    let rewritten = rewrite_response_head(&response_head);

    client.write_all(rewritten.as_bytes()).await?;
    pump_response_body(&mut up, &mut client, response_kind).await?;
    let _ = client.flush().await;
    let _ = client.shutdown().await;
    stats.completed.fetch_add(1, Ordering::Relaxed);
    Ok(())
}

fn parse_response_head(raw: &[u8]) -> Option<(u16, Vec<(String, String)>)> {
    let text = String::from_utf8_lossy(raw);
    let mut lines = text.split("\r\n");
    let status_line = lines.next()?;
    let status = status_line.split_whitespace().nth(1)?.parse::<u16>().ok()?;
    let headers = parse_header_lines(lines);
    Some((status, headers))
}

fn rewrite_response_head(raw: &[u8]) -> String {
    let text = String::from_utf8_lossy(raw);
    let mut out = String::new();
    let mut lines = text.split("\r\n");
    if let Some(status_line) = lines.next() {
        out.push_str(status_line);
        out.push_str("\r\n");
    }
    for line in lines {
        if line.is_empty() {
            break;
        }
        if let Some((name, value)) = line.split_once(':') {
            let lower = name.trim().to_ascii_lowercase();
            if matches!(lower.as_str(), "connection" | "keep-alive" | "proxy-connection") {
                continue;
            }
            out.push_str(&format!("{}: {}\r\n", name.trim(), value.trim()));
        }
    }
    out.push_str("connection: close\r\n\r\n");
    out
}

enum ResponseBody {
    None,
    Length(u64),
    Chunked,
    UntilEof,
}

fn response_body_kind(status: &u16, headers: &[(String, String)], method: &str) -> ResponseBody {
    if method.eq_ignore_ascii_case("HEAD") || *status == 204 || *status == 304 || *status < 200 {
        return ResponseBody::None;
    }
    let find = |name: &str| {
        headers
            .iter()
            .find(|(key, _)| key == name)
            .map(|(_, value)| value.as_str())
    };
    if let Some(te) = find("transfer-encoding") {
        if te.to_ascii_lowercase().contains("chunked") {
            return ResponseBody::Chunked;
        }
    }
    if let Some(cl) = find("content-length") {
        if let Ok(n) = cl.trim().parse::<u64>() {
            return ResponseBody::Length(n);
        }
    }
    ResponseBody::UntilEof
}

async fn forward_request_body<S: AsyncRead + Unpin>(
    source: &mut HeadStream<S>,
    upstream: &mut TcpStream,
    kind: BodyKind,
) -> io::Result<()> {
    match kind {
        BodyKind::None => Ok(()),
        BodyKind::Length(mut remaining) => {
            while remaining > 0 {
                let want = remaining.min(16 * 1024) as usize;
                let chunk = source.read_some(want).await?;
                if chunk.is_empty() {
                    return Err(io::Error::new(
                        io::ErrorKind::UnexpectedEof,
                        "request body truncated",
                    ));
                }
                upstream.write_all(&chunk).await?;
                remaining -= chunk.len() as u64;
            }
            Ok(())
        }
        BodyKind::Chunked => {
            loop {
                let line = source.read_line().await?;
                if line.is_empty() {
                    return Err(io::Error::new(
                        io::ErrorKind::UnexpectedEof,
                        "chunked request body truncated",
                    ));
                }
                upstream.write_all(&line).await?;
                let size = parse_chunk_size(&line)?;
                if size == 0 {
                    copy_trailers(source, upstream).await?;
                    break;
                }
                copy_exact(source, upstream, size).await?;
                let terminator = read_exact_bytes(source, 2).await?;
                upstream.write_all(&terminator).await?;
            }
            Ok(())
        }
    }
}

fn parse_chunk_size(line: &[u8]) -> io::Result<u64> {
    let text = String::from_utf8_lossy(line);
    let size_text = text.trim().split(';').next().unwrap_or("").trim();
    u64::from_str_radix(size_text, 16).map_err(|_| io_invalid("invalid chunk size"))
}

async fn copy_trailers<S: AsyncRead + Unpin, W: AsyncWrite + Unpin>(
    source: &mut HeadStream<S>,
    out: &mut W,
) -> io::Result<()> {
    loop {
        let line = source.read_line().await?;
        if line.is_empty() {
            break;
        }
        out.write_all(&line).await?;
        let text = String::from_utf8_lossy(&line);
        if text == "\r\n" || text == "\n" {
            break;
        }
    }
    Ok(())
}

async fn copy_exact<S: AsyncRead + Unpin, W: AsyncWrite + Unpin>(
    source: &mut HeadStream<S>,
    out: &mut W,
    n: u64,
) -> io::Result<()> {
    let mut remaining = n;
    while remaining > 0 {
        let want = remaining.min(16 * 1024) as usize;
        let chunk = source.read_some(want).await?;
        if chunk.is_empty() {
            return Err(io::Error::new(
                io::ErrorKind::UnexpectedEof,
                "body truncated",
            ));
        }
        out.write_all(&chunk).await?;
        remaining -= chunk.len() as u64;
    }
    Ok(())
}

async fn read_exact_bytes<S: AsyncRead + Unpin>(
    source: &mut HeadStream<S>,
    n: usize,
) -> io::Result<Vec<u8>> {
    let mut out = Vec::with_capacity(n);
    while out.len() < n {
        let chunk = source.read_some(n - out.len()).await?;
        if chunk.is_empty() {
            return Err(io::Error::new(
                io::ErrorKind::UnexpectedEof,
                "body truncated",
            ));
        }
        out.extend_from_slice(&chunk);
    }
    Ok(out)
}

async fn pump_response_body<S: AsyncRead + Unpin>(
    source: &mut HeadStream<S>,
    client: &mut TcpStream,
    kind: ResponseBody,
) -> io::Result<()> {
    match kind {
        ResponseBody::None => Ok(()),
        ResponseBody::Length(n) => copy_exact(source, client, n).await,
        ResponseBody::Chunked => {
            loop {
                let line = source.read_line().await?;
                if line.is_empty() {
                    break;
                }
                client.write_all(&line).await?;
                let size = parse_chunk_size(&line)?;
                if size == 0 {
                    copy_trailers(source, client).await?;
                    break;
                }
                copy_exact(source, client, size).await?;
                let terminator = read_exact_bytes(source, 2).await?;
                client.write_all(&terminator).await?;
                client.flush().await?;
            }
            Ok(())
        }
        ResponseBody::UntilEof => {
            loop {
                let chunk = source.read_some(16 * 1024).await?;
                if chunk.is_empty() {
                    break;
                }
                client.write_all(&chunk).await?;
                client.flush().await?;
            }
            Ok(())
        }
    }
}

async fn write_simple(
    stream: &mut TcpStream,
    status: u16,
    reason: &str,
    message: &str,
) -> io::Result<()> {
    let body = message.as_bytes();
    let head = format!(
        "HTTP/1.1 {status} {reason}\r\ncontent-type: text/plain; charset=utf-8\r\ncontent-length: {}\r\nconnection: close\r\n\r\n",
        body.len()
    );
    stream.write_all(head.as_bytes()).await?;
    stream.write_all(body).await?;
    stream.flush().await
}

/// Send one authenticated HTTP/1.1 GET to the Host and return its head plus a buffered reader on
/// the connection. Used for the one-time cookie exchange during Host startup.
pub async fn host_get_head(
    authority: &str,
    path_and_query: &str,
    native_token: &str,
) -> io::Result<(u16, Vec<(String, String)>)> {
    let mut stream = TcpStream::connect(authority).await?;
    let request = format!(
        "GET {path_and_query} HTTP/1.1\r\nhost: {authority}\r\nx-dcode-renderer: {native_token}\r\nconnection: close\r\n\r\n"
    );
    stream.write_all(request.as_bytes()).await?;
    stream.flush().await?;
    let mut reader = HeadStream::new(stream);
    let head = reader
        .read_head()
        .await?
        .ok_or_else(|| io_invalid("Host closed during authentication"))?;
    let (status, headers) =
        parse_response_head(&head).ok_or_else(|| io_invalid("invalid authentication response"))?;
    Ok((status, headers))
}
