import {
  watch, login, logout, read, write, now, year, ready as classReady,
  memberPath, invitePath, answers, selfPath, enroll, createClassWork, explain
} from '../shared/cloud.js?v=0.4.1'

const unit = '7a-temperature'
const version = '0.1'
const $ = id => document.getElementById(id)

const shiftLabels = [
  '棉被本身不會持續產生熱量',
  '流很多汗，體溫仍可能上升',
  '青蛙的體溫接近室溫，細胞仍會產生熱量',
  '外溫動物的體溫可能比內溫動物高',
  '維持體溫需要消耗養分',
  '跟我原本想的差不多'
]
const stuckLabels = [
  '區塊一　熱量收支',
  '區塊二　曲線與流汗',
  '區塊三　調節規則',
  '區塊四　動物與能量',
  '區塊五　換個情境',
  '都很順暢'
]
const quizLabels = [
  ['甲', '乙', '兩者都是', '無法依資料推論'],
  ['需要吸收更多外界的熱', '需要增加呼吸作用來補回散失的熱', '體溫降低，使細胞消耗更多氧氣', '低溫使甲停止產生熱量'],
  ['甲', '乙', '兩者都會', '兩者都不會'],
  ['乙排出的汗比較多，因此散失的熱量也比較多', '甲產生的熱量與散失的熱量相等', '乙每分鐘有 30 單位的熱累積在體內', '只看排汗量，無法判斷身體實際散失的熱量']
]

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
    [d.curve.first, d.curve.last].every(line => line === null || curve(line)) &&
    [0, 1, 2].includes(d.rules?.effect) && /^[012]{6}$/.test(d.rules.current) &&
    [d.rules.first, d.rules.last].every(code => code === null || /^[12]{6}$/.test(code)) &&
    codes(d.quiz?.first) && codes(d.quiz.last) && codes(d.quiz.current) && Array.isArray(d.quiz.submitted) &&
    ['shifts', 'stuck', 'curiosity', 'suggestion'].every(k => typeof d.feedback?.[k] === 'string') &&
    [0, 1].includes(d.extension?.active) && Array.isArray(d.extension.phases) &&
    d.extension.phases.every(i => [0, 1].includes(i))
}

function complete(work) {
  const s = work?.quiz?.submitted
  return Array.isArray(s) && s.includes(1) && s.includes(2)
}

function decodeList(code, labels) {
  if (!code) return ''
  return code.split(',').map(i => labels[Number(i)]).filter(Boolean).join('、')
}

function hasProgress(d) {
  return d.section > 1 || !!d.curve.first || !!d.rules.first || d.quiz.submitted.length > 0 ||
    !!d.feedback.shifts || !!d.feedback.stuck || !!d.feedback.curiosity.trim() || !!d.feedback.suggestion.trim()
}

function cleanURL() {
  history.replaceState(null, '', location.pathname)
}

function stripMeta(source) {
  return {
    section: source.section,
    attempts: structuredClone(source.attempts),
    budget: structuredClone(source.budget),
    curve: structuredClone(source.curve),
    rules: structuredClone(source.rules),
    quiz: structuredClone(source.quiz),
    feedback: structuredClone(source.feedback),
    extension: structuredClone(source.extension)
  }
}

