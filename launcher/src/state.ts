// O estado do launcher num lugar só. Quem muda algo chama `redraw()`.
import { api } from './api'
import type { Bootstrap, Config, Definition, Hardware, LogLine, Memory, Presets, ProcessStatus, UpdateInfo, UpdateProgress, Values } from './types'

export type Screen = 'inicio' | 'graficos' | 'shaders' | 'controles' | 'saves' | 'pc' | 'ajuda' | 'avancado'

export interface Notice {
  text: string
  error?: boolean
  actions?: [string, string][] // [rótulo, ação]
}

export const s = {
  screen: 'inicio' as Screen,
  boot: undefined as Bootstrap | undefined,
  config: undefined as unknown as Config,
  definitions: [] as Definition[],
  settings: {} as Values,
  hardware: undefined as Hardware | undefined,
  memory: undefined as Memory | undefined,
  presets: undefined as Presets | undefined,
  ready: false,
  pathErrors: {} as Record<string, string>,
  prepared: undefined as boolean | undefined,
  process: undefined as ProcessStatus | undefined,
  /** Jogar depois que a preparação dos shaders terminar. */
  playAfterPrep: false,
  log: [] as LogLine[],
  fps: undefined as number | undefined,
  frameMs: undefined as number | undefined,
  startedAt: undefined as number | undefined,
  /** Amostras (tempo, pipelines prontos) para a taxa e o tempo restante da preparação. */
  prepSamples: [] as [number, number][],
  notice: undefined as Notice | undefined,
  update: undefined as UpdateInfo | undefined,
  updateProgress: undefined as UpdateProgress | undefined,
  busy: '' as string,
}

let draw: () => void = () => {}
export const onRedraw = (f: () => void) => { draw = f }
export const redraw = () => draw()

export function notify(text: unknown, error = false, actions?: [string, string][]): void {
  s.notice = { text: String(text), error, actions }
  redraw()
}

export const running = () => !!s.process?.active

let configTimer: number | undefined
/** Grava a config logo depois da última mudança (várias chaves seguidas viram uma gravação). */
export function saveConfigSoon(): void {
  window.clearTimeout(configTimer)
  configTimer = window.setTimeout(() => void saveConfigNow(), 250)
}

export async function saveConfigNow(): Promise<void> {
  window.clearTimeout(configTimer)
  try {
    await api.saveConfig(s.config)
  } catch (error) {
    notify(error, true)
  }
}

/** Grava opções do settings.ini do jogo (as mesmas do F10). */
export async function setSettings(changes: Values): Promise<void> {
  try {
    s.settings = await api.saveSettings(s.config.paths.dataDir, changes)
  } catch (error) {
    notify(error, true)
  }
  redraw()
}

/** O valor de uma opção do jogo, ou "default" quando o jogador nunca mexeu. */
export const setting = (key: string) => s.settings[key] ?? 'default'
