// 真實人體 3D 解剖檢視器（Three.js + GLTFLoader，零外部 CDN 相依）
// 單一輕量整併檔（anatomy-bio7.glb）一次載入後 0 秒原地切換全部 8 套系統
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

export class AnatomyViewer3D {
  constructor(canvas, overlayEl, { modelUrl, onSelect, onNeedResetState, onProgress, onReady, onError }) {
    this.canvas = canvas;
    this.overlayEl = overlayEl;
    this.onSelect = onSelect;
    this.onNeedResetState = onNeedResetState;
    this.onProgress = onProgress;
    this.onReady = onReady;
    this.onError = onError;

    this.organs = {};
    this.systemConfig = null;
    this.modelReady = false;

    this.showShell = true;
    this.showLabels = true;
    this.selectedOrgan = null;
    this.activeSet = new Set();
    this.stateOpacityOverrides = {};
    this.clock = new THREE.Clock();

    this.glbMeshesByName = new Map(); // canonicalMeshName -> THREE.Mesh[]
    this.glbBoundsByName = new Map(); // canonicalMeshName -> THREE.Box3
    this.allGlbMeshes = [];
    this.skinMeshes = [];

    this.meshToOrgan = new Map();
    this.organMeshes = new Map(); // organId -> THREE.Mesh[]
    this.cameraTargets = new Map(); // organId -> THREE.Vector3 (for camera focus)
    this.labelAnchors = new Map(); // organId -> THREE.Vector3 (snapped onto actual mesh surface/interior)
    this.contextRefItems = []; // [{ cfg, meshes, btn, line, dot, anchor }]
    this.currentStateCfg = null;
    this.pickables = [];
    this.labelEls = new Map();
    this.leaderSvg = null;
    this.sideBadges = null;
    this.kneeCueEls = [];
    this.kneeMarkers = null;
    this.compassEls = [];

    this.bodyCenter = new THREE.Vector3(0, 0.90, 0);
    this.bodyHeight = 1.72;
    this.groundY = 0.01;
    this.camAnim = null;

    this._initThree();
    this._bindEvents();
    this._resize();
    this._loadModel(modelUrl);
    this._loop();
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.03, 30);
    this.camera.position.set(0.35, 1.05, 2.75);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = true;
    this.controls.minDistance = 0.22;
    this.controls.maxDistance = 4.2;
    this.controls.target.copy(this.bodyCenter);
    this.controls.addEventListener('start', () => {
      this.camAnim = null; // 使用者手動操作時立刻讓出鏡頭控制
    });

