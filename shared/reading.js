// 查閱使用單元原有的展開功能。兩個學生頁在此模式下都不載入 student.js。
(() => {
  const params = new URLSearchParams(location.search)
  if (!params.has('read')) return
  const $ = id => document.getElementById(id)
  const requested = params.get('read')
  let section = 'sec1'
  if (requested === 'extension' && $('extension')) section = 'extension'
  if (/^[1-5]$/.test(requested) || (requested === '6' && $('extraQuestions'))) section = 'sec' + requested
  const target = $(section)
  const word = (params.get('word') || '').slice(0, 60)
  const heading = document.querySelector('header h1').firstChild.textContent.trim()
  const label = section === 'extension' ? '選讀' : '第 ' + section.slice(-1) + ' 區'
  document.title = heading + ' · ' + label + '｜查閱模式'

  const style = document.createElement('style')
  style.textContent = `
    html{scroll-behavior:auto}
    body>header,body>header+div,body>footer,main>:not(.reading-section),main .next,
    #sectionNav,#s5UnlockWrap,button[onclick^="unlockSection"],
    #sec6>:not(#extraQuestions){display:none!important}
    main>.reading-section{margin-top:0!important}
    mark.reading-hit{background:#fef08a;color:#0f172a;padding:0 2px;border-radius:4px}
    #readingBar{position:sticky;top:0;z-index:50;border-bottom:1px solid #dae5ed;background:white;color:#243e56;font-size:14px;line-height:1.55}
    #readingBar>div{display:flex;align-items:center;gap:18px;margin:auto;max-width:896px;padding:10px 16px}
    #readingBar a{font-weight:600;text-decoration:none;color:#036ca6;white-space:nowrap}
    #readingBar a:hover{text-decoration:underline}
    #readingBar a:last-child{padding:6px 12px;border-radius:8px;background:#e8f4fc}
    #readingBar h1{font-size:15px;color:inherit;font-weight:600;margin:0 auto 0 0}
    #readingBar span{font-size:13px;color:#536577}
    @media(max-width:680px){
      #readingBar>div{flex-wrap:wrap;gap:6px 14px;padding:8px 12px}
      #readingBar a:last-child{margin-left:auto;padding:4px 9px}
      #readingBar h1{order:1;font-size:13px;flex-basis:47%}
      #readingBar span{order:2;font-size:12px}
    }`
  document.head.append(style)
  const bar = document.createElement('nav')
  bar.id = 'readingBar'
  bar.setAttribute('aria-label', '查閱模式')
  bar.innerHTML = `<div><a href="../index.html">← 首頁</a><a href="../glossary.html">科學詞彙索引</a>
    <h1></h1><span>查閱模式 · 不存檔</span><a href="./index.html?start=1">從頭學習</a></div>`
  bar.querySelector('h1').textContent = heading + ' · ' + label
  if (word) bar.querySelectorAll('a')[1].href += '#q=' + encodeURIComponent(word)
  document.body.prepend(bar)
  target.classList.add('reading-section')
  if (section === 'sec6') $('extraQuestions').querySelector('h3').textContent = '長出下一個問題'
  const toggle = $('teacherModeToggle')
  toggle.checked = true
  toggle.dispatchEvent(new Event('change'))
  if (section === 'sec3' && $('effects')) {
    if (['皮膚的血流量','皮膚血流','皮膚血流量','血管擴張','血管收縮'].includes(word)) $('effects').querySelectorAll('button')[0].click()
    else if (['排汗','排汗量'].includes(word)) $('effects').querySelectorAll('button')[1].click()
    else if (['肌肉收縮','發抖','肌肉'].includes(word)) $('effects').querySelectorAll('button')[2].click()
  }
  if (section === 'extension' && ['退燒','血管擴張'].includes(word)) {
    $('phases').querySelectorAll('button')[1].click()
  }

  const termVariants = {
    '產生熱量': ['產生的熱量', '產生更多熱量', '產生熱量'],
    '散失熱量': ['散失的熱量', '散失更多熱量', '散失熱量'],
    '皮膚的血流量': ['皮膚的血流量', '皮膚血流量', '皮膚血流'],
    '呼吸作用': ['細胞呼吸作用', '呼吸作用'],
    '肌肉收縮': ['肌肉反覆收縮', '肌肉收縮'],
    '排汗': ['排汗量', '排汗']
  }

  function highlightWord(root, term) {
    if (!term) return []
    const patterns = [...new Set(termVariants[term] || [term])].sort((a, b) => b.length - a.length)
    const regex = new RegExp(patterns.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g')
    const skip = new Set(['SCRIPT','STYLE','NOSCRIPT','TEXTAREA','INPUT','SELECT','OPTION','SVG','CANVAS','MARK'])
    const nodes = []
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement
      if (!parent || skip.has(parent.tagName)) continue
      if (parent.closest('[hidden],.hidden,.hidden-section')) continue
      if (node.nodeValue && regex.test(node.nodeValue)) {
        regex.lastIndex = 0
        nodes.push(node)
      }
    }
    const hits = []
    for (const node of nodes) {
      const text = node.nodeValue
      const frag = document.createDocumentFragment()
      let last = 0
      regex.lastIndex = 0
      for (let m = regex.exec(text); m; m = regex.exec(text)) {
        if (m.index > last) frag.append(document.createTextNode(text.slice(last, m.index)))
        const mark = document.createElement('mark')
        mark.className = 'reading-hit'
        mark.textContent = m[0]
        frag.append(mark)
        hits.push(mark)
        last = m.index + m[0].length
      }
      if (last < text.length) frag.append(document.createTextNode(text.slice(last)))
      node.replaceWith(frag)
    }
    return hits
  }

  const hits = highlightWord(target, word)
  const anchor = $(params.get('at'))
  const scrollTarget = (anchor && target.contains(anchor)) ? anchor : hits[0]
  if (scrollTarget) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const rect = scrollTarget.getBoundingClientRect()
      if (rect.width || rect.height) {
        window.scrollBy(0, rect.top - bar.offsetHeight - 16)
      }
    }))
  }
})()
