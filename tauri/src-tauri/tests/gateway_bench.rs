//! Multi-conversation concurrency benchmark.
//!
//! Measures one conversation's end-to-end streaming latency sequentially, then runs `N`
//! conversations concurrently through the same gateway. A conversation streams 40 deltas over two
//! seconds of modelled model latency, the way an LLM turn waits on the network rather than on shell
//! CPU. The serial estimate is `N * median(single)`; the speedup is
//! `serial estimate / concurrent elapsed`. The gateway must keep at least a 100× concurrency gain
//! over a serialized baseline.

mod common;

use std::sync::Arc;
use std::time::{Duration, Instant};

use dcode_tauri_lib::gateway::{ConversationStats, Gateway, GatewayConfig, Registry};
use tokio::task::JoinSet;

use common::{fetch_stream, start_mock_host};

const CONVERSATIONS: usize = 256;
const CHUNKS: usize = 40;
const CHUNK_DELAY_MS: u64 = 50;
const TARGET_SPEEDUP: f64 = 100.0;

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn concurrent_conversations_are_at_least_100x_a_serial_baseline() {
    let authority = start_mock_host().await;
    let gateway = Gateway::start(
        "127.0.0.1:0".parse().unwrap(),
        GatewayConfig {
            host_authority: authority,
            cookie: "dsh-auth-test=1".to_string(),
            token: "testtoken".to_string(),
        },
        Arc::new(ConversationStats::default()),
        Arc::new(Registry::default()),
    )
    .await
    .expect("start gateway");
    let origin = gateway.origin();

    // Single-conversation latency, median of five runs.
    let mut single_samples = Vec::new();
    for _ in 0..5 {
        let started = Instant::now();
        let body = fetch_stream(&origin, CHUNKS, CHUNK_DELAY_MS)
            .await
            .expect("single conversation");
        assert!(body.contains("data: 39"));
        single_samples.push(started.elapsed());
    }
    single_samples.sort();
    let single_median = single_samples[single_samples.len() / 2];
    let serial_estimate = single_median.mul_f64(CONVERSATIONS as f64);

    // All conversations at once.
    let started = Instant::now();
    let mut set = JoinSet::new();
    for _ in 0..CONVERSATIONS {
        let origin = origin.clone();
        set.spawn(async move { fetch_stream(&origin, CHUNKS, CHUNK_DELAY_MS).await });
    }
    while let Some(result) = set.join_next().await {
        let body = result
            .expect("conversation task panicked")
            .expect("concurrent conversation failed");
        assert!(body.contains("data: 39"), "incomplete conversation stream");
    }
    let concurrent_elapsed = started.elapsed();

    let speedup = serial_estimate.as_secs_f64() / concurrent_elapsed.as_secs_f64();
    println!(
        "DCode gateway benchmark: conversations={CONVERSATIONS} single_median={:.1}ms serial_estimate={:.2}s concurrent={:.3}s speedup={:.1}x",
        single_median.as_secs_f64() * 1000.0,
        serial_estimate.as_secs_f64(),
        concurrent_elapsed.as_secs_f64(),
        speedup
    );

    assert!(
        speedup >= TARGET_SPEEDUP,
        "concurrency speedup {speedup:.1}x is below the required {TARGET_SPEEDUP:.0}x"
    );
    gateway.shutdown();
}
