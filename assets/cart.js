/* Akiliwo Marketplace shopping cart (every page).
   - Saved in the visitor's browser (localStorage "ak_cart"): [{id, qty}], ids from assets/checkout-products.json.
   - Adds a cart button with item count to every element with data-cart-slot, and a slide-in cart panel.
   - Any element with data-add-to-cart="<id>" adds that product (qty 1).
   - Checkout goes to checkout.html?from=cart, which reads the same cart.
   Shipping rule (must match _stripe/worker.js and checkout.html): $5.99, FREE when the subtotal is $50+
   (or when every item in the order is marked freeShipping). Tax is not charged (Tax: $0.00). */
(function () {
  'use strict';
  var me = document.currentScript;
  var BASE = (me && me.src ? me.src : '').replace(/assets\/cart\.js.*$/, '');
  var KEY = 'ak_cart', SHIPPING = 5.99, FREE_FROM = 50, MAX_QTY = 10;
  var catalog = null, cart = load(), listeners = [];

  function load() {
    try {
      var a = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(a) ? a.filter(function (x) { return x && typeof x.id === 'string' && x.qty > 0; }) : [];
    } catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {}
    changed();
  }
  function changed() { render(); listeners.forEach(function (f) { try { f(); } catch (e) {} }); }

  var money = function (n) { return '$' + (Math.round(n * 100) / 100).toFixed(2); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); };

  var ready = fetch(BASE + 'assets/checkout-products.json', {cache: 'no-cache'})
    .then(function (r) { if (!r.ok) throw new Error('load'); return r.json(); })
    .then(function (c) {
      catalog = c;
      // drop items that no longer exist or are sold out; respect stock limits
      var before = JSON.stringify(cart);
      cart = cart.filter(function (l) { return c[l.id] && !c[l.id].sold; })
        .map(function (l) { return {id: l.id, qty: Math.min(l.qty, maxQty(l.id))}; });
      if (JSON.stringify(cart) !== before) save(); else changed();
      return c;
    });

  function maxQty(id) {
    var p = catalog && catalog[id];
    return Math.max(1, Math.min(MAX_QTY, p && p.maxQty ? p.maxQty : MAX_QTY));
  }
  function count() { return cart.reduce(function (t, l) { return t + l.qty; }, 0); }
  function lines() {
    return cart.map(function (l) { return {id: l.id, qty: l.qty, p: catalog && catalog[l.id]}; })
      .filter(function (l) { return l.p; });
  }
  function totals(ls) {
    ls = ls || lines();
    var subtotal = ls.reduce(function (t, l) { return t + Number(l.p.price) * l.qty; }, 0);
    var allFree = ls.length && ls.every(function (l) { return l.p.freeShipping; });
    var ship = !ls.length ? 0 : (subtotal >= FREE_FROM || allFree) ? 0 : SHIPPING;
    var tax = 0;
    return {subtotal: subtotal, ship: ship, tax: tax, total: subtotal + ship + tax,
      toFree: ship ? Math.max(0, FREE_FROM - subtotal) : 0};
  }
  function freeMsg(t) {
    return t.ship ? 'Add <b>' + money(t.toFree) + '</b> more for FREE shipping.' : '🎉 You have FREE shipping.';
  }
  function add(id, qty) {
    qty = qty || 1;
    var l = cart.filter(function (x) { return x.id === id; })[0];
    if (l) l.qty = Math.min(l.qty + qty, maxQty(id));
    else cart.push({id: id, qty: Math.min(qty, maxQty(id))});
    save();
  }
  function setQty(id, qty) {
    qty = Math.floor(Number(qty));
    if (!(qty >= 1)) return remove(id);
    cart.forEach(function (l) { if (l.id === id) l.qty = Math.min(qty, maxQty(id)); });
    save();
  }
  function remove(id) { cart = cart.filter(function (l) { return l.id !== id; }); save(); }
  function clear() { cart = []; save(); }

  /* ---------- UI ---------- */
  var drawer, overlay;
  function ensureUI() {
    if (drawer) return;
    overlay = document.createElement('div');
    overlay.className = 'ak-cart-overlay';
    overlay.hidden = true;
    drawer = document.createElement('aside');
    drawer.className = 'ak-cart';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', 'Your cart');
    drawer.hidden = true;
    document.body.appendChild(overlay);
    document.body.appendChild(drawer);
    overlay.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !drawer.hidden) close(); });
    drawer.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cart-act]');
      if (!b) return;
      var id = b.getAttribute('data-id'), act = b.getAttribute('data-cart-act');
      var l = cart.filter(function (x) { return x.id === id; })[0];
      if (act === 'close') close();
      else if (act === 'inc' && l) setQty(id, l.qty + 1);
      else if (act === 'dec' && l) setQty(id, l.qty - 1);
      else if (act === 'remove') remove(id);
    });
    drawer.addEventListener('change', function (e) {
      if (e.target.matches('select[data-id]')) setQty(e.target.getAttribute('data-id'), e.target.value);
    });
  }
  function open() {
    ensureUI();
    overlay.hidden = false; drawer.hidden = false;
    render();
    document.documentElement.classList.add('ak-cart-open');
    var c = drawer.querySelector('.ak-cart-close'); if (c) c.focus();
  }
  function close() {
    if (!drawer) return;
    overlay.hidden = true; drawer.hidden = true;
    document.documentElement.classList.remove('ak-cart-open');
  }
  function qtySelect(id, qty) {
    var m = maxQty(id), o = '';
    for (var i = 1; i <= m; i++) o += '<option value="' + i + '"' + (i === qty ? ' selected' : '') + '>' + i + '</option>';
    return '<select data-id="' + esc(id) + '" aria-label="Quantity">' + o + '</select>';
  }
  function render() {
    var n = count();
    document.querySelectorAll('.ak-cart-count').forEach(function (el) { el.textContent = n; el.hidden = !n; });
    if (!drawer || drawer.hidden) return;
    var ls = lines(), t = totals(ls);
    var body;
    if (!catalog) body = '<p class="ak-cart-empty">Loading your cart…</p>';
    else if (!ls.length) body = '<p class="ak-cart-empty">Your cart is empty.</p><a class="ak-btn ak-btn-line" href="' + BASE + 'shop.html">Shop all products</a>';
    else body = '<ul class="ak-cart-lines">' + ls.map(function (l) {
        return '<li>' + (l.p.image ? '<img src="' + BASE + esc(l.p.image) + '" alt="" width="64" height="64">' : '<span class="ak-noimg">📦</span>') +
          '<div><a href="' + BASE + esc(l.p.page) + '">' + esc(l.p.title) + '</a>' +
          '<small>' + money(Number(l.p.price)) + ' each' + (l.p.freeShipping ? ' · ships free' : '') + '</small>' +
          '<div class="ak-qty"><button type="button" data-cart-act="dec" data-id="' + esc(l.id) + '" aria-label="One less">−</button>' +
          qtySelect(l.id, l.qty) +
          '<button type="button" data-cart-act="inc" data-id="' + esc(l.id) + '" aria-label="One more"' + (l.qty >= maxQty(l.id) ? ' disabled' : '') + '>+</button>' +
          '<button type="button" class="ak-remove" data-cart-act="remove" data-id="' + esc(l.id) + '">Remove</button></div>' +
          (l.p.maxQty && l.p.maxQty < MAX_QTY ? '<small>Only ' + l.p.maxQty + ' left in stock</small>' : '') +
          '</div><b>' + money(Number(l.p.price) * l.qty) + '</b></li>';
      }).join('') + '</ul>' +
      '<div class="ak-cart-sum">' +
        '<p class="ak-free ' + (t.ship ? '' : 'ok') + '">' + freeMsg(t) + '</p>' +
        '<div class="ak-bar"><span style="width:' + Math.min(100, t.subtotal / FREE_FROM * 100) + '%"></span></div>' +
        '<div class="ak-row"><span>Subtotal</span><span>' + money(t.subtotal) + '</span></div>' +
        '<div class="ak-row"><span>Shipping</span><span>' + (t.ship ? money(t.ship) : 'FREE') + '</span></div>' +
        '<div class="ak-row"><span>Tax</span><span>$0.00</span></div>' +
        '<div class="ak-row ak-total"><span>Total</span><span>' + money(t.total) + '</span></div>' +
        '<a class="ak-btn" href="' + BASE + 'checkout.html?from=cart">Checkout · ' + money(t.total) + '</a>' +
        '<p class="ak-small">$5.99 shipping · FREE on orders $50+ · 5–8 business days · Ships from Denver, Colorado</p>' +
      '</div>';
    drawer.innerHTML = '<div class="ak-cart-head"><h2>🛒 Your cart' + (n ? ' (' + n + ')' : '') + '</h2>' +
      '<button type="button" class="ak-cart-close" data-cart-act="close" aria-label="Close cart">✕</button></div>' + body;
  }
  function mountButtons() {
    document.querySelectorAll('[data-cart-slot]').forEach(function (slot) {
      if (slot.querySelector('.ak-cart-btn')) return;
      slot.innerHTML = '<a class="ak-cart-btn" href="' + BASE + 'checkout.html?from=cart" aria-label="Open cart">🛒 <span class="ak-cart-label">Cart</span> <span class="ak-cart-count" hidden>0</span></a>';
    });
    render();
  }
  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'ak-toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 1800);
    setTimeout(function () { t.remove(); }, 2300);
  }

  document.addEventListener('click', function (e) {
    var cb = e.target.closest('.ak-cart-btn');
    if (cb && !/checkout\.html$/.test(location.pathname)) { e.preventDefault(); open(); return; }
    var b = e.target.closest('[data-add-to-cart]');
    if (!b) return;
    e.preventDefault();
    var id = b.getAttribute('data-add-to-cart');
    ready.then(function (c) {
      if (!c[id] || c[id].sold) { toast('Sorry, this item is not available.'); return; }
      var inCart = cart.filter(function (x) { return x.id === id; })[0];
      if (inCart && inCart.qty >= maxQty(id)) { toast('You already have all ' + maxQty(id) + ' in your cart.'); open(); return; }
      add(id, 1);
      var old = b.innerHTML; b.innerHTML = '✓ Added'; b.classList.add('added');
      setTimeout(function () { b.innerHTML = old; b.classList.remove('added'); }, 1500);
      if (window.akTrack) window.akTrack('AddToCart', {content_ids: [id], content_type: 'product', currency: 'USD', value: Number(c[id].price)});
      open();
    }).catch(function () { toast('Could not add to cart. Please try again.'); });
  });
  window.addEventListener('storage', function (e) { if (e.key === KEY) { cart = load(); changed(); } });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountButtons); else mountButtons();

  window.AkCart = {ready: ready, open: open, close: close, add: add, setQty: setQty, remove: remove, clear: clear,
    items: function () { return cart.map(function (l) { return {id: l.id, qty: l.qty}; }); },
    lines: lines, totals: totals, freeMsg: freeMsg, maxQty: maxQty, money: money, onChange: function (f) { listeners.push(f); },
    SHIPPING: SHIPPING, FREE_FROM: FREE_FROM, MAX_QTY: MAX_QTY};
})();
