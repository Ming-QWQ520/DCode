//! DCode profile selection and layout under `<home>/profiles`.

use std::fs;
use std::path::{Path, PathBuf};

pub const DEFAULT_PROFILE: &str = "desktop";

/// Read the active profile from `dcode.json`; missing or invalid state selects `desktop`.
pub fn active_profile(home: &Path) -> String {
    let file = home.join("dcode.json");
    let text = match fs::read_to_string(&file) {
        Ok(text) => text,
        Err(_) => return DEFAULT_PROFILE.to_string(),
    };
    let value: serde_json::Value = match serde_json::from_str(&text) {
        Ok(value) => value,
        Err(_) => return DEFAULT_PROFILE.to_string(),
    };
    match value.get("active").and_then(|v| v.as_str()) {
        Some(name) if valid_profile_name(name) => name.to_string(),
        _ => DEFAULT_PROFILE.to_string(),
    }
}

/// Validate a profile name the way the shared profile module does.
pub fn valid_profile_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 64
        && !name.starts_with('.')
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.')
}

pub fn profile_dir(home: &Path, name: &str) -> PathBuf {
    home.join("profiles").join(name)
}

/// Profiles with a package manifest, sorted by name.
pub fn list_profiles(home: &Path) -> Vec<String> {
    let root = home.join("profiles");
    let mut names = Vec::new();
    if let Ok(entries) = fs::read_dir(&root) {
        for entry in entries.flatten() {
            if !entry.path().is_dir() {
                continue;
            }
            if !entry.path().join("package.json").is_file() {
                continue;
            }
            if let Some(name) = entry.file_name().to_str() {
                names.push(name.to_string());
            }
        }
    }
    names.sort();
    names
}

/// Ensure the profile directory exists through the shared Node profile module.
///
/// Returns the profile directory. When the profile already exists this is cheap; the helper also
/// writes the template `package.json` for a first launch.
pub async fn ensure_profile(
    node: &Path,
    helper: &Path,
    payload_dir: &Path,
    home: &Path,
    name: &str,
) -> Result<PathBuf, String> {
    let output = tokio::process::Command::new(node)
        .arg(helper)
        .arg(payload_dir)
        .arg(home)
        .arg(name)
        .output()
        .await
        .map_err(|error| format!("failed to run profile helper: {error}"))?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("profile helper failed: {}", stderr.trim()));
    }
    let stdout = String::from_utf8_lossy(&output.stdout);
    let line = stdout.lines().last().unwrap_or("");
    if let Ok(value) = serde_json::from_str::<serde_json::Value>(line) {
        if let Some(directory) = value.get("directory").and_then(|d| d.as_str()) {
            return Ok(PathBuf::from(directory));
        }
    }
    Ok(profile_dir(home, name))
}
