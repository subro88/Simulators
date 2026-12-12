/* =========================================================================
 * InkworksV2 — Shared Technical-Drawing 3D CAD & Kinematics Engine
 * Adapted from Moh4696/inkworks-skill for NHIT VisualLab V2 (#00212b)
 * Offline-safe UMD runtime built for Three.js r149 (shared/three3d/three.min.js)
 * Features:
 *   - 3-step MeshToonMaterial + EdgesGeometry + constant-pixel silhouette shader
 *   - Dashed hidden-line ghost() cutaways & ghostRings() manifolds
 *   - Closed-form angle-driven pose(theta, dTheta, ctx) kinematics
 *   - Flow particle streams (stream()) & normal-blended flash() sprites
 *   - 3D-to-2D projected drafting balloon callouts + Inspector panel
 *   - Play / Pause / Prev & Next Phase / Slow-Mo / Drag Cycle Scrubber
 *   - Live Dual Theme toggle: Dark CAD (#00212b) <-> Light Print Sheet (#f8f9fb)
 * ========================================================================= */
(function (global) {
  'use strict';

  var D2R = Math.PI / 180;
  function mod(a, n) { return ((a % n) + n) % n; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function clamp01(x) { return Math.min(1, Math.max(0, x)); }
  function smooth(a, b, x) { var t = clamp01((x - a) / (b - a || 1e-6)); return t * t * (3 - 2 * t); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var THEMES = {
    dark: {
      name: 'dark',
      bgHex: 0x001820,
      inkHex: '#38bdf8',
      edgeColor: 0x7dd3fc,
      outlineColor: 0x04141c,
      outlinePx: 0.0022,
      ghostEdge: 0x38bdf8,
      ghostFill: 0x22d3ee,
      hues: { blue: '#38bdf8', ochre: '#fbbf24', red: '#f43f5e', grey: '#94a3b8', green: '#10b981' },
      materials: {
        steel: 0x64748b,
        alloy: 0x94a3b8,
        dark: 0x334155,
        valve: 0xcbd5e1,
        ceramic: 0xe2e8f0,
        rubber: 0x1e293b,
        copper: 0xd97706,
        brass: 0xeab308,
        glass: 0x38bdf8,
        accent: 0xf43f5e
      }
    },
    paper: {
      name: 'paper',
      bgHex: 0xf8f9fb,
      inkHex: '#161b26',
      edgeColor: 0x161b26,
      outlineColor: 0x161b26,
      outlinePx: 0.0022,
      ghostEdge: 0x161b26,
      ghostFill: 0x6b8ab0,
      hues: { blue: '#2f7de1', ochre: '#d98e04', red: '#e5482f', grey: '#7b8494', green: '#0d9488' },
      materials: {
        steel: 0xc3ccd8,
        alloy: 0xeef1f5,
        dark: 0xa4afbe,
        valve: 0xdde3ec,
        ceramic: 0xffffff,
        rubber: 0x8f98a7,
        copper: 0xd39a63,
        brass: 0xd9a441,
        glass: 0x8dbcf2,
        accent: 0xe5482f
      }
    }
  };

  function injectStylesOnce() {
    if (document.getElementById('inkworks-v2-css')) return;
    var st = document.createElement('style');
    st.id = 'inkworks-v2-css';
    st.textContent = [
      '.iv2-root{--iv2-paper:#001820;--iv2-surface:#002633;--iv2-surface2:#003040;--iv2-border:#0e4a5e;--iv2-ink:#e6f4f8;--iv2-muted:#8eb6c4;--iv2-accent:#38bdf8;--iv2-hot:#f43f5e;--iv2-grid1:rgba(56,189,248,.075);--iv2-grid2:rgba(56,189,248,.18);--iv2-mono:"JetBrains Mono",ui-monospace,monospace;position:relative;border:1px solid var(--iv2-border);border-radius:12px;background:var(--iv2-surface);color:var(--iv2-ink);overflow:hidden;font-family:Inter,system-ui,sans-serif}',
      '.iv2-root[data-theme="paper"]{--iv2-paper:#f8f9fb;--iv2-surface:#f2f5f9;--iv2-surface2:#ffffff;--iv2-border:#cfd6e0;--iv2-ink:#161b26;--iv2-muted:#4a5263;--iv2-accent:#2f7de1;--iv2-hot:#e5482f;--iv2-grid1:rgba(70,110,160,.07);--iv2-grid2:rgba(70,110,160,.15)}',
      '.iv2-root.iv2-fs{position:fixed!important;inset:0!important;z-index:9999!important;border-radius:0!important;display:flex;flex-direction:column;height:100vh!important;width:100vw!important}',
      '.iv2-topbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;border-bottom:1.5px solid var(--iv2-border);background:var(--iv2-surface)}',
      '.iv2-title-wrap{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0}',
      '.iv2-fig{font:700 .7rem var(--iv2-mono);padding:3px 8px;border:1.5px solid var(--iv2-ink);background:var(--iv2-ink);color:var(--iv2-surface2);letter-spacing:.06em;text-transform:uppercase;border-radius:4px}',
      '.iv2-title{font-size:1rem;font-weight:700;color:var(--iv2-ink);margin:0}',
      '.iv2-cap{font:.73rem var(--iv2-mono);color:var(--iv2-muted)}',
      '.iv2-tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
      '.iv2-range-wrap{display:inline-flex;align-items:center;gap:5px;padding:3px 7px;border-radius:6px;border:1px solid var(--iv2-border);background:var(--iv2-surface2);font:600 .68rem var(--iv2-mono);color:var(--iv2-ink)}',
      '.iv2-range{width:64px;accent-color:var(--iv2-accent);cursor:pointer;margin:0}',
      '.iv2-btn{font:600 .72rem var(--iv2-mono);padding:5px 9px;border-radius:6px;border:1px solid var(--iv2-border);background:var(--iv2-surface2);color:var(--iv2-ink);cursor:pointer;display:inline-flex;align-items:center;gap:5px;transition:all .15s}',
      '.iv2-btn:hover{border-color:var(--iv2-accent)}',
      '.iv2-btn.on{background:var(--iv2-accent);color:#001c24;border-color:var(--iv2-accent);font-weight:700}',
      '.iv2-root[data-theme="paper"] .iv2-btn.on{background:#161b26;color:#f8f9fb;border-color:#161b26}',
      '.iv2-main{display:grid;grid-template-columns:1fr 270px;gap:0;min-height:0;flex:1}',
      '.iv2-stage-wrap{position:relative;min-width:0;height:440px;background-color:var(--iv2-paper);background-image:linear-gradient(to right,var(--iv2-grid1) 1px,transparent 1px),linear-gradient(to bottom,var(--iv2-grid1) 1px,transparent 1px),linear-gradient(to right,var(--iv2-grid2) 1px,transparent 1px),linear-gradient(to bottom,var(--iv2-grid2) 1px,transparent 1px);background-size:20px 20px,20px 20px,100px 100px,100px 100px;overflow:hidden}',
      '.iv2-root.iv2-fs .iv2-stage-wrap{height:100%!important;min-height:0}',
      '.iv2-canvas{width:100%!important;height:100%!important;display:block;touch-action:none;cursor:grab}',
      '.iv2-canvas:active{cursor:grabbing}',
      '.iv2-zones{position:absolute;inset:6px;pointer-events:none;border:1px solid var(--iv2-border);opacity:.55}',
      '.iv2-zones-top,.iv2-zones-bot{position:absolute;left:18px;right:18px;display:flex;justify-content:space-around;font:600 9px var(--iv2-mono);color:var(--iv2-muted)}',
      '.iv2-zones-top{top:2px}.iv2-zones-bot{bottom:2px}',
      '.iv2-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}',
      '.iv2-balloons{position:absolute;inset:0;pointer-events:none;overflow:hidden}',
      '.iv2-bal{position:absolute;transform:translate(-50%,-50%);pointer-events:auto;display:inline-flex;align-items:center;gap:5px;padding:2px 7px 2px 3px;border-radius:999px;border:1.5px solid var(--iv2-ink);background:var(--iv2-surface2);color:var(--iv2-ink);font:600 10.5px var(--iv2-mono);cursor:pointer;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.28);transition:transform .12s,border-color .12s}',
      '.iv2-bal:hover,.iv2-bal.on{border-color:var(--iv2-accent);background:var(--iv2-accent);color:#001820;z-index:8}',
      '.iv2-root[data-theme="paper"] .iv2-bal:hover,.iv2-root[data-theme="paper"] .iv2-bal.on{background:#161b26;color:#f8f9fb;border-color:#161b26}',
      '.iv2-bal-n{width:17px;height:17px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:var(--iv2-ink);color:var(--iv2-surface2);font-weight:700;font-size:10px}',
      '.iv2-bal.on .iv2-bal-n{background:#001820;color:#fff}',
      '.iv2-root[data-theme="paper"] .iv2-bal.on .iv2-bal-n{background:#f8f9fb;color:#161b26}',
      '.iv2-hud-tl{position:absolute;left:16px;top:24px;pointer-events:none;display:flex;flex-direction:column;gap:5px;max-width:250px}',
      '.iv2-phase-badge{display:inline-flex;align-items:center;gap:7px;padding:4px 10px;border-radius:6px;background:rgba(0,24,32,.86);border:1px solid var(--iv2-border);font:700 .72rem var(--iv2-mono);backdrop-filter:blur(4px);width:fit-content}',
      '.iv2-root[data-theme="paper"] .iv2-phase-badge{background:rgba(248,249,251,.92)}',
      '.iv2-phase-dot{width:8px;height:8px;border-radius:50%;flex:none}',
      '.iv2-hint{position:absolute;right:14px;bottom:14px;font:600 10px var(--iv2-mono);color:var(--iv2-muted);background:rgba(0,24,32,.72);padding:3px 8px;border-radius:5px;border:1px solid var(--iv2-border);pointer-events:none}',
      '.iv2-root[data-theme="paper"] .iv2-hint{background:rgba(248,249,251,.88)}',
      '.iv2-side{border-left:1.5px solid var(--iv2-border);background:var(--iv2-surface);display:flex;flex-direction:column;overflow:auto;height:440px;max-height:440px}',
      '.iv2-root.iv2-fs .iv2-side{max-height:none}',
      '.iv2-sec{padding:10px 12px;border-bottom:1px solid var(--iv2-border)}',
      '.iv2-sec-h{font:700 .66rem var(--iv2-mono);letter-spacing:.08em;text-transform:uppercase;color:var(--iv2-muted);margin-bottom:7px;display:flex;justify-content:space-between;align-items:center;gap:10px}',
      '.iv2-ph-desc{font-size:.76rem;line-height:1.45;color:var(--iv2-ink)}',
      '.iv2-ro-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}',
      '.iv2-ro{padding:5px 7px;border-radius:6px;background:var(--iv2-surface2);border:1px solid var(--iv2-border)}',
      '.iv2-ro span{display:block;font:.63rem var(--iv2-mono);color:var(--iv2-muted)}',
      '.iv2-ro b{font:700 .78rem var(--iv2-mono);color:var(--iv2-ink)}',
      '.iv2-ro b.on{color:var(--iv2-accent)}.iv2-ro b.hot{color:var(--iv2-hot)}',
      '.iv2-comp-list{display:flex;flex-direction:column;gap:5px}',
      '.iv2-comp{display:flex;align-items:center;gap:7px;padding:6px 8px;border-radius:6px;border:1px solid var(--iv2-border);background:var(--iv2-surface2);color:var(--iv2-ink);cursor:pointer;font-size:.75rem;text-align:left}',
      '.iv2-comp:hover,.iv2-comp.on{border-color:var(--iv2-accent);background:var(--iv2-accent);color:#001820;font-weight:700}',
      '.iv2-root[data-theme="paper"] .iv2-comp:hover,.iv2-root[data-theme="paper"] .iv2-comp.on{background:#161b26;color:#f8f9fb;border-color:#161b26}',
      '.iv2-comp-desc{margin-top:7px;padding:7px 9px;border-radius:6px;background:var(--iv2-paper);border:1px solid var(--iv2-border);font-size:.73rem;line-height:1.45;color:var(--iv2-muted)}',
      '.iv2-foot{border-top:1.5px solid var(--iv2-border);background:var(--iv2-surface);padding:9px 14px;display:flex;flex-direction:column;gap:8px}',
      '.iv2-ctrl-row{display:flex;flex-wrap:wrap;align-items:center;gap:7px}',
      '.iv2-seg{display:inline-flex;border:1px solid var(--iv2-border);border-radius:6px;overflow:hidden}',
      '.iv2-seg button{border:0;border-right:1px solid var(--iv2-border);background:var(--iv2-surface2);color:var(--iv2-muted);font:600 .7rem var(--iv2-mono);padding:4px 8px;cursor:pointer}',
      '.iv2-seg button:last-child{border-right:0}',
      '.iv2-seg button.on{background:var(--iv2-accent);color:#001820;font-weight:700}',
      '.iv2-root[data-theme="paper"] .iv2-seg button.on{background:#161b26;color:#f8f9fb}',
      '.iv2-chart-wrap{position:relative;width:100%;height:74px;background:var(--iv2-paper);border:1px solid var(--iv2-border);border-radius:6px;overflow:hidden;cursor:ew-resize}',
      '.iv2-chart{width:100%;height:100%;display:block}',
      '@media(max-width:980px){.iv2-main{grid-template-columns:1fr}.iv2-side{border-left:0;border-top:1.5px solid var(--iv2-border);height:auto;max-height:280px}.iv2-stage-wrap{height:360px}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function makeRampTexture() {
    var data = new Uint8Array([
      150, 150, 150, 255,
      205, 205, 205, 255,
      255, 255, 255, 255
    ]);
    var tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  function makeFlashTexture() {
    var cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    var c = cv.getContext('2d');
    var g = c.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, 'rgba(255, 245, 200, 1)');
    g.addColorStop(0.35, 'rgba(255, 160, 40, 0.85)');
    g.addColorStop(0.7, 'rgba(244, 63, 94, 0.35)');
    g.addColorStop(1, 'rgba(244, 63, 94, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    var tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function makeDotTexture() {
    var cv = document.createElement('canvas');
    cv.width = 32; cv.height = 32;
    var c = cv.getContext('2d');
    var g = c.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 32, 32);
    var tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function createViewer(containerEl, opts) {
    if (!global.THREE) {
      console.warn('InkworksV2: global THREE missing. Load three.min.js before inkworks-v2.js.');
      return null;
    }
    opts = opts || {};
    injectStylesOnce();

    var T = global.THREE;
    var themeName = opts.defaultTheme === 'paper' ? 'paper' : 'dark';
    var theme = THEMES[themeName];

    containerEl.innerHTML = '';
    var root = document.createElement('div');
    root.className = 'iv2-root';
    root.setAttribute('data-theme', themeName);
    root.innerHTML =
      '<div class="iv2-topbar">' +
        '<div class="iv2-title-wrap">' +
          '<span class="iv2-fig" id="iv2-fig">Fig. 01</span>' +
          '<h3 class="iv2-title" id="iv2-title">Technical CAD Cutaway</h3>' +
          '<span class="iv2-cap" id="iv2-cap"></span>' +
        '</div>' +
        '<div class="iv2-tools">' +
          '<span class="iv2-tools" id="iv2-custom-tools"></span>' +
          '<button type="button" class="iv2-btn on" data-act="ghost" title="Toggle dashed housing cutaway">Ghost</button>' +
          '<button type="button" class="iv2-btn on" data-act="streams" title="Toggle flow streams">Streams</button>' +
          '<button type="button" class="iv2-btn on" data-act="labels" title="Toggle drafting balloons">Balloons</button>' +
          '<button type="button" class="iv2-btn" data-act="orbit" title="Auto-orbit camera">Orbit</button>' +
          '<button type="button" class="iv2-btn" data-act="theme" title="Switch Dark CAD / Light Print Sheet">Print Sheet</button>' +
          '<button type="button" class="iv2-btn" data-act="fit" title="Reset camera">Fit</button>' +
          '<button type="button" class="iv2-btn" data-act="fs" title="Fullscreen CAD Workbench">&#x26F6;</button>' +
        '</div>' +
      '</div>' +
      '<div class="iv2-main">' +
        '<div class="iv2-stage-wrap" id="iv2-stage-wrap">' +
          '<canvas class="iv2-canvas" id="iv2-canvas"></canvas>' +
          '<div class="iv2-zones" aria-hidden="true">' +
            '<div class="iv2-zones-top"><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span></div>' +
            '<div class="iv2-zones-bot"><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span></div>' +
          '</div>' +
          '<svg class="iv2-svg" id="iv2-svg"></svg>' +
          '<div class="iv2-balloons" id="iv2-balloons"></div>' +
          '<div class="iv2-hud-tl">' +
            '<div class="iv2-phase-badge"><span class="iv2-phase-dot" id="iv2-ph-dot"></span><span id="iv2-ph-name">PHASE 01</span></div>' +
          '</div>' +
          '<div class="iv2-hint">Left-drag orbit · Middle/Right/Shift pan · Scroll/Pinch zoom</div>' +
        '</div>' +
        '<aside class="iv2-side">' +
          '<div class="iv2-sec">' +
            '<div class="iv2-sec-h"><span>Active Phase</span><span id="iv2-angle-readout">0&deg;</span></div>' +
            '<div class="iv2-ph-desc" id="iv2-ph-desc"></div>' +
          '</div>' +
          '<div class="iv2-sec">' +
            '<div class="iv2-sec-h"><span>Live Readouts</span><span id="iv2-unit-label"></span></div>' +
            '<div class="iv2-ro-grid" id="iv2-ro-grid"></div>' +
          '</div>' +
          '<div class="iv2-sec" style="flex:1">' +
            '<div class="iv2-sec-h"><span>Component Callouts</span><span>Inspect</span></div>' +
            '<div class="iv2-comp-list" id="iv2-comp-list"></div>' +
            '<div class="iv2-comp-desc" id="iv2-comp-desc">Select any drafting balloon or component to inspect its mechanical role.</div>' +
          '</div>' +
        '</aside>' +
      '</div>' +
      '<div class="iv2-foot">' +
        '<div class="iv2-ctrl-row">' +
          '<button type="button" class="iv2-btn" data-act="prev">&#9664; Prev Phase</button>' +
          '<button type="button" class="iv2-btn on" data-act="play">&#9208; Pause</button>' +
          '<button type="button" class="iv2-btn" data-act="next">Next Phase &#9654;</button>' +
          '<div class="iv2-seg" id="iv2-speed-seg"></div>' +
          '<div class="iv2-seg" id="iv2-inst-seg"></div>' +
        '</div>' +
        '<div class="iv2-chart-wrap" id="iv2-chart-wrap" title="Drag across cycle chart to scrub driver angle">' +
          '<canvas class="iv2-chart" id="iv2-chart"></canvas>' +
        '</div>' +
      '</div>';

    containerEl.appendChild(root);

    var el = {
      customTools: root.querySelector('#iv2-custom-tools'),
      fig: root.querySelector('#iv2-fig'),
      title: root.querySelector('#iv2-title'),
      cap: root.querySelector('#iv2-cap'),
      stageWrap: root.querySelector('#iv2-stage-wrap'),
      canvas: root.querySelector('#iv2-canvas'),
      svg: root.querySelector('#iv2-svg'),
      balloons: root.querySelector('#iv2-balloons'),
      phDot: root.querySelector('#iv2-ph-dot'),
      phName: root.querySelector('#iv2-ph-name'),
      angleOut: root.querySelector('#iv2-angle-readout'),
      phDesc: root.querySelector('#iv2-ph-desc'),
      unitLabel: root.querySelector('#iv2-unit-label'),
      roGrid: root.querySelector('#iv2-ro-grid'),
      compList: root.querySelector('#iv2-comp-list'),
      compDesc: root.querySelector('#iv2-comp-desc'),
      speedSeg: root.querySelector('#iv2-speed-seg'),
      instSeg: root.querySelector('#iv2-inst-seg'),
      chartWrap: root.querySelector('#iv2-chart-wrap'),
      chart: root.querySelector('#iv2-chart')
    };

    var renderer = new T.WebGLRenderer({ canvas: el.canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.localClippingEnabled = true;
    if ('outputColorSpace' in renderer && T.SRGBColorSpace) {
      renderer.outputColorSpace = T.SRGBColorSpace;
    } else if ('outputEncoding' in renderer && T.sRGBEncoding) {
      renderer.outputEncoding = T.sRGBEncoding;
    }

    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(32, 1.6, 0.1, 200);
    // Calibrated for Three.js r149 legacy lighting so 3-step toon ramp [150,205,255] never blows out to pure white
    var hemi = new T.HemisphereLight(0xffffff, 0x64748b, 0.62);
    var sun = new T.DirectionalLight(0xffffff, 0.74);
    sun.position.set(5, 8, 6);
    scene.add(hemi);
    scene.add(sun);

    var rampTex = makeRampTexture();
    var flashTex = makeFlashTexture();
    var dotTex = makeDotTexture();

    var registeredToons = [];
    var lineMat = new T.LineBasicMaterial({ color: theme.edgeColor, transparent: true, opacity: 0.88 });
    var ghostLine = new T.LineDashedMaterial({ color: theme.ghostEdge, transparent: true, opacity: 0.5, dashSize: 0.12, gapSize: 0.08 });
    var ghostFill = new T.MeshBasicMaterial({ color: theme.ghostFill, transparent: true, opacity: 0.045, depthWrite: false, side: T.DoubleSide });
    var markMat = new T.MeshBasicMaterial({ color: theme.hues.red, side: T.DoubleSide });
    var outlineMat = new T.ShaderMaterial({
      uniforms: { uColor: { value: new T.Color(theme.outlineColor) }, uPx: { value: theme.outlinePx } },
      vertexShader: 'uniform float uPx; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); mv.xyz += n * uPx * max(-mv.z, 0.1); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); }',
      side: T.BackSide
    });

    function toon(keyOrHex, extra) {
      extra = extra || {};
      var hexVal = typeof keyOrHex === 'string' && theme.materials[keyOrHex] != null
        ? theme.materials[keyOrHex]
        : keyOrHex;
      var mat = new T.MeshToonMaterial(Object.assign({
        color: hexVal,
        gradientMap: rampTex,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1
      }, extra));
      if (typeof keyOrHex === 'string' && theme.materials[keyOrHex] != null) {
        mat._iv2Token = keyOrHex;
        registeredToons.push({ mat: mat, token: keyOrHex, ephemeral: !!extra._ephemeral });
      }
      return mat;
    }

    function ensureUniqueMat(mesh) {
      if (!mesh || !mesh.isMesh || !mesh.material) return;
      var ms = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      var next = ms.map(function (m) {
        if (!m || m._iv2Owned) return m;
        var c = m.clone();
        c._iv2Owned = true;
        if (m._iv2Token && theme.materials[m._iv2Token] != null) {
          c._iv2Token = m._iv2Token;
          registeredToons.push({ mat: c, token: m._iv2Token, ephemeral: true });
        }
        return c;
      });
      mesh.material = Array.isArray(mesh.material) ? next : next[0];
    }

    var M = {
      steel: toon('steel'),
      alloy: toon('alloy'),
      dark: toon('dark'),
      valve: toon('valve'),
      ceramic: toon('ceramic'),
      rubber: toon('rubber'),
      copper: toon('copper'),
      brass: toon('brass'),
      accent: toon('accent'),
      glass: toon('glass', { transparent: true, opacity: 0.25, depthWrite: false, polygonOffset: false })
    };

    function part(geo, mat, partOpts) {
      partOpts = partOpts || {};
      var edges = partOpts.edges === undefined ? 30 : partOpts.edges;
      var outline = partOpts.outline === undefined ? true : partOpts.outline;
      var g = new T.Group();
      if (partOpts.shell) g.userData.shell = true;
      if (partOpts.stage != null) g.userData.stage = partOpts.stage;
      if (partOpts.explode) g.userData.explode = partOpts.explode;
      var solidMat = mat;
      if ((partOpts.ownMat || partOpts.shell) && mat && typeof mat.clone === 'function' && !mat._iv2Owned) {
        solidMat = mat.clone();
        solidMat._iv2Owned = true;
        if (mat._iv2Token && theme.materials[mat._iv2Token] != null) {
          solidMat._iv2Token = mat._iv2Token;
          registeredToons.push({ mat: solidMat, token: mat._iv2Token, ephemeral: true });
        }
      }
      var mesh = new T.Mesh(geo, solidMat);
      g.add(mesh);
      var edgeSeg = null, outMesh = null;
      if (edges) {
        edgeSeg = new T.LineSegments(new T.EdgesGeometry(geo, edges), lineMat);
        g.add(edgeSeg);
      }
      if (outline) {
        outMesh = new T.Mesh(geo, outlineMat);
        outMesh._iv2Outline = true;
        g.add(outMesh);
      }
      g.userData._iv2Refs = { mesh: mesh, edges: edgeSeg, outline: outMesh };
      return g;
    }

    function ghost(geo, threshold) {
      var g = new T.Group();
      g.add(new T.Mesh(geo, ghostFill));
      var l = new T.LineSegments(new T.EdgesGeometry(geo, threshold || 30), ghostLine);
      l.computeLineDistances();
      g.add(l);
      return g;
    }

    function ghostRings(curve, r, count) {
      count = count || 5;
      var g = new T.Group();
      var segs = 24;
      var frames = curve.computeFrenetFrames(segs, false);
      for (var i = 0; i < count; i++) {
        var u = count === 1 ? 0.5 : i / (count - 1);
        var k = Math.round(u * segs);
        var c = curve.getPointAt(k / segs);
        var n = frames.normals[k];
        var b = frames.binormals[k];
        var pts = [];
        for (var j = 0; j <= 24; j++) {
          var a = (j / 24) * Math.PI * 2;
          var ca = Math.cos(a) * r, sa = Math.sin(a) * r;
          pts.push(new T.Vector3(
            c.x + n.x * ca + b.x * sa,
            c.y + n.y * ca + b.y * sa,
            c.z + n.z * ca + b.z * sa
          ));
        }
        var lg = new T.BufferGeometry().setFromPoints(pts);
        var line = new T.Line(lg, ghostLine);
        line.computeLineDistances();
        g.add(line);
      }
      return g;
    }

    function inkRing(r, y, seg) {
      seg = seg || 32;
      var pts = [];
      for (var i = 0; i <= seg; i++) {
        var a = (i / seg) * Math.PI * 2;
        pts.push(new T.Vector3(Math.cos(a) * r, y || 0, Math.sin(a) * r));
      }
      return new T.Line(new T.BufferGeometry().setFromPoints(pts), lineMat);
    }

    function markLine(len, r0) {
      r0 = r0 || 0;
      var geo = new T.BoxGeometry(Math.max(0.02, len - r0), 0.045, 0.045);
      var m = new T.Mesh(geo, markMat);
      m.position.x = r0 + (len - r0) * 0.5;
      return m;
    }

    function xCyl(r, len, seg) {
      var g = new T.CylinderGeometry(r, r, len, seg || 24);
      g.rotateZ(Math.PI / 2);
      return g;
    }

    function gearGeometry(r, teeth, depth, holeR) {
      teeth = teeth || 16;
      depth = depth || 0.22;
      var shape = new T.Shape();
      var rOut = r + r * 0.14;
      var rIn = r - r * 0.1;
      for (var i = 0; i < teeth; i++) {
        var a0 = (i / teeth) * Math.PI * 2;
        var a1 = ((i + 0.22) / teeth) * Math.PI * 2;
        var a2 = ((i + 0.45) / teeth) * Math.PI * 2;
        var a3 = ((i + 0.72) / teeth) * Math.PI * 2;
        var p0 = [Math.cos(a0) * rIn, Math.sin(a0) * rIn];
        var p1 = [Math.cos(a1) * rOut, Math.sin(a1) * rOut];
        var p2 = [Math.cos(a2) * rOut, Math.sin(a2) * rOut];
        var p3 = [Math.cos(a3) * rIn, Math.sin(a3) * rIn];
        if (i === 0) shape.moveTo(p0[0], p0[1]); else shape.lineTo(p0[0], p0[1]);
        shape.lineTo(p1[0], p1[1]); shape.lineTo(p2[0], p2[1]); shape.lineTo(p3[0], p3[1]);
      }
      shape.closePath();
      if (holeR && holeR > 0.01) {
        var hole = new T.Path();
        hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
        shape.holes.push(hole);
      }
      var geo = new T.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: false, curveSegments: 4 });
      geo.translate(0, 0, -depth / 2);
      return geo;
    }

    function springGeometry(r, turns, wireR, height) {
      turns = turns || 6; wireR = wireR || 0.028; height = height || 1.0;
      var pts = [];
      var steps = Math.max(24, Math.round(turns * 18));
      for (var i = 0; i <= steps; i++) {
        var u = i / steps;
        var a = u * turns * Math.PI * 2;
        pts.push(new T.Vector3(Math.cos(a) * r, u * height, Math.sin(a) * r));
      }
      return new T.TubeGeometry(new T.CatmullRomCurve3(pts), steps, wireR, 8, false);
    }

    function hull(pts, depth) {
      var shape = new T.Shape();
      pts.forEach(function (p, i) { if (i === 0) shape.moveTo(p[0], p[1]); else shape.lineTo(p[0], p[1]); });
      shape.closePath();
      var g = new T.ExtrudeGeometry(shape, { depth: depth || 0.2, bevelEnabled: false });
      g.translate(0, 0, -(depth || 0.2) / 2);
      return g;
    }

    function stream(points, colorHex, sOpts) {
      sOpts = sOpts || {};
      var count = sOpts.count || 20;
      var curve = new T.CatmullRomCurve3(points.map(function (p) { return p instanceof T.Vector3 ? p : new T.Vector3(p[0], p[1], p[2]); }));
      var geo = new T.BufferGeometry();
      var arr = new Float32Array(count * 3);
      geo.setAttribute('position', new T.BufferAttribute(arr, 3));
      var mat = new T.PointsMaterial({
        color: colorHex,
        size: sOpts.size || 0.2,
        sizeAttenuation: true,
        map: dotTex,
        alphaTest: 0.02,
        transparent: true,
        opacity: sOpts.opacity === undefined ? 0.92 : sOpts.opacity,
        depthWrite: false
      });
      var pts = new T.Points(geo, mat);
      pts.renderOrder = 3;
      if (sOpts.parent) sOpts.parent.add(pts);
      var tArr = [];
      for (var i = 0; i < count; i++) tArr.push((i + (i % 3) * 0.18) / count);
      var tmp = new T.Vector3();
      function advance(frac) {
        var pos = geo.attributes.position;
        for (var k = 0; k < count; k++) {
          tArr[k] = mod(tArr[k] + (frac || 0), 1);
          curve.getPointAt(tArr[k], tmp);
          pos.setXYZ(k, tmp.x, tmp.y, tmp.z);
        }
        pos.needsUpdate = true;
      }
      advance(0);
      return { points: pts, curve: curve, mat: mat, advance: advance };
    }

    function flash(size) {
      var mat = new T.SpriteMaterial({
        map: flashTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: T.NormalBlending
      });
      var sp = new T.Sprite(mat);
      sp.scale.set(size || 0.8, size || 0.8, 1);
      sp.renderOrder = 4;
      return sp;
    }

    function rng(seed) {
      var s = ((seed == null ? 1 : seed) >>> 0) || 1;
      return function () {
        s = (Math.imul ? Math.imul(s, 1664525) : (s * 1664525)) + 1013904223;
        s = s >>> 0;
        return s / 4294967296;
      };
    }

    function canvasTex(w, h, draw, texOpts) {
      texOpts = texOpts || {};
      var cv = document.createElement('canvas');
      cv.width = w || 256; cv.height = h || 256;
      if (typeof draw === 'function') draw(cv.getContext('2d'), cv.width, cv.height);
      var tex = new T.CanvasTexture(cv);
      if (texOpts.srgb !== false) {
        if ('colorSpace' in tex && T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
        else if ('encoding' in tex && T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
      }
      if (texOpts.repeat) {
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(texOpts.repeat[0], texOpts.repeat[1]);
      }
      tex.anisotropy = texOpts.aniso || 4;
      tex._iv2CanvasTex = true;
      tex.needsUpdate = true;
      return tex;
    }

    function place(x, y, z, angle, sx, sy, sz) {
      var q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), angle || 0);
      return new T.Matrix4().compose(
        new T.Vector3(x || 0, y || 0, z || 0),
        q,
        new T.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz)
      );
    }

    function InstancedKit() {
      if (!(this instanceof InstancedKit)) return new InstancedKit();
      this.defs = {};
      this.order = [];
    }
    InstancedKit.prototype.def = function (name, geo, mat, optsIK) {
      if (!this.defs[name]) {
        this.defs[name] = { geo: geo, mat: mat, mats: [], cols: [], opts: optsIK || {} };
        this.order.push(name);
      }
      return this;
    };
    InstancedKit.prototype.add = function (name, matrix, color) {
      var p = this.defs[name];
      if (!p) throw new Error('InkworksV2 InstancedKit: undefined part ' + name);
      p.mats.push(matrix);
      if (color) p.cols.push(color);
      return this;
    };
    InstancedKit.prototype.build = function (parent) {
      var out = {};
      for (var i = 0; i < this.order.length; i++) {
        var name = this.order[i], p = this.defs[name];
        if (!p.mats.length) continue;
        var m = new T.InstancedMesh(p.geo, p.mat, p.mats.length);
        for (var j = 0; j < p.mats.length; j++) m.setMatrixAt(j, p.mats[j]);
        if (p.cols.length === p.mats.length && m.setColorAt) {
          for (var c = 0; c < p.cols.length; c++) m.setColorAt(c, p.cols[c]);
        }
        m.name = name;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        if (typeof m.computeBoundingSphere === 'function') m.computeBoundingSphere();
        if (parent) parent.add(m);
        out[name] = m;
      }
      return out;
    };

    function lathe(points, segs) {
      return new T.LatheGeometry(points.map(function (p) { return new T.Vector2(p[0], p[1]); }), segs || 24);
    }

    function arc(cx, cz, r, a0, a1, n) {
      var pts = [], steps = n || 24;
      for (var i = 0; i <= steps; i++) {
        var a = a0 + (a1 - a0) * (i / steps);
        pts.push([cx + Math.sin(a) * r, cz + Math.cos(a) * r]);
      }
      return pts;
    }

    function sweep(profile, path, swOpts) {
      swOpts = swOpts || {};
      var closed = !!swOpts.closed, y = swOpts.y || 0, s = swOpts.side == null ? 1 : swOpts.side, uvScale = swOpts.uvScale || 4;
      var n = path.length;
      function norm2(x, z) { var l = Math.hypot(x, z) || 1; return [x / l, z / l]; }
      if (closed && n >= 3) {
        var area = 0;
        for (var aIdx = 0; aIdx < n; aIdx++) {
          var p0 = path[aIdx], p1 = path[(aIdx + 1) % n];
          area += p0[0] * p1[1] - p1[0] * p0[1];
        }
        s = area > 0 ? -1 : 1;
      }
      var dirs = [];
      for (var i = 0; i < n; i++) {
        var prev = closed ? path[(i - 1 + n) % n] : path[Math.max(i - 1, 0)];
        var next = closed ? path[(i + 1) % n] : path[Math.min(i + 1, n - 1)];
        var cur = path[i];
        var d0 = norm2(cur[0] - prev[0], cur[1] - prev[1]);
        var d1 = norm2(next[0] - cur[0], next[1] - cur[1]);
        var va = (i === 0 && !closed) ? d1 : d0;
        var vb = (i === n - 1 && !closed) ? d0 : d1;
        var n0 = [-va[1] * s, va[0] * s], n1 = [-vb[1] * s, vb[0] * s];
        var m = norm2(n0[0] + n1[0], n0[1] + n1[1]);
        var kMitre = 1 / Math.max(m[0] * n1[0] + m[1] * n1[1], 0.3);
        dirs.push([m[0] * kMitre, m[1] * kMitre]);
      }
      var pos = [], idx = [], rings = closed ? n + 1 : n;
      for (var k = 0; k < profile.length - 1; k++) {
        var base = pos.length / 3;
        for (var r = 0; r < rings; r++) {
          var pi = r % n, px = path[pi][0], pz = path[pi][1], dx = dirs[pi][0], dz = dirs[pi][1];
          var prA = profile[k], prB = profile[k + 1];
          pos.push(px + dx * prA[0], y + prA[1], pz + dz * prA[0]);
          pos.push(px + dx * prB[0], y + prB[1], pz + dz * prB[0]);
        }
        for (var rr = 0; rr < rings - 1; rr++) {
          var aa = base + rr * 2, bb = aa + 1, cc = aa + 2, dd = aa + 3;
          if (s > 0) idx.push(aa, cc, bb, bb, cc, dd); else idx.push(aa, bb, cc, bb, dd, cc);
        }
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      var uv = [];
      for (var u = 0; u < pos.length; u += 3) uv.push((pos[u] + pos[u + 2]) / uvScale, pos[u + 1] / uvScale);
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      return g;
    }

    function isShellNode(obj) {
      for (var p = obj; p; p = p.parent) {
        if (p.userData && p.userData.shell) return true;
      }
      return false;
    }

    function Exploder(rootObj, exOpts) {
      if (!(this instanceof Exploder)) return new Exploder(rootObj, exOpts);
      exOpts = exOpts || {};
      this.root = rootObj;
      this.parts = exOpts.parts || rootObj.children.slice();
      rootObj.updateMatrixWorld(true);
      var allBox = new T.Box3().setFromObject(rootObj);
      var ctr = exOpts.center ? new T.Vector3(exOpts.center[0], exOpts.center[1], exOpts.center[2]) : allBox.getCenter(new T.Vector3());
      var size = allBox.getSize(new T.Vector3()).length() || 2;
      var axis = exOpts.axis ? new T.Vector3(exOpts.axis[0], exOpts.axis[1], exOpts.axis[2]).normalize() : null;
      var spread = exOpts.spread == null ? 1 : exOpts.spread;
      var stageSet = {}, tmpBox = new T.Box3(), tmpVec = new T.Vector3();
      this.items = this.parts.map(function (p) {
        var home = p.position.clone();
        var off;
        if (p.userData && p.userData.explode) {
          off = new T.Vector3(p.userData.explode[0], p.userData.explode[1], p.userData.explode[2]);
        } else {
          var pc = tmpBox.setFromObject(p).getCenter(tmpVec).clone();
          var d = pc.sub(ctr);
          if (axis) d.copy(axis).multiplyScalar(d.dot(axis));
          off = d.lengthSq() < 1e-8 ? new T.Vector3(0, size * 0.22, 0) : d.multiplyScalar(spread * 1.15);
          if (p.parent) {
            var pq = p.parent.getWorldQuaternion(new T.Quaternion()).invert();
            off.applyQuaternion(pq);
          }
        }
        var st = (p.userData && p.userData.stage != null) ? p.userData.stage : 0;
        stageSet[st] = true;
        return { p: p, home: home, off: off, stage: st };
      });
      this.stages = Object.keys(stageSet).map(Number).sort(function (a, b) { return a - b; });
      this.t = 0;
    }
    Exploder.prototype.set = function (tVal) {
      this.t = clamp01(tVal);
      var n = this.stages.length, w = n > 1 ? 2 / (n + 1) : 1;
      for (var i = 0; i < this.items.length; i++) {
        var it = this.items[i];
        var stIdx = this.stages.indexOf(it.stage);
        var start = n > 1 ? (stIdx * w) * 0.5 : 0;
        var k = smooth(start, start + w, this.t);
        it.p.position.copy(it.home).addScaledVector(it.off, k);
      }
    };

    function Xray(rootObj) {
      if (!(this instanceof Xray)) return new Xray(rootObj);
      var entries = [], outMeshes = [];
      rootObj.traverse(function (o) {
        if (o._iv2Outline && isShellNode(o)) { outMeshes.push(o); return; }
        if (!o.isMesh || !isShellNode(o)) return;
        ensureUniqueMat(o);
        var ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach(function (m) {
          if (!entries.some(function (e) { return e.m === m; })) {
            entries.push({ m: m, opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite });
          }
        });
      });
      this.entries = entries;
      this.outMeshes = outMeshes;
      this.on = false;
    }
    Xray.prototype.set = function (on, opacity) {
      this.on = !!on;
      var op = opacity == null ? 0.16 : opacity;
      this.entries.forEach(function (e) {
        e.m.transparent = on || e.transparent;
        e.m.opacity = on ? op : e.opacity;
        e.m.depthWrite = on ? false : e.depthWrite;
        e.m.needsUpdate = true;
      });
      this.outMeshes.forEach(function (om) { om.visible = !on; });
    };

    function Section(rootObj, secOpts) {
      if (!(this instanceof Section)) return new Section(rootObj, secOpts);
      secOpts = secOpts || {};
      var norm = secOpts.normal || [0, 0, -1];
      this.plane = new T.Plane(new T.Vector3(norm[0], norm[1], norm[2]).normalize(), 1e6);
      this.mats = [];
      this.outMeshes = [];
      var self = this;
      rootObj.traverse(function (o) {
        if (!isShellNode(o)) return;
        if (o._iv2Outline) { self.outMeshes.push(o); return; }
        if (o.isMesh) {
          ensureUniqueMat(o);
          var ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(function (m) {
            m.clippingPlanes = [self.plane];
            m.clipShadows = true;
            m.side = T.DoubleSide;
            m.needsUpdate = true;
            if (self.mats.indexOf(m) === -1) self.mats.push(m);
          });
        } else if (o.isLineSegments && o.material) {
          var lm = o.material.clone();
          lm._iv2Owned = true;
          lm.clippingPlanes = [self.plane];
          o.material = lm;
        }
      });
      this.on = false;
    }
    Section.prototype.set = function (offset) {
      var active = offset != null && isFinite(offset);
      this.on = active;
      this.plane.constant = active ? offset : 1e6;
      this.outMeshes.forEach(function (om) { om.visible = !active; });
    };

    function Picker(targetParts, pkOpts) {
      if (!(this instanceof Picker)) return new Picker(targetParts, pkOpts);
      pkOpts = pkOpts || {};
      this.parts = Array.isArray(targetParts) ? targetParts : targetParts.children.slice();
      this.glow = new T.Color(pkOpts.color || 0x38bdf8);
      this.hot = null;
      this.onHover = pkOpts.onHover || null;
      this.onPick = pkOpts.onPick || null;
    }
    Picker.prototype.highlight = function (partObj, on) {
      if (!partObj) return;
      var self = this;
      partObj.traverse(function (o) {
        if (!o.isMesh || o._iv2Outline || !o.material || !o.material.emissive) return;
        ensureUniqueMat(o);
        if (on) {
          if (!o.userData._iv2Em) o.userData._iv2Em = o.material.emissive.clone();
          o.material.emissive.copy(self.glow).multiplyScalar(0.28);
        } else if (o.userData._iv2Em) {
          o.material.emissive.copy(o.userData._iv2Em);
        }
      });
    };

    var kit = {
      THREE: T, scene: scene, camera: camera, renderer: renderer,
      toon: toon, M: M, lineMat: lineMat, ghostLine: ghostLine, ghostFill: ghostFill, outlineMat: outlineMat,
      part: part, ghost: ghost, ghostRings: ghostRings, inkRing: inkRing, markLine: markLine,
      xCyl: xCyl, gearGeometry: gearGeometry, springGeometry: springGeometry, hull: hull,
      rng: rng, canvasTex: canvasTex, place: place, InstancedKit: InstancedKit, lathe: lathe, arc: arc, sweep: sweep,
      Exploder: Exploder, Xray: Xray, Section: Section, Picker: Picker,
      stream: stream, flash: flash,
      D2R: D2R, mod: mod, clamp: clamp, clamp01: clamp01, smooth: smooth,
      get HUES() { return theme.hues; }
    };

    // Camera orbit + pan state
    var camState = {
      target: new T.Vector3(0, 0.7, 0),
      goalTarget: new T.Vector3(0, 0.7, 0),
      theta: 0.65, goalTheta: 0.65,
      phi: 1.12, goalPhi: 1.12,
      radius: 9.5, goalRadius: 9.5,
      minR: 3.5, maxR: 28,
      baseTarget: new T.Vector3(0, 0.7, 0),
      baseTheta: 0.65, basePhi: 1.12, baseRadius: 9.5
    };

    function frameFromView(view) {
      view = view || {};
      var tgt = view.target || [0, 0.7, 0];
      var dir = view.dir || [5.5, 3.6, 8.2];
      var v = new T.Vector3(dir[0], dir[1], dir[2]);
      var len = v.length() || 10;
      var dist = view.dist || len;
      camState.baseTarget.set(tgt[0], tgt[1], tgt[2]);
      camState.baseRadius = dist;
      camState.baseTheta = Math.atan2(v.x, v.z);
      camState.basePhi = clamp(Math.acos(clamp(v.y / len, -1, 1)), 0.18, Math.PI - 0.18);
      camState.minR = view.minDist || 3.2;
      camState.maxR = view.maxDist || 28;
      resetCamera();
    }

    function resetCamera() {
      camState.goalTarget.copy(camState.baseTarget);
      camState.target.copy(camState.baseTarget);
      camState.goalTheta = camState.theta = camState.baseTheta;
      camState.goalPhi = camState.phi = camState.basePhi;
      camState.goalRadius = camState.radius = camState.baseRadius;
    }

    // Pointer interaction on canvas (Orbit / Pan / Multi-touch Pinch / Raycast 3D clickables)
    el.canvas.setAttribute('tabindex', '0');
    var raycaster = new T.Raycaster();
    var ndcMouse = new T.Vector2();
    var ptr = { down: false, mode: 'orbit', button: 0, downX: 0, downY: 0, lx: 0, ly: 0, moved: 0, hoverObj: null };
    var activePtrs = new Map();
    var pinch3d = null;
    function panCameraGoal(dx, dy) {
      var scale = camState.radius * 0.0014;
      var right = new T.Vector3(Math.cos(camState.theta), 0, -Math.sin(camState.theta));
      var up = new T.Vector3(0, 1, 0);
      camState.goalTarget.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale);
    }
    function pickClickable(clientX, clientY) {
      if (!V.model || !V.model.clickables || !V.model.clickables.length) return null;
      var rect = el.canvas.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return null;
      ndcMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndcMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndcMouse, camera);
      var roots = V.model.clickables.map(function (c) { return c.obj; }).filter(Boolean);
      if (!roots.length) return null;
      var hits = raycaster.intersectObjects(roots, true);
      if (!hits.length) return null;
      var hitObj = hits[0].object;
      for (var i = 0; i < V.model.clickables.length; i++) {
        var entry = V.model.clickables[i];
        var cur = hitObj;
        while (cur) {
          if (cur === entry.obj) return entry;
          cur = cur.parent;
        }
      }
      return null;
    }
    function pickPickerPart(clientX, clientY) {
      if (!V.model || !V.model.picker || !V.model.picker.parts || !V.model.picker.parts.length) return null;
      var pk = V.model.picker;
      var rect = el.canvas.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return null;
      ndcMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndcMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndcMouse, camera);
      var hits = raycaster.intersectObjects(pk.parts, true);
      for (var i = 0; i < hits.length; i++) {
        var o = hits[i].object;
        if (!o.visible || o._iv2Outline) continue;
        if (o.material && o.material.opacity != null && o.material.opacity < 0.25) continue;
        var cur = o;
        while (cur && pk.parts.indexOf(cur) === -1) cur = cur.parent;
        if (cur) return cur;
      }
      return null;
    }
    el.canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    el.canvas.addEventListener('pointerdown', function (e) {
      if (e.button === 1) e.preventDefault();
      activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (el.canvas.setPointerCapture) try { el.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      if (activePtrs.size === 2) {
        var pts = Array.from(activePtrs.values());
        pinch3d = {
          dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
          midX: (pts[0].x + pts[1].x) * 0.5,
          midY: (pts[0].y + pts[1].y) * 0.5
        };
        ptr.down = false;
        el.canvas.style.cursor = 'grabbing';
        return;
      }
      ptr.down = true;
      ptr.button = e.button;
      ptr.mode = (e.button === 1 || e.button === 2 || e.shiftKey) ? 'pan' : 'orbit';
      ptr.downX = ptr.lx = e.clientX;
      ptr.downY = ptr.ly = e.clientY;
      ptr.moved = 0;
      el.canvas.style.cursor = 'grabbing';
    });
    el.canvas.addEventListener('pointermove', function (e) {
      if (activePtrs.has(e.pointerId)) activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePtrs.size === 2 && pinch3d) {
        var pts = Array.from(activePtrs.values());
        var dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        var midX = (pts[0].x + pts[1].x) * 0.5, midY = (pts[0].y + pts[1].y) * 0.5;
        if (pinch3d.dist > 8 && dist > 8) {
          camState.goalRadius = clamp(camState.goalRadius * (pinch3d.dist / dist), camState.minR, camState.maxR);
        }
        panCameraGoal(midX - pinch3d.midX, midY - pinch3d.midY);
        pinch3d = { dist: dist, midX: midX, midY: midY };
        return;
      }
      if (!ptr.down) {
        var hov = pickClickable(e.clientX, e.clientY);
        var pPart = pickPickerPart(e.clientX, e.clientY);
        if (V.model && V.model.picker && pPart !== V.model.picker.hot) {
          V.model.picker.highlight(V.model.picker.hot, false);
          V.model.picker.hot = pPart;
          V.model.picker.highlight(pPart, true);
          if (typeof V.model.picker.onHover === 'function') V.model.picker.onHover(pPart);
        }
        ptr.hoverObj = hov;
        el.canvas.style.cursor = (hov || pPart) ? 'pointer' : 'grab';
        var hint = root.querySelector('.iv2-hint');
        if (hint) hint.textContent = (hov && hov.label) ? ('Click: ' + hov.label) : (pPart && pPart.name ? ('Part: ' + pPart.name) : 'Left-drag orbit · Middle/Right/Shift pan · Scroll/Pinch zoom');
        return;
      }
      var dx = e.clientX - ptr.lx, dy = e.clientY - ptr.ly;
      ptr.moved += Math.abs(dx) + Math.abs(dy);
      ptr.lx = e.clientX; ptr.ly = e.clientY;
      if (ptr.mode === 'pan') {
        panCameraGoal(dx, dy);
      } else {
        camState.goalTheta -= dx * 0.0065;
        camState.goalPhi = clamp(camState.goalPhi - dy * 0.0065, 0.15, Math.PI - 0.15);
      }
    });
    function releasePointer3d(e, isCancel) {
      var wasClick = !isCancel && activePtrs.size <= 1 && ptr.down && ptr.button === 0 && ptr.moved < 6;
      activePtrs.delete(e.pointerId);
      if (activePtrs.size < 2) pinch3d = null;
      if (activePtrs.size === 0) ptr.down = false;
      if (el.canvas.releasePointerCapture) try { el.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      if (wasClick) {
        var picked = pickClickable(e.clientX, e.clientY);
        if (picked && typeof picked.onClick === 'function') {
          var ext = opts.syncSource ? opts.syncSource() : null;
          picked.onClick({ simState: ext ? ext.simState : null, viewer: apiPublic });
        } else {
          var pkPart = pickPickerPart(e.clientX, e.clientY);
          if (pkPart && V.model && V.model.picker && typeof V.model.picker.onPick === 'function') {
            V.model.picker.onPick(pkPart);
          }
        }
      }
      el.canvas.style.cursor = (ptr.hoverObj || (V.model && V.model.picker && V.model.picker.hot)) ? 'pointer' : 'grab';
    }
    el.canvas.addEventListener('pointerup', function (e) { releasePointer3d(e, false); });
    el.canvas.addEventListener('pointercancel', function (e) { releasePointer3d(e, true); });
    el.canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      var modeScale = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 240 : 1;
      var dy = e.deltaY * modeScale;
      var speed = e.ctrlKey ? 0.0065 : 0.0018;
      var factor = Math.exp(clamp(dy * speed, -0.35, 0.35));
      camState.goalRadius = clamp(camState.goalRadius * factor, camState.minR, camState.maxR);
    }, { passive: false });
    el.canvas.addEventListener('keydown', function (e) {
      if (e.key === '+' || e.key === '=') { camState.goalRadius = clamp(camState.goalRadius * 0.84, camState.minR, camState.maxR); }
      else if (e.key === '-' || e.key === '_') { camState.goalRadius = clamp(camState.goalRadius * 1.18, camState.minR, camState.maxR); }
      else if (e.key === '0') { resetCamera(); }
    });
    el.canvas.addEventListener('dblclick', resetCamera);

    // Runtime state
    var V = {
      spec: null,
      model: null,
      theta: 0,
      playing: true,
      slow: 12,
      focus: 0,
      focusCallout: 0,
      layers: { ghost: true, streams: true, labels: true, orbit: false },
      scrubbing: false,
      lastTheta: 0,
      destroyed: false
    };

    function getPhaseInfo(spec, phi, simState) {
      var P = spec.phases || [];
      if (!P.length) return { idx: 0, phase: { name: 'Run', nick: '', key: 'RUN', color: 'blue', text: '' }, bounds: [0] };
      var cycle = spec.cycle || 360;
      var b = typeof spec.bounds === 'function' ? spec.bounds(simState) : null;
      if (!b || b.length !== P.length) {
        b = P.map(function (_, i) { return (i * cycle) / P.length; });
      }
      var ang = mod(phi, cycle);
      var idx = 0;
      for (var i = 0; i < b.length; i++) {
        if (ang >= b[i]) idx = i;
      }
      return { idx: idx, phase: P[idx], bounds: b };
    }

    function disposeNode(obj) {
      if (!obj) return;
      obj.traverse(function (child) {
        if (child.geometry && typeof child.geometry.dispose === 'function') child.geometry.dispose();
        if (child.material) {
          var ms = Array.isArray(child.material) ? child.material : [child.material];
          ms.forEach(function (m) {
            if (m !== lineMat && m !== ghostLine && m !== ghostFill && m !== outlineMat && m !== markMat &&
                Object.keys(M).every(function (k) { return M[k] !== m; }) &&
                typeof m.dispose === 'function') {
              if (m.map && m.map._iv2CanvasTex && typeof m.map.dispose === 'function') m.map.dispose();
              m.dispose();
            }
          });
        }
      });
    }

    function setTheme(name) {
      themeName = name === 'paper' ? 'paper' : 'dark';
      theme = THEMES[themeName];
      root.setAttribute('data-theme', themeName);
      var tBtn = root.querySelector('[data-act="theme"]');
      if (tBtn) {
        tBtn.textContent = themeName === 'paper' ? 'Dark CAD' : 'Print Sheet';
        tBtn.classList.toggle('on', themeName === 'paper');
      }
      lineMat.color.setHex(theme.edgeColor);
      ghostLine.color.setHex(theme.ghostEdge);
      ghostFill.color.setHex(theme.ghostFill);
      outlineMat.uniforms.uColor.value.setHex(theme.outlineColor);
      markMat.color.set(theme.hues.red);
      registeredToons.forEach(function (entry) {
        if (theme.materials[entry.token] != null) entry.mat.color.setHex(theme.materials[entry.token]);
      });
      drawChart();
    }

    function buildCalloutUI() {
      var calls = (V.model && V.model.callouts) ? V.model.callouts : [];
      el.svg.innerHTML = '';
      el.balloons.innerHTML = '';
      el.compList.innerHTML = '';
      calls.forEach(function (c) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'iv2-comp';
        btn.dataset.n = c.n;
        btn.innerHTML = '<span class="iv2-bal-n">' + c.n + '</span><span>' + esc(c.name) + '</span>';
        btn.addEventListener('click', function () { selectCallout(c.n); });
        el.compList.appendChild(btn);

        var bal = document.createElement('button');
        bal.type = 'button';
        bal.className = 'iv2-bal';
        bal.dataset.n = c.n;
        bal.innerHTML = '<span class="iv2-bal-n">' + c.n + '</span><span>' + esc(c.name) + '</span>';
        bal.addEventListener('click', function () { selectCallout(c.n); });
        el.balloons.appendChild(bal);

        var lineEl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        lineEl.setAttribute('fill', 'none');
        lineEl.setAttribute('stroke-width', '1.4');
        lineEl.setAttribute('stroke-dasharray', '3,2');
        lineEl.dataset.n = c.n;
        el.svg.appendChild(lineEl);

        var dotEl = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dotEl.setAttribute('r', '3.2');
        dotEl.dataset.n = c.n;
        el.svg.appendChild(dotEl);
      });
      if (calls.length) selectCallout(calls[0].n);
    }

    function selectCallout(n) {
      V.focusCallout = n;
      var calls = (V.model && V.model.callouts) ? V.model.callouts : [];
      var hit = calls.find(function (c) { return c.n === n; });
      el.compList.querySelectorAll('.iv2-comp').forEach(function (b) { b.classList.toggle('on', +b.dataset.n === n); });
      el.balloons.querySelectorAll('.iv2-bal').forEach(function (b) { b.classList.toggle('on', +b.dataset.n === n); });
      if (hit) el.compDesc.innerHTML = '<strong>#' + hit.n + ' ' + esc(hit.name) + '</strong><br>' + esc(hit.desc || '');
    }

    function rebuildSpeedAndInstanceControls() {
      var spec = V.spec;
      if (!spec) return;
      var speeds = spec.speeds || [1, 12, 60];
      if (speeds.indexOf(V.slow) === -1) V.slow = spec.defaultSlow || speeds[0];
      el.speedSeg.innerHTML = speeds.map(function (s) {
        return '<button type="button" data-slow="' + s + '" class="' + (V.slow === s ? 'on' : '') + '">' + (s === 1 ? '1&times;' : '1/' + s + '&times;') + '</button>';
      }).join('');
      el.speedSeg.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () {
          V.slow = +b.dataset.slow;
          el.speedSeg.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', +x.dataset.slow === V.slow); });
        });
      });

      var inst = spec.instances || { label: 'Unit', short: 'Unit', offsets: [0] };
      if ((inst.offsets || [0]).length <= 1) {
        V.focus = 0;
        el.instSeg.style.display = 'none';
        el.unitLabel.textContent = inst.short || '';
      } else {
        el.instSeg.style.display = 'inline-flex';
        el.instSeg.innerHTML = inst.offsets.map(function (_, idx) {
          return '<button type="button" data-inst="' + idx + '" class="' + (V.focus === idx ? 'on' : '') + '">' + esc(inst.short) + ' ' + (idx + 1) + '</button>';
        }).join('');
        el.instSeg.querySelectorAll('button').forEach(function (b) {
          b.addEventListener('click', function () {
            V.focus = +b.dataset.inst;
            el.instSeg.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', +x.dataset.inst === V.focus); });
          });
        });
        el.unitLabel.textContent = inst.short + ' ' + (V.focus + 1);
      }
    }

    function drawChart() {
      var spec = V.spec;
      if (!spec || !el.chart) return;
      var cv = el.chart;
      var w = el.chartWrap.clientWidth || 500;
      var h = el.chartWrap.clientHeight || 74;
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      }
      var c = cv.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);

      var cycle = spec.cycle || 360;
      var P = spec.phases || [];
      var offsets = (spec.instances && spec.instances.offsets) || [0];
      var nRows = offsets.length;
      var padL = 44, padR = 10, plotW = Math.max(40, w - padL - padR);
      var rowH = (h - 14) / Math.max(1, nRows);
      var ext = opts.syncSource ? opts.syncSource() : null;
      var simState = ext ? ext.simState : null;
      var info = getPhaseInfo(spec, 0, simState);
      var bounds = info.bounds;

      for (var r = 0; r < nRows; r++) {
        var y = 6 + r * rowH;
        var off = offsets[r];
        c.fillStyle = theme.inkHex;
        c.font = '700 10px "JetBrains Mono", monospace';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        var tag = nRows > 1 ? ((spec.instances.short || 'U') + ' ' + (r + 1)) : 'CYCLE';
        c.fillText(tag, 6, y + rowH * 0.5);

        for (var p = 0; p < P.length; p++) {
          var start = bounds[p];
          var end = p + 1 < P.length ? bounds[p + 1] : cycle;
          var span = end - start;
          var col = theme.hues[P[p].color] || theme.hues.blue;
          // Wrap phase segment in cycle shifted by -off (so x coordinate is driver theta)
          var s0 = mod(start + off, cycle);
          var segs = s0 + span <= cycle
            ? [[s0, s0 + span]]
            : [[s0, cycle], [0, s0 + span - cycle]];
          c.fillStyle = col;
          c.globalAlpha = r === V.focus ? 0.85 : 0.42;
          for (var k = 0; k < segs.length; k++) {
            var x1 = padL + (segs[k][0] / cycle) * plotW;
            var x2 = padL + (segs[k][1] / cycle) * plotW;
            c.fillRect(x1, y + 2, Math.max(1, x2 - x1 - 1), Math.max(6, rowH - 5));
          }
          c.globalAlpha = 1;
          if (r === V.focus && segs.length && (segs[0][1] - segs[0][0]) / cycle > 0.12) {
            c.fillStyle = themeName === 'paper' ? '#ffffff' : '#001820';
            c.font = '700 9px "JetBrains Mono", monospace';
            c.textAlign = 'center';
            c.fillText(P[p].key || P[p].name, padL + ((segs[0][0] + segs[0][1]) * 0.5 / cycle) * plotW, y + rowH * 0.5);
          }
        }
      }

      // Needle for current theta
      var nx = padL + (mod(V.theta, cycle) / cycle) * plotW;
      c.strokeStyle = themeName === 'paper' ? '#161b26' : '#ffffff';
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(nx, 2); c.lineTo(nx, h - 2); c.stroke();
      c.fillStyle = theme.hues.red;
      c.beginPath(); c.arc(nx, 6, 4, 0, Math.PI * 2); c.fill();
    }

    function spreadSide(items, minGap, yMin, yMax) {
      items.sort(function (a, b) { return a.by - b.by; });
      for (var i = 1; i < items.length; i++) {
        if (items[i].by - items[i - 1].by < minGap) items[i].by = items[i - 1].by + minGap;
      }
      if (items.length && items[items.length - 1].by > yMax) {
        items[items.length - 1].by = yMax;
        for (var j = items.length - 2; j >= 0; j--) {
          if (items[j + 1].by - items[j].by < minGap) items[j].by = items[j + 1].by - minGap;
        }
      }
      items.forEach(function (it) { it.by = clamp(it.by, yMin, yMax); });
    }

    function updateBalloons(ctx) {
      el.balloons.style.display = V.layers.labels ? '' : 'none';
      el.svg.style.display = V.layers.labels ? '' : 'none';
      if (!V.layers.labels || !V.model || !V.model.callouts) return;
      var w = el.stageWrap.clientWidth || 1, h = el.stageWrap.clientHeight || 1;
      var proj = new T.Vector3();
      var world = new T.Vector3();
      var strokeCol = theme.inkHex;
      var leftGroup = [], rightGroup = [], visibleItems = [];

      V.model.callouts.forEach(function (c) {
        var bal = el.balloons.querySelector('[data-n="' + c.n + '"]');
        var poly = el.svg.querySelector('polyline[data-n="' + c.n + '"]');
        var dot = el.svg.querySelector('circle[data-n="' + c.n + '"]');
        if (!bal || !poly || !dot || typeof c.at !== 'function') return;

        c.at(world, ctx);
        proj.copy(world).project(camera);
        if (proj.z > 1) {
          bal.style.display = 'none'; poly.style.display = 'none'; dot.style.display = 'none';
          return;
        }
        bal.style.display = ''; poly.style.display = ''; dot.style.display = '';
        var ax = (proj.x * 0.5 + 0.5) * w;
        var ay = (-proj.y * 0.5 + 0.5) * h;
        var side = ax >= w * 0.5 ? 1 : -1;
        var bx = side < 0 ? clamp(ax - 34, 150, w - 24) : clamp(ax + 34, 24, w - 150);
        var by = clamp(ay + (c.offsetY || 0), 34, h - 26);
        var item = { c: c, bal: bal, poly: poly, dot: dot, ax: ax, ay: ay, side: side, bx: bx, by: by };
        (side < 0 ? leftGroup : rightGroup).push(item);
        visibleItems.push(item);
      });

      spreadSide(leftGroup, 26, 34, Math.max(40, h - 28));
      spreadSide(rightGroup, 26, 34, Math.max(40, h - 28));

      visibleItems.forEach(function (it) {
        var c = it.c;
        it.bal.style.transform = it.side < 0 ? 'translate(-100%, -50%)' : 'translate(0%, -50%)';
        it.bal.style.left = it.bx.toFixed(1) + 'px';
        it.bal.style.top = it.by.toFixed(1) + 'px';
        it.dot.setAttribute('cx', it.ax.toFixed(1));
        it.dot.setAttribute('cy', it.ay.toFixed(1));
        it.dot.setAttribute('fill', V.focusCallout === c.n ? theme.hues.red : strokeCol);
        var kneeX = it.ax + it.side * 16;
        it.poly.setAttribute('points', it.ax.toFixed(1) + ',' + it.ay.toFixed(1) + ' ' + kneeX.toFixed(1) + ',' + it.by.toFixed(1) + ' ' + it.bx.toFixed(1) + ',' + it.by.toFixed(1));
        it.poly.setAttribute('stroke', V.focusCallout === c.n ? theme.hues.red : strokeCol);
        it.poly.setAttribute('opacity', V.focusCallout === c.n ? '1' : '0.68');
      });
    }

    function mountMechanism(spec) {
      V.spec = spec;
      ptr.hoverObj = null;
      registeredToons = registeredToons.filter(function (entry) { return !entry.ephemeral; });
      el.canvas.style.cursor = 'grab';
      var hintEl = root.querySelector('.iv2-hint');
      if (hintEl) hintEl.textContent = 'Left-drag orbit · Middle/Right/Shift pan · Scroll/Pinch zoom';
      if (V.model && V.model.root) {
        scene.remove(V.model.root);
        disposeNode(V.model.root);
      }
      V.model = null;
      V.theta = spec.start || 0;
      V.lastTheta = V.theta;
      el.fig.textContent = spec.fig || 'Fig. 01';
      el.title.textContent = spec.title || 'CAD Cutaway';
      el.cap.textContent = spec.caption || '';
      frameFromView(spec.view);
      rebuildSpeedAndInstanceControls();

      if (el.customTools) {
        el.customTools.innerHTML = '';
        (spec.actions || []).forEach(function (act) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'iv2-btn' + (act.active ? ' on' : '');
          b.textContent = act.label;
          if (act.title) b.title = act.title;
          b.addEventListener('click', function () {
            if (typeof act.onClick === 'function') act.onClick(b, apiPublic);
          });
          el.customTools.appendChild(b);
        });
      }

      var api = {
        theme: function () { return theme; },
        getPhaseInfo: function (phi, s) { return getPhaseInfo(spec, phi, s); }
      };
      V.model = spec.build(kit, api);
      if (V.model && V.model.root) {
        scene.add(V.model.root);
        // Auto-wire open-3d-skills Exploder / Xray / Section if mechanism tags shell/stage/explode parts
        var hasStageOrExplode = false, hasShell = false;
        V.model.root.traverse(function (o) {
          if (o.userData) {
            if (o.userData.stage != null || o.userData.explode) hasStageOrExplode = true;
            if (o.userData.shell) hasShell = true;
          }
        });
        var specActKeys = (spec.actions || []).map(function (a) { return String(a.key || '').toLowerCase(); });
        if ((hasStageOrExplode || V.model.exploder) && specActKeys.indexOf('explode') === -1 && el.customTools) {
          var expl = V.model.exploder || new Exploder(V.model.root, spec.explodeOpts || {});
          V.model._autoExploder = expl;
          var exWrap = document.createElement('label');
          exWrap.className = 'iv2-range-wrap';
          exWrap.innerHTML = '<span>Explode</span><input class="iv2-range" type="range" min="0" max="100" value="0"><span>0%</span>';
          var exInput = exWrap.querySelector('input'), exPct = exWrap.querySelectorAll('span')[1];
          exInput.addEventListener('input', function () {
            var v = Number(exInput.value) / 100;
            expl.set(v);
            exPct.textContent = exInput.value + '%';
          });
          el.customTools.appendChild(exWrap);
        }
        if ((hasShell || V.model.xray) && specActKeys.indexOf('xray') === -1 && el.customTools) {
          var xr = V.model.xray || new Xray(V.model.root);
          var xBtn = document.createElement('button');
          xBtn.type = 'button'; xBtn.className = 'iv2-btn'; xBtn.textContent = 'X-Ray';
          xBtn.addEventListener('click', function () {
            xr.set(!xr.on);
            xBtn.classList.toggle('on', xr.on);
          });
          el.customTools.appendChild(xBtn);
        }
        if ((hasShell || V.model.section) && specActKeys.indexOf('section') === -1 && el.customTools) {
          var sec = V.model.section || new Section(V.model.root, spec.sectionOpts || {});
          var sBtn = document.createElement('button');
          sBtn.type = 'button'; sBtn.className = 'iv2-btn'; sBtn.textContent = 'Section Cut';
          sBtn.addEventListener('click', function () {
            sec.set(sec.on ? null : (spec.sectionOffset != null ? spec.sectionOffset : 0));
            sBtn.classList.toggle('on', sec.on);
          });
          el.customTools.appendChild(sBtn);
        }
      }
      if (V.model && typeof V.model.setGhost === 'function') V.model.setGhost(V.layers.ghost);
      if (V.model && typeof V.model.setStreams === 'function') V.model.setStreams(V.layers.streams);
      global.__app = { renderer: renderer, scene: scene, camera: camera, viewer: apiPublic };
      buildCalloutUI();
      drawChart();
      resize();
    }

    function setPlaying(play) {
      V.playing = !!play;
      var b = root.querySelector('[data-act="play"]');
      if (b) {
        b.innerHTML = V.playing ? '&#9208; Pause' : '&#9654; Play';
        b.classList.toggle('on', V.playing);
      }
      if (typeof opts.onPlayChange === 'function') opts.onPlayChange(V.playing);
    }

    function stepPhase(dir) {
      if (!V.spec) return;
      var cycle = V.spec.cycle || 360;
      var ext = opts.syncSource ? opts.syncSource() : null;
      var simState = ext ? ext.simState : null;
      var offsets = (V.spec.instances && V.spec.instances.offsets) || [0];
      var off = offsets[V.focus] || 0;
      var curPhi = mod(V.theta - off, cycle);
      var info = getPhaseInfo(V.spec, curPhi, simState);
      var b = info.bounds;
      var nextIdx = mod(info.idx + (dir >= 0 ? 1 : -1), b.length);
      var targetTheta = mod(b[nextIdx] + off + 4, cycle);
      V.theta = targetTheta;
      V.lastTheta = targetTheta;
      if (typeof opts.onAngleChange === 'function') opts.onAngleChange(targetTheta, V.spec, false, dir);
    }

    function jumpToAngle(deg) {
      if (!V.spec) return;
      var cycle = V.spec.cycle || 360;
      V.theta = mod(deg, cycle);
      V.lastTheta = V.theta;
      if (typeof opts.onAngleChange === 'function') opts.onAngleChange(V.theta, V.spec, false, 0);
    }

    // Bind button actions
    root.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var act = btn.dataset.act;
        if (act === 'ghost') {
          V.layers.ghost = !V.layers.ghost; btn.classList.toggle('on', V.layers.ghost);
          if (V.model && V.model.setGhost) V.model.setGhost(V.layers.ghost);
        } else if (act === 'streams') {
          V.layers.streams = !V.layers.streams; btn.classList.toggle('on', V.layers.streams);
          if (V.model && V.model.setStreams) V.model.setStreams(V.layers.streams);
        } else if (act === 'labels') {
          V.layers.labels = !V.layers.labels; btn.classList.toggle('on', V.layers.labels);
        } else if (act === 'orbit') {
          V.layers.orbit = !V.layers.orbit; btn.classList.toggle('on', V.layers.orbit);
        } else if (act === 'theme') {
          setTheme(themeName === 'dark' ? 'paper' : 'dark');
        } else if (act === 'fit') {
          resetCamera();
        } else if (act === 'fs') {
          var isFs = root.classList.toggle('iv2-fs');
          btn.textContent = isFs ? '✕ Exit' : '⛶';
          var logo = document.querySelector('.logo-fixed'), tog = document.getElementById('sim-sidebar-toggle');
          if (logo) logo.style.display = isFs ? 'none' : '';
          if (tog) tog.style.display = isFs ? 'none' : '';
          setTimeout(resize, 30);
        } else if (act === 'play') {
          setPlaying(!V.playing);
        } else if (act === 'prev') {
          setPlaying(false); stepPhase(-1);
        } else if (act === 'next') {
          setPlaying(false); stepPhase(1);
        }
      });
    });

    // Cycle scrubber drag
    function scrubFromEvent(e) {
      if (!V.spec) return;
      var rect = el.chartWrap.getBoundingClientRect();
      var padL = 44, padR = 10, plotW = Math.max(40, rect.width - padL - padR);
      var frac = clamp01((e.clientX - rect.left - padL) / plotW);
      jumpToAngle(frac * (V.spec.cycle || 360));
    }
    el.chartWrap.addEventListener('pointerdown', function (e) {
      V.scrubbing = true; setPlaying(false); scrubFromEvent(e);
      if (el.chartWrap.setPointerCapture) try { el.chartWrap.setPointerCapture(e.pointerId); } catch (_) {}
    });
    el.chartWrap.addEventListener('pointermove', function (e) { if (V.scrubbing) scrubFromEvent(e); });
    el.chartWrap.addEventListener('pointerup', function () { V.scrubbing = false; });
    el.chartWrap.addEventListener('pointercancel', function () { V.scrubbing = false; });

    function onEsc(e) {
      if (e.key === 'Escape' && root.classList.contains('iv2-fs')) {
        var fsBtn = root.querySelector('[data-act="fs"]');
        if (fsBtn) fsBtn.click();
      }
    }
    document.addEventListener('keydown', onEsc);

    function resize() {
      if (V.destroyed) return;
      var w = el.stageWrap.clientWidth || 640;
      var h = el.stageWrap.clientHeight || 440;
      if (w < 10 || h < 10) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      drawChart();
    }
    global.addEventListener('resize', resize);

    var clock = new T.Clock();
    function tick() {
      if (V.destroyed) return;
      global.requestAnimationFrame(tick);
      if (containerEl.offsetParent === null) return; // skip work while tab hidden

      var dt = Math.min(0.05, clock.getDelta() || 0.016);
      var spec = V.spec;
      if (!spec || !V.model) return;

      var ext = opts.syncSource ? opts.syncSource() : null;
      var simState = ext ? ext.simState : null;
      var cycle = spec.cycle || 360;

      // External angle tracking (when 2D loop leads) or local speed driver
      var dTheta = 0;
      if (ext && ext.useExternalLoop && ext.externalAngle != null && !V.scrubbing) {
        var nextTh = mod(ext.externalAngle, cycle);
        dTheta = mod(nextTh - V.theta, cycle);
        if (dTheta > cycle * 0.5) dTheta -= cycle;
        V.theta = nextTh;
      } else if (V.playing && !V.scrubbing) {
        var degPerSec = typeof spec.degPerSec === 'function' ? spec.degPerSec(simState) : 360;
        dTheta = (degPerSec / Math.max(0.25, V.slow)) * dt;
        V.theta = mod(V.theta + dTheta, cycle);
        if (typeof opts.onAngleChange === 'function') opts.onAngleChange(V.theta, spec, true);
      } else {
        dTheta = V.theta - V.lastTheta;
      }
      V.lastTheta = V.theta;

      // Damped camera
      if (V.layers.orbit && !ptr.down) camState.goalTheta += dt * 0.42;
      var k = 1 - Math.exp(-10 * dt);
      camState.theta += (camState.goalTheta - camState.theta) * k;
      camState.phi += (camState.goalPhi - camState.phi) * k;
      camState.radius += (camState.goalRadius - camState.radius) * k;
      camState.target.lerp(camState.goalTarget, k);

      var s = Math.sin(camState.phi);
      camera.position.set(
        camState.target.x + camState.radius * s * Math.sin(camState.theta),
        camState.target.y + camState.radius * Math.cos(camState.phi),
        camState.target.z + camState.radius * s * Math.cos(camState.theta)
      );
      camera.lookAt(camState.target);

      var offsets = (spec.instances && spec.instances.offsets) || [0];
      var phiList = offsets.map(function (off) { return mod(V.theta - off, cycle); });
      var focusPhi = phiList[V.focus] || 0;
      var pInfo = getPhaseInfo(spec, focusPhi, simState);

      var ctx = {
        theta: V.theta,
        dTheta: dTheta,
        dt: dt,
        phi: phiList,
        focus: V.focus,
        focusPhi: focusPhi,
        phaseIndex: pInfo.idx,
        phase: pInfo.phase,
        bounds: pInfo.bounds,
        simState: simState,
        cycle: cycle,
        hues: theme.hues,
        themeName: themeName
      };

      if (typeof V.model.pose === 'function') V.model.pose(V.theta, dTheta, ctx);

      // Update phase badge, readouts, chart, balloons
      var pCol = theme.hues[pInfo.phase.color] || theme.hues.blue;
      el.phDot.style.background = pCol;
      el.phName.textContent = (offsets.length > 1 ? (spec.instances.short + ' ' + (V.focus + 1) + ' · ') : '') + pInfo.phase.name;
      el.angleOut.textContent = Math.round(V.theta) + '°';
      el.phDesc.textContent = pInfo.phase.text || '';
      if (offsets.length > 1) el.unitLabel.textContent = (spec.instances.short || 'Unit') + ' ' + (V.focus + 1);

      if (typeof spec.readouts === 'function') {
        var roList = spec.readouts(ctx) || [];
        el.roGrid.innerHTML = roList.map(function (r) {
          var cls = r.cls ? ' class="' + esc(r.cls) + '"' : '';
          return '<div class="iv2-ro"><span>' + esc(r.label) + '</span><b' + cls + '>' + esc(r.value) + '</b></div>';
        }).join('');
      }

      drawChart();
      renderer.render(scene, camera);
      updateBalloons(ctx);
    }

    global.requestAnimationFrame(tick);

    var apiPublic = {
      mountMechanism: mountMechanism,
      setTheme: setTheme,
      setPlaying: setPlaying,
      stepPhase: stepPhase,
      jumpToAngle: jumpToAngle,
      resize: resize,
      setExplode: function (tVal) {
        if (V.model && (V.model._autoExploder || V.model.exploder)) {
          (V.model._autoExploder || V.model.exploder).set(tVal);
        }
      },
      destroy: function () {
        V.destroyed = true;
        global.removeEventListener('resize', resize);
        document.removeEventListener('keydown', onEsc);
        if (global.__app && global.__app.viewer === apiPublic) global.__app = null;
        if (V.model && V.model.root) disposeNode(V.model.root);
        rampTex.dispose(); flashTex.dispose(); dotTex.dispose();
        renderer.dispose();
        containerEl.innerHTML = '';
      }
    };
    return apiPublic;
  }

  global.InkworksV2 = {
    createViewer: createViewer,
    THEMES: THEMES
  };
})(window);
