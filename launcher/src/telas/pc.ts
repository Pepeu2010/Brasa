// PC: as checagens do Windows com correção em um clique, e os runtimes ao lado do vodka.exe.
import { api } from '../api'
import { notify, redraw, s, setting } from '../state'
import type { Package, SetupCheck } from '../types'
import { bar, button, card, esc, pct, pill } from '../ui'

export const pc = {
  checks: undefined as SetupCheck[] | undefined,
  runtimes: undefined as Package[] | undefined,
  runtimeMsg: '',
  runtimePct: 0,
  fixing: '',
  shortcut: undefined as boolean | undefined,
}

export async function refreshPc(): Promise<void> {
  const [checks, runtimes, shortcut] = await Promise.allSettled([
    api.pcChecks(s.config, setting('texture_detail')),
    api.runtimes(s.config.paths.larpExe),
    api.desktopShortcut(),
  ])
  if (checks.status === 'fulfilled') pc.checks = checks.value
  if (runtimes.status === 'fulfilled') pc.runtimes = runtimes.value
  if (shortcut.status === 'fulfilled') pc.shortcut = shortcut.value
  redraw()
}

export async function fix(id: string): Promise<void> {
  pc.fixing = id
  redraw()
  try {
    notify(await api.pcFix(s.config, id))
  } catch (error) {
    notify(error, true)
  } finally {
    pc.fixing = ''
    await refreshPc()
  }
}

export async function installRuntimes(id: string | null): Promise<void> {
  pc.runtimeMsg = 'Começando…'
  redraw()
  try {
    pc.runtimes = await api.installRuntimes(s.config.paths.larpExe, id)
    notify('Runtimes instalados.')
  } catch (error) {
    notify(error, true)
  } finally {
    pc.runtimeMsg = ''
    redraw()
  }
}

export function runtimeProgress(message: string, bytes: number, total: number | null): void {
  pc.runtimeMsg = message
  pc.runtimePct = total ? pct(bytes, total) : 0
  redraw()
}

const TONE: Record<SetupCheck['status'], ['ok' | 'warn' | 'bad' | 'info', string]> = {
  ok: ['ok', 'ok'], warn: ['warn', 'atenção'], bad: ['bad', 'problema'], info: ['info', 'info'],
}

function checkRow(c: SetupCheck): string {
  const [tone, word] = TONE[c.status]
  const note = [c.admin ? 'pede administrador' : '', c.reboot ? 'pede reiniciar o PC' : ''].filter(Boolean).join(', ')
  return `<div class="check ${tone}"><div><b>${esc(c.title)}</b> ${pill(word, tone)}<div class="muted">${esc(c.detail)}</div></div>
    ${c.fix ? `<div class="check-fix">${button(pc.fixing === c.id ? 'Corrigindo…' : esc(c.fix), 'fix', { arg: c.id, disabled: !!pc.fixing })}${note ? `<small>${note}</small>` : ''}</div>` : ''}</div>`
}

export function pcScreen(): string {
  const checks = pc.checks
  const bad = checks?.filter(c => c.status === 'bad' || c.status === 'warn').length ?? 0
  const missing = pc.runtimes?.filter(r => r.status === 'Missing') ?? []
  return `<h1>Ajustes do PC ${checks ? (bad ? pill(`${bad} para ver`, 'warn') : pill('tudo certo', 'ok')) : ''}</h1>
    <p class="lead">O que no Windows atrapalha o jogo, com a correção ao lado.</p>
    ${card('Checagens', checks ? checks.map(checkRow).join('') : '<p class="muted">Conferindo…</p>')}
    ${card('Runtimes', `${pc.runtimes?.map(r => `<div class="check ${r.status === 'Missing' ? 'warn' : 'ok'}"><div><b>${esc(r.title)}</b> ${pill(r.status === 'Missing' ? 'falta' : 'instalado', r.status === 'Missing' ? 'warn' : 'ok')}<div class="muted">${esc(r.detail)}</div></div></div>`).join('') ?? ''}
      ${pc.runtimeMsg ? bar(pc.runtimePct, pc.runtimeMsg) : `<div class="actions">${button(missing.length ? `Instalar o que falta (${missing.length})` : 'Reinstalar todos', 'runtimes', { kind: missing.length ? 'primary' : 'ghost' })}</div>`}`)}
    ${card('Atalho', `<label class="inline">${'<input type="checkbox" data-act="shortcut"' + (pc.shortcut ? ' checked' : '') + '>'} Atalho do Brasa na área de trabalho</label>`)}`
}
