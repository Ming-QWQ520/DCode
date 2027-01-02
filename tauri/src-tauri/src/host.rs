//! Node Host supervision over a stdio bridge.
//!
//! The shared DCode Host entry speaks Node's IPC channel (`process.send`). The bundled
//! `host-shim.mjs` forks that entry with a real IPC channel and relays messages as NDJSON on its
//! own stdio, so the Rust shell can own the process without changing the shared Host code.

use std::collections::HashMap;
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use rand::RngCore;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, ChildStdin, Command};
use tokio::sync::{mpsc, oneshot, Mutex as AsyncMutex};

pub struct ReadyInfo {
    pub url: String,
    pub injections: serde_json::Value,
}

pub struct HostOptions {
    pub node: PathBuf,
    pub shim: PathBuf,
    pub host_entry: PathBuf,
    pub payload_dir: PathBuf,
    pub profile_dir: PathBuf,
    pub primary_runtime: PathBuf,
    pub home: PathBuf,
    pub token: String,
    pub preferences_json: String,
}

pub struct HostHandle {
    child: AsyncMutex<Child>,
    stdin: AsyncMutex<ChildStdin>,
    pending: Arc<Mutex<HashMap<u64, oneshot::Sender<serde_json::Value>>>>,
    next_request: AtomicU64,
}

/// 32 random bytes, base64url without padding: the 43-character token the Host validates.
pub fn random_token() -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut bytes = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut bytes);
    let mut out = String::with_capacity(43);
    let mut buffer: u32 = 0;
    let mut bits: u32 = 0;
    for byte in bytes {
        buffer = (buffer << 8) | u32::from(byte);
        bits += 8;
        while bits >= 6 {
            bits -= 6;
            let index = ((buffer >> bits) & 0x3f) as usize;
            out.push(ALPHABET[index] as char);
        }
    }
    if bits > 0 {
        let index = ((buffer << (6 - bits)) & 0x3f) as usize;
        out.push(ALPHABET[index] as char);
    }
    out
}

/// Spawn the Host through the stdio shim and wait for its `ready` message.
pub async fn launch_host(
    options: HostOptions,
    logs: Option<mpsc::UnboundedSender<String>>,
) -> Result<(Arc<HostHandle>, ReadyInfo), String> {
    let mut command = Command::new(&options.node);
    command
        .arg(&options.shim)
        .arg(&options.host_entry)
        .arg(&options.payload_dir)
        .arg(&options.profile_dir)
        .arg(&options.primary_runtime)
        .current_dir(&options.profile_dir)
        .env("DSH_HOME", &options.home)
        .env("DCODE_NATIVE_TOKEN", &options.token)
        .env("DCODE_PREFERENCES", &options.preferences_json)
        .env("DCODE_TRUSTED_HOSTS", "[]")
        .env("DSH_TELEMETRY_DISABLED", "1")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);

    let mut child = command
        .spawn()
        .map_err(|error| format!("failed to spawn Host ({}): {error}", options.node.display()))?;
    let stdin = child.stdin.take().ok_or("Host stdin is unavailable")?;
    let stdout = child.stdout.take().ok_or("Host stdout is unavailable")?;
    let stderr = child.stderr.take();

    let pending: Arc<Mutex<HashMap<u64, oneshot::Sender<serde_json::Value>>>> =
        Arc::new(Mutex::new(HashMap::new()));
    let (ready_tx, ready_rx) = oneshot::channel::<Result<ReadyInfo, String>>();
    let pending_reader = pending.clone();
    let logs_stdout = logs.clone();

    tokio::spawn(async move {
        let mut lines = BufReader::new(stdout).lines();
        let mut ready_tx = Some(ready_tx);
        while let Ok(Some(line)) = lines.next_line().await {
            if let Some(payload) = line.strip_prefix("DCODEIPC ") {
                let value: serde_json::Value = match serde_json::from_str(payload) {
                    Ok(value) => value,
                    Err(_) => continue,
                };
                let kind = value.get("type").and_then(|t| t.as_str()).unwrap_or("");
                match kind {
                    "ready" => {
                        let info = ReadyInfo {
                            url: value
                                .get("url")
                                .and_then(|u| u.as_str())
                                .unwrap_or("")
                                .to_string(),
                            injections: value
                                .get("injections")
                                .cloned()
                                .unwrap_or(serde_json::Value::Array(Vec::new())),
                        };
                        if let Some(tx) = ready_tx.take() {
                            let _ = tx.send(Ok(info));
                        }
                    }
                    "fatal" => {
                        let message = value
                            .get("message")
                            .and_then(|m| m.as_str())
                            .unwrap_or("Host failed to start")
                            .to_string();
                        if let Some(log) = &logs_stdout {
                            let _ = log.send(format!("Host fatal: {message}"));
                        }
                        if let Some(tx) = ready_tx.take() {
                            let _ = tx.send(Err(message));
                        }
                    }
                    "injections" | "logging-config" | "browser-access" | "startup-entries" => {
                        if let Some(id) = value.get("requestId").and_then(|r| r.as_u64()) {
                            let sender = pending_reader
                                .lock()
                                .unwrap_or_else(|e| e.into_inner())
                                .remove(&id);
                            if let Some(sender) = sender {
                                let _ = sender.send(value);
                            }
                        }
                    }
                    "shutdown-complete" => {
                        if let Some(log) = &logs_stdout {
                            let _ = log.send("Host shutdown complete".to_string());
                        }
                    }
                    _ => {
                        // Observational messages (memory, platform session, operations) are logged
                        // when developer logging is enabled; they never block startup.
                    }
                }
            } else if !line.is_empty() {
                if let Some(log) = &logs_stdout {
                    let _ = log.send(line);
                }
            }
        }
        if let Some(tx) = ready_tx.take() {
            let _ = tx.send(Err("Host exited before it became ready".to_string()));
        }
    });

    if let Some(stderr) = stderr {
        let logs_stderr = logs.clone();
        tokio::spawn(async move {
            let mut lines = BufReader::new(stderr).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                if let Some(log) = &logs_stderr {
                    let _ = log.send(line);
                }
            }
        });
    }

    let ready = match tokio::time::timeout(Duration::from_secs(180), ready_rx).await {
        Ok(Ok(Ok(info))) => info,
        Ok(Ok(Err(error))) => {
            let _ = child.kill().await;
            return Err(error);
        }
        Ok(Err(_)) => {
            let _ = child.kill().await;
            return Err("Host channel closed before ready".to_string());
        }
        Err(_) => {
            let _ = child.kill().await;
            return Err("Host startup timed out after 180 seconds".to_string());
        }
    };

    let handle = Arc::new(HostHandle {
        child: AsyncMutex::new(child),
        stdin: AsyncMutex::new(stdin),
        pending,
        next_request: AtomicU64::new(1),
    });
    Ok((handle, ready))
}

