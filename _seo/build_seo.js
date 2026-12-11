#!/usr/bin/env node
/*
 * Akiliwo Marketplace: SEO page builder.
 *
 *     node _seo/build_seo.js
 *
 * Run it after adding, editing or removing a product in index.html. It reads the
 * PRODUCTS list from index.html and writes:
 *   p/<product-slug>.html   one indexable page per product (title, description, photos,
 *                           price, buy buttons, schema.org Product data)
 *   sitemap.xml             every page + its photos, for Google Search Console
 *   robots.txt              lets search engines crawl everything and points to the sitemap
 *   google-shopping-feed.xml  product feed for Google Merchant Center (free Shopping listings)
 *   facebook-catalog.csv      product feed for Meta Commerce Manager (Facebook/Instagram catalog)
 *   assets/checkout-products.json  product lookup for checkout.html (Facebook shop checkout URL)
 *   index.html              the plain-HTML product directory between the SEO-DIRECTORY markers
 *                           (links search engines can follow even without running JavaScript)
 *
 * No npm packages needed. `_seo/` starts with "_", so GitHub Pages does not publish it.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://www.akiliwomarketplace.com';
const WA = '17207994089';
const INDEX = path.join(ROOT, 'index.html');

const html = fs.readFileSync(INDEX, 'utf8');
const start = html.indexOf('const PRODUCTS = [');
const end = html.indexOf('\n];', start);
if (start < 0 || end < 0) throw new Error('PRODUCTS list not found in index.html');
const ALL_PRODUCTS = new Function(html.slice(start, end + 3) + '\nreturn PRODUCTS;')();
// hidden:true products stay in index.html but get no page, no feed entry and can't be bought (e.g. waiting for photos)
const PRODUCTS = ALL_PRODUCTS.filter(p => !p.hidden);

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80).replace(/-$/, '');
const bold = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const plain = s => String(s || '').replace(/\*\*/g, '');
const priceNum = s => { const m = String(s || '').replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? Number(m[0]).toFixed(2) : null; };
const isUsed = p => p.cond === 'used' || /\b(used|pre-owned)\b/i.test([p.title, p.badge, p.desc, ...(p.benefits || [])].join(' '));
// 'used' / 'new' only when the owner said so (title, description or cond field); otherwise 'unknown' (never guess)
const condOf = p => isUsed(p) ? 'used' : (p.cond === 'new' ? 'new' : 'unknown');
const isSold = p => /sold/i.test(p.badge || '');
const SECTION = {shop: 'Shop', books: 'Books & Media', digital: 'Digital'};
// card checkout Worker address from assets/shop-config.js ('' = not set up yet: keep card link / WhatsApp buttons)
const CARD_CHECKOUT = ((fs.readFileSync(path.join(ROOT, 'assets', 'shop-config.js'), 'utf8').match(/AKILIWO_CARD_CHECKOUT\s*=\s*'([^']*)'/) || [])[1] || '').trim();
const abs = u => /^https?:/.test(u) ? u : `${SITE}/${u}`;
function imgVariant(src, w) {
  const m = src.match(/^(images\/.+)-1000\.webp$/);
  return m ? `${m[1]}-${w}.webp` : src;
}
function summary(p) {
  const base = plain(p.desc || [p.tagline, p.hook, ...(p.story || [])].filter(Boolean).join(' '));
  const t = base.replace(/\s+/g, ' ').trim();
  if (t.length <= 155) return t;
  const cut = t.slice(0, 152);
  return cut.slice(0, cut.lastIndexOf(' ')) + '…';
}

// stable, unique slugs
const used = new Set();
PRODUCTS.forEach(p => {
  let s = slug(p.title) || 'product', n = 2;
  while (used.has(s)) s = `${slug(p.title)}-${n++}`;
  used.add(s);
  p._slug = s;
  // only real photo files count (skip inline placeholder drawings)
  p.images = (p.images || []).filter(src => !/^data:/.test(src));
  p._url = `${SITE}/p/${s}.html`;
});

// Every product gets a short stable id (max 50 chars): used by both feeds, checkout.html and the card checkout.
const usedIds = new Set();
PRODUCTS.forEach(p => {
  let id = p._slug.slice(0, 50).replace(/-$/, ''), n = 2;
  while (usedIds.has(id)) id = `${p._slug.slice(0, 46)}-${n++}`;
  usedIds.add(id);
  p._id = id;
});
// Images shown to Google / Facebook / link previews: same order as the website gallery.
// boxPhotosOnly products start with the "Photo coming soon" tile (same as the website), box photos after it.
const COMING_SOON = 'images/photo-coming-soon-1000.webp';
const shareImages = p => p.boxPhotosOnly ? [COMING_SOON, ...(p.images || [])] : (p.images || []);
function productLD(p) {
  const opts = (p.formats && p.formats.length) ? p.formats : [{price: p.price, link: p.link}];
  const offers = opts.map(o => priceNum(o.price)).filter(Boolean).map(price => {
    const o = {'@type': 'Offer', price, priceCurrency: 'USD', url: p._url,
      availability: isSold(p) ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
      seller: {'@type': 'Organization', name: 'Akiliwo Marketplace'}};
    if (condOf(p) === 'used') o.itemCondition = 'https://schema.org/UsedCondition';
    if (condOf(p) === 'new') o.itemCondition = 'https://schema.org/NewCondition';
    return o;
  });
  const ld = {'@context': 'https://schema.org', '@type': p.category === 'books' && /book/i.test(p.sub || '') ? ['Product', 'Book'] : 'Product',
    name: p.title, description: summary(p), category: p.sub || SECTION[p.category], url: p._url};
  if (shareImages(p).length) ld.image = shareImages(p).map(abs);
  if (p.author) ld.author = {'@type': 'Person', name: p.author};
  if (offers.length) ld.offers = offers.length === 1 ? offers[0] : offers;
  return ld;
}

const FREE_FROM = 50;
const money = n => '$' + Number(n).toFixed(2);
const stockOf = p => isSold(p) ? 0 : (Number(p.stock) > 0 ? Number(p.stock) : null);   // null = in stock, no count shown
function stockLine(p) {
  if (isSold(p)) return '<span class="stock out">Out of stock</span>';
  const n = stockOf(p);
  return n ? `<span class="stock in">✅ In stock · Only ${n} left in stock</span>` : '<span class="stock in">✅ In stock</span>';
}
// One shipping rule everywhere: $5.99, FREE on orders $50+, 5–8 business days.
function shipLine(p) {
  const price = Number(priceNum(p.price) || 0);
  if (p.freeShipping) return `<b>Shipping: FREE on this item · 5–8 business days</b><small>FREE when bought on its own or in any order of $50+. In a mixed order under $50, standard $5.99 shipping applies.</small>`;
  if (price >= FREE_FROM) return '<b>Shipping: FREE · 5–8 business days</b>';
  return '<b>Shipping: $5.99 · FREE on orders $50+ · 5–8 business days</b>';
}
const cheap = p => !p.freeShipping && !isSold(p) && Number(priceNum(p.price) || 0) < 15;
const FORMATS = [[/vinyl/i, 'Vinyl LP record'], [/3-CD Set/i, '3-CD set'], [/\bCD\b/, 'CD'], [/DVD Box Set/i, 'DVD box set'], [/\bDVD\b/, 'DVD'],
  [/board book/i, 'Board book'], [/hardcover/i, 'Hardcover'], [/paperback/i, 'Paperback']];
function details(p) {
  const rows = (p.details || []).slice();
  if (p.category === 'books' && !p.featured && !rows.some(r => r[0] === 'Format')) {
    const f = FORMATS.find(([re]) => re.test(p.title));
    if (f) rows.unshift(['Format', f[1]]);
  }
  return rows;
}
const ASK = 'Not listed here yet — ask us and we\'ll check for you: call or text <a href="tel:+17207994089">+1 720 799 4089</a>.';
const dl = rows => `<dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v ? esc(v) : `<span class="askus">${ASK}</span>`}</dd>`).join('')}</dl>`;
function conditionHTML(p) {
  if (condOf(p) === 'new') return '<p><b>New.</b></p>';
  if (condOf(p) === 'unknown') return `<p class="askus">Not listed here yet — ask us and we'll confirm: call or text <a href="tel:+17207994089">+1 720 799 4089</a>.</p>`;
  return `<p><b>Used / pre-owned.</b> ${p.condition ? esc(p.condition) : 'Please look closely at the photos. Want more photos or a closer look at any wear before you buy? Just ask: call or text <a href="tel:+17207994089">+1 720 799 4089</a>.'}</p>`;
}
const stars = n => '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));
function reviewsHTML(p) {
  const rv = (p.reviews || []).filter(r => r && r.name && r.rating);
  const avg = rv.length ? rv.reduce((t, r) => t + Number(r.rating), 0) / rv.length : 0;
  return `<section class="reviews" id="reviews">
    <h2>Reviews</h2>
    ${rv.length ? `<p class="rv-avg"><span class="stars" aria-label="${avg.toFixed(1)} out of 5 stars">${stars(avg)}</span> ${avg.toFixed(1)} out of 5 · ${rv.length} review${rv.length > 1 ? 's' : ''}</p>
    <ul class="rv-list">${rv.map(r => `<li><span class="stars" aria-label="${Number(r.rating)} out of 5 stars">${stars(r.rating)}</span> <b>${esc(r.name)}</b>${r.date ? ` <small>${esc(r.date)}</small>` : ''}<p>${esc(r.text || '')}</p></li>`).join('')}</ul>`
    : '<p class="rv-none">No reviews yet — be the first to review this product.</p>'}
    <details class="rv-form"><summary>✍️ Write a review</summary>
      <form data-review-form data-title="${esc(p.title)}">
        <label>Your name <input name="name" required maxlength="60" autocomplete="name"></label>
        <label>Rating <select name="rating" required><option value="">Choose…</option><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label>
        <label>Your review <textarea name="comment" required maxlength="1000" rows="4"></textarea></label>
        <button type="submit" class="ak-add">Send review</button>
        <p class="small">Sending opens your email app with your review ready to send to us. Reviews are checked before they appear here.</p>
      </form>
    </details>
  </section>`;
}
function suggestions(p) {
  if (!cheap(p)) return [];
  const pool = PRODUCTS.filter(q => q !== p && !isSold(q) && priceNum(q.price) && q.category === p.category);
  const bySub = pool.filter(q => q.sub === p.sub).sort((a, b) => priceNum(b.price) - priceNum(a.price));
  const rest = pool.filter(q => q.sub !== p.sub).sort((a, b) => priceNum(b.price) - priceNum(a.price));
  return [...bySub, ...rest].filter(q => Number(priceNum(q.price)) <= 30).slice(0, 3);
}
const addBtn = (p, label) => `<button type="button" class="ak-add" data-add-to-cart="${p._id}">🛒 ${label || 'Add to Cart'}</button>`;
const buyHref = p => `../checkout.html?products=${encodeURIComponent(p._id + ':1')}`;   // summary (subtotal, shipping, tax, total) first

