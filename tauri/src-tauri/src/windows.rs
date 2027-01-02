//! Window creation and shell lifecycle.

use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

use crate::bridge::{PRELOAD_APP, PRELOAD_SHELL};

/// Create the main application window loaded from the authenticated loopback gateway.
pub fn create_main_window(app: &AppHandle, url: &str) -> Result<(), String> {
    let parsed: tauri::Url = url
        .parse()
        .map_err(|error| format!("invalid application URL: {error}"))?;
    if let Some(existing) = app.get_webview_window("main") {
        let _ = existing.set_focus();
        return Ok(());
    }
    WebviewWindowBuilder::new(app, "main", WebviewUrl::External(parsed))
        .title("DCode")
        .inner_size(1280.0, 820.0)
        .min_inner_size(900.0, 600.0)
        .decorations(false)
        .initialization_script(PRELOAD_APP)
        .build()
        .map_err(|error| format!("failed to create main window: {error}"))?;
    Ok(())
}

/// Show or create the native shell window (settings, recovery, onboarding).
pub fn create_shell_window(app: &AppHandle) -> Result<(), String> {
    if let Some(existing) = app.get_webview_window("shell") {
        let _ = existing.show();
        let _ = existing.set_focus();
        return Ok(());
    }
    WebviewWindowBuilder::new(app, "shell", WebviewUrl::App("index.html".into()))
        .title("DCode")
        .inner_size(960.0, 680.0)
        .min_inner_size(720.0, 520.0)
        .initialization_script(PRELOAD_SHELL)
        .build()
        .map_err(|error| format!("failed to create shell window: {error}"))?;
    Ok(())
}

/// Focus the main window, or open the shell window while the main surface is unavailable.
pub fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    } else {
        let _ = create_shell_window(app);
    }
}

/// Open an http(s) URL in the system browser.
pub fn open_external(url: &str) -> Result<(), String> {
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("only http(s) URLs can be opened externally".to_string());
    }
    let status = if cfg!(target_os = "windows") {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", url])
            .spawn()
    } else if cfg!(target_os = "macos") {
        std::process::Command::new("open").arg(url).spawn()
    } else {
        std::process::Command::new("xdg-open").arg(url).spawn()
    };
    status
        .map(|_| ())
        .map_err(|error| format!("failed to open external browser: {error}"))
}
