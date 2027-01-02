//! Tauri commands backing the injected bridge and the conversation gateway.

use serde_json::{json, Value};
use tauri::{AppHandle, Manager, State};

use crate::preferences::Preferences;
use crate::state::AppState;
use crate::windows;

fn snapshot(permission: &str) -> Result<Value, String> {
    if !matches!(permission, "microphone" | "screen" | "accessibility") {
        return Err("Unsupported Desktop permission".to_string());
    }
    // v0.1 reports the OS state as unknown rather than claiming a grant it never probed.
    Ok(json!({
        "permission": permission,
        "status": "unknown",
        "canRequest": false,
        "canOpenSettings": false,
    }))
}

#[tauri::command]
pub async fn desk_boot(state: State<'_, AppState>) -> Result<Value, String> {
    let (document, profile, mut injections, stream_origin) = {
        let status = state.status.lock().unwrap_or_else(|e| e.into_inner()).clone();
        let profile = state
            .profile
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone();
        (
            status.document_id,
            profile,
            status.injections,
            status.stream_origin,
        )
    };
    let host = { state.host.lock().await.clone() };
    if let Some(host) = host {
        if let Ok(fresh) = host.collect_injections().await {
            if !fresh.is_null() {
                injections = fresh;
            }
        }
    }
    Ok(json!({
        "injections": injections,
        "streamBaseUrl": stream_origin.unwrap_or_default(),
        "documentId": document,
        "profile": profile,
    }))
}

#[tauri::command]
pub fn desk_state(state: State<'_, AppState>) -> Value {
    state.state_json()
}

#[tauri::command]
pub fn desk_browser_links(_state: State<'_, AppState>) -> Value {
    json!({ "localUrl": Value::Null, "lanUrls": [] })
}

#[tauri::command]
pub fn desk_permission_query(permission: String) -> Result<Value, String> {
    snapshot(&permission)
}

#[tauri::command]
pub fn desk_permission_request(permission: String) -> Result<Value, String> {
    snapshot(&permission)
}

#[tauri::command]
pub fn desk_permission_settings(permission: String) -> Result<Value, String> {
    snapshot(&permission)?;
    Ok(Value::Null)
}

#[tauri::command]
pub async fn desk_directory(app: AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let (sender, receiver) = tokio::sync::oneshot::channel::<Option<std::path::PathBuf>>();
    app.dialog().file().pick_folder(move |folder| {
        let path = folder.and_then(|value| value.into_path().ok());
        let _ = sender.send(path);
    });
    match receiver.await {
        Ok(path) => Ok(path.map(|p| p.to_string_lossy().to_string())),
        Err(_) => Ok(None),
    }
}

#[tauri::command]
pub fn desk_locale_read() -> Value {
    let mut languages = Vec::new();
    for key in ["LANG", "LC_ALL", "LANGUAGE"] {
        if let Ok(value) = std::env::var(key) {
            let normalized = value
                .split('.')
                .next()
                .unwrap_or("")
                .replace('_', "-");
            if !normalized.is_empty() && !languages.contains(&normalized) {
                languages.push(normalized);
            }
        }
    }
    if languages.is_empty() {
        languages.push("en-US".to_string());
    }
    json!({ "languages": languages, "preference": Value::Null })
}

#[tauri::command]
pub fn desk_locale_set(language: String) -> Value {
    eprintln!("dcode-tauri: locale changed to {language}");
    Value::Null
}

#[tauri::command]
pub fn desk_theme_set(source: String) -> Value {
    let _ = source;
    Value::Null
}

#[tauri::command]
pub fn desk_material() -> Value {
    json!("off")
}

#[tauri::command]
pub fn desk_onboarding(request: Value, state: State<'_, AppState>) -> Result<Value, String> {
    let action = request.get("action").and_then(|a| a.as_str()).unwrap_or("");
    match action {
        "read" => {
            let profile = state
                .profile
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .clone();
            Ok(json!({ "needed": false, "profile": profile }))
        }
        "active" => Ok(Value::Null),
        "dismiss-account" => Ok(Value::Null),
        "finish" => Ok(json!(true)),
        _ => Err("Setup is unavailable".to_string()),
    }
}

#[tauri::command]
pub fn desk_failed(
    message: String,
    document: Option<String>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<Value, String> {
    {
        let mut status = state.status.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(document) = document.as_ref() {
            if !status.document_id.is_empty() && &status.document_id != document {
                return Ok(Value::Null);
            }
        }
        status.phase = "error".to_string();
        status.failure = message.chars().take(4096).collect();
    }
    let app_for_window = app.clone();
    let _ = app.run_on_main_thread(move || {
        let _ = windows::create_shell_window(&app_for_window);
    });
    Ok(Value::Null)
}

#[tauri::command]
pub fn desk_renderer_status(document: String, status: Value) -> Value {
    eprintln!("dcode-tauri: renderer {document} status {status}");
    Value::Null
}

#[tauri::command]
pub fn desk_renderer_diagnostic(document: String, report: Value) -> Value {
    let _ = (document, report);
    Value::Null
}

#[tauri::command]
pub fn desk_command(
    command: Value,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<Value, String> {
    let kind = command.get("type").and_then(|t| t.as_str()).unwrap_or("");
    match kind {
        "window" => {
            let action = command.get("action").and_then(|a| a.as_str()).unwrap_or("");
            if let Some(window) = app.get_webview_window("main") {
                match action {
                    "minimize" => {
                        let _ = window.minimize();
                    }
                    "maximize" => {
                        if window.is_maximized().unwrap_or(false) {
                            let _ = window.unmaximize();
                        } else {
                            let _ = window.maximize();
                        }
                    }
                    "close" => {
                        let _ = window.close();
                    }
                    _ => return Ok(json!(false)),
                }
                return Ok(json!(true));
            }
            Ok(json!(false))
        }
        "controls" => {
            let app_for_window = app.clone();
            let _ = app.run_on_main_thread(move || {
                let _ = windows::create_shell_window(&app_for_window);
            });
            Ok(json!(true))
        }
        "close-controls" => {
            if let Some(window) = app.get_webview_window("shell") {
                let _ = window.hide();
            }
            Ok(json!(true))
        }
        "preferences" => {
            let value = command.get("preferences").cloned().unwrap_or(Value::Null);
            match serde_json::from_value::<Preferences>(value) {
                Ok(preferences) => {
                    if let Err(error) = preferences.save(&state.home) {
                        return Err(format!("failed to save preferences: {error}"));
                    }
                    let mut guard = state
                        .preferences
                        .lock()
                        .unwrap_or_else(|e| e.into_inner());
                    *guard = preferences;
                    Ok(json!(true))
                }
                Err(error) => Err(format!("Invalid Desktop preferences: {error}")),
            }
        }
        "open-browser-url" => {
            let url = command.get("url").and_then(|u| u.as_str()).unwrap_or("");
            windows::open_external(url)?;
            Ok(json!(true))
        }
        "quit" => {
            app.exit(0);
            Ok(json!(true))
        }
        _ => Ok(json!(false)),
    }
}

#[tauri::command]
pub fn gw_stats(state: State<'_, AppState>) -> Value {
    state.stats.snapshot()
}

#[tauri::command]
pub fn gw_conversations(state: State<'_, AppState>) -> Value {
    json!(state.registry.list())
}

#[tauri::command]
pub fn gw_cancel(id: u64, state: State<'_, AppState>) -> Value {
    json!(state.registry.cancel(id))
}
