/* ============================================================================
   <three-d-stage> — PBR έκδοση
   Drop-in αντικατάσταση του αρχικού stage.js. Ίδιο public API
   (ready / _scene / _camera / _controls / _renderer / _key / setObject),
   ώστε το scene.js να μένει ΑΘΙΚΤΟ.

   Τι προστέθηκε σε σχέση με το αρχικό:
     • Sky (Preetham) -> PMREM -> scene.environment  = πραγματικό IBL
       (το αρχικό είχε ρητά "NO environment map" — αυτό ισοπέδωνε τα υλικά)
     • ACES Filmic tone mapping + σωστό sRGB output color space
     • Ήλιος συγχρονισμένος με τον ουρανό + soft shadows υψηλής ανάλυσης
     • EffectComposer: MSAA + Ambient Occlusion (GTAO) + Bloom
     • Αναβάθμιση υλικών (νερό/γυαλί -> MeshPhysicalMaterial, anisotropy)
     • Export PNG σε αυθαίρετη ανάλυση (supersampled)
   ========================================================================== */

const CDN = 'https://unpkg.com/three@0.184.0/examples/jsm/';

class ThreeDStage extends HTMLElement {
  constructor() {
    super();
    this._readyResolve = null;
    this.ready = new Promise((res, rej) => {
      this._readyResolve = res;
      this._readyReject = rej;
    });
    // Ρυθμιζόμενες παράμετροι εικόνας
    this.params = {
      exposure:   1.05,
      elevation:  26,     // ύψος ήλιου (°)
      azimuth:    145,    // αζιμούθιο ήλιου (°)
      turbidity:  3.2,    // θολότητα ατμόσφαιρας
      rayleigh:   1.6,
      bloom:      0.32,
      ao:         true,
      envInt:     1.0,
    };
  }

  connectedCallback() {
    if (this._booted) {
      if (this._ro) this._ro.observe(this);
      if (this._renderer) this._renderer.setAnimationLoop(this._loop);
      return;
    }
    this._booted = true;
    const bg = this.getAttribute('background');
    if (bg) this.style.setProperty('--stage-bg', bg);
    this.attachShadow({ mode: 'open' });
    const st = document.createElement('style');
    st.textContent =
      ':host{display:block;position:relative;background:var(--stage-bg,#0f141c)}' +
      'canvas{display:block;width:100%;height:100%;touch-action:none}';
    this.shadowRoot.appendChild(st);
    this._boot().catch(e => {
      console.error(e);
      this._readyReject(e);
    });
  }

  disconnectedCallback() {
    if (this._renderer) this._renderer.setAnimationLoop(null);
    if (this._ro) this._ro.disconnect();
  }

  async _boot() {
    // Τα addons φορτώνονται ανεκτικά: αν κάποιο δεν βρεθεί, η σκηνή
    // εξακολουθεί να δουλεύει (χωρίς το αντίστοιχο εφέ) αντί να «μαυρίσει».
    const opt = p => import(CDN + p).catch(e => {
      console.warn('[stage] optional addon missing:', p, e.message); return null;
    });
    const [THREE, OC, SKY, EC, RP, OP, BLOOM, GTAO] = await Promise.all([
      import('three'),
      import(CDN + 'controls/OrbitControls.js'),
      opt('objects/Sky.js'),
      opt('postprocessing/EffectComposer.js'),
      opt('postprocessing/RenderPass.js'),
      opt('postprocessing/OutputPass.js'),
      opt('postprocessing/UnrealBloomPass.js'),
      opt('postprocessing/GTAOPass.js'),
    ]);
    this._hasPost = !!(EC && RP && OP);
    this._THREE = THREE;
    const P = this.params;

    /* ---------- renderer ---------- */
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,   // ώστε να δουλεύει το toDataURL
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;   // filmic, όχι linear clip
    renderer.toneMappingExposure = P.exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this._renderer = renderer;
    this.shadowRoot.appendChild(renderer.domElement);
    this._maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    this._scene = scene;

    const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 500);
    camera.position.set(3, 2.2, 4);
    this._camera = camera;

    const controls = new OC.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.495;   // να μη μπαίνει κάτω από το έδαφος
    this._controls = controls;

    /* ---------- ΟΥΡΑΝΟΣ + IBL (η μεγαλύτερη διαφορά) ---------- */
    this._pmrem = new THREE.PMREMGenerator(renderer);
    this._pmrem.compileEquirectangularShader();
    if (SKY) {
      const sky = new SKY.Sky();
      sky.scale.setScalar(45000);
      scene.add(sky);
      this._sky = sky;
    } else {
      // Fallback IBL χωρίς Sky.js: ουδέτερο studio environment
      const RE = await opt('environments/RoomEnvironment.js');
      if (RE) {
        this._envRT = this._pmrem.fromScene(new RE.RoomEnvironment(), 0.04);
        scene.environment = this._envRT.texture;
      }
      scene.background = new THREE.Color(0x0f141c);
    }

