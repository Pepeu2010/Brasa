//! VIctory 8 GB (2026-12-10): what the VODKA 0.4.14 engine (`larp-gpu`, `larp-hle` and the app
//! of skuza-oss/vodka) asks of its translator that this one, the larp AMD channel's (larp
//! 1.2.3-amd.2 dfb8574 + port-gellhorn v0.10.0, our `victory-rx6600`), does not have. VODKA's own
//! translator emits compute programs that AMD's compiler (`amdxc64.dll+0xd5aab0`, RX 6600) crashes
//! on; this one's translations of the same programs compile. Nothing here changes a translation:
//!
//! - NVIDIA-only forms: never on (`host_float_bits` 0); `USER_ZERO` is a user-data kind this
//!   translator never emits (the engine answers 0 for it).
//! - The screen effects VODKA strips by patching programs (depth of field, vignette, dark edges,
//!   heat haze): not here; every program keeps them (as with VODKA's defaults).
//! - `host_amd`, `host_max_wave`: this translator's own values, by VODKA's names.

use std::sync::atomic::{AtomicBool, Ordering};

/// A user-data kind VODKA's translator adds to rows for NVIDIA's drivers (LarpCity #2811). This
/// translator never emits it; the engine answers 0 for it.
pub const USER_ZERO: u32 = 0x10a;

static HOST_NVIDIA: AtomicBool = AtomicBool::new(false);

/// The host GPU is NVIDIA's (only kept: no form of this translator reads it).
pub fn set_host_nvidia(on: bool) {
    HOST_NVIDIA.store(on, Ordering::Relaxed);
}

/// Whether [`set_host_nvidia`] said the host GPU is NVIDIA's.
pub fn host_nvidia() -> bool {
    HOST_NVIDIA.load(Ordering::Relaxed)
}

/// VODKA's NVIDIA float forms (`LARP_HOST_FLOAT`): none here.
pub fn host_float_bits() -> u32 {
    0
}

/// Whether the host GPU is AMD's under Windows (`super::set_host_amd`).
pub fn host_amd() -> bool {
    super::lower::host_is_amd()
}

/// The widest wave the host GPU runs, as `super::set_host_max_wave` set it (0: not known).
pub fn host_max_wave() -> u32 {
    super::lower::host_max_wave_value()
}

/// Which screen effects a translation leaves out (VODKA's `postfx::Strips`).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Strips {
    pub vignette: bool,
    pub gradient: bool,
    pub dof: bool,
    pub heat_haze: bool,
}

impl Strips {
    pub fn any(self) -> bool {
        self != Strips::default()
    }
}

/// `f` as is: no effect is stripped by this translator.
pub fn with_postfx_strips<R>(_strips: Strips, f: impl FnOnce() -> R) -> R {
    f()
}

/// None: no program is changed for a screen effect here.
pub fn postfx_strips_for(_container: &[u8], _asked: Strips) -> Strips {
    Strips::default()
}

/// VODKA's name for [`host_amd`], which its Radeon code calls.
pub fn host_is_amd() -> bool {
    host_amd()
}

/// VODKA's translator keys its "kills go on" policy by Radeon generation;
/// the larp AMD translator here has none, so nothing goes into the keys.
pub fn kills_go_on_key() -> Option<String> {
    None
}

/// an RX 6000 (Navi 21-24) by its PCI device id, the rule the larp AMD channel's
/// RX 6000 fix went by here (`set_host_rdna2`).
pub fn rdna2_device(device: u32) -> bool {
    matches!(device, 0x73a0..=0x73ff | 0x7420..=0x743f)
}

/// the coherent views of this translator (`lower`).
pub fn coherent_views_enabled() -> bool {
    super::lower::coherent_views_on()
}
