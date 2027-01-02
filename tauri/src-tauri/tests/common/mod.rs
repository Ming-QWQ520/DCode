//! Mock DSH Host used by the gateway tests and the concurrency benchmark.

use std::time::Duration;

use dcode_tauri_lib::gateway::{parse_request_head, HeadStream};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};

pub async fn start_mock_host() -> String {
    let listener = TcpListener::bind("127.0.0.1:0").await.expect("bind mock host");
    let addr = listener.local_addr().expect("mock host addr");
    tokio::spawn(async move {
        loop {
            match listener.accept().await {
                Ok((stream, _)) => {
                    tokio::spawn(async move {
                        let _ = mock_connection(stream).await;
                    });
                }
                Err(_) => break,
            }
        }
    });
    addr.to_string()
}

async fn mock_connection(mut stream: TcpStream) -> std::io::Result<()> {
    let head_raw;
    let leftover;
    {
        let mut reader = HeadStream::new(&mut stream);
        head_raw = match reader.read_head().await? {
            Some(head) => head,
            None => return Ok(()),
        };
        leftover = reader.take_pending();
    }
    let head = match parse_request_head(&head_raw) {
        Some(head) => head,
        None => return Ok(()),
    };

    // The gateway is responsible for supplying both the session cookie and the renderer token.
    let cookie_ok = head
        .get("cookie")
        .map(|value| value.contains("dsh-auth-test"))
        .unwrap_or(false);
    let token_ok = head.get("x-dcode-renderer") == Some("testtoken");
    let origin_ok = head
        .get("origin")
        .map(|value| value.starts_with("http://127.0.0.1:"))
        .unwrap_or(false);
    if !(cookie_ok && token_ok && origin_ok) {
        let response =
            "HTTP/1.1 403 Forbidden\r\ncontent-length: 0\r\nconnection: close\r\n\r\n";
        stream.write_all(response.as_bytes()).await?;
        return stream.flush().await;
    }

    if head.is_websocket() {
        stream
            .write_all(
                b"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n",
            )
            .await?;
        if !leftover.is_empty() {
            stream.write_all(&leftover).await?;
        }
        stream.flush().await?;
        let mut buffer = [0u8; 8192];
        loop {
            let n = stream.read(&mut buffer).await?;
            if n == 0 {
                break;
            }
            stream.write_all(&buffer[..n]).await?;
            stream.flush().await?;
        }
        return Ok(());
    }

    if head.target.starts_with("/stream") {
        let (chunks, delay_ms) = stream_params(&head.target);
        stream
            .write_all(
                b"HTTP/1.1 200 OK\r\ncontent-type: text/event-stream\r\ntransfer-encoding: chunked\r\n\r\n",
            )
            .await?;
        for index in 0..chunks {
            if delay_ms > 0 {
                tokio::time::sleep(Duration::from_millis(delay_ms)).await;
            }
            let payload = format!("data: {index}\n\n");
            let chunk = format!("{:x}\r\n{}\r\n", payload.len(), payload);
            stream.write_all(chunk.as_bytes()).await?;
            stream.flush().await?;
        }
        stream.write_all(b"0\r\n\r\n").await?;
        return stream.flush().await;
    }

    if head.target.starts_with("/auth") {
        let response = "HTTP/1.1 303 See Other\r\nset-cookie: dsh-auth-test=1; Path=/; HttpOnly\r\nlocation: /\r\ncontent-length: 0\r\nconnection: close\r\n\r\n";
        stream.write_all(response.as_bytes()).await?;
        return stream.flush().await;
    }

    let response = "HTTP/1.1 200 OK\r\ncontent-length: 2\r\nconnection: close\r\n\r\nok";
    stream.write_all(response.as_bytes()).await?;
    stream.flush().await
}

fn stream_params(target: &str) -> (usize, u64) {
    let mut chunks = 10usize;
    let mut delay_ms = 5u64;
    if let Some(query) = target.split('?').nth(1) {
        for pair in query.split('&') {
            if let Some((key, value)) = pair.split_once('=') {
                match key {
                    "chunks" => chunks = value.parse().unwrap_or(chunks),
                    "delay" => delay_ms = value.parse().unwrap_or(delay_ms),
                    _ => {}
                }
            }
        }
    }
    (chunks, delay_ms)
}

/// Open a gateway WebSocket tunnel and complete the upgrade handshake.
pub async fn open_tunnel(addr: std::net::SocketAddr) -> std::io::Result<(TcpStream, Vec<u8>)> {
    let mut stream = TcpStream::connect(addr).await?;
    let request = "GET /ws HTTP/1.1\r\nhost: 127.0.0.1\r\norigin: http://127.0.0.1\r\nconnection: Upgrade\r\nupgrade: websocket\r\nsec-websocket-key: dGhlIHNhbXBsZSBub25jZQ==\r\nsec-websocket-version: 13\r\n\r\n";
    stream.write_all(request.as_bytes()).await?;
    stream.flush().await?;
    let mut reader = HeadStream::new(&mut stream);
    let head = reader
        .read_head()
        .await?
        .ok_or_else(|| std::io::Error::new(std::io::ErrorKind::UnexpectedEof, "no upgrade"))?;
    let pending = reader.take_pending();
    let text = String::from_utf8_lossy(&head);
    let is_upgrade = text.starts_with("HTTP/1.1 101");
    drop(reader);
    if !is_upgrade {
        return Err(std::io::Error::new(
            std::io::ErrorKind::InvalidData,
            format!("unexpected upgrade response: {}", text.lines().next().unwrap_or("")),
        ));
    }
    Ok((stream, pending))
}

/// Read exactly `n` bytes from a tunnel, counting already-buffered bytes.
pub async fn read_exact_stream(
    stream: &mut TcpStream,
    pending: &mut Vec<u8>,
    n: usize,
) -> std::io::Result<Vec<u8>> {
    let mut out = Vec::with_capacity(n);
    while out.len() < n {
        if !pending.is_empty() {
            let take = pending.len().min(n - out.len());
            out.extend_from_slice(&pending[..take]);
            pending.drain(..take);
            continue;
        }
        let mut buffer = [0u8; 4096];
        let read = stream.read(&mut buffer).await?;
        if read == 0 {
            return Err(std::io::Error::new(
                std::io::ErrorKind::UnexpectedEof,
                "tunnel closed",
            ));
        }
        pending.extend_from_slice(&buffer[..read]);
    }
    Ok(out)
}

/// One complete GET /stream?chunks=..&delay=.. through the gateway.
pub async fn fetch_stream(origin: &str, chunks: usize, delay_ms: u64) -> std::io::Result<String> {
    let addr = origin.trim_start_matches("http://").to_string();
    let mut stream = TcpStream::connect(&addr).await?;
    let request = format!(
        "GET /stream?chunks={chunks}&delay={delay_ms} HTTP/1.1\r\nhost: {addr}\r\nconnection: close\r\n\r\n"
    );
    stream.write_all(request.as_bytes()).await?;
    stream.flush().await?;
    let mut raw = Vec::new();
    stream.read_to_end(&mut raw).await?;
    let text = String::from_utf8_lossy(&raw).to_string();
    if !text.starts_with("HTTP/1.1 200") {
        return Err(std::io::Error::new(
            std::io::ErrorKind::InvalidData,
            format!("unexpected status: {}", text.lines().next().unwrap_or("")),
        ));
    }
    Ok(text)
}
