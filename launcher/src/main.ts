// O launcher do Brasa: a moldura, a navegação, a abertura e o encaminhamento dos cliques.
import './fonts.css'
import './brasa.css'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { open } from '@tauri-apps/plugin-dialog'
import { checkCacheEpoch, checkUpdate, cleanAndPrepare, installUpdate, onLog, onStatus, play, prepare, refreshPrepared, stop } from './acoes'
import { api, events } from './api'
import { notify, onRedraw, redraw, running, s, saveConfigNow, saveConfigSoon, setSettings, type Screen } from './state'
import { ajuda, ajudaState } from './telas/ajuda'
import { avancado, lafy } from './telas/avancado'
import { captured, controles, keyName, keys, loadBindings, mouseName, resetBindings, saveBindings } from './telas/controles'
import { graficos } from './telas/graficos'
import { inicio } from './telas/inicio'
import { fix, installRuntimes, pc, pcScreen, refreshPc, runtimeProgress } from './telas/pc'
import { collectSaves, saveFound, saves, savesScreen, scanSaves, useSave } from './telas/saves'
import { shaders } from './telas/shaders'
import type { Paths, Tier } from './types'
import { button, esc, FLAME } from './ui'

/** A versão da VODKA em que o motor se baseia (.brasa/version.ps1 grava aqui). */
const VODKA_BASE = '0.7.0'

