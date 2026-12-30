(() => {
  const {units, terms, comparison} = biologyCatalog
  const home = document.body.dataset.page === 'home'
  const $ = id => document.getElementById(id)
  const el = (tag, cls, text) => {
    const node = document.createElement(tag)
    if (cls) node.className = cls
    if (text) node.textContent = text
    return node
  }
  function link(href, label, cls) {
    const a = el('a', cls, label)
    a.href = href
    return a
  }
  const lesson = unit => './' + unit + (location.protocol === 'file:' ? '/index.html' : '/')
  const glossary = word => './glossary.html#q=' + encodeURIComponent(word)
  const normalize = s => s.normalize('NFKC').replace(/\s/g, '').toLowerCase()
  const search = $('search')
  const initials = [...new Set(terms.map(t => t.initial))]
  let initial = ''
  function loadSearch() {
    const params = new URLSearchParams(location.hash.slice(1))
    search.value = (params.get('q') || '').slice(0, 60)
    initial = !home && !search.value && initials.includes(params.get('initial')) ? params.get('initial') : ''
    render()
  }

  const cards = new Map()
  let selected = null
  function unitCard(key) {
    const unit = units[key]
    const card = el('article', 'lesson ' + key)
    const topic = el('div', 'topic')
    const badge = el('span', 'status')
    badge.setAttribute('role','status')
    topic.append(el('h2', '', unit.title), badge)
    const footer = el('div', 'lesson-footer')
    const info = el('div', 'position')
    const enter = link(lesson(key), '進入學習', 'primary arrow')
    footer.append(info, enter)
    card.append(topic, el('p', 'question', unit.question), footer)
    cards.set(key, {card, badge, info, enter, words: normalize(unit.title + unit.question)})
    $('lessons').append(card)
  }

  function setProgress(key, progress) {
    const item = cards.get(key)
    const {state, label = '', detail = '', action, query = '', time} = progress
    item.progress = progress
    item.card.dataset.state = state
    item.badge.textContent = label
    item.badge.hidden = !label
    item.info.textContent = detail
    if (Number.isFinite(time)) {
      item.info.append(el('small', 'saved', '上次儲存 ' + new Date(time).toLocaleDateString('zh-TW')))
    }
    item.info.hidden = !detail && !Number.isFinite(time)
    item.enter.href = lesson(key) + query
    item.enter.textContent = action
    item.enter.setAttribute('aria-label', action + '，' + units[key].title)
    if (key === selected) showDetail()
  }

  function showDetail() {
    const box = $('skyDetail')
    const text = el('div')
    box.replaceChildren(text)
    $('concepts').hidden = !!selected
    if (!selected) {
      text.append(el('div', 'sky-label', '跨單元問題'), el('p', '', comparison.question))
      return
    }
    const {enter,progress} = cards.get(selected)
    const {label,detail,section,action} = progress
    const unit = units[selected]
    text.append(el('div', 'sky-label', [unit.title,label,detail].filter(Boolean).join(' · ')),
      el('p','', unit.prompts[section] || unit.question))
    const go = link(enter.href, action, 'sky-action arrow')
    go.setAttribute('aria-label', enter.getAttribute('aria-label'))
    box.append(go)
  }

  function selectStar(key) {
    selected = key
    for (const [id, item] of cards) {
      item.card.classList.toggle('selected', id === key)
    }
    for (const button of $('sky').children) {
      button.setAttribute('aria-pressed', String(button.value === (key || '')))
    }
    showDetail()
  }

  function buildSky() {
    const sky = $('sky')
    const star = key => {
      const button = el('button', 'star ' + key)
      button.value = key
      button.setAttribute('aria-controls','skyDetail')
      const light = el('span', 'glow')
      light.setAttribute('aria-hidden','true')
      button.append(light, el('span','star-title',units[key].title))
      button.onclick = () => selectStar(key)
      return button
    }
    const compare = el('button', 'compare')
    compare.append(el('span','','比較'))
    compare.setAttribute('aria-label','比較兩個單元，查看共同概念')
    compare.setAttribute('aria-controls','skyDetail concepts')
    compare.onclick = () => {
      const open = !!selected || !$('concepts').open
      selectStar(null)
      $('concepts').open = open
    }
    const [left,right] = comparison.pair
    sky.append(star(left),compare,star(right))
    const panel = $('concepts').querySelector('.connections')
    if (Array.isArray(comparison.matrix) && comparison.matrix.length) {
      const wrap = el('div', 'compare-wrap')
      const tbl = el('table', 'compare-table')
      const head = el('thead')
      const htr = el('tr')
      for (const title of ['比較面向', units[left].title, units[right].title]) htr.append(el('th', '', title))
      head.append(htr)
      const body = el('tbody')
      for (const [aspect, a, b] of comparison.matrix) {
        const tr = el('tr')
        tr.append(el('th', '', aspect), el('td', '', a), el('td', '', b))
        body.append(tr)
      }
      tbl.append(head, body)
      wrap.append(tbl)
      panel.append(wrap)
    }
    for (const [name, question] of comparison.related) {
      const a = link(glossary(name), '', 'connection arrow')
      a.append(el('strong', '', name), el('span', '', question))
      panel.append(a)
    }
    const summary = $('concepts').querySelector('summary')
    const syncExpanded = () => summary.setAttribute('aria-expanded', String($('concepts').open))
    $('concepts').addEventListener('toggle', syncExpanded)
    syncExpanded()
    selectStar(null)
  }

  function termRow(term, open) {
    const row = el('details', 'term')
    row.open = open
    const summary = el('summary')
    summary.append(el('strong', '', term.name))
    if (term.alias) summary.append(el('span', 'alias', term.alias))
    row.append(summary)
    const uses = el('div', 'uses')
    row.append(uses)
    function fill() {
      if (uses.childElementCount) return
      if (term.brief) uses.append(el('p', 'brief', term.brief))
      for (const [key, unit] of Object.entries(units)) {
        const list = term.uses.filter(use => use.unit === key)
        if (!list.length) continue
        const group = el('div', 'use ' + key)
        const title = el('div', 'unit-title')
        const start = link(lesson(key) + '?start=1', '從頭學習', 'arrow')
        start.setAttribute('aria-label', '從頭學習，' + unit.title)
        title.append(el('h3', '', unit.title), start)
        group.append(title)
        for (const {section, question, at} of list) {
          const place = el('div', 'place')
          const label = section === 'extension' ? '選讀' : '第 ' + section + ' 區'
          const query = new URLSearchParams({read:section, word:term.name})
          if (at) query.set('at', at)
          const jump = link(lesson(key) + '?' + query, '直接查閱' + label, 'jump')
          jump.setAttribute('aria-label', unit.title + '，直接查閱' + label)
          place.append(el('p', '', question), jump)
          group.append(place)
        }
        uses.append(group)
      }
    }
    if (open) fill()
    row.ontoggle = () => { if (row.open) fill() }
    return row
  }

  const guest = {state:'guest', label:'', detail:'', action:'開始學習', section:1}
  const unavailable = {state:'unavailable', label:'紀錄暫時無法讀取', detail:'可直接閱讀', action:'進入學習'}

  // 探索工具搜尋索引（納入首頁搜尋，並支援人體 3D 各系統直接對應）
  const anatomySystems = [
    {id:'digestive', name:'消化系統', words:['消化','消化系統','消化道','消化腺','口腔','咽','食道','胃','小腸','大腸','唾腺','膽囊']},
    {id:'circulation', name:'循環系統（體循環與肺循環）', words:['循環','循環系統','體循環','肺循環','血管','動脈','靜脈']},
    {id:'heart', name:'心臟構造與周邊大血管', words:['心臟','心房','心室','主動脈','肺動脈','肺靜脈','腔靜脈']},
    {id:'respiratory', name:'呼吸系統', words:['呼吸','呼吸系統','鼻腔','喉','氣管','支氣管','肺','橫膈','肋骨']},
    {id:'nervous', name:'神經系統', words:['神經','神經系統','大腦','小腦','腦幹','脊髓','膝跳反射','反射']},
    {id:'endocrine', name:'內分泌系統', words:['內分泌','內分泌系統','腦垂腺','甲狀腺','副甲狀腺','性腺','睪丸']},
    {id:'glucose', name:'血糖的恆定調節', words:['血糖調節','胰島','胰臟','腎上腺','肝臟']},
    {id:'water', name:'水分的恆定調節', words:['水分','排泄','泌尿','腎臟','輸尿管','膀胱','尿素']}
  ]
  const toolSpecs = {
    anatomy: {
      baseHref: './anatomy/' + (location.protocol === 'file:' ? 'index.html' : ''),
      baseAction: '進入探索',
      words: ['人體3d','人體 3d','3d','構造','相對構造','器官','解剖','模型']
    },
    microscope: {
      baseHref: 'https://orange1402.github.io/microscope/',
      baseAction: '進入探索',
      words: ['顯微鏡','複式顯微鏡','目鏡','物鏡','倍率','對焦','載物台','玻片','洋蔥','洋蔥表皮','口腔上皮','細胞','字母e','實驗模擬']
    },
    desert: {
      baseHref: './desert/' + (location.protocol === 'file:' ? 'index.html' : ''),
      baseAction: '開始挑戰',
      words: ['沙漠','沙漠生存三日','沙漠生存','沙鼠','蜥蜴','體溫','寒流','熱浪','內溫','外溫','內溫動物','外溫動物','策略','遊戲','模擬']
    }
  }
  const toolCards = new Map()
  if (home) {
    for (const key of Object.keys(units)) {
      unitCard(key)
      setProgress(key,guest)
    }
    for (const card of document.querySelectorAll('#arcade .arcade-card[data-tool]')) {
      const id = card.dataset.tool
      const spec = toolSpecs[id]
      if (!spec) continue
      toolCards.set(id, {
        card,
        spec,
        link: card.querySelector('a.primary'),
        hint: card.querySelector('.arcade-system-hint'),
        words: spec.words.map(normalize)
      })
    }
    buildSky()
  } else {
    for (const value of ['', ...initials]) {
      const button = el('button', '', value || '全部')
      button.value = value
      button.onclick = () => {
        search.value = ''
        initial = value
        render()
      }
      $('initials').append(button)
    }
    const initialsToggle = $('initialsToggle')
    if (initialsToggle) {
      initialsToggle.onclick = () => {
        const open = $('initials').hidden
        $('initials').hidden = !open
        initialsToggle.setAttribute('aria-expanded', String(open))
        initialsToggle.textContent = open ? '收合注音表' : '依注音查找'
      }
    }
  }

  function render() {
    const q = normalize(search.value)
    const filter = q ? 'q=' + encodeURIComponent(search.value.trim()) : initial ? 'initial=' + encodeURIComponent(initial) : ''
    history.replaceState(null, '', location.pathname + location.search + (filter ? '#' + filter : ''))
    let visibleUnits = 0
    for (const {card, words} of cards.values()) {
      card.hidden = !words.includes(q)
      if (!card.hidden) visibleUnits++
    }
    let visibleTools = 0
    if (home) {
      $('constellation').hidden = !!q
      for (const [id, item] of toolCards) {
        let matched = !q || item.words.some(w => w.includes(q) || q.includes(w))
        let matchedSys = null
        if (id === 'anatomy' && q) {
          matchedSys = anatomySystems.find(s => s.words.some(w => {
            const nw = normalize(w)
            return nw.includes(q) || q.includes(nw)
          })) || null
          if (matchedSys) matched = true
        }
        item.card.hidden = !matched
        if (matched) visibleTools++
        if (id === 'anatomy' && item.link) {
          if (matchedSys) {
            item.link.href = item.spec.baseHref + '?system=' + encodeURIComponent(matchedSys.id)
            item.link.textContent = '前往' + matchedSys.name.split('（')[0]
            if (item.hint) {
              item.hint.textContent = '直接開啟：' + matchedSys.name
              item.hint.hidden = false
            }
          } else {
            item.link.href = item.spec.baseHref
            item.link.textContent = item.spec.baseAction
            if (item.hint) {
              item.hint.textContent = ''
              item.hint.hidden = true
            }
          }
        }
      }
      if ($('arcade')) $('arcade').hidden = visibleTools === 0
    } else {
      for (const b of $('initials').children) b.setAttribute('aria-pressed', String(b.value === initial))
      const initialsToggle = $('initialsToggle')
      if (initialsToggle) {
        if (q) {
          initialsToggle.hidden = false
          $('initials').hidden = true
          initialsToggle.setAttribute('aria-expanded', 'false')
          initialsToggle.textContent = '依注音查找'
        } else {
          initialsToggle.hidden = true
          $('initials').hidden = false
        }
      }
    }
    const out = $('matches')
    out.replaceChildren()
    out.hidden = home && !q
    if (out.hidden) return
    const found = terms.filter(t => (!initial || t.initial === initial) &&
      (!q || t.initial === q || t.searchWords.some(word => normalize(word).includes(q))))
    const exact = t => t.searchWords.some(word => normalize(word) === q)
    if (q) found.sort((a, b) => Number(exact(b)) - Number(exact(a)))
    if (q || initial) {
      const status = el('p', 'count')
      status.setAttribute('role', 'status')
      if (found.length || visibleUnits || visibleTools) {
        status.textContent = [
          visibleUnits && visibleUnits + ' 個單元',
          visibleTools && visibleTools + ' 項探索工具',
          found.length && found.length + ' 個詞彙'
        ].filter(Boolean).join(' · ')
      } else {
        status.textContent = '找不到相符的' + (home ? '單元、工具或' : '') + '詞彙。'
        const clear = el('button', 'clear', '清除搜尋')
        clear.onclick = () => { search.value = ''; render(); search.focus() }
        status.append(clear)
      }
      out.append(status)
    }
    let last, group
    for (const term of found) {
      const name = q ? '' : term.initial
      if (name !== last) {
        last = name
        group = el('div', 'term-group')
        if (name) group.append(el('h2', 'initial', name))
        out.append(group)
      }
      group.append(termRow(term, !!q && (exact(term) || found.length === 1)))
    }
  }
  search.oninput = () => { initial = ''; render() }
  window.addEventListener('hashchange', loadSearch)
  loadSearch()

  // 只讀取已儲存的進度。提交題組和答對題目分開判斷。
  async function readProgress(api, uid, key, roster) {
    const unit = units[key]
    let data
    if (roster) data = (await api.read(api.answers(roster.school, roster.group, unit.id) + '/' + uid))?.work
    const personalOnly = roster && !data
    data ??= await api.read(api.selfPath(uid, unit.id))
    if (!data) return {...guest, state:'empty', label:'尚無紀錄'}
    if (data.unit_id && data.unit_id !== unit.id) return unavailable
    const time = data.savedAt?.toMillis?.() ?? Date.parse(data.updated_at)
    if (personalOnly) {
      return {state:'offer', label:'有自學紀錄', detail:'尚未提交班級作答', action:'查看紀錄', time}
    }
    let count, section, detail
    if (key === 'temperature') {
      if (!Number.isInteger(data.section) || data.section < 1 || data.section > 6 ||
          !Array.isArray(data.quiz?.submitted)) return unavailable
      count = [1,2].filter(n => data.quiz.submitted.includes(n)).length
      section = data.section
      detail = '上次存到第 ' + section + ' 區'
    } else {
      const answers = data.verification_answers
      count = [answers?.q1, answers?.q2].filter(q => q?.answered === true).length
      const predicted = Array.isArray(data.prediction) && data.prediction.length === 5 && data.prediction.every(Number.isFinite)
      section = count ? 5 : predicted ? 2 : 1
      detail = predicted ? '已儲存預測曲線' : '已儲存個人紀錄'
    }
    if (count === 2) {
      return {state:'submitted', label:'題組已提交', detail:roster ? '第 5 區 · 班級作答' : '第 5 區 · 驗證題組',
        action:'回顧作答', section:5, query:'?resume=review', time}
    }
    if (count === 1) detail = '已提交 1／2 組題目'
    return {state:'working', label:'進行中', detail, action:'繼續學習', section, query:'?resume=1', time}
  }
  async function account() {
    const api = await import('./cloud.js?v=0.4.1')
    const button = el('button', 'login')
    button.disabled = true
    $('account').replaceChildren(button)
    let generation = 0
    api.watch(async user => {
      const token = ++generation
      button.disabled = false
      button.textContent = user ? '登出' : '登入'
      button.setAttribute('aria-label', user ? '登出' : '使用 Google 登入')
      button.classList.toggle('login', !user)
      $('notice').textContent = ''
      button.onclick = async () => {
        button.disabled = true
        try { await (user ? api.logout() : api.login()) }
        catch (e) { $('notice').textContent = api.explain(e); button.disabled = false }
      }
      if (!home) return
      for (const key of cards.keys()) {
        setProgress(key, user ? {state:'loading', label:'讀取中', detail:'正在讀取紀錄', action:'進入學習'} : guest)
      }
      if (!user) return
      let roster = null
      try {
        if (await api.ready()) roster = await api.read(api.memberPath(api.year(), user.uid))
      } catch {}
      if (token !== generation) return
      for (const key of cards.keys()) {
        readProgress(api, user.uid, key, roster).catch(() => unavailable).then(progress => {
          if (token === generation) setProgress(key, progress)
        })
      }
    })
    window.addEventListener('pageshow', e => { if (e.persisted) location.reload() })
  }
  if (location.protocol !== 'file:') account().catch(() => {
    $('notice').textContent = '登入服務暫時無法連線。仍可查閱詞彙與學習單元。'
  })
})()
