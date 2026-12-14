// Ajuda: orientações, correções, o log ao vivo e o último travamento.
import { renderFixes, renderGuide } from '../guide'
import { s } from '../state'
import type { LastCrash } from '../types'
import { button, card, esc, segmented } from '../ui'

export const ajudaState = {
  page: 'dicas' as 'dicas' | 'novidades' | 'log',
  crash: undefined as LastCrash | null | undefined,
}

function log(): string {
  const lines = s.log.slice(-400)
  return `${card('Último travamento', ajudaState.crash
    ? `<p>Sessão de ${esc(ajudaState.crash.when)}${ajudaState.crash.fresh ? ' (a última)' : ''}.</p><pre class="log small">${esc(ajudaState.crash.lines.slice(-20).join('\n'))}</pre>${button('Abrir o relatório completo', 'crash-report', { kind: 'ghost' })}`
    : '<p class="muted">Nenhum travamento registrado.</p>')}
    ${card('Log desta sessão', `<pre class="log" id="log">${esc(lines.map(l => l.text).join('\n')) || 'Vazio: o log aparece quando o jogo ou a preparação rodam.'}</pre>
      <div class="actions">${button('Abrir a pasta de logs', 'open-logs', { kind: 'ghost' })}</div>`)}`
}

export function ajuda(): string {
  const page = ajudaState.page
  const body = page === 'dicas' ? renderGuide() : page === 'novidades' ? renderFixes() : log()
  return `<h1>Ajuda</h1>${segmented('help.page', page, [['dicas', 'Orientações'], ['novidades', 'Correções e novidades'], ['log', 'Log e travamentos']])}${body}`
}
