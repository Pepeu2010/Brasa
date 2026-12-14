// Gráficos: as opções do jogo (as mesmas do F10, no settings.ini) em grupos, e as do motor.
import { s, setting } from '../state'
import type { Definition } from '../types'
import { card, esc, row, select, toggle } from '../ui'

const NAMES: Record<string, [string, string]> = {
  resolution: ['Resolução', 'O tamanho da imagem na tela.'],
  display_mode: ['Modo da janela', 'Tela cheia sem bordas é a mais estável.'],
  hdr: ['HDR', 'Só com monitor HDR ligado no Windows.'],
  frame_rate: ['Limite de quadros', 'Quantos quadros por segundo o jogo tenta desenhar.'],
  sync_interval: ['Sincronia vertical', 'Espera o monitor a cada quadro: sem cortes na imagem, um pouco mais de atraso.'],
  upscaler: ['Upscaler', 'Desenha menor e aumenta: mais quadros por segundo.'],
  upscaler_mode: ['Qualidade do upscaler', 'Quanto menor, mais rápido e menos nítido.'],
  upscaler_sharpening: ['Nitidez do upscaler', 'Deixa a imagem do upscaler mais definida.'],
  frame_generation: ['Geração de quadros', 'Quadros extras entre os reais. Bom a partir de 30 fps reais.'],
  frame_generator: ['Gerador de quadros', 'MVFG funciona em qualquer placa, até 6×.'],
  texture_detail: ['Texturas', 'Um nível abaixo economiza bastante VRAM em placas de 8 GB.'],
  texture_quality: ['Qualidade das texturas', ''],
  draw_scale: ['Distância de desenho', 'Pesa no processador: baixar ajuda quem fica abaixo de 30 fps.'],
  crowd_density: ['Pedestres', 'Pesa no processador.'],
  traffic_density: ['Trânsito', 'Pesa no processador.'],
  lod_scale: ['Detalhe dos objetos à distância', ''],
  lighting_quality: ['Iluminação', ''],
  global_illumination_quality: ['Iluminação global', ''],
  directional_shadow_quality: ['Sombras do sol', ''],
  local_shadow_quality: ['Sombras das luzes', ''],
  reflection_quality: ['Reflexos', ''],
  mirror_quality: ['Espelhos', ''],
  water_quality: ['Água', ''],
  volumetrics_quality: ['Neblina e luz volumétrica', ''],
  particle_quality: ['Partículas', ''],
  tree_quality: ['Árvores', ''],
  grass_lod: ['Distância da grama', ''],
  depth_of_field: ['Profundidade de campo', ''],
  motion_blur: ['Desfoque de movimento', ''],
  vignette: ['Vinheta', ''],
  aim_vignette: ['Vinheta ao mirar e correr', ''],
  dark_edges: ['Bordas escuras', ''],
  heat_haze: ['Distorção do calor', ''],
  taa: ['Anti-serrilhado temporal', 'Suaviza as bordas serrilhadas.'],
  first_person: ['Primeira pessoa', ''],
  first_person_fov: ['Campo de visão em primeira pessoa', ''],
  gamma: ['Gama', 'O brilho da imagem.'],
  rt_directional_shadows: ['Sombras do sol com RT', ''],
  rt_local_shadows: ['Sombras das luzes com RT', ''],
  rt_lod_light_shadows: ['Luzes distantes com RT', ''],
  rt_dynamic_shadows: ['Sombras em movimento com RT', ''],
  bvh_quality: ['Estrutura do ray tracing', 'Mais baixa usa menos VRAM.'],
}

const WORDS: Record<string, string> = {
  default: 'Padrão do jogo', off: 'Desligado', on: 'Ligado', low: 'Baixo', medium: 'Médio', high: 'Alto',
  ultra: 'Ultra', full: 'Completo', native: 'Nativo', balanced: 'Equilibrado', quality: 'Qualidade',
  performance: 'Desempenho', 'ultra performance': 'Ultra desempenho', borderless: 'Tela cheia sem bordas',
  windowed: 'Janela', fullscreen: 'Tela cheia', fsr: 'FSR', xess: 'XeSS', dlss: 'DLSS', mvfg: 'MVFG', cas: 'CAS', '1 level down': '1 nível abaixo', '2 levels down': '2 níveis abaixo',
}

