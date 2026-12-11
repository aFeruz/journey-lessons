/* Browser app of the self-contained lesson page. Inlined by render-html.mjs after md.mjs and i18n.mjs.
   Globals available here: renderMarkdown, escapeHtml, t (from i18n). Plain ES2019, no dependencies. */
;(function () {
  'use strict'
  var PACK = JSON.parse(document.getElementById('pack').textContent)
  var T = t(PACK.language)
  var KEY = 'journey-lessons:' + PACK.id
  var state = load()
  var view = { tab: 'practice', filter: 'all' }
  var app = document.getElementById('app')
  var esc = escapeHtml
  var md = renderMarkdown

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || '{}')
      return s && typeof s === 'object' && s.items ? s : { items: {} }
    } catch (e) {
      return { items: {} }
    }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) { /* private mode */ }
  }
  function st(slug) {
    return state.items[slug] || (state.items[slug] = {})
  }

  function hash(str) {
    var h = 2166136261
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) }
    return h >>> 0
  }
  function shuffled(slug, n) {
    var a = []
    for (var i = 0; i < n; i++) a.push(i)
    var seed = hash(slug) || 1
    for (var j = n - 1; j > 0; j--) {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0
      var k = seed % (j + 1)
      var tmp = a[j]; a[j] = a[k]; a[k] = tmp
    }
    var same = a.every(function (v, idx) { return v === idx })
    if (same && n > 1) a.push(a.shift())
    return a
  }

  function chip(text, cls) {
    return '<span class="chip ' + (cls || '') + '">' + esc(text) + '</span>'
  }
  function sources(list) {
    if (!list || !list.length) return ''
    return '<div class="sources"><div class="label">' + esc(T.sources) + '</div><ul>' +
      list.map(function (s) {
        var ok = /^https?:\/\//.test(s.url)
        return '<li>' + (ok ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + '</a>' : esc(s.label)) + '</li>'
      }).join('') + '</ul></div>'
  }

  function stats() {
    var done = 0, ok = 0
    PACK.items.forEach(function (it) {
      var s = state.items[it.slug]
      if (s && typeof s.correct === 'boolean') { done++; if (s.correct) ok++ }
    })
    return { done: done, ok: ok, total: PACK.items.length }
  }

  function header() {
    var s = stats()
    var pct = s.total ? Math.round((s.done / s.total) * 100) : 0
    var stack = (PACK.project.stack || []).map(function (x) { return chip(x, 'stack') }).join(' ')
    return '<header>' +
      '<div class="path">// ' + esc(PACK.project.name) + ' · ' + esc((PACK.createdAt || '').slice(0, 10)) + '</div>' +
      '<h1>' + esc(PACK.task.title) + '</h1>' +
      (stack ? '<div class="stack">' + stack + '</div>' : '') +
      '<div class="progress"><div class="bar"><span style="width:' + pct + '%"></span></div>' +
      '<span>' + esc(T.progress(s.done, s.total, s.ok)) + '</span></div>' +
      '</header>'
  }

  function tabs() {
    var list = []
    if (PACK.timeline && PACK.timeline.length) list.push(['story', T.tabs.story])
    list.push(['topics', T.tabs.topics], ['practice', T.tabs.practice])
    if (PACK.words && PACK.words.length) list.push(['words', T.tabs.words])
    if (PACK.interview) list.push(['interview', T.tabs.interview])
    return '<nav class="tabs" role="tablist">' + list.map(function (x) {
      return '<button role="tab" data-tab="' + x[0] + '" aria-selected="' + (view.tab === x[0]) + '">' + esc(x[1]) + '</button>'
    }).join('') + '</nav>'
  }

  function storyTab() {
    var out = '<section class="summary">' + md(PACK.task.summary) +
      (PACK.task.request ? '<blockquote><div class="label">' + esc(T.request) + '</div>' + esc(PACK.task.request) + '</blockquote>' : '') + '</section>'
    out += '<ol class="timeline">' + (PACK.timeline || []).map(function (e) {
      var facts = ['symptom', 'cause', 'fix'].filter(function (k) { return e[k] }).map(function (k) {
        return '<div class="fact"><span class="label">' + esc(T[k]) + '</span>' + md(e[k]) + '</div>'
      }).join('')
      return '<li class="tl tl-' + esc(e.type) + '">' + chip(T.timeline[e.type] || e.type, 'tl-chip') +
        '<h3>' + esc(e.title) + '</h3>' + md(e.body) + facts +
        (e.evidence ? '<div class="evidence"><span class="label">' + esc(T.evidence) + '</span> <code>' + esc(e.evidence) + '</code></div>' : '') +
        '</li>'
    }).join('') + '</ol>'
    return out
  }

  function topicsTab() {
    return PACK.topics.map(function (tp) {
      var rel = (tp.related || []).length
        ? '<div class="related"><span class="label">' + esc(T.related) + '</span> ' + tp.related.map(function (r) { return chip(r) }).join(' ') + '</div>'
        : ''
      return '<article class="topic" id="topic-' + esc(tp.key) + '"><h2>' + esc(tp.title) + '</h2><p class="muted">' + esc(tp.summary) + '</p>' +
        md(tp.explanation) + rel + sources(tp.sources) + '</article>'
    }).join('')
  }

  function wordsTab() {
    return '<div class="table"><table><tbody>' + PACK.words.map(function (w) {
      return '<tr><td><strong>' + esc(w.term) + '</strong></td><td>' + esc(w.translation) + '</td><td class="muted">' + esc(w.example || '') + '</td></tr>'
    }).join('') + '</tbody></table></div>'
  }

  function interviewTab() {
    var iv = PACK.interview
    var out = '<p class="muted">' + esc(T.interviewIntro) + '</p><article class="topic">' +
      ['situation', 'task', 'action', 'result'].map(function (k) {
        return '<div class="star"><span class="label">' + esc(T.star[k]) + '</span><p>' + esc(iv.star[k]) + '</p></div>'
      }).join('') +
      (iv.storyLocal ? '<details><summary>' + esc(T.translation) + '</summary><p class="muted">' + esc(iv.storyLocal) + '</p></details>' : '') +
      '</article><h2>' + esc(T.followUps) + '</h2>'
    out += iv.questions.map(function (q) {
      return '<article class="item"><div class="question">' + esc(q.question) + '</div>' +
        '<details><summary>' + esc(T.modelAnswer) + '</summary><div class="explanation"><p>' + esc(q.answer) + '</p>' +
        (q.note ? '<p class="muted"><span class="label">' + esc(T.checks) + '</span>' + esc(q.note) + '</p>' : '') + '</div></details></article>'
    }).join('')
    return out
  }

  function questionBlock(it) {
    return '<div class="question">' + esc(it.question) + '</div>' +
      (it.questionLocal ? '<div class="question-local">' + esc(it.questionLocal) + '</div>' : '')
  }

  function quizBody(it) {
    var s = st(it.slug)
    var answered = typeof s.correct === 'boolean'
    var html = questionBlock(it)
    if (it.code) html += md('```' + (it.lang || '') + '\n' + it.code + '\n```')
    html += '<div class="options">' + it.options.map(function (o, i) {
      var cls = 'option'
      if (answered) {
        if (o === it.answer) cls += ' ok'
        else if (i === s.choice) cls += ' bad'
      }
      return '<button class="' + cls + '" data-act="pick" data-slug="' + esc(it.slug) + '" data-i="' + i + '"' + (answered ? ' disabled' : '') + '>' +
        '<span class="letter">' + 'ABCD'.charAt(i) + '</span>' + esc(o) + '</button>'
    }).join('') + '</div>'
    if (answered) {
      html += '<div class="result ' + (s.correct ? 'ok' : 'bad') + '">' + esc(s.correct ? T.correct : T.wrong) +
        (s.correct ? '' : ' · ' + esc(T.rightAnswer) + ': <strong>' + esc(it.answer) + '</strong>') + '</div>' +
        '<div class="explanation">' + md(it.explanation) + '</div>' + extras(it)
    }
    return html
  }

  function orderBody(it) {
    var s = st(it.slug)
    var n = it.sequence.length
    if (!s.order || s.order.length !== n) s.order = shuffled(it.slug, n)
    var answered = typeof s.correct === 'boolean'
    var html = questionBlock(it) + '<p class="hint">' + esc(T.orderHint) + '</p><ol class="order">' + s.order.map(function (idx, pos) {
      var cls = answered ? (idx === pos ? 'ok' : 'bad') : ''
      return '<li class="' + cls + '"><span>' + esc(it.sequence[idx]) + '</span>' + (answered ? '' :
        '<span class="moves"><button data-act="up" data-slug="' + esc(it.slug) + '" data-pos="' + pos + '" aria-label="' + esc(T.up) + '"' + (pos === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button data-act="down" data-slug="' + esc(it.slug) + '" data-pos="' + pos + '" aria-label="' + esc(T.down) + '"' + (pos === n - 1 ? ' disabled' : '') + '>↓</button></span>') + '</li>'
    }).join('') + '</ol>'
    if (!answered) return html + '<button class="primary" data-act="check-order" data-slug="' + esc(it.slug) + '">' + esc(T.check) + '</button>'
    html += '<div class="result ' + (s.correct ? 'ok' : 'bad') + '">' + esc(s.correct ? T.orderOk : T.orderWrong) + '</div>'
    if (!s.correct) html += '<ol class="order solution">' + it.sequence.map(function (x) { return '<li class="ok"><span>' + esc(x) + '</span></li>' }).join('') + '</ol>'
    return html + '<div class="explanation">' + md(it.explanation) + '</div>' + extras(it)
  }

  function scenarioBody(it) {
    var s = st(it.slug)
    s.open = s.open || []
    s.drafts = s.drafts || {}
    var html = '<div class="context">' + md(it.context) + '</div>'
    var allOpen = true
    it.steps.forEach(function (step, i) {
      var open = s.open.indexOf(i) >= 0
      if (!open) allOpen = false
      html += '<div class="step"><div class="step-title">' + (i + 1) + '. ' + esc(step.title) + '</div>' + md(step.prompt)
      if (open) html += '<div class="step-answer">' + md(step.answer) + '</div>'
      else html += '<textarea data-slug="' + esc(it.slug) + '" data-step="' + i + '" placeholder="' + esc(T.yourDraft) + '">' + esc(s.drafts[i] || '') + '</textarea>' +
        '<button data-act="reveal" data-slug="' + esc(it.slug) + '" data-step="' + i + '">' + esc(T.showAnswer) + '</button>'
      html += '</div>'
    })
    if (allOpen) {
      if (it.takeaways && it.takeaways.length) {
        html += '<div class="takeaways"><div class="label">' + esc(T.takeaways) + '</div><ul>' +
          it.takeaways.map(function (x) { return '<li>' + esc(x) + '</li>' }).join('') + '</ul></div>'
      }
      if (typeof s.correct !== 'boolean') {
        html += '<div class="rate"><button data-act="rate" data-slug="' + esc(it.slug) + '" data-v="0">' + esc(T.struggled) + '</button>' +
          '<button class="primary" data-act="rate" data-slug="' + esc(it.slug) + '" data-v="1">' + esc(T.managed) + '</button></div>'
      } else {
        html += '<div class="result ' + (s.correct ? 'ok' : 'bad') + '">' + esc(s.correct ? T.managed : T.struggled) + '</div>'
      }
      html += extras(it)
    }
    return html
  }

  function numbered(code, marked) {
    return '<pre class="lines"><code>' + code.split('\n').map(function (line, i) {
      return '<span class="ln' + (marked.indexOf(i + 1) >= 0 ? ' hit' : '') + '"><i>' + (i + 1) + '</i>' + esc(line) + '</span>'
    }).join('\n') + '</code></pre>'
  }

  function bugBody(it) {
    var s = st(it.slug)
    var open = !!s.shown
    var html = (it.context ? '<div class="context">' + md(it.context) + '</div>' : '') +
      '<div class="question">' + esc(T.bugAsk) + '</div>' + numbered(it.code, open ? it.bugLines : [])
    if (!open) {
      if (it.hint && s.hint) html += '<p class="hint">' + esc(T.hint) + ': ' + esc(it.hint) + '</p>'
      return html + '<div class="rate">' + (it.hint && !s.hint ? '<button data-act="hint" data-slug="' + esc(it.slug) + '">' + esc(T.hint) + '</button>' : '') +
        '<button class="primary" data-act="show-bug" data-slug="' + esc(it.slug) + '">' + esc(T.showAnswer) + '</button></div>'
    }
    html += '<div class="result bad">' + esc(T.bugIs) + ' (' + esc(T.bugLines) + ' ' + esc(it.bugLines.join(', ')) + '): ' + esc(it.answer) + '</div>' +
      '<div class="explanation">' + md(it.explanation) + '</div>'
    if (it.fixedCode) html += '<div class="label">' + esc(T.fixed) + '</div>' + md('```' + (it.lang || '') + '\n' + it.fixedCode + '\n```')
    if (typeof s.correct !== 'boolean') {
      html += '<div class="rate"><button data-act="rate" data-slug="' + esc(it.slug) + '" data-v="0">' + esc(T.notFound) + '</button>' +
        '<button class="primary" data-act="rate" data-slug="' + esc(it.slug) + '" data-v="1">' + esc(T.found) + '</button></div>'
    } else {
      html += '<div class="result ' + (s.correct ? 'ok' : 'bad') + '">' + esc(s.correct ? T.found : T.notFound) + '</div>'
    }
    return html + extras(it)
  }

  function extras(it) {
    return (it.evidence ? '<div class="evidence"><span class="label">' + esc(T.evidence) + '</span> <code>' + esc(it.evidence) + '</code></div>' : '') +
      sources(it.sources)
  }

  function itemCard(it) {
    var s = state.items[it.slug] || {}
    var mark = typeof s.correct === 'boolean' ? (s.correct ? '<span class="mark ok">✓</span>' : '<span class="mark bad">✗</span>') : ''
    var body = it.kind === 'QUIZ' ? quizBody(it) : it.kind === 'ORDER' ? orderBody(it) : it.kind === 'BUG' ? bugBody(it) : scenarioBody(it)
    return '<article class="item" id="item-' + esc(it.slug) + '"><div class="item-head">' + mark +
      chip(T.kind[it.kind] || it.kind, 'kind') + chip(T.category[it.category] || it.category, 'cat cat-' + esc(it.category)) +
      chip(it.level, 'level') + '<h3>' + esc(it.title) + '</h3></div>' + body + '</article>'
  }

  function practiceTab() {
    var filter = '<div class="filter"><button data-act="filter" data-v="all" aria-pressed="' + (view.filter === 'all') + '">' + esc(T.all) + '</button>' +
      '<button data-act="filter" data-v="mistakes" aria-pressed="' + (view.filter === 'mistakes') + '">' + esc(T.onlyMistakes) + '</button>' +
      '<button class="ghost" data-act="reset">' + esc(T.reset) + '</button></div>'
    var html = ''
    PACK.topics.forEach(function (tp) {
      var items = PACK.items.filter(function (it) {
        if (it.topic !== tp.key) return false
        if (view.filter === 'mistakes') return (state.items[it.slug] || {}).correct === false
        return true
      })
      if (!items.length) return
      html += '<h2 class="topic-head">' + esc(tp.title) + '</h2>' + items.map(itemCard).join('')
    })
    return filter + (html || '<p class="muted">' + esc(T.empty) + '</p>')
  }

  function render() {
    var scrollY = window.scrollY
    var body = view.tab === 'story' ? storyTab() : view.tab === 'topics' ? topicsTab() : view.tab === 'words' ? wordsTab() : view.tab === 'interview' && PACK.interview ? interviewTab() : practiceTab()
    app.innerHTML = header() + tabs() + '<main>' + body + '</main>' +
      '<footer>' + esc(T.generated) + ' · ' + esc(PACK.id) + ' · rev ' + esc(PACK.revision) + '</footer>'
    window.scrollTo(0, scrollY)
  }

  app.addEventListener('click', function (ev) {
    var b = ev.target.closest('button')
    if (!b || b.disabled) return
    if (b.dataset.tab) { view.tab = b.dataset.tab; render(); window.scrollTo(0, 0); return }
    var act = b.dataset.act
    var it = PACK.items.filter(function (x) { return x.slug === b.dataset.slug })[0]
    var s = it ? st(it.slug) : null
    if (act === 'pick' && it) {
      var i = Number(b.dataset.i)
      s.choice = i
      s.correct = it.options[i] === it.answer
    } else if ((act === 'up' || act === 'down') && it) {
      var pos = Number(b.dataset.pos)
      var to = act === 'up' ? pos - 1 : pos + 1
      var tmp = s.order[pos]; s.order[pos] = s.order[to]; s.order[to] = tmp
    } else if (act === 'check-order' && it) {
      s.correct = s.order.every(function (v, idx) { return v === idx })
    } else if (act === 'reveal' && it) {
      s.open = s.open || []
      s.open.push(Number(b.dataset.step))
    } else if (act === 'hint' && it) {
      s.hint = true
    } else if (act === 'show-bug' && it) {
      s.shown = true
    } else if (act === 'rate' && it) {
      s.correct = b.dataset.v === '1'
    } else if (act === 'filter') {
      view.filter = b.dataset.v
    } else if (act === 'reset') {
      if (!window.confirm(T.resetConfirm)) return
      state = { items: {} }
    } else return
    save()
    render()
  })

  app.addEventListener('input', function (ev) {
    var el = ev.target
    if (el.tagName !== 'TEXTAREA' || !el.dataset.slug) return
    var s = st(el.dataset.slug)
    s.drafts = s.drafts || {}
    s.drafts[el.dataset.step] = el.value
    save()
  })

  render()
})()