impl HostHandle {
    /// Send one control request and wait for the matching response.
    pub async fn rpc(
        &self,
        mut message: serde_json::Value,
        timeout: Duration,
    ) -> Result<serde_json::Value, String> {
        let id = self.next_request.fetch_add(1, Ordering::Relaxed);
        let object = message
            .as_object_mut()
            .ok_or_else(|| "invalid Host request".to_string())?;
        object.insert("requestId".to_string(), serde_json::json!(id));
        let (sender, receiver) = oneshot::channel();
        {
            let mut pending = self.pending.lock().unwrap_or_else(|e| e.into_inner());
            pending.insert(id, sender);
        }
        let line = format!("{}\n", message);
        {
            let mut stdin = self.stdin.lock().await;
            if let Err(error) = stdin.write_all(line.as_bytes()).await {
                let mut pending = self.pending.lock().unwrap_or_else(|e| e.into_inner());
                pending.remove(&id);
                return Err(format!("Host stdin write failed: {error}"));
            }
            let _ = stdin.flush().await;
        }
        match tokio::time::timeout(timeout, receiver).await {
            Ok(Ok(value)) => Ok(value),
            Ok(Err(_)) => Err("Host channel closed".to_string()),
            Err(_) => {
                let mut pending = self.pending.lock().unwrap_or_else(|e| e.into_inner());
                pending.remove(&id);
                Err("Host request timed out".to_string())
            }
        }
    }

    /// Ask the running Host for the current Web boot injection table.
    pub async fn collect_injections(&self) -> Result<serde_json::Value, String> {
        let value = self
            .rpc(serde_json::json!({ "type": "injections" }), Duration::from_secs(10))
            .await?;
        match value.get("injections") {
            Some(injections) if !injections.is_null() => Ok(injections.clone()),
            _ => Err(value
                .get("error")
                .and_then(|e| e.as_str())
                .unwrap_or("Host returned no injections")
                .to_string()),
        }
    }

    /// Ask the Host to stop gracefully, then make sure the process is gone.
    pub async fn shutdown(&self) {
        let line = "{\"type\":\"shutdown\"}\n";
        let _ = tokio::time::timeout(Duration::from_secs(3), async {
            let mut stdin = self.stdin.lock().await;
            let _ = stdin.write_all(line.as_bytes()).await;
            let _ = stdin.flush().await;
        })
        .await;
        let _ = tokio::time::timeout(Duration::from_secs(5), async {
            let mut child = self.child.lock().await;
            let _ = child.wait().await;
        })
        .await;
        let mut child = self.child.lock().await;
        let _ = child.kill().await;
    }
}

/// Exchange the Host's authenticated launch URL for the authority-bound browser cookie.
pub async fn exchange_cookie(
    auth_url: &str,
    native_token: &str,
) -> Result<(String, String), String> {
    let parsed = url::Url::parse(auth_url).map_err(|e| format!("invalid Host URL: {e}"))?;
    let host = parsed.host_str().ok_or("Host URL has no host")?;
    let port = parsed
        .port_or_known_default()
        .ok_or("Host URL has no port")?;
    let authority = format!("{host}:{port}");
    let path = match parsed.query() {
        Some(query) => format!("{}?{query}", parsed.path()),
        None => parsed.path().to_string(),
    };
    let (status, headers) = crate::gateway::host_get_head(&authority, &path, native_token)
        .await
        .map_err(|e| format!("Host authentication request failed: {e}"))?;
    if status != 303 {
        return Err(format!("Host authentication failed with status {status}"));
    }
    let cookie_header = headers
        .iter()
        .find(|(name, _)| name == "set-cookie")
        .map(|(_, value)| value.clone())
        .ok_or("Host authentication returned no cookie")?;
    let cookie = cookie_header
        .split(';')
        .next()
        .unwrap_or("")
        .trim()
        .to_string();
    if cookie.is_empty() {
        return Err("Host authentication returned an empty cookie".to_string());
    }
    Ok((authority, cookie))
}
