//! DCode desktop shell on Tauri 2.
//!
//! The Rust core supervises the pinned DSH Host, serves the webview through a concurrent
//! loopback gateway (`gateway`), and exposes the desktop bridge through Tauri commands.

pub mod bridge;
pub mod commands;
pub mod gateway;
pub mod host;
pub mod paths;
pub mod preferences;
pub mod profiles;
pub mod state;
pub mod windows;

use std::path::{Path, PathBuf};

use tauri::Manager;

use crate::gateway::{Gateway, GatewayConfig};
use crate::host::{exchange_cookie, launch_host, random_token, HostOptions};
use crate::preferences::Preferences;
use crate::state::AppState;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            windows::show_main(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            commands::desk_boot,
            commands::desk_state,
            commands::desk_browser_links,
            commands::desk_permission_query,
            commands::desk_permission_request,
            commands::desk_permission_settings,
            commands::desk_directory,
            commands::desk_locale_read,
            commands::desk_locale_set,
            commands::desk_theme_set,
            commands::desk_material,
            commands::desk_onboarding,
            commands::desk_failed,
            commands::desk_renderer_status,
            commands::desk_renderer_diagnostic,
            commands::desk_command,
            commands::gw_stats,
            commands::gw_conversations,
            commands::gw_cancel,
        ])
        .setup(|app| {
            let home = paths::dcode_home();
            let profile = profiles::active_profile(&home);
            let preferences = Preferences::load(&home);
            app.manage(AppState::new(home, profile, preferences));
            if let Err(error) = create_tray(app) {
                eprintln!("dcode-tauri: tray unavailable: {error}");
            }
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                bootstrap(handle).await;
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "shell" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building DCode")
        .run(|app_handle, event| {
            if let tauri::RunEvent::ExitRequested { .. } = event {
                cleanup(app_handle);
            }
        });
}

fn create_tray(app: &mut tauri::App) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem};
    use tauri::tray::TrayIconBuilder;

    let show = MenuItem::with_id(app, "show", "显示 DCode", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", "桌面设置", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "退出 DCode", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &settings, &quit])?;
    let mut builder = TrayIconBuilder::new().menu(&menu).tooltip("DCode");
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => windows::show_main(app),
            "settings" => {
                let _ = windows::create_shell_window(app);
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .build(app.handle())?;
    Ok(())
}

async fn bootstrap(app: tauri::AppHandle) {
    if let Err(error) = bootstrap_inner(&app).await {
        eprintln!("dcode-tauri: startup failed: {error}");
        let state = app.state::<AppState>();
        {
            let mut status = state.status.lock().unwrap_or_else(|e| e.into_inner());
            status.phase = "error".to_string();
            status.failure = error;
        }
        let app_for_window = app.clone();
        let _ = app.run_on_main_thread(move || {
            let _ = windows::create_shell_window(&app_for_window);
        });
    }
}

async fn bootstrap_inner(app: &tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
    let home = state.home.clone();
    let resource_dir = app
        .path()
        .resource_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    let payload_dir = paths::locate_payload(&resource_dir)
        .or_else(dev_payload_fallback)
        .ok_or_else(|| {
            "DCode payload is missing; stage it with tauri/scripts/prepare-tauri.mjs"
                .to_string()
        })?;
    let scripts_dir =
        paths::locate_resource_scripts(&resource_dir).unwrap_or_else(|| resource_dir.clone());
    let shim = pick_script(&scripts_dir, "host-shim.mjs");
    let helper = pick_script(&scripts_dir, "ensure-profile.mjs");
    let runtime_dir = paths::locate_runtime(&resource_dir);
    let primary_runtime = runtime_dir
        .as_ref()
        .map(|dir| paths::primary_runtime_dir(dir))
        .unwrap_or_default();
    let node = paths::node_executable(&primary_runtime);
    let profile = state
        .profile
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone();
    let profile_dir =
        match profiles::ensure_profile(&node, &helper, &payload_dir, &home, &profile).await {
            Ok(directory) => directory,
            Err(error) => {
                let fallback = profiles::profile_dir(&home, &profile);
                if fallback.join("package.json").is_file() {
                    fallback
                } else {
                    return Err(error);
                }
            }
        };

    let logs_dir = home.join("logs");
    let _ = std::fs::create_dir_all(&logs_dir);
    let log_path = logs_dir.join("tauri.log");
    let (log_tx, mut log_rx) = tokio::sync::mpsc::unbounded_channel::<String>();
    tokio::spawn(async move {
        use tokio::io::AsyncWriteExt;
        let mut file = tokio::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(&log_path)
            .await
            .ok();
        while let Some(line) = log_rx.recv().await {
            if let Some(file) = file.as_mut() {
                let _ = file.write_all(format!("{line}\n").as_bytes()).await;
            }
        }
    });

    let token = random_token();
    let preferences_json = serde_json::to_string(
        &state
            .preferences
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .host_json(),
    )
    .unwrap_or_else(|_| "{}".to_string());
    let host_entry = payload_dir.join("lib").join("host.js");
    if !host_entry.is_file() {
        return Err(format!("Host entry missing: {}", host_entry.display()));
    }
    let host_entry = host_entry.clone();
    let options = HostOptions {
        node,
        shim,
        host_entry,
        payload_dir,
        profile_dir,
        primary_runtime,
        home: home.clone(),
        token: token.clone(),
        preferences_json,
    };
    let (host, ready) = launch_host(options, Some(log_tx)).await?;
    let (authority, cookie) = exchange_cookie(&ready.url, &token).await?;
    let config = GatewayConfig {
        host_authority: authority.clone(),
        cookie,
        token,
    };
    let gateway = Gateway::start(
        "127.0.0.1:0".parse().expect("valid loopback bind address"),
        config,
        state.stats.clone(),
        state.registry.clone(),
    )
    .await
    .map_err(|error| format!("gateway failed to start: {error}"))?;
    let origin = gateway.origin();
    {
        let mut guard = state.gateway.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(previous) = guard.take() {
            previous.shutdown();
        }
        *guard = Some(gateway);
    }
    {
        let mut guard = state.host.lock().await;
        *guard = Some(host);
    }
    {
        let mut status = state.status.lock().unwrap_or_else(|e| e.into_inner());
        status.phase = "ready".to_string();
        status.failure = String::new();
        status.document_id = state.next_document_id();
        status.injections = ready.injections;
        status.stream_origin = Some(origin.clone());
        status.host_origin = Some(format!("http://{authority}"));
    }
    let app_for_window = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Err(error) = windows::create_main_window(&app_for_window, &origin) {
            eprintln!("dcode-tauri: {error}");
        }
    });
    Ok(())
}

fn pick_script(dir: &Path, name: &str) -> PathBuf {
    let staged = dir.join(name);
    if staged.is_file() {
        staged
    } else {
        PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("runtime")
            .join(name)
    }
}

fn dev_payload_fallback() -> Option<PathBuf> {
    let candidate = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("..")
        .join("apps")
        .join("desktop");
    if candidate.join("lib").join("host.js").is_file() {
        Some(candidate)
    } else {
        None
    }
}

fn cleanup(app: &tauri::AppHandle) {
    let state = app.state::<AppState>();
    {
        let mut guard = state.gateway.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(gateway) = guard.take() {
            gateway.shutdown();
        }
    }
    state.registry.cancel_all();
    let host = tauri::async_runtime::block_on(async { state.host.lock().await.clone() });
    if let Some(host) = host {
        tauri::async_runtime::block_on(async {
            host.shutdown().await;
        });
    }
}
