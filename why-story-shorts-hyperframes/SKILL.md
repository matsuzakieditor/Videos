---
name: why-story-shorts-hyperframes
description: Generates and renders a narrated 9:16 (or 16:9) cartoon story Short in Google AI Studio using HyperFrames accessed via GitHub (heygen-com/hyperframes), matching the visual DNA of references/ with 10-core parallel rendering and FFmpeg audio sync.
---

# Why Story Shorts — Google AI Studio Edition (HyperFrames via GitHub + 10 CPU Cores)

Create and render a polished, narrated cartoon animation matching the **visual DNA of `references/`** (`ref_01.png`–`ref_07.png`) in **Google AI Studio**, using **HyperFrames directly from GitHub (`https://github.com/heygen-com/hyperframes`)** and **FFmpeg**.

Default output: vertical **9:16, 1080×1920, 30 fps**, H.264 + AAC-LC MP4, **without burned-in captions** (unless explicitly requested). Always match the exact duration of the supplied narration audio (never trim, stretch, or speed up the voiceover).

> **CRITICAL — USE HYPERFRAMES VIA GITHUB (NEVER PIN OLD LOCAL `npx hyperframes@0.10.10`):**
> - The user provides access to **HyperFrames via GitHub** (`https://github.com/heygen-com/hyperframes`).
> - First locate the connected/mounted `hyperframes` GitHub repository in the workspace (or clone/read directly from GitHub). Read its current `README.md`, CLI docs, and composition rules so your HTML contract and commands match the exact version on GitHub.
> - `example_project/render_pipeline.mjs` automatically resolves and runs the HyperFrames CLI from the GitHub repository.

> **CRITICAL HARDWARE — YOU HAVE 10 CPU CORES IN GOOGLE AI STUDIO:**
> - Google AI Studio provides **10 CPU cores (`os.cpus().length === 10`)** running headless WebGL via SwiftShader.
> - **NEVER use `--workers 1`!** Always render with **`--workers 6` to `--workers 8`** (auto-scaled in `render_pipeline.mjs`).

> **VISUAL DNA OF `references/` (`ref_01.png`–`ref_07.png`):**
> 1. **Characters:** Large cream-white round head (`#FFFDF9`) seated directly on a pill/capsule torso, thick `#181412` ink outlines, 2.5D shading, expressive faces, detailed outfits, and articulated 2-bone stick arms/legs.
> 2. **3D Worlds:** Tactile storybook 3D environments with procedural PBR textures (`makePBRMaterial`) and dark ink edge accents (`addInkEdges`) on architecture, props, and terrain — avoid untextured flat boxes, `MeshToonMaterial`, and single-sphere lollipop trees.

## 1. BOOTSTRAP

1. Read the connected **HyperFrames GitHub repository** (`heygen-com/hyperframes`) to confirm the current CLI commands (`check`, `render`, flags) and composition attributes.
2. Inspect `references/ref_01.png`–`ref_07.png` for tone, lighting, and character styling.
3. Copy `why-story-shorts-hyperframes/templates/src/` into the new project's `src/` folder (`projeto_<nome>/src/`) and extend them instead of rewriting from scratch.
4. Copy `example_project/render_pipeline.mjs` and `example_project/package.json` into `projeto_<nome>/`.
5. Locate the narration audio in `audio_narracao/` (at repository root) and copy it into `projeto_<nome>/assets/voiceover.<ext>`.

## 2. CLEAN MODULAR STRUCTURE

- Create a dedicated folder per video (`projeto_<nome>/`) without modifying `example_project/`.
- Create **as many 3D sets as the story/script requires** (`src/sets/set_01_*.js`, etc.), reusing sets with varied camera angles whenever a location repeats. Rely on cached textures in `materials.js` and Active-Set Culling (`group.visible`) so extra sets never slow down per-frame rendering.
- **Three.js Import (Zero 404 Errors):** Use a valid ESM importmap (`https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js` or a verified installed module) and always `import * as THREE from 'three';`.
- Keep `index.html` slim (`<script type="module" src="src/main.js"></script>`) and deterministic (HyperFrames seek hook, seeded PRNG from `prng.js`, no `Math.random`, no `requestAnimationFrame`, no `Date.now`).

## 3. PACING, GROUNDING & ANTI-MOONWALK

1. **Dynamic Cuts:** Target cuts around **1.5–3.0 seconds** synced to narration beats (wide establishing → medium tracking → close-up/reaction).
2. **Metric Scale & Grounding (`1 unit = 1.0 m`):** Adult `1.70 m`, child `1.20 m`, door `2.10 m`, table `0.75 m`. Keep `placeCharacter()` rotating around Y only (`NEVER mesh.lookAt(camera.position)`), feet on `getGroundY(x, z)`, contact shadow at `groundY + 0.015`.
3. **Anti-Moonwalk (Direction + Stride Phase Sign Law):**
   - For every moving beat (`walk` / `run`), use `computeWalkDir(vx, vz, camera)` (`camRight = normalize(cross(camForward, worldUp))`, `state.dir = dot((vx, vz), camRight) >= 0 ? 1 : -1`; invert ONLY if explicitly walking backward).
   - **Stride Phase Sign Law (NEVER invert):** The lifted foot (`cos(phase) > 0`, off the ground) MUST swing **forward** in `+moveDir` (`footX = centerX + moveDir * sin(phase) * stride`), while the planted foot (`cos(phase) <= 0`, on the floor) MUST push **backward** in `-moveDir` relative to the body. Flipping `-sin(phase)` against `cos(phase)` causes literal moonwalking.
   - Arms MUST swing contra-laterally to legs (left arm swings back when left leg steps forward) and multiply swing by `moveDir`.
   - When horizontal speed `< 0.05` (or when a clamped walk reaches its target), switch `action` immediately to `'idle'`.
4. **Head-Safe 9:16 Framing:** Keep hero characters comfortably inside the 9:16 frame with breathing room at top and sides.

## 4. PERFORMANCE (10-CORE CPU / SWIFTSHADER)

- **Parallel Workers:** Use **`--workers 6` to `--workers 8`** (never `--workers 1`).
- **Active-Set Culling:** Only 1 `THREE.Group` visible per frame.
- **Single-Pass Rendering:** Direct `renderer.render(scene, camera)` (`ACESFilmicToneMapping`, `SRGBColorSpace`, `FogExp2`). No `EffectComposer`.
- **Lean Shadows & Textures:** `THREE.PCFShadowMap` (`512×512` or `1024×1024`), cached PBR textures (`256×256` / `512×512`), `THREE.InstancedMesh` for grass/foliage, `512×640` character canvases.

## 5. QA, RESUMABLE RENDERING & GITHUB DELIVERY (NEVER ABORT)

1. Run HyperFrames `check` from the GitHub CLI and fix syntax/contract errors.
2. **NEVER abort rendering due to a 2-second speed probe.**
3. Render the full video in resumable **10–15 second chunks** (`out/chunks/chunk_000.mp4`, ...) via `render_pipeline.mjs` using `--workers 6` to `--workers 8`. Never delete valid chunks.
4. Concatenate losslessly (`-c copy`) and mix narration (`-16 LUFS`) + `music/music_SaveInta.mp4` (`-25 LUFS` with fades) + `sfx/` into `out/final_why_story_short.mp4`.
5. Commit and push the project folder and final `.mp4` to the user's GitHub repository and report the exact file path.
