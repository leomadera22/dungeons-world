# Dungeons World

Jogo de ação em estilo anime para Windows 64 bits.

## Instalar

1. Baixe o [Instalar-Dungeons-World.exe](https://github.com/leomadera22/dungeons-world/releases/latest/download/Instalar-Dungeons-World.exe) e execute.
2. Se o Windows disser que o aplicativo é desconhecido, clique em **Mais informações** e em **Executar assim mesmo**.

Depois disso o jogo procura versão nova sozinho quando abre. Quando ela terminar de baixar, clique em **Atualizar agora** na tela inicial ou apenas feche o jogo.

## 1x1 com amigo

Em **Jogar**, escolha **1x1 com amigo**. Um cria a sala e manda o código, o outro digita e entra. Os dois jogos se ligam direto um no outro, e um servidor público da PeerJS só faz a apresentação.

## Teclas

Tudo pode ser trocado em Configurações, na aba Controles, inclusive para os botões do mouse. De fábrica: WASD anda, clique ataca, Shift esquiva (segure para voar na foice com a Morgana, investir com o Kael ou correr com a Tomoe), F defende enquanto estiver segurado, Espaço pula, R e Q são os ataques especiais, E é a ultimate, V abre o 1x1 com amigo, P trava a câmera no mouse, L pausa, Esc abre as configurações e F11 troca a tela cheia.

## Lançar uma versão

1. Trazer o jogo da pasta de trabalho: `node ferramentas/traz.js ../dungeons-world`
2. Aumentar `version` no `package.json` e escrever o `NOVIDADES.md`
3. Enviar para o `main`. O GitHub monta, instala e abre o jogo num Windows, e só libera se passar.

## Créditos

- Vozes: VOICEVOX (o crédito da voz em uso aparece na tela inicial do jogo). Tomoe: VOICEVOX:中部つるぎ e VOICEVOX:東北イタコ
- Modelos 3D: "Darkness Shibu", "Sakurada Fumiriya" e "Vivi", CC0, com roupas e armas feitas para o jogo
- three.js e three-vrm (MIT), Electron (MIT), PeerJS (MIT)
- Fontes Barlow, Barlow Condensed e Dela Gothic One (SIL Open Font License 1.1)
