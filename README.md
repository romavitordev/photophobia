# PHOTOPHOBIA

Survival horror fotográfico em primeira pessoa, no navegador. Um ex-policial volta, como fotojornalista, à escola onde encerrou a investigação errada.

**Estado:** protótipo jogável de um corredor, uma sala e a diretoria, para testar o ciclo *procurar no visor → fotografar → materializar → trocar para a arma → fugir*. Cada envio para a `main` publica a versão jogável no GitHub Pages. Requer teclado e mouse.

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
| `tools/blender/` | mãos, pistola e DSLR modeladas do zero; passo a passo em `.claude/skills/maos-e-objetos-blender` |
| `npm run assets` | baixa e otimiza de novo os materiais e modelos |

## Código
`src/world.js` cenário e luz · `src/photo.js` câmera, captura e galeria · `src/entity.js` comportamento e balanceamento (`TUNE`) · `src/body.js` corpo da presença · `src/hands.js` mãos e objetos em primeira pessoa · `src/post.js` imagem final · `src/audio.js` som sintetizado · `src/main.js` jogador, arma e roteiro

Leia [docs/DECISOES.md](docs/DECISOES.md) antes de escrever qualquer texto de história e [docs/REFERENCIAS.md](docs/REFERENCIAS.md) para a pesquisa.

## Créditos
Materiais e móveis: [Poly Haven](https://polyhaven.com) (CC0). Mãos, pistola, DSLR e presença: feitos para o projeto. Fontes: Caveat e Special Elite, via Fontsource. Motor: [three.js](https://threejs.org) (MIT).
