(function () {
  'use strict';

  // 1. Mobile Navigation Drawer
  var navToggle = document.querySelector('.nav-toggle');
  var navLinks = document.querySelector('.nav-links');
  if (navToggle && navLinks) {
    navToggle.addEventListener('click', function () {
      var expanded = navLinks.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    });
  }

  // 2. FAQ Accordion + Search Filter
  var faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(function (item, idx) {
    var btn = item.querySelector('.faq-question');
    if (!btn) return;
    if (idx < 2 && !item.classList.contains('closed-init')) {
      item.classList.add('open');
    }
    btn.addEventListener('click', function () {
      item.classList.toggle('open');
    });
  });

  var faqSearch = document.querySelector('[data-faq-search]');
  if (faqSearch) {
    faqSearch.addEventListener('input', function () {
      var kw = faqSearch.value.trim().toLowerCase();
      faqItems.forEach(function (item) {
        var text = item.textContent.toLowerCase();
        var match = !kw || text.indexOf(kw) !== -1;
        item.style.display = match ? '' : 'none';
        if (kw && match) item.classList.add('open');
      });
    });
  }

  // 3. Pricing Cycle Switcher (月付 / 季付 / 年付)
  var pricingTabs = document.querySelectorAll('[data-billing-cycle]');
  var priceNodes = document.querySelectorAll('[data-price-month]');
  if (pricingTabs.length && priceNodes.length) {
    pricingTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var cycle = tab.getAttribute('data-billing-cycle');
        pricingTabs.forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        priceNodes.forEach(function (node) {
          var val = node.getAttribute('data-price-' + cycle);
          var label = node.parentElement.querySelector('.price-period');
          if (val) node.textContent = val;
          if (label) {
            var desc = node.getAttribute('data-period-' + cycle);
            if (desc) label.textContent = desc;
          }
        });
      });
    });
  }

  // 4. Articles Category Filter & Live Search
  var filterBtns = document.querySelectorAll('[data-cat-filter]');
  var articleCards = document.querySelectorAll('[data-article-cat]');
  var articleSearch = document.querySelector('[data-article-search]');
  var activeCat = 'all';

  function refreshArticles() {
    var q = articleSearch ? articleSearch.value.trim().toLowerCase() : '';
    articleCards.forEach(function (card) {
      var cat = card.getAttribute('data-article-cat') || '';
      var catMatch = activeCat === 'all' || cat === activeCat;
      var textMatch = !q || card.textContent.toLowerCase().indexOf(q) !== -1;
      card.style.display = (catMatch && textMatch) ? '' : 'none';
    });
  }

  if (filterBtns.length) {
    // Support ?cat= URL query param
    try {
      var params = new URLSearchParams(window.location.search);
      var urlCat = params.get('cat');
      if (urlCat) activeCat = urlCat;
    } catch (e) {}

    filterBtns.forEach(function (btn) {
      var c = btn.getAttribute('data-cat-filter');
      if (c === activeCat) {
        filterBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
      }
      btn.addEventListener('click', function () {
        activeCat = c;
        filterBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        refreshArticles();
      });
    });
    refreshArticles();
  }
  if (articleSearch) {
    articleSearch.addEventListener('input', refreshArticles);
  }

  // 5. Auto-build TOC & ScrollSpy for Documentation / Articles
  var tocList = document.querySelector('[data-auto-toc]');
  var prose = document.querySelector('.prose');
  if (tocList && prose) {
    var headings = prose.querySelectorAll('h2');
    if (headings.length && tocList.children.length === 0) {
      headings.forEach(function (h, i) {
        if (!h.id) h.id = 'sec-' + (i + 1);
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = '#' + h.id;
        a.textContent = h.textContent;
        li.appendChild(a);
        tocList.appendChild(li);
      });
    }
  }

  // 6. Code Copy Button Enhancement
  var pres = document.querySelectorAll('.prose pre, .code-block');
  pres.forEach(function (pre) {
    if (pre.querySelector('.copy-btn')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.textContent = '复制配置';
    btn.addEventListener('click', function () {
      var raw = pre.innerText.replace('复制配置', '').replace('已复制', '').trim();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(raw).then(function () {
          btn.textContent = '已复制';
          setTimeout(function () { btn.textContent = '复制配置'; }, 1600);
        });
      }
    });
    pre.appendChild(btn);
  });
})();
