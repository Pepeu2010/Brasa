// Brasa: the Orientações (tips to run smooth) and Correções (what this version fixed and brought)
// tabs. Static pages: they read nothing from the PC.

import { t } from './i18n'

type Item = [en: string, pt: string]

function card(title: Item, items: Item[]): string {
  return `<section class="quick-card guide-card" aria-label="${t(...title)}">
    <h3 class="guide-title">${t(...title)}</h3>
    <ul class="guide-list">${items.map(i => `<li>${t(...i)}</li>`).join('')}</ul>
  </section>`
}

export function renderGuide(): string {
  return `<div class="guide">
    ${card(['30 fps in game, 60 on screen', '30 fps no jogo, 60 na tela'], [
      ['The game itself is capped at 30 fps and is held by the processor: 30 is the most it draws on any PC.', 'O próprio jogo trava em 30 fps e depende do processador: 30 é o máximo que ele desenha em qualquer PC.'],
      ['Frame generation at 2× turns those 30 into 60 on screen. Start with XeSS 2× or MVFG 2×; go to 3× only if the 30 hold.', 'A geração de quadros em 2× transforma esses 30 em 60 na tela. Comece com XeSS 2× ou MVFG 2×; só suba para 3× se os 30 se mantiverem.'],
      ['MVFG goes up to 6×, but each extra frame adds delay and smearing on fast motion. 2× and 3× look best.', 'O MVFG vai até 6×, mas cada quadro a mais aumenta o atraso e o borrão em movimento rápido. 2× e 3× ficam melhores.'],
      ['F9 in game shows the fps: the first number is what the game draws, the second what reaches the screen.', 'F9 no jogo mostra o fps: o primeiro número é o que o jogo desenha, o segundo o que chega na tela.'],
    ])}
    ${card(['8 GB cards (RX 7600, RX 6600)', 'Placas de 8 GB (RX 7600, RX 6600)'], [
      ['Use the Series S profile (Console). Series X asks for more than 8 GB holds.', 'Use o perfil Series S (Console). O Series X pede mais do que 8 GB comportam.'],
      ['Keep "Hold the VRAM" and "Automatic detail" on Automatic: they lower distant detail before the memory overflows, and give it back after.', 'Deixe "Segurar a VRAM" e o "Ajuste automático de detalhe" em Automático: eles baixam o detalhe de longe antes de a memória estourar, e devolvem depois.'],
      ['When the card overflows, Windows moves part of it to RAM and the fps does not come back until the game closes.', 'Quando a placa estoura, o Windows joga parte da memória para a RAM e o fps não volta até fechar o jogo.'],
    ])}
    ${card(['Windows', 'Windows'], [
      ['Paging file on C: (an SSD, ideally NVMe with the game). PC Setup fixes it in one click (28 GB fixed).', 'Arquivo de paginação no C: (um SSD, de preferência NVMe junto do jogo). O Ajuste do PC conserta com um clique (28 GB fixo).'],
      ['16 GB of RAM works at the limit: close the browser and Discord before playing.', '16 GB de RAM funcionam no limite: feche o navegador e o Discord antes de jogar.'],
      ['Keep the AMD driver up to date and turn off overlays you do not use (recording, metrics).', 'Mantenha o driver da AMD atualizado e desligue overlays que você não usa (gravação, métricas).'],
      ['The first start prepares the shaders (a few minutes, once). The first match after it may still stutter a little.', 'A primeira abertura prepara os shaders (alguns minutos, uma vez só). A primeira partida depois disso ainda pode engasgar um pouco.'],
    ])}
    ${card(['If something goes wrong', 'Se algo der errado'], [
      ['The game writes a log every start (Console tab and the logs folder). Send it to whoever is helping you.', 'O jogo grava um log a cada abertura (aba Console e a pasta logs). Mande para quem estiver te ajudando.'],
      ['Changed settings.ini with the game open? Close it without pressing F10, or the game writes over it.', 'Mexeu no settings.ini com o jogo aberto? Feche sem apertar F10, senão o jogo grava por cima.'],
    ])}
  </div>`
}