function galleryHTML(p) {
  const imgs = p.images || [];
  const slides = [];
  const coming = `<div class="ph-coming"><span class="ic">📷</span><b>Photo coming soon — ask us for photos</b><span>Call or text <a href="tel:+17207994089">+1 720 799 4089</a> or email <a href="mailto:info@akiliwomarketplace.com?subject=${encodeURIComponent('Photos: ' + p.title)}">info@akiliwomarketplace.com</a></span></div>`;
  if (p.boxPhotosOnly || !imgs.length) slides.push({html: coming, thumb: '<span class="t-ph">📷</span>', label: 'Photo coming soon'});
  imgs.forEach((src, i) => {
    const cap = p.boxPhotosOnly ? 'Box / packaging photo' : '';
    slides.push({
      html: `<img src="../${imgVariant(src, 1000)}" srcset="../${imgVariant(src, 500)} 500w, ../${imgVariant(src, 1000)} 1000w" sizes="(max-width: 760px) 92vw, 520px" alt="${esc(p.title)} — photo ${i + 1}${cap ? ' (' + cap.toLowerCase() + ')' : ''}"${slides.length ? ' loading="lazy"' : ''} width="1000" height="1000" data-zoom="../${imgVariant(src, 1000)}">${cap ? `<span class="cap">${cap}</span>` : ''}`,
      thumb: `<img src="../${imgVariant(src, 200)}" alt="" width="200" height="200" loading="lazy">`, label: `Photo ${i + 1}`});
  });
  return `<div class="gallery" data-gallery>
        <div class="g-main">${slides.map((sl, i) => `<figure class="g-slide${i ? '' : ' on'}">${sl.html}</figure>`).join('')}
          ${slides.length > 1 ? '<button type="button" class="g-nav prev" aria-label="Previous photo">‹</button><button type="button" class="g-nav next" aria-label="Next photo">›</button>' : ''}
          ${imgs.length ? '<span class="g-hint">🔍 Tap photo to enlarge</span>' : ''}</div>
        ${slides.length > 1 ? `<div class="g-thumbs">${slides.map((sl, i) => `<button type="button" class="g-thumb${i ? '' : ' on'}" aria-label="${esc(sl.label)}">${sl.thumb}</button>`).join('')}</div>` : ''}
      </div>`;
}

