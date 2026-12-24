(() => {
  'use strict';

  const $ = id => document.getElementById(id);

  // 邏輯畫布尺寸（自動依裝置像素比縮放）
  const W = 720;
  const H = 440;

  // 四個微環境區域（形狀、中心點、熱交換係數與溫差模型）
  const HABITATS = {
    rock: {
      id: 'rock',
      name: '向陽岩石',
      cx: 170, cy: 132, rx: 112, ry: 74,
      k: 0.42 // 陽光直射＋岩石導熱，吸熱快
    },
    shade: {
      id: 'shade',
      name: '灌木樹蔭',
      cx: 548, cy: 138, rx: 112, ry: 74,
      k: 0.30
    },
    burrow: {
      id: 'burrow',
      name: '岩石洞穴',
      cx: 162, cy: 332, rx: 98, ry: 66,
      k: 0.24 // 洞穴緩衝，溫度穩定
    },
    sand: {
      id: 'sand',
      name: '開闊沙地',
      cx: 455, cy: 300, rx: 160, ry: 100,
      k: 0.34
    }
  };

  // 一天 24 小時（simHour: 0 = 06:00，24 = 次日 06:00）
  // 1x 速度下每 3 秒過 1 小時（約 72 秒完成完整 24 小時）
  const HOURS_PER_SEC = 1 / 3;
  const OPT_MIN = 30;
  const OPT_MAX = 37;
  const HOT_LIMIT = 40;
  const COLD_LIMIT = 22;

  const desertCanvas = $('desertCanvas');
  const ctx = desertCanvas.getContext('2d');
  const chartCanvas = $('chartCanvas');
  const chartCtx = chartCanvas.getContext('2d');

  // 模擬狀態
  const state = {
    started: false,
    running: false,
    finished: false,
    speed: 1,
    simHour: 0, // 0..24 (0 = 06:00, 6 = 12:00, 12 = 18:00, 18 = 00:00, 24 = 06:00)
    lizard: {
      x: 375,
      y: 268,
      angle: -0.4,
      speed: 0,
      gait: 0,
      temp: 24.0,
      tail: [],
      tongueTimer: 0,
      tongueTarget: null
    },
    target: null,
    keys: new Set(),
    pointerDown: false,
    insects: [],
    popups: [],
    caught: 0,
    optimalHours: 0,
    overheatHours: 0,
    minTemp: 24.0,
    maxTemp: 24.0,
    lizardEnergy: 0,
    gerbilEnergy: 0,
    showGerbil: false,
    history: [], // { h, lizardT, envT, gerbilT }
    lastSampleHour: -1,
    dustMotes: Array.from({ length: 18 }, (_, i) => ({
      x: (i * 97 + 43) % W,
      y: (i * 61 + 29) % H,
      r: 1.4 + (i % 3) * 0.7
    }))
  };

  // 初始化尾巴節點
  function resetTail() {
    state.lizard.tail = [];
    for (let i = 0; i < 6; i++) {
      state.lizard.tail.push({
        x: state.lizard.x - Math.cos(state.lizard.angle) * (10 + i * 7),
        y: state.lizard.y - Math.sin(state.lizard.angle) * (10 + i * 7)
      });
    }
  }

  // 太陽強度（0..1，simHour=0 為 06:00 日出，simHour=7 為 13:00 最強，simHour=12 為 18:00 日落）
  function solarFactor(simHour) {
    if (simHour <= 0 || simHour >= 12.6) return 0;
    const t = simHour / 12.6;
    return Math.pow(Math.sin(Math.PI * t), 1.35);
  }

  // 地表與空氣的日夜背景溫度（最高點略晚於正午，約 13:30）
  function diurnalWave(simHour) {
    // cos 波形：峰值在 simHour = 7.5（13:30），谷值在 simHour = 19.5（01:30）
    return 0.5 + 0.5 * Math.cos(((simHour - 7.5) / 24) * Math.PI * 2);
  }

  // 各微環境即時溫度（教學模擬，與體溫單元第 4 區一致：中午岩石上最高可超 45°C、洞穴約 25°C）
  function getHabitatTemp(habId, simHour) {
    const sun = solarFactor(simHour);
    const wave = diurnalWave(simHour);
    switch (habId) {
      case 'rock':
        // 岩石吸太陽輻射極強：清晨 19°C → 正午 49°C → 深夜 17°C
        return 16.8 + wave * 12.2 + sun * 20.5;
      case 'sand':
        // 開闊沙地：清晨 18°C → 午後 42°C → 深夜 15°C
        return 15.0 + wave * 15.0 + sun * 12.2;
      case 'shade':
        // 灌木樹蔭（無陽光直射）：清晨 18°C → 午後 33°C → 深夜 16°C
        return 16.0 + wave * 15.8 + sun * 1.4;
      case 'burrow':
        // 岩石洞穴（地底恆溫緩衝）：全天穩定在 23.2°C～26.8°C
        return 23.2 + wave * 3.6;
      default:
        return 25;
    }
  }

  // 沙鼠體溫（內溫動物，全天維持在 36.9～37.3°C 窄範圍微調）
  function getGerbilTemp(simHour) {
    return 37.1 + Math.sin(simHour * 0.9) * 0.14 + Math.cos(simHour * 2.1) * 0.06;
  }

  // 判斷座標所在微環境
  function getHabitatAt(x, y) {
    for (const id of ['rock', 'shade', 'burrow']) {
      const h = HABITATS[id];
      const dx = (x - h.cx) / h.rx;
      const dy = (y - h.cy) / h.ry;
      if (dx * dx + dy * dy <= 1) return id;
    }
    return 'sand';
  }

  // 生成沙漠昆蟲（多在開闊沙地與岩石邊緣出沒）
  function spawnInsect() {
    for (let attempt = 0; attempt < 25; attempt++) {
      const x = 70 + Math.random() * (W - 140);
      const y = 70 + Math.random() * (H - 130);
      const hab = getHabitatAt(x, y);
      if (hab === 'burrow') continue;
      const distLizard = Math.hypot(x - state.lizard.x, y - state.lizard.y);
      if (distLizard < 90) continue;
      state.insects.push({
        x, y,
        vx: (Math.random() - 0.5) * 26,
        vy: (Math.random() - 0.5) * 26,
        wiggle: Math.random() * Math.PI * 2,
        life: 16 + Math.random() * 14
      });
      return;
    }
  }

  function formatClock(simHour) {
    const totalMin = Math.floor((6 * 60 + simHour * 60) % (24 * 60));
    const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function getPeriodInfo(simHour) {
    const h24 = (6 + simHour) % 24;
    if (h24 >= 5.5 && h24 < 9) return { icon: '🌅', label: '清晨' };
    if (h24 >= 9 && h24 < 11.5) return { icon: '🌤️', label: '上午' };
    if (h24 >= 11.5 && h24 < 15.5) return { icon: '☀️', label: '正午烈日' };
    if (h24 >= 15.5 && h24 < 18.5) return { icon: '🌇', label: '傍晚' };
    return { icon: '🌙', label: '深夜' };
  }

  function getLizardStatus(temp) {
    if (temp > HOT_LIMIT) return { text: '過熱警告！', cls: 'is-hot', speedMul: 0.72 };
    if (temp > OPT_MAX) return { text: '偏熱（建議遮蔭）', cls: 'is-warm', speedMul: 0.96 };
    if (temp >= OPT_MIN) return { text: '最佳活動狀態', cls: 'is-optimal', speedMul: 1.0 };
    if (temp >= COLD_LIMIT) return { text: '偏涼（行動較慢）', cls: 'is-cold', speedMul: 0.56 + ((temp - COLD_LIMIT) / (OPT_MIN - COLD_LIMIT)) * 0.34 };
    return { text: '過冷僵硬', cls: 'is-cold', speedMul: 0.32 };
  }

  function resetSimulation() {
    state.started = false;
    state.running = false;
    state.finished = false;
    state.simHour = 0;
    state.lizard.x = 375;
    state.lizard.y = 268;
    state.lizard.angle = -0.45;
    state.lizard.speed = 0;
    state.lizard.gait = 0;
    state.lizard.temp = 24.0;
    state.lizard.tongueTimer = 0;
    state.target = null;
    state.insects = [];
    state.popups = [];
    state.caught = 0;
    state.optimalHours = 0;
    state.overheatHours = 0;
    state.minTemp = 24.0;
    state.maxTemp = 24.0;
    state.lizardEnergy = 0;
    state.gerbilEnergy = 0;
    state.history = [{
      h: 0,
      lizardT: 24.0,
      envT: getHabitatTemp('sand', 0),
      gerbilT: getGerbilTemp(0)
    }];
    state.lastSampleHour = 0;
    resetTail();
    for (let i = 0; i < 4; i++) spawnInsect();

    $('startOverlay').hidden = false;
    $('summaryCard').hidden = true;
    $('finishBtn').hidden = true;
    $('alertBanner').hidden = true;
    $('playPauseBtn').textContent = '開始模擬';
    resetInquiryUI();
    updateHUD();
    drawDesert();
    drawChart();
  }

  function startSimulation() {
    if (state.finished) resetSimulation();
    state.started = true;
    state.running = true;
    $('startOverlay').hidden = true;
    $('finishBtn').hidden = false;
    $('playPauseBtn').textContent = '暫停';
    updateHUD();
  }

  function togglePlayPause() {
    if (!state.started) {
      startSimulation();
      return;
    }
    if (state.finished) {
      resetSimulation();
      startSimulation();
      return;
    }
    state.running = !state.running;
    $('playPauseBtn').textContent = state.running ? '暫停' : '繼續模擬';
  }

  function finishSimulation() {
    state.running = false;
    state.finished = true;
    $('playPauseBtn').textContent = '重新模擬';
    $('finishBtn').hidden = true;
    $('alertBanner').hidden = true;

    // 結算時自動開啟沙鼠對照，方便學生直接比較外溫與內溫曲線及食物能量
    state.showGerbil = true;
    $('showGerbilToggle').checked = true;
    $('gerbilLegendItem').hidden = false;
    $('energyCard').hidden = false;

    const elapsedH = Math.max(0.1, state.simHour);
    const optPct = Math.round((state.optimalHours / elapsedH) * 100);
    const overheatMin = Math.round(state.overheatHours * 60);

    $('sumOptimal').textContent = `${optPct}%`;
    $('sumRange').textContent = `${state.minTemp.toFixed(1)}°C ～ ${state.maxTemp.toFixed(1)}°C`;
    $('sumInsects').textContent = `${state.caught} 隻`;
    $('sumOverheat').textContent = `${overheatMin} 分鐘`;

    let verdict = '';
    if (optPct >= 65 && overheatMin <= 30) {
      verdict = `表現非常出色！你讓沙漠蜥蜴有 ${optPct}% 的時間維持在最佳活動體溫，也避開了長時間過熱。仔細看看上方的 24 小時折線圖：蜥蜴必須不斷靠移動來調整體溫，而沙鼠（內溫動物）的體溫幾乎維持一條水平線，但沙鼠消耗的食物能量明顯比蜥蜴多。`;
    } else if (overheatMin > 60) {
      verdict = `正午的向陽岩石與沙地溫度極高，蜥蜴累積過熱了 ${overheatMin} 分鐘。下次試著在清晨曬太陽快速吸收熱量，快接近中午時提早移往灌木樹蔭或岩石洞穴散失熱量！`;
    } else {
      verdict = `你完成了沙漠蜥蜴的體溫紀錄（最佳體溫維持 ${optPct}%）。從折線圖可以看出，外溫動物的體溫高度受到所在微環境溫度影響；試著善用清晨曬太陽、中午躲樹蔭與深夜進洞穴的策略再挑戰一次！`;
    }
    $('sumVerdict').textContent = verdict;
    $('summaryCard').hidden = false;
    updateHUD();
    drawChart();
    $('summaryCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // 每幀更新物理與生態模擬
  function step(dt) {
    if (!state.running || state.finished) return;

    const scaledDt = dt * state.speed;
    const dHour = scaledDt * HOURS_PER_SEC;
    state.simHour = Math.min(24, state.simHour + dHour);

    // 1. 計算輸入方向（鍵盤優先，其次滑鼠／快捷按鈕目標）
    let dx = 0;
    let dy = 0;
    if (state.keys.has('ArrowLeft') || state.keys.has('KeyA')) dx -= 1;
    if (state.keys.has('ArrowRight') || state.keys.has('KeyD')) dx += 1;
    if (state.keys.has('ArrowUp') || state.keys.has('KeyW')) dy -= 1;
    if (state.keys.has('ArrowDown') || state.keys.has('KeyS')) dy += 1;

    if (dx !== 0 || dy !== 0) {
      state.target = null;
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    } else if (state.target) {
      const tx = state.target.x - state.lizard.x;
      const ty = state.target.y - state.lizard.y;
      const dist = Math.hypot(tx, ty);
      if (dist > 7) {
        dx = tx / dist;
        dy = ty / dist;
      } else {
        state.target = null;
      }
    }

    // 2. 依蜥蜴體溫決定移動速率
    const status = getLizardStatus(state.lizard.temp);
    const maxSpeed = 148 * status.speedMul;
    if (dx !== 0 || dy !== 0) {
      const desiredAngle = Math.atan2(dy, dx);
      let diff = desiredAngle - state.lizard.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.lizard.angle += diff * Math.min(1, dt * 11);

      const moveDist = maxSpeed * dt * (state.speed >= 4 ? 1.45 : state.speed >= 2 ? 1.2 : 1.0);
      state.lizard.x = Math.max(32, Math.min(W - 32, state.lizard.x + dx * moveDist));
      state.lizard.y = Math.max(38, Math.min(H - 32, state.lizard.y + dy * moveDist));
      state.lizard.speed = moveDist / Math.max(0.001, dt);
      state.lizard.gait += moveDist * 0.16;
    } else {
      state.lizard.speed *= 0.85;
    }

    // 更新多節尾巴跟隨
    let prevX = state.lizard.x - Math.cos(state.lizard.angle) * 10;
    let prevY = state.lizard.y - Math.sin(state.lizard.angle) * 10;
    for (let i = 0; i < state.lizard.tail.length; i++) {
      const seg = state.lizard.tail[i];
      const segDx = prevX - seg.x;
      const segDy = prevY - seg.y;
      const dist = Math.hypot(segDx, segDy) || 0.001;
      const desired = 7.2 - i * 0.45;
      const sway = Math.sin(state.lizard.gait - i * 0.7) * (state.lizard.speed > 10 ? 0.55 : 0.08);
      seg.x = prevX - (segDx / dist) * desired + (-segDy / dist) * sway;
      seg.y = prevY - (segDy / dist) * desired + (segDx / dist) * sway;
      prevX = seg.x;
      prevY = seg.y;
    }

    if (state.lizard.tongueTimer > 0) {
      state.lizard.tongueTimer = Math.max(0, state.lizard.tongueTimer - dt);
    }

    // 3. 熱交換模型：外溫動物體溫趨近所在微環境溫度
    const habId = getHabitatAt(state.lizard.x, state.lizard.y);
    const hab = HABITATS[habId];
    const envT = getHabitatTemp(habId, state.simHour);
    const dT = hab.k * (envT - state.lizard.temp) * (dHour * 2.25);
    state.lizard.temp += dT;

    state.minTemp = Math.min(state.minTemp, state.lizard.temp);
    state.maxTemp = Math.max(state.maxTemp, state.lizard.temp);
    if (state.lizard.temp >= OPT_MIN && state.lizard.temp <= OPT_MAX) {
      state.optimalHours += dHour;
    }
    if (state.lizard.temp > HOT_LIMIT) {
      state.overheatHours += dHour;
    }

    // 4. 累積食物能量消耗（對照體溫單元表 3：同體重 30g）
    // 蜥蜴（外溫）：體溫越高代謝略高，但整體極省能量（全天約 0.8~1.2 單位）
    const lizardRate = 0.018 + Math.max(0, (state.lizard.temp - 15) * 0.0014) + (state.lizard.speed > 20 ? 0.006 : 0);
    state.lizardEnergy += lizardRate * dHour;
    // 沙鼠（內溫）：在陰涼環境下氣溫越低，需要消耗越多食物能量補回散失的熱量（全天約 3.5~5.2 單位）
    const shadeT = getHabitatTemp('shade', state.simHour);
    const gerbilRate = 0.11 + Math.max(0, (37 - shadeT) * 0.0115);
    state.gerbilEnergy += gerbilRate * dHour;

    // 5. 更新昆蟲移動與捕食
    for (let i = state.insects.length - 1; i >= 0; i--) {
      const bug = state.insects[i];
      bug.life -= scaledDt * 0.45;
      bug.wiggle += dt * 10;
      if (Math.random() < dt * 1.4) {
        const ang = Math.atan2(bug.vy, bug.vx) + (Math.random() - 0.5) * 1.6;
        const sp = 18 + Math.random() * 18;
        bug.vx = Math.cos(ang) * sp;
        bug.vy = Math.sin(ang) * sp;
      }
      bug.x += bug.vx * dt;
      bug.y += bug.vy * dt;
      if (bug.x < 50 || bug.x > W - 50) bug.vx *= -1;
      if (bug.y < 55 || bug.y > H - 45) bug.vy *= -1;
      bug.x = Math.max(46, Math.min(W - 46, bug.x));
      bug.y = Math.max(52, Math.min(H - 42, bug.y));

      const distToHead = Math.hypot(
        bug.x - (state.lizard.x + Math.cos(state.lizard.angle) * 12),
        bug.y - (state.lizard.y + Math.sin(state.lizard.angle) * 12)
      );
      if (distToHead < 26 && state.lizard.temp >= COLD_LIMIT && state.lizard.temp <= 42) {
        state.caught += 1;
        state.lizard.tongueTimer = 0.24;
        state.lizard.tongueTarget = { x: bug.x, y: bug.y };
        state.popups.push({ x: bug.x, y: bug.y - 8, text: '+1 昆蟲', alpha: 1 });
        state.insects.splice(i, 1);
      } else if (bug.life <= 0) {
        state.insects.splice(i, 1);
      }
    }
    if (state.insects.length < 4 && Math.random() < dt * 1.5) {
      spawnInsect();
    }

    for (let i = state.popups.length - 1; i >= 0; i--) {
      const p = state.popups[i];
      p.y -= dt * 28;
      p.alpha -= dt * 1.1;
      if (p.alpha <= 0) state.popups.splice(i, 1);
    }

    // 6. 定期取樣折線圖資料點（每 0.2 小時一筆）
    if (state.simHour - state.lastSampleHour >= 0.2 || state.simHour >= 24) {
      state.lastSampleHour = state.simHour;
      state.history.push({
        h: state.simHour,
        lizardT: state.lizard.temp,
        envT,
        gerbilT: getGerbilTemp(state.simHour)
      });
    }

    updateHUD();
    if (state.simHour >= 24) {
      finishSimulation();
    }
  }

  function updateHUD() {
    const habId = getHabitatAt(state.lizard.x, state.lizard.y);
    const envT = getHabitatTemp(habId, state.simHour);
    const lizardT = state.lizard.temp;
    const status = getLizardStatus(lizardT);
    const period = getPeriodInfo(state.simHour);

    $('clockDisplay').textContent = formatClock(state.simHour);
    $('periodDisplay').textContent = period.label;
    $('skyIcon').textContent = period.icon;
    $('dayProgressFill').style.width = `${(state.simHour / 24) * 100}%`;

    $('lizardTempVal').textContent = `${lizardT.toFixed(1)}°C`;
    const chip = $('lizardStateChip');
    chip.textContent = status.text;
    chip.className = `state-chip ${status.cls}`;

    $('envTempVal').textContent = `${envT.toFixed(1)}°C`;
    $('envZoneName').textContent = HABITATS[habId].name;

    const elapsedH = Math.max(0.01, state.simHour);
    const optPct = state.simHour > 0.05 ? Math.round((state.optimalHours / elapsedH) * 100) : 0;
    $('insectCountVal').textContent = `${state.caught} 隻`;
    $('optimalPctVal').textContent = `最佳體溫 ${optPct}%`;

    // 更新四顆微環境按鈕即時溫度與目前所在標記
    $('tempRock').textContent = `${getHabitatTemp('rock', state.simHour).toFixed(0)}°C`;
    $('tempSand').textContent = `${getHabitatTemp('sand', state.simHour).toFixed(0)}°C`;
    $('tempShade').textContent = `${getHabitatTemp('shade', state.simHour).toFixed(0)}°C`;
    $('tempBurrow').textContent = `${getHabitatTemp('burrow', state.simHour).toFixed(0)}°C`;
    document.querySelectorAll('.hab-btn').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.hab === habId));
    });

    // 即時熱量傳遞方向（完整主語）
    const flowBox = $('heatFlowBox');
    const flowText = $('heatFlowText');
    const diff = envT - lizardT;
    if (!state.started) {
      flowBox.className = 'heat-flow-box';
      flowText.textContent = '按「開始模擬」後，即可觀察蜥蜴與所在環境之間的熱量傳遞方向。';
    } else if (diff > 0.45) {
      flowBox.className = 'heat-flow-box is-absorb';
      flowText.textContent = `環境（${envT.toFixed(1)}°C）→ 蜥蜴（${lizardT.toFixed(1)}°C）：蜥蜴正在吸收熱量，體溫上升中。`;
    } else if (diff < -0.45) {
      flowBox.className = 'heat-flow-box is-lose';
      flowText.textContent = `蜥蜴（${lizardT.toFixed(1)}°C）→ 環境（${envT.toFixed(1)}°C）：蜥蜴正在散失熱量，體溫下降中。`;
    } else {
      flowBox.className = 'heat-flow-box is-steady';
      flowText.textContent = `蜥蜴吸收熱量與散失熱量大致相等，蜥蜴的體溫維持在 ${lizardT.toFixed(1)}°C 附近。`;
    }

    // 過熱或過冷警示
    const alert = $('alertBanner');
    if (state.running && lizardT > HOT_LIMIT) {
      alert.hidden = false;
      alert.className = 'alert-banner is-hot';
      alert.textContent = '⚠️ 蜥蜴的體溫超過 40°C！快移動到灌木樹蔭或岩石洞穴散失熱量。';
    } else if (state.running && lizardT < COLD_LIMIT) {
      alert.hidden = false;
      alert.className = 'alert-banner is-cold';
      alert.textContent = '❄️ 蜥蜴的體溫低於 22°C，行動變得遲緩！白天可到向陽岩石吸收熱量，夜晚可躲進岩石洞穴。';
    } else {
      alert.hidden = true;
    }

    // 食物能量比較條
    if (state.showGerbil) {
      const maxE = Math.max(5.5, state.gerbilEnergy * 1.15, 1);
      $('lizardEnergyVal').textContent = state.lizardEnergy.toFixed(1);
      $('gerbilEnergyVal').textContent = state.gerbilEnergy.toFixed(1);
      $('lizardEnergyBar').style.width = `${Math.min(100, (state.lizardEnergy / maxE) * 100)}%`;
      $('gerbilEnergyBar').style.width = `${Math.min(100, (state.gerbilEnergy / maxE) * 100)}%`;
    }
  }

  // ===== 繪製沙漠互動舞台 =====
  function setupHiDPI(canvas, context, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(logicalW * dpr);
    const targetH = Math.round(logicalH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // 顏色線性插值，讓清晨→正午→傍晚→深夜平順過渡不跳變
  function lerpColor(hexA, hexB, t) {
    const k = Math.max(0, Math.min(1, t));
    const a = parseInt(hexA.slice(1), 16);
    const b = parseInt(hexB.slice(1), 16);
    const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k);
    const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k);
    const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * k);
    return `rgb(${r},${g},${bl})`;
  }

  function getDaylight(simHour) {
    // 06:00 (0) 暖金晨光 0.68 → 08:30~16:00 (2.5~10) 亮沙白晝 1.0 → 18:00 (12) 傍晚橘光 0.52 → 19:30~04:30 (13.5~22.5) 深夜 0.0 → 06:00 (24) 0.68
    if (simHour <= 2.5) return 0.68 + (simHour / 2.5) * 0.32;
    if (simHour <= 10.0) return 1.0;
    if (simHour <= 13.5) return Math.max(0, 1.0 - ((simHour - 10.0) / 3.5));
    if (simHour <= 22.5) return 0.0;
    return ((simHour - 22.5) / 1.5) * 0.68;
  }

  function drawDesert() {
    setupHiDPI(desertCanvas, ctx, W, H);
    const sun = solarFactor(state.simHour);
    const daylight = getDaylight(state.simHour);
    const isNight = daylight < 0.25;

    // 1. 沙地底色（清晨暖金 → 正午亮沙 → 傍晚橘金 → 深夜月光冷沙，平滑漸變）
    const sandGrad = ctx.createLinearGradient(0, 0, W, H);
    sandGrad.addColorStop(0, lerpColor('#556275', '#f5e1b9', daylight));
    sandGrad.addColorStop(0.55, lerpColor('#4b586b', '#edd09c', daylight));
    sandGrad.addColorStop(1, lerpColor('#404c5e', '#e3be82', daylight));
    ctx.fillStyle = sandGrad;
    ctx.fillRect(0, 0, W, H);

    // 沙丘波紋
    ctx.save();
    ctx.strokeStyle = isNight ? 'rgba(255,255,255,0.06)' : 'rgba(180,130,65,0.18)';
    ctx.lineWidth = 2;
    for (let y = 36; y < H; y += 44) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 40) {
        const wy = y + Math.sin(x * 0.018 + y * 0.07) * 7;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 細沙石點綴
    ctx.fillStyle = isNight ? 'rgba(203,213,225,0.16)' : 'rgba(146,98,42,0.22)';
    for (const m of state.dustMotes) {
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 日照陰影偏移（隨時間由左向右移）
    const sunProg = Math.max(0, Math.min(1, state.simHour / 12.6));
    const shadowX = isNight ? 4 : (0.5 - sunProg) * 26;
    const shadowY = isNight ? 6 : 10 + (1 - sun) * 8;

    // 2. 向陽岩石（左上）
    const rock = HABITATS.rock;
    ctx.save();
    ctx.fillStyle = isNight ? 'rgba(15,23,42,0.26)' : 'rgba(120,76,28,0.22)';
    ctx.beginPath();
    ctx.ellipse(rock.cx + shadowX * 0.6, rock.cy + shadowY * 0.7, rock.rx + 4, rock.ry + 3, -0.08, 0, Math.PI * 2);
    ctx.fill();

    const rockGrad = ctx.createRadialGradient(rock.cx - 24, rock.cy - 20, 12, rock.cx, rock.cy, rock.rx);
    rockGrad.addColorStop(0, lerpColor('#768396', sun > 0.65 ? '#f0bc88' : '#e2ba8e', daylight));
    rockGrad.addColorStop(0.65, lerpColor('#647183', '#c8925d', daylight));
    rockGrad.addColorStop(1, lerpColor('#546071', '#a97444', daylight));
    ctx.fillStyle = rockGrad;
    ctx.beginPath();
    ctx.ellipse(rock.cx, rock.cy, rock.rx, rock.ry, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isNight ? 'rgba(226,232,240,0.22)' : 'rgba(255,244,224,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 岩石紋理與熱波提示（正午時）
    ctx.strokeStyle = isNight ? 'rgba(30,41,59,0.28)' : 'rgba(110,66,28,0.25)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rock.cx - 56, rock.cy - 8);
    ctx.quadraticCurveTo(rock.cx - 8, rock.cy - 22, rock.cx + 48, rock.cy - 4);
    ctx.moveTo(rock.cx - 38, rock.cy + 24);
    ctx.quadraticCurveTo(rock.cx + 8, rock.cy + 14, rock.cx + 52, rock.cy + 28);
    ctx.stroke();

    if (sun > 0.55) {
      ctx.strokeStyle = `rgba(255,237,213,${0.25 + sun * 0.3})`;
      ctx.lineWidth = 2;
      const pulse = (performance.now() * 0.002) % 1;
      for (let i = -1; i <= 1; i++) {
        const rx = rock.cx + i * 36;
        const ry = rock.cy - 26 - pulse * 14;
        ctx.beginPath();
        ctx.moveTo(rx - 4, ry + 10);
        ctx.quadraticCurveTo(rx + 4, ry + 4, rx - 3, ry - 4);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 3. 岩石洞穴（左下）
    const burrow = HABITATS.burrow;
    ctx.save();
    // 洞口周圍岩丘
    const moundGrad = ctx.createRadialGradient(burrow.cx - 12, burrow.cy - 18, 12, burrow.cx, burrow.cy, burrow.rx);
    moundGrad.addColorStop(0, lerpColor('#637082', '#a88c6c', daylight));
    moundGrad.addColorStop(1, lerpColor('#465264', '#7e664d', daylight));
    ctx.fillStyle = moundGrad;
    ctx.beginPath();
    ctx.ellipse(burrow.cx, burrow.cy, burrow.rx, burrow.ry, 0.06, 0, Math.PI * 2);
    ctx.fill();

    // 深邃洞穴內部
    const holeGrad = ctx.createRadialGradient(burrow.cx, burrow.cy + 4, 8, burrow.cx, burrow.cy + 4, burrow.rx * 0.72);
    holeGrad.addColorStop(0, '#131d29');
    holeGrad.addColorStop(0.75, '#1e2c3c');
    holeGrad.addColorStop(1, '#364656');
    ctx.fillStyle = holeGrad;
    ctx.beginPath();
    ctx.ellipse(burrow.cx, burrow.cy + 4, burrow.rx * 0.68, burrow.ry * 0.62, 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isNight ? 'rgba(148,163,184,0.35)' : 'rgba(65,45,28,0.45)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    // 4. 灌木樹蔭（右上）
    const shade = HABITATS.shade;
    ctx.save();
    // 地面的涼爽樹影
    ctx.fillStyle = isNight ? 'rgba(15,23,42,0.42)' : 'rgba(30,58,52,0.28)';
    ctx.beginPath();
    ctx.ellipse(shade.cx + shadowX * 0.35, shade.cy + 8, shade.rx, shade.ry, 0.05, 0, Math.PI * 2);
    ctx.fill();

    // 多叢沙漠灌木葉冠（半透明讓躲在樹蔭下的蜥蜴依然清楚可見！）
    const puffs = [
      [-46, -12, 42], [2, -26, 48], [48, -10, 40],
      [-24, 16, 38], [26, 16, 36]
    ];
    for (const [ox, oy, r] of puffs) {
      const g = ctx.createRadialGradient(shade.cx + ox - 8, shade.cy + oy - 10, 4, shade.cx + ox, shade.cy + oy, r);
      const topC = lerpColor('#346e5c', '#4aa676', daylight);
      const botC = lerpColor('#1e483e', '#24704e', daylight);
      ctx.globalAlpha = 0.8;
      g.addColorStop(0, topC);
      g.addColorStop(1, botC);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(shade.cx + ox, shade.cy + oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // 5. 繪製昆蟲（甲蟲）
    for (const bug of state.insects) {
      ctx.save();
      ctx.translate(bug.x, bug.y);
      const ang = Math.atan2(bug.vy, bug.vx);
      ctx.rotate(ang);
      // 陰影
      ctx.fillStyle = 'rgba(15,23,42,0.22)';
      ctx.beginPath();
      ctx.ellipse(1, 3, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // 小腳
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.2;
      const legWag = Math.sin(bug.wiggle) * 2;
      for (const lx of [-3, 1]) {
        ctx.beginPath();
        ctx.moveTo(lx, -4);
        ctx.lineTo(lx + legWag, -8);
        ctx.moveTo(lx, 4);
        ctx.lineTo(lx - legWag, 8);
        ctx.stroke();
      }
      // 身體
      ctx.fillStyle = '#3f2e1f';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.ellipse(-1, 0, 3.8, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. 目標移動指示點
    if (state.target) {
      ctx.save();
      ctx.strokeStyle = isNight ? 'rgba(186,230,253,0.75)' : 'rgba(5,117,104,0.65)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(state.lizard.x, state.lizard.y);
      ctx.lineTo(state.target.x, state.target.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(state.target.x, state.target.y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. 繪製沙漠蜥蜴
    drawLizard();

    // 8. 捕食浮動文字
    for (const p of state.popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.font = '700 14px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#047857';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }

    // 9. 微環境地圖標籤（顯示名稱＋即時溫度）
    drawHabitatTag('rock', '向陽岩石', rock.cx, rock.cy - rock.ry - 8);
    drawHabitatTag('shade', '灌木樹蔭', shade.cx, shade.cy - shade.ry - 8);
    drawHabitatTag('burrow', '岩石洞穴', burrow.cx, burrow.cy - burrow.ry - 8);
    drawHabitatTag('sand', '開闊沙地', 535, 392);

    // 10. 夜晚柔和星空月光邊框提示
    if (isNight) {
      ctx.save();
      ctx.fillStyle = 'rgba(15,29,52,0.18)';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function drawHabitatTag(habId, label, x, y) {
    const t = getHabitatTemp(habId, state.simHour);
    const text = `${label} ${t.toFixed(0)}°C`;
    ctx.save();
    ctx.font = '700 12.5px "Noto Sans TC", sans-serif';
    const tw = ctx.measureText(text).width;
    const padX = 10;
    const bw = tw + padX * 2;
    const bh = 24;
    const bx = Math.max(8, Math.min(W - bw - 8, x - bw / 2));
    const by = Math.max(8, Math.min(H - bh - 8, y - bh / 2));

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = t > HOT_LIMIT ? '#ef4444' : t < COLD_LIMIT ? '#0284c7' : '#cbd5e1';
    ctx.lineWidth = 1.4;
    roundRect(ctx, bx, by, bw, bh, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = t > HOT_LIMIT ? '#b91c1c' : t < COLD_LIMIT ? '#0369a1' : '#152e45';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + bw / 2, by + bh / 2 + 0.5);
    ctx.restore();
  }

  function drawLizard() {
    const liz = state.lizard;
    const t = liz.temp;

    ctx.save();
    // 體溫狀態光環
    let auraColor = 'rgba(5,150,105,0.22)';
    let bodyColor = '#4d8b55';
    let stripeColor = '#2f6037';
    if (t > HOT_LIMIT) {
      const pulse = 0.25 + 0.2 * Math.sin(performance.now() * 0.014);
      auraColor = `rgba(220,38,38,${pulse})`;
      bodyColor = '#b45309';
      stripeColor = '#7c2d12';
    } else if (t > OPT_MAX) {
      auraColor = 'rgba(234,88,12,0.22)';
      bodyColor = '#7c8a38';
      stripeColor = '#4d5b1f';
    } else if (t < COLD_LIMIT) {
      auraColor = 'rgba(2,132,199,0.26)';
      bodyColor = '#4a7c8c';
      stripeColor = '#2c5362';
    }

    ctx.fillStyle = auraColor;
    ctx.beginPath();
    ctx.arc(liz.x, liz.y, 26, 0, Math.PI * 2);
    ctx.fill();

    // 吐舌捕食瞬間
    if (liz.tongueTimer > 0 && liz.tongueTarget) {
      const hx = liz.x + Math.cos(liz.angle) * 18;
      const hy = liz.y + Math.sin(liz.angle) * 18;
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(liz.tongueTarget.x, liz.tongueTarget.y);
      ctx.stroke();
    }

    // 尾巴（平滑漸細）
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = liz.tail.length - 1; i >= 0; i--) {
      const p1 = i === 0 ? { x: liz.x - Math.cos(liz.angle) * 8, y: liz.y - Math.sin(liz.angle) * 8 } : liz.tail[i - 1];
      const p2 = liz.tail[i];
      ctx.strokeStyle = bodyColor;
      ctx.lineWidth = Math.max(2.2, 8.2 - i * 1.15);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    // 身體＋四肢＋頭
    ctx.translate(liz.x, liz.y);
    ctx.rotate(liz.angle);

    // 地面陰影
    ctx.fillStyle = 'rgba(15,23,42,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 四隻腳（步態交替擺動）
    const step = Math.sin(liz.gait) * (liz.speed > 8 ? 5 : 0);
    ctx.strokeStyle = stripeColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    // 前左、前右
    drawLeg(ctx, 5, -6, 9 + step, -15);
    drawLeg(ctx, 5, 6, 9 - step, 15);
    // 後左、後右
    drawLeg(ctx, -7, -6, -11 - step, -15);
    drawLeg(ctx, -7, 6, -11 + step, 15);

    // 軀幹
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 7.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 背部斑紋
    ctx.fillStyle = stripeColor;
    for (const bx of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.ellipse(bx, 0, 2.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 頭部
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(14.5, 0, 8.5, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 雙眼
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(16.5, -3.5, 2.2, 0, Math.PI * 2);
    ctx.arc(16.5, 3.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(17.2, -3.5, 1.2, 0, Math.PI * 2);
    ctx.arc(17.2, 3.5, 1.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawLeg(c, x1, y1, x2, y2) {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // ===== 繪製 24 小時平滑體溫折線圖 =====
  function drawSmoothPath(c, pts) {
    if (pts.length === 0) return;
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 1) return;
    if (pts.length === 2) {
      c.lineTo(pts[1].x, pts[1].y);
      return;
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      c.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
  }

  function drawChart() {
    const CW = 480;
    const CH = 240;
    setupHiDPI(chartCanvas, chartCtx, CW, CH);

    const pad = { l: 44, r: 16, t: 14, b: 30 };
    const pw = CW - pad.l - pad.r;
    const ph = CH - pad.t - pad.b;
    const minT = 10;
    const maxT = 55;

    const toX = h => pad.l + (h / 24) * pw;
    const toY = t => pad.t + ph - ((t - minT) / (maxT - minT)) * ph;

    chartCtx.clearRect(0, 0, CW, CH);

    // 網格背景
    chartCtx.fillStyle = '#ffffff';
    chartCtx.fillRect(pad.l, pad.t, pw, ph);

    // 最佳活動區帶（30~37°C）
    const yOptTop = toY(OPT_MAX);
    const yOptBot = toY(OPT_MIN);
    chartCtx.fillStyle = 'rgba(16,185,129,0.14)';
    chartCtx.fillRect(pad.l, yOptTop, pw, yOptBot - yOptTop);

    // 過熱警戒線（40°C）
    const yHot = toY(HOT_LIMIT);
    chartCtx.save();
    chartCtx.strokeStyle = 'rgba(220,38,38,0.45)';
    chartCtx.setLineDash([4, 4]);
    chartCtx.lineWidth = 1.2;
    chartCtx.beginPath();
    chartCtx.moveTo(pad.l, yHot);
    chartCtx.lineTo(pad.l + pw, yHot);
    chartCtx.stroke();
    chartCtx.restore();

    // 水平刻度與標籤
    chartCtx.font = '600 11px "Noto Sans TC", sans-serif';
    chartCtx.textAlign = 'right';
    chartCtx.textBaseline = 'middle';
    for (const tv of [10, 20, 30, 40, 50]) {
      const y = toY(tv);
      chartCtx.strokeStyle = '#e8eff5';
      chartCtx.lineWidth = 1;
      chartCtx.beginPath();
      chartCtx.moveTo(pad.l, y);
      chartCtx.lineTo(pad.l + pw, y);
      chartCtx.stroke();
      chartCtx.fillStyle = '#52677d';
      chartCtx.fillText(`${tv}°C`, pad.l - 6, y);
    }

    // 垂直時間刻度
    chartCtx.textAlign = 'center';
    chartCtx.textBaseline = 'top';
    const xTicks = [
      [0, '06:00'],
      [6, '12:00'],
      [12, '18:00'],
      [18, '00:00'],
      [24, '06:00']
    ];
    for (const [h, lbl] of xTicks) {
      const x = toX(h);
      chartCtx.strokeStyle = '#eef3f8';
      chartCtx.lineWidth = 1;
      chartCtx.beginPath();
      chartCtx.moveTo(x, pad.t);
      chartCtx.lineTo(x, pad.t + ph);
      chartCtx.stroke();
      chartCtx.fillStyle = '#52677d';
      chartCtx.fillText(lbl, x, pad.t + ph + 7);
    }

    // 外框
    chartCtx.strokeStyle = '#cbd8e3';
    chartCtx.lineWidth = 1;
    chartCtx.strokeRect(pad.l, pad.t, pw, ph);

    const hist = state.history;
    if (!hist.length) return;

    // 1. 所在環境溫度（虛線）
    chartCtx.save();
    chartCtx.strokeStyle = '#64748b';
    chartCtx.lineWidth = 1.8;
    chartCtx.setLineDash([5, 4]);
    drawSmoothPath(chartCtx, hist.map(p => ({ x: toX(p.h), y: toY(p.envT) })));
    chartCtx.stroke();
    chartCtx.restore();

    // 2. 沙鼠對照曲線（選配點線）
    if (state.showGerbil) {
      chartCtx.save();
      chartCtx.strokeStyle = '#036ca6';
      chartCtx.lineWidth = 2.2;
      chartCtx.setLineDash([2, 4]);
      drawSmoothPath(chartCtx, hist.map(p => ({ x: toX(p.h), y: toY(p.gerbilT) })));
      chartCtx.stroke();
      chartCtx.restore();
    }

    // 3. 蜥蜴體溫（主實線）
    chartCtx.save();
    chartCtx.strokeStyle = '#057568';
    chartCtx.lineWidth = 2.8;
    drawSmoothPath(chartCtx, hist.map(p => ({ x: toX(p.h), y: toY(p.lizardT) })));
    chartCtx.stroke();

    // 最新端點圓點
    const last = hist[hist.length - 1];
    chartCtx.fillStyle = last.lizardT > HOT_LIMIT ? '#dc2626' : '#057568';
    chartCtx.strokeStyle = '#ffffff';
    chartCtx.lineWidth = 2;
    chartCtx.beginPath();
    chartCtx.arc(toX(last.h), toY(last.lizardT), 4.5, 0, Math.PI * 2);
    chartCtx.fill();
    chartCtx.stroke();
    chartCtx.restore();
  }

  // ===== 思考問題回饋（分層提示） =====
  const INQUIRY_FEEDBACK = {
    1: {
      a: {
        ok: false,
        msg: '再檢查一下折線圖：蜥蜴中午能超過 37°C，是因為停在 49°C 的向陽岩石上吸收外界熱量；一旦移到洞穴或深夜，體溫就會跟著下降。想想看，區分內溫與外溫動物的標準是什麼？'
      },
      b: {
        ok: true,
        msg: '判斷正確！中午在陽光直射的岩石上，外溫動物的體溫完全可能高於內溫動物。區分內溫動物與外溫動物的關鍵，在於「維持體溫的主要熱量來源」是體內產生，還是來自外界環境。'
      },
      c: {
        ok: false,
        msg: '動物並不會隨早晚切換成不同類別。不論白天或夜晚，蜥蜴體溫變化主要都受到外界環境溫度影響，再試著選一次！'
      }
    },
    2: {
      a: {
        ok: false,
        msg: '回想看看「體溫的恆定」第 4 區：外溫動物本身產生的熱量很少。比較深夜時「開闊沙地」和「岩石洞穴」各自的環境溫度，你發現了什麼差別？'
      },
      b: {
        ok: true,
        msg: '推論非常準確！深夜開闊沙地會降到約 15°C，而地底岩石洞穴因溫度較穩定、仍維持在 23°C 左右。躲進洞穴能減少蜥蜴向外散失熱量，使體溫維持在較溫暖的洞穴溫度附近。'
      },
      c: {
        ok: false,
        msg: '觀察折線圖中蜥蜴進入洞穴後的曲線：蜥蜴的體溫並不會停在 39°C，而是會逐漸下降並接近洞穴本身的溫度（約 23～26°C）。'
      }
    }
  };

  function resetInquiryUI() {
    document.querySelectorAll('.inq-choices button').forEach(btn => btn.setAttribute('aria-pressed', 'false'));
    for (const q of [1, 2]) {
      const fb = $('inqFb' + q);
      fb.hidden = true;
      fb.textContent = '';
    }
  }

  document.querySelectorAll('.inq-choices button').forEach(btn => {
    btn.addEventListener('click', () => {
      const q = btn.dataset.q;
      const choice = btn.dataset.choice;
      document.querySelectorAll(`.inq-choices button[data-q="${q}"]`).forEach(b => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      const info = INQUIRY_FEEDBACK[q][choice];
      const fb = $('inqFb' + q);
      fb.hidden = false;
      fb.className = `inq-feedback ${info.ok ? 'is-good' : 'is-hint'}`;
      fb.textContent = info.msg;
    });
  });

  // ===== 互動事件綁定 =====
  function canvasPointFromEvent(e) {
    const rect = desertCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  desertCanvas.addEventListener('pointerdown', e => {
    if (!state.started) startSimulation();
    state.pointerDown = true;
    state.target = canvasPointFromEvent(e);
    try { desertCanvas.setPointerCapture(e.pointerId); } catch {}
  });
  desertCanvas.addEventListener('pointermove', e => {
    if (!state.pointerDown) return;
    state.target = canvasPointFromEvent(e);
  });
  desertCanvas.addEventListener('pointerup', () => { state.pointerDown = false; });
  desertCanvas.addEventListener('pointercancel', () => { state.pointerDown = false; });

  window.addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
      if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
      if (!state.started) startSimulation();
      state.keys.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
    }
  });
  window.addEventListener('keyup', e => {
    state.keys.delete(e.code);
  });

  document.querySelectorAll('.hab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!state.started) startSimulation();
      const h = HABITATS[btn.dataset.hab];
      if (!h) return;
      state.target = { x: h.cx, y: h.cy };
    });
  });

  $('overlayStartBtn').addEventListener('click', startSimulation);
  $('playPauseBtn').addEventListener('click', togglePlayPause);
  $('resetBtn').addEventListener('click', resetSimulation);
  $('replayBtn').addEventListener('click', () => {
    resetSimulation();
    startSimulation();
    $('canvasStage').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('finishBtn').addEventListener('click', finishSimulation);

  document.querySelectorAll('.speed-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.speed = Number(btn.dataset.speed) || 1;
      document.querySelectorAll('.speed-btn').forEach(b => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
    });
  });

  $('showGerbilToggle').addEventListener('change', e => {
    state.showGerbil = e.target.checked;
    $('gerbilLegendItem').hidden = !state.showGerbil;
    $('energyCard').hidden = !state.showGerbil;
    updateHUD();
    drawChart();
  });

  window.addEventListener('resize', () => {
    drawDesert();
    drawChart();
  });

  // 主動畫迴圈
  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    step(dt);
    drawDesert();
    drawChart();
    requestAnimationFrame(loop);
  }

  resetSimulation();
  requestAnimationFrame(loop);
})();
