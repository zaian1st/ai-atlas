/* Gamification: milestones, XP, levels, badges, checkpoint quizzes and the final test.
   Progress lives in localStorage only (no accounts, no server). Everything degrades
   gracefully when storage is blocked: progress then lasts for the visit. */
(function () {
  const A = window.ATLAS;
  const KEY = 'atlas-progress-v1';
  const PASS = 0.7;                      // 70% passes a checkpoint or the final test
  const XP = { read: 10, play: 5, correct: 2 };
  const LEVELS = [[0, 'Curious Beginner'], [100, 'Apprentice'], [300, 'Practitioner'], [700, 'Engineer'], [1200, 'Architect'], [2000, 'AI Atlas Master']];

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  let P = Object.assign({ read: {}, played: {}, quiz: {}, badges: {} }, load());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* storage blocked: keep in memory */ } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let ctx = null;                         // UI helpers handed over by app.js
  const G = A.game = {};

  /* ---------------- scoring ---------------- */
  const vizTopics = () => A.topics.filter(ctx.hasViz);
  G.xp = () => {
    const read = Object.keys(P.read).filter(id => A.byId[id]).length;
    const played = Object.keys(P.played).filter(id => A.byId[id]).length;
    const quiz = Object.values(P.quiz).reduce((s, q) => s + (q.best || 0), 0);   // best attempt per quiz counts once
    return read * XP.read + played * XP.play + quiz * XP.correct;
  };
  G.level = (xp = G.xp()) => {
    let i = 0; while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++;
    const [base, name] = LEVELS[i], next = LEVELS[i + 1];
    return { n: i + 1, name, base, next: next ? next[0] : null, pct: next ? (xp - base) / (next[0] - base) : 1 };
  };
  const secRead = sid => ctx.topicsOf(sid).filter(t => P.read[t.id]).length;
  const quizFor = key => key === 'final' ? A.quiz : A.quiz.filter(q => q.s === key);

  /* ---------------- badges ---------------- */
  function badgeDefs() {
    const total = A.topics.length, read = Object.keys(P.read).filter(id => A.byId[id]).length;
    const played = Object.keys(P.played).filter(id => A.byId[id]).length, nViz = vizTopics().length;
    const best = k => P.quiz[k] ? P.quiz[k].best / P.quiz[k].total : 0;
    const defs = [
      ['first-step', 'First Step', 'Complete your first topic', read >= 1],
      ['explorer', 'Explorer', 'Complete 25 topics', read >= 25],
      ['halfway', 'Halfway There', 'Complete half of all topics', read >= total / 2],
      ['completionist', 'Completionist', 'Complete every topic', read >= total],
      ['hands-on', 'Hands-on', 'Play with 10 interactive visualizations', played >= 10],
      ['tinkerer', 'Tinkerer', 'Play with every interactive visualization', played >= nViz],
    ];
    A.sections.forEach((s, i) => {
      defs.push([`milestone-${s.id}`, `Milestone ${i + 1}`, `Complete every topic in ${s.title}`, secRead(s.id) >= ctx.topicsOf(s.id).length]);
      defs.push([`checkpoint-${s.id}`, `Checkpoint ${i + 1}`, `Score at least 70% on the ${s.title} checkpoint`, best(s.id) >= PASS]);
    });
    defs.push(['final-pass', 'Certified', 'Pass the 100-question final test (70%+)', best('final') >= PASS]);
    defs.push(['final-perfect', 'Perfect Score', 'Answer all 100 final questions correctly', best('final') >= 1]);
    return defs.map(([id, name, desc, ok]) => ({ id, name, desc, ok }));
  }
  /** Award newly earned badges and announce level-ups. Call after any progress change. */
  function evaluate(prevXp) {
    badgeDefs().forEach(b => {
      if (b.ok && !P.badges[b.id]) { P.badges[b.id] = Date.now(); toast(`Badge unlocked: <b>${esc(b.name)}</b><br><small>${esc(b.desc)}</small>`, 'badge'); }
    });
    const now = G.xp();
    if (prevXp != null && G.level(now).n > G.level(prevXp).n) toast(`Level up! You are now <b>Level ${G.level(now).n}: ${G.level(now).name}</b>`, 'level');
    save(); G.refresh();
  }

  /* ---------------- progress actions ---------------- */
  G.isRead = id => !!P.read[id];
  G.toggleRead = id => {
    const before = G.xp();
    if (P.read[id]) delete P.read[id]; else { P.read[id] = Date.now(); toast(`+${XP.read} XP · topic completed`); }
    evaluate(before);
  };
  G.played = id => {
    if (P.played[id] || !A.byId[id]) return;
    const before = G.xp(); P.played[id] = Date.now(); toast(`+${XP.play} XP · hands-on with the visualization`); evaluate(before);
  };
  G.reset = () => { P = { read: {}, played: {}, quiz: {}, badges: {} }; save(); G.refresh(); };

  /* ---------------- toasts ---------------- */
  function toast(html, kind = '') {
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.append(box); }
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.innerHTML = html; box.append(t);
    setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3100);
  }

  /* ---------------- shared UI ---------------- */
  G.init = c => { ctx = c; evaluate(null); };
  G.refresh = () => {
    const xp = G.xp(), L = G.level(xp), pill = document.getElementById('xpPill');
    if (pill) pill.innerHTML = `<span class="lvl">Lv ${L.n}</span><span class="xpbar"><i style="width:${Math.round(L.pct * 100)}%"></i></span><span>${xp} XP</span>`;
    ctx && ctx.refreshSidebar && ctx.refreshSidebar();
  };
  const bar = (pct, color) => `<span class="pbar"><i style="width:${Math.round(pct * 100)}%;${color ? 'background:' + color : ''}"></i></span>`;
  const bestTxt = key => P.quiz[key] ? `best ${P.quiz[key].best}/${P.quiz[key].total} (${Math.round(P.quiz[key].best / P.quiz[key].total * 100)}%)` : 'not taken yet';
  const passed = key => P.quiz[key] && P.quiz[key].best / P.quiz[key].total >= PASS;

  /** Topic page: completion box shown at the end of every topic. */
  G.completionBox = id => {
    const t = A.byId[id], i = A.sections.findIndex(s => s.id === t.section), s = A.sections[i];
    const done = G.isRead(id);
    return `<div class="complete-box ${done ? 'done' : ''}">
      <div><b>${done ? 'Topic completed' : 'Finished reading?'}</b><br><small>Milestone ${i + 1} · ${esc(s.title)} · ${secRead(s.id)}/${ctx.topicsOf(s.id).length} topics done</small></div>
      <button class="btn ${done ? 'ghost' : ''}" data-done="${id}">${done ? 'Mark as not completed' : `Mark as complete (+${XP.read} XP)`}</button>
    </div>`;
  };
  G.bindTopic = id => {
    ctx.main.querySelectorAll(`[data-done="${id}"]`).forEach(b => b.onclick = () => { G.toggleRead(id); ctx.rerender(); });
    // Interacting with a visualization (click, drag, slider, select) earns hands-on XP once per topic
    ctx.main.querySelectorAll('.viz').forEach(v => ['pointerdown', 'input', 'change'].forEach(ev => v.addEventListener(ev, () => G.played(id), { once: true })));
  };

  /** Home page: the milestone roadmap. */
  G.roadmap = () => {
    const xp = G.xp(), L = G.level(xp), total = A.topics.length, read = Object.keys(P.read).filter(k => A.byId[k]).length;
    const nextTopic = A.topics.find(t => !P.read[t.id]);
    const earned = badgeDefs().filter(b => b.ok).length, nBadges = badgeDefs().length;
    const ms = A.sections.map((s, i) => {
      const n = ctx.topicsOf(s.id).length, r = secRead(s.id), nq = quizFor(s.id).length;
      const status = r === n && passed(s.id) ? 'complete' : r > 0 || P.quiz[s.id] ? 'progress' : 'todo';
      return `<div class="milestone ${status}" style="--mc:${s.color}">
        <div class="m-num">${status === 'complete' ? '✓' : i + 1}</div>
        <div class="m-body">
          <div class="m-kicker">Milestone ${i + 1}</div>
          <h3><a href="#/s/${s.id}">${esc(s.title)}</a></h3>
          <p>${esc(s.desc)}</p>
          <div class="m-prog">${bar(r / n, s.color)}<span>${r}/${n} topics</span></div>
          <div class="m-actions"><a class="btn ghost" href="#/s/${s.id}">Open topics</a>
            <a class="btn ${passed(s.id) ? 'ghost' : ''}" href="#/quiz/${s.id}">Checkpoint quiz · ${nq} questions</a>
            <span class="m-best">${bestTxt(s.id)}</span></div>
        </div></div>`;
    }).join('');
    return `
      <div class="journey">
        <div><div class="j-level">Level ${L.n}</div><div class="j-name">${L.name}</div>
          <div class="j-xp">${bar(L.pct)}<span>${xp} XP${L.next ? ` · ${L.next - xp} to Level ${L.n + 1}` : ' · max level'}</span></div></div>
        <div class="j-stats"><div><b>${read}/${total}</b><span>topics completed</span></div><div><b>${earned}/${nBadges}</b><span>badges</span></div>
          <div><b>${P.quiz.final ? Math.round(P.quiz.final.best / P.quiz.final.total * 100) + '%' : 'n/a'}</b><span>final test best</span></div></div>
        <div class="j-actions">${nextTopic ? `<a class="btn" href="#/t/${nextTopic.id}">${read ? 'Continue' : 'Start'}: ${esc(nextTopic.title)}</a>` : ''}
          <a class="btn ghost" href="#/progress">Badges & progress</a></div>
      </div>
      <h2 class="home-h">Milestones</h2>
      <div class="milestones">${ms}
        <div class="milestone final ${passed('final') ? 'complete' : ''}" style="--mc:#2bb673">
          <div class="m-num">${passed('final') ? '✓' : '★'}</div>
          <div class="m-body"><div class="m-kicker">Final</div><h3><a href="#/quiz/final">Knowledge test: 100 questions</a></h3>
            <p>All 100 questions from every milestone, in a new random order each attempt, with the answer options shuffled too. Score 70% to earn the Certified badge.</p>
            <div class="m-actions"><a class="btn" href="#/quiz/final">Take the final test</a><span class="m-best">${bestTxt('final')}</span></div></div>
        </div>
      </div>`;
  };

  /** Section page header: milestone progress + checkpoint button. */
  G.sectionHeader = sid => {
    const i = A.sections.findIndex(s => s.id === sid), s = A.sections[i], n = ctx.topicsOf(sid).length, r = secRead(sid);
    return `<div class="sec-progress" style="--mc:${s.color}"><div class="m-kicker">Milestone ${i + 1} of ${A.sections.length}</div>
      <div class="m-prog">${bar(r / n, s.color)}<span>${r}/${n} topics completed</span></div>
      <div class="m-actions"><a class="btn" href="#/quiz/${sid}">Checkpoint quiz · ${quizFor(sid).length} questions</a><span class="m-best">${bestTxt(sid)}</span></div></div>`;
  };

  /** #/progress: level, XP breakdown, badges, milestone table, reset. */
  G.progressPage = () => {
    const xp = G.xp(), L = G.level(xp), defs = badgeDefs();
    const read = Object.keys(P.read).filter(k => A.byId[k]).length, played = Object.keys(P.played).filter(k => A.byId[k]).length;
    const quizXp = Object.values(P.quiz).reduce((s, q) => s + (q.best || 0), 0) * XP.correct;
    ctx.main.innerHTML = `<div class="crumbs"><a href="#/">Home</a> › Progress</div>
      <section class="hero"><h1>Your progress</h1><p>Level ${L.n}: <b>${L.name}</b> · ${xp} XP${L.next ? ` · ${L.next - xp} XP to the next level` : ''}</p>${bar(L.pct)}</section>
      <h2 class="home-h">How XP works</h2>
      ${A.tbl(['Activity', 'XP', 'You'], [
        [`Complete a topic (button at the end of each page)`, `+${XP.read}`, `${read} × ${XP.read} = ${read * XP.read}`],
        [`Interact with a topic's visualization`, `+${XP.play}`, `${played} × ${XP.play} = ${played * XP.play}`],
        [`Correct answer on your best attempt of each quiz`, `+${XP.correct}`, `${quizXp}`],
      ])}
      <p>Levels: ${LEVELS.map(([x, n], i) => `<span class="pill">${i + 1}. ${n} (${x} XP)</span>`).join('')}</p>
      <h2 class="home-h">Badges · ${defs.filter(b => b.ok).length}/${defs.length}</h2>
      <div class="badges">${defs.map(b => `<div class="badge ${b.ok ? 'on' : ''}"><div class="b-medal">${b.ok ? '✓' : ''}</div><b>${esc(b.name)}</b><small>${esc(b.desc)}</small></div>`).join('')}</div>
      <h2 class="home-h">Milestones</h2>
      ${A.tbl(['Milestone', 'Topics', 'Checkpoint'], A.sections.map((s, i) => [`${i + 1}. <a href="#/s/${s.id}">${esc(s.title)}</a>`, `${secRead(s.id)}/${ctx.topicsOf(s.id).length}`, `<a href="#/quiz/${s.id}">${bestTxt(s.id)}</a>`]).concat([[`Final test`, '', `<a href="#/quiz/final">${bestTxt('final')}</a>`]]))}
      <h2 class="home-h">Reset</h2>
      <p>Progress is stored only in this browser. <button class="btn ghost" id="resetBtn">Reset all progress</button></p>
      ${ctx.footer()}`;
    const rb = document.getElementById('resetBtn');
    rb.onclick = () => {   // two-step confirm without a blocking browser dialog
      if (rb.dataset.armed) { G.reset(); ctx.rerender(); return; }
      rb.dataset.armed = '1'; rb.textContent = 'Click again to erase all progress'; rb.classList.remove('ghost');
    };
  };

  /* ---------------- quiz engine ---------------- */
  // Fisher-Yates with crypto randomness when available: a fair shuffle on every attempt
  const rand = n => { if (window.crypto && crypto.getRandomValues) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; } return Math.floor(Math.random() * n); };
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let keyHandler = null;

  G.quizPage = (key = 'final') => {
    const isFinal = key === 'final', sec = A.sections.find(s => s.id === key);
    if (!isFinal && !sec) { ctx.main.innerHTML = '<h1>Quiz not found</h1>'; return; }
    const pool = quizFor(key), title = isFinal ? 'Final knowledge test' : `Checkpoint: ${sec.title}`;
    const mi = isFinal ? null : A.sections.indexOf(sec) + 1;
    ctx.main.innerHTML = `<div class="crumbs"><a href="#/">Home</a> › ${isFinal ? 'Final test' : `<a href="#/s/${key}">${esc(sec.title)}</a> › Checkpoint`}</div>
      <div class="quiz-card">
        <div class="m-kicker">${isFinal ? 'Final' : 'Milestone ' + mi}</div>
        <h1>${esc(title)}</h1>
        <p>${pool.length} multiple-choice questions${isFinal ? ' covering all six milestones' : ''}. The question order and the answer options are shuffled on every attempt. Score 70% or more to pass. Each correct answer on your best attempt is worth ${XP.correct} XP.</p>
        <p class="m-best">Your best: ${bestTxt(key)}</p>
        <div class="m-actions"><button class="btn" id="qStart">Start ${isFinal ? 'the full test' : 'the checkpoint'}</button>
          ${isFinal ? '<button class="btn ghost" id="qQuick">Quick practice: 20 random questions</button>' : ''}</div>
        <p><small>Keyboard: 1 to 4 to answer, Enter for the next question.</small></p>
      </div>${ctx.footer()}`;
    document.getElementById('qStart').onclick = () => run(key, shuffle(pool), true);
    const qq = document.getElementById('qQuick');
    if (qq) qq.onclick = () => run(key, shuffle(pool).slice(0, 20), false);
  };

  function run(key, questions, record) {
    const items = questions.map(q => ({ q, opts: shuffle(q.o.map((text, i) => ({ text, ok: i === 0 }))) }));
    let i = 0, score = 0; const answers = [];
    const secTitle = id => (A.sections.find(s => s.id === id) || {}).title || id;
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = e => {
      if (!document.querySelector('.quiz-run')) { document.removeEventListener('keydown', keyHandler); return; }
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 4) { const b = document.querySelector(`.q-opt[data-i="${n - 1}"]`); if (b && !b.disabled) b.click(); }
      if (e.key === 'Enter') { const nx = document.getElementById('qNext'); if (nx) { e.preventDefault(); nx.click(); } }
    };
    document.addEventListener('keydown', keyHandler);

    function show() {
      const it = items[i], q = it.q, t = A.byId[q.t];
      ctx.main.innerHTML = `<div class="quiz-run">
        <div class="q-top"><span>Question ${i + 1} of ${items.length}</span><span>Score ${score}</span></div>
        ${bar(i / items.length)}
        <div class="quiz-card">
          <div class="m-kicker">${esc(secTitle(q.s))}</div>
          <h2 class="q-text">${esc(q.q)}</h2>
          <div class="q-opts">${it.opts.map((o, k) => `<button class="q-opt" data-i="${k}"><span class="q-key">${k + 1}</span>${esc(o.text)}</button>`).join('')}</div>
          <div class="q-feedback" hidden></div>
        </div></div>`;
      ctx.main.querySelectorAll('.q-opt').forEach(b => b.onclick = () => answer(+b.dataset.i));
      window.scrollTo(0, 0);
    }
    function answer(k) {
      const it = items[i], ok = it.opts[k].ok, t = A.byId[it.q.t];
      if (ok) score++;
      answers.push({ it, chosen: k, ok });
      ctx.main.querySelectorAll('.q-opt').forEach((b, j) => { b.disabled = true; if (it.opts[j].ok) b.classList.add('right'); else if (j === k) b.classList.add('wrong'); });
      const fb = ctx.main.querySelector('.q-feedback'); fb.hidden = false;
      fb.className = 'q-feedback ' + (ok ? 'ok' : 'no');
      fb.innerHTML = `<b>${ok ? 'Correct!' : 'Not quite.'}</b> ${esc(it.q.e)}
        ${t ? `<div class="q-more">Revise: <a href="#/t/${t.id}" target="_blank" rel="noopener">${esc(t.title)}</a></div>` : ''}
        <div class="m-actions"><button class="btn" id="qNext">${i + 1 < items.length ? 'Next question' : 'See results'}</button></div>`;
      document.getElementById('qNext').onclick = () => { i++; i < items.length ? show() : finish(); };
      ctx.main.querySelector('.q-top span:last-child').textContent = 'Score ' + score;
    }
    function finish() {
      document.removeEventListener('keydown', keyHandler);
      const total = items.length, pct = score / total, before = G.xp();
      let improved = false;
      if (record && (!P.quiz[key] || score > P.quiz[key].best)) { P.quiz[key] = { best: score, total, at: Date.now() }; improved = true; }
      if (record) evaluate(before);
      const bySec = {};
      answers.forEach(a => { const s = a.it.q.s; bySec[s] = bySec[s] || [0, 0]; bySec[s][1]++; if (a.ok) bySec[s][0]++; });
      const wrong = answers.filter(a => !a.ok);
      ctx.main.innerHTML = `<div class="quiz-card result ${pct >= PASS ? 'pass' : 'fail'}">
          <div class="m-kicker">${key === 'final' ? 'Final test' : 'Checkpoint'} results</div>
          <h1>${score} / ${total} · ${Math.round(pct * 100)}%</h1>
          <p><b>${pct >= PASS ? 'Passed!' : 'Not passed yet.'}</b> ${pct >= PASS ? 'Well done.' : 'You need 70% to pass. Revise the topics below and try again: the questions will come in a new order.'}
          ${record ? (improved ? ` New personal best saved (+${(G.xp() - before)} XP).` : ` Your best stays ${bestTxt(key)}.`) : ' Practice rounds are not recorded.'}</p>
          <div class="m-actions"><button class="btn" id="qRetry">Retake (reshuffled)</button><a class="btn ghost" href="#/">Back to milestones</a></div>
        </div>
        ${Object.keys(bySec).length > 1 ? `<h2 class="home-h">By milestone</h2>${A.tbl(['Milestone', 'Score', ''], A.sections.filter(s => bySec[s.id]).map(s => [esc(s.title), `${bySec[s.id][0]}/${bySec[s.id][1]}`, bar(bySec[s.id][0] / bySec[s.id][1], s.color)]))}` : ''}
        ${wrong.length ? `<h2 class="home-h">Review your ${wrong.length} incorrect answer${wrong.length > 1 ? 's' : ''}</h2>
          <div class="review">${wrong.map(a => `<div class="rev"><b>${esc(a.it.q.q)}</b>
            <div class="rev-no">Your answer: ${esc(a.it.opts[a.chosen].text)}</div>
            <div class="rev-ok">Correct: ${esc(a.it.q.o[0])}</div>
            <small>${esc(a.it.q.e)} ${A.byId[a.it.q.t] ? `Revise: <a href="#/t/${a.it.q.t}">${esc(A.byId[a.it.q.t].title)}</a>` : ''}</small></div>`).join('')}</div>` : ''}
        ${ctx.footer()}`;
      // practice rounds draw a fresh random sample; recorded attempts reshuffle the same full set
      document.getElementById('qRetry').onclick = () => run(key, record ? shuffle(questions) : shuffle(quizFor(key)).slice(0, questions.length), record);
      window.scrollTo(0, 0);
    }
    show();
  }
})();
