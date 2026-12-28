// 國中生物人體 3D 相對構造系統資料定義
// 對應 anatomy/models/anatomy-bio7.glb（最簡必要器官、100% 原始未平滑真實解剖構造），並搭配 viewer.js 依真實座標建構的教學輔助 3D 構造。
// 遵循專案規範：科學名詞最小化原則、主語不省略原則、純器官原始色彩。

export const ORGANS = {
  // === 神經與感覺／動器相關 ===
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
    functionText: '腦部負責接收感覺訊息、整合判斷並發出命令，是人體重要的神經調節中樞。',
    tip: '腦部包含大腦、小腦與腦幹三個主要部分，各自負責不同的調節任務。'
  },
  cerebrum: {
    id: 'cerebrum',
    name: '大腦',
    tag: '意識與感覺中樞',
    color: '#e08fa2',
    meshes: ['brain'],
    labelOffset: [0.15, 0.05, 0.04],
    camera: { azim: 0.45, polar: 1.38, dist: 0.50 },
    position: '位於頭骨內最上方，佔據腦部最大體積，下方為腦幹與小腦。',
    shape: '分為左、右兩個半球，表面有許多皺褶以增加面積。',
    functionText: '大腦是視覺、聽覺等感覺與意識思考、記憶的中樞，也能主動下達命令控制舌頭說話與四肢肌肉的意識動作。',
    tip: '凡是「看到東西後決定踢球」或「感覺到味道」等意識活動，訊息都必須傳到大腦處理。'
  },
  cerebellum: {
    id: 'cerebellum',
    name: '小腦',
    tag: '平衡與協調中樞',
    color: '#d4748a',
    meshes: ['cerebellum'],
    labelOffset: [0.14, -0.02, -0.05],
    camera: { azim: 2.65, polar: 1.46, dist: 0.44 },
    position: '位於大腦後下方、腦幹後方，靠近後腦杓內側。',
    shape: '體積比大腦小，表面有許多細密橫紋的橢圓團塊。',
    functionText: '小腦負責協調全身肌肉的活動並維持身體平衡，使走路、奔跑與精細動作更平穩。',
    tip: '轉到「背面」或「側面」視角，能清楚看見小腦位在大腦後下方。'
  },
  brainstem: {
    id: 'brainstem',
    name: '腦幹',
    tag: '生命與頭部反射中樞',
    color: '#c97b63',
    meshes: ['brainstem'],
    labelOffset: [-0.15, -0.02, -0.02],
    camera: { azim: -1.15, polar: 1.48, dist: 0.44 },
    position: '位於大腦下方、小腦前方，向下直接連接脊髓。',
    shape: '呈短柱狀，是腦部連結脊髓的重要橋樑。',
    functionText: '腦幹控制呼吸、心跳等基本生命現象，也負責眨眼、咳嗽、打噴嚏、吞嚥與唾液分泌等頭部反射動作。',
    tip: '腦幹關係到呼吸與心跳，受傷容易危及生命，因此被稱為「生命中樞」。'
  },
  spinal_cord: {
    id: 'spinal_cord',
    name: '脊髓',
    tag: '軀幹四肢反射與傳導中樞',
    color: '#d97706',
    meshes: ['hra_spinal_cord'],
    labelOffset: [-0.16, 0.04, -0.05],
    camera: { azim: 2.85, polar: 1.48, dist: 1.15 },
    position: '由腦幹向下延伸，位於背部中央的脊椎管內，從頸部一路向下延伸至腰部。',
    shape: '細長圓柱狀的索狀構造。',
    functionText: '脊髓負責在腦部與軀幹、四肢之間傳遞神經訊息，同時也是膝跳反射等四肢反射動作的中樞。',
    tip: '轉到「背面」觀察脊髓在背部中央的延伸範圍；膝跳反射不需要等待大腦下達命令。'
  },
  cranial_nerves: {
    id: 'cranial_nerves',
    name: '腦神經',
    tag: '頭部周圍神經',
    color: '#eab308',
    meshes: ['cranial_nerves'],
    procedural: 'cranialNervePaths',
    defaultOpacity: 1,
    labelOffset: [-0.16, 0.04, 0.04],
    camera: { azim: -0.55, polar: 1.46, dist: 0.46 },
    position: '由腦部發出，分布於頭部，連結眼睛（視神經）、舌頭與唾腺等器官。',
    shape: '由腦部向外延伸的黃色神經束與分支。',
    functionText: '腦神經負責將眼睛接收到的視覺訊息傳回大腦，也將腦部發出的命令傳送到舌頭肌肉與唾腺等頭部動器。',
    tip: '「看到酸梅流口水」時，視覺訊息經由腦神經傳入腦部，再由腦神經把命令傳給唾腺分泌唾液。'
  },
  spinal_nerves: {
    id: 'spinal_nerves',
    name: '脊神經',
    tag: '四肢周圍神經（含膝跳路徑）',
    color: '#f59e0b',
    meshes: [],
    procedural: 'kneeReflexNerves',
    defaultOpacity: 1,
    labelTargetMesh: 'knee_sensory_nerve',
    labelOffset: [0.16, -0.02, 0.05],
    camera: { azim: 0.65, polar: 1.52, dist: 1.18 },
    position: '由背部腰段脊髓發出，連結大腿前側肌肉內的受器與肌肉本身；膝蓋下方的橘色圓點標示敲擊處。',
    shape: '連結脊髓與大腿前側肌肉的成對神經路徑（感覺神經由受器連向脊髓，運動神經由脊髓連向大腿前側肌肉）。',
    functionText: '敲擊膝蓋下方後，大腿前側肌肉內的受器接收到刺激，訊息經感覺神經傳到脊髓，脊髓再經運動神經使大腿前側的肌肉收縮，小腿因此向前抬起；進行意識動作時，大腦命令也會經脊髓與脊神經傳到腿部肌肉。',
    tip: '區分膝蓋下方的「敲擊處」與大腿前側肌肉內的「受器」，再沿神經追蹤「受器 → 感覺神經 → 脊髓 → 運動神經 → 肌肉」路徑。'
  },
  eyes: {
    id: 'eyes',
    name: '眼（受器）',
    tag: '視覺受器',
    color: '#38bdf8',
    meshes: ['hra_eye_l', 'hra_eye_r'],
    labelTargetMesh: 'hra_eye_l',
    labelOffset: [0.14, 0.03, 0.06],
    camera: { azim: 0.28, polar: 1.44, dist: 0.44 },
    position: '位於臉部上方左、右眼窩內，後方直接連結視神經通往大腦。',
    shape: '左右各一顆近似球形的構造。',
    functionText: '眼是接收光線刺激的視覺受器，能將外界影像轉換成神經訊息，經由腦神經（視神經）傳送至大腦產生視覺。',
    tip: '眼睛負責「接收刺激（受器）」，但真正「看懂影像並做決定」的是大腦。'
  },
  tongue: {
    id: 'tongue',
    name: '舌頭',
    tag: '頭部肌肉動器',
    color: '#ec6b7e',
    meshes: ['tongue'],
    labelOffset: [0.14, -0.03, 0.06],
    camera: { azim: 0.45, polar: 1.50, dist: 0.42 },
    position: '位於口腔底部，前方為牙齒，後方銜接咽。',
    shape: '富有彈性與活動力的粉紅色肌肉器官。',
    functionText: '在神經系統中，舌頭可作為頭部肌肉動器的代表，接受腦部經腦神經傳來的命令，完成說話、攪拌食物與吞嚥等動作。',
    tip: '動器不只有四肢的肌肉，頭部的肌肉（如舌頭）與腺體（如唾腺）也都是動器。'
  },
  salivary_glands: {
    id: 'salivary_glands',
    name: '唾腺',
    tag: '消化腺／腺體動器',
    color: '#c084fc',
    meshes: ['hra_salivary'],
    labelAnchorHint: [-0.052, 1.540, 0.008],
    labelOffset: [-0.14, -0.02, 0.04],
    camera: { azim: -0.45, polar: 1.48, dist: 0.44 },
    position: '共三對，分布於耳朵前下方臉頰後側、下頷骨下方與舌頭下方周圍，皆有導管通往口腔。',
    shape: '成對分布於兩頰後側與下頷周圍的腺體。',
    functionText: '唾腺分泌唾液進入口腔，唾液中含有酵素，能初步分解食物中的澱粉。',
    tip: '從「正面」與「右側」觀察，三對唾腺分別位在口腔的哪些方向？'
  },

  // === 消化系統相關 ===
  mouth: {
    id: 'mouth',
    name: '口腔（舌與牙齒）',
    tag: '消化道起點',
    color: '#f472b6',
    meshes: ['tongue', 'teeth'],
    labelOffset: [0.15, 0.02, 0.06],
    camera: { azim: 0.40, polar: 1.48, dist: 0.48 },
    position: '位於臉部下方，是食物進入消化道的第一站，後方連接咽。',
    shape: '由上下排列的牙齒與富有肌肉的舌頭共同構成口腔內部構造。',
    functionText: '牙齒負責咀嚼磨碎食物以增加接觸面積，舌頭負責攪拌食物使其與唾液混合，並將食物推向咽部吞嚥。',
    tip: '口腔內同時進行「牙齒磨碎（物理作用）」與「唾液分解澱粉（化學作用）」。'
  },
  pharynx: {
    id: 'pharynx',
    name: '咽',
    tag: '食物與空氣共同通道',
    color: '#f59e8b',
    meshes: ['pharynx'],
    labelOffset: [-0.15, 0.06, 0.04],
    camera: { azim: -0.55, polar: 1.48, dist: 0.50 },
    position: '位於口腔後方與頸部上方，向下分別經喉通往氣管，以及向後通往食道。',
    shape: '漏斗狀的肌性短管。',
    functionText: '咽是空氣與食物共同經過的通道：空氣由咽經喉進入氣管，食物由咽進入食道。',
    tip: '從側面觀察，氣管和食道哪一條比較靠近背部？'
  },
  esophagus: {
    id: 'esophagus',
    name: '食道',
    tag: '食物輸送通道',
    color: '#e07a5f',
    meshes: ['esophagus'],
    occluders: ['liver'],
    labelOffset: [0.15, 0.04, 0.04],
    camera: { azim: 0.45, polar: 1.48, dist: 0.72 },
    position: '位於胸腔中央偏後方，上接咽、下穿過橫膈連接胃。',
    shape: '細長且具肌肉彈性的管狀構造。',
    functionText: '食道透過管壁肌肉蠕動將食物由咽推送至胃中；食道本身不分泌消化液。',
    tip: '從側面觀察，氣管和食道哪一條比較靠近背部？'
  },
  stomach: {
    id: 'stomach',
    name: '胃',
    tag: '暫存與初步分解蛋白質',
    color: '#e88d72',
    meshes: ['stomach'],
    occluders: ['liver'],
    labelOffset: [0.16, 0.03, 0.06],
    camera: { azim: 0.42, polar: 1.48, dist: 0.64 },
    position: '位於人體腹腔左上方（正面觀察時位在畫面右方），在肝臟左下方、胰臟的前上方。',
    shape: '寬大的囊袋狀肌肉器官，上端接食道、下端接小腸。',
    functionText: '胃壁肌肉收縮能攪拌磨碎食物；胃腺分泌的胃液含有胃酸與酵素，胃酸提供酸性環境並殺菌，酵素能初步分解蛋白質。',
    tip: '保持目前的放大倍率再點「背面」，觀察哪一個腺體位在胃的後方？'
  },
  small_intestine: {
    id: 'small_intestine',
    name: '小腸',
    tag: '主要消化與吸收場所',
    color: '#e6a57e',
    meshes: ['hra_small_intestine'],
    occluders: ['liver', 'stomach'],
    labelOffset: [0.18, -0.04, 0.08],
    camera: { azim: 0.25, polar: 1.50, dist: 0.78 },
    position: '盤曲在腹腔中下方中央區域，被大腸圍繞在四周，上端接胃、下端接大腸。',
    shape: '細長且反覆彎曲摺疊的管狀構造。',
    functionText: '消化：小腸接收肝臟製造的膽汁、胰臟分泌的胰液與自身腸腺分泌的腸液，完成醣類、蛋白質與脂質的分解。吸收：小腸是吸收大部分養分（如葡萄糖）與水分的主要器官。',
    tip: '從正面比較小腸與大腸，哪一段消化道的長度明顯更長？'
  },
  colon: {
    id: 'colon',
    name: '大腸',
    tag: '吸收剩餘水分與形成糞便',
    color: '#b57b65',
    meshes: ['hra_colon'],
    labelAnchorHint: [-0.080, 0.980, 0.025],
    labelOffset: [-0.18, -0.02, 0.06],
    camera: { azim: -0.25, polar: 1.50, dist: 0.85 },
    position: '大腸大部分位於小腸外圍（腹腔右、上、左側），末端通往肛門。',
    shape: '管徑比小腸粗、長度較短，外緣呈現分節皺囊狀。',
    functionText: '大腸吸收食物殘渣中剩餘的水分，使未消化的殘渣逐漸成形為糞便並經由肛門排出；大腸不分泌消化液。',
    tip: '從正面觀察，大腸如何圍繞在小腸的右、上、左三側？'
  },
  liver: {
    id: 'liver',
    name: '肝臟',
    tag: '儲存與釋出器官',
    color: '#8f3a2e',
    meshes: ['liver'],
    labelOffset: [-0.15, 0.05, 0.08],
    camera: { azim: -0.45, polar: 1.48, dist: 0.68 },
    position: '位於人體腹腔右上方（正面觀察時位在畫面左方），緊貼橫膈下方，位置比腎臟與胰臟更靠前方。',
    shape: '體積較大的紅褐色楔形器官，右側較厚圓、向左側漸細。',
    functionText: '肝臟是人體最大的腺體，同時參與消化（製造膽汁）、血糖恆定（儲存與分解肝醣）以及解毒（將有毒的氨轉變成尿素）等重要功能。',
    tip: '轉到「右側」觀察，肝臟緊貼在腹腔的哪一側上方？'
  },
  gallbladder: {
    id: 'gallbladder',
    name: '膽囊',
    tag: '儲存與濃縮膽汁（非消化腺）',
    color: '#2e8b57',
    meshes: ['gallbladder'],
    occluders: ['liver'],
    labelOffset: [-0.16, -0.03, 0.06],
    camera: { azim: -0.58, polar: 1.54, dist: 0.56 },
    position: '緊貼在肝臟下緣內側（腹腔右上方），從正面容易被肝臟部分遮住。',
    shape: '梨形的小型暗綠色囊袋。',
    functionText: '膽汁由肝臟製造，膽囊負責儲存與濃縮膽汁；進食含油脂食物時，膽囊收縮將膽汁排入小腸。膽囊本身不製造消化液，不屬於消化腺。',
    tip: '切換上方「消化腺」模式，比較肝臟與膽囊的亮暗差異：製造膽汁的是哪一個器官？'
  },
  pancreas: {
    id: 'pancreas',
    name: '胰臟（含胰島）',
    tag: '日常血糖偵測與分泌',
    color: '#e0a944',
    meshes: ['hra_pancreas'],
    occluders: ['liver', 'stomach'],
    labelOffset: [0.16, -0.02, 0.08],
    camera: { azim: 0.32, polar: 1.50, dist: 0.62 },
    position: '位於上腹部中央偏左，在胃的後方、肝臟下緣深處，右端靠近小腸起始處。',
    shape: '橫向延伸的長條狀淡黃色腺體，內部散布負責分泌激素的胰島。',
    functionText: '胰臟中的胰島直接偵測血液中的葡萄糖濃度：血糖偏高時，胰島分泌胰島素使血糖下降；血糖偏低時，胰島分泌升糖素促使肝臟釋出葡萄糖使血糖回升。',
    tip: '從「右側」或「背面」觀察，胃與胰臟哪一個比較靠近背部？'
  },

  // === 循環與心臟相關 ===
  heart: {
    id: 'heart',
    name: '心臟',
    tag: '推動血液循環的幫浦',
    color: '#c8323c',
    meshes: ['heart'],
    labelOffset: [0.09, -0.02, 0.05],
    camera: { azim: 0.25, polar: 1.48, dist: 0.54 },
    position: '位於胸腔中央偏左、兩側肺臟之間，底部略朝向左下方傾斜。',
    shape: '大小約如本人握緊的拳頭，呈倒圓錐形的厚壁肌肉器官，內部分為左、右心房與左、右心室四個腔室。',
    functionText: '心臟有節律地收縮與舒張，將血液壓入動脈送往肺部與全身，並接收靜脈流回的血液，是血液循環的動力來源。',
    tip: '正面觀察時，人體的右側位在畫面左方，人體的左側位在畫面右方。轉到背面後，兩者的位置會交換。'
  },
  heart_ra: {
    id: 'heart_ra',
    name: '右心房',
    tag: '接收全身靜脈血',
    color: '#2563eb',
    meshes: ['hra_heart_ra'],
    labelOffset: [-0.12, 0.04, 0.04],
    camera: { azim: -0.35, polar: 1.44, dist: 0.44 },
    position: '位於心臟右上方（正面觀察時位在畫面左上方），直接連接上腔靜脈與下腔靜脈。',
    shape: '心臟右上腔室，內為缺氧血。',
    functionText: '右心房負責接收由上腔靜脈與下腔靜脈送回的全身缺氧血，再將血液往下送到右心室。',
    tip: '從正面與背面觀察上腔靜脈與下腔靜脈如何從上下兩側匯入右心房。'
  },
  heart_rv: {
    id: 'heart_rv',
    name: '右心室',
    tag: '將缺氧血壓往肺部',
    color: '#1d4ed8',
    meshes: ['hra_heart_rv'],
    labelOffset: [-0.12, -0.05, 0.06],
    camera: { azim: -0.15, polar: 1.52, dist: 0.44 },
    position: '位於心臟右下方偏前側，在右心房下方，向上連接肺動脈。',
    shape: '心臟右下腔室，內為缺氧血。',
    functionText: '右心室收縮時將缺氧血壓入肺動脈，送往左、右肺進行氣體交換，是「肺循環」的起點。',
    tip: '右心室將血液送往肺部，所需產生的壓力比左心室小，因此肌肉壁較薄。'
  },
  heart_la: {
    id: 'heart_la',
    name: '左心房',
    tag: '接收肺部充氧血',
    color: '#ef4444',
    meshes: ['hra_heart_la'],
    occluders: ['heart', 'heart_ra', 'heart_rv'],
    labelOffset: [0.12, 0.04, 0.02],
    camera: { azim: 2.35, polar: 1.44, dist: 0.44 },
    position: '位於心臟左上方偏背側，直接連接來自左、右肺的四條肺靜脈。',
    shape: '位於心臟左上後側的腔室，內為充氧血。',
    functionText: '左心房接收由肺靜脈送回的充氧血，再將血液往下送到左心室。',
    tip: '轉到「背面」或「左側」，觀察肺靜脈如何從背後匯入左心房。'
  },
  heart_lv: {
    id: 'heart_lv',
    name: '左心室',
    tag: '將充氧血壓往全身',
    color: '#dc2626',
    meshes: ['hra_heart_lv'],
    labelOffset: [0.12, -0.05, 0.06],
    camera: { azim: 0.48, polar: 1.52, dist: 0.44 },
    position: '位於心臟左下方，在左心房下方，向上連接主動脈。',
    shape: '位於心臟左下側的腔室，心肌壁是四個腔室中最厚的。',
    functionText: '左心室收縮將充氧血壓入主動脈，送往頭頸、軀幹與四肢全身細胞，是「體循環」的起點。',
    tip: '左心室將血液送往全身，所需產生的壓力比右心室大，因此肌肉壁較厚。'
  },
  aorta: {
    id: 'aorta',
    name: '主動脈',
    tag: '體循環主要動脈（充氧血）',
    color: '#dc2626',
    meshes: ['hra_aorta'],
    labelAnchorHint: [0.015, 1.380, -0.010],
    labelOffset: [0.06, 0.10, 0.04],
    camera: { azim: 0.35, polar: 1.42, dist: 0.62 },
    position: '由左心室上方發出，向上形成拱形（主動脈弓）並分出三條通往頭頸與上肢的分支，再向後轉折沿脊椎前方一路向下延伸。',
    shape: '人體管徑最粗、管壁厚而富彈性的鮮紅色動脈主幹。',
    functionText: '主動脈承接左心室壓出的高壓充氧血，再經由各級動脈分枝將氧氣與養分運送到頭頸、軀幹與四肢全身細胞。',
    tip: '主動脈上方弧形分出通往頭頸與上肢的血管，主幹則向後轉折向下供應軀幹與下肢。'
  },
  vena_cava_sup: {
    id: 'vena_cava_sup',
    name: '上腔靜脈',
    tag: '上半身血液回流（缺氧血）',
    color: '#2563eb',
    meshes: ['hra_svc'],
    labelOffset: [-0.15, 0.05, 0.04],
    camera: { azim: -0.40, polar: 1.40, dist: 0.52 },
    position: '位於心臟右上方、主動脈右側，上方匯集左右兩條大靜脈後直接向下匯入右心房。',
    shape: '呈 Y 字形匯聚的粗大藍色靜脈主幹。',
    functionText: '上腔靜脈匯集頭部、頸部、雙臂與上半身的缺氧血，將血液送回心臟的右心房。',
    tip: '觀察心臟右上方：上腔靜脈從上方接進右心房，下腔靜脈則從下方接進右心房。'
  },
  vena_cava_inf: {
    id: 'vena_cava_inf',
    name: '下腔靜脈',
    tag: '下半身血液回流（缺氧血）',
    color: '#1d4ed8',
    meshes: ['hra_ivc'],
    labelOffset: [-0.15, -0.06, 0.04],
    camera: { azim: -0.35, polar: 1.52, dist: 0.64 },
    position: '位於腹腔與胸腔偏右側（與主動脈並行），一路向上匯入右心房底部。',
    shape: '粗大的垂直藍色靜脈主幹，由下半身向上直通心臟。',
    functionText: '下腔靜脈匯集雙腿、腹部與肝臟、腎臟等下半身器官的缺氧血，將血液送回右心房。',
    tip: '下腔靜脈和主動脈在腹腔裡並排而行，但血流方向剛好相反：主動脈向下送出，下腔靜脈向上送回心臟。'
  },
  pulmonary_artery: {
    id: 'pulmonary_artery',
    name: '肺動脈',
    tag: '心臟 → 肺部（缺氧血）',
    color: '#3b82f6',
    meshes: ['hra_pulmonary_artery'],
    labelAnchorHint: [0.014, 1.355, -0.008],
    labelOffset: [0.13, 0.08, 0.06],
    camera: { azim: 0.15, polar: 1.40, dist: 0.56 },
    position: '由右心室前上方發出，向上穿過主動脈下方後分岔為左、右兩支，分別進入左、右肺。',
    shape: '呈 T 字分岔的藍色大血管，內流缺氧血。',
    functionText: '肺動脈將右心室壓出的缺氧血運送到肺部微血管進行氣體交換。',
    tip: '動脈的定義是將血液帶離心臟，肺動脈運送的是缺氧血；觀察肺動脈如何穿過主動脈弓下方並分岔。'
  },
  pulmonary_vein: {
    id: 'pulmonary_vein',
    name: '肺靜脈',
    tag: '肺部 → 心臟（充氧血）',
    color: '#ef4444',
    meshes: ['hra_pulmonary_vein'],
    labelAnchorHint: [0.036, 1.318, -0.018],
    labelOffset: [0.14, -0.02, -0.06],
    camera: { azim: 2.75, polar: 1.48, dist: 0.56 },
    position: '由左、右肺內側各分出兩條，朝中央後方匯入心臟的左心房。',
    shape: '四條由左右兩側匯入心臟背面的紅色血管，內流充氧血。',
    functionText: '肺靜脈將肺部完成氣體交換後的充氧血送回心臟左心房，準備進入體循環供應全身。',
    tip: '轉到「背面」觀察四條紅色肺靜脈如何由左、右肺匯入左心房。'
  },
  systemic_arteries: {
    id: 'systemic_arteries',
    name: '體循環動脈',
    tag: '將充氧血送往全身',
    color: '#dc2626',
    meshes: [
      'aorta', 'carotid_l', 'carotid_r',
      'arteries_thorax', 'arteries_abdomen',
      'arteries_pelvis', 'arteries_arm_l', 'arteries_arm_r',
      'arteries_leg_l', 'arteries_leg_r'
    ],
    labelTargetMesh: 'aorta',
    labelOffset: [0.18, 0.12, 0.08],
    defaultOpacity: 0.90,
    camera: { azim: 0.22, polar: 1.48, dist: 2.55 },
    position: '由心臟左心室出發，經主動脈分枝遍布頭、胸、腹、雙臂與雙腿全身各處。',
    shape: '以紅色呈現、由粗主幹向外越分越細的樹枝狀血管網。',
    functionText: '體循環動脈負責將左心室壓出的充氧血與養分（如葡萄糖）運送到全身各處微血管，供給組織細胞使用。',
    tip: '所有動脈的共通點都是「將血液帶離心臟」。'
  },
  systemic_veins: {
    id: 'systemic_veins',
    name: '體循環靜脈',
    tag: '將缺氧血送回心臟',
    color: '#2563eb',
    meshes: [
      'vena_cava_superior', 'vena_cava_inferior',
      'veins_thorax', 'veins_abdomen', 'veins_pelvis',
      'veins_arm_l', 'veins_arm_r', 'veins_leg_l', 'veins_leg_r'
    ],
    labelTargetMesh: 'vena_cava_inferior',
    labelOffset: [-0.20, 0.04, 0.08],
    defaultOpacity: 0.90,
    camera: { azim: -0.22, polar: 1.48, dist: 2.55 },
    position: '由全身四肢、軀幹與頭部匯聚，最後經上腔靜脈與下腔靜脈回到右心房。',
    shape: '以藍色呈現、與動脈伴行並由細漸粗匯回心臟的血管網。',
    functionText: '體循環靜脈收集全身組織細胞代謝後的缺氧血（含二氧化碳與廢物），透過上、下腔靜脈送回心臟右心房。',
    tip: '所有靜脈的共通點都是「將血液送回心臟」。'
  },

  // === 呼吸系統相關 ===
  larynx: {
    id: 'larynx',
    name: '喉',
    tag: '發聲與呼吸道入口',
    color: '#93c5fd',
    meshes: ['hra_larynx'],
    labelOffset: [0.14, 0.02, 0.05],
    camera: { azim: 0.35, polar: 1.45, dist: 0.48 },
    position: '位於頸部前方、咽的下方、氣管的正上方（喉結位置）。',
    shape: '由軟骨構成的短管狀構造，內部具有聲帶。',
    functionText: '喉連接咽與氣管，讓空氣通過進入氣管；呼氣時氣流震動喉內聲帶可發出聲音，吞嚥時上方構造會蓋住喉口避免食物嗆入。',
    tip: '空氣經過的順序是：鼻腔 → 咽 → 喉 → 氣管 → 支氣管 → 肺。'
  },
  trachea: {
    id: 'trachea',
    name: '氣管',
    tag: '主要空氣通道',
    color: '#60a5fa',
    meshes: ['hra_trachea'],
    labelOffset: [-0.14, 0.03, 0.05],
    camera: { azim: -0.35, polar: 1.45, dist: 0.56 },
    position: '位於頸部前側正中央，上接喉、下端在胸腔分岔成左、右支氣管。',
    shape: '管壁具 C 形軟骨環支撐的圓管，能保持呼吸道暢通不塌陷。',
    functionText: '氣管是空氣進出肺部的必經管道，內壁纖毛與黏液可阻擋並清除吸入的灰塵與異物。',
    tip: '從側面觀察，氣管和食道哪一條比較靠近背部？'
  },
  bronchi: {
    id: 'bronchi',
    name: '支氣管',
    tag: '分支進入左右肺',
    color: '#3b82f6',
    meshes: ['hra_main_bronchus'],
    labelTargetMesh: 'hra_main_bronchus',
    labelAnchorHint: [0.028, 1.337, -0.005],
    labelOffset: [0.15, 0.08, 0.05],
    camera: { azim: 0.25, polar: 1.46, dist: 0.64 },
    position: '位於胸腔上部中央，由氣管下端分岔出左、右兩條主支氣管，分別進入左肺與右肺。',
    shape: '由氣管下端分岔出左、右兩支的管狀構造（本模型僅呈現進入左右肺的主要支氣管分支，不含更細微分支與肺泡）。',
    functionText: '支氣管將氣管送來的空氣導入左、右肺內，同時將肺部排出的二氧化碳導回氣管呼出。',
    tip: '從氣管下端找出分別通往左肺與右肺的兩條支氣管。'
  },
  lungs: {
    id: 'lungs',
    name: '肺',
    tag: '氣體交換的主要器官',
    color: '#f29cb0',
    meshes: ['hra_lung_l', 'hra_lung_r'],
    labelTargetMesh: 'hra_lung_l',
    labelOffset: [0.18, -0.04, 0.06],
    defaultOpacity: 0.55,
    camera: { azim: 0.30, polar: 1.46, dist: 0.88 },
    position: '左右各一個，位於胸腔內、心臟兩側，外圍受肋骨保護，底部緊貼橫膈。',
    shape: '海綿狀、呈圓錐狀的成對大型器官（左肺兩葉、右肺三葉）。',
    functionText: '肺是氣體交換的場所：吸入的氧氣進入微血管中的血液，血液中的二氧化碳則隨呼氣排出。吸氣時，橫膈收縮下降、肋骨上舉，胸腔空間增大，肺隨之擴張。呼氣時，胸腔空間減小，肺隨之縮小。',
    tip: '從側面觀察，橫膈位在肺的哪一側？'
  },
  diaphragm: {
    id: 'diaphragm',
    name: '橫膈',
    tag: '分隔胸腹腔的呼吸肌肉',
    color: '#c25e5e',
    meshes: ['diaphragm'],
    labelAnchorHint: [-0.055, 1.210, 0.020],
    labelOffset: [-0.18, -0.03, 0.06],
    camera: { azim: -0.32, polar: 1.54, dist: 0.86 },
    position: '位於胸腔最底部、肺與心臟正下方、肝臟與胃的正上方，隔開胸腔與腹腔。',
    shape: '向上拱起的圓頂狀肌肉薄膜。',
    functionText: '吸氣時，橫膈收縮下降、肋骨上舉，胸腔空間增大，肺隨之擴張。呼氣時，胸腔空間減小，肺隨之縮小。',
    tip: '從側面觀察，橫膈位在肺的哪一側？'
  },
  ribs: {
    id: 'ribs',
    name: '肋骨',
    tag: '保護胸腔並參與呼吸運動',
    color: '#cbd5e1',
    meshes: ['ribs_l', 'ribs_r'],
    meshColors: {
      ribs_l: '#d8dee9',
      ribs_r: '#d8dee9'
    },
    labelTargetMesh: 'ribs_r',
    labelOffset: [-0.18, 0.06, 0.06],
    defaultOpacity: 0.42,
    camera: { azim: -0.45, polar: 1.46, dist: 1.05 },
    position: '環繞於整個胸腔外圍，保護內部的肺臟與心臟。',
    shape: '左右成對弧形彎曲的骨骼籠架（肋骨）。',
    functionText: '吸氣時，橫膈收縮下降、肋骨上舉，胸腔空間增大，肺隨之擴張。呼氣時，胸腔空間減小，肺隨之縮小。',
    tip: '切換上方「呼吸運動構造」，對照肋骨與橫膈如何包覆胸腔。'
  },

  // === 內分泌系統相關 ===
  pituitary: {
    id: 'pituitary',
    name: '腦垂腺',
    tag: '調節多種內分泌腺',
    color: '#a855f7',
    meshes: ['pituitary'],
    occluders: ['cerebrum'],
    labelOffset: [0.14, 0.03, 0.05],
    camera: { azim: 0.50, polar: 1.45, dist: 0.36 },
    position: '位於大腦正下方深處、兩眼後方中央。',
    shape: '體積很小的卵圓形腺體。',
    functionText: '腦垂腺分泌生長激素調節個體生長發育，並分泌多種激素調節甲狀腺、腎上腺與性腺等其他內分泌腺的活動。',
    tip: '轉到「右側」觀察腦垂腺在頭部深處的位置。'
  },
  thyroid: {
    id: 'thyroid',
    name: '甲狀腺',
    tag: '調節代謝與生長',
    color: '#d96b6b',
    meshes: [],
    procedural: 'thyroid',
    labelOffset: [0.09, 0.02, 0.04],
    camera: { azim: 0.25, polar: 1.46, dist: 0.40 },
    position: '位於頸部前方、喉結下方，左右兩葉包覆在氣管前側與兩旁（教學位置示意）。',
    shape: '左右對稱、中央相連的雙葉狀腺體。',
    functionText: '甲狀腺分泌甲狀腺素，能促進細胞代謝速率，並與生長發育及神經系統發展相關。',
    tip: '放大甲狀腺後再點「背面」，找出嵌在甲狀腺背面的副甲狀腺。'
  },
  parathyroid: {
    id: 'parathyroid',
    name: '副甲狀腺',
    tag: '調節血液中的鈣濃度',
    color: '#eab308',
    meshes: [],
    procedural: 'parathyroid',
    labelTargetMesh: 'parathyroid_2',
    occluders: ['thyroid'],
    labelOffset: [-0.09, -0.02, -0.04],
    camera: { azim: 2.75, polar: 1.46, dist: 0.34 },
    position: '共有四顆，成對嵌在甲狀腺左右兩葉的背面上下方（教學位置示意）。',
    shape: '四顆微小卵圓形腺體。',
    functionText: '副甲狀腺分泌副甲狀腺素，能調節血液中鈣離子的濃度，維持骨骼、肌肉與神經的正常功能。',
    tip: '比較「正面」與「背面」視角，確認四顆副甲狀腺位在甲狀腺的哪一面。'
  },
  adrenal: {
    id: 'adrenal',
    name: '腎上腺',
    tag: '緊急調節腺體',
    color: '#f59e0b',
    meshes: ['adrenal_l', 'adrenal_r'],
    labelTargetMesh: 'adrenal_l',
    occluders: ['liver'],
    labelOffset: [0.17, 0.06, -0.04],
    camera: { azim: 2.95, polar: 1.48, dist: 0.60 },
    position: '左右各一個，緊貼在左、右兩個腎臟的上方，位於腹腔偏背部。',
    shape: '體積很小、覆蓋在腎臟頂端的小型腺體。',
    functionText: '當腦部察覺緊急狀況並透過神經傳來訊號時，腎上腺會迅速分泌腎上腺素進入血液，促使肝臟將儲存的肝醣快速轉變成葡萄糖，供應肌肉急需的能量。',
    tip: '轉到「背面」觀察腎上腺與下方腎臟的相對位置。'
  },
  gonads: {
    id: 'gonads',
    name: '性腺',
    tag: '生殖與第二性徵調節',
    color: '#ec4899',
    meshes: ['reproductive_other'],
    procedural: 'testes',
    meshColors: {
      reproductive_other: '#cbd5e1'
    },
    meshOpacities: {
      reproductive_other: 0.14
    },
    labelTargetMesh: 'testis_l',
    labelOffset: [0.15, -0.02, 0.05],
    camera: { azim: 0.30, polar: 1.52, dist: 0.54 },
    position: '男性的睪丸位於陰囊內，女性的卵巢位於骨盆腔內、子宮兩側。目前模型呈現男性構造。',
    shape: '成對的卵圓形腺體（本模型突出顯示陰囊內的左右睪丸，其餘男性生殖構造作為周邊參照）。',
    functionText: '性腺能產生生殖細胞（精子或卵），並分泌性激素促進青春期第二性徵的發育與維持。',
    tip: '對照正面與右側視角，確認睪丸在骨盆下方的位置。'
  },

  // === 排泄與水分恆定相關 ===
  kidney: {
    id: 'kidney',
    name: '腎臟',
    tag: '過濾廢物與調節水分',
    color: '#8a343b',
    meshes: ['hra_kidney_l', 'hra_kidney_r'],
    labelTargetMesh: 'hra_kidney_l',
    labelOffset: [0.18, -0.02, -0.04],
    camera: { azim: 3.10, polar: 1.52, dist: 0.68 },
    position: '左右各一個，位於腰部兩側、貼近背部（腹腔後方）；右側腎臟上方有較大的肝臟，因此右腎位置略低於左腎。',
    shape: '暗紅褐色的蠶豆形（豆形）器官，凹陷處朝向中央主要血管。',
    functionText: '腎臟過濾血液中的尿素、多餘水分與鹽類以形成尿液，是維持體內水分與含氮廢物恆定的主要器官。',
    tip: '轉到「背面」觀察兩顆腎臟貼近腰背的位置與左右高度差。'
  },
  ureter: {
    id: 'ureter',
    name: '輸尿管',
    tag: '輸送尿液至膀胱',
    color: '#e5b869',
    meshes: ['hra_ureter_l', 'hra_ureter_r'],
    labelTargetMesh: 'hra_ureter_l',
    labelOffset: [0.16, -0.02, 0.04],
    camera: { azim: 0.25, polar: 1.52, dist: 0.72 },
    position: '左右各一條，從左、右腎臟內側向下延伸，貫穿下腹後方連接至骨盆內的膀胱。',
    shape: '細長且略微彎曲的淡黃色管道。',
    functionText: '輸尿管透過管壁收縮，持續將腎臟形成的尿液向下輸送到膀胱中暫存。',
    tip: '輸尿管只負責把尿液從腎臟「輸送」到膀胱，形成尿液的地方是腎臟。'
  },
  bladder: {
    id: 'bladder',
    name: '膀胱',
    tag: '暫時儲存尿液',
    color: '#d97757',
    meshes: ['hra_bladder'],
    labelOffset: [-0.15, -0.04, 0.06],
    camera: { azim: 0.20, polar: 1.56, dist: 0.62 },
    position: '位於骨盆腔最下方偏前側，上方承接兩條輸尿管，下方連接尿道。',
    shape: '具有伸縮彈性的囊袋狀肌肉器官。',
    functionText: '膀胱負責暫時儲存由輸尿管送來的尿液；當尿液累積到一定量時會產生尿意，再經由尿道排出體外。',
    tip: '從正面與背面觀察兩條輸尿管如何由上方連接至膀胱。'
  },

  // === 共用通道與動器 ===
  vessels: {
    id: 'vessels',
    name: '血管',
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
    name: '神經',
    tag: '緊急訊息傳導通道',
    color: '#eab308',
    meshes: ['hra_spinal_cord'],
    procedural: 'adrenalBranches',
    defaultOpacity: 0.5,
    labelOffset: [-0.20, 0.18, -0.06],
    camera: { azim: 2.85, polar: 1.46, dist: 1.15 },
    position: '由腦部向下沿背部中央脊椎內延伸（脊髓），再分出神經連向位於背部兩側的腎上腺。',
    shape: '淡黃色長條索狀與細分支結構，沿背部中線向下延伸並分枝連接腎上腺。',
    functionText: '當腦部察覺危險或緊張等緊急狀況時，腦部會透過神經快速將訊號傳遞至腎上腺，促使腎上腺立即分泌腎上腺素。',
    tip: '轉到「背面」觀察腦部沿背部神經連向腎上腺的傳導路徑。'
  },
  muscle: {
    id: 'muscle',
    name: '肌肉',
    tag: '消耗與自用儲存構造',
    color: '#b8423b',
    meshes: ['quadriceps_l'],
    labelOffset: [0.16, 0.0, 0.08],
    camera: { azim: 0.36, polar: 1.54, dist: 0.92 },
    position: '分布於全身四肢與軀幹；模型中以大腿處的肌肉作為代表。',
    shape: '粗壯且富彈性的紅褐色肌束，位於大腿前方，負責伸直膝蓋與奔跑發力。',
    functionText: '肌肉細胞會持續消耗血液中的葡萄糖產生能量供運動使用；血糖偏高時，肌肉也在胰島素作用下將部分葡萄糖轉變成肝醣儲存。',
    tip: '肌肉儲存的肝醣主要供肌肉自己收縮使用，不會直接釋出葡萄糖來補充血液中的血糖（補充血糖靠的是肝臟肝醣）。'
  }
};

