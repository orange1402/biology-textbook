import {watch, login, logout, read, write, selfPath, now, explain} from '../shared/cloud.js?v=0.4.1'

const unit = '7a-temperature'
const version = '0.1'
const $ = id => document.getElementById(id)

// 讀取舊檔前先檢查版本與模型輸入，遇到不相容的紀錄就保留原件。
function compatible(d) {
  const curve = line => Array.isArray(line) && line.length === 5 && line[0] === 37 &&
    line.every(n => Number.isFinite(n) && n >= 35 && n <= 40)
  const codes = values => Array.isArray(values) && values.length === 4 &&
    values.every(code => typeof code === 'string' && /^(?:[0-3](?:,[0-3]){0,3})?$/.test(code))
  return d.unit_id === unit && d.version === version && Number.isSafeInteger(d.revision) && d.revision > 0 &&
    Number.isInteger(d.section) && d.section >= 1 && d.section <= 6 && d.attempts &&
    Object.values(d.attempts).every(a => Array.isArray(a) && a.length <= 3) &&
    Array.isArray(d.budget?.observed) && curve(d.curve?.current) &&
    [d.curve.first,d.curve.last].every(line => line === null || curve(line)) &&
    [0,1,2].includes(d.rules?.effect) && /^[012]{6}$/.test(d.rules.current) &&
    [d.rules.first,d.rules.last].every(code => code === null || /^[12]{6}$/.test(code)) &&
    codes(d.quiz?.first) && codes(d.quiz.last) && codes(d.quiz.current) && Array.isArray(d.quiz.submitted) &&
    ['shifts','stuck','curiosity','suggestion'].every(k => typeof d.feedback?.[k] === 'string') &&
    [0,1].includes(d.extension?.active) && Array.isArray(d.extension.phases) &&
    d.extension.phases.every(i => [0,1].includes(i))
}

