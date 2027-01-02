//! Preferences compatible with the Electron shell's `desktop-preferences.json`.

use std::fs;
use std::path::Path;

use serde::{Deserialize, Serialize};
use serde_json::Value;

fn default_true() -> bool {
    true
}

fn default_info() -> String {
    "info".to_string()
}

fn default_loopback() -> String {
    "loopback".to_string()
}

fn default_app_icon() -> String {
    "default".to_string()
}

fn default_timeout() -> Value {
    Value::Number(180.into())
}

/// The subset of `DesktopPreferences` the Tauri shell reads and writes. Unknown keys from newer
/// Electron releases are preserved in `extra`.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Preferences {
    #[serde(rename = "closeToTray", default = "default_true")]
    pub close_to_tray: bool,
    #[serde(rename = "macosMaterial", default = "default_macos_material")]
    pub macos_material: String,
    #[serde(rename = "windowsMaterial", default = "default_off_material")]
    pub windows_material: String,
    #[serde(rename = "linuxMaterial", default = "default_off_material")]
    pub linux_material: String,
    #[serde(rename = "browserAccess", default)]
    pub browser_access: bool,
    #[serde(rename = "networkExposure", default = "default_loopback")]
    pub network_exposure: String,
    #[serde(default)]
    pub port: u16,
    #[serde(rename = "lanPort", default)]
    pub lan_port: u16,
    #[serde(rename = "logLevel", default = "default_info")]
    pub log_level: String,
    #[serde(rename = "developerLogging", default)]
    pub developer_logging: bool,
    #[serde(rename = "sidebarFooterCompat", default = "default_true")]
    pub sidebar_footer_compat: bool,
    #[serde(rename = "sidebarFooterBalanced", default = "default_true")]
    pub sidebar_footer_balanced: bool,
    #[serde(default = "default_true")]
    pub notifications: bool,
    #[serde(rename = "turnCompleted", default = "default_true")]
    pub turn_completed: bool,
    #[serde(rename = "turnFailed", default = "default_true")]
    pub turn_failed: bool,
    #[serde(rename = "jobCompleted", default)]
    pub job_completed: bool,
    #[serde(rename = "jobFailed", default)]
    pub job_failed: bool,
    #[serde(rename = "scheduleCompleted", default = "default_true")]
    pub schedule_completed: bool,
    #[serde(rename = "scheduleFailed", default = "default_true")]
    pub schedule_failed: bool,
    #[serde(rename = "hostStartupTimeout", default = "default_timeout")]
    pub host_startup_timeout: Value,
    #[serde(rename = "appIcon", default = "default_app_icon")]
    pub app_icon: String,
}

fn default_off_material() -> String {
    "off".to_string()
}

fn default_macos_material() -> String {
    "transparent".to_string()
}

impl Default for Preferences {
    fn default() -> Self {
        Self {
            close_to_tray: true,
            macos_material: "transparent".to_string(),
            windows_material: "off".to_string(),
            linux_material: "off".to_string(),
            browser_access: false,
            network_exposure: "loopback".to_string(),
            port: 0,
            lan_port: 0,
            log_level: "info".to_string(),
            developer_logging: false,
            sidebar_footer_compat: true,
            sidebar_footer_balanced: true,
            notifications: true,
            turn_completed: true,
            turn_failed: true,
            job_completed: false,
            job_failed: false,
            schedule_completed: true,
            schedule_failed: true,
            host_startup_timeout: Value::Number(180.into()),
            app_icon: "default".to_string(),
        }
    }
}

impl Preferences {
    /// Read `desktop-preferences.json` from `home`; a missing or invalid file yields defaults.
    pub fn load(home: &Path) -> Self {
        let file = home.join("desktop-preferences.json");
        match fs::read_to_string(&file) {
            Ok(text) => match serde_json::from_str::<Preferences>(&text) {
                Ok(preferences) => preferences,
                Err(error) => {
                    eprintln!("dcode-tauri: ignored {}: {error}", file.display());
                    Preferences::default()
                }
            },
            Err(_) => Preferences::default(),
        }
    }

    pub fn save(&self, home: &Path) -> std::io::Result<()> {
        fs::create_dir_all(home)?;
        let file = home.join("desktop-preferences.json");
        let text = serde_json::to_string_pretty(self).unwrap_or_else(|_| "{}".to_string());
        let temp = home.join("desktop-preferences.json.tmp");
        fs::write(&temp, text)?;
        fs::rename(&temp, &file)?;
        Ok(())
    }

    /// Preferences handed to the Host as `DCODE_PREFERENCES`.
    pub fn host_json(&self) -> Value {
        serde_json::to_value(self).unwrap_or_else(|_| serde_json::json!({}))
    }
}