export const SYSTEMS = {
  // 1. 消化系統
  digestive: {
    id: 'digestive',
    name: '消化系統',
    group: 'main',
    defaultOrgan: 'stomach',
    defaultView: { target: [0, 1.22, 0.02], dist: 1.68, frontAzim: 0.14, polar: 1.48 },
    description: '觀察食物經過的「消化道（口腔、咽、食道、胃、小腸、大腸）」與分泌消化液的五大「消化腺（唾腺、胃腺、肝臟、胰臟、腸腺）」，並區分負責暫存膽汁但非消化腺的膽囊位置。',
    organIds: ['mouth', 'pharynx', 'esophagus', 'stomach', 'small_intestine', 'colon', 'salivary_glands', 'liver', 'pancreas', 'gallbladder'],
    contextRefs: [
      { mesh: 'hra_trachea', label: '氣管（參照）', color: '#94a3b8', opacity: 0.42, triggerOrgans: ['pharynx', 'esophagus'] }
    ],
    organGroups: [
      { label: '消化道', ids: ['mouth', 'pharynx', 'esophagus', 'stomach', 'small_intestine', 'colon'] },
      { label: '消化腺（胃與小腸壁亦含腺體）', ids: ['salivary_glands', 'liver', 'pancreas'] },
      { label: '儲存膽汁（非消化腺）', ids: ['gallbladder'] }
    ],
    organOverrides: {
      mouth: {
        tip: '點選後再轉到「右側」或「左側」，觀察口腔後方連接的咽部位置。'
      },
      pharynx: {
        tag: '消化道（食物通道）',
        functionText: '食物經口腔咀嚼吞嚥後通過咽部進入食道；空氣則由咽經喉進入氣管。',
        tip: '從側面觀察，氣管和食道哪一條比較靠近背部？'
      },
      stomach: {
        tag: '消化道／胃壁含胃腺',
        tip: '放大胃之後直接點「背面」，觀察哪一個消化腺位在胃的後方？'
      },
      small_intestine: {
        tag: '主要消化吸收／小腸壁含腸腺',
        tip: '從正面觀察，小腸與周圍的大腸在管徑粗細與盤曲長度上有什麼差異？'
      },
      salivary_glands: {
        tag: '消化腺（分泌唾液）',
        functionText: '唾腺分泌唾液進入口腔，唾液中的酵素可將食物中的澱粉初步分解為較小的醣類。',
        tip: '轉到「正面」與「右側」觀察，三對唾腺分別位在口腔的哪些方位？'
      },
      liver: {
        tag: '消化腺（製造膽汁）',
        functionText: '肝臟製造膽汁並送往膽囊儲存，進食後膽汁排入小腸，將脂質乳化成微小油滴以協助酵素分解。',
        tip: '切換上方「消化腺」模式，比較肝臟與膽囊的亮暗差異：製造膽汁的是肝臟，不是膽囊。'
      },
      pancreas: {
        name: '胰臟',
        tag: '消化腺（分泌胰液）',
        position: '位於上腹部，在胃的後方，右端靠近小腸的起始處。',
        shape: '橫向延伸的長條狀腺體。',
        functionText: '胰臟分泌含有多種酵素的胰液，經由導管送入小腸，協助分解醣類、蛋白質與脂質。',
        tip: '從「右側」或「背面」看，胃與胰臟哪一個比較靠近背部？'
      }
    },
    states: [
      {
        id: 'all',
        label: '全部構造',
        defaultDetailOrgan: 'stomach',
        active: ['mouth', 'pharynx', 'esophagus', 'stomach', 'small_intestine', 'colon', 'salivary_glands', 'liver', 'gallbladder', 'pancreas'],
        summary: '消化系統包含消化道、五大消化腺與暫存膽汁的膽囊；點選任一構造可聚焦觀察胃後方的胰臟與肝臟下方的膽囊。'
      },
      {
        id: 'tract',
        label: '消化道',
        defaultDetailOrgan: 'stomach',
        active: ['mouth', 'pharynx', 'esophagus', 'stomach', 'small_intestine', 'colon'],
        summary: '食物依序經過：口腔 → 咽 → 食道 → 胃 → 小腸（主要消化與吸收） → 大腸（吸收剩餘水分） → 肛門排出。食物不會進入唾腺、肝臟、膽囊或胰臟。'
      },
      {
        id: 'glands',
        label: '消化腺',
        defaultDetailOrgan: 'liver',
        active: ['salivary_glands', 'stomach', 'liver', 'pancreas', 'small_intestine'],
        summary: '五大消化腺：唾腺（分泌唾液）、胃壁的胃腺（分泌胃液）、肝臟（製造膽汁）、胰臟（分泌胰液）與小腸壁的腸腺（分泌腸液）。膽囊只負責儲存及濃縮膽汁，不屬於消化腺。'
      }
    ]
  },

  // 2. 循環系統（A）：體循環與肺循環
  circulation: {
    id: 'circulation',
    name: '循環系統｜體循環與肺循環',
    group: 'main',
    defaultOrgan: 'heart',
    defaultView: { target: [0, 0.90, 0.01], dist: 2.92, frontAzim: 0.14, polar: 1.48 },
    description: '從全身尺度對照「體循環（心臟 ⇄ 全身）」與「肺循環（心臟 ⇄ 肺部）」兩條相連的血液循環路徑，區分充氧血（紅）與缺氧血（藍）流向。',
    organIds: ['heart', 'lungs', 'systemic_arteries', 'systemic_veins', 'pulmonary_artery', 'pulmonary_vein'],
    organOverrides: {
      heart: {
        labelOffset: [-0.22, -0.04, 0.06]
      },
      lungs: {
        tag: '肺循環氣體交換場所',
        defaultOpacity: 0.36,
        labelOffset: [-0.24, 0.12, 0.04],
        functionText: '肺部微血管讓來自肺動脈的缺氧血釋出二氧化碳、吸收氧氣，轉變為充氧血後經肺靜脈送回左心房。',
        tip: '肺臟已適度透明處理，方便你直接透視進出肺部的藍色肺動脈與紅色肺靜脈。'
      },
      pulmonary_artery: {
        labelOffset: [0.18, 0.12, 0.05]
      },
      pulmonary_vein: {
        labelOffset: [0.22, -0.04, -0.02]
      },
      systemic_arteries: {
        labelTargetMesh: 'arteries_leg_l',
        labelOffset: [0.18, 0.08, 0.04]
      },
      systemic_veins: {
        labelTargetMesh: 'veins_leg_r',
        labelOffset: [-0.18, 0.08, 0.04]
      }
    },
    states: [
      {
        id: 'all',
        label: '全部循環',
        defaultDetailOrgan: 'heart',
        active: ['heart', 'lungs', 'systemic_arteries', 'systemic_veins', 'pulmonary_artery', 'pulmonary_vein'],
        summary: '人體的血液循環由心臟推動，同時串聯「體循環（心臟 ⇄ 全身）」與「肺循環（心臟 ⇄ 肺部）」兩大迴路，紅色示意充氧血、藍色示意缺氧血。'
      },
      {
        id: 'systemic',
        label: '體循環（心臟 ⇄ 全身）',
        defaultDetailOrgan: 'heart',
        active: ['heart', 'systemic_arteries', 'systemic_veins'],
        cameraView: { target: [0, 0.90, 0.01], azim: 0.14, polar: 1.48, dist: 2.92 },
        summary: '體循環路徑：左心室 → 主動脈與全身動脈（送出充氧血） → 全身微血管（供給氧氣與養分、帶走二氧化碳） → 上、下腔靜脈 → 右心房。'
      },
      {
        id: 'pulmonary',
        label: '肺循環（心臟 ⇄ 肺部）',
        defaultDetailOrgan: 'lungs',
        active: ['heart', 'lungs', 'pulmonary_artery', 'pulmonary_vein'],
        cameraView: { target: [0.01, 1.31, 0.01], azim: 0.20, polar: 1.46, dist: 0.72 },
        summary: '肺循環路徑：右心室 → 肺動脈（藍色缺氧血） → 肺部微血管（氣體交換，排出二氧化碳、獲得氧氣） → 肺靜脈（紅色充氧血） → 左心房。'
      }
    ]
  },

  // 3. 循環系統（B）：心臟構造與周邊大血管
  heart: {
    id: 'heart',
    name: '循環系統｜心臟構造與周邊大血管',
    group: 'main',
    defaultOrgan: 'heart',
    defaultView: { target: [0.01, 1.29, 0.01], dist: 0.74, frontAzim: 0.16, polar: 1.46 },
    description: '近距離觀察心臟左、右心房與心室四個腔室的空間對應位置，以及直接連結心臟的主動脈、上腔靜脈、下腔靜脈、肺動脈與肺靜脈。',
    organIds: ['heart', 'heart_ra', 'heart_rv', 'heart_la', 'heart_lv', 'aorta', 'vena_cava_sup', 'vena_cava_inf', 'pulmonary_artery', 'pulmonary_vein'],
    organOverrides: {
      heart: {
        defaultOpacity: 0.22,
        labelOffset: [0.02, -0.14, 0.08],
        functionText: '心臟內部分為右心房、右心室、左心房與左心室四個腔室，分別連接上、下腔靜脈、肺動脈、肺靜脈與主動脈。',
        tip: '點選右側四個腔室或轉到「背面」，對照四個腔室各自連接哪一條大血管。'
      },
      heart_la: {
        labelOffset: [0.16, 0.05, -0.02]
      },
      heart_lv: {
        labelOffset: [0.16, -0.05, 0.06]
      },
      pulmonary_vein: {
        labelOffset: [0.18, -0.01, -0.05]
      }
    },
    states: [
      {
        id: 'all',
        label: '全部構造',
        defaultDetailOrgan: 'heart',
        active: ['heart', 'heart_ra', 'heart_rv', 'heart_la', 'heart_lv', 'aorta', 'vena_cava_sup', 'vena_cava_inf', 'pulmonary_artery', 'pulmonary_vein'],
        summary: '心臟內部分為四個腔室：右側（藍色）流過缺氧血、左側（紅色）流過充氧血；可轉至背面觀察四條肺靜脈匯入左心房。'
      },
      {
        id: 'arteries',
        label: '血液離開心臟（室 → 動）',
        defaultDetailOrgan: 'aorta',
        active: ['heart', 'heart_rv', 'heart_lv', 'aorta', 'pulmonary_artery'],
        summary: '所有動脈皆將血液帶離心臟：左心室將充氧血壓入主動脈（紅）送往全身；右心室將缺氧血壓入肺動脈（藍）送往肺部。'
      },
      {
        id: 'veins',
        label: '血液流回心臟（靜 → 房）',
        defaultDetailOrgan: 'vena_cava_sup',
        active: ['heart', 'heart_ra', 'heart_la', 'vena_cava_sup', 'vena_cava_inf', 'pulmonary_vein'],
        summary: '所有靜脈皆將血液送回心臟：上、下腔靜脈將全身缺氧血（藍）送回右心房；四條肺靜脈將肺部充氧血（紅）送回左心房。'
      },
      {
        id: 'right_side',
        label: '右心路徑（缺氧血）',
        defaultDetailOrgan: 'heart_ra',
        active: ['heart', 'heart_ra', 'heart_rv', 'vena_cava_sup', 'vena_cava_inf', 'pulmonary_artery'],
        summary: '缺氧血路線：上腔靜脈與下腔靜脈 → 右心房 → 右心室 → 肺動脈（前往肺部進行氣體交換）。'
      },
      {
        id: 'left_side',
        label: '左心路徑（充氧血）',
        defaultDetailOrgan: 'heart_la',
        active: ['heart', 'heart_la', 'heart_lv', 'pulmonary_vein', 'aorta'],
        summary: '充氧血路線：肺靜脈（來自肺部） → 左心房 → 左心室 → 主動脈（送往全身組織細胞）。'
      }
    ]
  },

  // 4. 呼吸系統
  respiratory: {
    id: 'respiratory',
    name: '呼吸系統',
    group: 'main',
    defaultOrgan: 'lungs',
    defaultView: { target: [0, 1.32, 0.01], dist: 1.12, frontAzim: 0.16, polar: 1.48 },
    description: '觀察空氣由咽、喉、氣管、支氣管進入左、右肺葉的立體路徑，以及包覆胸腔的肋骨與肺部下方圓頂狀橫膈的相對位置。',
    organIds: ['pharynx', 'larynx', 'trachea', 'bronchi', 'lungs', 'diaphragm', 'ribs'],
    contextRefs: [
      { mesh: 'esophagus', label: '食道（參照）', color: '#94a3b8', opacity: 0.42, triggerOrgans: ['pharynx', 'larynx', 'trachea'] }
    ],
    organOverrides: {
      pharynx: {
        tag: '呼吸道（空氣通道）',
        functionText: '吸入的空氣經鼻腔進入咽部，再由咽經喉進入氣管；吞嚥時咽部會引導食物進入後方食道。',
        tip: '從側面觀察，氣管和食道哪一條比較靠近背部？'
      }
    },
    states: [
      {
        id: 'all',
        label: '全部構造',
        defaultDetailOrgan: 'lungs',
        active: ['pharynx', 'larynx', 'trachea', 'bronchi', 'lungs', 'diaphragm', 'ribs'],
        summary: '呼吸系統包含空氣經過的呼吸道與進行氣體交換的肺；可對照氣管、左與右支氣管、肺葉以及胸腔外圍的肋骨與底部橫膈。'
      },
      {
        id: 'airway',
        label: '空氣進出路線',
        defaultDetailOrgan: 'trachea',
        active: ['pharynx', 'larynx', 'trachea', 'bronchi', 'lungs'],
        opacityOverrides: { lungs: 0.42 },
        summary: '空氣通過路徑：鼻腔 → 咽 → 喉 → 氣管 → 支氣管 → 肺（本模型從咽部開始呈現，不含鼻腔外型）。'
      },
      {
        id: 'breathing',
        label: '呼吸運動構造',
        defaultDetailOrgan: 'diaphragm',
        active: ['lungs', 'diaphragm', 'ribs'],
        opacityOverrides: { ribs: 0.82, lungs: 0.50 },
        summary: '吸氣時，橫膈收縮下降、肋骨上舉，胸腔空間增大，肺隨之擴張。呼氣時，胸腔空間減小，肺隨之縮小。'
      }
    ]
  },

  // 5. 神經系統（神經完全不淡化；膝跳反射＋視覺意識＋舌頭與唾腺動器）
  nervous: {
    id: 'nervous',
    name: '神經系統',
    group: 'main',
    defaultOrgan: 'cerebrum',
    defaultView: { target: [0.02, 1.06, 0.01], dist: 2.55, frontAzim: 0.22, polar: 1.48 },
    description: '以實色神經完整呈現中樞神經（大腦、小腦、腦幹、脊髓）與周圍神經（腦神經、脊神經），對照視覺意識動作、腺體動器（唾腺）與膝跳反射的傳導路徑差異。',
    organIds: ['cerebrum', 'cerebellum', 'brainstem', 'spinal_cord', 'cranial_nerves', 'spinal_nerves', 'eyes', 'tongue', 'salivary_glands', 'muscle'],
    organOverrides: {
      salivary_glands: {
        tag: '頭部腺體動器',
        functionText: '唾腺接受腦部經腦神經傳來的命令後分泌唾液進入口腔，是神經調節中腺體動器的代表。',
        tip: '切換「看到食物流口水」，觀察眼、腦神經、大腦與唾腺的空間連結。'
      },
      muscle: {
        name: '肌肉（腿部動器）',
        tag: '四肢肌肉動器',
        functionText: '腿部肌肉是四肢動器的代表，接受脊神經傳來的運動命令而收縮，在意識踢腿或膝跳反射時帶動小腿向上伸直。',
        tip: '同一塊腿部肌肉既可接受大腦命令做出意識動作（踢球），也可在膝跳反射中由脊髓直接命令收縮。'
      }
    },
    states: [
      {
        id: 'all',
        label: '基本構造',
        defaultDetailOrgan: 'cerebrum',
        active: ['cerebrum', 'cerebellum', 'brainstem', 'spinal_cord', 'cranial_nerves', 'spinal_nerves', 'eyes', 'tongue', 'salivary_glands', 'muscle'],
        summary: '神經系統由中樞神經（腦、脊髓）與周圍神經（腦神經、脊神經）組成，連結眼等受器與肌肉、舌頭、唾腺等動器。'
      },
      {
        id: 'cns_pns',
        label: '中樞與周圍神經',
        defaultDetailOrgan: 'cerebrum',
        active: ['cerebrum', 'cerebellum', 'brainstem', 'spinal_cord', 'cranial_nerves', 'spinal_nerves'],
        summary: '中樞神經包含頭骨內的腦（大腦、小腦、腦幹）與背部脊椎內的脊髓；周圍神經包含由腦發出的腦神經與由脊髓發出的脊神經。'
      },
      {
        id: 'visual_leg',
        label: '看到球後踢球',
        defaultDetailOrgan: 'cerebrum',
        active: ['eyes', 'cranial_nerves', 'cerebrum', 'brainstem', 'spinal_cord', 'spinal_nerves', 'muscle'],
        cameraView: { target: [0.02, 1.06, 0.01], azim: 0.28, polar: 1.48, dist: 2.55 },
        summary: '視覺意識路徑：眼（視覺受器） → 腦神經 → 大腦（判斷並決定踢球） → 腦幹與脊髓 → 脊神經 → 腿部肌肉（動器收縮踢出）。'
      },
      {
        id: 'visual_head',
        label: '看到食物流口水',
        defaultDetailOrgan: 'salivary_glands',
        active: ['eyes', 'cranial_nerves', 'cerebrum', 'brainstem', 'tongue', 'salivary_glands'],
        cameraView: { target: [0, 1.57, 0.01], azim: 0.42, polar: 1.46, dist: 0.54 },
        summary: '頭部動器包含肌肉（舌頭）與腺體（唾腺）：看到食物時，眼經腦神經傳訊給大腦，再由腦神經傳遞命令給舌頭活動與唾腺分泌唾液。'
      },
      {
        id: 'knee_reflex',
        label: '膝跳反射',
        defaultDetailOrgan: 'spinal_cord',
        active: ['spinal_cord', 'spinal_nerves', 'muscle'],
        cameraView: { target: [0.04, 0.78, -0.02], azim: 0.65, polar: 1.48, dist: 1.62 },
        summary: '敲擊膝蓋下方後，受器接收到刺激，訊息經感覺神經傳到脊髓。脊髓再經運動神經使大腿前側的肌肉收縮，小腿因此向前抬起。路徑：受器 → 感覺神經 → 脊髓 → 運動神經 → 肌肉（膝跳反射不需要等待大腦下達命令）。'
      }
    ]
  },

  // 6. 內分泌系統（含甲狀腺與背側 4 顆副甲狀腺）
  endocrine: {
    id: 'endocrine',
    name: '內分泌系統',
    group: 'main',
    defaultOrgan: 'thyroid',
    defaultView: { target: [0, 1.24, 0.01], dist: 1.88, frontAzim: 0.16, polar: 1.48 },
    description: '認識分布於全身的內分泌腺（腦垂腺、甲狀腺、副甲狀腺、胰島、腎上腺、性腺）；激素沒有專屬導管，而是直接進入血管隨血液運送到目標器官，並以腎臟作為腎上腺的位置參照。',
    organIds: ['pituitary', 'thyroid', 'parathyroid', 'pancreas', 'adrenal', 'kidney', 'gonads', 'vessels'],
    organGroups: [
      { label: '內分泌腺', ids: ['pituitary', 'thyroid', 'parathyroid', 'pancreas', 'adrenal', 'gonads'] },
      { label: '運輸與位置參照（非內分泌腺）', ids: ['vessels', 'kidney'] }
    ],
    organOverrides: {
      pancreas: {
        name: '胰臟（胰島）',
        tag: '內分泌腺（分泌激素）',
        tip: '從「背面」或「右側」觀察，胰臟與腎上腺在腹腔深處的相對高度有什麼不同？'
      },
      adrenal: {
        tag: '緊急應變腺體',
        functionText: '遭遇緊張、恐懼或危險時，腎上腺迅速分泌腎上腺素進入血液，使心跳加快、呼吸加速、血壓上升，並促使肝臟快速分解肝醣提升血糖，以應付緊急狀況。',
        tip: '轉到「背面」觀察腎上腺如何緊貼在左右兩顆腎臟的上方。'
      },
      kidney: {
        tag: '位置參照（非內分泌腺）',
        functionText: '腎臟屬於排泄器官，負責過濾血液形成尿液，本身不是內分泌腺。在內分泌系統中列入腎臟作為位置參照，方便辨認緊貼在腎臟上方的腎上腺。',
        tip: '從「背面」觀察，腎上腺位在腎臟的哪一側？注意區分腎臟與腎上腺。'
      },
      vessels: {
        tag: '激素運輸通道',
        functionText: '內分泌腺沒有導管，所分泌的激素直接進入血管，隨血液循環運送到全身，只對具有對應反應能力的目標器官發揮調節作用。',
        tip: '觀察血管如何串連頭頸、腹腔與骨盆各處的內分泌腺。'
      }
    },
    states: [
      {
        id: 'all',
        label: '基本構造',
        defaultDetailOrgan: 'thyroid',
        active: ['pituitary', 'thyroid', 'parathyroid', 'pancreas', 'adrenal', 'kidney', 'gonads', 'vessels'],
        summary: '內分泌腺分散在頭部、頸部、腹腔與骨盆等處，彼此不相連，而是透過血管中的血液運送激素來調節全身生理機能；腎臟列為位置參照，協助辨認其上方的腎上腺。'
      },
      {
        id: 'growth',
        label: '生長與代謝',
        defaultDetailOrgan: 'pituitary',
        active: ['pituitary', 'thyroid', 'vessels'],
        cameraView: { target: [0, 1.52, 0.01], azim: 0.26, polar: 1.46, dist: 0.62 },
        summary: '腦垂腺分泌生長激素促進生長，並可分泌激素調節甲狀腺；甲狀腺分泌甲狀腺素，促進細胞代謝與發育。'
      },
      {
        id: 'calcium',
        label: '鈣濃度調節',
        defaultDetailOrgan: 'parathyroid',
        active: ['thyroid', 'parathyroid', 'vessels'],
        cameraView: { target: [0, 1.46, -0.01], azim: 2.75, polar: 1.46, dist: 0.36 },
        summary: '副甲狀腺（四顆微小腺體）嵌在甲狀腺背面，分泌副甲狀腺素以調節血液中的鈣濃度。'
      },
      {
        id: 'sugar',
        label: '血糖調節',
        defaultDetailOrgan: 'pancreas',
        active: ['pancreas', 'adrenal', 'vessels'],
        cameraView: { target: [0, 1.14, 0.0], azim: 0.25, polar: 1.50, dist: 0.78 },
        summary: '胰臟中的胰島分泌胰島素與升糖素進行日常血糖調節；腎上腺在緊急狀況時分泌腎上腺素，快速提升血糖供應能量。'
      },
      {
        id: 'repro',
        label: '生殖與第二性徵',
        defaultDetailOrgan: 'gonads',
        active: ['pituitary', 'gonads', 'vessels'],
        cameraView: { target: [0, 1.24, 0.01], azim: 0.16, polar: 1.48, dist: 1.88 },
        summary: '腦垂腺分泌激素經血液運送到性腺（男性為睪丸、女性為卵巢），促使性腺分泌性激素，表現青春期第二性徵。'
      }
    ]
  },

  // 7. 恆定性專題（A）：血糖的恆定調節
  glucose: {
    id: 'glucose',
    name: '血糖的恆定調節',
    group: 'homeostasis',
    defaultOrgan: 'pancreas',
    defaultView: { target: [0, 0.96, 0.01], dist: 2.75, frontAzim: 0.16, polar: 1.48 },
    description: '透過真實人體 3D 解剖模型對照日常調節（胰臟、肝臟、肌肉、血管）與緊急調節（腦部、神經、腎上腺、肝臟、肌肉），並區分腎臟與腎上腺的相對位置。',
    organIds: ['brain', 'liver', 'pancreas', 'adrenal', 'kidney', 'vessels', 'nerves', 'muscle'],
    organOverrides: {
      brain: {
        functionText: '腦部在察覺緊張、恐懼或劇烈運動等緊急狀況時，會透過神經迅速傳遞訊號給腎上腺，促使腎上腺分泌腎上腺素，讓肝臟快速增加血糖供給。',
        tip: '日常血糖微調主要由胰臟（胰島）直接偵測血糖濃度；遇到突發危險時，才由腦部經神經啟動腎上腺素的快速調節。'
      },
      liver: {
        tag: '儲存與釋出器官',
        functionText: '血糖偏高時，肝臟在胰島素作用下將血液中的葡萄糖轉變成肝醣儲存；血糖偏低或遇到緊急狀況時，肝臟在升糖素或腎上腺素作用下將肝醣分解，釋出葡萄糖進入血液。',
        tip: '肝臟儲存的肝醣可以分解成葡萄糖再釋回血液中，是沒有進食時維持血糖的重要來源。'
      },
      kidney: {
        tag: '位置參照／排泄器官',
        functionText: '腎臟主要負責過濾血液中的廢物、形成尿液並協助維持體內水分恆定。在血糖單元中，認識腎臟的位置能幫助你準確找到緊貼在它上方的腎上腺。',
        tip: '不要把「腎臟」和「腎上腺」混淆：分泌腎上腺素的是腎臟上方的「腎上腺」，不是腎臟本身。'
      }
    },
    states: [
      {
        id: 'idle',
        label: '基本構造',
        defaultDetailOrgan: 'pancreas',
        active: ['brain', 'liver', 'pancreas', 'adrenal', 'kidney', 'vessels', 'nerves', 'muscle'],
        summary: '點選畫面中的 3D 器官或構造清單，可聚焦檢視各構造在人體的相對位置、形狀與功能。'
      },
      {
        id: 'high',
        label: '血糖偏高',
        defaultDetailOrgan: 'pancreas',
        active: ['pancreas', 'vessels', 'liver', 'muscle'],
        summary: '血糖偏高時：胰臟（胰島）分泌胰島素經由血管運送，促使肝臟與肌肉將血液中的葡萄糖轉變成肝醣，並加速細胞消耗利用，使血糖回降。'
      },
      {
        id: 'low',
        label: '血糖偏低',
        defaultDetailOrgan: 'pancreas',
        active: ['pancreas', 'vessels', 'liver'],
        summary: '血糖偏低時：胰臟（胰島）分泌升糖素經由血管運送，促使肝臟將儲存的肝醣分解，釋出葡萄糖進入血液，使血糖回升。'
      },
      {
        id: 'emergency',
        label: '緊急狀況',
        defaultDetailOrgan: 'adrenal',
        active: ['brain', 'nerves', 'adrenal', 'vessels', 'liver', 'muscle'],
        summary: '突發緊急狀況時：腦部透過背側神經快速傳遞訊號給腎上腺，促使腎上腺分泌腎上腺素並經由血管運至肝臟，使肝臟快速分解肝醣釋出大量葡萄糖，供應肌肉奔跑所需能量。'
      }
    ]
  },

  // 8. 恆定性專題（B）：水分的恆定調節（含肝臟解毒：氨→尿素＋50%淡化血管＋泌尿構造）
  water: {
    id: 'water',
    name: '水分的恆定調節',
    group: 'homeostasis',
    defaultOrgan: 'kidney',
    defaultView: { target: [0, 1.24, 0.01], dist: 1.88, frontAzim: 0.16, polar: 1.48 },
    description: '整合泌尿構造（腎臟、輸尿管、膀胱）、肝臟解毒（將有毒的氨轉變成尿素）、腦部口渴與水分調節中樞與血管，觀察體內水分與含氮廢物的排除路徑。',
    organIds: ['brain', 'liver', 'kidney', 'ureter', 'bladder', 'vessels'],
    organOverrides: {
      brain: {
        tag: '水分調節與口渴中樞',
        functionText: '腦部偵測血液中的水分濃度：當體內水分偏少時，腦部產生口渴感覺促使喝水，同時調節腎臟減少尿液形成以保留水分；水分偏多時則促使腎臟增加排尿。',
        tip: '水分的恆定靠調整喝水量與調整腎臟排尿量互相配合。'
      },
      liver: {
        tag: '解毒器官（氨 → 尿素）',
        functionText: '細胞代謝蛋白質會產生毒性高的含氮廢物「氨」，肝臟將血液送來的氨轉變成毒性較低的「尿素」，再送回血液運往腎臟排除。',
        tip: '從正面與背面比較肝臟與兩顆腎臟的空間位置。'
      },
      vessels: {
        tag: '廢物與水分運輸通道',
        functionText: '血管中的血液將細胞產生的氨送往肝臟轉變成尿素，再將尿素與多餘水分運送到腎臟過濾。',
        tip: '觀察血管如何連結腹腔前方的肝臟與腰背兩側的腎臟。'
      }
    },
    states: [
      {
        id: 'all',
        label: '基本構造',
        defaultDetailOrgan: 'kidney',
        active: ['brain', 'liver', 'kidney', 'ureter', 'bladder', 'vessels'],
        summary: '體內水分與含氮廢物的調節由腦部、肝臟、腎臟、輸尿管、膀胱與血管共同完成；轉到「背面」可清楚看見貼近腰背的兩顆腎臟。'
      },
      {
        id: 'waste',
        label: '含氮廢物的排除',
        defaultDetailOrgan: 'liver',
        active: ['liver', 'vessels', 'kidney', 'ureter', 'bladder'],
        cameraView: { target: [0, 1.04, 0.0], azim: -0.25, polar: 1.50, dist: 1.25 },
        summary: '肝臟將氨轉變成尿素。血液將尿素運送到腎臟，尿素再隨尿液排出體外。'
      },
      {
        id: 'dry',
        label: '水分偏少',
        defaultDetailOrgan: 'kidney',
        active: ['brain', 'vessels', 'kidney', 'ureter', 'bladder'],
        cameraView: { target: [0, 1.24, 0.01], azim: 0.16, polar: 1.48, dist: 1.88 },
        summary: '體內水分偏少、血液濃度升高時：腦部偵測後產生口渴感覺促使喝水，並調節腎臟增加水分回收、減少尿液形成，讓排尿量變少以維持水分恆定。'
      },
      {
        id: 'wet',
        label: '水分偏多',
        defaultDetailOrgan: 'kidney',
        active: ['brain', 'vessels', 'kidney', 'ureter', 'bladder'],
        cameraView: { target: [0, 1.24, 0.01], azim: 0.16, polar: 1.48, dist: 1.88 },
        summary: '體內水分偏多、血液濃度降低時：腦部減少口渴感覺，並使腎臟減少水分回收、加速形成較多尿液，經輸尿管送往膀胱排出多餘水分。'
      }
    ]
  }
};

export function getSystemOrgans(systemId) {
  const sys = SYSTEMS[systemId] || SYSTEMS.digestive;
  const overrides = sys.organOverrides || {};
  const result = {};
  for (const id of sys.organIds) {
    const base = ORGANS[id];
    if (!base) continue;
    result[id] = overrides[id] ? { ...base, ...overrides[id] } : { ...base };
  }
  return result;
}