    // 柔和明亮的科學教材三點打光
    const hemi = new THREE.HemisphereLight(0xf8fbff, 0x9fb3c8, 1.18);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 1.35);
    key.position.set(2.4, 3.8, 3.4);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xdbeafe, 0.65);
    fill.position.set(-2.6, 1.6, 1.5);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xe0f2fe, 0.85);
    rim.position.set(0.2, 2.4, -3.2);
    this.scene.add(rim);

    // 底部方向參考環（位於雙腳 y = 0.01）
    const ringGeo = new THREE.RingGeometry(0.30, 0.316, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide
    });
    this.baseRing = new THREE.Mesh(ringGeo, ringMat);
    this.baseRing.position.set(0, 0.01, 0);
    this.scene.add(this.baseRing);

    // 供系統動態建立輔助構造的群組（切換系統時自動釋放重建）
    this.proceduralGroup = new THREE.Group();
    this.scene.add(this.proceduralGroup);

    this.raycaster = new THREE.Raycaster();
  }

  _loadModel(modelUrl) {
    const urls = Array.isArray(modelUrl) ? modelUrl : [modelUrl];
    const loader = new GLTFLoader();
    const progressByIdx = urls.map(() => 0);

    const reportProgress = () => {
      if (!this.onProgress) return;
      const avg = progressByIdx.reduce((a, b) => a + b, 0) / urls.length;
      this.onProgress(Math.min(99, Math.round(avg)));
    };

    const loadOne = (url, idx) => new Promise((resolve, reject) => {
      loader.load(
        url,
        (gltf) => {
          progressByIdx[idx] = 100;
          reportProgress();
          resolve(gltf);
        },
        (evt) => {
          if (evt.total) {
            progressByIdx[idx] = Math.min(99, (evt.loaded / evt.total) * 100);
            reportProgress();
          }
        },
        reject
      );
    });

    const groupNames = new Set(['skin', 'skeleton', 'muscles', 'organs', 'vessels', 'nerves', 'Scene', 'RootNode']);
    const resolveCanonicalName = (obj) => {
      let cur = obj;
      let fallback = '';
      for (let d = 0; d < 4 && cur; d++) {
        if (cur.name) {
          const stripped = cur.name.replace(/_\d+$/, '');
          if (stripped === 'skin') return 'skin';
          if (!groupNames.has(stripped)) return stripped;
          if (!fallback) fallback = stripped;
        }
        cur = cur.parent;
      }
      return fallback || (obj.name || '');
    };

    Promise.all(urls.map(loadOne)).then((gltfs) => {
      for (const gltf of gltfs) {
        const root = gltf.scene;
        this.scene.add(root);
        root.updateMatrixWorld(true);
        const batchByName = new Map();

        root.traverse((obj) => {
          if (!obj.isMesh) return;
          const name = resolveCanonicalName(obj);

          if (name === 'skin') {
            obj.visible = this.showShell;
            obj.renderOrder = 10;
            obj.material = new THREE.ShaderMaterial({
              transparent: true,
              depthWrite: false,
              side: THREE.FrontSide,
              uniforms: {
                uEdgeColor: { value: new THREE.Color('#5a86ab') },
                uFillColor: { value: new THREE.Color('#c8dff0') }
              },
              vertexShader: `
                varying vec3 vNormalW;
                varying vec3 vViewDir;
                void main() {
                  vec4 wp = modelMatrix * vec4(position, 1.0);
                  vNormalW = normalize(mat3(modelMatrix) * normal);
                  vViewDir = normalize(cameraPosition - wp.xyz);
                  gl_Position = projectionMatrix * viewMatrix * wp;
                }
              `,
              fragmentShader: `
                uniform vec3 uEdgeColor;
                uniform vec3 uFillColor;
                varying vec3 vNormalW;
                varying vec3 vViewDir;
                void main() {
                  float ndv = clamp(abs(dot(normalize(vNormalW), normalize(vViewDir))), 0.0, 1.0);
                  float rim = pow(1.0 - ndv, 2.35);
                  float alpha = clamp(0.025 + rim * 0.42, 0.025, 0.44);
                  vec3 col = mix(uFillColor, uEdgeColor, smoothstep(0.15, 0.85, rim));
                  gl_FragColor = vec4(col, alpha);
                }
              `
            });
            this.skinMeshes.push(obj);
            return;
          }

          obj.visible = false;
          obj.userData.canonicalName = name;
          this.allGlbMeshes.push(obj);
          if (!batchByName.has(name)) batchByName.set(name, []);
          batchByName.get(name).push(obj);
        });

        // 若後續模型檔包含同名構造（如局部更新檔），直接覆寫取代舊網格
        for (const [name, list] of batchByName) {
          const prev = this.glbMeshesByName.get(name);
          if (prev) prev.forEach(m => { m.visible = false; });
          this.glbMeshesByName.set(name, list);
        }
      }

      // 校正氣管與主支氣管下端角度：以喉部接合處（氣管上端）為支點將下段向前旋轉 13.5°，
      // 使氣管與左右支氣管全程位於食道前方並對齊肺門，避免下段偏背側與食道重疊
      const airwayPivot = new THREE.Group();
      airwayPivot.name = 'airway_alignment_pivot';
      airwayPivot.position.set(0, 1.472, 0.0146);
      this.scene.add(airwayPivot);
      airwayPivot.updateMatrixWorld(true);
      for (const airwayName of ['hra_trachea', 'hra_main_bronchus']) {
        const list = this.glbMeshesByName.get(airwayName);
        if (!list) continue;
        for (const m of list) {
          airwayPivot.attach(m);
        }
      }
      airwayPivot.rotation.x = THREE.MathUtils.degToRad(-13.5);
      airwayPivot.updateMatrixWorld(true);

      for (const [name, list] of this.glbMeshesByName) {
        const box = new THREE.Box3();
        for (const m of list) box.expandByObject(m);
        if (!box.isEmpty()) this.glbBoundsByName.set(name, box);
      }

      const fullBox = new THREE.Box3();
      if (this.skinMeshes.length) {
        this.skinMeshes.forEach(m => fullBox.expandByObject(m));
      }
      if (!fullBox.isEmpty()) {
        fullBox.getCenter(this.bodyCenter);
        const size = fullBox.getSize(new THREE.Vector3());
        this.bodyHeight = size.y || 1.72;
        this.groundY = fullBox.min.y + 0.01;
        this.baseRing.position.set(this.bodyCenter.x, this.groundY, this.bodyCenter.z);
      }

      this.modelReady = true;
      if (this.systemConfig) {
        this._applySystemToScene(true);
      }
      if (this.onProgress) this.onProgress(100);
      if (this.onReady) this.onReady();
    }).catch((err) => {
      if (this.onError) this.onError(err);
    });
  }

  // 原地切換 3D 人體系統（不重載 GLB 模型，0 秒切換）
  setSystem(systemConfig, organsMap, { immediateCamera = false } = {}) {
    this.systemConfig = systemConfig;
    this.organs = organsMap;
    this.selectedOrgan = null;
    this.activeSet = new Set(Object.keys(organsMap));
    this.stateOpacityOverrides = {};

    this._buildLabels();
    if (this.modelReady) {
      this._applySystemToScene(immediateCamera);
    }
  }

  _clearProceduralGroup() {
    while (this.proceduralGroup.children.length) {
      const child = this.proceduralGroup.children[0];
      this.proceduralGroup.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
          else obj.material.dispose();
        }
      });
    }
  }

  _makeStdMat(hex, opacity = 1) {
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness: 0.42,
      metalness: 0.05,
      transparent: true,
      opacity,
      depthWrite: opacity >= 0.99
    });
  }

  _registerProceduralMesh(organId, mesh, baseHex, opacity, meshName = 'procedural') {
    mesh.renderOrder = opacity < 1 ? 2 : 0;
    mesh.userData.organId = organId;
    mesh.userData.meshName = meshName;
    mesh.userData.baseColor = new THREE.Color(baseHex);
    mesh.userData.defaultOpacity = opacity;
    this.proceduralGroup.add(mesh);
    this.organMeshes.get(organId).push(mesh);
    this.meshToOrgan.set(mesh, organId);
    this.pickables.push(mesh);
  }

  _getBoxCenter(name, fallback) {
    const b = this.glbBoundsByName.get(name);
    return b ? b.getCenter(new THREE.Vector3()) : fallback.clone();
  }

  // 直接從真實網格頂點中找出最接近候選點的表面座標（確保標籤引線絕對不落在空白處）
  _snapPointToMeshes(meshes, candidate) {
    let bestDistSq = Infinity;
    const best = candidate.clone();
    const v = new THREE.Vector3();
    for (const m of meshes) {
      if (!m || !m.geometry || !m.geometry.attributes || !m.geometry.attributes.position) continue;
      m.updateMatrixWorld(true);
      const pos = m.geometry.attributes.position;
      const count = pos.count;
      const step = count > 2400 ? Math.ceil(count / 1200) : 1;
      for (let i = 0; i < count; i += step) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        const d2 = v.distanceToSquared(candidate);
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          best.copy(v);
        }
      }
    }
    return best;
  }

  // 直接依 hra_spinal_cord 真實頂點切片計算指定高度的脊髓中心座標（確保神經端點與脊髓實際接合）
  _getSpinalCordPointAtY(targetY, fallbackZ = -0.09) {
    const list = this.glbMeshesByName.get('hra_spinal_cord');
    if (!list || !list.length) return new THREE.Vector3(0, targetY, fallbackZ);
    const v = new THREE.Vector3();
    let sx = 0, sy = 0, sz = 0, n = 0;
    let bestZMin = Infinity, bestZMax = -Infinity;
    for (const m of list) {
      m.updateMatrixWorld(true);
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        if (Math.abs(v.y - targetY) <= 0.022) {
          sx += v.x; sy += v.y; sz += v.z; n++;
          if (v.z < bestZMin) bestZMin = v.z;
          if (v.z > bestZMax) bestZMax = v.z;
        }
      }
    }
    if (n > 0) {
      return new THREE.Vector3(sx / n, sy / n, sz / n);
    }
    return this._snapPointToMeshes(list, new THREE.Vector3(0, targetY, fallbackZ));
  }

  _getSpinalCordPoints() {
    const bs = this.glbBoundsByName.get('brainstem');
    const cSpine = this.glbBoundsByName.get('spine_cervical');
    const tSpine = this.glbBoundsByName.get('spine_thoracic');
    const lSpine = this.glbBoundsByName.get('spine_lumbar');

    const topY = bs ? bs.min.y + 0.012 : 1.555;
    const topZ = bs ? (bs.min.z + bs.max.z) * 0.5 - 0.010 : -0.036;
    const cY = cSpine ? (cSpine.min.y + cSpine.max.y) * 0.5 : 1.49;
    const cZ = cSpine ? (cSpine.min.z + cSpine.max.z) * 0.5 : -0.044;
    const tTopY = tSpine ? tSpine.max.y - 0.03 : 1.42;
    const tMidY = tSpine ? (tSpine.min.y + tSpine.max.y) * 0.5 : 1.29;
    const tZ = tSpine ? (tSpine.min.z + tSpine.max.z) * 0.5 : -0.052;
    const lTopY = lSpine ? lSpine.max.y : 1.155;
    const lBotY = lSpine ? lSpine.min.y + 0.045 : 1.02;
    const lZ = lSpine ? (lSpine.min.z + lSpine.max.z) * 0.5 - 0.004 : -0.038;

    return [
      new THREE.Vector3(0, topY, topZ),
      new THREE.Vector3(0, cY, cZ),
      new THREE.Vector3(0, tTopY, tZ + 0.004),
      new THREE.Vector3(0, tMidY, tZ),
      new THREE.Vector3(0, lTopY, lZ - 0.005),
      new THREE.Vector3(0, lBotY, lZ)
    ];
  }

  _buildProceduralForOrgan(organ) {
    const kind = organ.procedural;
    if (!kind) return;
    const baseHex = organ.color;
    const opacity = organ.defaultOpacity ?? 1;

    if (kind === 'adrenalBranches') {
      const adrenalNames = ['adrenal_l', 'adrenal_r'];
      for (const aname of adrenalNames) {
        const abox = this.glbBoundsByName.get(aname);
        if (!abox) continue;
        const aCtr = abox.getCenter(new THREE.Vector3());
        const startY = Math.max(1.12, Math.min(1.26, aCtr.y + 0.055));
        const p0 = this._getSpinalCordPointAtY(startY, -0.105);
        const p1 = new THREE.Vector3(aCtr.x * 0.55, (p0.y + aCtr.y) * 0.5 + 0.008, (p0.z + aCtr.z) * 0.5 - 0.008);
        const p2 = aCtr.clone();
        const bCurve = new THREE.CatmullRomCurve3([p0, p1, p2]);
        const bMesh = new THREE.Mesh(
          new THREE.TubeGeometry(bCurve, 18, 0.0038, 8, false),
          this._makeStdMat(baseHex, opacity)
        );
        this._registerProceduralMesh(organ.id, bMesh, baseHex, opacity, 'adrenal_nerve_branch');
      }
      return;
    }

    if (kind === 'spinalCord' || kind === 'adrenalNerves') {
      const pts = this._getSpinalCordPoints();
      const cordCurve = new THREE.CatmullRomCurve3(pts);
      const cordRadius = kind === 'spinalCord' ? 0.0068 : 0.0052;
      const cordMesh = new THREE.Mesh(
        new THREE.TubeGeometry(cordCurve, 40, cordRadius, 10, false),
        this._makeStdMat(baseHex, opacity)
      );
      this._registerProceduralMesh(organ.id, cordMesh, baseHex, opacity, 'procedural_spinal_cord');

      if (kind === 'adrenalNerves') {
        const adrenalNames = ['adrenal_l', 'adrenal_r'];
        for (const aname of adrenalNames) {
          const abox = this.glbBoundsByName.get(aname);
          if (!abox) continue;
          const aCtr = abox.getCenter(new THREE.Vector3());
          // 從脊髓下胸段對應高度分出神經連向腎上腺
          const tParam = 0.72;
          const p0 = cordCurve.getPoint(tParam);
          p0.y = Math.max(1.06, Math.min(1.26, aCtr.y + 0.055));
          const p1 = new THREE.Vector3(aCtr.x * 0.55, (p0.y + aCtr.y) * 0.5 + 0.008, (p0.z + aCtr.z) * 0.5 - 0.012);
          const p2 = aCtr.clone();
          const bCurve = new THREE.CatmullRomCurve3([p0, p1, p2]);
          const bMesh = new THREE.Mesh(
            new THREE.TubeGeometry(bCurve, 18, 0.0038, 8, false),
            this._makeStdMat(baseHex, opacity)
          );
          this._registerProceduralMesh(organ.id, bMesh, baseHex, opacity, 'adrenal_nerve_branch');
        }
      }
      return;
    }

    if (kind === 'cranialNervePaths') {
      const bsCtr = this._getBoxCenter('brainstem', new THREE.Vector3(0, 1.583, -0.026));
      const brainCtr = this._getBoxCenter('brain', new THREE.Vector3(0, 1.650, -0.021));
      const tongueCtr = this._getBoxCenter('tongue', new THREE.Vector3(0, 1.523, 0.039));
      const salBox = this.glbBoundsByName.get('hra_salivary');
      const salCtr = salBox ? salBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 1.530, 0.020);
      const salHalfX = salBox ? Math.max(0.036, (salBox.max.x - salBox.min.x) * 0.42) : 0.044;

      // 雙側視神經：眼 → 大腦底部視覺路徑
      for (const side of ['hra_eye_l', 'hra_eye_r']) {
        const eBox = this.glbBoundsByName.get(side) || this.glbBoundsByName.get(side.replace('hra_', ''));
        if (!eBox) continue;
        const eCtr = eBox.getCenter(new THREE.Vector3());
        const sign = side.endsWith('_l') ? 1 : -1;
        const p0 = new THREE.Vector3(eCtr.x, eCtr.y, eBox.min.z + 0.004);
        const p1 = new THREE.Vector3(sign * 0.011, eCtr.y + 0.008, 0.008);
        const p2 = new THREE.Vector3(sign * 0.022, brainCtr.y - 0.020, brainCtr.z - 0.022);
        const opticCurve = new THREE.CatmullRomCurve3([p0, p1, p2]);
        const mesh = new THREE.Mesh(
          new THREE.TubeGeometry(opticCurve, 20, 0.0034, 8, false),
          this._makeStdMat(baseHex, opacity)
        );
        this._registerProceduralMesh(organ.id, mesh, baseHex, opacity, `optic_${side}`);
      }

      // 腦神經 → 舌頭（頭部肌肉動器）與 唾腺（耳前臉頰與下頷周圍之腺體動器）
      for (const sign of [-1, 1]) {
        const toTongue = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sign * 0.008, bsCtr.y - 0.010, bsCtr.z + 0.012),
          new THREE.Vector3(sign * 0.018, 1.542, 0.008),
          new THREE.Vector3(sign * 0.008, tongueCtr.y, tongueCtr.z - 0.004)
        ]);
        const m1 = new THREE.Mesh(
          new THREE.TubeGeometry(toTongue, 16, 0.0028, 8, false),
          this._makeStdMat(baseHex, opacity)
        );
        this._registerProceduralMesh(organ.id, m1, baseHex, opacity, 'nerve_to_tongue');

        const toSalivary = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sign * 0.010, bsCtr.y - 0.014, bsCtr.z + 0.010),
          new THREE.Vector3(sign * (salHalfX * 0.68), salCtr.y + 0.018, salCtr.z - 0.006),
          new THREE.Vector3(sign * salHalfX, salCtr.y + 0.006, salCtr.z - 0.002)
        ]);
        const m2 = new THREE.Mesh(
          new THREE.TubeGeometry(toSalivary, 16, 0.0028, 8, false),
          this._makeStdMat(baseHex, opacity)
        );
        this._registerProceduralMesh(organ.id, m2, baseHex, opacity, 'nerve_to_salivary');
      }
      return;
    }

    if (kind === 'kneeReflexNerves') {
      const cordBox = this.glbBoundsByName.get('hra_spinal_cord');
      const lumbarBaseY = cordBox ? cordBox.min.y + 0.028 : 1.112;
      // 直接從 hra_spinal_cord 實際網格頂點取得腰段脊髓座標，確保感覺與運動神經真正接合脊髓（不懸空）
      const cordSensoryPt = this._getSpinalCordPointAtY(lumbarBaseY + 0.030, -0.088);
      const cordMotorPt = this._getSpinalCordPointAtY(lumbarBaseY, -0.082);
      const quadBox = this.glbBoundsByName.get('quadriceps_l');
      const quadCtr = quadBox ? quadBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0.091, 0.666, 0.005);

      // 1. 膝蓋下方橘色圓點：敲擊處（不直接連神經；敲擊此處會拉動上方大腿肌肉）
      const tapPos = new THREE.Vector3(
        quadCtr.x - 0.004,
        quadBox ? quadBox.min.y + 0.045 : 0.425,
        quadBox ? quadBox.max.z + 0.004 : 0.045
      );
      const tapSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.010, 16, 16),
        this._makeStdMat('#ea580c', opacity)
      );
      tapSphere.position.copy(tapPos);
      this._registerProceduralMesh(organ.id, tapSphere, '#ea580c', opacity, 'knee_tap_dot');

      // 2. 大腿前側肌肉內的受器位置（感受拉張刺激）
      const receptorPos = new THREE.Vector3(
        quadCtr.x + 0.008,
        quadCtr.y - 0.030,
        quadBox ? quadBox.max.z - 0.008 : 0.036
      );
      const recSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.009, 16, 16),
        this._makeStdMat('#f59e0b', opacity)
      );
      recSphere.position.copy(receptorPos);
      this._registerProceduralMesh(organ.id, recSphere, '#f59e0b', opacity, 'knee_receptor_dot');
      this.kneeMarkers = { tapPos, receptorPos };

      // 3. 感覺神經（大腿肌肉內的受器 → 實接腰段脊髓背側）
      const sensoryCurve = new THREE.CatmullRomCurve3([
        receptorPos.clone(),
        new THREE.Vector3(quadCtr.x + 0.012, quadCtr.y + 0.09, 0.004),
        new THREE.Vector3(0.064, 0.92, -0.042),
        new THREE.Vector3(0.026, cordSensoryPt.y - 0.012, cordSensoryPt.z - 0.005),
        new THREE.Vector3(cordSensoryPt.x + 0.002, cordSensoryPt.y, cordSensoryPt.z - 0.002)
      ]);
      const sensoryMesh = new THREE.Mesh(
        new THREE.TubeGeometry(sensoryCurve, 34, 0.0046, 8, false),
        this._makeStdMat('#f59e0b', opacity)
      );
      this._registerProceduralMesh(organ.id, sensoryMesh, '#f59e0b', opacity, 'knee_sensory_nerve');

      // 4. 運動神經（實接腰段脊髓腹側 → 大腿前側肌肉）
      const motorCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cordMotorPt.x + 0.003, cordMotorPt.y, cordMotorPt.z + 0.002),
        new THREE.Vector3(0.028, cordMotorPt.y - 0.018, cordMotorPt.z + 0.012),
        new THREE.Vector3(0.066, 0.90, -0.022),
        new THREE.Vector3(quadCtr.x - 0.008, 0.75, 0.020),
        new THREE.Vector3(quadCtr.x - 0.006, 0.67, 0.026)
      ]);
      const motorMesh = new THREE.Mesh(
        new THREE.TubeGeometry(motorCurve, 32, 0.0044, 8, false),
        this._makeStdMat('#eab308', opacity)
      );
      this._registerProceduralMesh(organ.id, motorMesh, '#eab308', opacity, 'knee_motor_nerve');

      // 運動神經進入大腿前側肌肉的分支
      const twig = new THREE.CatmullRomCurve3([
        new THREE.Vector3(quadCtr.x - 0.008, 0.75, 0.020),
        new THREE.Vector3(quadCtr.x + 0.014, 0.70, 0.028),
        new THREE.Vector3(quadCtr.x + 0.016, 0.64, 0.026)
      ]);
      const twigMesh = new THREE.Mesh(
        new THREE.TubeGeometry(twig, 14, 0.0032, 8, false),
        this._makeStdMat('#eab308', opacity)
      );
      this._registerProceduralMesh(organ.id, twigMesh, '#eab308', opacity, 'knee_motor_twig');
      return;
    }

    if (kind === 'testes') {
      const repBox = this.glbBoundsByName.get('reproductive_other');
      const cx = repBox ? (repBox.min.x + repBox.max.x) * 0.5 : 0.0;
      // 依 BP3D 原始陰囊內左右睪丸精確座標建立平滑卵圓形構造（取代原低面破洞網格）
      const geo = new THREE.SphereGeometry(1, 24, 18);
      for (const [sign, name] of [[-1, 'testis_r'], [1, 'testis_l']]) {
        const mesh = new THREE.Mesh(geo, this._makeStdMat(baseHex, opacity));
        mesh.scale.set(0.013, 0.020, 0.015);
        mesh.position.set(cx + sign * 0.019, 0.792, 0.048);
        mesh.rotation.z = sign * -0.14;
        this._registerProceduralMesh(organ.id, mesh, baseHex, opacity, name);
      }
      return;
    }

    if (kind === 'thyroid') {
      const tBox = this.glbBoundsByName.get('hra_trachea') || this.glbBoundsByName.get('trachea');
      const tCtr = tBox ? tBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 1.420, -0.006);
      const yBase = tBox ? tBox.max.y - 0.024 : 1.455;
      const zFront = tBox ? tBox.max.z - 0.004 : 0.014;

      // 左右葉（包覆氣管前外側的柔和蝴蝶翼狀）
      for (const sign of [-1, 1]) {
        const lobeGeo = new THREE.SphereGeometry(1, 22, 18);
        const lobe = new THREE.Mesh(lobeGeo, this._makeStdMat(baseHex, opacity));
        lobe.scale.set(0.0125, 0.023, 0.0125);
        lobe.position.set(tCtr.x + sign * 0.0185, yBase, zFront - 0.006);
        lobe.rotation.z = sign * 0.16;
        lobe.rotation.y = -sign * 0.28;
        this._registerProceduralMesh(organ.id, lobe, baseHex, opacity, sign > 0 ? 'thyroid_lobe_l' : 'thyroid_lobe_r');
      }
      // 中央峽部（跨越氣管正前方）
      const isthmus = new THREE.Mesh(
        new THREE.SphereGeometry(1, 18, 14),
        this._makeStdMat(baseHex, opacity)
      );
      isthmus.scale.set(0.017, 0.0085, 0.0055);
      isthmus.position.set(tCtr.x, yBase - 0.006, zFront + 0.001);
      this._registerProceduralMesh(organ.id, isthmus, baseHex, opacity, 'thyroid_isthmus');
      return;
    }

    if (kind === 'parathyroid') {
      const tBox = this.glbBoundsByName.get('hra_trachea') || this.glbBoundsByName.get('trachea');
      const tCtr = tBox ? tBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 1.420, -0.006);
      const yBase = tBox ? tBox.max.y - 0.024 : 1.455;
      const zBack = tBox ? tBox.max.z - 0.022 : -0.004;

      // 四顆副甲狀腺（左右各上下兩顆，嵌於甲狀腺背面）
      const offsets = [
        [0.0195, 0.010, zBack],
        [0.0195, -0.010, zBack],
        [-0.0195, 0.010, zBack],
        [-0.0195, -0.010, zBack]
      ];
      offsets.forEach(([ox, oy, oz], idx) => {
        const gland = new THREE.Mesh(
          new THREE.SphereGeometry(1, 16, 14),
          this._makeStdMat(baseHex, opacity)
        );
        gland.scale.set(0.0040, 0.0052, 0.0036);
        gland.position.set(tCtr.x + ox, yBase + oy, oz);
        this._registerProceduralMesh(organ.id, gland, baseHex, opacity, `parathyroid_${idx + 1}`);
      });
      return;
    }

    if (kind === 'pulmonaryArtery') {
      const hBox = this.glbBoundsByName.get('heart');
      const hCtr = hBox ? hBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0.022, 1.305, 0.023);
      const lLung = this._getBoxCenter('hra_lung_l', new THREE.Vector3(0.073, 1.318, -0.002));
      const rLung = this._getBoxCenter('hra_lung_r', new THREE.Vector3(-0.055, 1.259, -0.003));

      const forkPt = new THREE.Vector3(0.008, hCtr.y + 0.052, hCtr.z + 0.002);
      // 肺動脈幹（右心室上方出發向上分岔）
      const trunk = new THREE.CatmullRomCurve3([
        new THREE.Vector3(hCtr.x - 0.014, hCtr.y + 0.008, hCtr.z + 0.032),
        new THREE.Vector3(hCtr.x - 0.006, hCtr.y + 0.038, hCtr.z + 0.022),
        forkPt
      ]);
      // 左肺動脈
      const leftPA = new THREE.CatmullRomCurve3([
        forkPt.clone(),
        new THREE.Vector3(0.044, hCtr.y + 0.048, -0.002),
        new THREE.Vector3(lLung.x + 0.005, hCtr.y + 0.032, lLung.z - 0.004)
      ]);
      // 右肺動脈
      const rightPA = new THREE.CatmullRomCurve3([
        forkPt.clone(),
        new THREE.Vector3(-0.026, hCtr.y + 0.046, -0.004),
        new THREE.Vector3(rLung.x - 0.004, hCtr.y + 0.030, rLung.z - 0.004)
      ]);
      [
        [trunk, 0.0105, 'pulmonary_trunk'],
        [leftPA, 0.0082, 'pulmonary_artery_l'],
        [rightPA, 0.0082, 'pulmonary_artery_r']
      ].forEach(([curve, r, mname]) => {
        const mesh = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 22, r, 12, false),
          this._makeStdMat(baseHex, opacity)
        );
        this._registerProceduralMesh(organ.id, mesh, baseHex, opacity, mname);
      });
      return;
    }

    if (kind === 'pulmonaryVein') {
      const hBox = this.glbBoundsByName.get('heart');
      const hCtr = hBox ? hBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0.022, 1.305, 0.023);
      const lLung = this._getBoxCenter('hra_lung_l', new THREE.Vector3(0.073, 1.318, -0.002));
      const rLung = this._getBoxCenter('hra_lung_r', new THREE.Vector3(-0.055, 1.259, -0.003));

      const laPt = new THREE.Vector3(hCtr.x + 0.010, hCtr.y + 0.018, hCtr.z - 0.020);
      const paths = [
        // 左上／左下肺靜脈 → 左心房
        [
          new THREE.Vector3(lLung.x + 0.008, hCtr.y + 0.020, lLung.z - 0.010),
          new THREE.Vector3(0.050, hCtr.y + 0.022, hCtr.z - 0.018),
          laPt.clone()
        ],
        [
          new THREE.Vector3(lLung.x + 0.006, hCtr.y - 0.006, lLung.z - 0.014),
          new THREE.Vector3(0.048, hCtr.y + 0.004, hCtr.z - 0.022),
          new THREE.Vector3(laPt.x, laPt.y - 0.008, laPt.z)
        ],
        // 右上／右下肺靜脈 → 左心房
        [
          new THREE.Vector3(rLung.x - 0.005, hCtr.y + 0.018, rLung.z - 0.012),
          new THREE.Vector3(-0.020, hCtr.y + 0.020, hCtr.z - 0.024),
          new THREE.Vector3(laPt.x - 0.010, laPt.y, laPt.z)
        ],
        [
          new THREE.Vector3(rLung.x - 0.005, hCtr.y - 0.008, rLung.z - 0.014),
          new THREE.Vector3(-0.018, hCtr.y + 0.002, hCtr.z - 0.026),
          new THREE.Vector3(laPt.x - 0.010, laPt.y - 0.008, laPt.z)
        ]
      ];
      paths.forEach((pts, i) => {
        const curve = new THREE.CatmullRomCurve3(pts);
        const mesh = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 18, 0.0064, 10, false),
          this._makeStdMat(baseHex, opacity)
        );
        this._registerProceduralMesh(organ.id, mesh, baseHex, opacity, `pulmonary_vein_${i + 1}`);
      });
      return;
    }

    if (kind === 'heartChamber' && organ.chamberOffset) {
      const hBox = this.glbBoundsByName.get('heart');
      const hCtr = hBox ? hBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0.022, 1.305, 0.023);
      const hSz = hBox ? hBox.getSize(new THREE.Vector3()) : new THREE.Vector3(0.115, 0.105, 0.106);
      const [ox, oy, oz] = organ.chamberOffset;
      const pos = new THREE.Vector3(
        hCtr.x + ox * hSz.x,
        hCtr.y + oy * hSz.y,
        hCtr.z + oz * hSz.z
      );
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.0145, 20, 16),
        this._makeStdMat(baseHex, opacity)
      );
      marker.position.copy(pos);
      this._registerProceduralMesh(organ.id, marker, baseHex, opacity, organ.id);
    }
  }

  _applySystemToScene(immediateCamera = false) {
    // 1. 隱藏所有 GLB 構造，清除前一套系統的動態輔助構造
    for (const m of this.allGlbMeshes) {
      m.visible = false;
      m.userData.organId = null;
    }
    this._clearProceduralGroup();

    this.meshToOrgan.clear();
    this.organMeshes.clear();
    this.cameraTargets.clear();
    this.labelAnchors.clear();
    this.contextRefItems = [];
    this.pickables = [];
    this.kneeMarkers = null;

    // 2. 綁定新系統需要顯示的真實解剖網格
    const wantedMeshMap = new Map();
    for (const organ of Object.values(this.organs)) {
      this.organMeshes.set(organ.id, []);
      for (const name of (organ.meshes || [])) {
        wantedMeshMap.set(name, organ);
      }
    }

    for (const [name, organ] of wantedMeshMap) {
      const list = this.glbMeshesByName.get(name);
      if (!list) continue;
      const baseHex = (organ.meshColors && organ.meshColors[name]) || organ.color;
      const hasMeshOpacity = organ.meshOpacities && typeof organ.meshOpacities[name] === 'number';
      const defaultOpacity = hasMeshOpacity ? organ.meshOpacities[name] : (organ.defaultOpacity ?? 1);
      const isSecondaryContext = hasMeshOpacity && organ.meshOpacities[name] <= 0.25;
      for (const obj of list) {
        obj.visible = true;
        obj.renderOrder = defaultOpacity < 1 ? 2 : 0;
        if (obj.material && obj.material.dispose && obj.userData._ownedMat) {
          obj.material.dispose();
        }
        obj.material = this._makeStdMat(baseHex, defaultOpacity);
        obj.userData._ownedMat = true;
        obj.userData.organId = organ.id;
        obj.userData.meshName = name;
        obj.userData.baseColor = new THREE.Color(baseHex);
        obj.userData.defaultOpacity = defaultOpacity;
        obj.userData.isSecondaryContext = isSecondaryContext;
        this.organMeshes.get(organ.id).push(obj);
        this.meshToOrgan.set(obj, organ.id);
        if (!isSecondaryContext) this.pickables.push(obj);
      }
    }

    // 3. 建立本系統需要的動態輔助 3D 構造（甲狀腺、副甲狀腺、脊髓、神經路徑、肺動靜脈等）
    for (const organ of Object.values(this.organs)) {
      if (organ.procedural) {
        this._buildProceduralForOrgan(organ);
      }
    }

    // 3B. 綁定跨系統相對位置參照網格（如呼吸系統顯示淡色食道、消化系統顯示淡色氣管；僅在特定構造被選取時顯示）
    const sysRefs = (this.systemConfig && this.systemConfig.contextRefs) || [];
    for (const refCfg of sysRefs) {
      const list = this.glbMeshesByName.get(refCfg.mesh);
      if (!list || !list.length) continue;
      const refColor = refCfg.color || '#94a3b8';
      const refOpacity = refCfg.opacity ?? 0.42;
      const refMeshes = [];
      for (const obj of list) {
        if (obj.material && obj.material.dispose && obj.userData._ownedMat) {
          obj.material.dispose();
        }
        obj.material = this._makeStdMat(refColor, refOpacity);
        obj.userData._ownedMat = true;
        obj.visible = false;
        obj.renderOrder = 2;
        refMeshes.push(obj);
      }
      const box = new THREE.Box3();
      refMeshes.forEach(m => box.expandByObject(m));
      const hint = refCfg.anchorHint
        ? new THREE.Vector3(refCfg.anchorHint[0], refCfg.anchorHint[1], refCfg.anchorHint[2])
        : (box.isEmpty() ? this.bodyCenter.clone() : box.getCenter(new THREE.Vector3()));
      const anchor = this._snapPointToMeshes(refMeshes, hint);
      const labelEntry = this.contextRefLabels && this.contextRefLabels.get(refCfg.mesh);
      this.contextRefItems.push({ cfg: refCfg, meshes: refMeshes, anchor, labelEntry });
    }

    // 4. 分別計算 cameraTarget（鏡頭聚焦中心）與 labelAnchor（強制貼合器官真實表面的引線定位點）
    for (const organ of Object.values(this.organs)) {
      const list = this.organMeshes.get(organ.id) || [];
      const primaryList = list.filter(m => !m.userData.isSecondaryContext);
      const activeList = primaryList.length ? primaryList : list;

      // 4a. cameraTarget：採用主要構造完整包圍盒中心
      const camBox = new THREE.Box3();
      activeList.forEach(m => camBox.expandByObject(m));
      const camCenter = camBox.isEmpty() ? this.bodyCenter.clone() : camBox.getCenter(new THREE.Vector3());
      this.cameraTargets.set(organ.id, camCenter);

      // 4b. labelAnchor：優先採 labelTargetMesh 或 labelAnchorHint，並強制吸附至該構造真實頂點表面
      const targetMesh = organ.labelTargetMesh
        ? activeList.find(m => m.userData.meshName === organ.labelTargetMesh)
        : null;
      const anchorMeshes = targetMesh ? [targetMesh] : activeList;
      let candidate;
      if (organ.labelAnchorHint) {
        candidate = new THREE.Vector3(organ.labelAnchorHint[0], organ.labelAnchorHint[1], organ.labelAnchorHint[2]);
      } else if (targetMesh) {
        const tb = new THREE.Box3().setFromObject(targetMesh);
        candidate = tb.isEmpty() ? camCenter.clone() : tb.getCenter(new THREE.Vector3());
      } else {
        candidate = camCenter.clone();
      }
      const snapped = anchorMeshes.length ? this._snapPointToMeshes(anchorMeshes, candidate) : candidate;
      this.labelAnchors.set(organ.id, snapped);
    }

    // 5. 更新方位環標籤位置與預設鏡頭
    this._updateCompassPositions(this.groundY);
    this.setViewPreset('overview', immediateCamera);
    this._applyVisualStates();
  }

  _updateCompassPositions(groundY) {
    const r = 0.36;
    const cx = this.bodyCenter.x;
    const cz = this.bodyCenter.z;
    const coords = [
      [cx, groundY, cz + r],
      [cx, groundY, cz - r],
      [cx - r, groundY, cz],
      [cx + r, groundY, cz]
    ];
    this.compassEls.forEach((c, i) => {
      c.pos.set(coords[i][0], coords[i][1], coords[i][2]);
    });
  }

  _buildLabels() {
    this.overlayEl.innerHTML = '';
    this.labelEls.clear();
    this.compassEls = [];
    this.kneeCueEls = [];

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'pin-lines');
    svg.setAttribute('aria-hidden', 'true');
    this.overlayEl.appendChild(svg);
    this.leaderSvg = svg;

    for (const organ of Object.values(this.organs)) {
      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('class', 'pin-leader');
      line.style.display = 'none';
      svg.appendChild(line);

      const dot = document.createElementNS(svgNS, 'circle');
      dot.setAttribute('class', 'pin-dot');
      dot.setAttribute('r', '3.2');
      dot.setAttribute('fill', organ.color);
      dot.style.display = 'none';
      svg.appendChild(dot);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pin-label';
      btn.dataset.organ = organ.id;
      btn.innerHTML = `<i style="background:${organ.color}"></i><span>${organ.name}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.focusOrgan(organ.id, { toggle: true });
      });
      this.overlayEl.appendChild(btn);
      this.labelEls.set(organ.id, { btn, line, dot, color: organ.color });
    }

    // 膝跳反射專用標示（敲擊處 vs 大腿肌肉內受器，附帶細引線與定位點）
    if (this.organs.spinal_nerves) {
      for (const [key, text, color] of [
        ['tapPos', '敲擊處', '#ea580c'],
        ['receptorPos', '受器（大腿肌肉內）', '#d97706']
      ]) {
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('class', 'pin-leader');
        line.style.display = 'none';
        svg.appendChild(line);

        const dot = document.createElementNS(svgNS, 'circle');
        dot.setAttribute('class', 'pin-dot');
        dot.setAttribute('r', '3.4');
        dot.setAttribute('fill', color);
        dot.style.display = 'none';
        svg.appendChild(dot);

        const cue = document.createElement('span');
        cue.className = 'knee-cue';
        cue.innerHTML = `<i style="background:${color}"></i><span>${text}</span>`;
        cue.style.opacity = '0';
        this.overlayEl.appendChild(cue);
        this.kneeCueEls.push({ key, el: cue, line, dot, color });
      }
    }

    // 跨系統位置參照標籤（如「食道（參照）」、「氣管（參照）」）
    this.contextRefLabels = new Map();
    const sysRefs = (this.systemConfig && this.systemConfig.contextRefs) || [];
    for (const refCfg of sysRefs) {
      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('class', 'pin-leader');
      line.style.display = 'none';
      svg.appendChild(line);

      const dot = document.createElementNS(svgNS, 'circle');
      dot.setAttribute('class', 'pin-dot');
      dot.setAttribute('r', '3.0');
      dot.setAttribute('fill', '#64748b');
      dot.style.display = 'none';
      svg.appendChild(dot);

      const el = document.createElement('span');
      el.className = 'ref-pin';
      el.textContent = refCfg.label;
      el.style.opacity = '0';
      this.overlayEl.appendChild(el);
      this.contextRefLabels.set(refCfg.mesh, { el, line, dot });
    }

    // 人體左右方向動態標記（隨鏡頭高度與旋轉方向自動交換，側面防重疊）
    const rightBadge = document.createElement('span');
    rightBadge.className = 'anat-side-badge';
    rightBadge.textContent = '人體右側';
    const leftBadge = document.createElement('span');
    leftBadge.className = 'anat-side-badge';
    leftBadge.textContent = '人體左側';
    this.overlayEl.appendChild(rightBadge);
    this.overlayEl.appendChild(leftBadge);
    this.sideBadges = { right: rightBadge, left: leftBadge };

    const dirs = ['前（腹側）', '後（背側）'];
    for (const text of dirs) {
      const el = document.createElement('span');
      el.className = 'compass-label';
      el.textContent = text;
      this.overlayEl.appendChild(el);
      this.compassEls.push({ el, pos: new THREE.Vector3(0, this.groundY, 0) });
    }
    this._updateCompassPositions(this.groundY);
  }

  _bindEvents() {
    let downX = 0, downY = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      if (!this.pickables.length) return;
      const rect = this.canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hits = this.raycaster.intersectObjects(this.pickables, false);
      if (hits.length) {
        const organId = hits[0].object.userData.organId;
        if (organId) this.focusOrgan(organId, { toggle: true });
      } else {
        this.clearSelection({ restoreCamera: true });
      }
    });

    new ResizeObserver(() => this._resize()).observe(this.canvas.parentElement);
  }

  _resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(240, parent.clientWidth);
    const h = Math.max(300, parent.clientHeight);
    this.viewW = w;
    this.viewH = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _flyTo(targetVec, azim, polar, dist, immediate = false) {
    const sp = Math.sin(polar);
    const goalPos = new THREE.Vector3(
      targetVec.x + dist * sp * Math.sin(azim),
      targetVec.y + dist * Math.cos(polar),
      targetVec.z + dist * sp * Math.cos(azim)
    );
    if (immediate) {
      this.controls.target.copy(targetVec);
      this.camera.position.copy(goalPos);
      this.controls.update();
      this.camAnim = null;
      return;
    }
    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos: goalPos,
      startTarget: this.controls.target.clone(),
      endTarget: targetVec.clone(),
      t: 0
    };
  }

  _flyToStateView(stateCfg, immediate = false) {
    if (!stateCfg) {
      this._flyToOverview(immediate);
      return;
    }
    if (stateCfg.cameraView) {
      const v = stateCfg.cameraView;
      this._flyTo(new THREE.Vector3(v.target[0], v.target[1], v.target[2]), v.azim, v.polar, v.dist, immediate);
    } else {
      this._fitCameraToOrgans(stateCfg.active, immediate);
    }
  }

  _flyToOverview(immediate = false) {
    const dv = (this.systemConfig && this.systemConfig.defaultView) || {};
    const frontAzim = dv.frontAzim ?? 0.16;
    const defaultPolar = dv.polar ?? 1.48;
    const dist = dv.dist || this.bodyHeight * 1.78;
    const target = dv.target
      ? new THREE.Vector3(dv.target[0], dv.target[1], dv.target[2])
      : new THREE.Vector3(this.bodyCenter.x, this.bodyCenter.y - 0.02, this.bodyCenter.z);
    this._flyTo(target, frontAzim, defaultPolar, dist, immediate);
  }

  clearSelection({ restoreCamera = false } = {}) {
    const hadSelection = this.selectedOrgan !== null;
    if (hadSelection) {
      this.selectedOrgan = null;
      if (this.onSelect) this.onSelect(null);
    }
    if (restoreCamera && hadSelection && this.modelReady) {
      this._flyToStateView(this.currentStateCfg, false);
    }
  }

  setViewPreset(name, immediate = false) {
    const dv = (this.systemConfig && this.systemConfig.defaultView) || {};
    const frontAzim = dv.frontAzim ?? 0.16;
    const defaultPolar = dv.polar ?? 1.48;

    // 「全景」：解除單一器官聚焦並回到系統預設全景
    if (name === 'overview') {
      this.clearSelection({ restoreCamera: false });
      this._flyToOverview(immediate);
      return;
    }

    // 「正面／右側／背面／左側」：保留目前的觀察中心、縮放距離與選取狀態，僅切換觀察方向
    const curTarget = this.controls.target.clone();
    const offset = this.camera.position.clone().sub(curTarget);
    const curDist = Math.max(0.25, offset.length() || dv.dist || this.bodyHeight * 1.78);
    const curPolar = offset.length() > 1e-4
      ? Math.max(0.95, Math.min(2.05, Math.acos(Math.max(-1, Math.min(1, offset.y / curDist)))))
      : defaultPolar;
    const angles = {
      front: frontAzim,
      right: -Math.PI / 2,
      back: Math.PI,
      left: Math.PI / 2
    };
    const azim = angles[name] ?? frontAzim;
    this._flyTo(curTarget, azim, curPolar, curDist, immediate);
  }

  focusOrgan(organId, { toggle = false } = {}) {
    const organ = this.organs[organId];
    if (!organ) return;
    if (toggle && this.selectedOrgan === organId) {
      this.clearSelection({ restoreCamera: true });
      return;
    }
    // 若點選目前被模式淡化的構造，先自動切回「全部構造」再聚焦，避免與模式說明矛盾
    if (this.activeSet.size > 0 && !this.activeSet.has(organId)) {
      if (this.onNeedResetState) this.onNeedResetState(organId);
      else this.activeSet = new Set(Object.keys(this.organs));
    }
    this.selectedOrgan = organId;
    const center = this.cameraTargets.get(organId);
    if (center && organ.camera) {
      this._flyTo(center, organ.camera.azim, organ.camera.polar, organ.camera.dist, false);
    }
    if (this.onSelect) this.onSelect(organId);
  }

  _fitCameraToOrgans(organIds, immediate = false) {
    const dv = (this.systemConfig && this.systemConfig.defaultView) || {};
    const frontAzim = dv.frontAzim ?? 0.16;
    const polar = dv.polar ?? 1.48;
    const allIds = Object.keys(this.organs);
    if (!organIds || organIds.length === 0 || organIds.length >= allIds.length) {
      this._flyToOverview(immediate);
      return;
    }
    const box = new THREE.Box3();
    for (const id of organIds) {
      const list = this.organMeshes.get(id) || [];
      for (const m of list) {
        if (!m.userData.isSecondaryContext) box.expandByObject(m);
      }
    }
    if (box.isEmpty()) {
      this._flyToOverview(immediate);
      return;
    }
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov || 36);
    const aspect = Math.max(0.5, this.camera.aspect || 1);
    const fitH = (size.y * 0.5) / Math.tan(fovRad * 0.5);
    const fitW = (size.x * 0.5) / (Math.tan(fovRad * 0.5) * aspect);
    const rawDist = Math.max(fitH, fitW) * 1.48 + size.z * 0.45;
    const maxDist = (dv.dist || 2.8) * 1.05;
    const dist = Math.max(0.45, Math.min(maxDist, rawDist));
    this._flyTo(center, frontAzim, polar, dist, immediate);
  }

  setSystemState(stateCfg, { skipCamera = false } = {}) {
    this.clearSelection({ restoreCamera: false });
    this.currentStateCfg = stateCfg;
    this.currentStateId = stateCfg.id || '';
    this.activeSet = new Set(stateCfg.active || Object.keys(this.organs));
    this.stateOpacityOverrides = stateCfg.opacityOverrides || {};
    if (!skipCamera && this.modelReady) {
      this._flyToStateView(stateCfg, false);
    }
  }

  setShellVisible(yes) {
    this.showShell = Boolean(yes);
    for (const m of this.skinMeshes) m.visible = this.showShell;
  }

  setLabelsVisible(yes) {
    this.showLabels = Boolean(yes);
    this.overlayEl.classList.toggle('hide-pins', !this.showLabels);
    this._updateLabels();
  }

  _applyVisualStates() {
    const dimMix = new THREE.Color('#cbd5e1');
    const hasFocus = this.selectedOrgan !== null;
    const focusedOrgan = hasFocus ? this.organs[this.selectedOrgan] : null;
    const occluders = new Set((focusedOrgan && focusedOrgan.occluders) || []);
    for (const [organId, meshes] of this.organMeshes) {
      const isSelected = this.selectedOrgan === organId;
      const isActive = this.activeSet.has(organId);
      const isOccluder = hasFocus && occluders.has(organId);
      const stateOverride = this.stateOpacityOverrides[organId];
      for (const mesh of meshes) {
        const mat = mesh.material;
        const base = mesh.userData.baseColor;
        const baseOpacity = stateOverride ?? (mesh.userData.defaultOpacity ?? 1);
        // 維持器官原始色彩，不額外疊加染色；點選特定構造時其餘構造透明度降至 35%（正前方遮擋構造再降至約 18%）
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
        if (!isActive && !isSelected) {
          mat.color.copy(base).lerp(dimMix, 0.72);
          mat.opacity = Math.min(0.14, baseOpacity * 0.25);
          mat.depthWrite = false;
          mesh.renderOrder = 1;
        } else if (isSelected) {
          mat.color.copy(base);
          const targetOpacity = mesh.userData.isSecondaryContext
            ? baseOpacity
            : Math.min(1, baseOpacity < 1 ? Math.max(baseOpacity, 0.82) : 1);
          mat.opacity = targetOpacity;
          mat.depthWrite = targetOpacity >= 0.99;
          mesh.renderOrder = targetOpacity < 1 ? 4 : 0;
        } else {
          mat.color.copy(base);
          const targetOpacity = hasFocus
            ? (isOccluder ? Math.min(baseOpacity * 0.35, 0.18) : baseOpacity * 0.35)
            : baseOpacity;
          mat.opacity = targetOpacity;
          mat.depthWrite = targetOpacity >= 0.99;
          mesh.renderOrder = targetOpacity < 1 ? 2 : 0;
        }
      }
    }
    // 跨系統相對位置參照（僅在觸發構造被選取時顯示，全景與其他模式隱藏）
    for (const ref of this.contextRefItems) {
      const showRef = Boolean(this.selectedOrgan && ref.cfg.triggerOrgans.includes(this.selectedOrgan));
      for (const m of ref.meshes) {
        m.visible = showRef;
      }
    }
  }

  _setPinHidden(btn, hidden) {
    btn.hidden = hidden;
    btn.inert = hidden;
    btn.tabIndex = hidden ? -1 : 0;
    if (hidden) {
      btn.style.opacity = '0';
      btn.style.pointerEvents = 'none';
      if (document.activeElement === btn) {
        const fallback = document.getElementById('organSelect') || document.getElementById('toggleLabels');
        if (fallback) fallback.focus({ preventScroll: true });
      }
    }
  }

  _updateLabels() {
    const w = this.viewW || 1;
    const h = this.viewH || 1;
    // 保留底部安全區域給「人體右側／人體左側」方向標記，避免重疊
    const bottomSafe = 46;
    const maxLabelY = Math.max(60, h - bottomSafe);
    if (this.leaderSvg) {
      this.leaderSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    }
    const tmp = new THREE.Vector3();
    const anchorTmp = new THREE.Vector3();
    const placed = [];

    for (const [id, entry] of this.labelEls) {
      const { btn, line, dot } = entry;
      const anchor = this.labelAnchors.get(id);
      const isSelected = this.selectedOrgan === id;
      const isActive = this.activeSet.has(id);

      // 非啟用（被模式淡化）的構造同步隱藏標籤與引線；單一器官聚焦時優先只顯示選取器官標籤以減少遮擋
      const hideForFocus = this.selectedOrgan !== null && !isSelected;
      if (!this.showLabels || !anchor || (!isActive && !isSelected) || hideForFocus) {
        this._setPinHidden(btn, true);
        line.style.display = 'none';
        dot.style.display = 'none';
        continue;
      }

      // 1) 投影器官真實表面定位點（labelAnchor）
      anchorTmp.copy(anchor).project(this.camera);
      if (anchorTmp.z < -1 || anchorTmp.z > 1) {
        this._setPinHidden(btn, true);
        line.style.display = 'none';
        dot.style.display = 'none';
        continue;
      }
      const ax = (anchorTmp.x * 0.5 + 0.5) * w;
      const ay = (-anchorTmp.y * 0.5 + 0.5) * h;
      if (ax < -28 || ax > w + 28 || ay < -24 || ay > h + 24) {
        this._setPinHidden(btn, true);
        line.style.display = 'none';
        dot.style.display = 'none';
        continue;
      }
      // 先暫時解除 hidden 以取得正確尺寸
      if (btn.hidden) btn.hidden = false;

      // 2) 計算標籤優先位置（偏向人體左／右兩側，避免覆蓋器官本體）
      const organ = this.organs[id];
      tmp.copy(anchor);
      if (organ.labelOffset) {
        tmp.x += organ.labelOffset[0];
        tmp.y += organ.labelOffset[1];
        tmp.z += organ.labelOffset[2];
      }
      tmp.project(this.camera);
      const hintX = (tmp.x * 0.5 + 0.5) * w;
      const hintY = (-tmp.y * 0.5 + 0.5) * h;

      const bw = btn.offsetWidth || 84;
      const bh = btn.offsetHeight || 24;
      const padX = Math.min(w * 0.45, bw * 0.5 + 8);
      const padY = Math.min(maxLabelY * 0.45, bh * 0.5 + 8);

      const side = (hintX - ax) < -2 ? -1 : ((hintX - ax) > 2 ? 1 : (ax < w * 0.5 ? -1 : 1));
      const marginPush = Math.min(w * 0.22, Math.max(46, bw * 0.58 + 20));
      let targetX = side < 0
        ? Math.min(hintX, ax - marginPush)
        : Math.max(hintX, ax + marginPush);
      const edgeLeft = padX + 4;
      const edgeRight = w - padX - 4;
      targetX = Math.max(edgeLeft, Math.min(edgeRight, targetX));
      const targetY = Math.max(padY, Math.min(maxLabelY - padY, hintY));

      placed.push({
        kind: 'organ', id, el: btn, line, dot, color: entry.color,
        ax, ay, x: targetX, y: targetY, bw, bh, padX, padY, side,
        isSelected, isActive, priority: isSelected ? 3 : 2
      });
    }

    // 2B) 膝跳反射「敲擊處」與「受器（大腿肌肉內）」納入統一防重疊與細引線繪製
    const showKneeCues = Boolean(
      this.kneeMarkers &&
      this.showLabels &&
      this.activeSet.has('spinal_nerves') &&
      (this.currentStateId === 'knee_reflex' || this.selectedOrgan === 'spinal_nerves')
    );
    for (const cue of this.kneeCueEls) {
      if (!showKneeCues) {
        cue.el.style.opacity = '0';
        cue.line.style.display = 'none';
        cue.dot.style.display = 'none';
        continue;
      }
      const pt = this.kneeMarkers[cue.key];
      anchorTmp.copy(pt).project(this.camera);
      if (anchorTmp.z < -1 || anchorTmp.z > 1) {
        cue.el.style.opacity = '0';
        cue.line.style.display = 'none';
        cue.dot.style.display = 'none';
        continue;
      }
      const ax = (anchorTmp.x * 0.5 + 0.5) * w;
      const ay = (-anchorTmp.y * 0.5 + 0.5) * h;
      const bw = cue.el.offsetWidth || 96;
      const bh = cue.el.offsetHeight || 22;
      const padX = Math.min(w * 0.45, bw * 0.5 + 8);
      const padY = Math.min(maxLabelY * 0.45, bh * 0.5 + 8);
      const side = -1; // 統一放左側並交由碰撞偵測自動錯開
      const targetX = Math.max(padX + 4, Math.min(w - padX - 4, ax - Math.max(58, bw * 0.5 + 26)));
      const targetY = Math.max(padY, Math.min(maxLabelY - padY, ay + (cue.key === 'tapPos' ? 6 : -10)));
      placed.push({
        kind: 'cue', el: cue.el, line: cue.line, dot: cue.dot, color: cue.color,
        ax, ay, x: targetX, y: targetY, bw, bh, padX, padY, side,
        isSelected: false, isActive: true, priority: 3
      });
    }

    // 2C) 跨系統相對位置參照標籤（如選取氣管時顯示「食道（參照）」、選取食道時顯示「氣管（參照）」）
    for (const ref of this.contextRefItems) {
      const le = ref.labelEntry;
      if (!le) continue;
      const showRef = Boolean(this.showLabels && this.selectedOrgan && ref.cfg.triggerOrgans.includes(this.selectedOrgan));
      if (!showRef) {
        le.el.style.opacity = '0';
        le.line.style.display = 'none';
        le.dot.style.display = 'none';
        continue;
      }
      anchorTmp.copy(ref.anchor).project(this.camera);
      if (anchorTmp.z < -1 || anchorTmp.z > 1) {
        le.el.style.opacity = '0';
        le.line.style.display = 'none';
        le.dot.style.display = 'none';
        continue;
      }
      const ax = (anchorTmp.x * 0.5 + 0.5) * w;
      const ay = (-anchorTmp.y * 0.5 + 0.5) * h;
      const bw = le.el.offsetWidth || 84;
      const bh = le.el.offsetHeight || 22;
      const padX = Math.min(w * 0.45, bw * 0.5 + 8);
      const padY = Math.min(maxLabelY * 0.45, bh * 0.5 + 8);
      // 放在與目前聚焦器官相反的一側，完全不搶畫面
      const selPlaced = placed.find(p => p.isSelected);
      const side = selPlaced ? -selPlaced.side : (ax < w * 0.5 ? -1 : 1);
      const targetX = Math.max(padX + 4, Math.min(w - padX - 4, ax + side * Math.max(60, bw * 0.5 + 28)));
      const targetY = Math.max(padY, Math.min(maxLabelY - padY, ay + 6));
      placed.push({
        kind: 'ref', el: le.el, line: le.line, dot: le.dot, color: '#64748b',
        ax, ay, x: targetX, y: targetY, bw, bh, padX, padY, side,
        isSelected: false, isActive: true, priority: 2
      });
    }

    // 3) 統一 2D 分欄防重疊（含器官標籤、敲擊處／受器、參照標籤，並嚴格限制於方向標記安全區之上）
    const resolveColumn = (items) => {
      items.sort((a, b) => a.y - b.y);
      for (let iter = 0; iter < 12; iter++) {
        for (let i = 0; i < items.length; i++) {
          for (let j = i + 1; j < items.length; j++) {
            const a = items[i];
            const b = items[j];
            const minDx = (a.bw + b.bw) * 0.5 + 8;
            const minDy = (a.bh + b.bh) * 0.5 + 6;
            if (Math.abs(b.x - a.x) < minDx && Math.abs(b.y - a.y) < minDy) {
              const pushY = (minDy - Math.abs(b.y - a.y)) * 0.55;
              a.y = Math.max(a.padY, a.y - pushY);
              b.y = Math.min(maxLabelY - b.padY, b.y + pushY);
            }
          }
        }
      }
    };
    resolveColumn(placed.filter(p => p.side < 0));
    resolveColumn(placed.filter(p => p.side >= 0));
    resolveColumn(placed);

    // 空間極度擁擠時，隱藏仍與高優先標籤重疊的次要標籤
    const kept = [];
    const byPrio = [...placed].sort((a, b) => b.priority - a.priority || a.y - b.y);
    for (const p of byPrio) {
      let overlaps = false;
      for (const k of kept) {
        if (Math.abs(p.x - k.x) < (p.bw + k.bw) * 0.5 + 4 && Math.abs(p.y - k.y) < (p.bh + k.bh) * 0.5 + 3) {
          overlaps = true;
          break;
        }
      }
      if (overlaps && p.priority < 3) {
        p.hiddenForSpace = true;
      } else {
        kept.push(p);
      }
    }

    for (const p of placed) {
      if (p.hiddenForSpace) {
        if (p.kind === 'organ') this._setPinHidden(p.el, true);
        else { p.el.style.opacity = '0'; p.el.style.pointerEvents = 'none'; }
        p.line.style.display = 'none';
        p.dot.style.display = 'none';
        continue;
      }
      if (p.kind === 'organ') this._setPinHidden(p.el, false);
      p.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
      p.el.style.opacity = p.kind === 'ref' ? '0.92' : '1';
      if (p.kind === 'organ') {
        p.el.style.pointerEvents = this.showLabels ? 'auto' : 'none';
        p.el.classList.toggle('is-selected', p.isSelected);
        p.el.classList.toggle('is-active', Boolean(p.isActive && this.activeSet.size < Object.keys(this.organs).length));
      }

      const lineStartX = p.x < p.ax
        ? Math.min(p.ax, p.x + p.bw * 0.5)
        : Math.max(p.ax, p.x - p.bw * 0.5);
      p.line.style.display = '';
      p.line.setAttribute('x1', lineStartX.toFixed(1));
      p.line.setAttribute('y1', p.y.toFixed(1));
      p.line.setAttribute('x2', p.ax.toFixed(1));
      p.line.setAttribute('y2', p.ay.toFixed(1));
      p.line.setAttribute('stroke', p.isSelected ? '#0284c7' : (p.kind === 'cue' ? p.color : '#475569'));
      p.line.setAttribute('stroke-width', p.isSelected ? '1.8' : '1.15');
      p.line.setAttribute('stroke-opacity', p.isSelected ? '0.92' : (p.kind === 'cue' ? '0.82' : '0.48'));

      p.dot.style.display = '';
      p.dot.setAttribute('cx', p.ax.toFixed(1));
      p.dot.setAttribute('cy', p.ay.toFixed(1));
      p.dot.setAttribute('r', p.isSelected ? '4.2' : '3.0');
      p.dot.setAttribute('opacity', p.isSelected ? '1' : '0.88');
    }

    for (const c of this.compassEls) {
      tmp.copy(c.pos).project(this.camera);
      if (tmp.z < -1 || tmp.z > 1) {
        c.el.style.opacity = '0';
      } else {
        const x = (tmp.x * 0.5 + 0.5) * w;
        const y = (-tmp.y * 0.5 + 0.5) * h;
        c.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        c.el.style.opacity = '0.88';
      }
    }

    // 動態解剖左右方向標記（固定於底部安全區左下／右下，正面／背面自動交換，側面自動淡出不重疊）
    if (this.sideBadges) {
      const tgt = this.controls.target;
      const span = Math.max(0.12, Math.min(0.32, this.camera.position.distanceTo(tgt) * 0.22));
      const pRight = new THREE.Vector3(tgt.x - span, tgt.y, tgt.z).project(this.camera);
      const pLeft = new THREE.Vector3(tgt.x + span, tgt.y, tgt.z).project(this.camera);
      const rx = (pRight.x * 0.5 + 0.5) * w;
      const lx = (pLeft.x * 0.5 + 0.5) * w;
      const sep = Math.abs(lx - rx);
      if (sep < 96) {
        this.sideBadges.right.style.opacity = '0';
        this.sideBadges.left.style.opacity = '0';
      } else {
        const yPos = h - 20;
        const rSideX = rx < lx ? 44 : w - 44;
        const lSideX = rx < lx ? w - 44 : 44;
        this.sideBadges.right.style.transform = `translate(${rSideX.toFixed(1)}px, ${yPos.toFixed(1)}px) translate(-50%, -50%)`;
        this.sideBadges.left.style.transform = `translate(${lSideX.toFixed(1)}px, ${yPos.toFixed(1)}px) translate(-50%, -50%)`;
        this.sideBadges.right.style.opacity = '0.92';
        this.sideBadges.left.style.opacity = '0.92';
      }
    }
  }

  _loop() {
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.camAnim) {
      this.camAnim.t = Math.min(1, this.camAnim.t + dt * 2.6);
      const ease = 1 - Math.pow(1 - this.camAnim.t, 3);
      this.camera.position.lerpVectors(this.camAnim.startPos, this.camAnim.endPos, ease);
      this.controls.target.lerpVectors(this.camAnim.startTarget, this.camAnim.endTarget, ease);
      if (this.camAnim.t >= 1) this.camAnim = null;
    }

    this.controls.update();
    if (this.organMeshes.size) {
      this._applyVisualStates();
      this._updateLabels();
    }
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(() => this._loop());
  }
}
