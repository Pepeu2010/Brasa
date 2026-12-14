// Início: o PC, o preset, o essencial dos gráficos e o botão Jogar.
import { running, s, setting } from '../state'
import type { Tier } from '../types'
import { bar, button, card, clock, esc, gb, pct, pill, row, select, stat, toggle } from '../ui'
import { choicesOf } from './graficos'

export const TIERS: Record<Tier, string> = {
  maximo: 'Máximo', ultra: 'Ultra', alto: 'Alto', medio: 'Médio', baixo: 'Baixo', minimo: 'Mínimo',
}

/** O preset cujas opções o settings.ini tem todas, ou nenhum. */
export function currentTier(): Tier | undefined {
  return s.presets?.presets.find(([, pairs]) => pairs.every(([k, v]) => setting(k) === v))?.[0]
}

function pcCard(): string {
  const hw = s.hardware
  const free = s.memory?.availBytes
  return `<div class="pc-line">
    ${stat(hw?.gpu?.replace(/\(R\)|\(TM\)/g, '') ?? 'Placa ?', 'placa de vídeo')}
    ${stat(gb(hw?.vramBytes, 0), 'VRAM')}
    ${stat(`${gb(free)} de ${gb(s.memory?.totalBytes, 0)}`, 'RAM livre agora')}
    ${stat(String(hw?.logicalCores ?? '?'), 'núcleos do processador')}
  </div>`
}

function playArea(): string {
  const p = s.process
  if (!s.ready) {
    return `<div class="play-empty"><p>Escolha a pasta do jogo para começar.</p>${button('Escolher a pasta do jogo', 'pick-path', { kind: 'primary', arg: 'gameDir', big: true })}
      ${s.pathErrors.gameDir ? `<p class="muted">${esc(s.pathErrors.gameDir)}</p>` : ''}</div>`
  }
  if (p?.active && p.kind === 'play') {
    const up = s.startedAt ? clock((Date.now() - s.startedAt) / 1000) : '–'
    return `<div class="play-live">
      <div class="live-stats">${stat(s.fps ? s.fps.toFixed(0) : '–', 'quadros por segundo')}${stat(s.frameMs ? `${s.frameMs.toFixed(1)} ms` : '–', 'por quadro')}${stat(up, 'jogando há')}</div>
      ${button('Fechar o jogo', 'stop', { kind: 'danger', big: true })}
    </div>`
  }
  if (p?.active && p.kind === 'shaders') {
    const done = p.pipelines ?? p.done ?? 0
    const total = p.pipelinesTotal ?? p.total ?? 0
    return `<div class="play-live"><div class="grow">${bar(pct(done, total), `Preparando shaders · ${pct(done, total)}%`)}<p class="muted">${s.playAfterPrep ? 'O jogo abre quando terminar.' : ''}</p></div>
      ${button('Ver detalhes', 'go', { arg: 'shaders' })}</div>`
  }
  const label = s.busy || (s.prepared === false ? 'Preparar shaders e jogar' : 'Jogar')
  return `<div class="play-ready">
    ${button(`<span class="play-icon">▶</span>${esc(label)}`, 'play', { kind: 'primary', big: true, disabled: !!s.busy })}
    <p class="muted">${s.prepared === false ? 'A primeira vez prepara os shaders do jogo: alguns minutos, uma vez só.' : s.prepared ? 'Shaders prontos.' : ''}</p>
  </div>`
}

function presetCard(): string {
  const presets = s.presets
  if (!presets) return ''
  const now = currentTier()
  const chips = presets.presets.map(([tier]) => {
    const mark = tier === presets.recommended ? '<small>para o seu PC</small>' : ''
    return `<button type="button" class="tier ${tier === now ? 'on' : ''}" data-act="preset" data-arg="${tier}">${TIERS[tier]}${mark}</button>`
  }).join('')
  return card('Qualidade', `<div class="tiers">${chips}</div>
    <p class="muted">${now ? `Usando o preset ${TIERS[now]}.` : 'Configuração personalizada.'} Um preset só muda as opções gráficas; o resto fica como está.</p>`)
}

function quickCard(): string {
  const l = s.config.launch
  const res = choicesOf('resolution')
  const rows = [
    res.length ? row('Resolução', 'O tamanho da imagem na tela.', select('launch.resolution', l.resolution, res)) : '',
    row('Upscaler', 'Desenha menor e aumenta: mais quadros por segundo.', select('game.upscaler', setting('upscaler'), choicesOf('upscaler'))),
    row('Qualidade do upscaler', 'Quanto menor, mais rápido e menos nítido.', select('game.upscaler_mode', setting('upscaler_mode'), choicesOf('upscaler_mode'))),
    row('Geração de quadros', 'Quadros extras entre os reais. Bom a partir de 30 fps reais.', select('game.frame_generation', setting('frame_generation'), choicesOf('frame_generation'))),
    row('Gerador de quadros', 'MVFG funciona em qualquer placa, até 6×.', select('game.frame_generator', setting('frame_generator'), choicesOf('frame_generator'))),
    row('Ray tracing leve', 'Libera de 600 a 960 MB de VRAM, mas a iluminação perde os raios: luzes com manchas e granulado, rostos com sombras erradas (testado numa RX 7600). Deixe desligado; use só se a VRAM estourar e travar o jogo.', toggle('launch.rtOff', l.rtOff)),
  ]
  return card('O que mais pesa', rows.join(''))
}

function updateCard(): string {
  const u = s.update
  const prog = s.updateProgress
  if (prog) return card('Atualizando', bar(prog.total ? pct(prog.bytes, prog.total) : 0, prog.message))
  if (!u?.updateAvailable || u.downgrade) return ''
  return card(`Versão nova: ${esc(u.latestVersion)} ${pill('disponível', 'ok')}`,
    `<p class="muted">Você está na ${esc(u.currentVersion)}. A atualização apaga o cache de shaders e prepara de novo; saves e configurações ficam.</p>
    ${button('Atualizar agora', 'update', { kind: 'primary' })}`, 'accent')
}

export function inicio(): string {
  return `<div class="hero">
      <div class="hero-text"><h1>${!s.ready ? 'Vamos configurar' : running() && s.process?.kind === 'play' ? 'Jogando' : 'Pronto para jogar'}</h1>${pcCard()}</div>
      ${playArea()}
    </div>
    ${updateCard()}
    ${presetCard()}${quickCard()}`
}
