# PHOTOPHOBIA

Survival horror fotográfico em primeira pessoa, no navegador. Um ex-policial volta, como fotojornalista, à escola onde encerrou a investigação errada.

**Estado:** protótipo jogável de um corredor, uma sala e a diretoria, para testar o ciclo *procurar no visor → fotografar → materializar → trocar para a arma*.

```bash
npm install --include=dev
npm run dev
```

| Comando | Para quê |
|---|---|
| `npm run build` | gera `dist/` |
| `npm test` | joga do início ao fim num Chromium (requer Playwright); capturas em `.shots/` |
| `npm test -- --alta --ate=sala` | primeira metade em qualidade alta |
| `node tools/lookdev.mjs` | retratos da presença e das mãos |
| `npm run assets` | baixa e otimiza de novo os materiais e modelos |

## Código
`src/world.js` cenário e luz · `src/photo.js` câmera, captura e galeria · `src/entity.js` comportamento e balanceamento (`TUNE`) · `src/body.js` corpo da presença · `src/hands.js` mãos · `src/post.js` imagem final · `src/audio.js` som sintetizado · `src/main.js` jogador, arma e roteiro

Leia [docs/DECISOES.md](docs/DECISOES.md) antes de escrever qualquer texto de história e [docs/REFERENCIAS.md](docs/REFERENCIAS.md) para a pesquisa.

## Créditos
Materiais e modelos: [Poly Haven](https://polyhaven.com) (CC0). Fontes: Caveat e Special Elite, via Fontsource. Motor: [three.js](https://threejs.org) (MIT).
