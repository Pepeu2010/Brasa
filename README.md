<!-- BRASA README: identidade visual em carvão e brasa -->

<div align="center">

# 🔥 BRASA

### Jogue no seu ritmo. Deixe a Brasa cuidar do resto.

**Launcher e motor para executar a versão Xbox Series do jogo no PC, com ajustes voltados a placas AMD de 8 GB.**

<br />

[![Versão](https://img.shields.io/badge/vers%C3%A3o-1.0.0-ff5a1f?style=for-the-badge)](https://github.com/Pepeu2010/Brasa/releases)
[![Licença](https://img.shields.io/badge/licen%C3%A7a-GPL--3.0--or--later-292524?style=for-the-badge)](LICENSE)
[![Plataforma](https://img.shields.io/badge/plataforma-Windows-292524?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Pepeu2010/Brasa)

<br />

[**Baixar versão mais recente**](https://github.com/Pepeu2010/Brasa/releases) · [**Compilar do código-fonte**](#-compilar) · [**Créditos**](CREDITOS.txt)

</div>

---

> [!IMPORTANT]
> **A Brasa não inclui arquivos do jogo.** É necessário possuir sua própria cópia e indicar a pasta em que ela está instalada.

## ◈ O que é a Brasa?

A Brasa reúne um launcher próprio e um motor de execução com ajustes de desempenho, geração de quadros e gerenciamento de saves. O projeto foi desenvolvido para oferecer uma experiência organizada, especialmente em computadores com placas AMD de 8 GB de VRAM.

A interface usa o **tema Brasa**, e os dados do aplicativo ficam separados de outras instalações.

## ◈ Recursos

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>⚡ MVFG — geração de quadros</strong><br />
      Gerador de quadros baseado nos vetores de movimento do jogo, com opções de 2x até <strong>6x</strong>, disponível em qualquer placa.
    </td>
    <td width="50%" valign="top">
      <strong>🎮 Controles integrados</strong><br />
      Configure a geração de quadros pelo launcher ou pelo menu interno, aberto com <kbd>F10</kbd>.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>🧩 Perfil para placas de 8 GB</strong><br />
      Perfil de 30 FPS nativos para placas como RX 7600 e RX 6600, reduzindo opções que pesam na CPU. Com geração 2x, a meta é chegar a 60 FPS na tela.
    </td>
    <td width="50%" valign="top">
      <strong>💾 Gerenciamento de saves</strong><br />
      Encontra saves de outras builds instaladas no PC e permite trazê-los para a Brasa, preservando o save atual antes da troca.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>🛠️ Ajustes durante a partida</strong><br />
      Restaura o nível de detalhe das texturas após a pausa, evitando que a qualidade permaneça reduzida.
    </td>
    <td width="50%" valign="top">
      <strong>📚 Orientações e correções</strong><br />
      Abas dedicadas a instruções e correções diretamente no launcher.
    </td>
  </tr>
</table>

### Feita para ficar separada

- Configurações do launcher: <code>%APPDATA%\app.brasa.launcher</code>
- Dados da Brasa: <code>%LOCALAPPDATA%\brasa</code>
- Atualizações distribuídas por este repositório.
- Logs das partidas permanecem no computador e **não são enviados para nenhum servidor**.

## ◈ Instalação

1. Acesse [**Releases**](https://github.com/Pepeu2010/Brasa/releases).
2. Baixe o arquivo <code>Brasa-&lt;versão&gt;-win64.zip</code> da versão desejada.
3. Extraia o conteúdo em uma pasta fora do diretório do jogo.
4. Execute <code>brasa-launcher.exe</code>.
5. Selecione a pasta do jogo — aquela que contém <code>game_scarlett_master.exe</code>.
6. Clique em **Jogar**.

> Na primeira inicialização, os shaders são preparados. Esse processo pode levar alguns minutos e acontece apenas uma vez.

## ◈ Atalhos dentro do jogo

| Atalho | Ação |
|:---:|---|
| <kbd>F10</kbd> | Abrir as configurações da Brasa |
| <kbd>F9</kbd> | Exibir o FPS |

No indicador do F9, o primeiro número representa o FPS do jogo; o segundo, o FPS exibido na tela.

## ◈ Compilar

### Requisitos

- Rust — versão definida em <code>rust-toolchain.toml</code> (**1.98.1**).
- Visual Studio Build Tools com C++.
- Windows SDK, incluindo <code>dxc.exe</code>.
- Node.js.
- pnpm.

### Motor

Abra o PowerShell na raiz do repositório:

~~~powershell
$env:DXC = 'C:\Program Files (x86)\Windows Kits\10\bin\10.0.26100.0\x64\dxc.exe'
$env:RUSTFLAGS = '-C target-cpu=x86-64-v3'

cargo build --release -p larp
~~~

### Launcher

~~~powershell
cd launcher
pnpm install
pnpm tauri build --no-bundle
~~~

### Empacotamento

O script de empacotamento fica em <code>.brasa\package.ps1</code>:

~~~powershell
.brasa\package.ps1 -Version 1.0.0 -VodkaBase 0.7.0 -Runtimes <pasta-de-um-pacote-anterior> -Out <pasta-de-saida>
~~~

## ◈ Créditos e licenças

A Brasa é software livre. As licenças e os avisos de direitos autorais do código e das bibliotecas utilizadas estão em [<strong>CREDITOS.txt</strong>](CREDITOS.txt) e na pasta <code>licencas\</code> do pacote.

## ◈ Licença

Distribuído sob a licença **GPL-3.0-or-later**. Consulte o arquivo [<strong>LICENSE</strong>](LICENSE).

A Brasa é um projeto independente, sem vínculo ou afiliação com a Rockstar Games ou a Take-Two Interactive.

---

<div align="center">

**BRASA** · Feita para acender sua experiência de jogo.

<sub>Desenvolvido por <a href="https://github.com/Pepeu2010">Pepeu2010</a></sub>

</div>
