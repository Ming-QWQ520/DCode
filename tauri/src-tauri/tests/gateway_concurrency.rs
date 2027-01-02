//! Deadlock-freedom and concurrency tests for the DCode gateway.

mod common;

use std::sync::Arc;
use std::time::{Duration, Instant};

use dcode_tauri_lib::gateway::{ConversationStats, Gateway, GatewayConfig, Registry};
use tokio::net::TcpStream;
use tokio::task::JoinSet;

use common::{fetch_stream, open_tunnel, read_exact_stream, start_mock_host};

fn config(authority: String) -> GatewayConfig {
    GatewayConfig {
        host_authority: authority,
        cookie: "dsh-auth-test=1".to_string(),
        token: "testtoken".to_string(),
    }
}

async fn start_gateway() -> Gateway {
    let authority = start_mock_host().await;
    Gateway::start(
        "127.0.0.1:0".parse().unwrap(),
        config(authority),
        Arc::new(ConversationStats::default()),
        Arc::new(Registry::default()),
    )
    .await
    .expect("start gateway")
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn websocket_conversations_run_concurrently_without_deadlock() {
    let gateway = start_gateway().await;
    let addr = gateway.addr;
    let conversations = 48usize;
    let messages_per_conversation = 16usize;

    let mut set = JoinSet::new();
    for conversation in 0..conversations {
        set.spawn(async move {
            let (mut stream, mut pending) = open_tunnel(addr).await?;
            for index in 0..messages_per_conversation {
                let message = format!("c{conversation}-m{index}\n");
                use tokio::io::AsyncWriteExt;
                stream.write_all(message.as_bytes()).await?;
                stream.flush().await?;
                let echoed = read_exact_stream(&mut stream, &mut pending, message.len()).await?;
                if echoed != message.as_bytes() {
                    return Err(std::io::Error::new(
                        std::io::ErrorKind::InvalidData,
                        "echo mismatch",
                    ));
                }
            }
            Ok::<(), std::io::Error>(())
        });
    }

    let all = async {
        while let Some(result) = set.join_next().await {
            result
                .expect("conversation task panicked")
                .expect("conversation failed");
        }
    };
    tokio::time::timeout(Duration::from_secs(15), all)
        .await
        .expect("concurrent conversations deadlocked or timed out");

    gateway.shutdown();
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn cancelling_one_conversation_releases_it_without_blocking_others() {
    let gateway = start_gateway().await;
    let addr = gateway.addr;

    let (mut first, mut first_pending) = open_tunnel(addr).await.expect("first tunnel");
    let (mut second, mut second_pending) = open_tunnel(addr).await.expect("second tunnel");

    // Wait for both tunnels to be registered.
    let mut ids = Vec::new();
    for _ in 0..200 {
        ids = gateway
            .registry
            .list()
            .into_iter()
            .filter(|c| c.kind == "websocket")
            .map(|c| c.id)
            .collect();
        if ids.len() >= 2 {
            break;
        }
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
    assert!(ids.len() >= 2, "gateway did not register both tunnels");

    assert!(gateway.registry.cancel(ids[0]), "cancel must find the tunnel");

    // The cancelled tunnel ends promptly instead of waiting for the peer.
    let closed = tokio::time::timeout(Duration::from_secs(3), async {
        use tokio::io::AsyncReadExt;
        let mut buffer = [0u8; 64];
        if !first_pending.is_empty() {
            return true;
        }
        matches!(first.read(&mut buffer).await, Ok(0) | Err(_))
    })
    .await;
    assert!(closed.expect("cancelled tunnel did not close"), "cancelled tunnel stayed open");

    // The other tunnel still echoes normally.
    use tokio::io::AsyncWriteExt;
    second.write_all(b"still-alive\n").await.expect("write to second tunnel");
    second.flush().await.expect("flush second tunnel");
    let echoed = read_exact_stream(&mut second, &mut second_pending, b"still-alive\n".len())
        .await
        .expect("second tunnel echo");
    assert_eq!(echoed, b"still-alive\n");

    // The gateway task unregisters asynchronously after the tunnel closes; wait briefly.
    let mut settled = false;
    for _ in 0..200 {
        let stats = gateway.stats.snapshot();
        if stats["cancelled"].as_u64().unwrap_or(0) >= 1
            && stats["active"].as_u64().unwrap_or(99) == 1
        {
            settled = true;
            break;
        }
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
    assert!(settled, "cancelled conversation was not unregistered");
    gateway.shutdown();
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn streamed_responses_run_in_parallel() {
    let gateway = start_gateway().await;
    let origin = gateway.origin();
    let streams = 32usize;
    let started = Instant::now();

    let mut set = JoinSet::new();
    for _ in 0..streams {
        let origin = origin.clone();
        set.spawn(async move { fetch_stream(&origin, 10, 10).await });
    }
    let all = async {
        while let Some(result) = set.join_next().await {
            let body = result
                .expect("stream task panicked")
                .expect("stream failed");
            assert!(body.contains("data: 9"), "stream body incomplete: {body}");
            assert!(body.contains("0\r\n\r\n"), "stream terminator missing");
        }
    };
    tokio::time::timeout(Duration::from_secs(10), all)
        .await
        .expect("concurrent streams timed out");
    let elapsed = started.elapsed();
    // Serial execution would need at least 32 * 10 * 10ms = 3.2s.
    assert!(
        elapsed < Duration::from_millis(2600),
        "streams did not run concurrently: {elapsed:?}"
    );
    gateway.shutdown();
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn host_credentials_are_injected_and_not_required_from_the_client() {
    let authority = start_mock_host().await;
    let gateway = Gateway::start(
        "127.0.0.1:0".parse().unwrap(),
        config(authority.clone()),
        Arc::new(ConversationStats::default()),
        Arc::new(Registry::default()),
    )
    .await
    .expect("start gateway");

    // Through the gateway a plain request succeeds: the gateway adds cookie, token and origin.
    let ok = fetch_stream(&gateway.origin(), 2, 0).await.expect("gateway stream");
    assert!(ok.starts_with("HTTP/1.1 200"));

    // Talking to the Host directly without the native credentials is refused.
    let mut direct = TcpStream::connect(&authority).await.expect("connect host");
    use tokio::io::AsyncWriteExt;
    direct
        .write_all(b"GET /stream?chunks=1&delay=0 HTTP/1.1\r\nhost: localhost\r\n\r\n")
        .await
        .expect("write direct request");
    direct.flush().await.expect("flush direct request");
    let mut response = Vec::new();
    use tokio::io::AsyncReadExt;
    direct.read_to_end(&mut response).await.expect("read direct response");
    let text = String::from_utf8_lossy(&response);
    assert!(text.starts_with("HTTP/1.1 403"), "direct request must be denied: {text}");
    gateway.shutdown();
}
