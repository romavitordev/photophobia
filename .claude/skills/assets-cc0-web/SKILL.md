---
name: assets-cc0-web
description: Baixa materiais PBR e modelos 3D CC0 do Poly Haven e os otimiza para web (WebP, malha simplificada, meshopt). Use ao adicionar textura, móvel, objeto ou adereço realista ao PHOTOPHOBIA ou a outro projeto three.js.
---
# Assets CC0 para web

1. Liste os ids: `https://api.polyhaven.com/assets?t=models` ou `?t=textures`. Os arquivos de cada um estão em `https://api.polyhaven.com/files/<id>`.
2. Acrescente o id a `TEX` ou `MODELS` em `tools/fetch-assets.mjs` e rode `npm run assets -- <id>`.
3. Rode `node tools/bounds.mjs`: mostra o tamanho em metros e os nós internos.
4. Registre o nome em `names`, em `src/world.js`, e posicione com `put()`; use `solid()` se bloquear a passagem.

## Armadilhas já encontradas
- Muitos modelos trazem **variantes lado a lado** (limpo/enferrujado, `_a`/`_b`, aberto/fechado). Esconda as que sobram e só então meça o centro.
- `NODE_ENV=production` faz o npm pular as devDependencies: use `npm install --include=dev`.
- Limite usado: 9 mil triângulos por objeto, texturas de 1024 px. Os 15 modelos e 5 materiais somam cerca de 7 MB.
- Mapa ARM = oclusão (R), rugosidade (G), metal (B): o mesmo arquivo serve aos três canais, com `metalness: 1`.