function page(p) {
  const imgs = (p.images || []);
  const related = PRODUCTS.filter(q => q !== p && q.sub && q.sub === p.sub).slice(0, 8);
  const catHash = '#cat-' + slug(p.sub || p.category);
  const crumbs = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    {'@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/'},
    {'@type': 'ListItem', position: 2, name: p.sub || SECTION[p.category], item: SITE + '/' + catHash},
    {'@type': 'ListItem', position: 3, name: p.title, item: p._url}]};
  const title = `${p.title}${p.author ? ' by ' + p.author : ''} | ${p.sub || SECTION[p.category]} | Akiliwo Marketplace`;
  const vid = (p.videos || [])[0];
  const sold = isSold(p);
  const sugg = suggestions(p);
  const rows = details(p);
  const ld = productLD(p);
  const rv = (p.reviews || []).filter(r => r && r.name && r.rating);
  if (rv.length) ld.aggregateRating = {'@type': 'AggregateRating', ratingValue: (rv.reduce((t, r) => t + Number(r.rating), 0) / rv.length).toFixed(1), reviewCount: rv.length};
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(summary(p))}">
<link rel="canonical" href="${p._url}">
<meta property="og:type" content="product">
<meta property="og:site_name" content="Akiliwo Marketplace">
<meta property="og:url" content="${p._url}">
<meta property="og:title" content="${esc(p.title)} — ${esc(p.price)}">
<meta property="og:description" content="${esc(summary(p))}">
${shareImages(p)[0] ? `<meta property="og:image" content="${abs(shareImages(p)[0])}">\n` : ''}<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0c4434">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script type="application/ld+json">${JSON.stringify(crumbs)}</script>
<link rel="stylesheet" href="../assets/product.css">
<link rel="stylesheet" href="../assets/cart.css">
<script src="../assets/shop-config.js"></script>
<script src="../assets/pixel.js"></script>
<script>window.akTrack('ViewContent', ${JSON.stringify({content_ids: [p._id], content_type: 'product', content_name: p.title, currency: 'USD', ...(priceNum(p.price) ? {value: Number(priceNum(p.price))} : {})}).replace(/</g, '\\u003c')});</script>
</head>
<body>
<header><div class="wrap"><a class="brand" href="../"><span class="mark">A</span> Akiliwo Marketplace</a><nav class="hnav"><a class="back" href="../shop.html">Shop all</a><span data-cart-slot></span></nav></div></header>
<main class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="../">Home</a> › <a href="../${catHash}">${esc(p.sub || SECTION[p.category])}</a> › <span>${esc(p.title)}</span></nav>
  <article class="product">
    <div class="p-head">
      ${p.sub ? `<div class="cat">${esc(p.sub)}</div>` : ''}
      <h1>${esc(p.title)}</h1>
      ${p.author ? `<p class="author">by ${esc(p.author)}</p>` : ''}
      ${p.badge && !/free shipping/i.test(p.badge) ? `<span class="badge">${esc(p.badge)}</span>` : ''}
      <div class="price-row"><span class="price">${esc(p.price)}</span>${stockLine(p)}</div>
      <div class="buy-btns">${sold ? '<span class="btn off">Sold out</span>' : `${addBtn(p)}<a class="ak-buy" href="${buyHref(p)}" rel="nofollow">⚡ Buy Now</a>`}</div>
      <p class="xmas-note" data-xmas-note hidden></p>
    </div>
    <div class="photos">
      ${galleryHTML(p)}
      ${vid ? `<video controls preload="none" playsinline poster="../${esc(vid.poster || '')}" src="../${esc(vid.src)}"></video>` : ''}
    </div>
    <div class="info">
      <h2>About this item</h2>
      ${p.tagline ? `<p class="lead">${esc(p.tagline)}</p>` : ''}
      ${p.desc ? `<p>${esc(p.desc)}</p>` : ''}
      ${(p.story || []).map(t => `<p>${bold(t)}</p>`).join('\n      ')}
      ${(p.facts || []).map(([k, v]) => `<h3>${esc(k)}</h3>${v ? `<p>${esc(v)}</p>` : `<p class="askus">${ASK}</p>`}`).join('\n      ')}
      ${(p.benefits || []).length ? `<h2>Features &amp; benefits</h2><ul>${p.benefits.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
      ${p.disclaimer ? `<p class="fda">${esc(p.disclaimer)}</p>` : ''}
      ${(p.highlights || []).length ? `<h2>${esc(p.highlightsTitle || 'Highlights')}</h2><ul>${p.highlights.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
      ${rows.length ? `<h2>${esc(p.detailsTitle || 'Details')}</h2>${dl(rows)}` : ''}
      <h2>Condition</h2>
      ${conditionHTML(p)}
      <div class="policy-lines">
        <p class="ship">🚚 ${shipLine(p)}<small>Ships from Denver, Colorado (USA). <a href="../shipping.html">Shipping &amp; FAQ</a></small></p>
        ${cheap(p) ? '<p class="cheap">💡 Shipping is $5.99. Add items to reach $50 for FREE shipping.</p>' : ''}
        <p>↩️ <b>30-day returns.</b> Buyer pays return shipping, unless damaged / defective / not as described. <a href="../#returns">Return policy</a></p>
        ${p.returnNote ? `<p class="note"><b>Please note:</b> ${esc(p.returnNote)}</p>` : ''}
        <p>📞 Questions? Call or text <a href="tel:+17207994089">+1 720 799 4089</a> or email <a href="mailto:info@akiliwomarketplace.com">info@akiliwomarketplace.com</a></p>
        <p class="owner-link"><a href="../#owner"><img src="../images/owner-jibril-ahmed-avatar.webp" alt="" width="40" height="40" loading="lazy">Meet the owner, Jibril Ahmed</a></p>
      </div>
    </div>
  </article>
  ${sugg.length ? `<section class="complete"><h2>Complete your order</h2><p>Shipping is $5.99. Add items to reach $50 for FREE shipping.</p>
    <div class="c-grid">${sugg.map(q => `<div class="c-item"><a href="${q._slug}.html">${q.images && q.images[0] && !q.boxPhotosOnly ? `<img src="../${imgVariant(q.images[0], 200)}" alt="" loading="lazy" width="200" height="200">` : `<span class="emoji">${q.emoji || '📦'}</span>`}<span>${esc(q.title)}</span></a><b>${esc(q.price)}</b>${addBtn(q)}</div>`).join('')}</div></section>` : ''}
  ${reviewsHTML(p)}
  ${related.length ? `<section class="related"><h2>More ${esc(p.sub)}</h2><div class="rel-grid">${related.map(q => `<a href="${q._slug}.html">${q.images && q.images[0] && !q.boxPhotosOnly ? `<img src="../${imgVariant(q.images[0], 200)}" alt="" loading="lazy" width="200" height="200">` : `<span class="emoji">${q.emoji || '📦'}</span>`}<span>${esc(q.title)}</span><b>${esc(q.price)}</b></a>`).join('')}</div></section>` : ''}
</main>
<footer><div class="wrap">© Akiliwo Marketplace LLC · Denver, Colorado · <a href="../">Home</a> · <a href="../shop.html">Shop all products</a> · <a href="../shipping.html">Shipping &amp; FAQ</a> · <a href="../#returns">Returns</a> · <a href="../privacy.html">Privacy</a> · <a href="../terms.html">Terms</a> · <a href="../#contact">Contact</a></div></footer>
<script src="../assets/cart.js"></script>
<script src="../assets/product.js"></script>
</body>
</html>
`;
}

// ---- write product pages (and remove pages of products that no longer exist) ----
const outDir = path.join(ROOT, 'p');
fs.mkdirSync(outDir, {recursive: true});
const keep = new Set(PRODUCTS.map(p => p._slug + '.html'));
fs.readdirSync(outDir).filter(f => f.endsWith('.html') && !keep.has(f)).forEach(f => fs.unlinkSync(path.join(outDir, f)));
PRODUCTS.forEach(p => fs.writeFileSync(path.join(outDir, p._slug + '.html'), page(p)));

// ---- sitemap.xml + robots.txt ----
const today = new Date().toISOString().slice(0, 10);
const urlXml = (loc, imgs) => `  <url>\n    <loc>${esc(loc)}</loc>\n    <lastmod>${today}</lastmod>\n${(imgs || []).map(i => `    <image:image><image:loc>${esc(abs(i))}</image:loc></image:image>\n`).join('')}  </url>`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
  [urlXml(SITE + '/'), ...['shop.html', 'shipping.html', 'privacy.html', 'terms.html'].map(f => urlXml(`${SITE}/${f}`)), ...PRODUCTS.map(p => urlXml(p._url, shareImages(p)))].join('\n') + '\n</urlset>\n');
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

// ---- Product feeds: Google Merchant Center (free Shopping listings) + Meta catalog (Facebook/Instagram) ----
// Shipping and returns are set in the Merchant Center / Commerce Manager accounts, not here.
// Products with no photo at all are left out. boxPhotosOnly products lead with the "Photo coming soon" tile
// (owner's instruction, Dec 2026) — Google/Meta may flag that tile as a placeholder image.
// Makers named at the start of a product title (used as the feed brand).
const TITLE_BRANDS = [[/^Maxsuri\b/, 'Maxsuri'], [/^Department 56\b/, 'Department 56'], [/^V&O\b/, 'V&O Lanterns']];
// Google Merchant Center disapproved these ("Healthcare and medicine: misleading claims", Dec 2026);
// they stay on the website and are only left out of the Google feed.
const GOOGLE_EXCLUDED_IDS = new Set(['maxsuri-6-in-1-coffee-10-sachets']);
const feed =PRODUCTS.filter(p => p.images.length && priceNum(p.price)).map(p => {
  return {
    id: p._id, p,
    title: p.title.slice(0, 150),
    desc: plain([p.desc || [p.tagline, ...(p.story || [])].filter(Boolean).join(' '), ...(p.benefits || []), p.disclaimer].filter(Boolean).map(t => /[.!?…]$/.test(t.trim()) ? t.trim() : t.trim() + '.').join(' ')).replace(/\s+/g, ' ').slice(0, 4900),
    images: shareImages(p).slice(0, 10).map(abs),
    inStock: !isSold(p),
    price: `${priceNum(p.price)} USD`,
    condition: condOf(p),   // 'unknown' -> left out of the Google feed line; Meta needs a value (see below)
    // real brand only: Akiliwo's own products, or a maker named in the product title
    brand: /^Akiliwo\b/.test(p.title) || p.featured ? 'Akiliwo'
      : (TITLE_BRANDS.find(([re]) => re.test(p.title)) || [, ''])[1],
    type: `${SECTION[p.category] || ''} > ${p.sub || ''}`,
    freeShipping: !!p.freeShipping,
    gtin: /^\d{8,14}$/.test(p.gtin || '') ? p.gtin : '',
  };
});
fs.writeFileSync(path.join(ROOT, 'google-shopping-feed.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n  <channel>\n    <title>Akiliwo Marketplace</title>\n    <link>${SITE}/</link>\n    <description>Akiliwo Marketplace products</description>\n` +
  feed.filter(f => !GOOGLE_EXCLUDED_IDS.has(f.id)).map(f => `    <item>
      <g:id>${esc(f.id)}</g:id>
      <g:title>${esc(f.title)}</g:title>
      <g:description>${esc(f.desc)}</g:description>
      <g:link>${esc(f.p._url)}</g:link>
      <g:image_link>${esc(f.images[0])}</g:image_link>
${f.images.slice(1).map(i => `      <g:additional_image_link>${esc(i)}</g:additional_image_link>\n`).join('')}      <g:availability>${f.inStock ? 'in_stock' : 'out_of_stock'}</g:availability>
      <g:price>${f.price}</g:price>
${f.condition === 'unknown' ? '' : `      <g:condition>${f.condition}</g:condition>\n`}${f.freeShipping ? `      <g:shipping><g:country>US</g:country><g:price>0.00 USD</g:price></g:shipping>\n` : ''}${f.brand ? `      <g:brand>${esc(f.brand)}</g:brand>\n` : ''}${f.gtin ? `      <g:gtin>${f.gtin}</g:gtin>` : `      <g:identifier_exists>no</g:identifier_exists>`}
      <g:product_type>${esc(f.type)}</g:product_type>
    </item>`).join('\n') + `\n  </channel>\n</rss>\n`);
// Meta's Commerce Policies prohibit ingestible supplements, so these sub-categories stay off
// the Facebook/Instagram catalog (they remain on the website and in the Google feed).
const META_EXCLUDED_SUBS = new Set(['Herbal Wellness']);
// Meta requires a brand on every item; items without a real brand carry the seller's name.
// Meta accepts only JPEG/PNG photos, so the Facebook feed points at JPEG copies in images/feed/.
const {execFileSync} = require('child_process');
const feedJpg = url => {
  const rel = url.slice(SITE.length + 1);
  if (!/^images\/.+\.webp$/.test(rel)) return url;
  const out = `images/feed/${path.basename(rel, '.webp').replace(/-1000$/, '')}.jpg`;
  if (!fs.existsSync(path.join(ROOT, out))) execFileSync('python3', [path.join(__dirname, 'feed_jpg.py'), path.join(ROOT, rel), path.join(ROOT, out)]);
  return `${SITE}/${out}`;
};
const csv = v => /[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
fs.writeFileSync(path.join(ROOT, 'facebook-catalog.csv'),
  ['id,title,description,availability,condition,price,link,image_link,additional_image_link,brand,product_type,gtin',
   // Meta needs a condition: products whose condition the owner hasn't confirmed stay out until he does
   ...feed.filter(f => !META_EXCLUDED_SUBS.has(f.p.sub) && f.condition !== 'unknown').map(f => [f.id, f.title, f.desc, f.inStock ? 'in stock' : 'out of stock', f.condition, f.price, f.p._url,
     feedJpg(f.images[0]), f.images.slice(1).map(feedJpg).join(','), f.brand || 'Akiliwo Marketplace', f.type, f.gtin].map(csv).join(','))].join('\n') + '\n');

// ---- checkout data: Facebook/Instagram shop "Buy" sends buyers to checkout.html?products=<id>:<qty>,...
// The ids are the feed ids above, so checkout.html can look each product up here.
fs.writeFileSync(path.join(ROOT, 'assets', 'checkout-products.json'), JSON.stringify(Object.fromEntries(PRODUCTS.filter(p => priceNum(p.price)).map(p => [p._id, {
  title: p.title, price: priceNum(p.price), page: `p/${p._slug}.html`,
  image: shareImages(p)[0] ? imgVariant(shareImages(p)[0], 200) : '',
  // full-size photo for the card checkout page (JPEG copy when one exists)
  photo: shareImages(p)[0] ? (fs.existsSync(path.join(ROOT, 'images/feed', path.basename(shareImages(p)[0], '.webp').replace(/-1000$/, '') + '.jpg')) ? `images/feed/${path.basename(shareImages(p)[0], '.webp').replace(/-1000$/, '')}.jpg` : shareImages(p)[0]) : '',
  link: ((p.formats && p.formats[0] && p.formats[0].link) || p.link || '').trim(),
  sold: isSold(p),
  ...(stockOf(p) ? {maxQty: stockOf(p)} : {}),
  ...(p.freeShipping ? {freeShipping: true} : {}),
  ...(p.directCardLink ? {directCardLink: true} : {}),
}]))) + '\n');

// ---- shop.html: every product, A–Z within each category, with search + category filters ----
{
  const ORDER = ['Herbal Wellness', 'Christmas & Home', 'Akiliwo Books', 'Fiction & Mystery', 'Nonfiction & How-To', "Kids' Books",
    'Vinyl Records', 'Music CDs', 'Movies & TV', 'Soap & Oral Care', 'Beauty & Health', "Kids' Clothing", 'Toys & Collectibles', 'Bundles'];
  const cats = [...new Set(PRODUCTS.map(p => p.sub || SECTION[p.category]))].sort((a, b) => ((ORDER.indexOf(a) + 1) || 99) - ((ORDER.indexOf(b) + 1) || 99));
  const card = p => {
    const img = p.images && p.images[0] && !p.boxPhotosOnly
      ? `<img src="${imgVariant(p.images[0], 500)}" alt="${esc(p.title)}" loading="lazy" width="500" height="500">`
      : `<span class="ph">📷<small>Photo coming soon</small></span>`;
    const n = stockOf(p);
    return `<article class="s-card" data-q="${esc([p.title, p.sub, p.author, p.desc].join(' ').toLowerCase())}">
      <a class="s-img" href="p/${p._slug}.html">${img}</a>
      <a class="s-title" href="p/${p._slug}.html">${esc(p.title)}</a>
      <span class="s-price">${esc(p.price)}</span>
      <span class="s-stock">${isSold(p) ? 'Out of stock' : n ? `In stock · only ${n} left` : 'In stock'}</span>
      ${isSold(p) ? '<span class="btn off">Sold out</span>' : `<div class="s-btns"><button type="button" class="ak-add" data-add-to-cart="${p._id}">🛒 Add to Cart</button><a class="ak-buy" href="checkout.html?products=${encodeURIComponent(p._id + ':1')}" rel="nofollow">Buy Now</a></div>`}
    </article>`;
  };
  const shopHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Shop All Products | Akiliwo Marketplace</title>
<meta name="description" content="All ${PRODUCTS.length} products at Akiliwo Marketplace: herbal wellness drinks, books, vinyl records, CDs, DVDs and Christmas decor, shipped from Denver, Colorado.">
<link rel="canonical" href="${SITE}/shop.html">
<meta name="theme-color" content="#0c4434">
<link rel="stylesheet" href="assets/product.css">
<link rel="stylesheet" href="assets/cart.css">
<script src="assets/shop-config.js"></script>
<script src="assets/pixel.js"></script>
</head>
<body>
<!-- GENERATED by _seo/build_seo.js — do not edit by hand -->
<header><div class="wrap"><a class="brand" href="./"><span class="mark">A</span> Akiliwo Marketplace</a><nav class="hnav"><a class="back" href="./">Home</a><span data-cart-slot></span></nav></div></header>
<main class="wrap shop-all">
  <h1>Shop all products</h1>
  <p class="intro">Herbal wellness drinks, books, vinyl, CDs, DVDs and Christmas decor — shipped from Denver, Colorado. <b>$5.99 shipping · FREE on orders $50+ · 5–8 business days.</b></p>
  <div class="s-tools">
    <input type="search" id="s-q" placeholder="Search all ${PRODUCTS.length} products…" aria-label="Search all products" autocomplete="off">
    <div class="s-chips" role="group" aria-label="Filter by category"><button type="button" class="on" data-cat="">All (${PRODUCTS.length})</button>${cats.map(c => `<button type="button" data-cat="${esc(c)}">${esc(c)} (${PRODUCTS.filter(p => (p.sub || SECTION[p.category]) === c).length})</button>`).join('')}</div>
    <p id="s-status" aria-live="polite"></p>
  </div>
${cats.map(c => `  <section class="s-group" data-cat="${esc(c)}"><h2>${esc(c)}</h2><div class="s-grid">
${PRODUCTS.filter(p => (p.sub || SECTION[p.category]) === c).sort((a, b) => a.title.localeCompare(b.title)).map(card).join('\n')}
  </div></section>`).join('\n')}
</main>
<footer><div class="wrap">© Akiliwo Marketplace LLC · Denver, Colorado · <a href="./">Home</a> · <a href="shipping.html">Shipping &amp; FAQ</a> · <a href="./#returns">Returns</a> · <a href="privacy.html">Privacy</a> · <a href="terms.html">Terms</a> · <a href="./#contact">Contact</a></div></footer>
<script src="assets/cart.js"></script>
<script>
(function () {
  var q = document.getElementById('s-q'), cat = '', st = document.getElementById('s-status');
  var m = location.hash.match(/^#cat=(.+)$/); if (m) cat = decodeURIComponent(m[1]);
  function apply() {
    var words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean), total = 0;
    document.querySelectorAll('.s-group').forEach(function (g) {
      var n = 0;
      g.querySelectorAll('.s-card').forEach(function (c) {
        var ok = words.every(function (w) { return c.dataset.q.indexOf(w) >= 0; });
        c.hidden = !ok; if (ok) n++;
      });
      g.hidden = !n || (cat && g.dataset.cat !== cat);
      if (!g.hidden) total += n;
    });
    document.querySelectorAll('.s-chips button').forEach(function (b) { b.classList.toggle('on', b.dataset.cat === cat); });
    st.textContent = (words.length || cat) ? total + ' item' + (total === 1 ? '' : 's') + ' found' : '';
  }
  q.addEventListener('input', apply);
  document.querySelector('.s-chips').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    cat = b.dataset.cat; history.replaceState(null, '', cat ? '#cat=' + encodeURIComponent(cat) : location.pathname); apply();
  });
  apply();
})();
</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, 'shop.html'), shopHtml);
}

