// 真實人體 3D 解剖檢視器（Three.js + GLTFLoader + MeshoptDecoder，零外部 CDN 相依）
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';

export class AnatomyViewer3D {
  constructor(canvas, overlayEl, { modelUrl, organs, nerveMeshes = [], onSelect, onProgress, onReady, onError }) {
    this.canvas = canvas;
    this.overlayEl = overlayEl;
    this.organs = organs;
    this.nerveMeshNames = new Set(nerveMeshes);
    this.onSelect = onSelect;
    this.onProgress = onProgress;
    this.onReady = onReady;
    this.onError = onError;

    this.showShell = true;
    this.showLabels = true;
    this.selectedOrgan = null;
    this.activeSet = new Set(Object.keys(organs));
    this.clock = new THREE.Clock();

    this.meshToOrgan = new Map();
    this.organMeshes = new Map(); // organId -> THREE.Mesh[]
    this.organCenters = new Map(); // organId -> THREE.Vector3
    this.skinMeshes = [];
    this.pickables = [];
    this.labelEls = new Map();
    this.compassEls = [];

    this.bodyCenter = new THREE.Vector3(0, 0.96, 0);
    this.bodyHeight = 1.75;
    this.camAnim = null;

    this._initThree();
    this._buildLabels();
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

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.05, 30);
    this.camera.position.set(0.35, 1.05, 2.75);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = true;
    this.controls.minDistance = 0.35;
    this.controls.maxDistance = 4.2;
    this.controls.target.copy(this.bodyCenter);
    this.controls.addEventListener('start', () => {
      this.camAnim = null; // 使用者手動操作時立刻讓出鏡頭控制
    });

