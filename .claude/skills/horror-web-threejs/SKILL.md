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