// ---- plain-HTML product directory inside index.html ----
const groups = [];
PRODUCTS.forEach(p => {
  const name = p.sub || SECTION[p.category];
  let g = groups.find(x => x.name === name);
  if (!g) groups.push(g = {name, items: []});
  g.items.push(p);
});
const dir = `<!-- SEO-DIRECTORY:START (generated by _seo/build_seo.js, do not edit by hand) -->
<section class="block directory" id="all-products" aria-label="All products">
  <div class="wrap">
    <details>
      <summary>📋 All products A–Z by category (${PRODUCTS.length} items)</summary>
      <div class="dir-grid">
${groups.map(g => `        <div><h3>${esc(g.name)}</h3><ul>${g.items.map(p => `<li><a href="p/${p._slug}.html">${esc(p.title)}</a> <span>${esc(p.price)}</span></li>`).join('')}</ul></div>`).join('\n')}
      </div>
    </details>
  </div>
</section>
<!-- SEO-DIRECTORY:END -->`;
const re = /<!-- SEO-DIRECTORY:START[\s\S]*?<!-- SEO-DIRECTORY:END -->/;
if (!re.test(html)) throw new Error('SEO-DIRECTORY markers not found in index.html');
fs.writeFileSync(INDEX, html.replace(re, () => dir));

// ---- check ads.json (sponsored products) points at real products ----
if (fs.existsSync(path.join(ROOT, 'ads.json'))) {
  const ads = JSON.parse(fs.readFileSync(path.join(ROOT, 'ads.json'), 'utf8'));   // throws on broken JSON
  (ads.sponsored || []).filter(a => !PRODUCTS.some(p => p._id === a.id))
    .forEach(a => console.warn(`ads.json: unknown product id "${a.id}" (see assets/checkout-products.json)`));
}

console.log(`Wrote ${PRODUCTS.length} product pages in p/ (${ALL_PRODUCTS.length - PRODUCTS.length} hidden), shop.html, sitemap.xml, robots.txt, the Google + Facebook feeds and the index.html directory.`);
