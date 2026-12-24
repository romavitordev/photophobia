# Continuar daqui

Estado em 24/12/2026. Apague este arquivo quando tudo estiver feito. Leia também `README.md` e `DECISOES.md`.

## Onde está

- **No ar e na `main`:** 0.4.0.
- **No branch `ajustes-0.4.1`:** código pronto, falta terminar os testes e publicar. Muda:
  - o trovão vem do lado das janelas onde o relâmpago aparece (na sala 3 vinha do lado oposto);
  - as primeiras reflexões do eco não puxam mais para um lado;
  - Opções ganhou "Testar os lados do som" e "Inverter esquerda e direita do som";
  - em telas baixas, dá para rolar até todas as Opções.
- A queixa de "esquerda e direita invertidas" era o fone do jogador ao contrário. Não há o que corrigir nisso.

## 1. Fechar a 0.4.1

Passaram no código final: som, menu, tela, cenas, toque (toque e controle), refeitório a e b, fotos a e a partida completa (`playtest`).

Faltam, porque foram interrompidos sem apontar falha:

    node tools/fototest.mjs b
    node tools/refeitoriotest.mjs c

Se passarem, juntar o branch na `main`. O push na `main` publica o site sozinho. Conferir a versão na tela inicial.

## 2. Pedidos para a 0.5.0 (nada começado no código)

### Zelador
- [ ] Voz mais masculina e natural. A atual soa ruim, com grave forçado: `tools/voz-zelador.sh` baixa a rotação (`asetrate`) e soma vibrato e tremolo.
- [ ] Precisa de 2 ou 3 tiros para sair de cima. Hoje um clique mata.

Voz, o que já foi levantado: o Piper tem duas outras vozes masculinas pt-BR, `cadu` e `jeff`, ambas CC0 (repositório `rhasspy/piper-voices` no Hugging Face, pasta `pt/pt_BR`). Tom mediano medido nas cinco falas: atual 124 a 135 Hz, `cadu` 118 a 139 Hz, `jeff` 140 a 149 Hz. A `cadu` é a mais grave das duas sem mexer na rotação. Parâmetros do ensaio: `--length-scale 1.18 --noise-scale .6 --noise-w-scale .6 --sentence-silence .35`. Ninguém ouviu o resultado ainda; escolher de ouvido.

Tiros, onde mexer: `shootOldMan()` em `src/main.js` e `kill()`, `start()` e o estado `pulo` em `src/zelador.js`. Ideia: cada tiro o empurra, ele grita e agarra de novo; atrasar `hitT` a cada acerto para dar tempo. O clique hoje funciona até com o carregador vazio: manter, para o jogador não ficar sem saída. `tools/cenas.mjs` ("um clique mata") e `tools/playtest.mjs` precisam acompanhar.

### Glutão
- [ ] Mais resistente. Hoje cai com cerca de 8 tiros (`FOME` em `src/glutao.js`).
- [ ] Ponto fraco vermelho no coração, visível **só pela câmera**, onde os tiros devem acertar.
- [ ] Ele se espreme para passar pela porta, com esforço visível e audível: a sensação deve ser agoniante.

Ideias ainda não testadas:
- Coração: malha vermelha pulsando, presa ao osso `chest`, na camada `LAYER.GHOST` (o visor e a foto já mostram essa camada, o olho não). No `hitTest`, uma esfera própria que só conta de frente. Dano alto no coração e baixo no resto.
- Porta: o vão do refeitório fica em x = 41, z = 1,5, com 1 m de largura. Um trecho lento, em arrancos, com o corpo comprimido na largura, um braço puxando o batente, rangido, grunhido e carne raspando. Deixar o coração exposto nessa hora dá ao jogador uma chance.
- `tools/refeitoriotest.mjs` conta os tiros até a queda e precisa acompanhar.

### Personagens quase-humanos
- [ ] Refazer a perseguidora, o zelador e o glutão inspirados no vale da estranheza, com o Blender. Hoje os três são esculpidos por código em `src/body.js`.

O que a pesquisa indica: rosto realista com um traço fora do lugar incomoda mais do que um monstro. O achado com mais apoio é a mistura de níveis de realismo, sobretudo olhos de tamanho ou textura que não combinam com a pele. Somam-se sorriso com olhar parado, falta de piscar, movimento no tempo errado e voz distorcida. O efeito ainda é debatido e varia entre pessoas.
- https://pmc.ncbi.nlm.nih.gov/articles/PMC4392592
- https://pmc.ncbi.nlm.nih.gov/articles/PMC4264966
- https://www.gamedeveloper.com/design/designing-the-uncanny
- https://nofilmschool.com/how-use-uncanny-valley-in-horror

Proposta, a aprovar:
- **Perseguidora:** rosto íntegro no lugar das órbitas vazias, olhos um pouco grandes que nunca piscam, sorriso largo demais, pescoço e braços compridos.
- **Zelador:** à primeira vista um idoso comum; pele lisa demais, olhar fixo, boca que abre além do possível no salto.
- **Glutão:** rosto humano pequeno demais numa cabeça enorme, com dentes comuns e olhos miúdos.

Cuidados que continuam valendo: criar do zero, sem copiar personagem existente; nenhuma criança como inimigo; o atentado não é mostrado; as vítimas são inocentes.

Ao trocar os modelos, manter o que o jogo usa: os nomes dos ossos (`hips spine chest neck head`, e `arm elbow hand hip knee foot` com `L` e `R`), a boca (`uJaw`), o surgimento (`uS`) e a versão fantasma no visor.

## 3. Publicar

Subir `package.json` para 0.5.0 (o número aparece na tela inicial), rodar todos os testes, atualizar `README.md` e `DECISOES.md` e só então levar para a `main`. Os testes são lentos sem placa de vídeo: no máximo dois ao mesmo tempo, senão estouram o tempo sem haver defeito.

Só dá para conferir com uma pessoa jogando: volumes, a voz, a dificuldade do clique certo do cadeado e o controle de verdade.
