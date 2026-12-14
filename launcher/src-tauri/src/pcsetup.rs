//! PC Setup: checks of the PC that the usual crashes and slowdowns come from
//! (pagefile, NVIDIA shader heap profile, GPU choice, hardware scheduling,
//! driver, game files, remappers and overlays, RAM and disk), each with its
//! fix where one can be applied from here. Saves have their own tab
//! (`saves.rs`).
//!
//! The graphics preset by VRAM is decided here ([`recommended_preset`]) but
//! applied by the frontend, which owns the launcher config and settings.ini.

use std::{
    fs,
    path::{Path, PathBuf},
};

use anyhow::{Context, Result, bail};
use serde::Serialize;

use crate::{config::Config, process::command};

include!(concat!(env!("OUT_DIR"), "/shipped_shaders.rs"));

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Status {
    Ok,
    Warn,
    Bad,
    Info,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Check {
    pub id: &'static str,
    pub title: &'static str,
    pub status: Status,
    pub detail: String,
    /// Label of the button that fixes it, when it can be fixed from here.
    pub fix: Option<&'static str>,
    /// The fix asks for administrator rights (one UAC prompt).
    pub admin: bool,
    /// The fix takes effect after a restart of Windows.
    pub reboot: bool,
}

impl Check {
    /// the pagefile check when it could not run.
    pub fn unknown_pagefile() -> Self {
        Self::new("pagefile", "Memória virtual (paginação)", Status::Info, "Não deu para ler.")
    }
    fn new(id: &'static str, title: &'static str, status: Status, detail: impl Into<String>) -> Self {
        Self { id, title, status, detail: detail.into(), fix: None, admin: false, reboot: false }
    }
    fn fix(mut self, label: &'static str, admin: bool, reboot: bool) -> Self {
        if self.status != Status::Ok {
            self.fix = Some(label);
            self.admin = admin;
            self.reboot = reboot;
        }
        self
    }
}

/// Recommended console profile and texture detail for a card with
/// `vram_gb` GB: Series S up to 10 GB, textures two levels down up to 6 GB
/// (suggested, never forced: the Setup tab applies it on request).
pub fn recommended_preset(vram_gb: f64) -> Option<(&'static str, &'static str)> {
    if vram_gb <= 0.0 {
        None
    } else if vram_gb < 7.0 {
        Some(("series-s", "2 levels down"))
    } else if vram_gb < 11.0 {
        Some(("series-s", "default"))
    } else {
        None
    }
}

// ---------------------------------------------------------------------------
// Small Windows readers, through the tools every Windows has (reg, tasklist).
// ---------------------------------------------------------------------------

fn run(program: &str, args: &[&str]) -> Option<String> {
    let out = command(program).args(args).output().ok()?;
    Some(String::from_utf8_lossy(&out.stdout).into_owned())
}

/// The data of value `name` under `key` as `reg query` prints it.
fn reg_value(key: &str, name: &str) -> Option<String> {
    let text = run("reg.exe", &["query", key, "/v", name])?;
    parse_reg_value(&text, name)
}

fn parse_reg_value(text: &str, name: &str) -> Option<String> {
    text.lines().find_map(|line| {
        let line = line.trim();
        let rest = line.strip_prefix(name)?;
        let rest = rest.trim_start();
        let (_kind, data) = rest.split_once(char::is_whitespace)?;
        Some(data.trim().to_owned())
    })
}

fn dword(data: &str) -> Option<u32> {
    u32::from_str_radix(data.trim().trim_start_matches("0x"), 16).ok()
}

/// Lower-case image names of the running processes.
pub(crate) fn processes() -> Vec<String> {
    run("tasklist.exe", &["/FO", "CSV", "/NH"])
        .unwrap_or_default()
        .lines()
        .filter_map(|l| l.trim().strip_prefix('"')?.split('"').next().map(str::to_ascii_lowercase))
        .collect()
}

/// Runs `script` in an elevated PowerShell (one UAC prompt) and waits for it.
fn elevated_powershell(script: &str) -> Result<()> {
    let inner = script.replace('\'', "''");
    let outer = format!(
        "$p = Start-Process powershell.exe -Verb RunAs -WindowStyle Hidden -Wait -PassThru -ArgumentList '-NoProfile','-NonInteractive','-Command','{inner}'; exit $p.ExitCode"
    );
    let status = command("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &outer])
        .status()
        .context("Starting PowerShell")?;
    if !status.success() {
        bail!("A mudança não foi feita (a permissão de administrador foi negada ou falhou).");
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Hardware facts
// ---------------------------------------------------------------------------

#[derive(Debug, Default)]
struct Facts {
    gpu: String,
    vendor: u32,
    vram_gb: f64,
    /// NVIDIA's driver version (e.g. 572.16), from the user-mode driver version.
    nvidia_driver: Option<(u32, u32)>,
    /// Hardware (non-software) adapters.
    adapters: usize,
    ram_gb: f64,
}

#[cfg(windows)]
fn facts() -> Facts {
    use windows::Win32::{
        Graphics::Dxgi::{CreateDXGIFactory1, DXGI_ADAPTER_FLAG_SOFTWARE, IDXGIAdapter1, IDXGIDevice, IDXGIFactory1, IDXGIFactory6, DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE},
        System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX},
    };
    use windows::core::Interface;
    let mut facts = Facts::default();
    // SAFETY: plain DXGI queries; the descriptors are filled by DXGI.
    unsafe {
        if let Ok(factory) = CreateDXGIFactory1::<IDXGIFactory1>() {
            let mut adapters: Vec<IDXGIAdapter1> = Vec::new();
            if let Ok(f6) = factory.cast::<IDXGIFactory6>() {
                let mut i = 0;
                while let Ok(a) = f6.EnumAdapterByGpuPreference::<IDXGIAdapter1>(i, DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE) {
                    adapters.push(a);
                    i += 1;
                }
            } else {
                let mut i = 0;
                while let Ok(a) = factory.EnumAdapters1(i) {
                    adapters.push(a);
                    i += 1;
                }
            }
            let hardware: Vec<_> = adapters
                .into_iter()
                .filter_map(|a| a.GetDesc1().ok().map(|d| (a, d)))
                .filter(|(_, d)| d.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 == 0)
                // Real GPUs only: virtual display adapters (Parsec, remote
                // desktop) have no video memory and are no choice for a game.
                .filter(|(_, d)| d.DedicatedVideoMemory > 0 || matches!(d.VendorId, 0x10de | 0x1002 | 0x8086))
                .collect();
            facts.adapters = hardware.len();
            if let Some((adapter, desc)) = hardware.first() {
                facts.gpu = String::from_utf16_lossy(&desc.Description).trim_end_matches('\0').to_owned();
                facts.vendor = desc.VendorId;
                facts.vram_gb = desc.DedicatedVideoMemory as f64 / (1u64 << 30) as f64;
                if desc.VendorId == 0x10de {
                    if let Ok(umd) = adapter.CheckInterfaceSupport(&IDXGIDevice::IID) {
                        facts.nvidia_driver = Some(nvidia_version(umd as u64));
                    }
                }
            }
        }
        let mut memory = MEMORYSTATUSEX { dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32, ..Default::default() };
        if GlobalMemoryStatusEx(&mut memory).is_ok() {
            facts.ram_gb = memory.ullTotalPhys as f64 / (1u64 << 30) as f64;
        }
    }
    facts
}

#[cfg(not(windows))]
fn facts() -> Facts {
    Facts::default()
}

/// NVIDIA's version from the user-mode driver version `a.b.c.d` (e.g.
/// 32.0.15.7216 → 572.16): the last digit of `c` and the four of `d`.
fn nvidia_version(umd: u64) -> (u32, u32) {
    let c = ((umd >> 16) & 0xffff) as u32;
    let d = (umd & 0xffff) as u32;
    let joined = (c % 10) * 10000 + d;
    (joined / 100, joined % 100)
}

/// The oldest NVIDIA driver the Setup tab is happy with.
const MIN_NVIDIA_DRIVER: (u32, u32) = (572, 16);

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

const MEMORY_KEY: &str = r"HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management";
const GRAPHICS_KEY: &str = r"HKLM\SYSTEM\CurrentControlSet\Control\GraphicsDrivers";
const GPU_PREFS_KEY: &str = r"HKCU\Software\Microsoft\DirectX\UserGpuPreferences";

/// How the pagefile is set, from the `PagingFiles` value.
#[derive(Debug, PartialEq)]
enum Pagefile {
    None,
    /// System managed (on some drive, or on all of them).
    Managed,
    /// Fixed sizes: the largest maximum in MB.
    Custom(u64),
}

fn parse_pagefile(data: &str) -> Pagefile {
    let entries: Vec<&str> = data.split("\\0").map(str::trim).filter(|e| !e.is_empty()).collect();
    if entries.is_empty() {
        return Pagefile::None;
    }
    let mut largest = 0;
    for entry in entries {
        let parts: Vec<&str> = entry.split_whitespace().collect();
        let sizes: Vec<u64> = parts.iter().skip(1).filter_map(|p| p.parse().ok()).collect();
        if entry.starts_with('?') || sizes.is_empty() || sizes.iter().all(|&s| s == 0) {
            return Pagefile::Managed;
        }
        largest = largest.max(*sizes.last().unwrap_or(&0));
    }
    Pagefile::Custom(largest)
}

fn extract_drive(entry: &str) -> Option<String> {
    let trimmed = entry.trim().trim_start_matches(r"\??\");
    let bytes = trimmed.as_bytes();
    if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
        Some(format!("{}:", (bytes[0] as char).to_ascii_uppercase()))
    } else {
        None
    }
}

/// Drives that have a system-managed pagefile according to `PagingFiles` (and
/// `ExistingPageFiles` when `PagingFiles` uses `?:\pagefile.sys`), falling back
/// to `sys_drive` when no explicit drive letter is present (#236).
fn managed_pagefile_drives(paging_files: &str, existing: Option<&str>, sys_drive: &str) -> Vec<String> {
    let mut drives = Vec::new();
    let mut saw_auto = false;
    for entry in paging_files.split("\\0").map(str::trim).filter(|e| !e.is_empty()) {
        let parts: Vec<&str> = entry.split_whitespace().collect();
        let sizes: Vec<u64> = parts.iter().skip(1).filter_map(|p| p.parse().ok()).collect();
        let is_managed = entry.starts_with('?') || sizes.is_empty() || sizes.iter().all(|&s| s == 0);
        if !is_managed {
            continue;
        }
        if entry.starts_with('?') {
            saw_auto = true;
        } else if let Some(d) = extract_drive(entry)
            && !drives.contains(&d)
        {
            drives.push(d);
        }
    }
    if saw_auto
        && let Some(existing) = existing
    {
        for entry in existing.split("\\0").map(str::trim).filter(|e| !e.is_empty()) {
            if let Some(d) = extract_drive(entry)
                && !drives.contains(&d)
            {
                drives.push(d);
            }
        }
    }
    if drives.is_empty() {
        drives.push(extract_drive(sys_drive).unwrap_or_else(|| "C:".to_owned()));
    }
    drives
}

/// a PC with less RAM than this (16 GB shows as ~15.4) gets the paging file fixed
/// at [`FIXED_PAGEFILE_MB`] on the system drive: system managed, it starts small after a restart of
/// Windows (an RX 6600 + 16 GB: the commit limit fell to ~31.7 GB, the layer stopped sending
/// textures, all grey) and grows only once the game already ran out; on a hard disk it is too slow.
const SMALL_RAM_GB: f64 = 20.0;
const FIXED_PAGEFILE_MB: u64 = 28 * 1024;

/// What the pagefile fix sets: fixed on the system drive, or system managed (upstream's).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum PagefileFix {
    None,
    Fixed,
    Managed,
}

/// the pagefile's status and fix for a PC of `ram_mb` with it `on_hdd`.
fn pagefile_verdict(state: &Pagefile, ram_mb: u64, on_hdd: bool) -> (Status, PagefileFix) {
    let small = ram_mb > 0 && (ram_mb as f64) < SMALL_RAM_GB * 1024.0;
    let wanted_mb = (if small { 40 } else { 36 } * 1024u64).saturating_sub(ram_mb).max(16 * 1024);
    let fix = if small { PagefileFix::Fixed } else { PagefileFix::Managed };
    match state {
        Pagefile::None => (Status::Bad, fix),
        _ if on_hdd => (Status::Warn, PagefileFix::Fixed),
        Pagefile::Managed if small => (Status::Warn, PagefileFix::Fixed),
        Pagefile::Managed => (Status::Ok, PagefileFix::None),
        Pagefile::Custom(mb) if *mb >= wanted_mb => (Status::Ok, PagefileFix::None),
        Pagefile::Custom(_) => (Status::Bad, fix),
    }
}

/// Every drive a pagefile is on (`PagingFiles`, and `ExistingPageFiles` for `?:`).
fn pagefile_drives(paging_files: &str, existing: Option<&str>, sys_drive: &str) -> Vec<String> {
    let mut drives = managed_pagefile_drives(paging_files, existing, sys_drive);
    for entry in paging_files.split("\\0").map(str::trim).filter(|e| !e.is_empty()) {
        if let Some(d) = extract_drive(entry)
            && !drives.contains(&d)
        {
            drives.push(d);
        }
    }
    drives
}

/// whether `drive` (`C:`) is on a hard disk (`Get-PhysicalDisk` MediaType HDD);
/// `None` when Windows does not say.
fn drive_is_hdd(drive: &str) -> Option<bool> {
    let letter = drive.trim_end_matches(':');
    if letter.len() != 1 || !letter.chars().all(|c| c.is_ascii_alphabetic()) {
        return None;
    }
    let script = format!(
        "$n = (Get-Partition -DriveLetter {letter} -ErrorAction Stop).DiskNumber; (Get-PhysicalDisk | Where-Object DeviceId -eq \"$n\").MediaType"
    );
    let text = run("powershell.exe", &["-NoProfile", "-NonInteractive", "-Command", &script])?;
    match text.trim().to_ascii_uppercase().as_str() {
        "HDD" => Some(true),
        "SSD" | "SCM" => Some(false),
        _ => None,
    }
}

fn check_pagefile(facts: &Facts) -> Check {
    let title = "Memória virtual (paginação)";
    let raw = reg_value(MEMORY_KEY, "PagingFiles");
    let state = raw.as_deref().map(parse_pagefile);
    let ram_mb = (facts.ram_gb.max(0.0) * 1024.0) as u64;
    let sys_drive = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
    let Some(state) = state else {
        return Check::new("pagefile", title, Status::Info, "Não deu para ler.");
    };
    let existing = reg_value(MEMORY_KEY, "ExistingPageFiles");
    let hdd: Vec<String> = if state == Pagefile::None {
        Vec::new()
    } else {
        pagefile_drives(raw.as_deref().unwrap_or(""), existing.as_deref(), &sys_drive)
            .into_iter()
            .filter(|d| drive_is_hdd(d) == Some(true))
            .collect()
    };
    let (status, fix) = pagefile_verdict(&state, ram_mb, !hdd.is_empty());
    let ram = facts.ram_gb.round();
    let room = free_gb(Path::new(&format!("{sys_drive}\\"))).unwrap_or(0.0);
    let fixed_room = room + 1.0 >= (FIXED_PAGEFILE_MB / 1024 + 2) as f64;
    let sys_hdd = drive_is_hdd(&sys_drive) == Some(true);
    let how = format!(
        " O certo com {ram:.0} GB de RAM: fixa em {} GB no SSD (inicial e máximo {FIXED_PAGEFILE_MB} MB).",
        FIXED_PAGEFILE_MB / 1024
    );
    let mut detail = match (&state, status) {
        (Pagefile::None, _) => "Desligada: quando a RAM enche, o jogo fecha (erro 1455 ou 0xC0000409).".to_owned(),
        (_, _) if !hdd.is_empty() => format!(
            "Está num HD ({}): quando a RAM enche, o Windows joga o excesso nela, e no HD isso trava o jogo por segundos.",
            hdd.join(", ")
        ),
        (Pagefile::Managed, Status::Warn) => "No automático: depois de reiniciar o Windows ela começa pequena e só cresce quando a RAM já \
             acabou; o jogo pode parar de carregar texturas (tudo cinza ou massinha) ou fechar."
            .to_owned(),
        (Pagefile::Managed, _) => "No automático: o Windows aumenta quando o jogo precisa.".to_owned(),
        (Pagefile::Custom(mb), Status::Ok) => format!("Fixa, até {} GB.", mb / 1024),
        (Pagefile::Custom(mb), _) => format!(
            "Fixa e pequena: até {} GB (limite total ~{} GB). O jogo e a preparação dos shaders podem fechar quando acaba (erro 1455 ou 0xC0000409).",
            mb / 1024,
            (ram_mb + mb) / 1024
        ),
    };
    if status != Status::Ok && fix == PagefileFix::Fixed {
        detail.push_str(&how);
        if sys_hdd {
            detail.push_str(&format!(" O {sys_drive} é um HD: mude à mão para um SSD (Sistema > Sobre > Configurações avançadas > Desempenho > Avançado > Memória virtual)."));
        } else if !fixed_room {
            detail.push_str(&format!(" Falta espaço no {sys_drive}: tem {room:.0} GB livres, precisa de uns {} GB.", FIXED_PAGEFILE_MB / 1024 + 2));
        }
    }
    let check = Check::new("pagefile", title, status, detail);
    match fix {
        PagefileFix::Fixed if !sys_hdd && fixed_room => check.fix("Deixar fixa em 28 GB no SSD", true, true),
        PagefileFix::Managed => check.fix("Deixar no automático", true, true),
        _ => {
            // Upstream: system managed with little room to grow.
            if state == Pagefile::Managed && status == Status::Ok && room > 0.0 && room < 20.0 {
                Check::new(
                    "pagefile",
                    title,
                    Status::Warn,
                    format!("No automático, mas só {room:.1} GB livres no {sys_drive}: o Windows precisa de uns 20 GB para aumentar a paginação, senão o jogo fecha (erro 1455)."),
                )
            } else {
                check
            }
        }
    }
}

/// the pagefile check alone, for the launcher's notice at its start.
pub fn pagefile_check() -> Check {
    check_pagefile(&facts())
}

fn check_gpu(facts: &Facts) -> Check {
    let title = "Placa de vídeo";
    if facts.gpu.is_empty() {
        return Check::new("gpu", title, Status::Info, "Não deu para ler a placa.");
    }
    let vram = format!("{} · {:.0} GB de VRAM", facts.gpu, facts.vram_gb);
    match facts.vendor {
        // Brasa: o tradutor de shaders AMD do motor é feito para estas placas.
        0x1002 => Check::new("gpu", title, Status::Ok, format!("{vram}. O Brasa é feito para placas AMD.")),
        0x10de => Check::new("gpu", title, Status::Ok, vram),
        _ => Check::new("gpu", title, Status::Warn, format!("{vram}. Placa não testada com o Brasa.")),
    }
}

fn check_driver(facts: &Facts) -> Option<Check> {
    let (major, minor) = facts.nvidia_driver?;
    let title = "Driver NVIDIA";
    let detail = format!("Version {major}.{minor:02}.");
    Some(if (major, minor) >= MIN_NVIDIA_DRIVER {
        Check::new("driver", title, Status::Ok, detail)
    } else {
        Check::new(
            "driver",
            title,
            Status::Warn,
            format!("{detail} Mais antigo que {}.{:02}: atualize para o DLSS 4, a geração de quadros e menos reinícios do driver.", MIN_NVIDIA_DRIVER.0, MIN_NVIDIA_DRIVER.1),
        )
        .fix("Baixar o driver mais novo", false, false)
    })
}

fn check_preset(facts: &Facts, console: &str, texture: &str) -> Option<Check> {
    let (want_console, want_texture) = recommended_preset(facts.vram_gb)?;
    let title = "Ajustes para a sua VRAM";
    let ok = console == want_console && (want_texture == "default" || texture == want_texture);
    let wanted = if want_texture == "default" {
        "Series S".to_owned()
    } else {
        "Series S e detalhe de textura −2 níveis (evita texturas pretas ou borradas em placas de 6 GB)".to_owned()
    };
    Some(if ok {
        Check::new("preset", title, Status::Ok, format!("Igual ao recomendado para {:.0} GB: {wanted}.", facts.vram_gb))
    } else {
        Check::new("preset", title, Status::Warn, format!("Recomendado para {:.0} GB: {wanted}.", facts.vram_gb))
            .fix("Usar o recomendado", false, false)
    })
}

fn check_nvprofile(facts: &Facts, exe: &Path, root: &Path) -> Option<Check> {
    if facts.vendor != 0x10de || !exe.is_file() {
        return None;
    }
    let title = "Perfil de shaders NVIDIA";
    let code = command(exe).current_dir(root).arg("nvprofile").status().ok()?.code();
    Some(match code {
        Some(0) => Check::new("nvprofile", title, Status::Ok, "O driver tem mais memória de shaders para o vodka.exe (menos reinícios 0x887A0005)."),
        Some(2) => Check::new("nvprofile", title, Status::Warn, "A memória de shaders do driver está no padrão de 512 MB: placas de 8 GB podem reiniciar o driver (0x887A0005).")
            .fix("Aplicar o perfil NVIDIA", true, false),
        _ => Check::new("nvprofile", title, Status::Info, "Não deu para conferir."),
    })
}

fn gpu_pref_value(exe: &Path) -> Option<String> {
    reg_value(GPU_PREFS_KEY, &exe.to_string_lossy())
}

fn check_gpu_preference(facts: &Facts, exe: &Path) -> Option<Check> {
    if facts.adapters < 2 || !exe.is_file() {
        return None;
    }
    let title = "Placa usada pelo vodka.exe";
    Some(if gpu_pref_value(exe).is_some_and(|v| v.contains("GpuPreference=2")) {
        Check::new("gpupref", title, Status::Ok, "Em Alto desempenho.")
    } else {
        Check::new(
            "gpupref",
            title,
            Status::Warn,
            "Este PC tem mais de uma placa de vídeo. O Windows pode abrir o jogo na integrada (muito lento, ou fecha com 0xC0000409).",
        )
        .fix("Usar a placa de alto desempenho", false, false)
    })
}

fn check_hags(facts: &Facts) -> Option<Check> {
    if facts.vendor != 0x10de {
        return None;
    }
    let title = "Agendamento de GPU acelerado por hardware";
    let mode = reg_value(GRAPHICS_KEY, "HwSchMode").and_then(|d| dword(&d));
    Some(match mode {
        Some(2) => Check::new("hags", title, Status::Ok, "Ligado (a geração de quadros DLSS precisa dele)."),
        _ => Check::new("hags", title, Status::Warn, "Desligado: a geração de quadros DLSS não roda sem ele.").fix("Ligar", true, true),
    })
}

/// Files of the game dump whose absence the title asserts on.
const GAME_FILES: &[(&str, &str)] = &[
    ("appdata0.rpf", "appdata0.rpf next to game_scarlett_master.exe"),
    (r"data\ttdb\graphics\ttdb_graphics.ttpf", r"data\ttdb\graphics\ttdb_graphics.ttpf"),
];

fn check_game_files(game_dir: &Path) -> Check {
    let title = "Arquivos do jogo";
    if game_dir.as_os_str().is_empty() {
        return Check::new("gamefiles", title, Status::Info, "Escolha antes a pasta do jogo em Avançado › Pastas.");
    }
    let missing: Vec<&str> = GAME_FILES.iter().filter(|(p, _)| !game_dir.join(p).is_file()).map(|(_, l)| *l).collect();
    if missing.is_empty() {
        Check::new("gamefiles", title, Status::Ok, "Os arquivos que o jogo confere ao abrir estão lá.")
    } else {
        Check::new("gamefiles", title, Status::Bad, format!("Faltam: {}. Copie os arquivos do jogo de novo.", missing.join(", ")))
    }
}

/// Summary of files inside `shader-replace/` compared against VODKA's own shipped list.
#[derive(Debug, Default)]
pub struct ShaderPackAudit {
    pub vodka_files: usize,
    pub foreign_files: Vec<PathBuf>,
    pub foreign_dxil: usize,
    pub has_victory_marker: bool,
    pub is_source_tree: bool,
}

/// Resolves the active `shader-replace` directory the same way `process.rs` does.
pub fn resolve_shader_replace_dir(config: &Config, root: &Path) -> Option<PathBuf> {
    if !config.paths.shader_replace.as_os_str().is_empty() {
        return config.paths.shader_replace.is_dir().then(|| config.paths.shader_replace.clone());
    }
    // the AMD replacement shaders' folder beside vodka.exe (as `prepare_command` uses).
    let source_shaders = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../shaders/replace-amd");
    [root.join("shader-replace-amd-wide"), source_shaders]
        .into_iter()
        .find(|p| p.is_dir())
}

/// Audits `dir` for foreign shader-pack files (e.g. Victory/ReVictory or LarpCity packs
/// mixed into VODKA's `shader-replace/`).
pub fn audit_shader_replace(dir: &Path) -> ShaderPackAudit {
    let mut audit = ShaderPackAudit::default();
    let Ok(entries) = fs::read_dir(dir) else {
        return audit;
    };
    let files: Vec<PathBuf> = entries
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.is_file())
        .collect();
    // Dev checkouts pointing directly at `shaders/replace` contain `.hlsl` sources.
    if files.iter().any(|p| p.extension().is_some_and(|e| e.eq_ignore_ascii_case("hlsl"))) {
        audit.is_source_tree = true;
        audit.vodka_files = files.len();
        return audit;
    }
    for path in files {
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        let lower = name.to_ascii_lowercase();
        if SHIPPED_SHADERS.binary_search(&lower.as_str()).is_ok() {
            audit.vodka_files += 1;
        } else {
            if lower == ".shader-pack-version" {
                audit.has_victory_marker = true;
            }
            if lower.ends_with(".dxil") {
                audit.foreign_dxil += 1;
            }
            audit.foreign_files.push(path);
        }
    }
    audit.foreign_files.sort();
    audit
}

fn check_shader_replace(config: &Config, root: &Path) -> Check {
    let title = "Shaders substitutos";
    let Some(dir) = resolve_shader_replace_dir(config, root) else {
        return Check::new(
            "shaders",
            title,
            Status::Bad,
            "Falta a pasta shader-replace-amd-wide ao lado do vodka.exe. Extraia o Brasa inteiro de novo numa pasta só.",
        );
    };
    let audit = audit_shader_replace(&dir);
    if !audit.foreign_files.is_empty() {
        let n = audit.foreign_files.len();
        let detail = if audit.has_victory_marker {
            format!(
                "Há {n} arquivo(s) de outro pacote de shaders (Victory / ReVictory) na pasta de shaders. Eles usam outro formato e deixam pipelines faltando ou o mundo 3D preto."
            )
        } else if audit.foreign_dxil > 0 {
            format!(
                "Há {n} arquivo(s) desconhecidos na pasta de shaders ({} .dxil de fora). Misturar pacotes de shaders de outras versões (Victory, LarpCity...) deixa pipelines faltando e o mundo 3D preto.",
                audit.foreign_dxil
            )
        } else {
            format!(
                "Há {n} arquivo(s) a mais na pasta de shaders. Limpe para ficar só o que vem com o Brasa."
            )
        };
        let status = if audit.has_victory_marker || audit.foreign_dxil > 0 {
            Status::Bad
        } else {
            Status::Warn
        };
        return Check::new("shaders", title, status, detail).fix("Tirar os shaders de fora", false, false);
    }
    if audit.vodka_files == 0 && !audit.is_source_tree {
        return Check::new(
            "shaders",
            title,
            Status::Bad,
            "A pasta de shaders do Brasa está vazia. Extraia o Brasa inteiro de novo.",
        );
    }
    Check::new(
        "shaders",
        title,
        Status::Ok,
        format!("Limpa ({} shaders do Brasa, nenhum de fora).", audit.vodka_files),
    )
}

/// Programs that remap controllers (and can swap or double buttons) and
/// overlays that hook the game's presentation.
const REMAPPERS: &[(&str, &str)] = &[
    ("ds4windows.exe", "DS4Windows"),
    ("dsx.exe", "DSX"),
    ("rewasd.exe", "reWASD"),
    ("rewasdengine.exe", "reWASD"),
    ("x360ce.exe", "x360ce"),
    ("joytokey.exe", "JoyToKey"),
    ("antimicrox.exe", "AntiMicroX"),
];
const OVERLAYS: &[(&str, &str)] = &[("rtss.exe", "RivaTuner Statistics Server"), ("msiafterburner.exe", "MSI Afterburner")];
/// Programs that hold video memory the whole time (13/12: ~440 MB of an 8 GB card between them),
/// which the game's budget loses: the detail governor then lowers textures from the start.
const VRAM_HOLDERS: &[(&str, &str)] = &[
    ("wallpaper64.exe", "Wallpaper Engine"),
    ("wallpaper32.exe", "Wallpaper Engine"),
    ("amdrsserv.exe", "gravação da AMD (Instant Replay)"),
    ("lively.exe", "Lively Wallpaper"),
];

fn running(list: &[(&str, &'static str)], procs: &[String]) -> Vec<&'static str> {
    let mut found: Vec<&'static str> = list.iter().filter(|(exe, _)| procs.iter().any(|p| p == exe)).map(|(_, n)| *n).collect();
    found.dedup();
    found
}

fn check_controllers(procs: &[String]) -> Check {
    let title = "Programas que remapeiam o controle";
    let found = running(REMAPPERS, procs);
    if found.is_empty() {
        Check::new(
            "remappers",
            title,
            Status::Ok,
            "Nenhum aberto. Se os botões ainda parecerem trocados, desligue o Steam Input para o jogo (se ele estiver na Steam) e o app de remapeamento do próprio controle (ex.: SCUF).",
        )
    } else {
        Check::new(
            "remappers",
            title,
            Status::Warn,
            format!(
                "{} aberto: ele pode trocar gatilhos e bumpers ou mandar cada botão duas vezes. Feche enquanto joga (o Brasa lê controles de Xbox, PlayStation e a maioria dos outros direto).",
                found.join(", ")
            ),
        )
    }
}

fn check_vram_holders(procs: &[String]) -> Option<Check> {
    let found = running(VRAM_HOLDERS, procs);
    (!found.is_empty()).then(|| {
        Check::new(
            "vramholders",
            "Programas que gastam VRAM",
            Status::Warn,
            format!(
                "{} aberto: ocupa VRAM o tempo todo, e numa placa de 8 GB o jogo perde detalhe de textura por isso. Feche antes de jogar (na AMD, desligue Instant Replay no Adrenalin).",
                found.join(", ")
            ),
        )
    })
}

fn check_overlays(procs: &[String]) -> Option<Check> {
    let found = running(OVERLAYS, procs);
    (!found.is_empty()).then(|| {
        Check::new(
            "overlays",
            "Sobreposições",
            Status::Warn,
            format!("{} aberto: a sobreposição dele pode derrubar a geração de quadros ou custar fps. Feche se tiver problemas.", found.join(", ")),
        )
    })
}

#[cfg(windows)]
fn free_gb(path: &Path) -> Option<f64> {
    let drive = path.components().next()?.as_os_str().to_string_lossy().into_owned();
    let text = run("powershell.exe", &["-NoProfile", "-NonInteractive", "-Command", &format!("(Get-PSDrive '{}').Free", drive.trim_end_matches(':'))])?;
    text.trim().parse::<f64>().ok().map(|b| b / (1u64 << 30) as f64)
}

#[cfg(not(windows))]
fn free_gb(_path: &Path) -> Option<f64> {
    None
}

fn check_memory(facts: &Facts, cache_dir: &Path) -> Check {
    let title = "Memória e disco";
    let mut notes = Vec::new();
    let mut status = Status::Ok;
    if facts.ram_gb > 0.0 {
        if facts.ram_gb < 15.0 {
            status = Status::Warn;
            notes.push(format!("{:.0} GB de RAM: o jogo precisa de 16 GB ou mais; mantenha a memória virtual certa e feche outros programas.", facts.ram_gb));
        } else {
            notes.push(format!("{:.0} GB de RAM.", facts.ram_gb));
        }
    }
    if let Some(free) = (!cache_dir.as_os_str().is_empty()).then(|| free_gb(cache_dir)).flatten() {
        if free < 20.0 {
            status = Status::Warn;
            notes.push(format!("Só {free:.0} GB livres no disco do cache de shaders: deixe pelo menos 20 GB livres."));
        } else {
            notes.push(format!("{free:.0} GB livres no disco do cache de shaders."));
        }
    }
    Check::new("memory", title, status, notes.join(" "))
}

/// Every check, for the launcher's config and the settings it read.
pub fn run_checks(config: &Config, root: &Path, console: &str, texture: &str) -> Vec<Check> {
    let facts = facts();
    let procs = processes();
    let exe = &config.paths.larp_exe;
    let mut checks = vec![check_gpu(&facts)];
    checks.extend(check_driver(&facts));
    checks.extend(check_preset(&facts, console, texture));
    checks.push(check_pagefile(&facts));
    checks.extend(check_nvprofile(&facts, exe, root));
    checks.extend(check_gpu_preference(&facts, exe));
    checks.extend(check_hags(&facts));
    checks.push(check_game_files(&config.paths.game_dir));
    checks.push(check_shader_replace(config, root));
    checks.push(check_controllers(&procs));
    checks.extend(check_overlays(&procs));
    checks.extend(check_vram_holders(&procs));
    checks.push(check_memory(&facts, &config.paths.cache_dir));
    checks
}

/// Applies the system fix of check `id` (the preset is the frontend's).
pub fn apply(id: &str, config: &Config, root: &Path) -> Result<String> {
    let exe = &config.paths.larp_exe;
    match id {
        "pagefile" => {
            let drive = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
            let ram_gb = facts().ram_gb;
            let small = ram_gb > 0.0 && ram_gb < SMALL_RAM_GB;
            // fixed on the system drive with little RAM (`check_pagefile`).
            let (value, done) = if small {
                (
                    format!("{drive}\\pagefile.sys {FIXED_PAGEFILE_MB} {FIXED_PAGEFILE_MB}"),
                    format!("Paginação fixa em {} GB no {drive}. Reinicie o Windows para valer.", FIXED_PAGEFILE_MB / 1024),
                )
            } else {
                (format!("{drive}\\pagefile.sys 0 0"), "Paginação no automático. Reinicie o Windows para valer.".to_owned())
            };
            elevated_powershell(&format!(
                "Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management' -Name PagingFiles -Type MultiString -Value '{value}'"
            ))?;
            Ok(done)
        }
        "hags" => {
            elevated_powershell(
                "Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers' -Name HwSchMode -Type DWord -Value 2",
            )?;
            Ok("Agendamento de GPU por hardware ligado. Reinicie o Windows para valer.".into())
        }
        "nvprofile" => {
            if crate::process::run_nvprofile_elevated(exe, root) {
                Ok("NVIDIA shader cache profile applied.".into())
            } else {
                bail!("O perfil NVIDIA não foi aplicado (a permissão de administrador foi negada ou falhou).")
            }
        }
        "gpupref" => {
            let status = command("reg.exe")
                .args(["add", GPU_PREFS_KEY, "/v", &exe.to_string_lossy(), "/t", "REG_SZ", "/d", "GpuPreference=2;", "/f"])
                .status()?;
            if !status.success() {
                bail!("O Windows recusou a escolha de placa.");
            }
            Ok("O vodka.exe agora abre na placa de alto desempenho.".into())
        }
        "shaders" => {
            let dir = resolve_shader_replace_dir(config, root)
                .context("Could not find the shader-replace folder to clean.")?;
            let audit = audit_shader_replace(&dir);
            let mut removed = 0usize;
            for file in &audit.foreign_files {
                fs::remove_file(file)
                    .with_context(|| format!("Removing foreign shader file {}", file.display()))?;
                removed += 1;
            }
            if removed == 0 {
                Ok("A pasta de shaders já está limpa.".into())
            } else {
                Ok(format!(
                    "{removed} arquivo(s) de fora tirados da pasta de shaders. Prepare os shaders de novo se precisar."
                ))
            }
        }
        other => bail!("Nada para aplicar em {other}"),
    }
}

#[cfg(test)]
mod tests {

    #[test]
    fn vram_holders_warn_only_when_running() {
        assert!(check_vram_holders(&["explorer.exe".into()]).is_none());
        let c = check_vram_holders(&["wallpaper64.exe".into(), "amdrsserv.exe".into()]).unwrap();
        assert_eq!(c.status, Status::Warn);
        assert!(c.detail.contains("Wallpaper Engine") && c.detail.contains("Instant Replay"), "{}", c.detail);
    }

    use super::*;

    #[test]
    fn presets_follow_vram() {
        assert_eq!(recommended_preset(5.9), Some(("series-s", "2 levels down")));
        assert_eq!(recommended_preset(8.0), Some(("series-s", "default")));
        assert_eq!(recommended_preset(10.0), Some(("series-s", "default")));
        assert_eq!(recommended_preset(12.0), None);
        assert_eq!(recommended_preset(0.0), None);
    }

    #[test]
    fn a_pc_with_little_ram_gets_a_fixed_pagefile_on_the_ssd() {
        let ram16 = 15 * 1024 + 400;
        let ram32 = 32 * 1024;
        assert_eq!(pagefile_verdict(&Pagefile::Managed, ram16, false), (Status::Warn, PagefileFix::Fixed));
        assert_eq!(pagefile_verdict(&Pagefile::Managed, ram32, false), (Status::Ok, PagefileFix::None));
        assert_eq!(pagefile_verdict(&Pagefile::Custom(28672), ram16, false), (Status::Ok, PagefileFix::None));
        assert_eq!(pagefile_verdict(&Pagefile::Custom(16384), ram16, false), (Status::Bad, PagefileFix::Fixed));
        assert_eq!(pagefile_verdict(&Pagefile::Custom(16384), ram32, false), (Status::Ok, PagefileFix::None));
        assert_eq!(pagefile_verdict(&Pagefile::Custom(8192), ram32, false), (Status::Bad, PagefileFix::Managed));
        assert_eq!(pagefile_verdict(&Pagefile::Custom(28672), ram16, true), (Status::Warn, PagefileFix::Fixed));
        assert_eq!(pagefile_verdict(&Pagefile::None, ram16, false), (Status::Bad, PagefileFix::Fixed));
        assert_eq!(pagefile_verdict(&Pagefile::None, ram32, false), (Status::Bad, PagefileFix::Managed));
    }

    #[test]
    fn pagefile_values_are_read() {
        assert_eq!(parse_pagefile(r"?:\pagefile.sys"), Pagefile::Managed);
        assert_eq!(parse_pagefile(r"C:\pagefile.sys 0 0"), Pagefile::Managed);
        assert_eq!(parse_pagefile(r"C:\pagefile.sys 16 4096"), Pagefile::Custom(4096));
        assert_eq!(parse_pagefile(r"C:\pagefile.sys 1024 2048\0D:\pagefile.sys 8192 32768"), Pagefile::Custom(32768));
        assert_eq!(parse_pagefile(""), Pagefile::None);
        // Issue #236: configured non-C: managed pagefile drive is respected instead of assuming C:.
        assert_eq!(managed_pagefile_drives(r"g:\pagefile.sys 0 0", None, "C:"), vec!["G:"]);
        assert_eq!(
            managed_pagefile_drives(r"C:\pagefile.sys 1024 2048\0G:\pagefile.sys 0 0", None, "C:"),
            vec!["G:"]
        );
        assert_eq!(
            managed_pagefile_drives(r"?:\pagefile.sys", Some(r"\??\G:\pagefile.sys"), "C:"),
            vec!["G:"]
        );
        assert_eq!(managed_pagefile_drives(r"?:\pagefile.sys", None, "C:"), vec!["C:"]);
    }

    #[test]
    fn reg_query_output_is_parsed() {
        let text = "\r\nHKEY_LOCAL_MACHINE\\SYSTEM\\...\\GraphicsDrivers\r\n    HwSchMode    REG_DWORD    0x2\r\n\r\n";
        assert_eq!(parse_reg_value(text, "HwSchMode").as_deref(), Some("0x2"));
        assert_eq!(dword("0x2"), Some(2));
        let text = "    F:\\Games\\vodka.exe    REG_SZ    GpuPreference=2;\r\n";
        assert_eq!(parse_reg_value(text, "F:\\Games\\vodka.exe").as_deref(), Some("GpuPreference=2;"));
    }

    #[test]
    fn nvidia_versions_come_from_the_umd_version() {
        // 32.0.15.7216
        let umd = (32u64 << 48) | (15 << 16) | 7216;
        assert_eq!(nvidia_version(umd), (572, 16));
        // 32.0.16.2147 → 621.47
        assert_eq!(nvidia_version((32u64 << 48) | (16 << 16) | 2147), (621, 47));
    }

    #[test]
    fn shader_replace_audit_flags_and_removes_foreign_packs() {
        assert!(!SHIPPED_SHADERS.is_empty(), "build.rs should populate SHIPPED_SHADERS");
        let temp = tempfile::tempdir().unwrap();
        let dir = temp.path().join("shader-replace");
        fs::create_dir_all(&dir).unwrap();
        let shipped = SHIPPED_SHADERS[0];
        fs::write(dir.join(shipped), b"vodka").unwrap();

        let mut cfg = Config::default();
        cfg.paths.shader_replace = dir.clone();
        let clean = check_shader_replace(&cfg, temp.path());
        assert_eq!(clean.status, Status::Ok);
        assert!(clean.fix.is_none());

        fs::write(dir.join(".shader-pack-version"), b"1").unwrap();
        fs::write(dir.join("a53a7977fe762268.compute.dxil"), b"foreign").unwrap();
        let dirty = check_shader_replace(&cfg, temp.path());
        assert_eq!(dirty.status, Status::Bad);
        assert_eq!(dirty.fix, Some("Tirar os shaders de fora"));
        assert!(dirty.detail.contains("Victory"), "{}", dirty.detail);

        let msg = apply("shaders", &cfg, temp.path()).unwrap();
        assert!(msg.starts_with("2 arquivo(s) de fora"), "{msg}");
        assert!(dir.join(shipped).is_file(), "VODKA's shipped file must remain");
        assert!(!dir.join(".shader-pack-version").exists());
        assert!(!dir.join("a53a7977fe762268.compute.dxil").exists());

        let after = check_shader_replace(&cfg, temp.path());
        assert_eq!(after.status, Status::Ok);
    }
}
