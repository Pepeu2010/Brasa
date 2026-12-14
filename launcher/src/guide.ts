// Ajuda: Orientações (para rodar liso) e Correções (o que esta versão corrigiu e trouxe). Páginas fixas.

function card(title: string, items: string[]): string {
  return `<section class="card"><h2>${title}</h2><ul class="guide-list">${items.map(i => `<li>${i}</li>`).join('')}</ul></section>`
}

export function renderGuide(): string {
  return `<div class="guide">
    ${card('30 fps no jogo, 60 na tela', [
      'O próprio jogo trava em 30 fps e depende do processador: 30 é o máximo que ele desenha em qualquer PC.',
      'A geração de quadros em 2× transforma esses 30 em 60 na tela. Comece com XeSS 2× ou MVFG 2×; só suba para 3× se os 30 se mantiverem.',
      'O MVFG vai até 6×, mas cada quadro a mais aumenta o atraso e o borrão em movimento rápido. 2× e 3× ficam melhores.',
      'F9 no jogo mostra o fps: o primeiro número é o que o jogo desenha, o segundo o que chega na tela.',
    ])}
    ${card('Placas de 8 GB (RX 7600, RX 6600)', [
      'Use o perfil Series S (Console). O Series X pede mais do que 8 GB comportam.',
      'Deixe "Segurar a VRAM" e o "Ajuste automático de detalhe" em Automático: eles baixam o detalhe de longe antes de a memória estourar, e devolvem depois.',
      'Quando a placa estoura, o Windows joga parte da memória para a RAM e o fps não volta até fechar o jogo.',
      'Libere VRAM antes de jogar: feche o Wallpaper Engine (~200 MB) e desligue o Instant Replay da AMD (~240 MB): AMD Software: Adrenalin Edition › aba Gravação e transmissão › Instant Replay em Desligado. Com a VRAM folgada o jogo mantém as texturas no detalhe cheio.',
    ])}
    ${card('Windows', [
      'Arquivo de paginação no C: (um SSD, de preferência NVMe junto do jogo). O Ajuste do PC conserta com um clique (28 GB fixo).',
      '16 GB de RAM funcionam no limite: feche o navegador e o Discord antes de jogar.',
      'A preparação dos shaders usa 1 núcleo para cada 1,5 GB de RAM livre: a tela Shaders mostra quantos ela vai usar e quanto liberar.',
      'Mantenha o driver da AMD atualizado e desligue overlays que você não usa (gravação, métricas).',
      'A primeira abertura prepara os shaders (alguns minutos, uma vez só). A primeira partida depois disso ainda pode engasgar um pouco.',
    ])}
    ${card('Se algo der errado', [
      'O jogo grava um log a cada abertura (Ajuda › Log e a pasta de logs). Mande para quem estiver te ajudando.',
      'Mexeu no settings.ini com o jogo aberto? Feche sem apertar F10, senão o jogo grava por cima.',
    ])}
  </div>`
}

export function renderFixes(): string {
  return `<div class="guide">
    ${card('Novo no Brasa 1.0.1', [
      'Launcher novo, escrito do zero: Início com o botão Jogar, Gráficos em grupos e em português, Controles, Saves, PC e Ajuda.',
      'A tela Shaders mostra a RAM livre e quantos núcleos a preparação vai usar, e quanto fechar para ela ir mais rápido.',
      'Durante a preparação: pipelines por minuto e o tempo que falta.',
      'Ray tracing leve: libera de 600 a 960 MB de VRAM, mas deixa manchas e granulado nas luzes. Fica desligado.',
      'Pausar não rebaixa mais as texturas: o ajuste de detalhe e a afinação de texturas param durante o menu de pausa.',
    ])}
    ${card('Novo no Brasa 1.0.0', [
      'MVFG, o gerador de quadros feito a partir dos vetores de movimento do jogo, de 2× até 6× em qualquer placa (frame_generator = mvfg).',
      'Geração de quadros até 6× no launcher e no F10. O DLSS vai até onde a placa oferece; FSR e XeSS continuam no que eles fazem.',
      'A aba Save acha os saves do jogo de qualquer outra build no PC e traz para cá, guardando antes o atual.',
      'Pasta de dados própria (%LOCALAPPDATA%\\brasa): não mistura cache nem configurações com outra build instalada no mesmo PC.',
      'As atualizações vêm só das versões do Brasa. Os logs das partidas não vão para lugar nenhum, a não ser que você ligue o envio e haja um destino configurado.',
      'As texturas e o detalhe dos objetos voltam depois da pausa: o ajuste automático de detalhe não fica mais lá embaixo até o fim da partida depois de um momento perto do limite de memória.',
    ])}
    ${card('Também nesta versão', [
      'A VRAM é segurada 384 MB antes do limite, e as cutscenes abrem espaço sem cortar a cena.',
      'Ajuste automático de detalhe: o detalhe de longe e as texturas descem perto do limite e voltam quando sobra espaço.',
      'Preparação de shaders mais leve e a lista de ~112 mil pipelines no pacote: menos travadas na primeira partida.',
      'Tradutor de shaders AMD do larp, presets por placa, escolha do controle de PlayStation e a conferência do arquivo de paginação.',
    ])}
    ${card('Ainda em aberto', [
      'O MVFG ainda não segura o HUD parado nos quadros gerados: de 4× para cima o HUD pode tremer um pouco.',
      'Em cutscenes longas de missões pesadas o fps ainda cai abaixo de 30 em placas de 8 GB.',
    ])}
    <p class="muted">${'O Brasa é software livre sob a GPL-3.0 (licenças e créditos na pasta licencas). Sem ligação com a Rockstar Games ou a Take-Two.'}</p>
  </div>`
}
