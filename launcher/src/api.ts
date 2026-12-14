// Uma função por comando do backend (launcher/src-tauri/src/main.rs).
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import type {
  Bindings, BindingsPayload, Bootstrap, CacheCheck, CleanReport, Config, Hardware, LafySettings, LastCrash, LogLine,
  Memory, Package, Presets, ProcessKind, ProcessStatus, RuntimeProgress, SaveOverview, SaveSource, SetupCheck,
  UpdateInfo, UpdateProgress, Values,
} from './types'

export const api = {
  bootstrap: () => invoke<Bootstrap>('bootstrap'),
  hardware: () => invoke<Hardware>('hardware_info'),
  memory: () => invoke<Memory>('memory_info'),
  presets: () => invoke<Presets>('graphics_presets'),
  packageMissing: () => invoke<string[]>('package_missing'),
  checkPath: (key: string, path: string) => invoke<void>('check_path', { key, path }),
  saveConfig: (config: Config) => invoke<void>('save_config', { config }),
  loadSettings: (dataDir: string) => invoke<Values>('load_settings', { dataDir }),
  saveSettings: (dataDir: string, changes: Values) => invoke<Values>('save_settings', { dataDir, changes }),

  start: (config: Config, kind: ProcessKind) => invoke<void>('start_process', { config, kind, changes: {}, lang: 'pt' }),
  stop: () => invoke<void>('stop_process'),
  shadersPrepared: (config: Config) => invoke<boolean>('shaders_prepared', { config }),
  cacheCheck: (config: Config) => invoke<CacheCheck>('cache_check', { config }),
  cleanCache: (config: Config) => invoke<CleanReport>('clean_cache', { config }),
  cleanAll: (config: Config, keepSaves: boolean) => invoke<CleanReport>('clean_all', { config, keepSaves }),
  markCleanAfterUpdate: () => invoke<void>('mark_clean_after_update'),

  checkUpdate: (test: boolean) => invoke<UpdateInfo>('check_update', { test }),
  installUpdate: (larpExe: string, test: boolean) => invoke<UpdateInfo>('install_update', { larpExe, tag: null, test }),

  pcChecks: (config: Config, texture: string) =>
    invoke<SetupCheck[]>('pc_checks', { config, console: config.launch.console, texture }),
  pcFix: (config: Config, id: string) => invoke<string>('pc_fix', { config, id }),
  runtimes: (larpExe: string) => invoke<Package[]>('runtime_status', { larpExe }),
  installRuntimes: (larpExe: string, id: string | null) => invoke<Package[]>('install_runtimes', { larpExe, id }),
  desktopShortcut: () => invoke<boolean>('desktop_shortcut'),
  setDesktopShortcut: (on: boolean) => invoke<boolean>('set_desktop_shortcut', { on }),

  savesScan: (dataDir: string, wholePc: boolean) => invoke<SaveOverview>('saves_scan', { dataDir, extra: null, wholePc }),
  savesCollect: (dataDir: string) => invoke<{ added: number; known: number }>('saves_collect', { dataDir, extra: null }),
  savesUse: (source: string, dataDir: string) =>
    invoke<{ containers: number; slots: number; backup: string | null }>('saves_use', { source, dataDir }),

  loadBindings: (bindingsPath: string, gameDir: string) => invoke<BindingsPayload>('load_bindings', { bindingsPath, gameDir }),
  saveBindings: (bindingsPath: string, gameDir: string, bindings: Bindings) =>
    invoke<BindingsPayload>('save_bindings', { bindingsPath, gameDir, bindings }),
  resetBindings: (bindingsPath: string, gameDir: string) => invoke<BindingsPayload>('reset_bindings', { bindingsPath, gameDir }),

  lafyLoad: (larpExe: string) => invoke<LafySettings>('lafy_load', { larpExe }),

  openFolder: (path: string) => invoke<void>('open_folder', { path }),
  openLink: (name: string) => invoke<void>('open_link', { name }),
  openLogs: () => invoke<void>('open_logs'),
  lastCrash: () => invoke<LastCrash | null>('last_crash'),
  openCrashReport: () => invoke<void>('open_crash_report'),
}

export const events = {
  status: (f: (s: ProcessStatus) => void) => listen<ProcessStatus>('process-status', e => f(e.payload)),
  log: (f: (lines: LogLine[]) => void) => listen<LogLine[]>('process-log', e => f(e.payload)),
  saveFound: (f: (s: SaveSource) => void) => listen<SaveSource>('saves-found', e => f(e.payload)),
  runtime: (f: (p: RuntimeProgress) => void) => listen<RuntimeProgress>('runtime-progress', e => f(e.payload)),
  update: (f: (p: UpdateProgress) => void) => listen<UpdateProgress>('update-progress', e => f(e.payload)),
}
