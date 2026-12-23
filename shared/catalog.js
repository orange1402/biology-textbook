// 每個小單元只有一筆學習紀錄。區段代號只用於查找，不另計進度。
const biologyCatalog = (() => {
  const units = {
    glucose: {
      id: '7a-blood-sugar', title: '血糖的恆定',
      question: '睡了一整晚，沒有吃東西，細胞仍在消耗葡萄糖。早上醒來時，血糖為什麼沒有降到零？'
    },
    temperature: {
      id: '7a-temperature', title: '體溫的恆定',
      question: '在同一間房裡，分別幫人和石頭蓋上棉被。一小時後，兩者的溫度會怎麼變？'
    }
  }

  // 同一個詞在不同情境有不同問題。最後一欄可定位到區內的活動。
  const places = {
    food: ['glucose', 1, '吃進去的澱粉，怎麼變成血液裡的葡萄糖？'],
    use: ['glucose', 1, '睡覺時沒有進食，細胞為什麼還在消耗葡萄糖？'],
    balance: ['glucose', 1, '葡萄糖進入和移出血液的量，怎麼影響血糖濃度？'],
    store: ['glucose', 2, '吃完飯後，多出來的葡萄糖到哪裡去了？', 's2PostContent'],
    sugar: ['glucose', 3, '血糖偏高或偏低時，身體如何決定儲存或釋出葡萄糖？', 's3PostContent'],
    alarm: ['glucose', 3, '突然遇到危險時，肌肉需要的葡萄糖從哪裡來？', 's3StageB'],
    steady: ['glucose', 4, '血糖曲線看起來平穩時，身體還在調節嗎？'],
    other: ['glucose', 4, '除了血糖，身體還會調節哪些量？', 's4PostContent'],
    meal: ['glucose', 5, '從飯後的血糖曲線，能推論哪一個調節環節出了問題嗎？'],
    stress: ['glucose', 5, '沒有吃午餐又突然緊張時，身體會有哪些反應？', 'stressQuestion'],
    diabetes: ['glucose', 6, '為什麼有些糖尿病患者打了胰島素，血糖仍然偏高？'],
    drink: ['glucose', 6, '喝代糖飲料後，血糖和胰島素會改變嗎？'],
    fasting: ['glucose', 6, '長時間沒吃東西，身體還能從哪裡取得葡萄糖？'],
    blanket: ['temperature', 1, '人和石頭都蓋上棉被，一小時後溫度會怎麼變？'],
    cells: ['temperature', 1, '人即使躺著不動，為什麼仍然會產熱？', 'frogStart'],
    heat: ['temperature', 1, '產熱量和散熱量怎麼影響體溫的變化？', 'budgetStart'],
    run: ['temperature', 2, '跑步和休息時量到相同的體溫，接下來的變化方向也相同嗎？'],
    wet: ['temperature', 2, '流一樣多的汗，空氣乾燥和潮濕時帶走的熱一樣多嗎？', 'wetStart'],
    skin: ['temperature', 3, '跑完步臉部泛紅，和身體散熱有什麼關係？'],
    shiver: ['temperature', 3, '肌肉發抖時，身體的產熱量會改變嗎？', 'bodyLab'],
    control: ['temperature', 3, '從操場走進冷房，身體怎麼調節才能讓體溫維持在一定範圍？', 'ruleLab'],
    animal: ['temperature', 4, '蜥蜴的體溫一定比沙鼠低嗎？'],
    cold: ['temperature', 4, '環境溫度降低時，為什麼沙鼠需要更多食物能量？', 'foodStart'],
    oxygen: ['temperature', 4, '天氣變冷時，沙鼠的耗氧量為什麼會增加？', 'foodStart'],
    unknown: ['temperature', 5, '比較體溫和耗氧量，能推論哪種動物主要靠自身產熱嗎？'],
    bike: ['temperature', 5, '兩位選手騎車時，排汗量較多的人一定散失較多熱嗎？', 'quiz2'],
    fever: ['temperature', 'extension', '同樣量到 38.2°C，為什麼有時發抖，有時流汗？'],
    enzyme: ['temperature', 'extension', '發燒時，體內的反應都會變快嗎？', 'enzyme']
  }

  // 依國語注音分組。每個詞條依序列出查閱位置，第三欄保留同義用字。
  const groups = {
    'ㄆ': [
      ['排汗', 'wet control bike'], ['排汗量', 'wet control bike'],
      ['皮膚', 'wet skin'], ['皮膚血流', 'skin'], ['葡萄糖', 'food store sugar meal']
    ],
    'ㄇ': [
      ['免疫反應', 'enzyme'], ['免疫系統', 'fever'], ['免疫細胞', 'enzyme']
    ],
    'ㄈ': [['發抖', 'shiver fever'], ['發燒', 'fever enzyme']],
    'ㄉ': [['代糖', 'drink'], ['澱粉', 'food'], ['動態平衡', 'steady']],
    'ㄊ': [['糖尿病', 'diabetes'], ['體內水分', 'other'], ['體溫', 'other blanket run control animal unknown fever'],
      ['體溫調節中樞', 'control'], ['體溫調節目標', 'fever'], ['退燒', 'fever']],
    'ㄋ': [['腦部', 'alarm'], ['內溫動物', 'animal'], ['能量', 'use cells cold']],
    'ㄍ': [['肝醣', 'store sugar steady stress fasting'], ['肝臟', 'store'], ['感染', 'fever']],
    'ㄏ': [['耗氧量', 'oxygen unknown'], ['恆定', 'steady control'], ['呼吸作用', 'use meal cells oxygen unknown', '細胞呼吸作用']],
    'ㄐ': [['肌肉', 'store alarm run shiver'], ['肌肉收縮', 'shiver', '肌肉反覆收縮'], ['激素', 'sugar steady stress'],
      ['酵素', 'enzyme'], ['酵素活性', 'enzyme']],
    'ㄒ': [['吸收', 'food meal'], ['細胞', 'use cells oxygen'], ['消化作用', 'food'], ['小腸', 'food meal'],
      ['血管擴張', 'skin fever'], ['血管收縮', 'skin fever'], ['血糖', 'balance store sugar steady meal'],
      ['血糖濃度', 'balance sugar meal'], ['血液', 'food sugar skin'], ['循環系統', 'food']],
    'ㄓ': [['蒸發', 'wet bike']],
    'ㄔ': [['產熱', 'heat run control animal unknown']],
    'ㄕ': [['濕度', 'wet'], ['食物能量', 'cold'], ['神經', 'alarm'], ['腎上腺', 'alarm'], ['腎上腺素', 'alarm stress'],
      ['升糖素', 'sugar steady meal'], ['水蒸氣', 'wet']],
    'ㄖ': [['熱', 'blanket wet skin animal bike'], ['熱量', 'heat bike']],
    'ㄙ': [['散熱', 'heat wet skin cold bike']],
    'ㄦ': [['二氧化碳濃度', 'other']],
    'ㄧ': [['胰島', 'sugar'], ['胰島素', 'sugar steady meal diabetes'], ['胰臟', 'sugar'],
      ['氧氣', 'cells oxygen'], ['養分', 'cells cold']],
    'ㄨ': [['外溫動物', 'animal'], ['溫度', 'blanket animal unknown enzyme']]
  }
  const terms = Object.entries(groups).flatMap(([initial, entries]) =>
    entries.map(([name, keys, alias]) => ({
      initial, name, alias,
      uses: keys.split(' ').map(key => {
        const [unit, section, question, at] = places[key]
        return {unit, section, question, at}
      })
    })))
  const related = [
    ['呼吸作用', '細胞消耗葡萄糖時，釋放的能量到哪裡去了？'],
    ['恆定', '血糖和體溫都會上下變化，怎麼判斷它們是否穩定？'],
    ['血液', '血液在運送葡萄糖和調節體溫時，各扮演什麼角色？']
  ]
  return {units, terms, related}
})()
