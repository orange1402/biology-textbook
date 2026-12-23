(() => {
  const {units, terms, related} = biologyCatalog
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
  const params = new URLSearchParams(location.hash.slice(1))
  search.value = (params.get('q') || '').slice(0, 60)
  const initials = [...new Set(terms.map(t => t.initial))]
  let initial = !home && !search.value && initials.includes(params.get('initial')) ? params.get('initial') : ''

  function unitCard(key, index) {
    const unit = units[key]
    const card = el('article', 'lesson ' + key)
    const num = el('span', 'number', String(index + 1).padStart(2,'0'))
    num.setAttribute('aria-hidden','true')
    const topic = el('div', 'topic')
    topic.append(el('h2', '', unit.title), el('p', '', unit.question))
    const enter = link(lesson(key), '進入學習', 'primary arrow')
    enter.setAttribute('aria-label', '進入學習，' + unit.title)
    const detail = el('details', 'related')
    detail.append(el('summary', '', '相關概念'))
    const links = el('div', 'connections')
    const neighbours = new Set()
    for (const [name, question] of related) {
      const term = terms.find(t => t.name === name)
      if (!term?.uses.some(use => use.unit === key)) continue
      for (const use of term.uses) if (use.unit !== key) neighbours.add(use.unit)
      const a = link(glossary(name), '', 'connection arrow')
      a.append(el('strong', '', name), el('span', '', question))
      links.append(a)
    }
    for (const other of neighbours) links.append(link(lesson(other), '相關單元　' + units[other].title, 'sibling arrow'))
    detail.append(links)
    card.append(num, topic, enter, detail)
    return card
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

  const cards = []
  if (home) {
    Object.keys(units).forEach((key, i) => {
      const card = unitCard(key, i)
      cards.push([card, normalize(units[key].title + units[key].question)])
      $('lessons').append(card)
    })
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
  }

  function render() {
    const q = normalize(search.value)
    const filter = q ? 'q=' + encodeURIComponent(search.value.trim()) : initial ? 'initial=' + encodeURIComponent(initial) : ''
    history.replaceState(null, '', location.pathname + location.search + (filter ? '#' + filter : ''))
    let visibleUnits = 0
    for (const [card, words] of cards) {
      card.hidden = !words.includes(q)
      if (!card.hidden) visibleUnits++
    }
    if (home) $('recent').hidden = !!q || !$('recent').childElementCount
    else for (const b of $('initials').children) b.setAttribute('aria-pressed', String(b.value === initial))
    const out = $('matches')
    out.replaceChildren()
    out.hidden = home && !q
    if (out.hidden) return
    const found = terms.filter(t => (!initial || t.initial === initial) &&
      (!q || t.initial === q || [t.name, t.alias].some(word => word && normalize(word).includes(q))))
    const exact = t => [t.name, t.alias].some(word => word && normalize(word) === q)
    if (q) found.sort((a, b) => Number(exact(b)) - Number(exact(a)))
    if (q || initial) {
      const status = el('p', 'count')
      status.setAttribute('role', 'status')
      if (found.length || visibleUnits) {
        status.textContent = [visibleUnits && visibleUnits + ' 個單元', found.length && found.length + ' 個詞彙'].filter(Boolean).join(' · ')
      } else {
        status.textContent = '找不到相符的' + (home ? '單元或' : '') + '詞彙。'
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
  render()

  // 和血糖學生頁選用相同的學年度、班級與個人紀錄。首頁不建立或更新存檔。
  async function latestRecord(api, uid, key) {
    const unit = units[key]
    let data, source = '個人紀錄'
    if (key === 'glucose' && await api.ready()) {
      const roster = await api.read(api.memberPath(api.year(), uid))
      if (roster) {
        data = (await api.read(api.answers(roster.school, roster.group, unit.id) + '/' + uid))?.work
        source = data ? '班級紀錄' : '可沿用的自學紀錄'
      }
    }
    data ??= await api.read(api.selfPath(uid, unit.id))
    if (!data || (data.unit_id && data.unit_id !== unit.id)) return
    const time = data.savedAt?.toMillis?.() ?? Date.parse(data.updated_at)
    if (!Number.isFinite(time)) return
    if (key === 'temperature' && Number.isInteger(data.section) && data.section >= 1 && data.section <= 6) {
      source = '第 ' + data.section + ' 區'
    }
    return {key, source, time}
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
      button.textContent = user ? '登出' : 'Google 登入'
      button.classList.toggle('login', !user)
      $('notice').textContent = ''
      button.onclick = async () => {
        button.disabled = true
        try { await (user ? api.logout() : api.login()) }
        catch (e) { $('notice').textContent = api.explain(e); button.disabled = false }
      }
      if (!home) return
      const recent = $('recent')
      recent.hidden = true
      recent.replaceChildren()
      if (!user) return
      const records = await Promise.allSettled(Object.keys(units).map(key => latestRecord(api, user.uid, key)))
      if (token !== generation) return
      if (records.some(r => r.status === 'rejected')) $('notice').textContent = '部分學習紀錄暫時無法讀取，仍可進入單元。'
      const latest = records.map(r => r.value).filter(Boolean).sort((a,b) => b.time - a.time)[0]
      if (!latest) return
      const {key, source, time} = latest
      const info = el('div')
      info.append(el('span', 'last', '最近儲存　' + new Date(time).toLocaleDateString('zh-TW')),
        el('strong', '', units[key].title + ' · ' + source))
      recent.append(info, link(lesson(key) + '?resume=1', '繼續學習', 'arrow'))
      recent.hidden = !!normalize(search.value)
    })
    window.addEventListener('pageshow', e => { if (e.persisted) location.reload() })
  }
  if (location.protocol !== 'file:') account().catch(() => {
    $('notice').textContent = '登入服務暫時無法連線。仍可查閱詞彙與學習單元。'
  })
})()
