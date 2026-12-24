---
name: maos-e-objetos-blender
description: Modela do zero, no Blender sem interface (bpy), mãos realistas segurando objetos e peças mecânicas em primeira pessoa, com bake e exportação para three.js. Use ao criar arma, ferramenta, câmera, mão ou nova pose de mão.
---
# Mãos e objetos em primeira pessoa

Código em `tools/blender/`. Funciona em servidor, sem Blender aberto:

```bash
python3 -m venv .venv-blender && .venv-blender/bin/pip install bpy scikit-image scipy pillow
```

1. **Objeto** (`pistol.py`, `dslr.py`): perfis extrudados e torneados + booleanas + bevel, em metros. Formas moles (corpo da câmera) por SDF.
2. **Pose** (`hand.py`): `Hand(R, posição da junta do indicador, sdf do objeto, ...)`. Cada dedo fecha até tocar o SDF; o indicador e o polegar recebem ângulos ou pontos. A mão esquerda é modelada como direita e espelhada em X.
3. **Conferir:** `OUT=/tmp/a python hand.py` gera quatro vistas em cerca de um minuto. Corrija antes de assar.
4. **Assar e exportar:** `OUT=/tmp/a python build.py pistola /tmp/a/fp_pistola.glb` (uns 6 minutos), depois `node tools/pack-fp.mjs /tmp/a`.

## Armadilhas
- **Um `OUT` por processo.** Dois builds na mesma pasta trocam texturas e a pele sai com manchas pretas.
- Booleana cria espaço de material vazio; o bake falha se ele não for preenchido.
- Junta do indicador ao lado do meio da empunhadura, nunca à frente: senão o dedo passa do gatilho.
- A luz da lanterna está colada nas mãos: `src/hands.js` compensa com `uView` e luz rebatida `uFill`.
- Modelos genéricos, sem marca ou logotipo.
