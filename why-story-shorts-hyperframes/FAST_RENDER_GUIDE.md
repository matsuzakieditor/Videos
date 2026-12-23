# Guia de Renderização Rápida — Google AI Studio (10 Cores + HyperFrames via GitHub)

## 1. HyperFrames via GitHub
- Use o repositório **HyperFrames conectado via GitHub** (`https://github.com/heygen-com/hyperframes`) em vez de `npx hyperframes@0.10.10`.
- O `example_project/render_pipeline.mjs` localiza automaticamente o CLI do repositório conectado/clonado.

## 2. Paralelismo nos 10 Cores de CPU
- O Google AI Studio oferece **10 núcleos de CPU**.
- **NUNCA use `--workers 1`!** Use **`--workers 6` a `--workers 8`** com chunks retomáveis de **10 a 15 segundos** (sem speed-probe bloqueante de 2s).

## 3. Otimizações para SwiftShader (CPU)
| Recurso | Configuração Recomendada |
| :--- | :--- |
| **Workers** | `--workers 6` a `--workers 8` |
| **Pós-processamento (`EffectComposer`)** | Desligado (render direto em 1 passo) |
| **Sombras** | `THREE.PCFShadowMap` `512×512` (ou `1024×1024`) em área justa (`±10 m`) |
| **`addInkEdges()`** | Apenas em construções, móveis e props principais |
| **Cenários** | Quantos o roteiro exigir, com **Active-Set Culling** (1 `THREE.Group` visível por frame) |
| **Texturas PBR** | Cache global em `materials.js` (`256×256` ou `512×512`) |
| **Grama / Vegetação** | `THREE.InstancedMesh` (~150–250 tufos por cenário) |
| **Canvas 2D do personagem** | `512×640` (`ctx.scale(0.5, 0.5)`), redesenhado só quando visível |
