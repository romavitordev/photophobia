---
name: horror-web-threejs
description: Técnicas validadas no PHOTOPHOBIA para terror realista em three.js, como exposição de lanterna e flash, camadas visíveis só na câmera, corpos por SDF, oclusão de ambiente e teste automático. Use ao mexer em luz, câmera fotográfica, entidades, mãos ou imagem final.
---
# Terror realista em three.js

- **Lanterna e flash medem a cena.** Intensidade fixa estoura de perto e some de longe. Lance um raio e escale por ~distância^1,35 (lanterna) ou ^1,9 (flash). Inclua a distância da entidade, não só das paredes.
- **Luz rebatida falsa:** um `PointLight` fraco pouco antes do ponto que a lanterna atinge.
- **Mãos e arma** ficam a 30 cm da luz: reduza a luz de saída pela exposição atual (`src/hands.js`), não a cor, senão o brilho especular estoura.
- **Direção:** visão natural, sem filtro de filmadora. Escuridão, objetos e som fazem o medo.
- **Camadas:** `LAYER.GHOST` aparece no visor; `LAYER.PHOTO`, só na foto. Foto é um render próprio em render target, lido com `readRenderTargetPixelsAsync`.
- **Corpos:** SDF em `body.js` → `nets()` → pesos por distância ao osso. Complete sempre 4 influências por vértice, senão os índices desalinham. Cabeça e mãos pedem malha mais fina (~5 mm) que o tronco (~10 mm).
- **three r188** não tem `GTAOPass`, e `postprocessing` 6.39 só aceita até a r187. A oclusão própria está em `post.js`.
- **Papel e giz:** carregue as fontes com `FontFace` antes de desenhar no canvas.
- **Fotossensibilidade:** todo clarão ou piscada respeita `G.soft`.

## Verificar
`npm test` joga até o fim. Olhe as imagens em `.shots/`: teste verde não garante que a cena esteja legível. Para aparência, `node tools/lookdev.mjs`.
Quadros por segundo no Chromium sem GPU não dizem nada sobre o jogo real.

## Aprendido no segundo bloco
- **Luz presa ao jogador estoura papel de perto.** Meça a cena num alvo de 48×32 antes da foto e exponha pelo papel, não pela média. Na foto, apague a lanterna e use só o flash.
- **Dois materiais com `onBeforeCompile` parecidos dividem o mesmo programa.** Defina `customProgramCacheKey` em cada variante.
- **Susto a menos de 1 m:** a luz sai da câmera e não da mão, o corpo não projeta sombra em si mesmo e a arma desce para não tapar o rosto.
- **Modo foto por acúmulo:** a média de muitos renders, cada um com um ponto da lente, da luz e do tempo, dá foco, sombra suave, rastro e antisserrilhado de uma vez. Reserve as luzes antes: criar luz na hora recompila todos os materiais.
- **Trabalho de GPU é assíncrono.** Não limite amostras pelo tempo de CPU; siga o tempo entre quadros.
- **Encontro importante não pode depender de uma dica que some.** Dê a ele uma etapa própria, com objetivo na tela, luz e som, e só então libere o resto.
- **Esc e captura do mouse:** pedir `requestPointerLock` com o Esc ainda pressionado faz o navegador soltar o mouse logo depois. Espere o `keyup`. Em tela cheia, `navigator.keyboard.lock(['Escape'])` entrega o toque ao jogo (só Chromium).
