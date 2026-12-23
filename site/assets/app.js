(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var base = root.getAttribute('data-root') || '';
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------- tema ---------- */
  function currentTheme() {
    return root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }
  $('.theme-btn').addEventListener('click', function () {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    store.set('theme', next);
  });

  /* ---------- estilo visual ---------- */
  var pick = $('.style-pick'), smenu = $('.style-menu'), sbtn = $('.style-btn');
  var markStyle = function () {
    var cur = root.dataset.style || 'hibrido';
    $$('button[data-style]', smenu).forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.style === cur)); });
  };
  markStyle();
  sbtn.addEventListener('click', function (e) { e.stopPropagation(); smenu.hidden = !smenu.hidden; sbtn.setAttribute('aria-expanded', String(!smenu.hidden)); });
  smenu.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-style]'); if (!b) return;
    root.dataset.style = b.dataset.style; store.set('style', b.dataset.style); markStyle(); smenu.hidden = true;
  });
  doc.addEventListener('click', function (e) { if (!pick.contains(e.target)) { smenu.hidden = true; sbtn.setAttribute('aria-expanded', 'false'); } });

  /* ---------- menu mobile ---------- */
  var menuBtn = $('.menu-btn');
  menuBtn.addEventListener('click', function () { doc.body.classList.toggle('menu-open'); });
  $('.scrim').addEventListener('click', function () { doc.body.classList.remove('menu-open'); });
  $$('.sidebar a').forEach(function (a) { a.addEventListener('click', function () { doc.body.classList.remove('menu-open'); }); });

  // mantém o item ativo da sidebar visível
  var active = $('.side-link.active');
  if (active) {
    var sb = $('.sidebar');
    var top = active.getBoundingClientRect().top - sb.getBoundingClientRect().top;
    if (top > sb.clientHeight - 80 || top < 0) sb.scrollTop += top - sb.clientHeight / 3;
  }

  /* ---------- copiar código ---------- */
  doc.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.copy');
    if (!btn) return;
    var code = btn.closest('.code').querySelector('code');
    var text = code.innerText;
    var done = function () {
      btn.textContent = 'Copiado!'; btn.classList.add('ok');
      setTimeout(function () { btn.textContent = 'Copiar'; btn.classList.remove('ok'); }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
    function fallback() {
      var ta = doc.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      doc.body.appendChild(ta); ta.select();
      try { doc.execCommand('copy'); done(); } catch (err) {}
      doc.body.removeChild(ta);
    }
  });

  /* ---------- índice "nesta página" (scrollspy) ---------- */
  var tocLinks = $$('.toc a');
  if (tocLinks.length) {
    var heads = tocLinks.map(function (a) { return doc.getElementById(a.getAttribute('href').slice(1)); });
    var current = -1, ticking = false;
    var spy = function () {
      ticking = false;
      var idx = 0;
      for (var i = 0; i < heads.length; i++) {
        if (heads[i] && heads[i].getBoundingClientRect().top <= 110) idx = i; else if (heads[i]) break;
      }
      if (window.innerHeight + window.scrollY >= doc.body.scrollHeight - 4) idx = heads.length - 1;
      if (idx === current) return;
      current = idx;
      tocLinks.forEach(function (a, i) { a.classList.toggle('on', i === idx); });
      var box = tocLinks[idx].closest('.toc-in');
      if (box) {
        var r = tocLinks[idx].getBoundingClientRect(), b = box.getBoundingClientRect();
        if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += r.top - b.top - b.height / 3;
      }
    };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
    spy();
  }

  /* ---------- checklist persistente ---------- */
  var tasks = $$('.task-list-item input[type=checkbox]');
  if (tasks.length) {
    var key = 'chk:' + location.pathname;
    var saved = {};
    try { saved = JSON.parse(store.get(key) || '{}'); } catch (e) {}
    var bar = doc.createElement('div');
    bar.className = 'progress';
    bar.innerHTML = '<span class="p-t"></span><div class="bar"><i></i></div>';
    var firstList = tasks[0].closest('ul');
    var h = $('.doc h2');
    var anchorEl = $('.doc > .hero-doc');
    (anchorEl || $('.doc')).insertAdjacentElement('afterend', bar);
    var update = function () {
      var done = tasks.filter(function (t) { return t.checked; }).length;
      $('.p-t', bar).textContent = done + ' de ' + tasks.length + ' itens marcados';
      $('.bar i', bar).style.width = (tasks.length ? (100 * done / tasks.length) : 0) + '%';
    };
    tasks.forEach(function (t, i) {
      t.disabled = false;
      t.checked = !!saved[i];
      var li = t.closest('li'); if (li) li.classList.toggle('done', t.checked);
      t.addEventListener('change', function () {
        saved[i] = t.checked ? 1 : 0;
        if (li) li.classList.toggle('done', t.checked);
        store.set(key, JSON.stringify(saved));
        update();
      });
    });
    update();
  }

  /* ---------- busca ---------- */
  var modal = $('.search-modal'), input = $('input', modal), list = $('.sm-res', modal);
  var index = null, loading = false, sel = 0, results = [];
  var norm = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  var escHtml = function (s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };

  function loadIndex(cb) {
    if (index) return cb();
    if (loading) return;
    loading = true;
    var s = doc.createElement('script');
    s.src = base + 'assets/search-index.js';
    s.onload = function () {
      index = (window.SEARCH_INDEX || []).map(function (e) {
        e._h = norm(e.h || ''); e._p = norm(e.p); e._t = norm(e.t); return e;
      });
      cb();
    };
    doc.head.appendChild(s);
  }
  function openSearch() {
    modal.hidden = false; input.value = ''; list.innerHTML = '';
    input.focus();
    loadIndex(function () { run(); });
  }
  function closeSearch() { modal.hidden = true; }
  function highlight(text, terms) {
    var out = escHtml(text);
    terms.forEach(function (t) {
      if (t.length < 2) return;
      var re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
      out = out.replace(re, '<mark>$1</mark>');
    });
    return out;
  }
  function snippet(e, terms) {
    var t = e.t, nt = e._t, pos = -1;
    for (var i = 0; i < terms.length; i++) { pos = nt.indexOf(terms[i]); if (pos >= 0) break; }
    if (pos < 0) return t.slice(0, 170);
    var start = Math.max(0, pos - 50);
    return (start > 0 ? '… ' : '') + t.slice(start, start + 190) + (start + 190 < t.length ? ' …' : '');
  }
  function run() {
    if (!index) return;
    var q = norm(input.value.trim());
    if (!q) { list.innerHTML = '<li class="sm-empty">Digite para buscar em todas as fases.</li>'; results = []; return; }
    var terms = q.split(/\s+/).filter(Boolean);
    var scored = [];
    index.forEach(function (e) {
      var s = 0, ok = true;
      for (var i = 0; i < terms.length; i++) {
        var t = terms[i], hit = 0;
        if (e._h.indexOf(t) >= 0) hit += 12;
        if (e._p.indexOf(t) >= 0) hit += 6;
        var idx = e._t.indexOf(t);
        if (idx >= 0) {
          hit += 2;
          var c = 0, p = idx; while (p >= 0 && c < 6) { c++; p = e._t.indexOf(t, p + t.length); }
          hit += c;
        }
        if (!hit) { ok = false; break; }
        s += hit;
      }
      if (ok) { if (e._h === q) s += 20; scored.push([s, e]); }
    });
    scored.sort(function (a, b) { return b[0] - a[0]; });
    results = scored.slice(0, 12).map(function (x) { return x[1]; });
    sel = 0;
    if (!results.length) { list.innerHTML = '<li class="sm-empty">Nada encontrado para “' + escHtml(input.value) + '”.</li>'; return; }
    list.innerHTML = results.map(function (e, i) {
      var title = e.h ? highlight(e.h, terms) + ' <small>· ' + escHtml(e.p) + '</small>' : highlight(e.p, terms);
      return '<li role="option"' + (i === 0 ? ' class="sel"' : '') + '><a href="' + base + e.u + '"><div class="sm-f">' + escHtml(e.f) + '</div><div class="sm-t">' + title + '</div><div class="sm-s">' + highlight(snippet(e, terms), terms) + '</div></a></li>';
    }).join('');
  }
  function move(d) {
    var items = $$('li', list); if (!results.length) return;
    items[sel].classList.remove('sel');
    sel = (sel + d + results.length) % results.length;
    items[sel].classList.add('sel');
    items[sel].scrollIntoView({ block: 'nearest' });
  }
  $('.search-btn').addEventListener('click', openSearch);
  input.addEventListener('input', run);
  modal.addEventListener('mousedown', function (e) { if (e.target === modal) closeSearch(); });
  list.addEventListener('click', function () { closeSearch(); });
  doc.addEventListener('keydown', function (e) {
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || ''));
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); modal.hidden ? openSearch() : closeSearch(); return; }
    if (e.key === '/' && !typing && modal.hidden) { e.preventDefault(); openSearch(); return; }
    if (modal.hidden) return;
    if (e.key === 'Escape') closeSearch();
    else if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter' && results[sel]) { location.href = base + results[sel].u; closeSearch(); }
  });
})();

