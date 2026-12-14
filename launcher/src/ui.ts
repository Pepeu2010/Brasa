// Peças de tela. Cada uma devolve HTML; os cliques chegam por data-act e as mudanças por data-set (main.ts).

export const esc = (text: unknown): string =>
  String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export function gb(bytes: number | null | undefined, digits = 1): string {
  if (!bytes) return '?'
  return `${(bytes / 2 ** 30).toFixed(digits).replace('.', ',')} GB`
}

export function mb(bytes: number): string {
  return `${Math.round(bytes / 2 ** 20)} MB`
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return h ? `${h}h${String(m).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`
}

export const pct = (done: number, total: number) => (total > 0 ? Math.min(100, Math.floor((done / total) * 100)) : 0)

/** Botão. `act` é o nome da ação; `arg` vai junto em data-arg. */
export function button(label: string, act: string, opts: { kind?: 'primary' | 'ghost' | 'danger'; arg?: string; disabled?: boolean; big?: boolean } = {}): string {
  const cls = ['btn', opts.kind ?? '', opts.big ? 'big' : ''].filter(Boolean).join(' ')
  return `<button type="button" class="${cls}" data-act="${act}"${opts.arg !== undefined ? ` data-arg="${esc(opts.arg)}"` : ''}${opts.disabled ? ' disabled' : ''}>${label}</button>`
}

/** Linha com rótulo, explicação e um controle à direita. */
export function row(label: string, desc: string, control: string): string {
  return `<div class="row"><div class="row-text"><div class="row-label">${esc(label)}</div>${desc ? `<div class="row-desc">${esc(desc)}</div>` : ''}</div><div class="row-control">${control}</div></div>`
}

/** Chave liga/desliga. `set` é o caminho do valor (ex.: "launch.vsync"). */
export function toggle(set: string, on: boolean, disabled = false): string {
  return `<label class="switch"><input type="checkbox" data-set="${esc(set)}"${on ? ' checked' : ''}${disabled ? ' disabled' : ''}><span></span></label>`
}

export function select(set: string, value: string, choices: [string, string][]): string {
  const known = choices.some(([v]) => v === value)
  const list = known ? choices : [[value, value] as [string, string], ...choices]
  return `<select data-set="${esc(set)}">${list.map(([v, l]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`
}

/** Botões lado a lado em que um está escolhido. */
export function segmented(set: string, value: string, choices: [string, string][]): string {
  return `<div class="seg">${choices.map(([v, l]) => `<button type="button" class="${v === value ? 'on' : ''}" data-pick="${esc(set)}" data-arg="${esc(v)}">${esc(l)}</button>`).join('')}</div>`
}

export function card(title: string, body: string, extra = ''): string {
  return `<section class="card ${extra}">${title ? `<h2>${title}</h2>` : ''}${body}</section>`
}

export function bar(value: number, label = ''): string {
  return `<div class="bar"><div class="bar-fill" style="width:${Math.max(0, Math.min(100, value))}%"></div>${label ? `<span>${esc(label)}</span>` : ''}</div>`
}

export function stat(value: string, label: string): string {
  return `<div class="stat"><b>${esc(value)}</b><small>${esc(label)}</small></div>`
}

export function pill(text: string, tone: 'ok' | 'warn' | 'bad' | 'info' = 'info'): string {
  return `<span class="pill ${tone}">${esc(text)}</span>`
}

export const FLAME = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5-1.6 5.2-2.8 7.4-1 1.8-.6 3.7.8 4.6-.3-1.6.4-2.9 1.8-3.8.2 2 1.5 2.9 2.3 4.2.7 1.2.6 2.6-.2 3.6 2.6-.8 4.3-3.1 4.1-6-.2-2.6-1.8-4.3-3-6-.9-1.3-1.7-2.6-3-4Z" fill="currentColor"/><path d="M8.2 12.5C6.3 14 5.5 15.9 6 18c.6 2.4 2.9 4 5.6 4-1.9-.9-3.1-2.6-3-4.5 0-1.8.7-3.4-.4-5Z" fill="currentColor" opacity=".65"/></svg>`
