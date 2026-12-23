/* ==========================================================================
   Delta Force Society, HKU — Three.js PBR Spot-Emboss 3D Membercard Engine
   Lazy-loaded only near Chapter 03/04. Falls back cleanly to CSS3D if needed.
   Uses pixel-exact factory vector emboss PDF normal & packed PBR maps:
     card_*_pbr.webp:    R = clearcoat, G = roughness, B = metalness
     card_*_normal.webp: OpenGL tangent-space normal (UV bevels + brushed PVC)
   ========================================================================== */
import * as THREE from './vendor/three.module.min.js';

function createRoundedCardShape(w, h, r) {
  const hw = w / 2;
  const hh = h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

function createCardCapGeometry(w, h, r) {
  const shape = createRoundedCardShape(w, h, r);
  const geom = new THREE.ShapeGeometry(shape, 28);
  const pos = geom.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uvs[i * 2] = (x + w / 2) / w;
    uvs[i * 2 + 1] = (y + h / 2) / h;
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c110e);

  function addPanel(w, h, color, intensity, pos, lookAt) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
  }

  // Overhead softbox strips — yield sharp crisp specular glints across raised UV bevels
  addPanel(20, 4.5, 0xffffff, 2.8, [0, 12, 6], [0, 0, 0]);
  addPanel(16, 3.0, 0xfff8ee, 2.2, [0, 8, -10], [0, 0, 0]);
  // Diagonal side key strip for strong emboss edge relief
  addPanel(4.2, 18, 0xffffff, 2.4, [-12, 4, 8], [0, 0, 0]);
  addPanel(3.5, 16, 0xdfeee8, 1.5, [13, 2, 7], [0, 0, 0]);
  // Subtle brand rim bounces matching Chapter 04 studio lighting
  addPanel(14, 9, 0x3fd482, 0.95, [-11, -3, -6], [0, 0, 0]);
  addPanel(12, 8, 0xc8a46b, 0.72, [10, -4, 6], [0, 0, 0]);
  // Soft front fill reflection panel
  addPanel(18, 12, 0x9aa49e, 0.55, [0, -10, 10], [0, 0, 0]);

  const envRT = pmrem.fromScene(envScene, 0.032);
  pmrem.dispose();
  return envRT.texture;
}

