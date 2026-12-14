# Launcher novo do Brasa: o que o launcher de referência faz e como o nosso vai ser

A referência é o launcher do Sherex AMD 2.0.28 (base VODKA 0.7.0), lido no seu código-fonte. O código bate
com o `.exe` instalado: mesma versão 2.0.28 no `tauri.conf.json`, no `Cargo.toml` e no título gravado no binário.
Tudo abaixo vem do código; nada foi observado com o launcher rodando, a não ser onde está escrito "no log".

## 1. Como o launcher de referência funciona

São duas partes:

- **Backend em Rust (Tauri 2)**: 39 comandos que a tela chama e 3 eventos ao vivo
  (`process-log`, `process-status`, `saves-found`). É ele que abre o `vodka.exe`, escreve o `settings.ini`
  do jogo, baixa as atualizações, confere o PC e acha os saves.
- **Tela em TypeScript**: um único `main.ts` de 6.230 linhas que desenha tudo como texto HTML.

### Abas

| Aba | O que faz | Comandos do backend |
|---|---|---|
| Jogar | presets (Máximo, Ultra, Alto, Médio, Baixo, Mínimo), resolução, upscaler, geração de quadros, barra de fatos do PC, botão Jogar e a gaveta de progresso dos shaders | `bootstrap`, `graphics_presets`, `start_process`, `stop_process`, `shaders_prepared` |
| Shaders | preparar shaders antes da partida, com contador e cancelar | `start_process` (tipo `Shaders`), `cache_check`, `clean_cache` |
| Ajustes do PC | 12 checagens com correção em um clique: arquivo de paginação, placa, driver, preset, perfil NVIDIA, preferência de GPU, HAGS, arquivos do jogo, shaders, remapeadores de controle, overlays, memória | `pc_checks`, `pc_fix`, `pagefile_check` |
| Save | acha saves de outras builds e traz para cá | `saves_scan`, `saves_collect`, `saves_use` |
| Configurações | 6 sub-abas: gráficos, upscaling, teclas, jogo, música (Lafy), avançado | `load_settings`, `save_settings`, `load_bindings`, `save_bindings`, `lafy_load`, `lafy_save` |
| Runtimes | instala D3D12 Agility, FSR, XeSS, DLSS, Streamline, SDL, MFG | `runtime_status`, `install_runtimes`, `import_runtime` |
| Console | o log ao vivo do motor | evento `process-log` |

Fora das abas: atualização (`check_update`, `list_releases`, `install_update`), limpeza total (`clean_all`),
relatório de travamento (`last_crash`, `open_crash_report`), atalho na área de trabalho e a janela de
agradecimentos, aberta toda vez que o launcher abre.

### O que acontece ao clicar em Jogar

1. Aplica o preset da placa nas opções que o jogador nunca mexeu, direto no `settings.ini` do jogo.
2. Se "Desativar ray tracing" está ligado, guarda as opções de RT do jogador e põe as de RT no mínimo.
3. Liga ou desliga os mods ao lado do `vodka.exe` (Kerosene, Lafy).
4. Abre o `vodka.exe` com cerca de 60 variáveis `LARP_*` calculadas pela VRAM, pela RAM e pelas opções
   (orçamento de streaming, folga da placa, núcleos do DirectStorage, texturas guardadas, governor, RT etc.).
5. Lê o que o motor escreve e mostra o progresso, os quadros por segundo e, se cair, um diagnóstico do erro.

### Preparar shaders

O launcher roda `vodka.exe prepare-shaders <pasta do jogo> --pipelines`, com a lista de pipelines do pacote
(`pipeline-list/created-pipelines.bin`, ~112 mil). Quem decide quantos núcleos compilam é o motor
(`crates/larp-gpu/src/pipeline/make.rs`): **1 núcleo para cada 1,5 GB de RAM livre na hora**, e ele reduz mais
ainda se a RAM livre cair abaixo de 1 a 2 GB.

