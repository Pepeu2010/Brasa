# Brasa

**Launcher e motor para jogar a versão de Xbox Series do jogo no PC, ajustado para placas AMD de 8 GB.**

**Este repositório não tem nenhum arquivo do jogo.** Use a sua própria cópia.

## Versão 1.0.0

- **MVFG**: o gerador de quadros do larp (feito a partir dos vetores de movimento do jogo), de 2x até **6x** em qualquer placa.
  Escolha *MVFG* em Gerador de quadros, no launcher ou no F10.
- **Geração de quadros até 6x** no launcher e no F10. O DLSS vai até onde a placa oferece; FSR e XeSS continuam no que fazem.
- **Perfil de 30 fps nativos** nas placas de 8 GB (RX 7600, RX 6600): o jogo trava em 30 e depende do processador, então o perfil
  corta o que pesa na CPU (distância de desenho 80%, pedestres e trânsito 75%) e usa o FSR em equilibrado. Com 2x, 60 na tela.
- **Saves de outras builds**: a aba Save acha os saves do jogo de qualquer outra build no PC e traz para cá, guardando antes o atual.
- **Texturas voltam depois da pausa**: o ajuste automático de detalhe não fica mais lá embaixo até o fim da partida.
- **Abas Orientações e Correções** no launcher.
- **Visual próprio** (tema Brasa) e **pasta de dados própria** (`%LOCALAPPDATA%\brasa`, configuração em `%APPDATA%\app.brasa.launcher`):
  não mistura nada com outra build instalada no mesmo PC.
- As atualizações vêm só deste repositório. Os logs das partidas não são enviados para lugar nenhum.

## Jogar

1. Baixe o `Brasa-<versão>-win64.zip` em *Releases* e extraia numa pasta fora da pasta do jogo.
2. Abra o `brasa-launcher.exe` e aponte a pasta do jogo (a que tem o `game_scarlett_master.exe`).
3. Clique em **Jogar**. Na primeira vez os shaders são preparados (alguns minutos, uma vez só).

Dentro do jogo: **F10** abre as configurações e **F9** mostra o fps (o primeiro número é o do jogo, o segundo o da tela).

## Compilar

Precisa de Rust (o `rust-toolchain.toml` pede o 1.98.1), Visual Studio Build Tools com C++ e o Windows SDK (o `dxc.exe`), Node.js e pnpm.

```powershell
# motor
$env:DXC = 'C:\Program Files (x86)\Windows Kits\10\bin\10.0.26100.0\x64\dxc.exe'
$env:RUSTFLAGS = '-C target-cpu=x86-64-v3'
cargo build --release -p larp

# launcher
cd launcher
pnpm install
pnpm tauri build --no-bundle
```

Empacotar: `.brasa\package.ps1 -Version 1.0.0 -VodkaBase 0.7.0 -Runtimes <pasta de um pacote anterior> -Out <pasta>`.

## Créditos

Software livre: as licenças e os avisos de direitos autorais do código e das bibliotecas usadas estão em
[`CREDITOS.txt`](CREDITOS.txt) e na pasta `licencas\` do pacote.

## Licença

GPL-3.0-or-later (veja `LICENSE`). Projeto de fã, sem nenhuma ligação com a Rockstar Games ou a Take-Two Interactive.
