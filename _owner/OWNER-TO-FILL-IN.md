# Akiliwo Marketplace — things only the owner can fill in (10 Dec 2026)

Everything below is marked `OWNER TO FILL IN` / `OWNER TO CONFIRM` in the `PRODUCTS` list in `index.html`.
While a value is empty, the website does NOT show a placeholder — it tells buyers "Not listed here yet — ask us"
with the phone number. Fill the value in, then run `node _seo/build_seo.js` and publish.
(This folder starts with `_`, so it is not published on the website.)

## Herbal drinks
- DULU Herbal Tonic (500ml): Ingredients (in order, exactly as on the label) · How to use (dosage, how often, with/without food, shake) · Shelf life and storage (shelf life, best-before date, refrigerate after opening?) · Warnings (pregnancy, medication, allergies, children)
- SURI Herbal Drink (500ml): the same four, from the SURI bottle (not DULU's)
- Confirm whether you want to keep any of the benefit claims that were removed (relaxation, stress, nervous system, reproductive, respiratory, healthy aging, natural beauty, body balance, active lifestyle). Only the 4 general phrases per drink are shown now.

## Christmas & Home
- Department 56 Christmas Bells #98711: Dimensions (height / width) · Does the bell ring / move? · Condition (chips, cracks, repairs, missing pieces — or "No chips or cracks found")
- Department 56 Dickens' Village Start A Tradition Set: numbered list of all 13 pieces · both lighted buildings tested and light up? · bulbs / cords included for both? · condition of each building and the figures
- Department 56 Shingle Creek House: light tested and works? · bulb included and bulb type · dimensions · condition (chips, cracks, repairs, wear). Stock is set to 2 (`stock:2`) — change it when one sells (eBay or website). When the last one sells, set `badge:"Sold out"`.

## Books
- Louise Penny – The Brutal Telling: ISBN · publication year · condition grade (Very Good / Good / Acceptable) + wear, marks, dust jacket, clean pages

## Big Boxed Special ($10)
- Hidden from the shop (`hidden:true`). To bring it back: real photo of the box and contents laid out, full list of every book / DVD / CD (title + format), total number of items, condition note. Then delete the `hidden:true` line.

## Christmas delivery date
- `assets/shop-config.js` → `AKILIWO_CHRISTMAS_ORDER_BY = ''`: your real last ORDER date for Christmas delivery (e.g. `'2026-12-15'`). USPS's 2026 ship-by date for Ground Advantage (lower 48) is Thursday, December 17. While empty, the site tells buyers to order as soon as possible and gives the USPS date.

## Bundle prices (Section 8)
- No bundle price is set (e.g. "3 books for $15"). Tell us the price you want; applying a bundle discount also needs an update to the card-checkout Worker (`_stripe/worker.js`) pasted into Cloudflare.

## Photos still needed (main photo must show the real item, at least 3 photos)
- DULU and SURI: full bottle front with the whole label (current photos are cropped: "ULU" / "SUR"), back label, bottle next to a glass, cap / seal
- Christmas Bells: piece out of the box (front), bell close-up, base / maker's mark, wear close-up, box LAST
- Dickens set: all 13 pieces laid out, buildings lit, buildings unlit, figures close-up, box damage, box LAST
- Shingle Creek House: out of the foam, front, unlit, plain background; lit up; cord and bulb; wear; foam LAST
- Y38 ear cleaner, V&O lantern: only box photos — need photos of the actual item
- Louise Penny: front, spine, back, title page / wear
- Broken Little, Bill O'Reilly Book #2: no photos at all
- Most other items have only 1 photo — add at least 3 each (except new books with no wear)
When a real photo is first in `images`, delete that product's `boxPhotosOnly:true` line.

## Reviews
- Buyers send reviews by email (product page → "Write a review"). To publish one you approve, add it to the product:
  `reviews:[{name:"Ann", rating:5, text:"Arrived fast, great condition.", date:"Dec 2026"}]`
  The "What buyers say" section on the homepage appears by itself once a real review exists.

## Condition still to confirm (added 11 Dec 2026)
(Answered 11 Dec 2026, see below.) These listings never said New or Used, so their pages say "Condition: ask us" and they are left out of the
Facebook catalog (Meta requires a condition). In `index.html` set `cond:"new"` (or `cond:"used"`) on each:
DULU, SURI, Max Active, Maxactive Plus, Maxsuri 6-in-1 Coffee, Maxsuri soap (single), Maxsuri soap 8-pack,
Maxsuri charcoal toothpaste, Kids' pajama set blue, Kids' pajama set pink, Crystal hair removal, Y38 ear cleaner,
Last Bus to Where.

## Old price stickers on item photos (not edited)
Mr. & Mrs. Smith DVD, Sweet Home Alabama DVD, Killing Lincoln ($15.49 sticker) and Stir of Echoes ("99¢ Favorites"
printed on the cover art) show old prices that are physically on the items. The photos were left as they are (the buyer
receives the item with the sticker); each description now says the old price is not our price.

## Update 11 Dec 2026 (owner's new photos)
- DONE: condition confirmed (Dudden Cross Church used; DULU, SURI, coffee, Maxactive Plus, crystal pad, ear spoon new).
- Dudden Cross Church: HIDDEN on the website on purpose (eBay only, $19.99 + buyer-paid calculated USPS Ground Advantage). Website sale only if it gets its own $14.99 shipping (needs a checkout change).
  Also open: light tested and works? dimensions?
- DULU / SURI: storage instructions are not printed on the labels (shown as "ask us").
- Coffee: best-before date (blank on the pack). Maxactive Plus: dates (box says "see inner label").
- Maxactive Plus: use the FRONT photo only; the side/back photos print sexual-performance claims.
