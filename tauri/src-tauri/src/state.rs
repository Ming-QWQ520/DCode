//! Shared shell state.

use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};

use serde_json::json;

use crate::gateway::{ConversationStats, Gateway, Registry};
use crate::host::HostHandle;
use crate::preferences::Preferences;
use crate::profiles::list_profiles;

#[derive(Clone)]
pub struct Status {
    pub phase: String,
    pub failure: String,
    pub document_id: String,
    pub injections: serde_json::Value,
    pub stream_origin: Option<String>,
    pub host_origin: Option<String>,
    pub started_at_ms: u64,
}

impl Status {
    pub fn starting() -> Self {
        Self {
            phase: "starting".to_string(),
            failure: String::new(),
            document_id: String::new(),
            injections: serde_json::Value::Array(Vec::new()),
            stream_origin: None,
            host_origin: None,
            started_at_ms: now_ms(),
        }
    }
}

pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub struct AppState {
    pub home: PathBuf,
    pub profile: Mutex<String>,
    pub preferences: Mutex<Preferences>,
    pub status: Mutex<Status>,
    pub host: tokio::sync::Mutex<Option<Arc<HostHandle>>>,
    pub gateway: Mutex<Option<Gateway>>,
    pub stats: Arc<ConversationStats>,
    pub registry: Arc<Registry>,
    document_seq: AtomicU64,
}

impl AppState {
    pub fn new(home: PathBuf, profile: String, preferences: Preferences) -> Self {
        Self {
            home,
            profile: Mutex::new(profile),
            preferences: Mutex::new(preferences),
            status: Mutex::new(Status::starting()),
            host: tokio::sync::Mutex::new(None),
            gateway: Mutex::new(None),
            stats: Arc::new(ConversationStats::default()),
            registry: Arc::new(Registry::new()),
            document_seq: AtomicU64::new(1),
        }
    }

    pub fn next_document_id(&self) -> String {
        let seq = self.document_seq.fetch_add(1, Ordering::Relaxed);
        format!("dcode-tauri-{seq}")
    }

    /// A `DesktopState`-shaped snapshot for the renderer and the shell window.
    pub fn state_json(&self) -> serde_json::Value {
        let status = self
            .status
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone();
        let preferences = self
            .preferences
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .host_json();
        let profile = self
            .profile
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone();
        let profiles = list_profiles(&self.home);
        let home = self.home.to_string_lossy().to_string();
        json!({
            "selected": profile,
            "profiles": profiles,
            "unavailableProfiles": [],
            "features": { "remoteControl": false, "market": true },
            "preferences": preferences,
            "phase": status.phase,
            "busy": false,
            "failure": status.failure,
            "safeMode": false,
            "hostStartupTimeout": preferences.get("hostStartupTimeout").cloned().unwrap_or_else(|| json!(180)),
            "home": home,
            "browserUrl": serde_json::Value::Null,
            "lan": serde_json::Value::Null,
            "recovery": serde_json::Value::Null,
            "checkpoint": serde_json::Value::Null,
            "logs": "",
            "trayAvailable": true,
            "notificationsAvailable": true,
            "onboarding": false,
            "version": env!("CARGO_PKG_VERSION"),
            "dataDirectory": { "source": "desktop", "environmentHome": home },
        })
    }
}
