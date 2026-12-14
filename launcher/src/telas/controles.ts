// Controles: teclado e mouse (o arquivo de teclas do motor) e o controle.
import { api } from '../api'
import { notify, redraw, s } from '../state'
import type { Bindings } from '../types'
import { button, card, esc, row, segmented, select, toggle } from '../ui'

export const keys = {
  bindings: undefined as Bindings | undefined,
  /** A ação esperando a próxima tecla. */
  capturing: undefined as string | undefined,
  error: '',
}

const GROUPS: [string, [string, string][]][] = [
  ['Andar e dirigir', [['MoveUp', 'Frente / acelerar'], ['MoveDown', 'Trás / frear'], ['MoveLeft', 'Esquerda'], ['MoveRight', 'Direita'], ['Sprint', 'Correr sempre (opcional)'], ['Handbrake', 'Freio de mão'], ['Horn', 'Buzina'], ['AircraftYawLeft', 'Avião: leme à esquerda'], ['AircraftYawRight', 'Avião: leme à direita'], ['AircraftPitchForward', 'Avião: bico para baixo'], ['AircraftPitchBack', 'Avião: bico para cima'], ['AircraftGear', 'Avião: trem de pouso']]],
  ['Ações', [['RT', 'Atirar / atacar'], ['LT', 'Mirar'], ['A', 'Correr / confirmar'], ['B', 'Recarregar / voltar / soco'], ['X', 'Pular / escalar'], ['Y', 'Entrar e sair do veículo'], ['LB', 'Roda de armas'], ['RB', 'Cobertura / atirar do carro'], ['LS', 'Agachar / buzina'], ['RS', 'Olhar para trás']]],
  ['Atalhos de PC', [['Headlights', 'Faróis'], ['QuickThrow', 'Arremessar / detonar'], ['SwitchShoulder', 'Trocar o ombro da câmera'], ['Dive', 'Mergulhar'], ['VehicleAim', 'Mirar de dentro do carro'], ['Focus', 'Foco / habilidade especial']]],
  ['Menus', [['Menu', 'Pausa e mapa'], ['View', 'Trocar a câmera'], ['DpadUp', 'Celular'], ['DpadDown', 'Direcional para baixo'], ['DpadLeft', 'Direcional para a esquerda'], ['DpadRight', 'Interagir']]],
  ['Minigames (direcional direito)', [['RightStickMouse', 'Segurar para usar o mouse'], ['LookUp', 'Para cima'], ['LookDown', 'Para baixo'], ['LookLeft', 'Para a esquerda'], ['LookRight', 'Para a direita']]],
]

const NAMED: Record<string, string> = {
  ShiftLeft: 'LShift', ShiftRight: 'RShift', ControlLeft: 'LCtrl', ControlRight: 'RCtrl', AltLeft: 'LAlt', AltRight: 'RAlt',
  Space: 'Space', Enter: 'Enter', Tab: 'Tab', CapsLock: 'CapsLock', Backspace: 'Backspace', Escape: 'Esc',
  PageUp: 'PageUp', PageDown: 'PageDown', Home: 'Home', End: 'End', Insert: 'Insert', Delete: 'Delete',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
}

/** O nome de tecla que o arquivo do motor aceita (launcher/src-tauri/src/bindings.rs). */
export function keyName(code: string): string | undefined {
  if (NAMED[code]) return NAMED[code]
  const m = code.match(/^Key([A-Z])$|^Digit(\d)$|^(F\d{1,2})$|^Numpad(\d)$/)
  if (!m) return undefined
  return m[1] ?? m[2] ?? m[3] ?? (m[4] !== undefined ? `Num${m[4]}` : undefined)
}

export const mouseName = (button: number) => ['Mouse1', 'Mouse3', 'Mouse2', 'Mouse4', 'Mouse5'][button]

export async function loadBindings(): Promise<void> {
  try {
    const p = await api.loadBindings(s.config.paths.bindings, s.config.paths.gameDir)
    keys.bindings = p.bindings
    keys.error = ''
  } catch (error) {
    keys.error = String(error)
  }
  redraw()
}

