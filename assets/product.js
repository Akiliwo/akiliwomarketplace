/* Product pages (p/*.html): photo gallery with thumbnails + tap-to-enlarge, review form, Christmas note. */
(function () {
  'use strict';
  /* ---- gallery ---- */
  document.querySelectorAll('[data-gallery]').forEach(function (g) {
    var slides = g.querySelectorAll('.g-slide'), thumbs = g.querySelectorAll('.g-thumb'), i = 0;
    function show(n) {
      i = (n + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle('on', k === i); });
      thumbs.forEach(function (t, k) { t.classList.toggle('on', k === i); });
    }
    thumbs.forEach(function (t, k) { t.addEventListener('click', function () { show(k); }); });
    var prev = g.querySelector('.g-nav.prev'), next = g.querySelector('.g-nav.next');
    if (prev) prev.addEventListener('click', function () { show(i - 1); });
    if (next) next.addEventListener('click', function () { show(i + 1); });
    // swipe on phones
    var x0 = null, main = g.querySelector('.g-main');
    main.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, {passive: true});
    main.addEventListener('touchend', function (e) {
      if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40 && slides.length > 1) show(i + (dx < 0 ? 1 : -1));
    });
    // tap to enlarge
    var zoomSrcs = Array.prototype.map.call(g.querySelectorAll('img[data-zoom]'), function (im) { return {src: im.getAttribute('data-zoom'), alt: im.alt}; });
    main.addEventListener('click', function (e) {
      var im = e.target.closest('img[data-zoom]');
      if (im) openZoom(zoomSrcs, zoomSrcs.findIndex(function (z) { return z.src === im.getAttribute('data-zoom'); }));
    });
  });

  var dlg;
  function openZoom(list, at) {
    if (!list.length) return;
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'zoom';
      dlg.innerHTML = '<button type="button" class="z-close" aria-label="Close">✕ Close</button><img alt=""><button type="button" class="z-nav prev" aria-label="Previous photo">‹</button><button type="button" class="z-nav next" aria-label="Next photo">›</button><span class="z-count"></span>';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('.z-close')) dlg.close(); });
    }
    var img = dlg.querySelector('img'), cnt = dlg.querySelector('.z-count'), k = Math.max(0, at);
    function go(n) { k = (n + list.length) % list.length; img.src = list[k].src; img.alt = list[k].alt; cnt.textContent = (k + 1) + ' / ' + list.length; }
    dlg.querySelector('.z-nav.prev').onclick = function () { go(k - 1); };
    dlg.querySelector('.z-nav.next').onclick = function () { go(k + 1); };
    dlg.querySelectorAll('.z-nav').forEach(function (b) { b.hidden = list.length < 2; });
    dlg.onkeydown = function (e) { if (e.key === 'ArrowLeft') go(k - 1); if (e.key === 'ArrowRight') go(k + 1); };
    go(k);
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  /* ---- review form: opens the buyer's email app with the review (owner approves before it is published) ---- */
  document.querySelectorAll('[data-review-form]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = new FormData(f);
      var body = 'Product: ' + f.getAttribute('data-title') + '\nPage: ' + location.href.split('#')[0] +
        '\nName: ' + d.get('name') + '\nRating: ' + d.get('rating') + ' out of 5\n\nReview:\n' + d.get('comment') +
        '\n\n(I agree that Akiliwo Marketplace may show my first name, rating and review on its website.)';
      location.href = 'mailto:info@akiliwomarketplace.com?subject=' + encodeURIComponent('Product review: ' + f.getAttribute('data-title')) + '&body=' + encodeURIComponent(body);
      var p = f.querySelector('.small');
      if (p) p.textContent = 'Thank you! Your email app should open with your review — press Send there. Reviews are checked before they appear here.';
    });
  });
})();

/* ---- Christmas delivery note (also used on the homepage) ---- */
window.akChristmasNote = function () {
  var now = new Date(), y = now.getFullYear();
  if (now.getMonth() !== 11) return '';
  var fmt = function (iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric'}); };
  var orderBy = String(window.AKILIWO_CHRISTMAS_ORDER_BY || '').trim(), shipBy = String(window.AKILIWO_USPS_SHIP_BY || '').trim();
  var last = orderBy || shipBy;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(last) || +last.slice(0, 4) !== y) return '';
  var today = y + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  if (today > last) return '';
  return orderBy
    ? '🎄 <b>Christmas delivery:</b> order by ' + fmt(orderBy) + ' for delivery by Christmas. Standard delivery is 5–8 business days.'
    : '🎄 <b>Christmas delivery:</b> please order as soon as possible. USPS asks that packages ship by ' + fmt(shipBy) + ' for delivery by Christmas. Standard delivery is 5–8 business days.';
};
(function () {
  var el = document.querySelector('[data-xmas-note]');
  if (!el) return;
  var isXmas = el.getAttribute('data-xmas-note') === 'always' || /christmas/i.test((document.querySelector('.p-head .cat') || {}).textContent || '') || /christmas/i.test(document.title);
  var t = isXmas ? window.akChristmasNote() : '';
  if (t) { el.innerHTML = t; el.hidden = false; }
})();
