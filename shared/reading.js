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
    body>header,body>header+div,main>:not(.reading-section),main .next,
    #s5UnlockWrap,button[onclick^="unlockSection"],
    #sec6>:not(#extraQuestions){display:none!important}
    main>.reading-section{margin-top:0!important}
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
  if (section === 'sec3' && $('effects') && ['肌肉收縮','發抖','肌肉'].includes(word)) {
    $('effects').querySelectorAll('button')[2].click()
  }
  if (section === 'extension' && ['退燒','血管擴張'].includes(word)) {
    $('phases').querySelectorAll('button')[1].click()
  }
  const anchor = $(params.get('at'))
  if (anchor && target.contains(anchor)) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.scrollBy(0, anchor.getBoundingClientRect().top - bar.offsetHeight - 12)
    }))
  }
})()