/* ---------- quiz interativo ---------- */
(function () {
  'use strict';
  var quiz = document.querySelector('.quiz');
  if (!quiz) return;
  var itens = [].slice.call(quiz.querySelectorAll('.q-item'));
  var placar = quiz.querySelector('.quiz-placar');
  var respondidas = 0, acertos = 0;

  itens.forEach(function (item) {
    var alts = [].slice.call(item.querySelectorAll('.q-alt'));
    var fb = item.querySelector('.q-fb');
    alts.forEach(function (alt) {
      alt.addEventListener('click', function () {
        if (item.dataset.respondida) return;
        item.dataset.respondida = '1';
        var ok = alt.dataset.ok === '1';
        respondidas++; if (ok) acertos++;
        alts.forEach(function (a) {
          a.disabled = true;
          if (a.dataset.ok === '1') a.classList.add('certa');
        });
        if (!ok) alt.classList.add('errada');
        if (fb && fb.textContent.trim()) fb.hidden = false;
        if (placar) {
          placar.hidden = false;
          placar.textContent = acertos + ' de ' + respondidas + ' certas' +
            (respondidas === itens.length
              ? (acertos === itens.length ? ' — fase dominada.' : ' — revise as seções das que errou.')
              : '');
        }
      });
    });
  });
})();