export function renderFixes(): string {
  return `<div class="guide">
    ${card(['New in Brasa 1.0.0', 'Novo no Brasa 1.0.0'], [
      ['MVFG, the frame generator made from the game\'s motion vectors, from 2× up to 6× on any card (frame_generator = mvfg).', 'MVFG, o gerador de quadros feito a partir dos vetores de movimento do jogo, de 2× até 6× em qualquer placa (frame_generator = mvfg).'],
      ['Frame generation up to 6× in the launcher and in F10. DLSS goes as far as the card offers; FSR and XeSS stay at what they make.', 'Geração de quadros até 6× no launcher e no F10. O DLSS vai até onde a placa oferece; FSR e XeSS continuam no que eles fazem.'],
      ['The Save tab finds the game\'s saves from any other build on the PC and brings them in, the current one kept first.', 'A aba Save acha os saves do jogo de qualquer outra build no PC e traz para cá, guardando antes o atual.'],
      ['Its own data folder (%LOCALAPPDATA%\\brasa): it does not mix cache or settings with another build installed on the same PC.', 'Pasta de dados própria (%LOCALAPPDATA%\\brasa): não mistura cache nem configurações com outra build instalada no mesmo PC.'],
      ['Updates come only from Brasa releases. Session logs are not sent anywhere unless you turn it on and a place is set.', 'As atualizações vêm só das versões do Brasa. Os logs das partidas não vão para lugar nenhum, a não ser que você ligue o envio e haja um destino configurado.'],
      ['Textures and object detail come back after the pause: the automatic detail no longer stays low for the rest of the run after a moment near the memory limit.', 'As texturas e o detalhe dos objetos voltam depois da pausa: o ajuste automático de detalhe não fica mais lá embaixo até o fim da partida depois de um momento perto do limite de memória.'],
      ['These two tabs: Tips and Fixes.', 'Estas duas abas: Orientações e Correções.'],
    ])}
    ${card(['Also in this version', 'Também nesta versão'], [
      ['The VRAM is held 384 MB before the limit, and cutscenes make room without cutting the scene.', 'A VRAM é segurada 384 MB antes do limite, e as cutscenes abrem espaço sem cortar a cena.'],
      ['Automatic detail: distant detail and textures step down near the limit and come back when there is room.', 'Ajuste automático de detalhe: o detalhe de longe e as texturas descem perto do limite e voltam quando sobra espaço.'],
      ['Lighter shader preparation and the list of ~112 thousand pipelines in the package: fewer hitches in the first match.', 'Preparação de shaders mais leve e a lista de ~112 mil pipelines no pacote: menos travadas na primeira partida.'],
      ['AMD shader translator from larp, presets by card, PlayStation controller choice and the paging-file check.', 'Tradutor de shaders AMD do larp, presets por placa, escolha do controle de PlayStation e a conferência do arquivo de paginação.'],
    ])}
    ${card(['Still open', 'Ainda em aberto'], [
      ['MVFG does not yet keep the HUD still over generated frames: at 4× and above the HUD may wobble a little.', 'O MVFG ainda não segura o HUD parado nos quadros gerados: de 4× para cima o HUD pode tremer um pouco.'],
      ['In long cutscenes of heavy missions the fps still drops below 30 on 8 GB cards.', 'Em cutscenes longas de missões pesadas o fps ainda cai abaixo de 30 em placas de 8 GB.'],
    ])}
    <p class="setting-desc">${t(
      'Brasa is free software under the GPL-3.0 (licences and credits in the licencas folder). Not affiliated with Rockstar Games or Take-Two.',
      'O Brasa é software livre sob a GPL-3.0 (licenças e créditos na pasta licencas). Sem ligação com a Rockstar Games ou a Take-Two.',
    )}</p>
  </div>`
}