const SECTIONS: [string, string[]][] = [
  ['Imagem', ['display_mode', 'hdr', 'frame_rate', 'sync_interval', 'taa', 'gamma']],
  ['Upscaling e geração de quadros', ['upscaler', 'upscaler_mode', 'upscaler_sharpening', 'frame_generation', 'frame_generator']],
  ['Qualidade', ['texture_detail', 'texture_quality', 'lighting_quality', 'global_illumination_quality', 'directional_shadow_quality', 'local_shadow_quality', 'reflection_quality', 'mirror_quality', 'water_quality', 'volumetrics_quality', 'particle_quality', 'tree_quality']],
  ['Mundo (pesa no processador)', ['draw_scale', 'crowd_density', 'traffic_density', 'lod_scale', 'grass_lod']],
  ['Efeitos', ['depth_of_field', 'motion_blur', 'vignette', 'aim_vignette', 'dark_edges', 'heat_haze', 'first_person', 'first_person_fov']],
  ['Ray tracing', ['rt_directional_shadows', 'rt_local_shadows', 'rt_lod_light_shadows', 'rt_dynamic_shadows', 'bvh_quality']],
]

/** Opções só de placa NVIDIA: escondidas nas outras. */
const NVIDIA_ONLY = new Set(['reflex', 'frame_warp', 'ray_reconstruction', 'upscaler_sharpener'])

const nvidia = () => /nvidia|geforce|rtx/i.test(s.hardware?.gpu ?? '')
const def = (key: string) => s.definitions.find(d => d.key === key)

export function choicesOf(key: string): [string, string][] {
  const d = def(key)
  if (!d) return []
  const first: [string, string] = key === 'resolution' ? ['default', 'A do monitor'] : ['default', WORDS.default]
  return [first, ...d.choices.map(c => [c, WORDS[c] ?? c] as [string, string])]
}

function settingRow(d: Definition): string {
  const [name, desc] = NAMES[d.key] ?? [d.label, '']
  const value = d.key === 'resolution' ? s.config.launch.resolution : setting(d.key)
  const set = d.key === 'resolution' ? 'launch.resolution' : `game.${d.key}`
  return row(name, NAMES[d.key] ? desc : d.description, select(set, value, choicesOf(d.key)))
}

export function graficos(): string {
  const shown = new Set<string>()
  const visible = (d: Definition | undefined): d is Definition =>
    !!d && !(NVIDIA_ONLY.has(d.key) && !nvidia()) && (!d.launchOnly || d.key === 'resolution')
  const sections = SECTIONS.map(([title, keys]) => {
    const defs = keys.map(def).filter(visible)
    defs.forEach(d => shown.add(d.key))
    let body = defs.map(settingRow).join('')
    if (title === 'Imagem') body = (def('resolution') ? settingRow(def('resolution')!) : '') + body
    if (title === 'Ray tracing') {
      body = row('Ray tracing leve', 'Libera de 600 a 960 MB de VRAM, mas a iluminação perde os raios: luzes com manchas e granulado, rostos com sombras erradas (testado numa RX 7600). Deixe desligado; use só se a VRAM estourar e travar o jogo.', toggle('launch.rtOff', s.config.launch.rtOff)) + body
    }
    return card(title, body)
  })
  shown.add('resolution')
  const rest = s.definitions.filter(d => visible(d) && !shown.has(d.key))
  const engine = card('Memória da placa (motor do Brasa)', [
    row('Ajuste automático de detalhe', 'Perto do limite da VRAM, baixa um degrau do detalhe distante e das texturas, e volta quando sobra espaço. Na volta da pausa restaura o de antes.', select('launch.detailGovernor', s.config.launch.detailGovernor, [['auto', 'Automático'], ['on', 'Ligado'], ['off', 'Desligado']])),
    row('Segurar a VRAM', 'Abre espaço nas cutscenes e segura o uso da placa abaixo do limite.', select('launch.vramHold', s.config.launch.vramHold, [['auto', 'Automático'], ['off', 'Desligado'], ['scenes', 'Só nas cutscenes'], ['game', 'Cutscenes e jogo'], ['total', 'Bloqueio total']])),
    row('Corrigir brilhos na água e no vidro', 'Usa um pouco mais de VRAM em placas abaixo de 10 GB.', toggle('launch.waterFix', s.config.launch.waterFix)),
    row('Economia de VRAM', 'Economiza ~800 MB, mas pode trazer brilhos de volta.', toggle('launch.vramSaver', s.config.launch.vramSaver)),
  ].join(''))
  return `<h1>Gráficos</h1><p class="lead">As mesmas opções do menu F10 do jogo. O que você muda aqui vale na próxima vez que o jogo abrir.</p>
    ${sections.join('')}${engine}
    <details class="card"><summary>Todas as outras opções do jogo (${rest.length}, não testadas)</summary>${rest.map(settingRow).join('')}</details>
    <p class="muted">${esc('Opções que você nunca mexeu ficam no "Padrão do jogo"; ao jogar, o preset da sua placa preenche as que estiverem assim.')}</p>`
}
