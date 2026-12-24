// 全站共用：字級調整（記在本機瀏覽器）與單元結尾的「恆定的共同架構」圖。
// 放在 <head> 載入，先套用字級，避免畫面閃動；按鈕與圖在 DOMContentLoaded 後才接上。
(() => {
  'use strict'
  const KEY = 'bio-font-scale'
  const LEVELS = [
    {scale: 1, name: '標準'},
    {scale: 1.125, name: '大'},
    {scale: 1.25, name: '特大'}
  ]
  let index = 0
  try {
    index = Math.max(0, LEVELS.findIndex(level => String(level.scale) === localStorage.getItem(KEY)))
  } catch {}

  function apply() {
    const {scale} = LEVELS[index]
    document.documentElement.style.fontSize = scale === 1 ? '' : (scale * 100) + '%'
    document.documentElement.dataset.fontScale = String(scale)
  }
  apply()
  // 讓圖表（canvas／SVG）依目前字級放大座標文字。
  window.bioFontScale = () => LEVELS[index].scale

  function labelButton(btn) {
    const now = LEVELS[index]
    const next = LEVELS[(index + 1) % LEVELS.length]
    btn.setAttribute('aria-label', `字體大小：${now.name}。按下切換為${next.name}`)
    btn.title = `字體大小：${now.name}（按下切換為${next.name}）`
    const level = btn.querySelector('.font-scale-level')
    if (level) level.textContent = now.name
  }

  function wireFontButtons() {
    const buttons = [...document.querySelectorAll('button[data-font-scale]')]
    buttons.forEach(btn => {
      labelButton(btn)
      if (btn.dataset.fontWired) return
      btn.dataset.fontWired = '1'
      btn.addEventListener('click', () => {
        index = (index + 1) % LEVELS.length
        try { localStorage.setItem(KEY, String(LEVELS[index].scale)) } catch {}
        apply()
        buttons.forEach(labelButton)
        window.dispatchEvent(new Event('resize'))
        window.dispatchEvent(new CustomEvent('fontscalechange', {detail: LEVELS[index].scale}))
      })
    })
  }

  // 恆定的共同架構：兩個單元用同一組四個步驟，只換例子。
  const STEPS = [
    ['偵測', '察覺數值改變'],
    ['比較', '和正常範圍比較'],
    ['調節', '改變「進」與「出」的量'],
    ['回到範圍', '持續偵測、上下微調']
  ]
  const UNITS = {
    glucose: {
      name: '血糖',
      title: '血糖的恆定',
      href: '../glucose/index.html',
      examples: [
        '胰臟中的胰島察覺血糖濃度改變。',
        '血糖比正常範圍高，還是低？',
        '偏高 → 胰島分泌胰島素，血糖轉變成肝醣（移出血液）。\n偏低 → 胰島分泌升糖素，肝醣轉變成血糖（進入血液）。',
        '血糖回到正常範圍，激素的分泌也跟著調整。'
      ]
    },
    temperature: {
      name: '體溫',
      title: '體溫的恆定',
      href: '../temperature/index.html',
      examples: [
        '皮膚和腦感覺到體溫改變。',
        '腦中的體溫調節中樞比較：體溫比 36.5～37.5°C 高，還是低？',
        '偏高 → 皮膚血管擴張、排汗增加（散失更多熱量）。\n偏低 → 皮膚血管收縮、肌肉發抖（減少散失熱量、產生更多熱量）。',
        '體溫回到範圍內，調節反應也跟著減弱。'
      ]
    }
  }

  function el(tag, className, text) {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text != null) node.textContent = text
    return node
  }

  function renderCycle(host, n) {
    const current = UNITS[host.dataset.homeostasis] ? host.dataset.homeostasis : 'glucose'
    const other = current === 'glucose' ? 'temperature' : 'glucose'
    const titleId = 'hcTitle' + n
    const box = el('div', 'hc')
    box.setAttribute('role', 'region')
    box.setAttribute('aria-labelledby', titleId)

    const head = el('div', 'hc-head')
    const title = el('h3', '', '恆定的共同架構')
    title.id = titleId
    const tabs = el('div', 'hc-tabs')
    tabs.setAttribute('role', 'group')
    tabs.setAttribute('aria-label', '切換要看的例子')
    head.append(title, tabs)

    const lead = el('p', 'hc-lead', '血糖和體溫的調節，都能用同樣四個步驟說明。點上方按鈕，比較兩個單元的例子。')
    const list = el('ol', 'hc-steps')
    const examples = STEPS.map(([name, what], i) => {
      const li = el('li')
      const step = el('div', 'hc-step')
      step.append(el('span', 'hc-num', String(i + 1)), document.createTextNode(name))
      const example = el('p', 'hc-example')
      li.append(step, el('span', 'hc-what', what), example)
      list.append(li)
      return example
    })

    const show = key => {
      UNITS[key].examples.forEach((text, i) => { examples[i].textContent = text })
      for (const btn of tabs.querySelectorAll('button')) btn.setAttribute('aria-pressed', String(btn.dataset.unit === key))
    }
    for (const key of [current, other]) {
      const btn = el('button', '', UNITS[key].name + '的例子' + (key === current ? '（本單元）' : ''))
      btn.type = 'button'
      btn.dataset.unit = key
      btn.addEventListener('click', () => show(key))
      tabs.append(btn)
    }

    const loop = el('p', 'hc-loop', '↺ 回到範圍後，身體仍持續偵測：偏高就往下調、偏低就往上調。所以「恆定」不是固定不動，而是在一定範圍內不斷上下微調。')
    const link = el('a', 'hc-link', `用同一套架構看「${UNITS[other].title}」→`)
    link.href = UNITS[other].href

    box.append(head, lead, list, loop, link)
    host.replaceChildren(box)
    show(current)
  }

  function init() {
    wireFontButtons()
    document.querySelectorAll('[data-homeostasis]').forEach(renderCycle)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
  else init()
})()
