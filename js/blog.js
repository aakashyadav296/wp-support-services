/* Blog index interaction: category pills + live search + ?page= pagination.
   Progressive enhancement: static cards render fully without JS. */
(function () {
  'use strict';
  var grid = document.getElementById('blog-grid');
  if (!grid) return;
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.blog-card'));
  var pills = Array.prototype.slice.call(document.querySelectorAll('.bpill'));
  var search = document.getElementById('blog-search');
  var countEl = document.getElementById('blog-count');
  var pager = document.getElementById('blog-pager');
  var nums = document.getElementById('bpage-nums');
  var prev = document.getElementById('bpage-prev');
  var next = document.getElementById('bpage-next');
  var empty = document.getElementById('blog-empty');
  var PER_PAGE = 6;

  var state = { filter: 'all', q: '', page: 1 };

  function readPage() {
    var m = (location.search || '').match(/[?&]page=(\d+)/);
    return m ? Math.max(1, parseInt(m[1], 10) || 1) : 1;
  }
  function writePage(n, replace) {
    var url = location.pathname + (n > 1 ? '?page=' + n : '') + location.hash;
    try {
      history[replace ? 'replaceState' : 'pushState']({ page: n }, '', url);
    } catch (e) { /* file:// fallback: no history */ }
  }

  function visible() {
    var q = state.q.trim().toLowerCase();
    return cards.filter(function (c) {
      var okGroup = state.filter === 'all' || c.getAttribute('data-group') === state.filter;
      var okQ = !q || (c.getAttribute('data-search') || '').indexOf(q) !== -1;
      return okGroup && okQ;
    });
  }

  function render(replace) {
    var list = visible();
    var pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    if (state.page > pages) state.page = pages;
    var from = (state.page - 1) * PER_PAGE;
    var show = {};
    list.forEach(function (c, i) { show[i >= from && i < from + PER_PAGE] = c; });
    cards.forEach(function (c) { c.hidden = true; });
    Object.keys(show).forEach(function (k) { show[k].hidden = false; });
    if (countEl) {
      countEl.textContent = list.length
        ? 'Showing ' + (from + 1) + '–' + Math.min(from + PER_PAGE, list.length) + ' of ' + list.length + ' guides'
        : '';
    }
    empty.hidden = list.length > 0;
    grid.style.display = list.length ? '' : 'none';
    if (pager) pager.hidden = list.length <= PER_PAGE;
    if (nums) {
      nums.innerHTML = '';
      for (var i = 1; i <= pages; i++) {
        (function (n) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'bnum' + (n === state.page ? ' active' : '');
          b.textContent = n;
          b.setAttribute('aria-label', 'Page ' + n);
          b.addEventListener('click', function () {
            state.page = n; writePage(n); render(true);
            var anchor = document.querySelector('.blog-controls');
            if (anchor) anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
          nums.appendChild(b);
        })(i);
      }
    }
    if (prev) prev.disabled = state.page <= 1;
    if (next) next.disabled = state.page >= pages;
    pills.forEach(function (p) {
      p.classList.toggle('active', p.getAttribute('data-filter') === state.filter);
    });
    if (search) search.value = state.q;
  }

  pills.forEach(function (p) {
    p.addEventListener('click', function () {
      state.filter = p.getAttribute('data-filter');
      state.page = 1;
      render();
    });
  });
  var t;
  if (search) {
    search.addEventListener('input', function () {
      clearTimeout(t);
      var v = search.value;
      t = setTimeout(function () { state.q = v; state.page = 1; render(true); }, 140);
    });
  }
  if (prev) prev.addEventListener('click', function () { if (state.page > 1) { state.page--; writePage(state.page); render(true); } });
  if (next) next.addEventListener('click', function () { state.page++; writePage(state.page); render(true); });
  window.addEventListener('popstate', function () { state.page = readPage(); render(true); });

  state.page = readPage();
  render(true);
})();