export function connect(collect, restore, initial, toast) {
  const mode = new URLSearchParams(location.search)
  let user = null, revision = 0, baseline = initial, busy = true, ready = false
  let saveOnLogin = false, confirmReplace = false
  const dirty = () => JSON.stringify(collect()) !== baseline
  const session = message => $('session').textContent = message
  const notice = message => {
    $('cloudResult').textContent = message
    toast(message)
  }
  function controls(pending) {
    busy = pending
    $('headerLoginBtn').hidden = !!user
    $('headerLogoutBtn').hidden = $('cloudSaveTop').hidden = !user
    $('headerLoginBtn').disabled = $('headerLogoutBtn').disabled = pending
    $('cloudSaveTop').disabled = $('cloudSaveBtn').disabled = pending || (!!user && !ready)
    $('cloudSaveBtn').textContent = user ? '儲存個人學習紀錄' : '使用 Google 登入並儲存'
    $('retryCloud').hidden = !user || ready || pending
  }
  function choose(data) {
    const dialog = $('chooseProgress')
    $('chooseText').textContent = '雲端進度在第 ' + data.section + ' 區。載入後會取代本頁尚未儲存的作答。'
    dialog.returnValue = 'keep'
    dialog.showModal()
    return new Promise(resolve => dialog.onclose = () => resolve(dialog.returnValue))
  }
  async function start(account) {
    // Google 登出或其他分頁切換帳號時，不讓下一位學生看到上一位的紀錄。
    if (user && account?.uid !== user.uid) {
      document.querySelector('main').hidden = true
      location.reload()
      return
    }
    user = account
    ready = false
    const requested = saveOnLogin
    saveOnLogin = false
    if (!user) {
      session('可直接閱讀。登入後可儲存個人進度。')
      controls(false)
      return
    }
    controls(true)
    session('正在讀取個人體溫紀錄…')
    try {
      const data = await read(selfPath(user.uid, unit))
      if (user !== account) return
      if (data && !compatible(data)) throw Error('雲端紀錄格式不相容，已暫停儲存。')
      revision = data?.revision || 0
      confirmReplace = false
      if (data && mode.has('start')) {
        confirmReplace = true
        session('從頭學習中，原紀錄仍保留。')
        $('resume').textContent = '回到存檔'
        $('resume').hidden = false
        $('resume').onclick = () => {
          if (!dirty() || confirm('回到存檔會清除本頁尚未儲存的作答。確定要繼續嗎？')) location.href = './index.html?resume=1'
        }
      } else if (data && dirty()) {
        if (await choose(data) === 'load') {
          location.reload()
          return
        }
        confirmReplace = true
        session('已保留本頁作答，雲端紀錄未變更。')
        notice('尚未儲存。若要更新雲端紀錄，請再按一次儲存。')
      } else if (data) {
        // 原先已載入過的頁面可能有鎖定的預測，先重開乾淨的頁面再套用新版。
        if (baseline !== initial) {
          location.reload()
          return
        }
        restore(data)
        baseline = JSON.stringify(collect())
        session('已登入，已載入上次的個人紀錄。')
        $('resume').textContent = '繼續第 ' + data.section + ' 區'
        $('resume').hidden = data.section === 1
        $('resume').onclick = () => $('sec' + data.section).scrollIntoView({block:'start'})
        $('cloudResult').textContent = '已載入上次的個人紀錄。'
        const review = mode.get('resume') === 'review' && [1,2].every(n => data.quiz.submitted.includes(n))
        if (review && data.section < 5 && !$('teacherModeToggle').checked) {
          // 全展開時提交的題組仍能回顧，保留原本的解鎖區段。
          $('teacherModeToggle').click()
        }
        if (mode.has('resume') && (review || data.section > 1)) {
          // 前面區段的圖表在展開後才依寬度繪製，等高度確定再定位。
          const section = review ? 5 : data.section
          requestAnimationFrame(() => requestAnimationFrame(() => $('sec' + section).scrollIntoView({block:'start'})))
        }
      } else {
        session('已登入。按「雲端儲存」可保留個人進度。')
        $('cloudResult').textContent = ''
      }
      ready = true
      controls(false)
      if (requested && (!data || mode.has('start'))) await save()
    } catch (e) {
      ready = false
      session('個人紀錄讀取失敗，已暫停雲端儲存。')
      notice(explain(e) + ' 可先下載本頁紀錄。')
      controls(false)
    }
  }
  async function signin(saveAfter) {
    if (busy) return
    saveOnLogin = saveAfter
    controls(true)
    try {
      await login()
    } catch (e) {
      saveOnLogin = false
      const message = e.code === 'auth/unauthorized-domain' ? '這個網址尚未開放 Google 登入。' : explain(e)
      session(message)
      notice(message)
      controls(false)
    }
  }
  async function save() {
    if (busy) return
    if (!user) return signin(true)
    if (!ready) return
    if (!navigator.onLine) return notice('目前離線，請先下載紀錄，連線後再儲存。')
    if (confirmReplace && !confirm('要用本頁作答取代帳號原有的體溫紀錄嗎？')) return
    const work = collect()
    const path = selfPath(user.uid, unit)
    controls(true)
    session('正在儲存個人紀錄…')
    $('cloudResult').textContent = '正在儲存…'
    try {
      await write(path, {...work,unit_id:unit,version,revision:revision+1,savedAt:now()})
      revision++
      confirmReplace = false
      if (mode.has('start')) {
        mode.delete('start')
        history.replaceState(null, '', location.pathname)
      }
      baseline = JSON.stringify(work)
      $('resume').hidden = true
      const message = dirty() ? '已儲存，但剛才的新變更仍需再存一次。' :
        '已儲存個人紀錄　' + new Date().toLocaleTimeString('zh-TW')
      session(message)
      notice(message)
    } catch (e) {
      let message = '未能儲存。' + explain(e)
      if (e.code === 'permission-denied') {
        ready = false
        message = '無法寫入體溫紀錄，請確認已開放個人存檔。'
        try {
          const latest = await read(path)
          if (latest && latest.revision !== revision) message = '其他裝置已更新進度。請按「重試」選擇要保留的紀錄。'
        } catch {}
      }
      session(message)
      notice(message + ' 可先下載本頁紀錄。')
    } finally {
      controls(false)
    }
  }
  $('headerLoginBtn').onclick = () => signin(false)
  $('headerLogoutBtn').onclick = async () => {
    if (dirty() && !confirm('本頁還有未儲存的作答。登出會清除這些作答，確定登出嗎？')) return
    controls(true)
    try { await logout() }
    catch (e) { notice(explain(e)); controls(false) }
  }
  $('cloudSaveBtn').onclick = $('cloudSaveTop').onclick = save
  $('retryCloud').onclick = () => start(user)
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })
  watch(start)
}