    /* ---------- ήλιος ---------- */
    const key = new THREE.DirectionalLight(0xfff2e0, 3.0);
    key.castShadow = true;
    key.shadow.mapSize.set(4096, 4096);
    key.shadow.bias = -0.00015;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 2.5;
    this._key = key;
    scene.add(key);
    scene.add(key.target);

    // Ασθενές fill από τον ουρανό ώστε οι σκιές να μη «μαυρίζουν»
    const fill = new THREE.HemisphereLight(0xbdd7ff, 0x6b6357, 0.35);
    scene.add(fill);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.ShadowMaterial({ opacity: 0.28 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this._ground = ground;
    scene.add(ground);

    this._applySun();

    /* ---------- post-processing ---------- */
    const size = new THREE.Vector2(1, 1);
    const rt = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: 4,                 // MSAA μέσα στον composer
      colorSpace: THREE.LinearSRGBColorSpace,
    });
    let composer = null;
    if (this._hasPost) {
    composer = new EC.EffectComposer(renderer, rt);
    composer.addPass(new RP.RenderPass(scene, camera));

    if (GTAO) {
      const ao = new GTAO.GTAOPass(scene, camera, 1, 1);
      ao.output = GTAO.GTAOPass.OUTPUT.Default;
      if (ao.updateGtaoMaterial) {
        ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.2,
                                thickness: 0.4, scale: 1.0, samples: 16 });
      }
      ao.enabled = P.ao;
      this._ao = ao;
      composer.addPass(ao);
    }

    if (BLOOM) {
      const bloom = new BLOOM.UnrealBloomPass(size, P.bloom, 0.75, 0.92);
      this._bloom = bloom;
      composer.addPass(bloom);
    }
    composer.addPass(new OP.OutputPass());
    }
    this._composer = composer;

    /* ---------- resize ---------- */
    const fit = () => {
      const w = this.clientWidth || 1, h = this.clientHeight || 1;
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
      if (this._ao) this._ao.setSize(w, h);
      if (this._bloom) this._bloom.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    fit();
    this._ro = new ResizeObserver(fit);
    this._loop = () => {
      controls.update();
      if (composer) composer.render(); else renderer.render(scene, camera);
    };
    if (this.isConnected) {
      this._ro.observe(this);
      renderer.setAnimationLoop(this._loop);
    }

    this._readyResolve({ THREE });
  }

  /** Ενημέρωση ουρανού + θέσης ήλιου + regeneration του environment map. */
  _applySun() {
    const THREE = this._THREE, P = this.params, sky = this._sky;
    if (!sky) {
      this._renderer.toneMappingExposure = P.exposure;
      if (this._bloom) this._bloom.strength = P.bloom;
      if (this._ao) this._ao.enabled = P.ao;
      return;
    }
    const u = sky.material.uniforms;
    u.turbidity.value = P.turbidity;
    u.rayleigh.value = P.rayleigh;
    u.mieCoefficient.value = 0.006;
    u.mieDirectionalG.value = 0.8;

    const phi = THREE.MathUtils.degToRad(90 - P.elevation);
    const theta = THREE.MathUtils.degToRad(P.azimuth);
    const sun = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    u.sunPosition.value.copy(sun);

    this._key.position.copy(sun).multiplyScalar(60);
    // Θερμότερος και ασθενέστερος ήλιος όσο χαμηλώνει
    const t = Math.max(0, Math.min(1, P.elevation / 45));
    this._key.intensity = 0.7 + 2.6 * t;
    this._key.color.setHSL(0.09 - 0.03 * t, 0.55 - 0.35 * t, 0.5 + 0.08 * t);

    // Ξαναχτίζουμε το IBL από τον ουρανό
    if (this._envRT) this._envRT.dispose();
    this._envRT = this._pmrem.fromScene(this._sky, 0.04);
    this._scene.environment = this._envRT.texture;
    this._scene.environmentIntensity = this.params.envInt;
    this._renderer.toneMappingExposure = P.exposure;
    if (this._bloom) this._bloom.strength = P.bloom;
    if (this._ao) this._ao.enabled = P.ao;
  }

  /** Δημόσιο: εφαρμογή αλλαγμένων params. */
  refresh() { if (this._sky) this._applySun(); }

  /** Αναβάθμιση υλικών χωρίς πείραγμα του scene.js. */
  _upgradeMaterials(object) {
    const THREE = this._THREE;
    const seen = new Set();
    object.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m, i) => {
        if (!m || seen.has(m.uuid)) return;
        seen.add(m.uuid);
        if (m.map) {
          m.map.anisotropy = this._maxAniso;
          m.map.colorSpace = THREE.SRGBColorSpace;
          m.map.needsUpdate = true;
        }
        if (m.isMeshStandardMaterial) m.envMapIntensity = 1.0;

        // Νερό πισίνας -> φυσικό υλικό με διαφάνεια/διάθλαση
        if (m.name === 'water') {
          const w = new THREE.MeshPhysicalMaterial({
            name: 'water',
            color: 0x2f8fa8, roughness: 0.045, metalness: 0.0,
            transmission: 0.72, thickness: 0.55, ior: 1.333,
            transparent: true, opacity: 0.92,
            clearcoat: 1.0, clearcoatRoughness: 0.03,
            envMapIntensity: 1.35,
          });
          if (Array.isArray(o.material)) o.material[i] = w; else o.material = w;
        }
        // Γυαλί
        if (m.name === 'glass') {
          const g = new THREE.MeshPhysicalMaterial({
            name: 'glass',
            color: 0xdfefff, roughness: 0.03, metalness: 0.0,
            transmission: 0.9, thickness: 0.25, ior: 1.5,
            transparent: true, opacity: 0.55,
            emissive: m.emissive, emissiveIntensity: m.emissiveIntensity || 0,
            envMapIntensity: 1.4,
          });
          if (Array.isArray(o.material)) o.material[i] = g; else o.material = g;
        }
        // Μάρμαρο / λάκα: λίγο clearcoat
        if (m.name === 'marble' || m.name === 'lacquer') {
          m.clearcoat = 0.35; m.clearcoatRoughness = 0.25;
        }
      });
    });
  }

  setObject(object) {
    const THREE = this._THREE;
    if (!THREE) throw new Error('three-d-stage: not ready — await stage.ready first');
    if (this._object) this._scene.remove(this._object);
    this._object = object;
    this._upgradeMaterials(object);

    const box = new THREE.Box3().setFromObject(object);
    if (!box.isEmpty()) {
      this._ground.position.y = box.min.y;
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const dist = (sphere.radius / Math.tan((this._camera.fov * Math.PI) / 360)) * 1.35;
      const dir = new THREE.Vector3(1, 0.55, 1.25).normalize();
      this._camera.position.copy(sphere.center).add(dir.multiplyScalar(dist));
      this._camera.near = Math.max(dist / 200, 0.01);
      this._camera.far = dist * 100;
      this._camera.updateProjectionMatrix();
      this._controls.target.copy(sphere.center);
      this._controls.update();

      // Σφιχτό shadow frustum = καθαρές σκιές
      const span = sphere.radius * 1.6;
      const c = this._key.shadow.camera;
      c.left = -span; c.right = span; c.top = span; c.bottom = -span;
      c.near = 0.5; c.far = 200;
      c.updateProjectionMatrix();
      this._key.target.position.copy(sphere.center);
      this._key.target.updateMatrixWorld();
    }
    this._scene.add(object);
  }

  /** Κάτοψη-ίσα αξονομετρική θέα (ίδιοι άξονες με το HA background). */
  setAxonometric(azimuthDeg = 6, elevationDeg = 68) {
    const THREE = this._THREE;
    if (!this._object) return;
    const box = new THREE.Box3().setFromObject(this._object);
    const s = box.getBoundingSphere(new THREE.Sphere());
    const az = THREE.MathUtils.degToRad(azimuthDeg);
    const el = THREE.MathUtils.degToRad(elevationDeg);
    const d = (s.radius / Math.tan((this._camera.fov * Math.PI) / 360)) * 1.25;
    this._camera.position.set(
      s.center.x + d * Math.cos(el) * Math.sin(az),
      s.center.y + d * Math.sin(el),
      s.center.z + d * Math.cos(el) * Math.cos(az)
    );
    this._controls.target.copy(s.center);
    this._controls.update();
  }

  /** Export PNG σε υψηλή ανάλυση με supersampling. */
  async exportPNG(width = 1000, height = 1250, ss = 2, filename = 'render.png') {
    const r = this._renderer, cam = this._camera;
    const oldSize = new this._THREE.Vector2();
    r.getSize(oldSize);
    const oldPR = r.getPixelRatio();
    const oldAspect = cam.aspect;

    r.setPixelRatio(ss);
    r.setSize(width, height, false);
    if (this._composer) this._composer.setSize(width, height);
    if (this._ao) this._ao.setSize(width, height);
    if (this._bloom) this._bloom.setSize(width, height);
    cam.aspect = width / height;
    cam.updateProjectionMatrix();

    if (this._composer) this._composer.render();
    else r.render(this._scene, cam);
    const url = r.domElement.toDataURL('image/png');

    // Επαναφορά
    r.setPixelRatio(oldPR);
    r.setSize(oldSize.x, oldSize.y, false);
    if (this._composer) this._composer.setSize(oldSize.x, oldSize.y);
    if (this._ao) this._ao.setSize(oldSize.x, oldSize.y);
    if (this._bloom) this._bloom.setSize(oldSize.x, oldSize.y);
    cam.aspect = oldAspect;
    cam.updateProjectionMatrix();

    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    return url;
  }
}

customElements.define('three-d-stage', ThreeDStage);
