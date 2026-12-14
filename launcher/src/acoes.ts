// Jogar, preparar shaders, fechar o jogo, limpar o cache e atualizar.
import { api } from './api'
import { notify, redraw, running, s, saveConfigNow } from './state'
import type { LogLine, ProcessStatus } from './types'
import { mb } from './ui'

export async function refreshPrepared(): Promise<void> {
  if (!s.ready) return
  try {
    s.prepared = await api.shadersPrepared(s.config)
  } catch {
    s.prepared = undefined
  }
  redraw()
}

/** Jogar: prepara os shaders antes quando ainda não estão prontos nesta instalação. */
export async function play(): Promise<void> {
  if (running() || !s.ready || s.busy) return
  await saveConfigNow()
  await refreshPrepared()
  if (s.prepared === false) {
    s.playAfterPrep = true
    await prepare()
    return
  }
  await start('play')
}

export async function prepare(): Promise<void> {
  if (running() || !s.ready || s.busy) return
  s.prepSamples = []
  s.screen = 'shaders'
  await start('shaders')
}

async function start(kind: 'play' | 'shaders'): Promise<void> {
  s.busy = kind === 'play' ? 'Abrindo o jogo…' : 'Começando a preparação…'
  s.notice = undefined
  if (kind === 'play') {
    s.fps = s.frameMs = undefined
    s.startedAt = Date.now()
  }
  redraw()
  try {
    await saveConfigNow()
    await api.start(s.config, kind)
  } catch (error) {
    s.playAfterPrep = false
    s.startedAt = undefined
    notify(error, true)
  } finally {
    s.busy = ''
    redraw()
  }
}

export async function stop(): Promise<void> {
  if (!running()) return
  s.playAfterPrep = false
  try {
    await api.stop()
  } catch (error) {
    notify(error, true)
  }
}

export function onStatus(status: ProcessStatus): void {
  const was = s.process?.active
  s.process = status
  if (status.kind === 'shaders' && status.active) {
    const made = status.pipelines ?? status.done ?? 0
    s.prepSamples.push([Date.now(), made])
    if (s.prepSamples.length > 120) s.prepSamples.shift()
  }
  if (was && !status.active) {
    if (status.kind === 'shaders') {
      const next = s.playAfterPrep && !status.failed
      s.playAfterPrep = false
      if (!status.failed) s.prepared = true
      if (status.failed) notify(status.message || 'A preparação dos shaders falhou.', true)
      if (next) void start('play')
    } else if (status.kind === 'play') {
      s.startedAt = undefined
      if (status.failed) {
        notify(status.message || 'O jogo fechou com erro.', true, [['Ver o relatório', 'crash-report']])
      }
    }
  }
  redraw()
}

const FPS = /\b(\d+(?:\.\d+)?)\s*fps(?:,\s*(\d+(?:\.\d+)?)\s*ms\/frame)?/i

export function onLog(lines: LogLine[]): void {
  s.log.push(...lines)
  if (s.log.length > 3000) s.log.splice(0, s.log.length - 3000)
  if (s.process?.kind === 'play') {
    for (const { text } of lines) {
      const m = text.match(FPS)
      if (!m) continue
      s.fps = Number.parseFloat(m[1])
      if (m[2]) s.frameMs = Number.parseFloat(m[2])
    }
  }
  if (s.screen === 'ajuda' || s.process?.kind === 'play') redraw()
}

/** Apaga o cache de shaders e pipelines e prepara de novo. */
export async function cleanAndPrepare(): Promise<void> {
  if (running()) {
    notify('Feche o jogo antes de limpar o cache.', true)
    return
  }
  try {
    const check = await api.cacheCheck(s.config)
    const report = await api.cleanCache(s.config)
    s.config.launch.cacheEpoch = check.epoch
    await saveConfigNow()
    s.prepared = false
    notify(`Cache apagado (${mb(report.freed)}). Preparando os shaders de novo.`)
  } catch (error) {
    notify(error, true)
    return
  }
  await prepare()
}

/** Na abertura: uma versão com motor novo pede o cache limpo; depois de uma atualização, limpa sozinho. */
export async function checkCacheEpoch(): Promise<void> {
  try {
    const check = await api.cacheCheck(s.config)
    if (check.mark) return void (await cleanAndPrepare())
    if (!check.oldEpoch) return
    if (!check.hasCache) {
      s.config.launch.cacheEpoch = check.epoch
      await saveConfigNow()
      return
    }
    notify(
      'Esta versão traz um motor novo: o cache de shaders antigo precisa ser apagado e preparado de novo (alguns minutos, uma vez só). Saves e configurações ficam.',
      false,
      [['Limpar e preparar agora', 'clean-prepare'], ['Depois', 'dismiss']],
    )
  } catch {
    // sem a checagem o jogo ainda abre; ela volta na próxima abertura
  }
}

const testChannel = () => s.config.launch.updateChannel === 'test'

export async function checkUpdate(manual: boolean): Promise<void> {
  try {
    s.update = await api.checkUpdate(testChannel())
    if (manual && (!s.update.updateAvailable || s.update.downgrade)) notify(`O Brasa ${s.update.currentVersion} já é a versão mais nova.`)
  } catch (error) {
    if (manual) notify(error, true)
  }
  redraw()
}

export async function installUpdate(): Promise<void> {
  if (running()) return notify('Feche o jogo antes de atualizar.', true)
  try {
    // a versão nova abre com o cache limpo e prepara os shaders de novo (cache_check.mark)
    await api.markCleanAfterUpdate()
  } catch {
    // a próxima abertura pergunta de novo
  }
  s.updateProgress = { stage: 'checking', message: 'Começando a atualização…', bytes: 0, total: null }
  redraw()
  try {
    await api.installUpdate(s.config.paths.larpExe, testChannel())
  } catch (error) {
    s.updateProgress = undefined
    notify(error, true)
  }
}