const NAV: [Screen, string, string][] = [
  ['inicio', 'Início', 'M4 11 12 4l8 7v9h-5v-6H9v6H4z'],
  ['graficos', 'Gráficos', 'M3 5h18v12H3zM8 21h8M12 17v4'],
  ['shaders', 'Shaders', 'M12 3 3 8l9 5 9-5zM3 13l9 5 9-5'],
  ['controles', 'Controles', 'M6 9h12a4 4 0 0 1 0 8l-2-2H8l-2 2a4 4 0 0 1 0-8zM8 12v2M7 13h2M16 12h.01M18 14h.01'],
  ['saves', 'Saves', 'M5 3h11l3 3v15H5zM8 3v6h8V3M8 21v-7h8v7'],
  ['pc', 'Ajustes do PC', 'M4 4h16v11H4zM9 20h6M12 15v5'],
  ['ajuda', 'Ajuda', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01'],
  ['avancado', 'Avançado', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .3-1.5-1.5.3-2-3-1-1 2h-2l-1-2-3 1 .3 2L5 7.7 3 7.4 2 10.4l2 1v1.2l-2 1 1 3 2-.3 1.5 1.5-.3 2 3 1 1-2h2l1 2 3-1-.3-2 1.5-1.5 2 .3 1-3-2-1z'],
]

const SCREENS: Record<Screen, () => string> = {
  inicio, graficos, shaders, controles, saves: savesScreen, pc: pcScreen, ajuda, avancado,
}

const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`

function statusText(): string {
  const p = s.process
  if (s.busy) return s.busy
  if (p?.active) return p.kind === 'play' ? `Jogando${s.fps ? ` · ${s.fps.toFixed(0)} fps` : ''}` : 'Preparando shaders'
  return s.ready ? (s.prepared === false ? 'Shaders por preparar' : 'Pronto') : 'Falta a pasta do jogo'
}

function noticeHtml(): string {
  const n = s.notice
  if (!n) return ''
  const actions = (n.actions ?? []).map(([label, act], i) => button(esc(label), act, { kind: i === 0 ? 'primary' : 'ghost' })).join('')
  return `<div class="notice ${n.error ? 'error' : ''}"><p>${esc(n.text)}</p><div class="actions">${actions}${n.actions?.some(([, a]) => a === 'dismiss') ? '' : button('Fechar', 'dismiss', { kind: 'ghost' })}</div></div>`
}

function frame(): void {
  document.querySelector('#app')!.innerHTML = `
    <header class="titlebar" data-tauri-drag-region>
      <div class="brand" data-tauri-drag-region><span class="flame">${FLAME}</span><b>BRASA</b><small id="version"></small></div>
      <div class="status" id="status" data-tauri-drag-region></div>
      <div class="winbtns"><button type="button" data-win="min" aria-label="Minimizar">–</button><button type="button" data-win="max" aria-label="Maximizar">□</button><button type="button" data-win="close" class="close" aria-label="Fechar">✕</button></div>
    </header>
    <nav class="side" id="nav"></nav>
    <main class="content" id="content"></main>`
}

let pending = false
let lastDraw = 0
/** Redesenha no próximo quadro; com um menu aberto ou o mouse num controle deslizante, espera. */
function draw(): void {
  if (pending) return
  pending = true
  requestAnimationFrame(() => {
    pending = false
    const active = document.activeElement
    if (active instanceof HTMLSelectElement || (active instanceof HTMLInputElement && active.type === 'range')) {
      window.setTimeout(draw, 400)
      return
    }
    // log ao vivo: no máximo 4 redesenhos por segundo
    if (Date.now() - lastDraw < 250) {
      window.setTimeout(draw, 250)
      return
    }
    lastDraw = Date.now()
    document.querySelector('#version')!.textContent = s.boot ? `v${s.boot.appVersion}` : ''
    document.querySelector('#status')!.innerHTML = `<span class="dot ${s.process?.active ? 'live' : s.ready ? 'ok' : 'warn'}"></span>${esc(statusText())}`
    document.querySelector('#nav')!.innerHTML = NAV.map(([id, label, d]) =>
      `<button type="button" class="${s.screen === id ? 'on' : ''}" data-act="go" data-arg="${id}">${icon(d)}<span>${label}</span></button>`).join('')
      + `<div class="side-foot">base VODKA ${VODKA_BASE}<br>GPL-3.0</div>`
    const content = document.querySelector<HTMLElement>('#content')!
    if (!s.boot) {
      content.innerHTML = '<p class="muted">Abrindo…</p>'
      return
    }
    content.innerHTML = noticeHtml() + SCREENS[s.screen]()
    const log = document.querySelector('#log')
    if (log) log.scrollTop = log.scrollHeight
  })
}

async function refreshReady(): Promise<void> {
  const keys: (keyof Paths)[] = ['gameDir', 'larpExe', 'dataDir', 'cacheDir']
  const results = await Promise.allSettled(keys.map(k => api.checkPath(k, s.config.paths[k])))
  s.pathErrors = {}
  results.forEach((r, i) => {
    if (r.status === 'rejected') s.pathErrors[keys[i]] = s.config.paths[keys[i]] ? String(r.reason) : 'Não escolhida.'
  })
  s.ready = results.every(r => r.status === 'fulfilled')
  if (s.ready) {
    await loadSettings()
    await refreshPrepared()
  }
  redraw()
}

async function loadSettings(): Promise<void> {
  try {
    s.settings = await api.loadSettings(s.config.paths.dataDir)
  } catch {
    s.settings = {}
  }
}

async function refreshMemory(): Promise<void> {
  try {
    s.memory = await api.memory()
    redraw()
  } catch {
    // sem a leitura a tela só não mostra a RAM
  }
}

async function go(screen: Screen): Promise<void> {
  s.screen = screen
  redraw()
  if (screen === 'controles' && !keys.bindings) await loadBindings()
  if (screen === 'saves' && !saves.overview) await scanSaves(false)
  if (screen === 'pc') await refreshPc()
  if (screen === 'ajuda') ajudaState.crash = await api.lastCrash().catch(() => null)
  if ((screen === 'graficos' || screen === 'inicio') && !running()) await loadSettings()
  if (screen === 'shaders' || screen === 'inicio') await refreshMemory()
  redraw()
}

async function pickPath(key: keyof Paths): Promise<void> {
  const exe = key === 'larpExe'
  const chosen = await open(exe ? { filters: [{ name: 'vodka.exe', extensions: ['exe'] }] } : { directory: true })
  if (typeof chosen !== 'string') return
  s.config.paths[key] = chosen
  await saveConfigNow()
  await refreshReady()
}

function applyPreset(tier: Tier): void {
  const pairs = s.presets?.presets.find(([t]) => t === tier)?.[1]
  if (pairs) void setSettings(Object.fromEntries(pairs))
}

/** Um valor mudou numa tela: `launch.x` é a config do launcher, `game.x` o settings.ini, `bind.x` as teclas. */
function set(path: string, value: string | boolean): void {
  const [scope, key] = path.split('.')
  if (scope === 'launch') {
    ;(s.config.launch as Record<string, unknown>)[key] = value
    saveConfigSoon()
    redraw()
  } else if (scope === 'game') {
    void setSettings({ [key]: String(value) })
  } else if (scope === 'bind' && keys.bindings) {
    const b = keys.bindings as unknown as Record<string, unknown>
    b[key] = typeof b[key] === 'number' ? Number(value) : value
    void saveBindings()
  } else if (scope === 'help') {
    ajudaState.page = value as typeof ajudaState.page
    redraw()
  }
}

const ACTIONS: Record<string, (arg: string, el: HTMLElement) => unknown> = {
  go: arg => go(arg as Screen),
  play: () => play(),
  stop: () => stop(),
  prepare: () => prepare(),
  'clean-prepare': () => { s.notice = undefined; return cleanAndPrepare() },
  preset: arg => applyPreset(arg as Tier),
  'pick-path': arg => pickPath(arg as keyof Paths),
  'open-folder': arg => api.openFolder(arg),
  link: arg => api.openLink(arg),
  releases: () => api.openLink('brasa-releases'),
  update: () => installUpdate(),
  'check-update': () => checkUpdate(true),
  dismiss: () => { s.notice = undefined; redraw() },
  'crash-report': () => api.openCrashReport(),
  'open-logs': () => api.openLogs(),
  capture: arg => { keys.capturing = arg; redraw() },
  'reset-keys': () => resetBindings(),
  'scan-saves': () => scanSaves(true),
  'collect-saves': () => collectSaves(),
  'use-save': arg => useSave(arg),
  fix: arg => fix(arg),
  runtimes: () => installRuntimes(null),
  shortcut: (_, el) => api.setDesktopShortcut((el as HTMLInputElement).checked).then(v => { pc.shortcut = v; redraw() }),
  'clean-all': async () => {
    if (running()) return notify('Feche o jogo antes de limpar.', true)
    if (!window.confirm('Apagar o cache, as configurações e os logs do Brasa? Os saves ficam.')) return
    const r = await api.cleanAll(s.config, true)
    notify(`Limpo: ${Math.round(r.freed / 2 ** 20)} MB liberados. Feche e abra o launcher.`)
  },
}

function wire(): void {
  document.addEventListener('click', event => {
    const target = event.target as HTMLElement
    const win = target.closest<HTMLElement>('[data-win]')?.dataset.win
    if (win) {
      const w = getCurrentWindow()
      void (win === 'min' ? w.minimize() : win === 'max' ? w.toggleMaximize() : w.close())
      return
    }
    const pick = target.closest<HTMLElement>('[data-pick]')
    if (pick) return set(pick.dataset.pick!, pick.dataset.arg ?? '')
    const el = target.closest<HTMLElement>('[data-act]')
    if (!el || (el as HTMLButtonElement).disabled) return
    const run = ACTIONS[el.dataset.act!]
    if (run) void Promise.resolve(run(el.dataset.arg ?? '', el)).catch(e => notify(e, true))
  })
  document.addEventListener('change', event => {
    const el = event.target as HTMLInputElement | HTMLSelectElement
    const path = el.dataset.set
    if (!path) return
    set(path, el instanceof HTMLInputElement && el.type === 'checkbox' ? el.checked : el.value)
  })
  // a próxima tecla ou botão do mouse vai para a ação que espera
  document.addEventListener('keydown', event => {
    if (!keys.capturing) return
    event.preventDefault()
    const name = event.code === 'Escape' ? 'Esc' : keyName(event.code)
    if (name) captured(name)
  }, true)
  document.addEventListener('mousedown', event => {
    if (!keys.capturing || (event.target as HTMLElement).closest(`[data-arg="${keys.capturing}"]`)) return
    event.preventDefault()
    captured(mouseName(event.button) ?? null)
  }, true)
  document.addEventListener('wheel', event => {
    if (keys.capturing) captured(event.deltaY < 0 ? 'WheelUp' : 'WheelDown')
  })
  document.addEventListener('contextmenu', event => event.preventDefault())
}

async function boot(): Promise<void> {
  frame()
  onRedraw(draw)
  wire()
  redraw()
  await Promise.all([
    events.status(status => {
      const ended = s.process?.active && !status.active && status.kind === 'play'
      onStatus(status)
      if (ended) void loadSettings().then(redraw)
    }),
    events.log(onLog),
    events.saveFound(saveFound),
    events.runtime(p => runtimeProgress(p.message, p.bytes, p.total)),
    events.update(p => { s.updateProgress = p; redraw() }),
  ])
  try {
    s.boot = await api.bootstrap()
  } catch (error) {
    document.querySelector('#content')!.innerHTML = `<div class="notice error"><p>O launcher não abriu: ${esc(error)}</p></div>`
    return
  }
  s.config = s.boot.config
  s.definitions = s.boot.definitions
  const [hw, presets] = await Promise.allSettled([api.hardware(), api.presets()])
  if (hw.status === 'fulfilled') s.hardware = hw.value
  if (presets.status === 'fulfilled') s.presets = presets.value
  await Promise.all([refreshReady(), refreshMemory()])
  if (s.boot.notice) notify(s.boot.notice)
  const missing = await api.packageMissing().catch(() => [] as string[])
  if (missing.length) {
    notify(`Faltam ${missing.length} arquivo(s) desta versão ao lado do launcher (${missing.slice(0, 3).join(', ')}…). Baixe o pacote completo de novo.`, true, [['Ver as versões', 'releases']])
  } else if (localStorage.getItem('brasa.version') !== s.boot.appVersion) {
    localStorage.setItem('brasa.version', s.boot.appVersion)
    notify(`Brasa ${s.boot.appVersion}: launcher novo. As novidades estão em Ajuda › Correções e novidades.`)
  }
  await checkCacheEpoch()
  lafy.available = await api.lafyLoad(s.config.paths.larpExe).then(l => l.available || l.installed, () => false)
  if (s.config.launch.autoUpdate) void checkUpdate(false)
  // a RAM livre muda o tempo todo: nas telas que mostram, lê de novo a cada 2 s
  window.setInterval(() => {
    if ((s.screen === 'shaders' || s.screen === 'inicio') && !running()) void refreshMemory()
  }, 2000)
  redraw()
}

void boot()
