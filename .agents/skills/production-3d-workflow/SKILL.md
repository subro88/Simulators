---
name: production-3d-workflow
description: Unified production 3D pipeline for NHIT VisualLab V2 and Simulators combining offline InkworksV2 CAD cutaways with Moh4696/open-3d-skills geometry, exploded views, WebGL verification, and 60 fps recording. Use whenever creating, upgrading, or auditing any 3D simulator view, interactive teardown, or web 3D asset.
---

# Production 3D Workflow (`InkworksV2` + `open-3d-skills`)

Combines NHIT VisualLab's offline CAD hardware engine ([`inkworks-v2.js`](../../nhitvisuallab/shared/three3d/inkworks-v2.js)) with the nine `open-3d-skills` capabilities installed globally (`threejs-scene`, `exploded-view`, `render-reel`, `scroll-film`, `alpha-cutout`, `cursor-rig`, `motion-assets`, `site-check`, `frame-capture`).

## 1. Choose the Right 3D Stack

1. **NHIT VisualLab V2 Simulators (`nhitvisuallab/tools/<slug>/index.html`):**
   - Use **`inkworks-v2`** (`../../shared/three3d/three.min.js` + `../../shared/three3d/inkworks-v2.js`).
   - Adhere strictly to `#00212b` CAD blueprint dark theme + 1-click `Print Sheet` (`#f8f9fb`) light theme, closed-form `pose(theta, dTheta, ctx)` kinematics, projected drafting balloons, and zero external `.glb` or CDN runtime dependencies.
   - Use the ported `open-3d-skills` primitives built directly into `kit.*`:
     - **Geometry precision:** `kit.lathe([[r, y], ...])`, `kit.sweep(profile, path, { closed })`, `kit.arc(...)`, `kit.canvasTex(...)` with `kit.rng(seed)`, and `new kit.InstancedKit()` for bolts, fins, teeth, or windings.
     - **Staged disassembly & cutaway:** Tag casings with `part(geo, mat, { shell: true, stage: 0, explode: [0, 1.4, 0] })` (or set `.userData.shell`, `.userData.stage`, `.userData.explode`) so `InkworksV2` automatically mounts an **Explode (0–100%)** slider, **X-Ray** shell button, and **Section Cut** clipping plane button cleanly without leaking shared materials.
     - **Hover picking:** Optionally return `picker: new kit.Picker(parts, { onPick, onHover })` from `spec.build(kit, api)` to enable cursor hover glow + click focus alongside `clickables`.
2. **Standalone 3D Hero Sites, Reels & Marketing Experiences (Three.js r169 ESM):**
   - Follow **`threejs-scene`** (sky/sun/PMREM lighting, GTAO + UnrealBloom post-processing, camera flights, quality tiers).
   - Follow **`exploded-view`** for standalone interactive explainers, **`render-reel`** for time-exact showcase cuts, and **`scroll-film`** / **`alpha-cutout`** / **`cursor-rig`** / **`motion-assets`** for AI-assisted media motion.

## 2. Production Quality Gates (Mandatory)

1. **Multi-Viewport Visual & Performance Audit (`site-check`):**
   Serve over HTTP (`serve.py` for Range support if video/media exists) and verify desktop, tablet, and phone widths + `window.__app` WebGL draw-call/triangle telemetry:
   ```powershell
   python "$env:USERPROFILE\.gemini\config\skills\site-check\scripts\check.py" `
     "http://127.0.0.1:8127/nhitvisuallab/tools/<slug>/index.html" `
     --out "shots" --widths 1440,768,390 --browser chromium --wait 1.5
   ```
   Confirm `0` console/page/HTTP errors, `0` blank canvases, `0` horizontal overflow, and inspect `shots/sheet.jpg`.
2. **Interactive Manipulation Check (InkworksV2 Tabs):**
   Verify clicking into the `3D Model` tab renders non-blank WebGL, orbit drag, middle/right/Shift pan, scroll zoom, callout selection, `Print Sheet` toggle, and any active `Explode` / `X-Ray` / `Section Cut` / `Ghost` toggles.
3. **Frame-Exact Showcase Video (`frame-capture`, optional):**
   Use virtual-clock capture for jitter-free 60 fps MP4 clips via `frame-capture/scripts/record.py`.