function loadTexture(loader, url, isSRGB, anisotropy) {
  return new Promise(function (resolve, reject) {
    loader.load(
      url,
      function (tex) {
        tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = anisotropy;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      reject
    );
  });
}

export async function mountEmbossCard3D(options) {
  const stage = options.stage;
  const canvas = options.canvas;
  const cardState = options.cardState;
  const getScrollTilt = options.getScrollTilt;
  const reducedMotion = !!options.reducedMotion;
  const basePath = options.basePath || '';

  if (!stage || !canvas) return null;

  // Test WebGL availability cleanly
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });
  } catch (e) {
    return null;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  scene.environment = buildStudioEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(30, 85.5 / 54, 0.5, 100);
  camera.position.set(0, 0, 13.8);

  // True CR80 proportions (85.5 x 54.0 mm, corner radius ~3.18 mm)
  const W = 8.55;
  const H = 5.40;
  const R = 0.318;
  const T = 0.088;
  const BEVEL_T = 0.014;
  const BEVEL_S = 0.012;

  const cardGroup = new THREE.Group();
  scene.add(cardGroup);

  // Beveled metallic brushed gunmetal core body
  const coreShape = createRoundedCardShape(W, H, R);
  const coreGeom = new THREE.ExtrudeGeometry(coreShape, {
    depth: T,
    bevelEnabled: true,
    bevelThickness: BEVEL_T,
    bevelSize: BEVEL_S,
    bevelSegments: 3,
    curveSegments: 28
  });
  coreGeom.center();

  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b423f,
    metalness: 0.85,
    roughness: 0.28,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.4
  });
  const coreMesh = new THREE.Mesh(coreGeom, coreMat);
  cardGroup.add(coreMesh);

  // Load high-precision factory-derived PBR maps in parallel
  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
  const cardBase = basePath + 'assets/card/';

  const [
    frontColor,
    frontNormal,
    frontPbr,
    backColor,
    backNormal,
    backPbr
  ] = await Promise.all([
    loadTexture(loader, cardBase + 'card_front.webp', true, maxAniso),
    loadTexture(loader, cardBase + 'card_front_normal.webp', false, maxAniso),
    loadTexture(loader, cardBase + 'card_front_pbr.webp', false, maxAniso),
    loadTexture(loader, cardBase + 'card_back.webp', true, maxAniso),
    loadTexture(loader, cardBase + 'card_back_normal.webp', false, maxAniso),
    loadTexture(loader, cardBase + 'card_back_pbr.webp', false, maxAniso)
  ]);

  function makeFaceMaterial(albedo, normal, pbr) {
    return new THREE.MeshPhysicalMaterial({
      map: albedo,
      normalMap: normal,
      normalScale: new THREE.Vector2(1.9, 1.9),
      roughness: 1.0,
      roughnessMap: pbr,
      metalness: 1.0,
      metalnessMap: pbr,
      clearcoat: 1.0,
      clearcoatMap: pbr,
      clearcoatRoughness: 0.08,
      clearcoatNormalMap: normal,
      clearcoatNormalScale: new THREE.Vector2(2.8, 2.8),
      envMapIntensity: 1.38
    });
  }

  const capGeom = createCardCapGeometry(W, H, R);
  const capZ = T / 2 + BEVEL_T + 0.002;

  const frontMesh = new THREE.Mesh(capGeom, makeFaceMaterial(frontColor, frontNormal, frontPbr));
  frontMesh.position.z = capZ;
  cardGroup.add(frontMesh);

  const backMesh = new THREE.Mesh(capGeom, makeFaceMaterial(backColor, backNormal, backPbr));
  backMesh.position.z = -capZ;
  backMesh.rotation.y = Math.PI;
  cardGroup.add(backMesh);

  // Studio Lights (balanced so embossed bevels pop dramatically without washing out matte areas)
  const ambient = new THREE.HemisphereLight(0xeef5f0, 0x161b18, 0.55);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.75);
  keyLight.position.set(-6, 7, 9);
  scene.add(keyLight);

  const backKey = new THREE.DirectionalLight(0xe8fff2, 1.35);
  backKey.position.set(5, 6, -9);
  scene.add(backKey);

  // Dynamic grazing specular light that sweeps across raised spot-UV emboss shoulders
  const sweepLightFront = new THREE.PointLight(0xffffff, 28, 30, 1.55);
  sweepLightFront.position.set(-3.2, 2.0, 3.6);
  scene.add(sweepLightFront);

  const sweepLightBack = new THREE.PointLight(0xfff6e8, 24, 30, 1.55);
  sweepLightBack.position.set(3.0, 1.8, -3.6);
  scene.add(sweepLightBack);

  // Subtle NVG green & coyote FDE rim accents matching studio backdrop
  const rimGreen = new THREE.DirectionalLight(0x3fd482, 0.9);
  rimGreen.position.set(-10, -2, -2);
  scene.add(rimGreen);

  const rimFde = new THREE.DirectionalLight(0xc8a46b, 0.72);
  rimFde.position.set(10, -3, 2);
  scene.add(rimFde);

  // Responsive canvas sizing (includes small bleed margin around card so tilted corners never clip)
  function resize() {
    const rect = stage.getBoundingClientRect();
    const w = Math.max(200, Math.round(rect.width * 1.24));
    const h = Math.max(140, Math.round(rect.height * 1.36));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Scale camera distance gently so card occupies exact visual box inside stage frame
    camera.position.z = w / h < 1.3 ? 16.0 : 14.4;
    camera.updateProjectionMatrix();
  }
  resize();

  const resizeObserver = window.ResizeObserver ? new ResizeObserver(resize) : null;
  if (resizeObserver) resizeObserver.observe(stage);
  else window.addEventListener('resize', resize);

  // Light sweep & hover tracking state
  let autoSweep = !reducedMotion;
  let sweepPhase = 0.65;
  let manualLight = null; // { x, y } in [-1..1] for deterministic testing
  let hoverActive = false;
  let hoverX = 0;
  let hoverY = 0;
  let inViewport = true;
  let rafId = 0;
  let lastTs = performance.now();

  stage.addEventListener('pointermove', function (e) {
    if (cardState.dragging) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    hoverActive = true;
    hoverX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    hoverY = Math.max(-1, Math.min(1, -(((e.clientY - rect.top) / rect.height) * 2 - 1)));
  });

  stage.addEventListener('pointerleave', function () {
    hoverActive = false;
  });

  function renderFrame(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    // Apply shared rotation state (plus subtle scroll tilt bias)
    const biasY = getScrollTilt ? getScrollTilt() : 0;
    const rx = cardState.rotX * (Math.PI / 180);
    const ry = (cardState.rotY + biasY) * (Math.PI / 180);
    cardGroup.rotation.x = rx;
    cardGroup.rotation.y = ry;

    // Move grazing specular light to catch spot-UV bevel edges
    let lx, ly;
    if (manualLight) {
      lx = manualLight.x;
      ly = manualLight.y;
    } else if (hoverActive) {
      lx = hoverX * 1.15;
      ly = hoverY * 0.9;
    } else if (autoSweep) {
      sweepPhase += dt * 0.85;
      lx = Math.sin(sweepPhase) * 0.98;
      ly = Math.cos(sweepPhase * 0.72) * 0.52 + 0.14;
    } else {
      lx = -0.42;
      ly = 0.34;
    }

    sweepLightFront.position.set(lx * 5.2, ly * 3.6, 3.25);
    sweepLightBack.position.set(-lx * 5.2, ly * 3.6, -3.25);

    renderer.render(scene, camera);

    if (inViewport) {
      rafId = requestAnimationFrame(renderFrame);
    } else {
      rafId = 0;
    }
  }

  function startLoop() {
    if (!rafId && inViewport) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  // Render first frame synchronously, then reveal WebGL canvas smoothly over CSS3D fallback
  renderFrame(performance.now());
  stage.classList.add('is-webgl');

  // Pause rendering when Chapter 04 is offscreen (0% idle GPU usage)
  const watchTarget = document.getElementById('ch-04') || stage;
  if (window.IntersectionObserver) {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        inViewport = entry.isIntersecting;
        if (inViewport) startLoop();
      });
    }, { rootMargin: '240px 0px' });
    io.observe(watchTarget);
  } else {
    startLoop();
  }

  return {
    setAutoSweep: function (on) {
      autoSweep = !!on;
      manualLight = null;
      return autoSweep;
    },
    getAutoSweep: function () {
      return autoSweep;
    },
    setManualLight: function (x, y) {
      manualLight = (x === null || y === null) ? null : { x: x, y: y };
      if (!rafId) renderFrame(performance.now());
      else renderer.render(scene, camera);
    },
    renderOnce: function () {
      renderFrame(performance.now());
    }
  };
}
