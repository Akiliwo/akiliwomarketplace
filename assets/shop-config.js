/* Akiliwo Marketplace shop settings.
   CARD_CHECKOUT: address of the card-checkout Worker (see _stripe/worker.js). While it is empty,
   the site keeps the old buttons (card link where one exists, otherwise WhatsApp).
   After changing it, run `node _seo/build_seo.js` so the product pages pick it up. */
window.AKILIWO_CARD_CHECKOUT = 'https://akiliwo-checkout.sweet-bread-5fc6.workers.dev/';

/* META_PIXEL: Meta (Facebook/Instagram) Pixel ID from Events Manager — digits only. Empty = no
   tracking. assets/pixel.js loads it on every page and sends PageView, ViewContent,
   InitiateCheckout and Purchase with the same product ids as facebook-catalog.csv. */
window.AKILIWO_META_PIXEL = '29222531567359894';

/* GOOGLE_TAG: Google Analytics 4 ID (G-XXXXXXXXXX) and/or Google Ads ID (AW-XXXXXXXXX),
   comma-separated. GOOGLE_ADS_PURCHASE: the Google Ads purchase conversion 'AW-XXXXXXXXX/label'.
   Empty = off. */
window.AKILIWO_GOOGLE_TAG = 'G-KEK21CHZGK';
window.AKILIWO_GOOGLE_ADS_PURCHASE = '';

/* CHRISTMAS DELIVERY NOTE (homepage + Christmas & Home products, shown in December only).
   USPS_SHIP_BY: USPS's recommended last ship date for Christmas delivery by Ground Advantage
   (lower 48 states). For 2026 USPS says Thursday, December 17 (usps.com/holiday).
   CHRISTMAS_ORDER_BY: OWNER TO FILL IN — your real last ORDER date that still lets you pack and ship
   by the USPS date, as 'YYYY-MM-DD' (e.g. '2026-12-15'). While it is empty the note tells buyers the
   USPS ship-by date and to order as soon as possible. The note hides itself after the date. */
window.AKILIWO_USPS_SHIP_BY = '2026-12-17';
window.AKILIWO_CHRISTMAS_ORDER_BY = '';
