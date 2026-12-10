/* AI Atlas app: hash router + sidebar + search + topic rendering.
   Hash routing (#/t/id) is used on purpose: GitHub Pages has no server-side
   rewrites, so path-based routing would 404 on refresh. */
(function () {
  const A = window.ATLAS;
  A.finalize();   // apply topic relocations and milestone ordering before anything renders
  const $ = (s, r = document) => r.querySelector(s);
  const main = $('#main'), sidebar = $('#sidebar');
  const secById = Object.fromEntries(A.sections.map(s => [s.id, s]));
  const topicsOf = sid => A.topics.filter(t => t.section === sid);
  const hasViz = t => /class="viz"/.test(t.body || '');

  /* ---------- Theme (persisted, falls back to OS preference) ---------- */
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const initialTheme = store.get('atlas-theme') ||
    (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = initialTheme;
  $('#themeBtn').onclick = () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; store.set('atlas-theme', t);
    route(); // re-render so canvases pick up new theme colours
  };
  $('#menuBtn').onclick = () => document.body.classList.toggle('nav-open');

  /* ---------- Sidebar ---------- */
  function buildSidebar() {
    sidebar.innerHTML = '';
    A.sections.forEach((sec, n) => {
      const wrap = document.createElement('div');
      wrap.className = 'nav-sec'; wrap.dataset.sec = sec.id;
      const b = document.createElement('button');
      b.innerHTML = `<span class="mnum" style="background:${sec.color}">${n + 1}</span><span>${sec.title}</span><span class="nprog" data-prog="${sec.id}"></span><span class="caret">›</span>`;
      b.onclick = () => wrap.classList.toggle('open');
      const items = document.createElement('div'); items.className = 'nav-items';
      let html = `<a href="#/s/${sec.id}">Overview</a>`, lastGroup = null;
      topicsOf(sec.id).forEach(t => {
        if (t.group && t.group !== lastGroup) { html += `<div class="nav-group">${t.group}</div>`; lastGroup = t.group; }
        html += `<a href="#/t/${t.id}" data-id="${t.id}">${t.title}${hasViz(t) ? '<span class="vz" title="Interactive visualization"></span>' : ''}</a>`;
      });
      items.innerHTML = html;
      wrap.append(b, items); sidebar.append(wrap);
    });
    const fin = document.createElement('a');
    fin.className = 'nav-final'; fin.href = '#/quiz/final'; fin.innerHTML = '<span class="mnum" style="background:var(--gold)">★</span> Final test: 100 questions';
    const decks = document.createElement('a');
    decks.className = 'nav-final'; decks.href = '#/decks'; decks.textContent = 'Concept decks';
    const prog = document.createElement('a');
    prog.className = 'nav-final'; prog.href = '#/progress'; prog.textContent = 'Badges and progress';
    sidebar.append(fin, decks, prog);
    refreshSidebar();
  }
  /** Tick completed topics and update per-milestone counters (called whenever progress changes). */
  function refreshSidebar() {
    if (!A.game) return;
    sidebar.querySelectorAll('a[data-id]').forEach(a => a.classList.toggle('done', A.game.isRead(a.dataset.id)));
    sidebar.querySelectorAll('[data-prog]').forEach(el => {
      const ts = topicsOf(el.dataset.prog); el.textContent = ts.filter(t => A.game.isRead(t.id)).length + '/' + ts.length;
    });
  }

  function markActive(id, secId) {
    sidebar.querySelectorAll('a.active').forEach(a => a.classList.remove('active'));
    if (secId) sidebar.querySelector(`.nav-sec[data-sec="${secId}"]`)?.classList.add('open');
    const a = id ? sidebar.querySelector(`a[data-id="${id}"]`) : null;
    if (a) { a.classList.add('active'); a.scrollIntoView({ block: 'nearest' }); }
  }

  /* ---------- Search (simple weighted substring scoring: no deps) ---------- */
  const sInput = $('#search'), sRes = $('#searchResults');
  sInput.placeholder = `Search ${A.topics.length} topics: hybrid alpha, prompt injection, P95 latency  ( / )`;   // count stays right as topics are added
  let sel = -1;
  function searchTopics(q) {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return A.topics.map(t => {
      const title = t.title.toLowerCase(), tags = (t.tags || []).join(' ').toLowerCase(),
        sum = (t.summary || '').toLowerCase(), body = (t._text ||= (t.body || '').replace(/<[^>]+>/g, ' ').toLowerCase());
      let score = 0;
      for (const w of terms) {
        let s = 0;
        if (title.includes(w)) s += title.startsWith(w) ? 12 : 8;
        if (tags.includes(w)) s += 5;
        if (sum.includes(w)) s += 3;
        if (body.includes(w)) s += 1;
        if (!s) return null; // AND semantics: every term must match somewhere
        score += s;
      }
      return { t, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 14);
  }
  sInput.addEventListener('input', () => {
    const res = searchTopics(sInput.value); sel = -1;
    if (!sInput.value.trim()) { sRes.hidden = true; return; }
    sRes.innerHTML = res.length ? res.map(({ t }) => {
      const s = secById[t.section];
      return `<a href="#/t/${t.id}"><span class="sec-chip" style="background:${s.color}">${s.title.split(' ')[0]}</span>${t.title}<small>${t.summary || ''}</small></a>`;
    }).join('') : '<a>No matches</a>';
    sRes.hidden = false;
  });
  sInput.addEventListener('keydown', e => {
    const links = [...sRes.querySelectorAll('a[href]')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links.forEach((l, i) => l.classList.toggle('active', i === sel));
    } else if (e.key === 'Enter' && links.length) {
      location.hash = links[Math.max(sel, 0)].getAttribute('href'); closeSearch();
    } else if (e.key === 'Escape') closeSearch();
  });
  sRes.addEventListener('click', closeSearch);
  document.addEventListener('click', e => { if (!e.target.closest('.search-wrap')) sRes.hidden = true; });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); sInput.focus(); }
  });
  function closeSearch() { sRes.hidden = true; sInput.value = ''; sInput.blur(); }

  /* ---------- Renderers ---------- */
  function home() {
    const vizTopics = A.topics.filter(hasViz).map(t => `<a class="pill hasviz" href="#/t/${t.id}">${t.title}</a>`).join('');
    // Home = player state first (hero widgets), then the route map, then why it is a game, then shortcuts
    main.innerHTML = `
      ${A.game.hero()}
      ${A.game.routeMap()}
      ${A.game.deckStrip()}
      ${A.game.bento()}
      <div class="section-head"><div><h2>Learning paths</h2><p>Short cross-milestone routes for a specific role.</p></div></div>
      <div class="grid paths">
        ${path('RAG engineer', ['embeddings', 'chunking', 'naive-rag', 'bm25', 'hybrid-search', 'rrf', 'reranking', 'advanced-rag', 'crag', 'self-rag', 'agentic-rag', 'rag-eval'])}
        ${path('Agent and MCP builder', ['function-calling', 'mcp-overview', 'mcp-architecture', 'mcp-primitives', 'mcp-transports', 'mcp-lifecycle', 'mcp-build-server', 'agent-patterns', 'react-agent', 'multi-agent'])}
        ${path('ML from scratch', ['ml-overview', 'linear-regression', 'gradient-descent', 'logistic-regression', 'decision-tree', 'random-forest', 'gradient-boosting', 'metrics', 'bias-variance'])}
        ${path('Deep learning to Gen AI', ['perceptron-mlp', 'backprop', 'activations', 'optimizers', 'cnn', 'attention', 'transformer', 'diffusion', 'tokenization', 'decoding', 'rlhf-dpo'])}
        ${path('Ship an LLM app to production', ['golden-datasets', 'llm-as-judge', 'eval-gates-ci', 'llm-tracing', 'prompt-caching', 'model-fallbacks', 'docker', 'github-actions', 'canary-releases', 'alerts-dashboards'])}
        ${path('Secure an AI agent', ['owasp-llm-top10', 'prompt-injection', 'indirect-prompt-injection', 'least-privilege-tools', 'tool-sandboxing', 'agent-authorization', 'output-validation', 'audit-logging', 'red-teaming'])}
      </div>
      <div class="section-head"><div><h2>Play with a visualization</h2><p>Each one earns ${5} XP the first time you interact with it.</p></div></div>
      <div class="pills">${vizTopics}</div>
      ${footer()}`;
    A.game.afterHome();   // trail needs real node positions, so it is drawn after layout
    markActive(null);
  }
  function footer() {
    const s = A.site || {};
    return `<footer class="site-footer">AI Atlas: an open, interactive AI engineering reference${s.author ? ` by <a href="${s.url}" target="_blank" rel="noopener">${s.author}</a>` : ''}${s.repo ? ` · <a href="${s.repo}" target="_blank" rel="noopener">GitHub</a>` : ''}. Content is educational; verify specifics (APIs, versions, prices) against official docs. Last updated ${A.updated || ''}.</footer>`;
  }
  function path(title, ids) {
    const ok = ids.filter(i => A.byId[i]);
    const done = ok.filter(i => A.game.isRead(i)).length;
    const items = ok.map((i, n) => `<li class="${A.game.isRead(i) ? 'done' : ''}"><span>${A.game.isRead(i) ? '✓' : n + 1}</span><a href="#/t/${i}">${A.byId[i].title}</a></li>`).join('');
    return `<div class="card path"><div class="w-row"><h3>${title}</h3><span class="chip ${done === ok.length ? 'good' : ''}">${done}/${ok.length}</span></div><ol>${items}</ol></div>`;
  }

  function sectionPage(sid) {
    const s = secById[sid]; if (!s) return notFound();
    let lastGroup = null, html = '';
    topicsOf(sid).forEach(t => {
      if (t.group !== lastGroup) { if (lastGroup !== null) html += '</div>'; html += `<h2 class="home-h">${t.group || 'Topics'}</h2><div class="grid">`; lastGroup = t.group; }
      html += `<a class="card topic-card ${A.game.isRead(t.id) ? 'done' : ''}" href="#/t/${t.id}"><h3>${A.game.isRead(t.id) ? '<span class="tick">✓</span> ' : ''}${t.title}</h3><p>${t.summary || ''}</p>
        <div style="margin-top:10px">${hasViz(t) ? '<span class="pill hasviz">Interactive</span>' : ''}${(t.tags || []).slice(0, 3).map(x => `<span class="pill">${x}</span>`).join('')}</div></a>`;
    });
    html += '</div>';
    main.innerHTML = `${A.game.sectionStage(sid)}${html}${sectionRefs(sid)}${footer()}`;
    markActive(null, sid);
  }

  function topicPage(id) {
    const t = A.byId[id]; if (!t) return notFound();
    const list = A.topics, i = list.indexOf(t), prev = list[i - 1], next = list[i + 1];
    const rel = (t.related || []).filter(r => A.byId[r]).map(r => `<a class="pill" href="#/t/${r}">${A.byId[r].title}</a>`).join('');
    main.innerHTML = `
      ${A.game.topicStage(t)}
      <article class="topic">
        <div class="toc-slot"></div>
        ${t.body || ''}
        ${refsFor(t.id)}
        ${A.game.completionBox(t.id)}
        ${rel ? `<div class="related"><b>Related:</b> ${rel}</div>` : ''}
        <div class="pager">
          ${prev ? `<a href="#/t/${prev.id}"><small>Previous</small>${prev.title}</a>` : '<span></span>'}
          ${next ? `<a class="next" href="#/t/${next.id}"><small>Next</small>${next.title}</a>` : '<span></span>'}
        </div>
        ${footer()}
      </article>`;
    // Auto table of contents when a page has 3+ sections
    const hs = [...main.querySelectorAll('article h2')];
    if (hs.length >= 3) {
      hs.forEach((h, n) => h.id = 'h-' + n);
      main.querySelector('.toc-slot').innerHTML = '<div class="toc"><b>On this page</b>' +
        hs.map(h => `<a href="javascript:void(0)" data-h="${h.id}">${h.textContent}</a>`).join('') + '</div>';
      main.querySelectorAll('.toc a').forEach(a => a.onclick = () => document.getElementById(a.dataset.h).scrollIntoView({ behavior: 'smooth' }));
    }
    enhanceCode(main);
    mountViz(main);
    A.game.bindTopic(id);
    markActive(id, t.section);
    document.title = t.title + ' | AI Atlas';
  }


  /* ---------- Academic references ---------- */
  function refItem(key) {
    const r = A.refs && A.refs.R[key]; if (!r) return '';
    const [au, yr, ti, ve, url] = r;
    const href = url || A.refs.sc(ti);
    // label the link by what it points to, so readers know before clicking
    const label = /arxiv\.org\/abs\/(.+)$/.test(href) ? 'arXiv:' + href.split('/abs/')[1]
      : /scholar\.google/.test(href) ? 'Google Scholar' : new URL(href).hostname.replace(/^www\./, '');
    return `<li>${au} (${yr}). <i>${ti}</i>. ${ve}. <a href="${href}" target="_blank" rel="noopener">${label}</a></li>`;
  }
  function refsFor(id) {
    const keys = (A.refs && A.refs.T[id]) || [];
    return keys.length ? `<h2>References</h2><ol class="refs">${keys.map(refItem).join('')}</ol>` : '';
  }
  function sectionRefs(sid) {
    const seen = new Set();
    topicsOf(sid).forEach(t => ((A.refs && A.refs.T[t.id]) || []).forEach(k => seen.add(k)));
    const keys = [...seen].filter(k => A.refs.R[k]).sort((a, b) => A.refs.R[a][0].localeCompare(A.refs.R[b][0]));
    return keys.length ? `<h2 class="home-h">References for this section</h2><ol class="refs">${keys.map(refItem).join('')}</ol>` : '';
  }

  function notFound() { main.innerHTML = '<h1>Page not found</h1><p>That topic does not exist. <a href="#/">Back to the route</a></p>'; }

  /* ---------- Code blocks: copy button + tiny comment/string highlighter ---------- */
  function enhanceCode(root) {
    root.querySelectorAll('pre > code').forEach(code => {
      const raw = code.textContent;
      // Highlight only comments and strings: cheap, language-agnostic, never breaks code.
      code.innerHTML = code.innerHTML
        .replace(/(^|\n)(\s*)(#[^\n]*|\/\/[^\n]*|-- [^\n]*)/g, '$1$2<span class="cm">$3</span>');
      const b = document.createElement('button'); b.className = 'copy'; b.textContent = 'copy';
      b.onclick = () => {
        // clipboard can be refused (sandboxed frames, http): fail quietly instead of throwing
        Promise.resolve(navigator.clipboard?.writeText(raw)).then(() => b.textContent = 'copied ✓', () => b.textContent = 'select & copy').finally(() => setTimeout(() => b.textContent = 'copy', 1400));
      };
      code.parentElement.append(b);
    });
  }

  function mountViz(root) {
    root.querySelectorAll('.viz[data-viz]').forEach(el => {
      const f = A.viz[el.dataset.viz];
      if (!f) { el.textContent = 'Visualization not found: ' + el.dataset.viz; return; }
      try { f(el, el.dataset.arg); } catch (err) { console.error(err); el.textContent = 'Visualization error: ' + err.message; }
    });
  }

  /* ---------- Router ---------- */
  function route() {
    A.vizCleanup?.forEach(fn => fn()); A.vizCleanup = []; // stop running animations
    const h = location.hash.replace(/^#\/?/, '');
    const [kind, id] = h.split('/');
    document.body.classList.remove('nav-open');
    // reading pages keep the sidebar; game pages (home, quizzes, progress) use the full width
    document.body.classList.toggle('wide', !(kind === 't' || kind === 's'));
    document.title = 'AI Atlas: Interactive AI engineering reference';
    if (kind === 't') topicPage(id);
    else if (kind === 's') sectionPage(id);
    else if (kind === 'quiz') { A.game.quizPage(id || 'final'); markActive(null); document.title = 'Knowledge test | AI Atlas'; }
    else if (kind === 'progress') { A.game.progressPage(); markActive(null); document.title = 'Progress | AI Atlas'; }
    else if (kind === 'decks') { A.game.decksPage(); markActive(null); document.title = 'Concept decks | AI Atlas'; }
    else home();
    window.scrollTo(0, 0);
    // #/decks/<id> jumps to one deck after render
    if (kind === 'decks' && id) { const d = document.getElementById('deck-' + id); if (d) d.scrollIntoView({ block: 'start' }); }
  }
  // keep scroll position when re-rendering the same page after a progress change
  const rerender = () => { const y = window.scrollY; route(); window.scrollTo(0, y); };
  A.game.init({ main, topicsOf, hasViz, footer, refreshSidebar, rerender });
  // A link to the page you are already on (e.g. "Final test" from its own results) should still reload that view
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#/"]');
    if (a && !a.target && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); }
  });
  buildSidebar();
  window.addEventListener('hashchange', route);
  route();
})();
