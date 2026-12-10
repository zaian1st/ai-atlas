/* Gamification: milestones, XP, levels, streaks, badges, checkpoint quizzes and the final test.
   Progress lives in localStorage only (no accounts, no server). If storage is blocked,
   everything still works for the current visit. */
(function () {
  const A = window.ATLAS;
  const KEY = 'atlas-progress-v1';
  const PASS = 0.7;                      // 70% passes a checkpoint or the final test
  const XP = { read: 10, play: 5, correct: 2 };
  const LEVELS = [[0, 'Curious Beginner'], [100, 'Apprentice'], [300, 'Practitioner'], [700, 'Engineer'], [1200, 'Architect'], [2000, 'AI Atlas Master']];
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const FINAL_N = 100;                   // the final test draws this many questions at random from the whole bank
  const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  const nWord = n => WORDS[n] || String(n);

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  let P = Object.assign({ read: {}, played: {}, quiz: {}, badges: {}, days: {}, attempts: {} }, load());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* storage blocked: keep in memory */ } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  let ctx = null;                         // UI helpers handed over by app.js
  const G = A.game = {};

  /* ---------------- dates & streak ---------------- */
  // Local calendar date (not UTC) so a late-evening session counts for "today"
  const dayKey = (d = new Date()) => d.toLocaleDateString('en-CA');
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const touch = () => { P.days[dayKey()] = 1; };
  G.streak = () => {
    let d = new Date(); if (!P.days[dayKey(d)]) d = addDays(d, -1);   // not active yet today: the streak is still alive from yesterday
    let n = 0; while (P.days[dayKey(d)]) { n++; d = addDays(d, -1); }
    return n;
  };
  const week = () => {
    const now = new Date(), monday = addDays(now, -((now.getDay() + 6) % 7));
    return DAYS.map((label, i) => { const d = addDays(monday, i), k = dayKey(d); return { label: label[0], on: !!P.days[k], today: k === dayKey(now) }; });
  };

  /* ---------------- scoring ---------------- */
  const known = obj => Object.keys(obj).filter(id => A.byId[id]).length;
  const vizTopics = () => A.topics.filter(ctx.hasViz);
  G.xp = () => known(P.read) * XP.read + known(P.played) * XP.play + Object.values(P.quiz).reduce((s, q) => s + (q.best || 0), 0) * XP.correct;
  G.level = (xp = G.xp()) => {
    let i = 0; while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++;
    const [base, name] = LEVELS[i], next = LEVELS[i + 1];
    return { n: i + 1, name, base, next: next ? next[0] : null, nextName: next ? next[1] : null, pct: next ? (xp - base) / (next[0] - base) : 1 };
  };
  const secRead = sid => ctx.topicsOf(sid).filter(t => P.read[t.id]).length;
  const quizFor = key => key === 'final' ? A.quiz : A.quiz.filter(q => q.s === key);
  const pctOf = key => P.quiz[key] ? P.quiz[key].best / P.quiz[key].total : 0;
  const passed = key => !!P.quiz[key] && pctOf(key) >= PASS;
  const bestTxt = key => P.quiz[key] ? `Best ${P.quiz[key].best}/${P.quiz[key].total}` : 'Not taken yet';
  const secOf = id => A.sections.find(s => s.id === id);
  const decks = () => (A.decks || []).map(d => ({ ...d, items: d.items.filter(([, id]) => A.byId[id]) }));
  const deckDone = d => d.items.filter(([, id]) => P.read[id]).length;
  const tintStyle = s => { const t = s ? s.tint : A.finalTint; return `style="--g1:${t[0]};--g2:${t[1]};--g3:${t[2]};--mc:${s ? s.color : '#e2a11a'}"`; };
  const shortDate = (at, withTime) => new Date(at).toLocaleString(undefined, withTime ? { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' } : { month: 'short', day: 'numeric' });

  /* ---------------- badges ---------------- */
  function badgeDefs() {
    const total = A.topics.length, read = known(P.read), played = known(P.played), nViz = vizTopics().length, streak = G.streak();
    const defs = [
      ['first-step', 'First step', 'Complete your first topic', read >= 1, '1'],
      ['explorer', 'Explorer', 'Complete 25 topics', read >= 25, '25'],
      ['halfway', 'Halfway there', 'Complete half of all topics', read >= total / 2, '½'],
      ['completionist', 'Completionist', 'Complete every topic', read >= total, 'All'],
      ['hands-on', 'Hands-on', 'Play with 10 visualizations', played >= 10, '10'],
      ['tinkerer', 'Tinkerer', 'Play with every visualization', played >= nViz, nViz],
      ['streak-3', 'Warming up', 'Learn 3 days in a row', streak >= 3, '3d'],
      ['streak-7', 'On fire', 'Learn 7 days in a row', streak >= 7, '7d'],
    ];
    A.sections.forEach((s, i) => {
      defs.push([`milestone-${s.id}`, `Milestone ${i + 1}`, `Complete every topic in ${s.title}`, secRead(s.id) >= ctx.topicsOf(s.id).length, `M${i + 1}`]);
      defs.push([`checkpoint-${s.id}`, `Checkpoint ${i + 1}`, `Score 70% or more on the ${s.title} checkpoint`, passed(s.id), `C${i + 1}`]);
    });
    decks().forEach((d, i) => defs.push([`deck-${d.id}`, d.title, `Complete every concept in the "${d.title}" deck`, d.items.length > 0 && deckDone(d) === d.items.length, `D${i + 1}`]));
    defs.push(['final-pass', 'Certified', `Pass the ${FINAL_N}-question final test`, passed('final'), '70']);
    defs.push(['final-perfect', 'Perfect score', `Answer all ${FINAL_N} final questions correctly`, pctOf('final') >= 1, '100']);
    return defs.map(([id, name, desc, ok, mark]) => ({ id, name, desc, ok, mark: String(mark), at: P.badges[id] }));
  }
  /** Award new badges, celebrate level-ups, persist. Call after any progress change. */
  function evaluate(prevXp) {
    let fresh = 0;
    badgeDefs().forEach(b => {
      if (b.ok && !P.badges[b.id]) { P.badges[b.id] = Date.now(); fresh++; if (prevXp != null) toast(`<b>Badge unlocked: ${esc(b.name)}</b><br><small>${esc(b.desc)}</small>`, 'badge', b.mark); }
    });
    const now = G.xp();
    save(); G.refresh();
    if (prevXp != null && G.level(now).n > G.level(prevXp).n) levelUp(G.level(now));
    else if (fresh && prevXp != null) confetti(60);
  }

  /* ---------------- progress actions ---------------- */
  G.isRead = id => !!P.read[id];
  G.toggleRead = (id, fromEl) => {
    const before = G.xp();
    if (P.read[id]) delete P.read[id];
    else { P.read[id] = Date.now(); touch(); xpFloat(fromEl, `+${XP.read} XP`); }
    evaluate(before);
  };
  G.played = id => {
    if (P.played[id] || !A.byId[id]) return;
    const before = G.xp(); P.played[id] = Date.now(); touch();
    toast(`<b>+${XP.play} XP</b><br><small>Hands-on with the visualization</small>`, '', `+${XP.play}`); evaluate(before);
  };
  G.reset = () => { P = { read: {}, played: {}, quiz: {}, badges: {}, days: {}, attempts: {} }; save(); G.refresh(); };

  /* ---------------- celebrations ---------------- */
  function toast(html, kind = '', mark = 'XP') {
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); document.body.append(box); }
    const t = document.createElement('div'); t.className = 'toast ' + kind;
    t.innerHTML = `<span class="t-ico">${esc(mark)}</span><span>${html}</span>`; box.append(t);
    setTimeout(() => t.classList.add('out'), 2800); setTimeout(() => t.remove(), 3300);
  }
  function xpFloat(el, text) {
    if (!el) return;
    const r = el.getBoundingClientRect(), f = document.createElement('div');
    f.className = 'xp-float'; f.textContent = text; f.style.left = (r.left + r.width / 2 - 30) + 'px'; f.style.top = (r.top - 8) + 'px';
    document.body.append(f); setTimeout(() => f.remove(), 1200);
  }
  /** Lightweight confetti on a temporary canvas; skipped when the visitor prefers reduced motion. */
  function confetti(n = 140) {
    if (reduced() || document.getElementById('confetti')) return;
    const cv = document.createElement('canvas'); cv.id = 'confetti'; document.body.append(cv);
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; cv.width = W * dpr; cv.height = H * dpr;
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const cols = ['#5146e5', '#ff7a59', '#2bb673', '#f5b700', '#e64980', '#00a9c9'];
    const ps = Array.from({ length: n }, () => ({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 12, vy: -Math.random() * 11 - 4,
      s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - .5) * .3, col: cols[Math.floor(Math.random() * cols.length)] }));
    let t0 = performance.now();
    (function frame(t) {
      const dt = Math.min(2, (t - t0) / 16); t0 = t; c.clearRect(0, 0, W, H);
      ps.forEach(p => { p.vy += .32 * dt; p.vx *= .99; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.col; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore(); });
      if (ps.some(p => p.y < H + 20)) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }
  G.confetti = confetti;
  function levelUp(L) {
    confetti(180);
    document.querySelector('.modal-bg')?.remove();
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal stage" role="dialog" aria-modal="true" aria-label="Level up" style="--g1:#e0d2ff;--g2:#fff4cf;--g3:#cde4ff">
      <div class="lvl-big">${L.n}</div><h2>Level up: ${esc(L.name)}</h2>
      <p>${L.next ? `${L.next - G.xp()} XP until ${esc(L.nextName)}.` : 'You reached the top level.'}</p>
      <button class="btn lg" id="lvlOk">Keep going</button></div>`;
    document.body.append(bg);
    const close = () => bg.remove();
    bg.addEventListener('click', e => { if (e.target === bg) close(); });
    bg.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    bg.querySelector('#lvlOk').onclick = close; bg.querySelector('#lvlOk').focus();
  }

  /* ---------------- small UI pieces ---------------- */
  const bar = (pct, color) => `<span class="pbar"><i style="width:${Math.round(Math.max(0, Math.min(1, pct)) * 100)}%;${color ? 'background:' + color : ''}"></i></span>`;
  const ring = (pct, big, sub, color) => {
    const C = 2 * Math.PI * 42, off = C * (1 - Math.max(0, Math.min(1, pct)));
    return `<div class="ring" ${color ? `style="--mc:${color}"` : ''}><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="bg" cx="50" cy="50" r="42"/>
      <circle class="fg" cx="50" cy="50" r="42" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg><b>${big}${sub ? `<small>${sub}</small>` : ''}</b></div>`;
  };
  const medal = (mark, locked, sm) => `<div class="medal ${locked ? 'locked' : ''} ${sm ? 'sm' : ''}" ${sm ? `title="${locked ? 'Locked' : 'Earned'}"` : ''}>${esc(mark)}</div>`;
  const weekRow = () => `<div class="week">${week().map(d => `<div class="${d.on ? 'on' : ''} ${d.today ? 'today' : ''}"><i>${d.on ? '✓' : ''}</i>${d.label}</div>`).join('')}</div>`;
  const lbRows = (list, markAt) => list.map((a, i) => `<div class="${(markAt ? a.at === markAt : i === 0) ? 'me' : ''}"><span class="rk">${i + 1}</span><span class="av">${markAt && a.at === markAt ? 'Now' : 'You'}</span><span>${shortDate(a.at, !!markAt)}</span><span>${a.s}/${a.t}</span></div>`).join('');

  /* ---------------- shared UI ---------------- */
  G.init = c => { ctx = c; evaluate(null); };
  G.refresh = () => {
    const xp = G.xp(), L = G.level(xp), s = G.streak();
    const pill = document.getElementById('xpPill');
    if (pill) pill.innerHTML = `<span class="lvl">Lv ${L.n}</span><span class="xpbar"><i style="width:${Math.round(L.pct * 100)}%"></i></span><span class="num">${xp} XP</span>`;
    const sp = document.getElementById('streakPill');
    if (sp) { sp.classList.toggle('cold', !P.days[dayKey()]); sp.innerHTML = `<span class="flame">${s}</span><span>day streak</span>`; sp.title = P.days[dayKey()] ? 'You learned today' : 'Complete a topic or answer a question to keep your streak'; }
    ctx && ctx.refreshSidebar && ctx.refreshSidebar();
  };

  /* ---------------- Home: hero with live player widgets ---------------- */
  G.hero = () => {
    const xp = G.xp(), L = G.level(xp), s = G.streak(), read = known(P.read), total = A.topics.length;
    const next = A.topics.find(t => !P.read[t.id]), nextSec = next ? secOf(next.section) : null, nextIdx = next ? A.sections.indexOf(nextSec) + 1 : 0;
    const latest = badgeDefs().filter(b => b.ok).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
    const nViz = A.topics.filter(ctx.hasViz).length;
    return `<section class="stage hero-stage" style="--g1:#d9dcff;--g2:#e5f4e0;--g3:#ffe4cc">
      <div class="hero-copy">
        <h1>Learn AI engineering <span class="soft">one milestone at a time.</span></h1>
        <p>${nWord(A.sections.length)} milestones from APIs to deployment. Read a topic, play with its visualization, pass the checkpoint, and level up on your way to the ${FINAL_N}-question final test.</p>
        <div class="cta">${next ? `<a class="btn lg" href="#/t/${next.id}">${read ? 'Continue learning' : 'Start the route'}</a>` : `<a class="btn lg gold" href="#/quiz/final">Take the final test</a>`}
          <a class="btn lg ghost" href="#/quiz/final">Test yourself now</a></div>
        <div class="hero-facts"><div><b>${total}</b>topics</div><div><b>${nViz}</b>visualizations</div><div><b>${(A.quiz || []).length}</b>quiz questions</div><div><b>${A.sections.length}</b>milestones</div></div>
      </div>
      <div class="stack" aria-label="Your progress">
        <div class="widget w-level"><div class="w-row"><span class="w-label">Level ${L.n}</span><span class="chip">${esc(L.name)}</span></div>
          <div class="w-big" style="margin:10px 0 12px">${xp}<small>XP</small></div>${bar(L.pct)}
          <div class="w-foot"><span>${L.next ? `${L.next - xp} XP to ${esc(L.nextName)}` : 'Top level reached'}</span></div></div>
        <div class="widget w-streak"><div class="w-big">${s}<small>day${s === 1 ? '' : 's'} in a row</small></div>${weekRow()}</div>
        <div class="widget w-next">${next ? `<span class="chip" style="background:color-mix(in srgb, ${nextSec.color} 18%, transparent)">Milestone ${nextIdx}: ${esc(nextSec.title)}</span>
          <h4>${esc(next.title)}</h4><div class="w-row"><span class="w-label">${read} of ${total} topics done</span><a class="btn" href="#/t/${next.id}">Open</a></div>`
          : `<h4>Every topic completed</h4><a class="btn gold" href="#/quiz/final">Final test</a>`}</div>
        <div class="widget w-badge">${medal(latest ? latest.mark : '?', !latest)}<b style="font-family:var(--display)">${latest ? esc(latest.name) : 'First step'}</b>
          <div class="w-label">${latest ? 'Latest badge' : 'Complete a topic to earn it'}</div></div>
      </div>
    </section>`;
  };

  /* ---------------- Home: milestone route map ---------------- */
  G.routeMap = () => {
    const firstOpen = A.sections.findIndex(s => !(secRead(s.id) === ctx.topicsOf(s.id).length && passed(s.id)));
    const stops = A.sections.map((s, i) => {
      const n = ctx.topicsOf(s.id).length, r = secRead(s.id), complete = r === n && passed(s.id);
      const nextT = ctx.topicsOf(s.id).find(t => !P.read[t.id]);
      return `<div class="stop ${complete ? 'complete' : ''} ${i === firstOpen ? 'current' : ''}" ${tintStyle(s)}>
        <div class="node" aria-hidden="true">${complete ? '✓' : i + 1}</div>
        <div class="stage stop-stage" ${tintStyle(s)}>
          <div><div class="stop-kicker">Milestone ${i + 1}</div>
            <h3><a href="#/s/${s.id}">${esc(s.title)}</a></h3>
            <p>${esc(s.desc)}</p>
            <div class="stop-actions">${nextT ? `<a class="btn" href="#/t/${nextT.id}">${r ? 'Continue' : 'Start'}</a>` : ''}
              <a class="btn ghost" href="#/quiz/${s.id}">Checkpoint: ${quizFor(s.id).length} questions</a></div></div>
          <div class="widget ringw">${ring(r / n, `${r}/${n}`, 'topics', s.color)}
            ${passed(s.id) ? `<span class="chip good">Checkpoint ${Math.round(pctOf(s.id) * 100)}%</span>` : P.quiz[s.id] ? `<span class="chip">Checkpoint ${Math.round(pctOf(s.id) * 100)}%</span>` : `<span class="chip">Checkpoint open</span>`}</div>
        </div></div>`;
    }).join('');
    const fin = `<div class="stop final ${passed('final') ? 'complete' : ''} ${firstOpen < 0 ? 'current' : ''}" ${tintStyle(null)}>
      <div class="node" aria-hidden="true">${passed('final') ? '✓' : '★'}</div>
      <div class="stage stop-stage" ${tintStyle(null)}>
        <div><div class="stop-kicker">Finish line</div><h3><a href="#/quiz/final">The ${FINAL_N}-question final test</a></h3>
          <p>${FINAL_N} questions drawn at random from all ${A.quiz.length} in the bank, covering every milestone, with the answer options shuffled too. Score 70% to become Certified.</p>
          <div class="stop-actions"><a class="btn gold" href="#/quiz/final">Take the final test</a><span class="chip ${passed('final') ? 'good' : ''}">${bestTxt('final')}</span></div></div>
        <div class="widget ringw"><div class="trophy ${passed('final') ? '' : 'dim'}"><div class="cup"></div><div class="stem"></div><div class="base"></div></div></div>
      </div></div>`;
    return `<div class="section-head"><div><h2>Your route</h2><p>${nWord(A.sections.length)} milestones in the order they build on each other. Finish the topics and pass the checkpoint to clear a stop.</p></div>
      <a class="btn ghost" href="#/progress">Badges and progress</a></div>
      <div class="route" id="route"><svg class="trail" aria-hidden="true"></svg>${stops}${fin}</div>`;
  };
  /** Draw the dashed trail through the stop nodes; the cleared part is solid. Redrawn on resize. */
  G.afterHome = () => {
    const route = document.getElementById('route'); if (!route) return;
    const svg = route.querySelector('svg.trail');
    const draw = () => {
      const R = route.getBoundingClientRect(), pts = [...route.querySelectorAll('.node')].map(n => { const b = n.getBoundingClientRect(); return [b.left - R.left + b.width / 2, b.top - R.top + b.height / 2]; });
      if (pts.length < 2) return;
      const doneUpTo = [...route.querySelectorAll('.stop')].findIndex(s => !s.classList.contains('complete'));
      const seg = (a, b) => { const my = (a[1] + b[1]) / 2; return `C ${a[0]} ${my}, ${b[0]} ${my}, ${b[0]} ${b[1]}`; };
      let d = `M ${pts[0][0]} ${pts[0][1]}`, w = d;
      for (let i = 1; i < pts.length; i++) { d += ' ' + seg(pts[i - 1], pts[i]); if (doneUpTo < 0 || i <= doneUpTo) w += ' ' + seg(pts[i - 1], pts[i]); }
      svg.setAttribute('viewBox', `0 0 ${R.width} ${R.height}`);
      svg.innerHTML = `<path d="${d}"/>${doneUpTo !== 0 ? `<path class="walked" d="${w}"/>` : ''}`;
    };
    draw(); const ro = new ResizeObserver(draw); ro.observe(route); A.vizCleanup.push(() => ro.disconnect());
  };

  /* ---------------- Home: game mechanics bento (live data) ---------------- */
  G.bento = () => {
    const xp = G.xp(), L = G.level(xp), defs = badgeDefs(), earned = defs.filter(b => b.ok);
    const shelf = defs.slice(0, 8).map(b => medal(b.mark, !b.ok, true)).join('');
    const tops = (P.attempts.final || []).slice().sort((a, b) => b.s - a.s || b.at - a.at).slice(0, 3);
    const rows = tops.length ? lbRows(tops) : `<div><span class="rk">1</span><span class="av">?</span><span>Your first attempt</span><span>0/100</span></div>`;
    return `<div class="section-head"><div><h2>Why it feels like a game</h2><p>Everything you do earns progress, saved in this browser. No sign-up.</p></div></div>
      <div class="bento">
        <div class="stage" style="--g1:#ffd9c2;--g2:#fff1d6;--g3:#ffe3b0"><div class="widget"><div class="w-big">${G.streak()}<small>days in a row</small></div>${weekRow()}</div>
          <div><h3>Daily streak</h3><p>Complete a topic, try a visualization or answer a question to light up today.</p></div></div>
        <div class="stage" style="--g1:#dcd6ff;--g2:#e9f0ff;--g3:#d8f0ff"><div class="widget"><div class="w-row"><div class="w-big">${xp}<small>XP</small></div><span class="chip">Level ${L.n}</span></div>
          <div style="margin:12px 0 0">${bar(L.pct)}</div><div class="w-foot"><span>${L.next ? `${L.next - xp} to go` : 'Top level'}</span><span>${L.next ? `${esc(L.nextName)} at ${L.next}` : ''}</span></div></div>
          <div><h3>XP and six levels</h3><p>${XP.read} XP for each topic, ${XP.play} for each visualization you try, ${XP.correct} for every correct answer on your best quiz attempt.</p></div></div>
        <div class="stage" style="--g1:#fff0b3;--g2:#fff7de;--g3:#e7f3cf"><div class="widget"><div class="shelf">${shelf}</div><div class="w-foot"><span>${earned.length} of ${defs.length} earned</span><a href="#/progress">See all badges</a></div></div>
          <div><h3>Badges</h3><p>Milestones, checkpoints, streaks and the final test each have their own badge.</p></div></div>
        <div class="stage" style="--g1:#cdeee8;--g2:#e6f7ef;--g3:#d6e6ff"><div class="widget"><div class="lb">${rows}</div></div>
          <div><h3>Beat your best</h3><p>Your top final-test attempts. Questions and answers reshuffle every time, so memorising positions will not help.</p></div></div>
      </div>`;
  };

  /* ---------------- Section & topic page headers ---------------- */
  G.sectionStage = sid => {
    const i = A.sections.findIndex(s => s.id === sid), s = A.sections[i], n = ctx.topicsOf(sid).length, r = secRead(sid);
    const nextT = ctx.topicsOf(sid).find(t => !P.read[t.id]);
    return `<section class="stage page-stage" ${tintStyle(s)}>
      <div><div class="crumbs"><a href="#/">Route</a> › Milestone ${i + 1}</div><h1>${esc(s.title)}</h1><p class="lede">${esc(s.desc)}</p>
        <div class="stop-actions" style="margin-top:18px">${nextT ? `<a class="btn" href="#/t/${nextT.id}">${r ? 'Continue' : 'Start'}: ${esc(nextT.title)}</a>` : ''}
          <a class="btn ghost" href="#/quiz/${sid}">Checkpoint: ${quizFor(sid).length} questions</a></div></div>
      <div class="widget ringw">${ring(r / n, `${r}/${n}`, 'topics', s.color)}<span class="chip ${passed(sid) ? 'good' : ''}">${P.quiz[sid] ? `Checkpoint best ${Math.round(pctOf(sid) * 100)}%` : 'Checkpoint not taken'}</span></div>
    </section>`;
  };
  G.topicStage = t => {
    const i = A.sections.findIndex(s => s.id === t.section), s = A.sections[i], n = ctx.topicsOf(s.id).length, r = secRead(s.id), done = G.isRead(t.id);
    return `<section class="stage page-stage" ${tintStyle(s)}>
      <div><div class="crumbs"><a href="#/">Route</a> › <a href="#/s/${s.id}">Milestone ${i + 1}: ${esc(s.title)}</a>${t.group ? ' › ' + esc(t.group) : ''}</div>
        <h1>${esc(t.title)}</h1>${t.summary ? `<p class="lede">${t.summary}</p>` : ''}</div>
      <div class="widget"><div class="w-row"><span class="w-label">Milestone ${i + 1}</span><span class="chip ${done ? 'good' : ''}">${done ? 'Completed' : `+${XP.read} XP`}</span></div>
        <div class="w-big" style="margin:8px 0 10px">${r}<small>of ${n} topics</small></div>${bar(r / n, s.color)}
        ${ctx.hasViz(t) ? `<div class="w-foot"><span>${P.played[t.id] ? 'Visualization played' : `Try the visualization: +${XP.play} XP`}</span></div>` : ''}
        <button class="btn ${done ? 'ghost' : ''}" data-done="${t.id}">${done ? 'Completed' : 'Mark as complete'}</button></div>
    </section>`;
  };
  G.completionBox = id => {
    const t = A.byId[id], s = secOf(t.section), done = G.isRead(id), i = A.sections.indexOf(s);
    const nextT = ctx.topicsOf(s.id).find(x => !P.read[x.id] && x.id !== id);
    return `<div class="stage complete-box ${done ? 'done' : ''}" ${tintStyle(s)}>
      <div><h3>${done ? 'Topic completed' : 'Finished reading?'}</h3><p>${done ? (nextT ? `Next up in Milestone ${i + 1}: ${esc(nextT.title)}` : `Every topic in Milestone ${i + 1} is done. Time for the checkpoint.`) : `Mark it complete to earn ${XP.read} XP and move along Milestone ${i + 1}.`}</p></div>
      <div class="stop-actions">${done ? (nextT ? `<a class="btn" href="#/t/${nextT.id}">Next topic</a>` : `<a class="btn gold" href="#/quiz/${s.id}">Take the checkpoint</a>`) : ''}
        <button class="btn ${done ? 'ghost' : 'accent lg'}" data-done="${id}">${done ? 'Undo' : `Mark as complete: +${XP.read} XP`}</button></div>
    </div>`;
  };
  G.bindTopic = id => {
    ctx.main.querySelectorAll(`[data-done="${id}"]`).forEach(b => b.onclick = () => { const was = G.isRead(id); G.toggleRead(id, b); if (!was) confetti(50); ctx.rerender(); });
    // Interacting with a visualization (click, drag, slider, select) earns hands-on XP once per topic
    ctx.main.querySelectorAll('.viz').forEach(v => ['pointerdown', 'input', 'change'].forEach(ev => v.addEventListener(ev, () => G.played(id), { once: true })));
  };

  /* ---------------- Concept decks: checklists that tick as topics are completed ---------------- */
  const deckTint = d => `style="--mc:${d.color}"`;
  G.deckStrip = () => {
    const ds = decks(); if (!ds.length) return '';
    return `<div class="section-head"><div><h2>Concept decks</h2><p>Interview-style checklists. Every concept links to the page that explains it and ticks off when you complete that page.</p></div>
      <a class="btn ghost" href="#/decks">Open all decks</a></div>
      <div class="deck-strip">${ds.map(d => { const n = deckDone(d), t = d.items.length;
        return `<a class="widget deck-mini ${n === t ? 'full' : ''}" href="#/decks/${d.id}" ${deckTint(d)}><b>${esc(d.title)}</b>
          <span class="w-row"><span class="w-label">${n} of ${t}</span>${n === t ? '<span class="chip good">Complete</span>' : ''}</span>${bar(n / t, d.color)}</a>`; }).join('')}</div>`;
  };
  G.decksPage = () => {
    const ds = decks(), all = ds.reduce((a, d) => a + d.items.length, 0), done = ds.reduce((a, d) => a + deckDone(d), 0);
    ctx.main.innerHTML = `
      <section class="stage page-stage" style="--g1:#fff0b3;--g2:#e6f4ff;--g3:#ffd9e6">
        <div><div class="crumbs"><a href="#/">Route</a> › Concept decks</div><h1>Concept decks</h1>
          <p class="lede">${ds.length} decks, ${all} concepts. Open a concept to read its page; mark the page complete and the concept ticks off here and in every deck that uses it. Finish a deck to earn its badge.</p></div>
        <div class="widget ringw">${ring(all ? done / all : 0, `${done}`, `of ${all}`)}<span class="chip">${ds.filter(d => deckDone(d) === d.items.length).length} decks complete</span></div>
      </section>
      <div class="decks">${ds.map(d => { const n = deckDone(d), t = d.items.length;
        return `<section class="widget deck" id="deck-${d.id}" ${deckTint(d)}>
          <div class="deck-head"><h2>${esc(d.title)}</h2><span class="chip ${n === t ? 'good' : ''}">${n}/${t}</span></div>${bar(n / t, d.color)}
          <ul>${d.items.map(([label, id]) => { const ok = !!P.read[id];
            return `<li class="${ok ? 'done' : ''}"><a href="#/t/${id}"><span class="tk" aria-hidden="true">${ok ? '✓' : ''}</span><span>${esc(label)}</span>
              ${label.toLowerCase() === A.byId[id].title.toLowerCase() ? '' : `<small>${esc(A.byId[id].title)}</small>`}</a></li>`; }).join('')}</ul>
        </section>`; }).join('')}</div>
      ${ctx.footer()}`;
  };

  /* ---------------- #/progress: the trophy cabinet ---------------- */
  G.progressPage = () => {
    const xp = G.xp(), L = G.level(xp), defs = badgeDefs(), s = G.streak();
    const quizXp = Object.values(P.quiz).reduce((a, q) => a + (q.best || 0), 0) * XP.correct;
    const days = Array.from({ length: 28 }, (_, i) => P.days[dayKey(addDays(new Date(), i - 27))]);
    ctx.main.innerHTML = `
      <section class="stage page-stage" style="--g1:#e0d2ff;--g2:#fff4cf;--g3:#cde4ff">
        <div><div class="crumbs"><a href="#/">Route</a> › Progress</div><h1>Level ${L.n}: ${esc(L.name)}</h1>
          <p class="lede">${xp} XP${L.next ? `, ${L.next - xp} more to reach ${esc(L.nextName)}` : ', the top level'}. ${s} day streak. ${defs.filter(b => b.ok).length} of ${defs.length} badges.</p></div>
        <div class="widget ringw">${ring(L.pct, `Lv ${L.n}`, `${xp} XP`)}</div>
      </section>
      <div class="bento">
        <div class="stage" style="--g1:#ffd9c2;--g2:#fff1d6;--g3:#ffe3b0"><div class="widget"><div class="w-big">${s}<small>day streak</small></div><div style="margin-top:12px" class="cal">${days.map(o => `<i class="${o ? 'on' : ''}"></i>`).join('')}</div>
          <div class="w-foot"><span>Last 28 days</span><span>${days.filter(Boolean).length} active</span></div></div>
          <div><h3>Streak calendar</h3><p>Any topic, visualization or quiz answer counts for the day.</p></div></div>
        <div class="stage" style="--g1:#dcd6ff;--g2:#e9f0ff;--g3:#d8f0ff"><div class="widget">${A.tbl(['Activity', 'XP', 'Yours'], [
          ['Complete a topic', `+${XP.read}`, `${known(P.read) * XP.read}`], ['Play a visualization', `+${XP.play}`, `${known(P.played) * XP.play}`], ['Correct answer, best attempt', `+${XP.correct}`, `${quizXp}`]])}</div>
          <div><h3>Where your XP comes from</h3><p>Levels unlock at ${LEVELS.map(l => l[0]).join(', ')} XP.</p></div></div>
      </div>
      <div class="section-head"><div><h2>Trophy cabinet</h2><p>${defs.filter(b => b.ok).length} of ${defs.length} badges earned.</p></div></div>
      <div class="cabinet">${defs.map(b => `<div class="widget ${b.ok ? '' : 'locked'}">${medal(b.mark, !b.ok)}<b>${esc(b.name)}</b><small>${esc(b.desc)}</small></div>`).join('')}</div>
      <div class="section-head"><div><h2>Milestones</h2></div></div>
      ${A.tbl(['Milestone', 'Topics', 'Checkpoint'], A.sections.map((s2, i) => [`${i + 1}. <a href="#/s/${s2.id}">${esc(s2.title)}</a>`, `${secRead(s2.id)}/${ctx.topicsOf(s2.id).length}`, `<a href="#/quiz/${s2.id}">${bestTxt(s2.id)}</a>`]).concat([['Final test', '', `<a href="#/quiz/final">${bestTxt('final')}</a>`]]))}
      <div class="section-head"><div><h2>Start over</h2><p>Progress is stored only in this browser.</p></div><button class="btn ghost" id="resetBtn">Reset all progress</button></div>
      ${ctx.footer()}`;
    const rb = document.getElementById('resetBtn');
    rb.onclick = () => {   // two-step confirm without a blocking browser dialog
      if (rb.dataset.armed) { G.reset(); ctx.rerender(); return; }
      rb.dataset.armed = '1'; rb.textContent = 'Click again to erase everything'; rb.classList.remove('ghost');
    };
  };

  /* ---------------- quiz engine ---------------- */
  // Fisher-Yates with crypto randomness when available: a fair shuffle on every attempt
  const rand = n => { if (window.crypto && crypto.getRandomValues) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; } return Math.floor(Math.random() * n); };
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let keyHandler = null;

  G.quizPage = (key = 'final') => {
    const isFinal = key === 'final', sec = secOf(key);
    if (!isFinal && !sec) { ctx.main.innerHTML = '<h1>Quiz not found</h1><p><a href="#/">Back to the route</a></p>'; return; }
    const pool = quizFor(key), mi = isFinal ? null : A.sections.indexOf(sec) + 1;
    const tops = (P.attempts[key] || []).slice().sort((a, b) => b.s - a.s || b.at - a.at).slice(0, 3);
    ctx.main.innerHTML = `<section class="stage quiz-stage" ${tintStyle(sec)}><div class="quiz-wrap">
      <div class="crumbs" style="margin-bottom:12px"><a href="#/">Route</a> › ${isFinal ? 'Final test' : `<a href="#/s/${key}">Milestone ${mi}</a> › Checkpoint`}</div>
      <div class="quiz-card quiz-intro">
        <div><h1>${isFinal ? 'The final test' : `Checkpoint ${mi}: ${esc(sec.title)}`}</h1>
          <ul class="rules"><li>${isFinal ? `${Math.min(FINAL_N, pool.length)} questions drawn from all ${pool.length} in the bank, across all ${A.sections.length} milestones` : `${pool.length} questions`}, four options each</li>
            <li>${isFinal ? 'A new random draw every attempt; question order and answer options are shuffled too' : 'Question order and answer options are reshuffled every attempt'}</li>
            <li>Score 70% to pass${isFinal ? ' and earn the Certified badge' : ' and clear this milestone'}</li>
            <li>${XP.correct} XP for each correct answer on your best attempt</li>
            <li>Keys 1 to 4 answer, Enter goes to the next question</li></ul>
          <div class="stop-actions"><button class="btn lg ${isFinal ? 'gold' : ''}" id="qStart">${isFinal ? `Start ${Math.min(FINAL_N, pool.length)} questions` : 'Start the checkpoint'}</button>
            ${isFinal ? '<button class="btn lg ghost" id="qQuick">Quick round: 20 questions</button>' : ''}</div></div>
        <div>${isFinal ? `<div class="trophy ${passed('final') ? '' : 'dim'}" style="margin-bottom:12px"><div class="cup"></div><div class="stem"></div><div class="base"></div></div>` : ring(pctOf(key), P.quiz[key] ? Math.round(pctOf(key) * 100) + '%' : '0%', 'best', sec.color)}
          ${tops.length ? `<div class="lb" style="margin-top:10px">${lbRows(tops)}</div>` : `<p class="w-label" style="text-align:center">No attempts yet</p>`}</div>
      </div></div></section>${ctx.footer()}`;
    document.getElementById('qStart').onclick = () => run(key, isFinal ? shuffle(pool).slice(0, FINAL_N) : shuffle(pool), true);
    const qq = document.getElementById('qQuick');
    if (qq) qq.onclick = () => run(key, shuffle(pool).slice(0, 20), false);
  };

  function run(key, questions, record) {
    const items = questions.map(q => ({ q, opts: shuffle(q.o.map((text, i) => ({ text, ok: i === 0 }))) }));
    const sec = secOf(key);
    let i = 0, score = 0, combo = 0, bestCombo = 0; const answers = [];
    const secTitle = id => (secOf(id) || {}).title || id;
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = e => {
      if (!document.querySelector('.quiz-run')) { document.removeEventListener('keydown', keyHandler); return; }
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 4) { const b = document.querySelector(`.q-opt[data-i="${n - 1}"]`); if (b && !b.disabled) b.click(); }
      if (e.key === 'Enter') { const nx = document.getElementById('qNext'); if (nx) { e.preventDefault(); nx.click(); } }
    };
    document.addEventListener('keydown', keyHandler);
    const steps = () => `<div class="q-steps ${items.length > 30 ? 'many' : ''}">${items.map((_, k) => `<i class="${k < answers.length ? (answers[k].ok ? 'ok' : 'no') : k === i ? 'cur' : ''}"></i>`).join('')}</div>`;
    const comboChip = () => `<span class="combo ${combo ? '' : 'cold'}" id="combo"><span class="flame">${combo}</span>${combo >= 3 ? 'On a roll' : 'Combo'}</span>`;

    function show() {
      const it = items[i];
      ctx.main.innerHTML = `<section class="stage quiz-stage quiz-run" ${tintStyle(sec)}><div class="quiz-wrap">
        <div class="q-top"><span>Question ${i + 1} of ${items.length}</span>${comboChip()}<span id="qScore">Score ${score}</span></div>
        ${steps()}
        <div class="quiz-card">
          <div class="q-sec">${esc(secTitle(it.q.s))}</div>
          <h2 class="q-text">${esc(it.q.q)}</h2>
          <div class="q-opts">${it.opts.map((o, k) => `<button class="q-opt" data-i="${k}"><span class="q-key">${k + 1}</span><span>${esc(o.text)}</span></button>`).join('')}</div>
          <div class="q-feedback" hidden></div>
        </div></div></section>`;
      ctx.main.querySelectorAll('.q-opt').forEach(b => b.onclick = () => answer(+b.dataset.i));
      window.scrollTo(0, 0);
    }
    function answer(k) {
      const it = items[i], ok = it.opts[k].ok, t = A.byId[it.q.t];
      if (ok) { score++; combo++; bestCombo = Math.max(bestCombo, combo); } else combo = 0;
      answers.push({ it, chosen: k, ok });
      if (!P.days[dayKey()]) { touch(); save(); G.refresh(); }   // answering counts towards today's streak
      ctx.main.querySelectorAll('.q-opt').forEach((b, j) => { b.disabled = true; if (it.opts[j].ok) b.classList.add('right'); else if (j === k) b.classList.add('wrong'); else b.classList.add('dim'); });
      ctx.main.querySelector('.q-steps').outerHTML = steps();
      document.getElementById('combo').outerHTML = comboChip();
      if (ok && combo > 1) document.getElementById('combo').classList.add('bump');
      if (ok && (combo === 5 || combo === 10 || combo === 20)) toast(`<b>${combo} in a row</b><br><small>Keep the combo going</small>`, 'level', String(combo));
      const fb = ctx.main.querySelector('.q-feedback'); fb.hidden = false;
      fb.className = 'q-feedback ' + (ok ? 'ok' : 'no');
      fb.innerHTML = `<b>${ok ? 'Correct.' : 'Not quite.'}</b> ${esc(it.q.e)}
        ${t ? `<div class="q-more">Revise: <a href="#/t/${t.id}" target="_blank" rel="noopener">${esc(t.title)}</a></div>` : ''}
        <div class="q-next"><button class="btn" id="qNext">${i + 1 < items.length ? 'Next question' : 'See my results'}</button></div>`;
      document.getElementById('qScore').textContent = 'Score ' + score;   // by id: the combo chip also contains spans
      document.getElementById('qNext').onclick = () => { i++; i < items.length ? show() : finish(); };
      document.getElementById('qNext').focus({ preventScroll: true });
    }
    function finish() {
      document.removeEventListener('keydown', keyHandler);
      const total = items.length, pct = score / total, before = G.xp();
      let improved = false;
      if (record) {
        (P.attempts[key] = P.attempts[key] || []).push({ s: score, t: total, at: Date.now() });
        P.attempts[key] = P.attempts[key].slice(-30);
        if (!P.quiz[key] || score > P.quiz[key].best) { P.quiz[key] = { best: score, total, at: Date.now() }; improved = true; }
        evaluate(before);
      } else save();
      const gained = G.xp() - before;
      const bySec = {};
      answers.forEach(a => { const s = a.it.q.s; bySec[s] = bySec[s] || [0, 0]; bySec[s][1]++; if (a.ok) bySec[s][0]++; });
      const wrong = answers.filter(a => !a.ok);
      const tops = record ? (P.attempts[key] || []).slice().sort((a, b) => b.s - a.s || b.at - a.at).slice(0, 5) : [];
      const lastAt = record ? P.attempts[key][P.attempts[key].length - 1].at : 0;
      ctx.main.innerHTML = `<section class="stage quiz-stage" ${tintStyle(sec)}><div class="quiz-wrap">
        <div class="quiz-card"><div class="result-grid">${ring(pct, Math.round(pct * 100) + '%', `${score} of ${total}`, pct >= PASS ? 'var(--good)' : 'var(--warn)')}
          <div><h1>${pct >= PASS ? (pct === 1 ? 'Perfect score.' : 'Passed.') : 'Almost there.'}</h1>
            <p>${pct >= PASS ? 'You cleared the 70% bar.' : 'You need 70% to pass. Revise the topics below; the next attempt comes in a new order.'}
              ${record ? (improved ? `New personal best${gained ? `, +${gained} XP` : ''}.` : `Your best stays ${P.quiz[key].best}/${P.quiz[key].total}.`) : 'Quick rounds are for practice and are not recorded.'}
              Longest combo: ${bestCombo}.</p>
            <div class="stop-actions"><button class="btn lg" id="qRetry">Try again, reshuffled</button><a class="btn lg ghost" href="#/">Back to the route</a></div></div></div>
          ${tops.length > 1 ? `<h3 style="margin:24px 0 8px">Your best attempts</h3><div class="lb">${lbRows(tops, lastAt)}</div>` : ''}
        </div>
        ${Object.keys(bySec).length > 1 ? `<h2 class="home-h">By milestone</h2>${A.tbl(['Milestone', 'Score', ''], A.sections.filter(s => bySec[s.id]).map(s => [esc(s.title), `${bySec[s.id][0]}/${bySec[s.id][1]}`, bar(bySec[s.id][0] / bySec[s.id][1], s.color)]))}` : ''}
        ${wrong.length ? `<h2 class="home-h">Review ${wrong.length} answer${wrong.length > 1 ? 's' : ''}</h2>
          <div class="review">${wrong.map(a => `<div class="rev"><b>${esc(a.it.q.q)}</b>
            <div class="rev-no">Your answer: ${esc(a.it.opts[a.chosen].text)}</div>
            <div class="rev-ok">Correct: ${esc(a.it.q.o[0])}</div>
            <small>${esc(a.it.q.e)} ${A.byId[a.it.q.t] ? `Revise: <a href="#/t/${a.it.q.t}">${esc(A.byId[a.it.q.t].title)}</a>` : ''}</small></div>`).join('')}</div>` : ''}
        </div></section>${ctx.footer()}`;
      // the final test and practice rounds draw a fresh random sample; checkpoints reshuffle the same set
      document.getElementById('qRetry').onclick = () => run(key, record && key !== 'final' ? shuffle(questions) : shuffle(quizFor(key)).slice(0, questions.length), record);
      window.scrollTo(0, 0);
      if (pct >= PASS) confetti(pct === 1 ? 260 : 160);
    }
    show();
  }
})();
