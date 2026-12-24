// 人體 3D 相對構造系統資料定義（對應 anatomy/models/anatomy-male.glb 內 140 個真實解剖構造）
// 未來新增體溫調節、水分恆定、呼吸、消化等系統時，只需在此擴充 ORGANS 與 SYSTEMS 的 meshes 清單即可，無須重新抽檔。

export const ORGANS = {
  brain: {
    id: 'brain',
    name: '腦部',
    tag: '神經中樞',
    color: '#e08fa2',
    meshes: ['brain', 'cerebellum', 'brainstem'],
    labelOffset: [0.16, 0.04, 0.04],
    camera: { azim: 0.35, polar: 1.42, dist: 0.58 },
    position: '位於頭骨內，人體最上方，向下連接腦幹與脊髓。',
    shape: '由左、右兩個表面有皺褶的大腦半球組成，後下方還有小腦與腦幹。',
    functionText: '腦部在察覺緊張、恐懼或劇烈運動等緊急狀況時，會透過神經迅速傳遞訊號給腎上腺，促使腎上腺分泌腎上腺素，讓肝臟快速增加血糖供給。',
    tip: '日常血糖微調主要由胰臟（胰島）直接偵測血糖濃度；遇到突發危險時，才由腦部經神經啟動腎上腺素的快速調節。'
  },
  liver: {
    id: 'liver',
    name: '肝臟',
    tag: '儲存與釋出器官',
    color: '#8f3a2e',
    meshes: ['liver'],
    labelOffset: [-0.14, 0.05, 0.08],
    camera: { azim: -0.45, polar: 1.48, dist: 0.68 },
    position: '位於腹腔右上方（面對人體時的左側），緊貼橫膈膜下方，位置比腎臟與胰臟更靠前方。',
    shape: '體積較大的紅褐色楔形（近似三角形）器官，右側較厚圓、向左側漸細。',
    functionText: '血糖偏高時，肝臟在胰島素作用下將血液中的葡萄糖轉變成肝醣儲存；血糖偏低或遇到緊急狀況時，肝臟在升糖素或腎上腺素作用下將肝醣分解，釋出葡萄糖進入血液。',
    tip: '肝臟儲存的肝醣可以分解成葡萄糖再釋回血液中，是沒有進食時維持血糖的重要來源。'
  },
  pancreas: {
    id: 'pancreas',
    name: '胰臟（含胰島）',
    tag: '日常血糖偵測與分泌',
    color: '#e0a944',
    meshes: ['pancreas'],
    labelOffset: [0.16, -0.02, 0.08],
    camera: { azim: 0.32, polar: 1.50, dist: 0.62 },
    position: '位於上腹部中央偏左、躲在肝臟下緣與胃的後方，比肝臟更靠近身體內部深處。',
    shape: '橫向延伸的長條狀（近似葉片或蝌蚪形）淡黃色腺體，內部散布許多負責分泌激素的「胰島」。',
    functionText: '胰臟中的胰島直接偵測血液中的葡萄糖濃度：血糖偏高時，胰島分泌胰島素使血糖下降；血糖偏低時，胰島分泌升糖素促使肝臟釋出葡萄糖使血糖回升。',
    tip: '切換到「側面」視角觀察，可以看到胰臟藏在腹腔較深處，而不是緊貼肚皮表面。'
  },
  adrenal: {
    id: 'adrenal',
    name: '腎上腺',
    tag: '緊急調節腺體',
    color: '#f59e0b',
    meshes: ['adrenal_l', 'adrenal_r'],
    labelOffset: [0.17, 0.06, -0.04],
    camera: { azim: 2.95, polar: 1.48, dist: 0.60 },
    position: '左右各一個，緊貼在左、右兩個腎臟的最上方，位於腹腔偏背部（靠脊椎兩側）。',
    shape: '體積很小、像兩頂金黃色小三角帽蓋在腎臟頂端。',
    functionText: '當腦部察覺緊急狀況並透過神經傳來訊號時，腎上腺會迅速分泌腎上腺素進入血液，促使肝臟將儲存的肝醣快速轉變成葡萄糖，供應肌肉急需的能量。',
    tip: '切換到「背面」視角最清楚！腎上腺和腎臟是兩個不同的器官：腎上腺是位在腎臟上方的內分泌腺。'
  },
  kidney: {
    id: 'kidney',
    name: '腎臟',
    tag: '位置參照／排泄器官',
    color: '#8a343b',
    meshes: ['kidney_l', 'kidney_r'],
    labelOffset: [-0.22, -0.04, -0.04],
    camera: { azim: 3.10, polar: 1.54, dist: 0.68 },
    position: '左右各一個，位於腰部兩側、貼近背部（腹腔後方）；右側腎臟上方有較大的肝臟，因此右腎位置略低於左腎。',
    shape: '暗紅褐色的蠶豆形（豆形）器官，凹陷處朝向中央主要血管。',
    functionText: '腎臟主要負責過濾血液中的廢物、形成尿液並協助維持體內水分恆定。在血糖單元中，認識腎臟的位置能幫助你準確找到緊貼在它上方的腎上腺。',
    tip: '不要把「腎臟」和「腎上腺」混淆：分泌腎上腺素的是腎臟上方的「腎上腺」，不是腎臟本身。'
  },
  vessels: {
    id: 'vessels',
    name: '部分主要血管',
    tag: '物質與激素運輸通道',
    color: '#dc2626',
    meshes: [
      'aorta',
      'vena_cava_inferior',
      'vena_cava_superior',
      'arteries_thorax',
      'veins_thorax',
      'arteries_abdomen',
      'veins_abdomen',
      'arteries_pelvis',
      'veins_pelvis',
      'arteries_leg_l',
      'veins_leg_l',
      'carotid_l',
      'carotid_r'
    ],
    meshColors: {
      aorta: '#d63333',
      arteries_thorax: '#d63333',
      arteries_abdomen: '#d63333',
      arteries_pelvis: '#d63333',
      arteries_leg_l: '#d63333',
      carotid_l: '#d63333',
      carotid_r: '#d63333',
      vena_cava_inferior: '#2563eb',
      vena_cava_superior: '#2563eb',
      veins_thorax: '#2563eb',
      veins_abdomen: '#2563eb',
      veins_pelvis: '#2563eb',
      veins_leg_l: '#2563eb'
    },
    labelTargetMesh: 'aorta',
    labelOffset: [0.18, 0.14, 0.08],
    defaultOpacity: 0.5,
    camera: { azim: 0.18, polar: 1.50, dist: 1.35 },
    position: '貫穿身體中央（脊椎前方），向上延伸至腦部、分枝進入肝臟、胰臟與腎臟，並向下通往腿部肌肉。',
    shape: '成對並行的管狀網絡（紅色示意動脈、藍色示意靜脈），連結全身各器官。',
    functionText: '血管中的血液負責運送葡萄糖到全身細胞，也負責將胰島素、升糖素與腎上腺素等激素由分泌腺體運送到肝臟與肌肉等目標器官。',
    tip: '激素沒有專屬的單獨管線，而是直接進入血液，隨循環系統運送到全身，只對具有對應反應能力的目標器官發揮作用。'
  },
  nerves: {
    id: 'nerves',
    name: '相關神經',
    tag: '緊急訊息傳導通道',
    color: '#eab308',
    meshes: ['spinal_cord'],
    connectAdrenalBranches: true,
    defaultOpacity: 0.5,
    labelOffset: [-0.20, 0.18, -0.06],
    camera: { azim: 2.85, polar: 1.46, dist: 1.15 },
    position: '由腦部向下沿背部中央脊椎內延伸（脊髓），再分出神經連向位於背部兩側的腎上腺。',
    shape: '淡黃色長條索狀與細分支結構，沿背部中線向下延伸並分枝連接腎上腺。',
    functionText: '當腦部察覺危險或緊張等緊急狀況時，腦部會透過相關神經快速將訊號傳遞至腎上腺，促使腎上腺立即分泌腎上腺素。',
    tip: '切換到「背面」視角能清楚看到腦部沿背部神經連向腎上腺的傳導路徑；神經與血管在畫面中皆以半透明淡化，方便觀察內臟構造。'
  },
  muscle: {
    id: 'muscle',
    name: '腿部肌肉',
    tag: '消耗與自用儲存構造',
    color: '#b8423b',
    meshes: ['quadriceps_l'],
    labelOffset: [0.16, 0.0, 0.08],
    camera: { azim: 0.36, polar: 1.54, dist: 0.92 },
    position: '分布於全身四肢與軀幹；模型中以「大腿肌肉」作為代表。',
    shape: '粗壯且富彈性的紅褐色肌束，位於大腿前方，負責伸直膝蓋與奔跑發力。',
    functionText: '肌肉細胞會持續消耗血液中的葡萄糖產生能量供運動使用；血糖偏高時，肌肉也在胰島素作用下將部分葡萄糖轉變成肝醣儲存。',
    tip: '肌肉儲存的肝醣主要供肌肉自己收縮使用，不會直接釋出葡萄糖來補充血液中的血糖（補充血糖靠的是肝臟肝醣）。'
  }
};

