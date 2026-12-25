# PHOTOPHOBIA

Survival horror fotográfico em primeira pessoa, no navegador. Um ex-policial volta, como fotojornalista, à escola onde encerrou a investigação errada.

**Estado:** protótipo jogável de um corredor, uma sala e a diretoria, para testar o ciclo *procurar no visor → fotografar → materializar → trocar para a arma → fugir*. Cada envio para a `main` publica a versão jogável no GitHub Pages. Requer teclado e mouse.

**[Jogar no navegador](https://romavitordev.github.io/photophobia/)**

## O que já dá para jogar
- **Investigar:** fotos de verdade da cena, guardadas num cartão com zoom, leitura e comparação entre antiga e atual. Algumas coisas só aparecem na foto.
- **Materializar e lutar:** a presença só existe no visor. A foto dá corpo a ela por alguns segundos, e só então a pistola funciona, com munição limitada.
- **Sinais da presença:** portas e armários batem sozinhos quando ela está perto.
- **Munição:** é pouca, e o resto está em caixas espalhadas pela escola.
- **O zelador:** depois do confronto, a cadeira de rodas no fim do corredor chama você. Fotografe-a de perto. Se ele agarrar você, um tiro não basta.
- **CORRA:** volte para a porta de entrada. Ela está trancada: ali você tem que enfrentar o que vem atrás. Acerte a cabeça para fazê-la parar.
- **Depois:** a chave do zelador está no chão, ao pé da cadeira de rodas, sob a lâmpada. Do outro lado, um corredor sob tempestade leva ao refeitório.
- **O refeitório:** fotografe a mesa e veja a foto na galeria (Tab). Tenha a pistola pronta ao fechar.
- **O glutão:** no corpo, ele quase não sente os tiros. Olhe para ele pelo visor. Fugir pela porta ajuda: ele passa, mas apertado.
- **Cadeado de discos:** quatro discos de 0 a 9, girados um a um até a senha se alinhar.
- **Modo foto:** pela pausa ou com P. Jogo congelado e câmera livre, com seis abas: estilos prontos, câmera (foco com guia, desfoque, obturador), até cinco luzes, cena (esconder ou girar personagens, luzes da escola, névoa), imagem (19 filtros, sombras, altas-luzes, gama, nitidez, temperatura, matiz) e quadro (grades, proporções, molduras, legenda, data). Salva em até 4K, nos downloads, e não conta na investigação.
- **Tela cheia:** ligada por padrão; segure Esc para sair, ou desligue em Opções.
- **Tela inicial:** Continuar, Novo jogo, Carregar jogo, Opções e Controles, com chiado e falhas de fita. Dentro do jogo a visão é natural.
- **Salvar:** automático a cada avanço e em três espaços, pela pausa (Esc). Não dá para salvar durante o confronto ou a perseguição. Tudo fica no próprio navegador, inclusive as fotos; limpar os dados do site apaga os salvamentos.

> Contém terror, violência, clarões e a investigação de um atentado em uma escola. Há uma opção para suavizar clarões, falhas e luz piscando.

| Controle | Ação |
|---|---|
| W A S D · Shift · Ctrl | andar · correr · agachar |
| Q (ou C, ou botão do meio) · roda | levantar e guardar a câmera · zoom |
| Botão direito | mirar com a arma |
| Botão esquerdo | fotografar ou atirar |
| Tab | galeria de fotos |
| E · F · R | interagir · lanterna · recarregar |
| P | modo foto |
| Esc (ou Start no controle) | fecha o que estiver aberto; sem nada aberto, pausa |
| Segurar Esc | sair da tela cheia |

Também dá para jogar com controle (Xbox, PlayStation e compatíveis) ou no celular, por toque. O jogo troca sozinho conforme o que você usar; os botões estão em **Controles**, no menu. No celular, jogue com o aparelho deitado; a imagem começa em Leve e a resolução baixa se o aparelho não acompanhar.

## Rodar no computador
```bash
npm install --include=dev
npm run dev
```

| Comando | Para quê |
|---|---|
| `npm run build` | gera `dist/` |
| `npm test` | joga do início ao fim num Chromium (requer Playwright); capturas em `.shots/` |
| `npm run test:menu` | tela inicial, pausa, salvar e carregar |
| `npm run test:cenas` | mira, munição, portas, foto de documento, zelador e Start |
| `npm run test:foto` | modo foto |
| `npm run test:refeitorio` | chave, portão, tempestade, escrita na parede, banquete e glutão |
| `npm run test:som` | áudio 3D medido: lados, distância, paredes, portas, eco e trovão |
| `npm run test:toque` | celular simulado (toque) e controle simulado |
| `npm run test:tela` | tela cheia, captura do mouse e Esc |
| `npm test -- --alta --ate=sala` | primeira metade em qualidade alta |
| `node tools/lookdev.mjs` | retratos da presença e das mãos |
| `tools/blender/` | mãos, pistola, DSLR e os três personagens modelados do zero; passo a passo das mãos e dos objetos em `.claude/skills/maos-e-objetos-blender` |
| `QUEM=zelador OUT=pasta blender -b --python tools/blender/corpo.py` | refaz um personagem (`presenca`, `zelador` ou `glutao`) e grava o `.blend` e o `.glb` em `pasta`; depois, `node tools/pack-fp.mjs pasta` |
| `node tools/fetch-sounds.mjs` | baixa e corta de novo as gravações (requer ffmpeg) |
| `tools/voz-zelador.sh` | gera de novo as falas do zelador (requer Piper e ffmpeg) |
| `npm run assets` | baixa e otimiza de novo os materiais e modelos |

## Código
`src/world.js` cenário e luz · `src/photo.js` câmera, captura e galeria · `src/entity.js` comportamento e balanceamento (`TUNE`) · `src/espaco.js` áudio 3D · `src/entrada.js` toque e controle · `src/tempestade.js` janelas, cortinas e relâmpagos · `src/sangue.js` escrita na parede · `src/refeitorio.js` banquete · `src/glutao.js` o glutão · `src/body.js` corpos · `src/hands.js` mãos e objetos em primeira pessoa · `src/post.js` imagem final · `src/menu.js` tela inicial e pausa · `src/save.js` salvamento no navegador · `src/audio.js` som posicional, gravações e reserva sintetizada · `src/zelador.js` o velho da cadeira · `src/modofoto.js` modo foto · `src/cadeado.js` cadeado de discos · `src/main.js` jogador, arma e roteiro

Leia [docs/DECISOES.md](docs/DECISOES.md) antes de escrever qualquer texto de história e [docs/REFERENCIAS.md](docs/REFERENCIAS.md) para a pesquisa.

## Créditos
Materiais e móveis: [Poly Haven](https://polyhaven.com) (CC0). Mãos, pistola, DSLR e personagens: feitos para o projeto. Sons: [BigSoundBank](https://bigsoundbank.com/licenses.html), de Joseph Sardin (CC0). Voz do zelador: [Piper](https://github.com/OHF-Voice/piper1-gpl), voz cadu em português (CC0). Fontes: Caveat e Special Elite, via Fontsource. Motor: [three.js](https://threejs.org) (MIT).
