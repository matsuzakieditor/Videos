# WORLD QUALITY SPEC — Visual DNA de `references/` (`ref_01`–`ref_07`) para Shorts (45s–1m30)

Este guia resume os elementos visuais que dão a cara das imagens de referência (`references/ref_01.png` a `ref_07.png`) de forma prática e leve para renderização em CPU/SwiftShader.

---

## 1. ASSINATURA VISUAL DAS REFERÊNCIAS (`ref_01`–`ref_07`)

1. **Contornos de Nanquim nos Elementos Principais (`addInkEdges`):**
   - Aplique `addInkEdges()` nas quinas de paredes, janelas, móveis, veículos e props em destaque para integrar os personagens 2D ao cenário 3D (evite aplicar em detalhes minúsculos de fundo para manter o render leve).
2. **Texturas PBR Táteis (`templates/src/materials.js`):**
   - Evite `MeshToonMaterial` e caixas de cor chapada. Reutilize `getMaterialLibrary()` (`stoneBlocks`, `plaster`, `woodPlanks`, `gravelDirt`, `treeBark`, `windowGlass`).
3. **Vegetação e Chão Externo (`buildGrassField` + `buildStylizedTree`):**
   - Em externas, use árvores com copa em clusters (`buildStylizedTree`) e grama instanciada (`buildGrassField`, ~150–250 tufos por cenário) com trilhas/calçadas.
4. **Personagens 2.5D (`templates/src/characters.js`):**
   - Cabeça redonda creme-branca (`#FFFDF9`) apoiada no tronco em cápsula, contorno `#181412`, sombreamento 2.5D e roupas detalhadas.
5. **Enquadramento 9:16 Seguro e Anti-Moonwalk:**
   - Mantenha a cabeça e o corpo do personagem dentro do quadro 9:16 sem cortes nas bordas e garanta `state.dir` sempre alinhado à direção real do movimento em relação à câmera.

---

## 2. RECEITAS DE ILUMINAÇÃO POR CLIMA

Configure `renderer.toneMapping = THREE.ACESFilmicToneMapping` (`toneMappingExposure: 1.05`) e aplique um preset de iluminação adequado em cada cenário exigido pelo roteiro:

| Clima | Sky + `FogExp2` | `HemisphereLight` | `DirectionalLight` (Key) | Extras |
| :--- | :--- | :--- | :--- | :--- |
| **Pôr do Sol (`ref_07`)** | `#5C7FA8` → `#F0B97A`, fog `#E5B37C` (`0.012`) | `#FFE4B5` / `#6B4A38` (`0.85`) | `#FFCE82` (`2.2`), shadow `512`–`1024` | Feixes de luz aditivos suaves |
| **Dia Claro (`ref_03`, `ref_05`)** | `#5C9BE6` → `#CFE3F7`, fog `#C6DCF2` (`0.010`) | `#CBE3FF` / `#756854` (`0.92`) | `#FFF4DE` (`2.05`) | Colinas ao fundo + grama instanciada |
| **Crepúsculo (`ref_02`)** | `#2A3B59` → `#7E8FA6`, fog `#6E8099` (`0.016`) | `#7E96BD` / `#3B342C` (`0.72`) | `#C4D6F2` (`1.35`) | Silhuetas distantes na névoa |
| **Interior (`ref_06`, `ref_01`)** | Fundo na janela + fog leve `#2B3845` (`0.009`) | `#BFD4E8` / `#3D454F` (`0.78`) | `#FFE6BA` (`1.95`) | Feixe diagonal pela janela + `PointLight` |

---

## 3. CHECKLIST RÁPIDO ANTES DO RENDER (SEM TRAVAR A PRODUÇÃO)

- [ ] Superfícies principais com textura PBR visível (sem blocos chapados).
- [ ] Personagens com pés apoiados em `getGroundY(x, z)`, dentro do enquadramento 9:16 e andando na direção correta (`state.dir` alinhado a `camRight`).
- [ ] Apenas 1 cenário visível por shot (`Active-Set Culling`) para manter o render rápido.