export function connect(collect, restore, initial, toast) {
  const mode = new URLSearchParams(location.search)
  const token = new URLSearchParams(location.hash.slice(1)).get('join')
  let user = null, revision = 0, baseline = initial, busy = true, ready = false
  let saveOnLogin = false, confirmReplace = false
  let roster = null, invitation = null, target = null, classSaved = false, personal = null

  const dirty = () => JSON.stringify(collect()) !== baseline
  const session = message => $('session').textContent = message
  const notice = message => {
    $('cloudResult').textContent = message
    toast(message)
  }
  const reuseStatus = (message, error = false) => {
    $('reuseStatus').textContent = message
    $('reuseStatus').dataset.error = String(error)
  }
  function closeOffer() {
    $('reusePanel').hidden = $('showReuse').hidden = true
    $('reusePreview').textContent = ''
    $('reuseDetails').open = false
    personal = null
  }
  function syncClassHint() {
    const box = $('s5ClassSubmitNotice')
    if (!box) return
    if (!roster) { box.hidden = true; return }
    const done = complete(collect())
    if (classSaved && dirty()) {
      box.hidden = false
      box.textContent = '有新修改，尚未重新繳交。請到第 6 區按「繳交班級作答」。'
    } else if (done && !classSaved) {
      box.hidden = false
      box.textContent = '兩組都已檢查，尚未繳交。前往第 6 區繳交。'
    } else {
      box.hidden = true
    }
  }
  function controls(pending) {
    busy = pending
    $('headerLoginBtn').hidden = !!user
    $('headerLogoutBtn').hidden = $('cloudSaveTop').hidden = !user
    $('headerLoginBtn').disabled = $('headerLogoutBtn').disabled = pending
    $('cloudSaveTop').disabled = $('cloudSaveBtn').disabled = pending || (!!user && !ready)
    $('cloudSaveBtn').textContent = !user ? '使用 Google 登入並儲存' : roster ? '繳交班級作答' : '儲存個人進度'
    $('cloudSaveTop').textContent = roster ? '繳交班級作答' : '儲存個人進度'
    $('retryCloud').hidden = !user || ready || pending || !$('enroll').hidden
    for (const id of ['reuse', 'fresh', 'includeText', 'showReuse']) {
      if ($(id)) $(id).disabled = pending
    }
    syncClassHint()
  }
  function choose(data) {
    const dialog = $('chooseProgress')
    $('chooseText').textContent = '雲端進度在第 ' + data.section + ' 區。載入後會取代本頁尚未儲存的作答。'
    dialog.returnValue = 'keep'
    dialog.showModal()
    return new Promise(resolve => dialog.onclose = () => resolve(dialog.returnValue))
  }
  function offer(source, label) {
    if (!source || !compatible(source) || !hasProgress(source)) return
    const work = stripMeta(source)
    const hasText = !!(work.feedback.curiosity.trim() || work.feedback.suggestion.trim())
    const count = work.quiz.submitted.length
    personal = work
    const dt = source.savedAt?.toDate?.()
    const when = dt && Number.isFinite(dt.getTime()) ? dt.toLocaleString('zh-TW', {dateStyle: 'short', timeStyle: 'short'}) + '　' : ''
    $('reuseMeta').textContent = when + '進度第 ' + work.section + ' 區，已完成 ' + count + ' / 2 組題目'
    $('reuseInfo').textContent = complete(work)
      ? '要將這份體溫作答、預測曲線與勾選的回饋繳交到 ' + label + ' 嗎？'
      : '可以從上次的進度繼續。檢查完兩組驗證題後，請到第 6 區按「繳交班級作答」。'
    const q = work.quiz.last
    $('reusePreview').textContent = [
      '進度　' + work.section + ' / 6 區',
      '題組 1　' + (work.quiz.submitted.includes(1) ? '1A ' + decodeList(q[0], quizLabels[0]) + '；1B ' + decodeList(q[1], quizLabels[1]) : '未完成'),
      '題組 2　' + (work.quiz.submitted.includes(2) ? '2A ' + decodeList(q[2], quizLabels[2]) + '；2B ' + decodeList(q[3], quizLabels[3]) : '未完成'),
      work.curve.first && '首次預測曲線（°C）　' + work.curve.first.join('、'),
      work.feedback.shifts && '想法修正　' + decodeList(work.feedback.shifts, shiftLabels),
      work.feedback.stuck && '教材回饋　' + decodeList(work.feedback.stuck, stuckLabels),
      work.feedback.curiosity.trim() && '提問　' + work.feedback.curiosity.trim(),
      work.feedback.suggestion.trim() && '建議　' + work.feedback.suggestion.trim()
    ].filter(Boolean).join('\n')
    $('textOption').hidden = !hasText
    $('includeText').checked = hasText
    $('reuse').textContent = complete(work) ? '沿用先前紀錄並繳交' : '載入先前紀錄，繼續作答'
    $('reusePanel').hidden = false
  }
  async function storeClassWork(work, nextRev) {
    const payload = {...work, unit_id: unit, version, revision: nextRev, savedAt: now()}
    if (!classSaved) await createClassWork(user.uid, roster, unit, payload)
    else await write(target, {seat: roster.seat, work: payload})
    classSaved = true
    revision = nextRev
    closeOffer()
  }
  $('fresh').onclick = () => {
    $('reusePanel').hidden = true
    $('showReuse').hidden = false
    reuseStatus('可以直接作答，原本的自學紀錄仍會保留。')
  }
  $('showReuse').onclick = () => {
    $('showReuse').hidden = true
    $('reusePanel').hidden = false
    reuseStatus('')
  }
  $('reuse').onclick = async () => {
    if (!personal || !user || !roster || classSaved || busy) return
    if (dirty() && !confirm('沿用會取代這個頁面尚未儲存的內容。確定要繼續嗎？')) return
    const work = structuredClone(personal)
    if (!$('includeText').checked) {
      work.feedback.curiosity = ''
      work.feedback.suggestion = ''
    }
    const done = complete(work)
    const hadEdits = baseline !== initial || dirty()
    controls(true)
    try {
      if (done) {
        reuseStatus('正在提交班級作答…')
        await storeClassWork(work, 1)
        const label = roster.number + ' 班 ' + roster.seat + ' 號'
        const message = '已繳交至 ' + label + '，自學紀錄已保留。'
        if (!hadEdits) {
          restore(work)
          baseline = JSON.stringify(collect())
        }
        reuseStatus(message)
        notice(message)
        session(roster.label + '　' + roster.year + ' 學年度　' + label + '　已鎖定，若有誤請通知老師。')
        if (hadEdits) location.reload()
      } else {
        closeOffer()
        if (hadEdits) {
          reuseStatus('本頁已有作答，請重新整理後再載入自學進度。', true)
        } else {
          restore(work)
          baseline = JSON.stringify(collect())
          const message = '已載入自學進度，尚未繳交。檢查完兩組題目後，請到第 6 區按「繳交班級作答」。'
          reuseStatus(message)
          notice(message)
          $('sec' + Math.min(5, Math.max(work.section, 1))).scrollIntoView({block: 'start'})
        }
      }
    } catch (e) {
      reuseStatus('未能沿用紀錄。' + explain(e), true)
    } finally {
      controls(false)
    }
  }
  function applyLoaded(data, labelPrefix) {
    restore(data)
    baseline = JSON.stringify(collect())
    $('resume').textContent = '繼續第 ' + data.section + ' 區'
    $('resume').hidden = data.section === 1
    $('resume').onclick = () => $('sec' + data.section).scrollIntoView({block: 'start'})
    $('cloudResult').textContent = labelPrefix
    const review = mode.get('resume') === 'review' && complete(data)
    if (review && data.section < 5 && !$('teacherModeToggle').checked) {
      $('teacherModeToggle').click()
    }
    if (mode.has('resume') && (review || data.section > 1)) {
      const section = review ? 5 : data.section
      requestAnimationFrame(() => requestAnimationFrame(() => $('sec' + section).scrollIntoView({block: 'start'})))
    }
  }
  async function start(account) {
    if (user && account?.uid !== user.uid) {
      document.querySelector('main').hidden = true
      location.reload()
      return
    }
    user = account
    ready = false
    roster = null
    invitation = null
    target = null
    classSaved = false
    closeOffer()
    reuseStatus('')
    $('enroll').hidden = true
    $('joinNotice').textContent = ''
    const requested = saveOnLogin
    saveOnLogin = false
    if (!user) {
      session(token ? '已收到班級連結，請先使用 Google 登入，再選擇座號。' : '可直接閱讀。登入後可儲存個人進度。')
      controls(false)
      return
    }
    controls(true)
    session('正在確認學習身分…')
    try {
      const available = await classReady()
      if (user !== account) return
      if (available) roster = await read(memberPath(year(), user.uid))
      if (user !== account) return
      if (token && !roster) {
        if (!available) {
          session('本校課程尚未啟用，請通知老師。')
          controls(false)
          return
        }
        invitation = /^[a-f0-9]{40}$/.test(token) ? await read(invitePath(token)) : null
        if (user !== account) return
        if (!invitation || invitation.year !== year()) {
          session('連結已停用或不在本學年度，請向老師索取新連結。')
          $('resume').textContent = '回到個人學習'
          $('resume').hidden = false
          $('resume').onclick = () => { cleanURL(); location.reload() }
          controls(false)
          return
        }
        $('course').textContent = invitation.label + '　' + invitation.year + ' 學年度　' + invitation.number + ' 班'
        $('seat').replaceChildren(new Option('請選擇', ''), ...invitation.seats.map(n => new Option(n + ' 號', n)))
        $('enroll').hidden = false
        session('請先確認班級，並選擇自己的座號。')
        controls(false)
        return
      }
      if (token && roster && roster.token !== token) toast('本學年度已綁定，請先確認原班級與座號。')
      if (token) cleanURL()

      if (roster) {
        const label = roster.label + '　' + roster.year + ' 學年度　' + roster.number + ' 班 ' + roster.seat + ' 號'
        target = answers(roster.school, roster.group, unit) + '/' + user.uid
        const snapshot = await read(target)
        if (user !== account) return
        const data = snapshot?.work || null
        if (data && !compatible(data)) throw Error('雲端班級紀錄格式不相容，已暫停儲存。')
        classSaved = !!data
        revision = data?.revision || 0
        confirmReplace = !!data && mode.has('start')
        if (data && mode.has('start')) {
          session(label + '　從頭學習中，原紀錄仍保留。')
          $('resume').textContent = '回到存檔'
          $('resume').hidden = false
          $('resume').onclick = () => {
            if (!dirty() || confirm('回到存檔會清除本頁尚未儲存的作答。確定要繼續嗎？')) location.href = './index.html?resume=1'
          }
        } else if (data && dirty()) {
          if (await choose(data) === 'load') { location.reload(); return }
          confirmReplace = true
          session(label + '　已保留本頁作答，雲端紀錄未變更。')
          notice('尚未儲存。若要更新班級作答，請再按一次儲存。')
        } else if (data) {
          if (baseline !== initial) { location.reload(); return }
          applyLoaded(data, '已載入上次的班級作答。')
          session(label + '　已鎖定，若有誤請通知老師。')
        } else {
          session(label + '　已鎖定，若有誤請通知老師。')
          $('cloudResult').textContent = ''
          try {
            const previous = await read(selfPath(user.uid, unit))
            if (user !== account) return
            offer(previous, label)
            if (!personal) reuseStatus('此帳號尚無可沿用的體溫自學存檔。可直接開始作答。')
            else if (requested) $('reusePanel').scrollIntoView({block: 'start'})
          } catch {
            reuseStatus('暫時無法檢查自學紀錄，請重新整理後再試。仍可直接作答。', true)
          }
        }
        ready = true
        controls(false)
        if (requested) notice('請確認目前班級後，再按一次儲存。')
        return
      }

      // 個人自學模式
      target = selfPath(user.uid, unit)
      const data = await read(target)
      if (user !== account) return
      if (data && !compatible(data)) throw Error('雲端紀錄格式不相容，已暫停儲存。')
      revision = data?.revision || 0
      confirmReplace = false
      if (data && mode.has('start')) {
        confirmReplace = true
        session('自主學習　從頭學習中，原紀錄仍保留。')
        $('resume').textContent = '回到存檔'
        $('resume').hidden = false
        $('resume').onclick = () => {
          if (!dirty() || confirm('回到存檔會清除本頁尚未儲存的作答。確定要繼續嗎？')) location.href = './index.html?resume=1'
        }
      } else if (data && dirty()) {
        if (await choose(data) === 'load') { location.reload(); return }
        confirmReplace = true
        session('自主學習　已保留本頁作答，雲端紀錄未變更。')
        notice('尚未儲存。若要更新雲端紀錄，請再按一次儲存。')
      } else if (data) {
        if (baseline !== initial) { location.reload(); return }
        applyLoaded(data, '已載入上次的個人紀錄。')
        session('自主學習　已載入上次的個人紀錄。')
      } else {
        session('自主學習　按「儲存個人進度」可保留紀錄。')
        $('cloudResult').textContent = ''
      }
      ready = true
      controls(false)
      if (requested && (!data || mode.has('start'))) await save()
    } catch (e) {
      ready = false
      session('紀錄讀取失敗，已暫停雲端儲存。')
      notice(explain(e) + ' 可先下載本頁紀錄。')
      controls(false)
    }
  }
  $('join').onclick = async () => {
    const n = $('seat').value
    if (!n) { $('joinNotice').textContent = '請先選擇座號。'; return }
    if (!confirm('確認綁定 ' + invitation.number + ' 班 ' + n + ' 號？綁定後需由老師解除。')) return
    $('join').disabled = $('dismiss').disabled = true
    try {
      await enroll(user.uid, token, invitation, n)
      $('enroll').hidden = true
      cleanURL()
      await start(user)
    } catch (e) {
      $('joinNotice').textContent = e.code === 'permission-denied'
        ? '座號已被使用、帳號已綁定或連結已更新。請向老師確認，勿改選他人的座號。'
        : explain(e)
    } finally {
      $('join').disabled = $('dismiss').disabled = false
    }
  }
  $('dismiss').onclick = () => { cleanURL(); location.reload() }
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
    if (!ready || !target) return
    if (!navigator.onLine) return notice('目前離線，請先下載紀錄，連線後再儲存。')
    const work = collect()
    if (roster && !complete(work)) {
      notice('請先各按一次「檢查題組 1」與「檢查題組 2」，再按「繳交班級作答」。')
      return
    }
    if (confirmReplace && !confirm('要用本頁作答取代原有的體溫紀錄嗎？')) return
    controls(true)
    session(roster ? '正在繳交班級作答…' : '正在儲存個人進度…')
    $('cloudResult').textContent = roster ? '正在繳交…' : '正在儲存…'
    try {
      if (roster) {
        await storeClassWork(work, revision + 1)
      } else {
        await write(target, {...work, unit_id: unit, version, revision: revision + 1, savedAt: now()})
        revision++
      }
      confirmReplace = false
      if (mode.has('start')) {
        mode.delete('start')
        cleanURL()
      }
      baseline = JSON.stringify(work)
      $('resume').hidden = true
      const when = new Date().toLocaleTimeString('zh-TW')
      const message = dirty()
        ? (roster ? '有新修改，尚未重新繳交。' : '已儲存，但剛才的新變更仍需再存一次。')
        : (roster ? `已繳交至 ${roster.number} 班 ${roster.seat} 號　${when}` : `已儲存個人進度　${when}`)
      if (roster) reuseStatus(message)
      session(roster
        ? roster.label + '　' + roster.year + ' 學年度　' + roster.number + ' 班 ' + roster.seat + ' 號　' + message
        : message)
      notice(message)
      syncClassHint()
    } catch (e) {
      let message = '未能儲存。' + explain(e)
      if (e.code === 'permission-denied') {
        ready = false
        message = roster
          ? '無法寫入體溫班級作答，請確認老師已發布新版 Firestore 規則。'
          : '無法寫入體溫紀錄，請確認已開放個人存檔。'
        try {
          const latest = await read(target)
          const latestRev = roster ? latest?.work?.revision : latest?.revision
          if (latestRev && latestRev !== revision) message = '其他裝置已更新進度。請按「重試」選擇要保留的紀錄。'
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
  $('sec5').addEventListener('click', () => setTimeout(syncClassHint, 0))
  $('sec5').addEventListener('change', () => setTimeout(syncClassHint, 0))
  $('sec6').addEventListener('input', syncClassHint)
  $('retryCloud').onclick = () => start(user)
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })
  window.addEventListener('hashchange', () => location.reload())
  watch(start)
}
