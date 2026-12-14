// Saves: o save em uso, os achados no PC (de outras builds) e a troca.
import { api } from '../api'
import { notify, redraw, s } from '../state'
import type { SaveOverview, SaveSource } from '../types'
import { button, card, esc, pill } from '../ui'

export const saves = {
  overview: undefined as SaveOverview | undefined,
  scanning: false,
}

export async function scanSaves(wholePc: boolean): Promise<void> {
  saves.scanning = true
  redraw()
  try {
    saves.overview = await api.savesScan(s.config.paths.dataDir, wholePc)
  } catch (error) {
    notify(error, true)
  } finally {
    saves.scanning = false
    redraw()
  }
}

export function saveFound(source: SaveSource): void {
  const o = saves.overview
  if (!o || o.sources.some(x => x.saves === source.saves)) return
  o.sources.push(source)
  redraw()
}

export async function useSave(path: string): Promise<void> {
  try {
    const used = await api.savesUse(path, s.config.paths.dataDir)
    notify(`Save trocado: ${used.slots} slot(s).${used.backup ? ` O anterior foi guardado em ${used.backup}.` : ''}`)
    await scanSaves(false)
  } catch (error) {
    notify(error, true)
  }
}

export async function collectSaves(): Promise<void> {
  try {
    const got = await api.savesCollect(s.config.paths.dataDir)
    notify(`${got.added} save(s) novo(s) guardado(s) na biblioteca (${got.known} já estavam lá).`)
    await scanSaves(false)
  } catch (error) {
    notify(error, true)
  }
}

const when = (secs: number) => (secs ? new Date(secs * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '–')
const KIND: Record<SaveSource['kind'], string> = { current: 'em uso', library: 'biblioteca', backup: 'cópia de segurança', pc: 'achado no PC' }

function sourceRow(x: SaveSource, current: boolean): string {
  return `<div class="save"><div><b>${esc(x.label)}</b> ${pill(KIND[x.kind], current ? 'ok' : 'info')}
      <div class="muted">${x.slots} slot(s) · último em ${when(x.newest)}</div></div>
    <div class="actions">${button('Abrir a pasta', 'open-folder', { kind: 'ghost', arg: x.saves })}${current ? '' : button('Usar este', 'use-save', { arg: x.saves })}</div></div>`
}

export function savesScreen(): string {
  const o = saves.overview
  const list = o?.sources.filter(x => x.saves !== o.current?.saves) ?? []
  return `<h1>Saves</h1>
    <p class="lead">O Brasa acha os saves do jogo de outras builds instaladas no PC. Ao usar um, o save atual é guardado antes.</p>
    ${card('Em uso', o?.current ? sourceRow(o.current, true) : `<p class="muted">${o ? 'Nenhum save ainda: ele aparece depois da primeira partida.' : 'Procurando…'}</p>`)}
    ${card(`Outros saves (${list.length})`, `${list.map(x => sourceRow(x, false)).join('') || '<p class="muted">Nenhum por enquanto.</p>'}
      <div class="actions">${button(saves.scanning ? 'Procurando…' : 'Procurar no PC inteiro', 'scan-saves', { disabled: saves.scanning })}${button('Guardar todos na biblioteca', 'collect-saves', { kind: 'ghost' })}</div>`)}`
}
