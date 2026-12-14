// Avançado: as pastas, as opções do motor, a atualização e a limpeza.
import { s } from '../state'
import type { Paths } from '../types'
import { button, card, esc, pill, row, select, toggle } from '../ui'

const PATHS: [keyof Paths, string, string][] = [
  ['gameDir', 'Pasta do jogo', 'A pasta com os arquivos do jogo.'],
  ['larpExe', 'Motor (vodka.exe)', 'Fica ao lado do launcher.'],
  ['dataDir', 'Dados (saves e configurações)', ''],
  ['cacheDir', 'Cache de shaders', ''],
]

function pathRow([key, label, desc]: [keyof Paths, string, string]): string {
  const value = s.config.paths[key]
  const error = s.pathErrors[key]
  return `<div class="row"><div class="row-text"><div class="row-label">${esc(label)} ${error ? pill('com problema', 'bad') : value ? pill('ok', 'ok') : ''}</div>
    <div class="row-desc mono">${esc(value || 'não escolhida')}</div>${error ? `<div class="row-desc">${esc(error)}</div>` : desc ? `<div class="row-desc">${esc(desc)}</div>` : ''}</div>
    <div class="row-control">${button('Trocar', 'pick-path', { kind: 'ghost', arg: key })}${value ? button('Abrir', 'open-folder', { kind: 'ghost', arg: key === 'larpExe' ? value.replace(/[\\/][^\\/]*$/, '') : value }) : ''}</div></div>`
}

/** Se a rádio Lafy Music está ao lado do vodka.exe (ela não vem no pacote: o autor distribui). */
export const lafy = { available: false }

export function avancado(): string {
  const l = s.config.launch
  return `<h1>Avançado</h1>
    ${card('Pastas', PATHS.map(pathRow).join(''))}
    ${card('Jogo', [
      row('Perfil de console', 'Series S pede menos memória: o certo para placas de 8 GB.', select('launch.console', l.console, [['series-s', 'Series S'], ['series-x', 'Series X']])),
      row('Pular os vídeos de abertura', '', toggle('launch.skipIntro', l.skipIntro)),
      row('Mostrar o desempenho no jogo', 'O mesmo que o F9.', toggle('launch.perfOverlay', l.perfOverlay)),
      row('Preencher a tela', 'Quando a imagem tem outro formato que o do monitor.', select('launch.fillScreen', l.fillScreen, [['stretch', 'Esticar'], ['crop', 'Cortar'], ['bars', 'Bordas pretas']])),
      row('Kerosene (menu de mods)', 'No jogo: F4, ou RB + seta para a esquerda.', toggle('launch.kerosene', l.kerosene)),
      lafy.available
        ? row('Lafy Music (rádio no carro)', 'Suas músicas do Spotify, links do YouTube ou uma pasta de músicas no rádio do carro. O launcher baixa a versão mais nova da página oficial do dukezaummm ao abrir o jogo. No carro, segure a seta para a esquerda e escolha Lafy Music; F8 liga e desliga.', toggle('launch.lafyMusic', l.lafyMusic))
        : row('Lafy Music (rádio no carro)', 'Do dukezaummm: baixe na página oficial dele e siga as instruções de lá.', button('Página oficial', 'link', { kind: 'ghost', arg: 'lafy-releases' })),
    ].join(''))}
    ${card('Tela e latência', [
      row('VSync', '', toggle('launch.vsync', l.vsync)),
      row('Permitir tearing (VRR)', 'Menos atraso com monitor FreeSync.', toggle('launch.allowTearing', l.allowTearing)),
      row('Tela cheia exclusiva', 'Necessária para o Radeon Super Resolution do driver.', toggle('launch.exclusiveFullscreen', l.exclusiveFullscreen)),
      row('AMD Anti-Lag 2', '', toggle('launch.antiLag', l.antiLag)),
    ].join(''))}
    ${card('Motor', [
      row('Async compute', 'Experimental na AMD: pode travar.', toggle('launch.asyncCompute', l.asyncCompute)),
      row('Montar pipelines sob demanda', 'Abre mais rápido, mas engasga mais na primeira partida.', toggle('launch.lazyPipelines', l.lazyPipelines)),
    ].join(''))}
    ${card('Atualizações', [
      row('Procurar sozinho ao abrir', '', toggle('launch.autoUpdate', l.autoUpdate)),
      row('Canal', 'Teste recebe as versões antes, com mais risco.', select('launch.updateChannel', l.updateChannel, [['stable', 'Estável'], ['test', 'Teste']])),
      `<div class="actions">${button('Procurar agora', 'check-update', { kind: 'ghost' })}${button('Ver as versões no GitHub', 'link', { kind: 'ghost', arg: 'brasa-releases' })}</div>`,
    ].join(''))}
    ${card('Limpeza', `<p class="muted">Apaga o cache, as configurações e os logs do Brasa para começar do zero.</p>
      <div class="actions">${button('Limpar tudo e manter os saves', 'clean-all', { kind: 'danger', arg: 'keep' })}</div>`)}`
}
