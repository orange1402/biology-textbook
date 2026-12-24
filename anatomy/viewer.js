// 真實人體 3D 解剖檢視器（Three.js + GLTFLoader + MeshoptDecoder，零外部 CDN 相依）
// 支援單次載入 GLB 後 0 秒原地切換系統，並依真實解剖座標動態建立輔助 3D 構造（甲狀腺、副甲狀腺、完整脊髓、周圍神經、肺動靜脈、心臟四腔室定位點）
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';

export class AnatomyViewer3D {
  constructor(canvas, overlayEl, { modelUrl, extraModelUrl = null, onSelect, onProgress, onReady, onError }) {
    this.canvas = canvas;
    this.overlayEl = overlayEl;
    this.onSelect = onSelect;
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
    this.organCenters = new Map(); // organId -> THREE.Vector3
    this.pickables = [];
    this.labelEls = new Map();
    this.compassEls = [];

    this.bodyCenter = new THREE.Vector3(0, 0.90, 0);
    this.bodyHeight = 1.72;
    this.groundY = 0.01;
    this.camAnim = null;

    this._initThree();
    this._bindEvents();
    this._resize();
    this._loadModels(modelUrl, extraModelUrl);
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

  _loadModels(modelUrl, extraModelUrl) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    const loadOne = (url, weightStart, weightSpan) => new Promise((resolve, reject) => {
      loader.load(
        url,
        (gltf) => resolve(gltf),
        (evt) => {
          if (this.onProgress && evt.total) {
            const frac = Math.min(1, evt.loaded / evt.total);
            this.onProgress(Math.min(99, Math.round((weightStart + frac * weightSpan) * 100)));
          }
        },
        (err) => reject(err)
      );
    });

    const tasks = extraModelUrl
      ? [loadOne(modelUrl, 0, 0.88), loadOne(extraModelUrl, 0.88, 0.12)]
      : [loadOne(modelUrl, 0, 1)];

    Promise.all(tasks)
      .then((gltfs) => {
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

        for (const gltf of gltfs) {
          const root = gltf.scene;
          this.scene.add(root);
          root.updateMatrixWorld(true);

          root.traverse((obj) => {
            if (!obj.isMesh) return;
            const name = resolveCanonicalName(obj);

            if (name === 'skin') {
              obj.visible = this.showShell;
              obj.renderOrder = 10;
              // Fresnel 邊緣輪廓材質：正面中央近乎全透明不遮擋內部器官，外緣保持清楚人體輪廓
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

            if (name === 'veins_abdomen') {
              this._stripStrayOrganShell(obj, 0.01);
            }
            if (name === 'lung_r') {
              this._stripTrianglesBelowY(obj, 1.195);
            }

            obj.visible = false;
            obj.userData.canonicalName = name;
            this.allGlbMeshes.push(obj);
            if (!this.glbMeshesByName.has(name)) {
              this.glbMeshesByName.set(name, []);
            }
            this.glbMeshesByName.get(name).push(obj);
          });
        }

        // 預先計算所有具名解剖構造的世界邊界盒，供輔助 3D 構造精準對齊
        for (const [name, list] of this.glbMeshesByName) {
          const box = new THREE.Box3();
          for (const m of list) box.expandByObject(m);
          if (!box.isEmpty()) this.glbBoundsByName.set(name, box);
        }

        // 計算整具人體邊界與地面方位環位置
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
      })
      .catch((err) => {
        if (this.onError) this.onError(err);
      });
  }

  // 濾除開源模型 veins_abdomen 中誤打包的獨立大面積肝臟外殼（保留全部正常管狀靜脈分支）
  _stripStrayOrganShell(mesh, maxAreaM2 = 0.01) {
    const geom = mesh.geometry;
    const idxAttr = geom && geom.index;
    const posAttr = geom && geom.attributes && geom.attributes.position;
    if (!idxAttr || !posAttr) return;

    const idx = idxAttr.array;
    const nVerts = posAttr.count;
    const parent = new Int32Array(nVerts);
    for (let i = 0; i < nVerts; i++) parent[i] = i;
    const find = (x) => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const union = (a, b) => {
      a = find(a);
      b = find(b);
      if (a !== b) parent[a] = b;
    };

    for (let i = 0; i < idx.length; i += 3) {
      union(idx[i], idx[i + 1]);
      union(idx[i + 1], idx[i + 2]);
    }

    const v0 = new THREE.Vector3();
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const cr = new THREE.Vector3();
    const compArea = new Map();

    for (let i = 0; i < idx.length; i += 3) {
      const r = find(idx[i]);
      v0.fromBufferAttribute(posAttr, idx[i]).applyMatrix4(mesh.matrixWorld);
      v1.fromBufferAttribute(posAttr, idx[i + 1]).applyMatrix4(mesh.matrixWorld);
      v2.fromBufferAttribute(posAttr, idx[i + 2]).applyMatrix4(mesh.matrixWorld);
      e1.subVectors(v1, v0);
      e2.subVectors(v2, v0);
      cr.crossVectors(e1, e2);
      compArea.set(r, (compArea.get(r) || 0) + 0.5 * cr.length());
    }

    const badRoots = new Set();
    for (const [r, area] of compArea) {
      if (area > maxAreaM2) badRoots.add(r);
    }
    if (!badRoots.size) return;

    const kept = [];
    for (let i = 0; i < idx.length; i += 3) {
      if (!badRoots.has(find(idx[i]))) {
        kept.push(idx[i], idx[i + 1], idx[i + 2]);
      }
    }
    const NextArray = idx instanceof Uint32Array ? Uint32Array : Uint16Array;
    geom.setIndex(new THREE.BufferAttribute(new NextArray(kept), 1));
    geom.computeBoundingBox();
    geom.computeBoundingSphere();
  }

  // 濾除開源模型 lung_r 底部低於肺下緣的游離殘留小枝
  _stripTrianglesBelowY(mesh, minY) {
    const geom = mesh.geometry;
    const idxAttr = geom && geom.index;
    const posAttr = geom && geom.attributes && geom.attributes.position;
    if (!idxAttr || !posAttr) return;
    const idx = idxAttr.array;
    const v = new THREE.Vector3();
    const kept = [];
    for (let i = 0; i < idx.length; i += 3) {
      let below = false;
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(posAttr, idx[i + k]).applyMatrix4(mesh.matrixWorld);
        if (v.y < minY) { below = true; break; }
      }
      if (!below) kept.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    if (kept.length === idx.length) return;
    const NextArray = idx instanceof Uint32Array ? Uint32Array : Uint16Array;
    geom.setIndex(new THREE.BufferAttribute(new NextArray(kept), 1));
    geom.computeBoundingBox();
    geom.computeBoundingSphere();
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
      const cordBox = this.glbBoundsByName.get('hra_spinal_cord');
      const cordCtr = cordBox ? cordBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 1.32, -0.052);
      const adrenalNames = ['adrenal_l', 'adrenal_r'];
      for (const aname of adrenalNames) {
        const abox = this.glbBoundsByName.get(aname);
        if (!abox) continue;
        const aCtr = abox.getCenter(new THREE.Vector3());
        const startY = Math.max(1.12, Math.min(1.26, aCtr.y + 0.055));
        const p0 = new THREE.Vector3(cordCtr.x, startY, -0.055);
        const p1 = new THREE.Vector3(aCtr.x * 0.55, (startY + aCtr.y) * 0.5 + 0.008, (p0.z + aCtr.z) * 0.5 - 0.012);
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
      const salBox = this.glbBoundsByName.get('salivary_glands');
      const salCtr = salBox ? salBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 1.528, 0.040);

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

      // 腦神經 → 舌頭（頭部肌肉動器）與 唾腺（腺體動器）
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
          new THREE.Vector3(sign * 0.030, 1.546, 0.014),
          new THREE.Vector3(sign * 0.026, salCtr.y, salCtr.z)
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
      const cordBottom = cordBox
        ? new THREE.Vector3(0, cordBox.min.y + 0.035, -0.044)
        : this._getSpinalCordPoints()[this._getSpinalCordPoints().length - 1];
      const patBox = this.glbBoundsByName.get('patella_l');
      const patCtr = patBox ? patBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0.082, 0.459, 0.011);
      const quadBox = this.glbBoundsByName.get('quadriceps_l');
      const quadCtr = quadBox ? quadBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0.091, 0.666, 0.005);

      const receptorPos = new THREE.Vector3(patCtr.x, (patBox ? patBox.min.y : 0.440) - 0.008, (patBox ? patBox.max.z : 0.022) + 0.006);

      // 膝蓋下方受器示意環＋圓點（標示叩擊位置）
      const recSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.010, 16, 16),
        this._makeStdMat('#f59e0b', opacity)
      );
      recSphere.position.copy(receptorPos);
      this._registerProceduralMesh(organ.id, recSphere, '#f59e0b', opacity, 'knee_receptor_dot');

      // 感覺神經（膝蓋受器 → 大腿深部 → 腰部脊髓背側）
      const sensoryCurve = new THREE.CatmullRomCurve3([
        receptorPos.clone(),
        new THREE.Vector3(patCtr.x + 0.016, 0.54, 0.028),
        new THREE.Vector3(quadCtr.x + 0.008, 0.72, 0.004),
        new THREE.Vector3(0.064, 0.90, -0.018),
        new THREE.Vector3(0.022, cordBottom.y + 0.030, cordBottom.z - 0.006),
        new THREE.Vector3(0.003, cordBottom.y + 0.032, cordBottom.z - 0.004)
      ]);
      const sensoryMesh = new THREE.Mesh(
        new THREE.TubeGeometry(sensoryCurve, 34, 0.0046, 8, false),
        this._makeStdMat('#f59e0b', opacity)
      );
      this._registerProceduralMesh(organ.id, sensoryMesh, '#f59e0b', opacity, 'knee_sensory_nerve');

      // 運動神經（腰部脊髓腹側 → 大腿肌肉）
      const motorCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.004, cordBottom.y + 0.005, cordBottom.z + 0.006),
        new THREE.Vector3(0.028, cordBottom.y - 0.010, cordBottom.z + 0.012),
        new THREE.Vector3(0.066, 0.88, 0.005),
        new THREE.Vector3(quadCtr.x - 0.008, 0.74, 0.022),
        new THREE.Vector3(quadCtr.x - 0.004, 0.65, 0.026)
      ]);
      const motorMesh = new THREE.Mesh(
        new THREE.TubeGeometry(motorCurve, 30, 0.0044, 8, false),
        this._makeStdMat('#eab308', opacity)
      );
      this._registerProceduralMesh(organ.id, motorMesh, '#eab308', opacity, 'knee_motor_nerve');

      // 運動神經進入大腿肌肉的末梢小分支
      const twig = new THREE.CatmullRomCurve3([
        new THREE.Vector3(quadCtr.x - 0.008, 0.74, 0.022),
        new THREE.Vector3(quadCtr.x + 0.016, 0.68, 0.028),
        new THREE.Vector3(quadCtr.x + 0.020, 0.61, 0.026)
      ]);
      const twigMesh = new THREE.Mesh(
        new THREE.TubeGeometry(twig, 14, 0.0032, 8, false),
        this._makeStdMat('#eab308', opacity)
      );
      this._registerProceduralMesh(organ.id, twigMesh, '#eab308', opacity, 'knee_motor_twig');
      return;
    }

    if (kind === 'thyroid') {
      const tBox = this.glbBoundsByName.get('trachea');
      const tCtr = tBox ? tBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 1.418, -0.007);
      const yBase = tBox ? tBox.max.y - 0.018 : 1.455;
      const zFront = tBox ? tBox.max.z + 0.003 : 0.012;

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
      const tBox = this.glbBoundsByName.get('trachea');
      const tCtr = tBox ? tBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 1.418, -0.007);
      const yBase = tBox ? tBox.max.y - 0.018 : 1.455;
      const zBack = tBox ? tBox.max.z - 0.014 : -0.005;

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
      const lLung = this._getBoxCenter('lung_l', new THREE.Vector3(0.073, 1.318, -0.002));
      const rLung = this._getBoxCenter('lung_r', new THREE.Vector3(-0.055, 1.259, -0.003));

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
      const lLung = this._getBoxCenter('lung_l', new THREE.Vector3(0.073, 1.318, -0.002));
      const rLung = this._getBoxCenter('lung_r', new THREE.Vector3(-0.055, 1.259, -0.003));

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
    this.organCenters.clear();
    this.pickables = [];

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
      const defaultOpacity = organ.defaultOpacity ?? 1;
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
        this.organMeshes.get(organ.id).push(obj);
        this.meshToOrgan.set(obj, organ.id);
        this.pickables.push(obj);
      }
    }

    // 3. 建立本系統需要的動態輔助 3D 構造（甲狀腺、副甲狀腺、脊髓、神經路徑、肺動靜脈等）
    for (const organ of Object.values(this.organs)) {
      if (organ.procedural) {
        this._buildProceduralForOrgan(organ);
      }
    }

    // 4. 計算每個器官的世界中心座標
    for (const organ of Object.values(this.organs)) {
      const list = this.organMeshes.get(organ.id) || [];
      const box = new THREE.Box3();
      const targetMesh = organ.labelTargetMesh
        ? list.find(m => m.userData.meshName === organ.labelTargetMesh)
        : null;
      if (targetMesh) {
        box.setFromObject(targetMesh);
      } else {
        list.forEach(m => box.expandByObject(m));
      }
      const center = box.isEmpty() ? this.bodyCenter.clone() : box.getCenter(new THREE.Vector3());
      this.organCenters.set(organ.id, center);
    }

    // 5. 更新方位環標籤位置與預設鏡頭
    this._updateCompassPositions(this.groundY);
    this.setViewPreset('front', immediateCamera);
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

    for (const organ of Object.values(this.organs)) {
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
      this.labelEls.set(organ.id, btn);
    }

    const dirs = ['前（腹側）', '後（背側）', '人體右側', '人體左側'];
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
        if (organId) this.focusOrgan(organId);
      } else {
        this.clearSelection();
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

  clearSelection() {
    if (this.selectedOrgan === null) return;
    this.selectedOrgan = null;
    if (this.onSelect) this.onSelect(null);
  }

  setViewPreset(name, immediate = false) {
    this.clearSelection();
    const dv = (this.systemConfig && this.systemConfig.defaultView) || {};
    const dist = dv.dist || this.bodyHeight * 1.78;
    const target = dv.target
      ? new THREE.Vector3(dv.target[0], dv.target[1], dv.target[2])
      : new THREE.Vector3(this.bodyCenter.x, this.bodyCenter.y - 0.02, this.bodyCenter.z);
    const frontAzim = dv.frontAzim ?? 0.16;
    const polar = dv.polar ?? 1.48;
    const angles = {
      front: [frontAzim, polar],
      right: [-Math.PI / 2, polar],
      back: [Math.PI, polar],
      left: [Math.PI / 2, polar]
    };
    const [azim, p] = angles[name] || angles.front;
    this._flyTo(target, azim, p, dist, immediate);
  }

  focusOrgan(organId, { toggle = false } = {}) {
    const organ = this.organs[organId];
    if (!organ) return;
    if (toggle && this.selectedOrgan === organId) {
      this.clearSelection();
      return;
    }
    this.selectedOrgan = organId;
    const center = this.organCenters.get(organId);
    if (center && organ.camera) {
      this._flyTo(center, organ.camera.azim, organ.camera.polar, organ.camera.dist, false);
    }
    if (this.onSelect) this.onSelect(organId);
  }

  setSystemState(stateCfg) {
    this.clearSelection();
    this.activeSet = new Set(stateCfg.active || Object.keys(this.organs));
    this.stateOpacityOverrides = stateCfg.opacityOverrides || {};
    if (stateCfg.cameraView && this.modelReady) {
      const v = stateCfg.cameraView;
      this._flyTo(new THREE.Vector3(v.target[0], v.target[1], v.target[2]), v.azim, v.polar, v.dist, false);
    }
  }

  setShellVisible(yes) {
    this.showShell = Boolean(yes);
    for (const m of this.skinMeshes) m.visible = this.showShell;
  }

  setLabelsVisible(yes) {
    this.showLabels = Boolean(yes);
    this.overlayEl.classList.toggle('hide-pins', !this.showLabels);
  }

  _applyVisualStates() {
    const dimMix = new THREE.Color('#cbd5e1');
    const hasFocus = this.selectedOrgan !== null;
    for (const [organId, meshes] of this.organMeshes) {
      const isSelected = this.selectedOrgan === organId;
      const isActive = this.activeSet.has(organId);
      const stateOverride = this.stateOpacityOverrides[organId];
      for (const mesh of meshes) {
        const mat = mesh.material;
        const base = mesh.userData.baseColor;
        const baseOpacity = stateOverride ?? (mesh.userData.defaultOpacity ?? 1);
        // 維持器官原始色彩，不額外疊加染色；點選單一構造時將其他已啟用構造淡化 50%
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
        if (!isActive && !isSelected) {
          mat.color.copy(base).lerp(dimMix, 0.72);
          mat.opacity = Math.min(0.16, baseOpacity * 0.30);
          mat.depthWrite = false;
          mesh.renderOrder = 1;
        } else if (isSelected) {
          mat.color.copy(base);
          const targetOpacity = Math.min(1, baseOpacity < 1 ? Math.max(baseOpacity, 0.78) : 1);
          mat.opacity = targetOpacity;
          mat.depthWrite = targetOpacity >= 0.99;
          mesh.renderOrder = targetOpacity < 1 ? 3 : 0;
        } else {
          mat.color.copy(base);
          const targetOpacity = hasFocus ? baseOpacity * 0.5 : baseOpacity;
          mat.opacity = targetOpacity;
          mat.depthWrite = targetOpacity >= 0.99;
          mesh.renderOrder = targetOpacity < 1 ? 2 : 0;
        }
      }
    }
  }

  _updateLabels() {
    const w = this.viewW || 1;
    const h = this.viewH || 1;
    const tmp = new THREE.Vector3();
    const placed = [];

    for (const [id, btn] of this.labelEls) {
      const center = this.organCenters.get(id);
      if (!center) {
        btn.style.opacity = '0';
        continue;
      }
      const organ = this.organs[id];
      tmp.copy(center);
      if (organ.labelOffset) {
        tmp.x += organ.labelOffset[0];
        tmp.y += organ.labelOffset[1];
        tmp.z += organ.labelOffset[2];
      }
      tmp.project(this.camera);
      if (tmp.z < -1 || tmp.z > 1) {
        btn.style.opacity = '0';
        btn.style.pointerEvents = 'none';
        continue;
      }
      const rawX = (tmp.x * 0.5 + 0.5) * w;
      const rawY = (-tmp.y * 0.5 + 0.5) * h;
      // 器官已完全移出目前縮放視窗時隱藏標籤，避免堆積在角落
      if (rawX < -30 || rawX > w + 30 || rawY < -24 || rawY > h + 24) {
        btn.style.opacity = '0';
        btn.style.pointerEvents = 'none';
        continue;
      }
      const bw = btn.offsetWidth || 86;
      const bh = btn.offsetHeight || 26;
      const padX = Math.min(w * 0.45, bw * 0.5 + 8);
      const padY = Math.min(h * 0.45, bh * 0.5 + 8);
      const x = Math.max(padX, Math.min(w - padX, rawX));
      const y = Math.max(padY, Math.min(h - padY, rawY));
      const isSelected = this.selectedOrgan === id;
      const isActive = this.activeSet.has(id);
      placed.push({ id, btn, x, y, bw, bh, padX, padY, isSelected, isActive });
    }

    // 柔順的 2D 標籤防重疊：讓同側緊鄰的構造標籤微幅上下錯開，不彼此遮蓋
    const visiblePins = placed.filter(p => p.isSelected || p.isActive);
    visiblePins.sort((a, b) => a.y - b.y);
    for (let iter = 0; iter < 5; iter++) {
      for (let i = 0; i < visiblePins.length; i++) {
        for (let j = i + 1; j < visiblePins.length; j++) {
          const a = visiblePins[i];
          const b = visiblePins[j];
          const minDx = (a.bw + b.bw) * 0.5 + 6;
          const minDy = (a.bh + b.bh) * 0.5 + 5;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
            const pushY = (minDy - Math.abs(dy)) * 0.52;
            if (dy >= 0) {
              a.y = Math.max(a.padY, a.y - pushY);
              b.y = Math.min(h - b.padY, b.y + pushY);
            } else {
              a.y = Math.min(h - a.padY, a.y + pushY);
              b.y = Math.max(b.padY, b.y - pushY);
            }
          }
        }
      }
    }

    const hasFocus = this.selectedOrgan !== null;
    for (const p of placed) {
      p.btn.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
      p.btn.style.opacity = p.isSelected ? '1' : (p.isActive ? (hasFocus ? '0.62' : '1') : '0.32');
      p.btn.style.pointerEvents = this.showLabels ? 'auto' : 'none';
      p.btn.classList.toggle('is-selected', p.isSelected);
      p.btn.classList.toggle('is-active', Boolean(p.isActive && this.activeSet.size < Object.keys(this.organs).length));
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
