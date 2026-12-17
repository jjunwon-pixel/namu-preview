/* Namu spa-web — language switch (ko / en / vi)
   Translations live in the HTML as data-ko / data-en / data-vi attributes,
   so every page works without a build step and with JS disabled (Korean default). */
(function () {
  'use strict';
  var LANGS = ['ko', 'en', 'vi'];
  var KEY = 'namu-spa-lang';

  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }

  function detect() {
    var q = null;
    try { q = new URLSearchParams(location.search).get('lang'); } catch (e) {}
    if (q && LANGS.indexOf(q) > -1) return q;
    var saved = read(KEY);
    if (saved && LANGS.indexOf(saved) > -1) return saved;
    var nav = (navigator.language || 'ko').slice(0, 2).toLowerCase();
    return LANGS.indexOf(nav) > -1 ? nav : 'ko';
  }

  function apply(lang) {
    if (LANGS.indexOf(lang) < 0) lang = 'ko';
    document.documentElement.setAttribute('lang', lang);

    var i, node, val;

    // text content
    var texts = document.querySelectorAll('[data-ko]');
    for (i = 0; i < texts.length; i++) {
      node = texts[i];
      val = node.getAttribute('data-' + lang);
      if (val !== null) node.innerHTML = val;
    }
    // placeholders
    var phs = document.querySelectorAll('[data-ph-ko]');
    for (i = 0; i < phs.length; i++) {
      node = phs[i];
      val = node.getAttribute('data-ph-' + lang);
      if (val !== null) node.setAttribute('placeholder', val);
    }
    // page title (decode entities such as &amp; before assigning)
    var title = document.querySelector('title');
    if (title) {
      val = title.getAttribute('data-' + lang);
      if (val) {
        var tmp = document.createElement('textarea');
        tmp.innerHTML = val;
        document.title = tmp.value;
      }
    }
    // <option> labels are covered by [data-ko] above (textContent path works),
    // but they must also refresh the select's displayed value.
    var selects = document.querySelectorAll('select');
    for (i = 0; i < selects.length; i++) {
      var s = selects[i], v = s.value;
      s.value = v;
    }
    // tabs
    var btns = document.querySelectorAll('[data-lang-btn]');
    for (i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-lang-btn') === lang ? 'true' : 'false');
    }
    write(KEY, lang);

    try {
      document.dispatchEvent(new CustomEvent('namu:lang', { detail: { lang: lang } }));
    } catch (e) {}
  }

  function bind() {
    var btns = document.querySelectorAll('[data-lang-btn]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        apply(this.getAttribute('data-lang-btn'));
      });
    }
    apply(detect());
  }

  window.NamuLang = { apply: apply, current: function () { return document.documentElement.lang || 'ko'; } };

  // money helper used by the booking script
  window.Namu = window.Namu || {};
  window.Namu.vnd = function (n) {
    try { return new Intl.NumberFormat('vi-VN').format(n) + '₫'; }
    catch (e) { return n.toLocaleString('en-US') + '₫'; }
  };
  window.Namu.usd = function (n) {
    var v = n / 26000; // rough on-page reference rate; owner-facing copy only
    return '≈ $' + (v < 10 ? v.toFixed(1) : Math.round(v));
  };
  window.Namu.toast = function (msg) {
    var t = document.getElementById('toast');
    if (!t) { alert(msg); return; }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(window.Namu._toastTimer);
    window.Namu._toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3600);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