export const SYSTEMS = {
  glucose: {
    id: 'glucose',
    name: '血糖的恆定調節',
    unitTitle: '單元 01：血糖的恆定',
    backUrl: '../glucose/',
    description: '透過真實人體 3D 解剖模型對照日常調節（胰臟、肝臟、腿部肌肉、血管）與緊急調節（腦部、相關神經、腎上腺、肝臟、腿部肌肉），並區分腎臟與腎上腺的相對位置。',
    organIds: ['brain', 'liver', 'pancreas', 'adrenal', 'kidney', 'vessels', 'nerves', 'muscle'],
    states: [
      {
        id: 'idle',
        label: '基本構造',
        active: ['brain', 'liver', 'pancreas', 'adrenal', 'kidney', 'vessels', 'nerves', 'muscle'],
        summary: '點選左側 3D 器官或下方清單，可聚焦檢視各構造在人體的真實相對位置、形狀與功能；血管與神經已淡化 50% 以減少遮擋內臟。'
      },
      {
        id: 'high',
        label: '血糖偏高（胰島素）',
        active: ['pancreas', 'vessels', 'liver', 'muscle'],
        summary: '血糖偏高時：胰臟（胰島）分泌胰島素經由血管運送，促使肝臟與腿部肌肉將血液中的葡萄糖轉變成肝醣，並加速細胞消耗利用，使血糖回降。'
      },
      {
        id: 'low',
        label: '血糖偏低（升糖素）',
        active: ['pancreas', 'vessels', 'liver'],
        summary: '血糖偏低時：胰臟（胰島）分泌升糖素經由血管運送，促使肝臟將儲存的肝醣分解，釋出葡萄糖進入血液，使血糖回升。'
      },
      {
        id: 'emergency',
        label: '緊急狀況（腎上腺素）',
        active: ['brain', 'nerves', 'adrenal', 'vessels', 'liver', 'muscle'],
        summary: '突發緊急狀況時：腦部透過背側相關神經快速傳遞訊號給腎上腺，促使腎上腺分泌腎上腺素並經由血管運至肝臟，使肝臟快速分解肝醣釋出大量葡萄糖，供應腿部肌肉奔跑所需能量。'
      }
    ]
  }
};