export async function saveBindings(): Promise<void> {
  if (!keys.bindings) return
  try {
    keys.bindings = (await api.saveBindings(s.config.paths.bindings, s.config.paths.gameDir, keys.bindings)).bindings
  } catch (error) {
    notify(error, true)
  }
  redraw()
}

export async function resetBindings(): Promise<void> {
  try {
    keys.bindings = (await api.resetBindings(s.config.paths.bindings, s.config.paths.gameDir)).bindings
    notify('Teclas de volta ao padrão.')
  } catch (error) {
    notify(error, true)
  }
}

/** Uma tecla nova para a ação que está esperando; Esc cancela, Backspace limpa. */
export function captured(name: string | null): void {
  const action = keys.capturing
  keys.capturing = undefined
  if (!action || !keys.bindings) return redraw()
  if (name === 'Backspace') keys.bindings.keys[action] = []
  else if (name && name !== 'Esc') keys.bindings.keys[action] = [name]
  void saveBindings()
}

function keyRow([action, label]: [string, string]): string {
  const now = keys.bindings?.keys[action] ?? []
  const waiting = keys.capturing === action
  const chip = waiting ? '<span class="key waiting">aperte uma tecla…</span>' : now.length ? now.map(k => `<span class="key">${esc(k)}</span>`).join('') : '<span class="key empty">nenhuma</span>'
  return `<button type="button" class="keyrow${waiting ? ' on' : ''}" data-act="capture" data-arg="${action}"><span>${esc(label)}</span><span>${chip}</span></button>`
}

export function controles(): string {
  const b = keys.bindings
  const l = s.config.launch
  const pad = card('Controle', [
    row('Ícones dos botões', 'Os ícones que aparecem nas dicas do jogo.', select('launch.prompts', l.prompts, [['auto', 'Automático'], ['playstation', 'PlayStation'], ['xbox', 'Xbox'], ['keys', 'Teclado']])),
    row('Controle de PlayStation', 'Direto, ou pelo Steam e DS4Windows (aparece como Xbox).', select('launch.psPad', l.psPad, [['auto', 'Automático'], ['direct', 'Direto'], ['remapper', 'Pelo Steam ou DS4Windows']])),
    row('Gatilhos adaptativos (DualSense)', '', toggle('launch.dsTriggers', l.dsTriggers)),
  ].join(''))
  if (!b) {
    return `<h1>Controles</h1>${pad}${card('Teclado e mouse', `<p class="muted">${keys.error ? esc(keys.error) : 'Lendo as teclas…'}</p>`)}`
  }
  const mouse = card('Teclado e mouse', [
    row('Jogar com teclado e mouse', 'Desligado: só o controle.', toggle('launch.keyboardMouse', l.keyboardMouse)),
    row('Sensibilidade do mouse', b.sensitivity.toFixed(3), `<input type="range" min="0.02" max="0.5" step="0.005" value="${b.sensitivity}" data-set="bind.sensitivity">`),
    row('Inverter o eixo vertical', '', toggle('bind.invertY', b.invertY)),
    row('Correr', 'Como a tecla de correr funciona.', segmented('bind.sprintMode', b.sprintMode, [['click', 'Clicar'], ['hold', 'Segurar'], ['tap', 'Toques']])),
    row('Dirigir com o teclado', 'Volante mais suave no teclado.', toggle('bind.keyboardDriving', b.keyboardDriving)),
    row('Trocar de arma na roda do mouse', '', toggle('bind.wheelWeaponSwitch', b.wheelWeaponSwitch)),
  ].join(''))
  const groups = GROUPS.map(([title, actions]) => card(title, `<div class="keys">${actions.map(keyRow).join('')}</div>`)).join('')
  return `<h1>Controles</h1>
    <p class="lead">Clique numa ação e aperte a tecla ou o botão do mouse. Esc cancela, Backspace deixa sem tecla.</p>
    ${pad}${mouse}${groups}
    <div class="actions">${button('Voltar as teclas ao padrão', 'reset-keys', { kind: 'ghost' })}</div>`
}
