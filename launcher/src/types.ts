// Os formatos que o backend em Rust devolve (serde em camelCase).

export type Values = Record<string, string>
export type ProcessKind = 'play' | 'shaders' | 'profile'

export interface Paths {
  gameDir: string
  larpExe: string
  dataDir: string
  cacheDir: string
  bindings: string
  shaderReplace: string
}

// O launcher só mexe nos campos que mostra; os outros voltam ao backend como vieram.
export interface LaunchOptions {
  console: string
  resolution: string
  skipIntro: boolean
  perfOverlay: boolean
  vsync: boolean
  allowTearing: boolean
  exclusiveFullscreen: boolean
  fillScreen: string
  rtOff: boolean
  vramSaver: boolean
  waterFix: boolean
  vramHold: string
  detailGovernor: string
  asyncCompute: boolean
  lazyPipelines: boolean
  antiLag: boolean
  autoUpdate: boolean
  updateChannel: string
  keyboardMouse: boolean
  prompts: string
  psPad: string
  dsTriggers: boolean
  kerosene: boolean
  lafyMusic: boolean
  cacheEpoch: number
  [other: string]: unknown
}

export interface Config {
  paths: Paths
  launch: LaunchOptions
  theme: unknown
}

export interface Definition {
  key: string
  label: string
  description: string
  choices: string[]
  defaultDetail: string | null
  advanced: boolean
  launchOnly: boolean
}

export interface Bootstrap {
  appVersion: string
  config: Config
  definitions: Definition[]
  notice: string | null
}

export interface Hardware {
  gpu: string | null
  vramBytes: number | null
  logicalCores: number
  os: string
}

export interface Memory {
  totalBytes: number
  availBytes: number
  commitAvailBytes: number
}

export type Tier = 'maximo' | 'ultra' | 'alto' | 'medio' | 'baixo' | 'minimo'

export interface Presets {
  recommended: Tier
  presets: [Tier, [string, string][]][]
}

export interface ProcessStatus {
  kind: ProcessKind
  active: boolean
  message: string
  done: number | null
  total: number | null
  scanned: number | null
  scanTotal: number | null
  pipelines: number | null
  pipelinesTotal: number | null
  failed: boolean
}

export interface LogLine {
  source: string
  text: string
}

export interface CacheCheck {
  mark: boolean
  oldEpoch: boolean
  hasCache: boolean
  epoch: number
}

export interface CleanReport {
  removed: string[]
  failed: string[]
  freed: number
}

export interface UpdateInfo {
  currentVersion: string
  latestVersion: string
  updateAvailable: boolean
  /** A oferecida é mais velha que a instalada: só a pedido. */
  downgrade: boolean
  releaseName: string
  notes: string
}

export interface UpdateProgress {
  stage: string
  message: string
  bytes: number
  total: number | null
}

export interface SetupCheck {
  id: string
  title: string
  status: 'ok' | 'warn' | 'bad' | 'info'
  detail: string
  fix?: string | null
  admin: boolean
  reboot: boolean
}

export interface Package {
  id: string
  title: string
  detail: string
  folder: string
  status: 'Verified' | 'Installed' | 'Missing'
  missing: string[]
  mismatched: string[]
}

export interface RuntimeProgress {
  id: string
  message: string
  bytes: number
  total: number | null
}

export interface SaveSource {
  saves: string
  label: string
  kind: 'current' | 'library' | 'backup' | 'pc'
  slots: number
  containers: number
  newest: number
  bytes: number
}

export interface SaveOverview {
  current: SaveSource | null
  currentDir: string
  library: string
  lastFound: string | null
  sources: SaveSource[]
}

export interface LastCrash {
  when: string
  fresh: boolean
  lines: string[]
}

export interface Bindings {
  sensitivity: number
  nativeAim: boolean
  aimSensitivity: number
  invertY: boolean
  menuMouse: boolean
  prompts: string
  keyboardDriving: boolean
  vehicleAutoCenter: string
  nativeActions: boolean
  wheelWeaponSwitch: boolean
  sprintMode: string
  keys: Record<string, string[]>
}

export interface BindingsPayload {
  path: string
  exists: boolean
  bindings: Bindings
}

export interface LafySettings {
  available: boolean
  installed: boolean
  musicDir: string
  [other: string]: unknown
}