**No seu log** (RX 7600, Ryzen 5 5500 de 12 threads, 16 GB): a preparação começou com 3,4 GB livres, usou
**2 núcleos dos 12** e caiu para **1** quando a RAM livre chegou a 1 GB. Em outra sessão, com 2 GB livres,
foi limitada a 2. A demora não vem do compilador: falta RAM livre quando a preparação começa.

### "Desativar ray tracing" (o "falso ray tracing")

Não desliga o RT do jogo. Os raios continuam sendo disparados, só que contra um único triângulo a
10 mil km (`crates/larp-gpu/src/rt.rs`, `LARP_RT=off`), então nenhum acerta. O jogo mantém a iluminação,
as sombras normais e os reflexos de tela, e libera de 600 a 960 MB da placa. O launcher põe junto as opções
de RT do jogo no mínimo e devolve as do jogador quando a opção é desligada. O Brasa já tem esse código igual.
Na AMD ela é experimental: uma RX 6600 travou com versões antigas desse truque, e a atual rodou sem travar.

## 2. Problemas que o nosso resolve

- **Uma tela de 6 mil linhas num arquivo só**: difícil de mexer sem quebrar outra coisa.
- **Janela de agradecimento toda vez que abre**: aparece antes do botão Jogar.
- **Preparar shaders lento sem explicação**: o jogador não vê que está com 1 núcleo por falta de RAM.
- **60 variáveis escondidas**: o jogador não sabe por que o jogo ficou de um jeito ou de outro.
- **Textura ruim depois da pausa**: o governor de detalhe ficava preso embaixo (já corrigido no motor do Brasa).

## 3. Como fica o nosso

O backend em Rust continua (39 comandos; a interface com o motor é a mesma). A tela é escrita de novo, do zero,
com outra estrutura e outro visual.

### Estrutura

```
launcher/src/
  app.ts            estado e navegação (uma tela por vez)
  api.ts            uma função por comando do backend, com os tipos
  telas/inicio.ts   Jogar
  telas/shaders.ts  preparar shaders com a checagem de RAM
  telas/pc.ts       ajustes do PC
  telas/saves.ts
  telas/config.ts   gráficos, jogo, teclas, avançado
  telas/ajuda.ts    orientações, correções, log
  ui/               botão, chave, seletor, cartão, barra de progresso
  brasa.css
```

### Telas

1. **Início**: um cartão grande com a placa, a VRAM e a RAM livre, o preset recomendado já escolhido e um
   botão Jogar. Se os shaders não estão prontos, o botão diz "Preparar e jogar" e mostra quanto falta.
2. **Shaders**: antes de começar, mostra "RAM livre: 3,4 GB, vai usar 2 de 12 núcleos" e sugere fechar o
   navegador, com o ganho esperado. Durante a preparação: pipelines prontos, por minuto e tempo restante.
3. **Gráficos**: presets e, embaixo, só o que mais pesa (resolução, upscaler, geração de quadros, MVFG,
   ray tracing leve). "Ray tracing leve" é o novo nome do truque dos raios que não acertam nada.
4. **PC**: as 12 checagens numa lista com uma correção por linha.
5. **Saves**, **Ajuda** (Orientações, Correções, log) e **Configurações avançadas** separadas do resto.

### Melhorias em relação à referência

- Checagem de RAM antes de preparar shaders, com o número de núcleos que vai usar.
- Tempo restante na preparação, a partir da taxa real.
- "Ray tracing leve" com texto claro sobre o que faz e quanto de VRAM libera.
- Novidades da versão só na primeira abertura de cada versão.
- Tela dividida em arquivos pequenos.

## 4. Fora do escopo por enquanto

- Lafy Music dentro do pacote: ele não tem licença aberta. O launcher leva à página oficial do autor.
  Volta para o pacote se o autor (dukezaummm) autorizar; a cópia está guardada em
  `Brasa-analise\lafy-music-1.3.4-guardado`.
- Opções só de NVIDIA (DLSS, Reflex, MFG Unlocker): continuam escondidas em placa AMD, como na referência.