    // 柔和明亮的科學教材三點打光
    const hemi = new THREE.HemisphereLight(0xf8fbff, 0x9fb3c8, 1.15);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 1.35);
    key.position.set(2.4, 3.8, 3.4);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xdbeafe, 0.65);
    fill.position.set(-2.6, 1.6, 1.5);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xe0f2fe, 0.8);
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

    this.raycaster = new THREE.Raycaster();
  }

  _loadModel(modelUrl) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    // 建立 mesh 名稱對應 organId 反查表
    const wantedMeshMap = new Map();
    for (const organ of Object.values(this.organs)) {
      this.organMeshes.set(organ.id, []);
      for (const name of organ.meshes) {
        wantedMeshMap.set(name, organ);
      }
    }

    loader.load(
      modelUrl,
      (gltf) => {
        const root = gltf.scene;
        this.scene.add(root);
        root.updateMatrixWorld(true);

        // 解析 Three.js 對重複節點／多 primitive 自動加上的 _1 / _2 後綴
        const resolveName = (obj) => {
          const candidates = [];
          let cur = obj;
          for (let d = 0; d < 3 && cur; d++) {
            if (cur.name) {
              candidates.push(cur.name);
              const stripped = cur.name.replace(/_\d+$/, '');
              if (stripped !== cur.name) candidates.push(stripped);
            }
            cur = cur.parent;
          }
          for (const c of candidates) {
            if (c === 'skin' || wantedMeshMap.has(c)) return c;
          }
          return obj.name || '';
        };

        root.traverse((obj) => {
          if (!obj.isMesh) return;
          const name = resolveName(obj);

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

          const organ = wantedMeshMap.get(name);
          if (!organ) {
            obj.visible = false;
            return;
          }

          const baseHex = (organ.meshColors && organ.meshColors[name]) || organ.color;
          const baseColor = new THREE.Color(baseHex);
          const defaultOpacity = organ.defaultOpacity ?? 1;
          obj.visible = true;
          obj.renderOrder = defaultOpacity < 1 ? 2 : 0;
          obj.material = new THREE.MeshStandardMaterial({
            color: baseColor.clone(),
            roughness: 0.42,
            metalness: 0.05,
            transparent: true,
            opacity: defaultOpacity,
            depthWrite: defaultOpacity >= 0.99
          });
          obj.userData.organId = organ.id;
          obj.userData.meshName = name;
          obj.userData.baseColor = baseColor.clone();
          obj.userData.defaultOpacity = defaultOpacity;

          this.organMeshes.get(organ.id).push(obj);
          this.meshToOrgan.set(obj, organ.id);
          this.pickables.push(obj);
        });

        // 若系統有「相關神經」且開啟 connectAdrenalBranches，由真實脊髓分出神經分支連向左右腎上腺
        const nerveOrgan = this.organs.nerves;
        if (nerveOrgan && nerveOrgan.connectAdrenalBranches) {
          const cordMeshes = this.organMeshes.get('nerves') || [];
          const adrenalMeshes = this.organMeshes.get('adrenal') || [];
          if (cordMeshes.length && adrenalMeshes.length) {
            const cordBox = new THREE.Box3();
            cordMeshes.forEach(m => cordBox.expandByObject(m));
            const cordCenter = cordBox.getCenter(new THREE.Vector3());
            const nerveColor = new THREE.Color(nerveOrgan.color);
            const nerveOpacity = nerveOrgan.defaultOpacity ?? 0.5;

            for (const adm of adrenalMeshes) {
              const aCenter = new THREE.Box3().setFromObject(adm).getCenter(new THREE.Vector3());
              const startY = Math.min(cordBox.max.y - 0.04, Math.max(cordBox.min.y + 0.02, aCenter.y + 0.06));
              const p0 = new THREE.Vector3(cordCenter.x, startY, cordCenter.z);
              const p1 = new THREE.Vector3((cordCenter.x + aCenter.x) * 0.5, (startY + aCenter.y) * 0.5 + 0.01, (cordCenter.z + aCenter.z) * 0.5 - 0.015);
              const p2 = aCenter.clone();
              const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
              const tubeGeo = new THREE.TubeGeometry(curve, 18, 0.0042, 8, false);
              const branchMesh = new THREE.Mesh(
                tubeGeo,
                new THREE.MeshStandardMaterial({
                  color: nerveColor.clone(),
                  roughness: 0.40,
                  metalness: 0.05,
                  transparent: true,
                  opacity: nerveOpacity,
                  depthWrite: false
                })
              );
              branchMesh.renderOrder = 2;
              branchMesh.userData.organId = 'nerves';
              branchMesh.userData.meshName = 'adrenal_nerve_branch';
              branchMesh.userData.baseColor = nerveColor.clone();
              branchMesh.userData.defaultOpacity = nerveOpacity;
              this.scene.add(branchMesh);
              this.organMeshes.get('nerves').push(branchMesh);
              this.meshToOrgan.set(branchMesh, 'nerves');
              this.pickables.push(branchMesh);
            }
          }
        }

        // 計算整具人體與每個器官的真實世界中心座標
        const fullBox = new THREE.Box3();
        if (this.skinMeshes.length) {
          this.skinMeshes.forEach(m => fullBox.expandByObject(m));
        } else {
          this.pickables.forEach(m => fullBox.expandByObject(m));
        }
        if (!fullBox.isEmpty()) {
          fullBox.getCenter(this.bodyCenter);
          const size = fullBox.getSize(new THREE.Vector3());
          this.bodyHeight = size.y || 1.75;
          this.baseRing.position.set(this.bodyCenter.x, fullBox.min.y + 0.01, this.bodyCenter.z);
          this._updateCompassPositions(fullBox.min.y + 0.01);
        }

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

        this.setViewPreset('front', true);
        this._applyVisualStates(0);
        if (this.onReady) this.onReady();
      },
      (evt) => {
        if (this.onProgress && evt.total) {
          this.onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
        }
      },
      (err) => {
        if (this.onError) this.onError(err);
      }
    );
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
    for (const organ of Object.values(this.organs)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pin-label';
      btn.dataset.organ = organ.id;
      btn.innerHTML = `<i style="background:${organ.color}"></i><span>${organ.name}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.focusOrgan(organ.id);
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
      this.compassEls.push({ el, pos: new THREE.Vector3(0, 0.01, 0) });
    }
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

  setViewPreset(name, immediate = false) {
    const dist = this.bodyHeight * 1.82;
    const target = new THREE.Vector3(this.bodyCenter.x, this.bodyCenter.y - 0.03, this.bodyCenter.z);
    const angles = {
      front: [0.16, 1.48],
      right: [-Math.PI / 2, 1.48],
      back: [Math.PI, 1.48],
      left: [Math.PI / 2, 1.48]
    };
    const [azim, polar] = angles[name] || angles.front;
    this._flyTo(target, azim, polar, dist, immediate);
  }

  focusOrgan(organId) {
    const organ = this.organs[organId];
    if (!organ) return;
    this.selectedOrgan = organId;
    const center = this.organCenters.get(organId);
    if (center && organ.camera) {
      this._flyTo(center, organ.camera.azim, organ.camera.polar, organ.camera.dist, false);
    }
    if (this.onSelect) this.onSelect(organId);
  }

  setSystemState(stateCfg) {
    this.activeSet = new Set(stateCfg.active || Object.keys(this.organs));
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
    for (const [organId, meshes] of this.organMeshes) {
      const isSelected = this.selectedOrgan === organId;
      const isActive = this.activeSet.has(organId);
      for (const mesh of meshes) {
        const mat = mesh.material;
        const base = mesh.userData.baseColor;
        const baseOpacity = mesh.userData.defaultOpacity ?? 1;
        // 維持器官原始色彩，不額外疊加藍／橘／紅染色，改以純粹透明度區分參與與未參與
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
        if (!isActive && !isSelected) {
          mat.color.copy(base).lerp(dimMix, 0.72);
          mat.opacity = Math.min(0.18, baseOpacity * 0.32);
          mat.depthWrite = false;
        } else {
          mat.color.copy(base);
          const targetOpacity = isSelected ? Math.min(1, baseOpacity < 1 ? 0.78 : 1) : baseOpacity;
          mat.opacity = targetOpacity;
          mat.depthWrite = targetOpacity >= 0.99;
        }
      }
    }
  }

  _updateLabels() {
    const w = this.viewW || 1;
    const h = this.viewH || 1;
    const tmp = new THREE.Vector3();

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
      const x = (tmp.x * 0.5 + 0.5) * w;
      const y = (-tmp.y * 0.5 + 0.5) * h;
      const isSelected = this.selectedOrgan === id;
      const isActive = this.activeSet.has(id);
      btn.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      btn.style.opacity = isSelected || isActive ? '1' : '0.42';
      btn.style.pointerEvents = this.showLabels ? 'auto' : 'none';
      btn.classList.toggle('is-selected', isSelected);
      btn.classList.toggle('is-active', Boolean(isActive && this.activeSet.size < Object.keys(this.organs).length));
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
