# Akiliwo Marketplace — working rules

Static single-page site (`index.html`) served by GitHub Pages from `main` at
www.akiliwomarketplace.com. Products live in the `PRODUCTS` array in `index.html`.

## Never break the live site
- Never edit or delete `CNAME` (must stay `www.akiliwomarketplace.com`).
- Push to `main` only. Don't touch GitHub Pages or custom-domain settings.
- Never remove or rename existing products unless the owner asks.
- Don't invent products, prices, conditions or Stripe links. Ask when unsure.
- After every change: load the page in a browser (desktop + phone width), confirm
  no JS errors, no broken images, no horizontal scroll; after pushing, confirm
  `CNAME` is still on `origin/main`.

## SEO pages — run after every product change
- Every product has its own page `p/<slug>.html`, plus `sitemap.xml`, `robots.txt` and the
  "All products A–Z" directory in `index.html` (between the `SEO-DIRECTORY` markers) and
  `google-shopping-feed.xml` (Google Merchant Center free listings) and `facebook-catalog.csv`
  (Meta Commerce Manager catalog; its JPEG photo copies in `images/feed/` are made by
  `_seo/feed_jpg.py` because Meta rejects WebP). Herbal Wellness (ingestible supplements) is
  kept out of the Facebook feed on the owner's instruction (`META_EXCLUDED_SUBS`).
  `checkout.html` is the Facebook/Instagram shop checkout URL; it reads the generated
  `assets/checkout-products.json` (feed id → product).
  These are GENERATED: after adding/editing a product run `node _seo/build_seo.js` and commit
  the results. Never hand-edit `p/*.html` or the directory block.
- Every product needs a `sub` (sub-category) — reuse an existing one (see `CAT_ICONS` in
  `index.html`) unless the owner asks for a new category.
- Slugs come from the title; the slug logic in `index.html` (`PAGE_SLUGS`) must match the script.

## "Add product" — image rules (owner's standing instruction)
- Never commit raw photos (JPG/PNG/HEIC straight from a phone) and never embed
  images in `index.html` as `data:` URIs.
- Always compress to WebP, each file under 300 KB, in 3 sizes that fit inside
  200x200, 500x500 and 1000x1000 (no cropping, no upscaling).
- **When a Cloudinary account is configured** (cloud name and upload preset/API key
  provided by the owner as environment secrets, and `res.cloudinary.com` reachable):
  upload the photo to Cloudinary first and put only the Cloudinary URL
  (`https://res.cloudinary.com/<cloud>/image/upload/...`) in the product's `images`.
  `imgSet()` in `index.html` builds the 200/500/1000 WebP/AVIF versions from it.
- **Until then:** save the three WebP files as `images/<product-slug>-200.webp`,
  `-500.webp`, `-1000.webp` and list only the `-1000.webp` path in `images`;
  `imgSet()` picks the right size and images lazy-load.
- Rotate upside-down photos and crop out distracting background before converting.

## Product copy
- Descriptions: honest, based on the photo and well-known facts about the item.
  Mark used items "Used"/"Pre-owned" and mention visible wear (stickers, stains,
  writing, scratches). No fake reviews, star ratings or unverifiable statistics.
- No Stripe branding in visible text. A card-payment link goes in `link`
  (button reads "Buy now with card"); without one, customers see "Order on WhatsApp".
- Card checkout for every product: when `assets/shop-config.js` sets `AKILIWO_CARD_CHECKOUT`
  (the Cloudflare Worker in `_stripe/`, see `_stripe/README.md`), all buy buttons go to
  `checkout.html` → Stripe and WhatsApp order buttons are hidden (owner: "no WhatsApp").
  The Stripe secret key lives only in Cloudflare; never ask for it or commit it.
  Shipping ($5.99, free from $50) is set in `_stripe/worker.js` and mirrored in `checkout.html`.
- Sponsored products: `ads.json` (product ids from `assets/checkout-products.json`, optional
  start/end dates, label). Listed products show first in their section and in the Sponsored row
  at the top of `index.html`. `node _seo/build_seo.js` warns about unknown ids.
- Ad tracking (`assets/pixel.js`, loaded in every page's <head>): Meta Pixel via `AKILIWO_META_PIXEL`,
  Google tag via `AKILIWO_GOOGLE_TAG` (+ `AKILIWO_GOOGLE_ADS_PURCHASE`) in `assets/shop-config.js`
  (empty = off; only real IDs from the owner).
  Events: PageView (all pages), ViewContent (product pages), InitiateCheckout (`checkout.html`),
  Purchase (`thank-you.html`, total saved in sessionStorage before Stripe). content_ids = feed ids.
  New pages must load `assets/shop-config.js` then `assets/pixel.js`.
- Policy pages `privacy.html`, `shipping.html` (Shipping & FAQ), `terms.html` and the "Why shop with us"
  section (`#trust` in `index.html`) state the shipping rules, 30-day returns and that ads use the
  Meta Pixel / Google tag. If shipping, returns or tracking change, update them too.

## eBay listing tool (`_ebay/`)
- `_ebay/ebay_bulk_all_products.py` lists website products on eBay PRODUCTION via the
  Sell Inventory API. When a product is added to or renamed on the site, add/update its
  entry in the script's `CATALOG` (keyed by the exact website title) or `SKIP`.
- Use only real, owner-supplied weights and quantities; never guess. Never put website
  links, WhatsApp or phone numbers in eBay descriptions (eBay off-platform policy).
- Secrets live only in `_ebay/.env` (git-ignored). Never ask for or print the Cert ID.
- `_ebay/` starts with `_`, so GitHub Pages (Jekyll) does not publish it. Don't add `.nojekyll`.
- SKUs listed by hand in Seller Hub go in `SELLER_HUB_LISTINGS` (skipped by publish until
  `migrate`), otherwise publish would create a duplicate. The scripts only READ business
  policies (account-wide); never add code that creates policies.
- Live eBay listings are managed by the owner's own tool (`Desktop\EBAY`), not `_ebay/`.
  Do NOT run or trigger `publish` (script or GitHub workflow) unless the owner confirms;
  it would create duplicate listings under different SKUs.

## Shopping cart + product page template (Dec 2026)
- `assets/cart.js` + `assets/cart.css`: cart saved in the browser (localStorage `ak_cart`), cart button in every
  `[data-cart-slot]`, any `[data-add-to-cart="<id>"]` adds an item. `checkout.html?from=cart` checks out the cart;
  `checkout.html?products=id:qty` is "Buy Now". Shows subtotal, shipping, Tax $0.00, total before the card page.
- Shipping rule in four places, keep them identical: `_stripe/worker.js`, `checkout.html`, `assets/cart.js`, `_seo/build_seo.js`.
- `shop.html` (Shop all products) is GENERATED by `_seo/build_seo.js`. `assets/product.js`: gallery, zoom, review form, Christmas note.
- Owner to-do list (facts we must not guess): `_owner/OWNER-TO-FILL-IN.md`.
