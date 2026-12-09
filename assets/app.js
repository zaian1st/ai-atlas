/* AI Atlas app: hash router + sidebar + search + topic rendering.
   Hash routing (#/t/id) is used on purpose: GitHub Pages has no server-side
   rewrites, so path-based routing would 404 on refresh. */
(function () {
  const A = window.ATLAS;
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
    A.sections.forEach(sec => {
      const wrap = document.createElement('div');
      wrap.className = 'nav-sec'; wrap.dataset.sec = sec.id;
      const b = document.createElement('button');
      b.innerHTML = `<span>${sec.icon}</span><span>${sec.title}</span><span class="caret">›</span>`;
      b.onclick = () => wrap.classList.toggle('open');
      const items = document.createElement('div'); items.className = 'nav-items';
      let html = `<a href="#/s/${sec.id}">Overview</a>`, lastGroup = null;
      topicsOf(sec.id).forEach(t => {
        if (t.group && t.group !== lastGroup) { html += `<div class="nav-group">${t.group}</div>`; lastGroup = t.group; }
        html += `<a href="#/t/${t.id}" data-id="${t.id}">${t.title}${hasViz(t) ? '<span class="vz" title="interactive">●</span>' : ''}</a>`;
      });
      items.innerHTML = html;
      wrap.append(b, items); sidebar.append(wrap);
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
    const nViz = A.topics.filter(hasViz).length;
    const cards = A.sections.map(s => `
      <a class="card" href="#/s/${s.id}" style="border-top:4px solid ${s.color}">
        <div class="ico">${s.icon}</div><h3>${s.title}</h3><p>${s.desc}</p>
        <div class="count">${topicsOf(s.id).length} topics · ${topicsOf(s.id).filter(hasViz).length} interactive</div>
      </a>`).join('');
    const vizTopics = A.topics.filter(hasViz).map(t => `<a class="pill viz" href="#/t/${t.id}">${t.title}</a>`).join('');
    main.innerHTML = `
      <section class="hero">
        <h1>The interactive <span>AI engineering</span> atlas</h1>
        <div class="stats">
          <div class="stat"><b>${A.topics.length}</b><span>topics</span></div>
          <div class="stat"><b>${nViz}</b><span>interactive visualizations</span></div>
          <div class="stat"><b>${A.sections.length}</b><span>sections</span></div>
          <div class="stat"><b>0</b><span>trackers, ads or sign-ups</span></div>
        </div>
      </section>
      <div class="grid">${cards}</div>
      <h2 class="home-h">▶ Interactive visualizations</h2>
      <div>${vizTopics}</div>
      <h2 class="home-h">Suggested learning paths</h2>
      <div class="grid">
        ${path('RAG engineer', ['embeddings', 'chunking', 'naive-rag', 'bm25', 'hybrid-search', 'rrf', 'reranking', 'advanced-rag', 'crag', 'self-rag', 'agentic-rag', 'rag-eval'])}
        ${path('Agent / MCP builder', ['function-calling', 'mcp-overview', 'mcp-architecture', 'mcp-primitives', 'mcp-transports', 'mcp-lifecycle', 'mcp-build-server', 'agent-patterns', 'react-agent', 'multi-agent'])}
        ${path('ML from scratch', ['ml-overview', 'linear-regression', 'gradient-descent', 'logistic-regression', 'decision-tree', 'random-forest', 'gradient-boosting', 'metrics', 'bias-variance'])}
        ${path('Deep learning to LLMs', ['perceptron-mlp', 'backprop', 'activations', 'optimizers', 'cnn', 'rnn-lstm', 'attention', 'transformer', 'tokenization', 'decoding', 'rlhf-dpo'])}
      </div>
      ${footer()}`;
    markActive(null);
  }
  function footer() {
    const s = A.site || {};
    return `<footer class="site-footer">AI Atlas: an open, interactive AI engineering reference${s.author ? ` by <a href="${s.url}" target="_blank" rel="noopener">${s.author}</a>` : ''}${s.repo ? ` · <a href="${s.repo}" target="_blank" rel="noopener">GitHub</a>` : ''}. Content is educational; verify specifics (APIs, versions, prices) against official docs. Last updated ${A.updated || ''}.</footer>`;
  }
  function path(title, ids) {
    const items = ids.filter(i => A.byId[i]).map((i, n) => `<div style="font-size:14px">${n + 1}. <a href="#/t/${i}">${A.byId[i].title}</a></div>`).join('');
    return `<div class="card"><h3>${title}</h3>${items}</div>`;
  }

  function sectionPage(sid) {
    const s = secById[sid]; if (!s) return notFound();
    let lastGroup = null, html = '';
    topicsOf(sid).forEach(t => {
      if (t.group !== lastGroup) { if (lastGroup !== null) html += '</div>'; html += `<h2 class="home-h">${t.group || 'Topics'}</h2><div class="grid">`; lastGroup = t.group; }
      html += `<a class="card topic-card" href="#/t/${t.id}"><h3>${t.title}</h3><p>${t.summary || ''}</p>
        <div style="margin-top:8px">${hasViz(t) ? '<span class="pill viz">● interactive</span>' : ''}${(t.tags || []).slice(0, 3).map(x => `<span class="pill">${x}</span>`).join('')}</div></a>`;
    });
    html += '</div>';
    main.innerHTML = `<div class="crumbs"><a href="#/">Home</a> › ${s.title}</div>
      <section class="hero"><h1>${s.icon} ${s.title}</h1><p>${s.desc}</p></section>${html}${sectionRefs(sid)}${footer()}`;
    markActive(null, sid);
  }

  function topicPage(id) {
    const t = A.byId[id]; if (!t) return notFound();
    const s = secById[t.section];
    const list = A.topics, i = list.indexOf(t), prev = list[i - 1], next = list[i + 1];
    const rel = (t.related || []).filter(r => A.byId[r]).map(r => `<a class="pill" href="#/t/${r}">${A.byId[r].title}</a>`).join('');
    main.innerHTML = `
      <article class="topic">
        <div class="crumbs"><a href="#/">Home</a> › <a href="#/s/${s.id}">${s.title}</a>${t.group ? ' › ' + t.group : ''}</div>
        <h1>${t.title}</h1>
        ${t.summary ? `<p class="lede">${t.summary}</p>` : ''}
        <div class="toc-slot"></div>
        ${t.body || ''}
        ${refsFor(t.id)}
        ${rel ? `<div class="related"><b>Related:</b> ${rel}</div>` : ''}
        <div class="pager">
          ${prev ? `<a href="#/t/${prev.id}"><small>← Previous</small>${prev.title}</a>` : '<span></span>'}
          ${next ? `<a class="next" href="#/t/${next.id}"><small>Next →</small>${next.title}</a>` : '<span></span>'}
        </div>
        ${footer()}
      </article>`;
    // Auto table of contents when a page has 3+ sections
    const hs = [...main.querySelectorAll('article h2')];
    if (hs.length >= 3) {
      hs.forEach((h, n) => h.id = 'h-' + n);
      main.querySelector('.toc-slot').innerHTML = '<div class="toc"><b>On this page</b><br>' +
        hs.map(h => `<a href="javascript:void(0)" data-h="${h.id}">${h.textContent}</a>`).join('') + '</div>';
      main.querySelectorAll('.toc a').forEach(a => a.onclick = () => document.getElementById(a.dataset.h).scrollIntoView({ behavior: 'smooth' }));
    }
    enhanceCode(main);
    mountViz(main);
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

  function notFound() { main.innerHTML = '<h1>Not found</h1><p><a href="#/">Back home</a></p>'; }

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
    document.title = 'AI Atlas: Interactive AI engineering reference';
    if (kind === 't') topicPage(id);
    else if (kind === 's') sectionPage(id);
    else home();
    window.scrollTo(0, 0);
  }
  buildSidebar();
  window.addEventListener('hashchange', route);
  route();
})();
