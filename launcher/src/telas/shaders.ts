// Shaders: a checagem da RAM antes de preparar, o progresso com a taxa e o tempo restante.
import { running, s } from '../state'
import { bar, button, card, clock, esc, gb, pct, pill, stat } from '../ui'

const GIB = 2 ** 30
const PER_WORKER = 1.5 * GIB

/**
 * Quantos núcleos a preparação vai usar, pela mesma conta do motor (crates/larp-gpu/src/pipeline/make.rs):
 * 3/4 das threads (de 2 a 24), no máximo 8 em placa AMD, um teto pela RAM total (a preparação conta 8 GB a
 * mais, sem o jogo aberto) e 1 núcleo para cada 1,5 GB livres na hora (nunca menos de 2).
 * shortcut: espelha a conta do motor; se ela mudar lá, mude aqui.
 */
export function workers(logical: number, totalBytes: number, availBytes: number, amd: boolean): { now: number; best: number } {
  const base = Math.max(2, Math.min(24, Math.floor((logical * 3) / 4)))
  const ram = Math.floor(totalBytes / GIB) + 8
  const ramCap = ram < 20 ? 4 : ram < 28 ? 6 : Infinity
  const best = Math.max(2, Math.min(base, amd ? 8 : Infinity, ramCap))
  const now = Math.min(best, Math.max(2, Math.floor(availBytes / PER_WORKER)))
  return { now, best }
}

const amd = () => /amd|radeon/i.test(s.hardware?.gpu ?? '')

function ramCheck(): string {
  const m = s.memory
  const hw = s.hardware
  if (!m || !hw || !m.totalBytes) return ''
  const { now, best } = workers(hw.logicalCores, m.totalBytes, m.availBytes, amd())
  const need = best * PER_WORKER
  const ok = now >= best
  const advice = ok
    ? `<p>Tem RAM livre de sobra: a preparação vai usar o máximo que o seu PC permite.</p>`
    : `<p>Com <b>${gb(m.availBytes)}</b> livres a preparação usa só <b>${now} núcleos</b>. Feche o navegador, o Discord e o que mais estiver aberto até ficar com <b>${gb(need, 0)}</b> livres: aí ela usa <b>${best} núcleos</b>, cerca de ${(best / now).toFixed(1).replace('.', ',')}× mais rápido.</p>`
  return card(`RAM livre ${ok ? pill('ok', 'ok') : pill('pouca', 'warn')}`, `
    <div class="pc-line">${stat(gb(m.availBytes), `livres de ${gb(m.totalBytes, 0)}`)}${stat(`${now} de ${hw.logicalCores}`, 'núcleos que vai usar')}${stat(String(best), 'o máximo do seu PC')}</div>
    ${bar(pct(m.availBytes, need), `${gb(m.availBytes)} de ${gb(need, 0)} para o máximo`)}
    ${advice}
    <p class="muted">O motor separa 1,5 GB de RAM livre para cada núcleo que compila, para o PC não travar. A contagem aqui se atualiza sozinha.</p>`)
}

/** Pipelines por minuto e o tempo que falta, pelas amostras do último minuto. */
function rate(done: number, total: number): string {
  const samples = s.prepSamples
  if (samples.length < 2) return ''
  const [t0, d0] = samples[0]
  const [t1, d1] = samples[samples.length - 1]
  const perSec = (d1 - d0) / Math.max(1, (t1 - t0) / 1000)
  if (perSec <= 0) return ''
  return `${Math.round(perSec * 60).toLocaleString('pt-BR')} por minuto · faltam ~${clock((total - done) / perSec)}`
}

function progress(): string {
  const p = s.process
  if (!p?.active || p.kind !== 'shaders') return ''
  let phase = 'Começando…'
  let value = 0
  let detail = ''
  if (p.pipelinesTotal) {
    phase = 'Montando os pipelines do jogo'
    value = pct(p.pipelines ?? 0, p.pipelinesTotal)
    detail = [`${(p.pipelines ?? 0).toLocaleString('pt-BR')} de ${p.pipelinesTotal.toLocaleString('pt-BR')}`, rate(p.pipelines ?? 0, p.pipelinesTotal)].filter(Boolean).join(' · ')
  } else if (p.total) {
    phase = 'Traduzindo os shaders'
    value = pct(p.done ?? 0, p.total)
    detail = [`${(p.done ?? 0).toLocaleString('pt-BR')} de ${p.total.toLocaleString('pt-BR')}`, rate(p.done ?? 0, p.total)].filter(Boolean).join(' · ')
  } else if (p.scanTotal) {
    phase = 'Procurando os shaders nos arquivos do jogo'
    value = pct(p.scanned ?? 0, p.scanTotal)
    detail = `${gb(p.scanned)} de ${gb(p.scanTotal)}`
  }
  return card(`${esc(phase)} · ${value}%`, `${bar(value)}<p class="muted">${esc(detail)}</p><p>${esc(p.message)}</p>
    <div class="actions">${button(s.playAfterPrep ? 'Cancelar (e não jogar)' : 'Cancelar', 'stop', { kind: 'ghost' })}</div>
    <p class="muted">Se cancelar, a próxima preparação continua de onde parou.</p>`, 'accent')
}

export function shaders(): string {
  const busy = running()
  const preparing = s.process?.active && s.process.kind === 'shaders'
  const status = preparing ? pill('preparando', 'warn') : s.prepared === undefined ? '' : s.prepared ? pill('prontos', 'ok') : pill('falta preparar', 'warn')
  return `<h1>Shaders ${status}</h1>
    <p class="lead">Antes da primeira partida o Brasa traduz os shaders do jogo para a sua placa e monta ~112 mil pipelines. Feito uma vez, só volta depois de uma atualização do motor ou do driver de vídeo.</p>
    ${progress()}
    ${busy ? '' : ramCheck()}
    ${busy ? '' : card('', `<div class="actions">${button(s.prepared ? 'Preparar de novo' : 'Preparar shaders', 'prepare', { kind: 'primary', disabled: !s.ready })}${button('Limpar o cache e preparar do zero', 'clean-prepare', { kind: 'ghost', disabled: !s.ready })}</div>
      <p class="muted">Limpar do zero resolve texturas pretas, piscadas ou travamentos que começaram depois de trocar o driver.</p>`)}`
}
