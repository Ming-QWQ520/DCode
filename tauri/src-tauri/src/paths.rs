//! Filesystem locations of the DCode home, the staged payload and the pinned runtime.

use std::path::{Path, PathBuf};

pub fn home_dir() -> PathBuf {
    if let Ok(home) = std::env::var("HOME") {
        if !home.is_empty() {
            return PathBuf::from(home);
        }
    }
    if let Ok(profile) = std::env::var("USERPROFILE") {
        if !profile.is_empty() {
            return PathBuf::from(profile);
        }
    }
    PathBuf::from(".")
}

/// The DCode data directory (`~/.dcode`), matching the Electron shell.
pub fn dcode_home() -> PathBuf {
    if let Ok(value) = std::env::var("DCODE_HOME") {
        if !value.is_empty() {
            return PathBuf::from(value);
        }
    }
    if let Ok(value) = std::env::var("DSH_HOME") {
        if !value.is_empty() {
            return PathBuf::from(value);
        }
    }
    home_dir().join(".dcode")
}

fn has_payload_marker(dir: &Path) -> bool {
    dir.join("lib").join("host.js").is_file() || dir.join("package.json").is_file()
}

/// Locate the staged runtime payload (built `lib/`, `node_modules/` and package manifest).
pub fn locate_payload(resource_dir: &Path) -> Option<PathBuf> {
    if let Ok(value) = std::env::var("DCODE_PAYLOAD_DIR") {
        if !value.is_empty() {
            let candidate = PathBuf::from(value);
            if has_payload_marker(&candidate) {
                return Some(candidate);
            }
        }
    }
    let candidates = [
        resource_dir.join("payload"),
        resource_dir.join("resources").join("payload"),
        resource_dir.join("_up_").join("payload"),
    ];
    candidates
        .into_iter()
        .find(|candidate| has_payload_marker(candidate))
}

/// Locate the prepared primary runtime root (`<runtime>/<arch>/primary-runtime`).
pub fn locate_runtime(resource_dir: &Path) -> Option<PathBuf> {
    if let Ok(value) = std::env::var("DCODE_RUNTIME_DIR") {
        if !value.is_empty() {
            let candidate = PathBuf::from(value);
            if candidate.is_dir() {
                return Some(candidate);
            }
        }
    }
    let candidates = [
        resource_dir.join("runtime"),
        resource_dir.join("resources").join("runtime"),
        resource_dir.join("_up_").join("runtime"),
    ];
    candidates.into_iter().find(|candidate| candidate.is_dir())
}

/// The folder holding the staged helper scripts (`host-shim.mjs`, `ensure-profile.mjs`).
pub fn locate_resource_scripts(resource_dir: &Path) -> Option<PathBuf> {
    if let Ok(value) = std::env::var("DCODE_RESOURCE_DIR") {
        if !value.is_empty() {
            let candidate = PathBuf::from(value);
            if candidate.is_dir() {
                return Some(candidate);
            }
        }
    }
    let candidates = [resource_dir.to_path_buf(), resource_dir.join("resources")];
    candidates
        .into_iter()
        .find(|candidate| candidate.join("host-shim.mjs").is_file())
}

pub fn arch_tag() -> &'static str {
    if cfg!(target_os = "windows") {
        if cfg!(target_arch = "aarch64") {
            "win-arm64"
        } else {
            "win-x64"
        }
    } else if cfg!(target_os = "macos") {
        if cfg!(target_arch = "aarch64") {
            "mac-arm64"
        } else {
            "mac-x64"
        }
    } else if cfg!(target_arch = "aarch64") {
        "linux-arm64"
    } else {
        "linux-x64"
    }
}

pub fn primary_runtime_dir(runtime_root: &Path) -> PathBuf {
    runtime_root.join(arch_tag()).join("primary-runtime")
}

/// The pinned Node executable inside the primary runtime, falling back to `node` on PATH.
pub fn node_executable(primary_runtime: &Path) -> PathBuf {
    let bundled = if cfg!(target_os = "windows") {
        primary_runtime.join("bin").join("node.exe")
    } else {
        primary_runtime.join("bin").join("node")
    };
    if bundled.is_file() {
        bundled
    } else if cfg!(target_os = "windows") {
        PathBuf::from("node.exe")
    } else {
        PathBuf::from("node")
    }
}
