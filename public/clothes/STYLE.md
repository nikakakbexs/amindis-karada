# Pixel garment style (templates)

Every garment type (hoodie, t-shirt, shirt, roll-neck, jacket, jeans, ...) has ONE template sprite here.
Items of that type are shown by recoloring the template with the item's color and, optionally, putting
its logo on the chest. The reference is `hoodie.png`, drawn by the project owner. New templates must
look like they come from the same set.

## Drawing rules

- **View:** straight front view, garment laid flat and symmetric, no person, no hanger, no mannequin.
- **Canvas:** transparent background, no shadow on the floor, no watermark, no text.
- **Size:** about 80 x 90 real pixels (hoodie.png is 81 x 86). Garment fills the canvas, 0 to 1 px margin.
  One sprite pixel = one real pixel (never upscale the file; the site scales it with `image-rendering: pixelated`).
- **Outline:** 1 px very dark blue-black outline (around rgb(10,8,24) to rgb(26,22,37)) on the outer edge and
  on main seams (armhole, pocket, hem/cuff seams). These pixels must stay darker than lightness 0.14,
  so the recolor keeps them.
- **Base color:** draw the template in neutral beige. The main body tone must be exactly
  rgb(219,198,171); everything else is a lighter or darker step of it.
- **Shading:** soft, multi-tone, about 15 to 25 shades of the base. Light from the top-left. Fold
  highlights on sleeves, darker sides and under the arms, darker inside (hood inside, collar inside, pocket
  opening). No pure black inside the garment except the outline.
- **Details:** ribbed cuffs and hem drawn as short vertical stripes, a little darker than the body.
  Seams as 1 px dark lines. Drawstrings, zips and buttons as dark details with 1 px highlights.
- **Logo area:** leave a plain, evenly lit area on the chest where a logo can sit. Note its box.

## Adding a new template

1. Draw it following the rules above and save it as `public/clothes/<type>.png`.
   If you only have a screenshot of upscaled pixel art, snap it to its pixel grid and remove the
   checkerboard background first (that is how hoodie.png was made).
2. Add it to `TEMPLATES` in `public/garments.js`: `src`, `base` (the body color), `chest` box
   `{x, y, w, h}` in sprite pixels, and `match` (a regex on the item's subtype or name, English and Georgian).
3. Nothing else to list: `tools/build.mjs` picks the file up for the offline cache on deploy.

## How an item gets drawn

The template is only the skeleton: the shape, outline, folds and shading of that garment type. The
item itself comes from its own photo (`template.js`, server side):
1. the garment is cut out of the photo (or redrawn by AI first if it is worn or cut off);
2. its bounding box is mapped onto the template, so every template pixel takes the color of the
   matching part of the photo: prints, text, logos, stripes and color blocks are carried over;
3. colors are reduced to about 12; the fabric's own lighter/darker shades (photo lighting) become
   one flat fabric color, edge mixes snap to the nearest clean color;
4. the template's shading is laid on top (same lightness offsets as in the template), the template's
   outline stays as drawn.
The result is stored as the item's pixel icon (`item_icons.ver = 5`; recognised inscriptions are stored in `item_icons.texts` and written on top by the browser in a normal font).

## Recolor fallback (no photo)

`paintGarment(type, color, { logo })` in `public/garments.js`:
- pixels darker than lightness 0.14 (outline) are kept as drawn;
- every other pixel keeps its lightness difference from the base color (the shading) and takes the
  hue and saturation of the item's color; very dark and very light colors are squeezed so the shading
  still shows (a black hoodie stays readable, a white one keeps its folds);
- an optional logo image is shrunk into the `chest` box with hard pixel edges.

## Templates now

- `hoodie.png`: hoodie (tall hood with dark inside, drawstrings, kangaroo pocket, ribbed cuffs/hem).
- `sweater.png`: warm sweater / jumper / sweatshirt / long-sleeve knit (round ribbed neck with darker inside,
  long straight sleeves with folds, ribbed cuffs/hem). Matched by sweater, sweatshirt, jumper, pullover,
  knit, roll-neck, long-sleeve and the Georgian words (სვიტერი, სვიტშოტი, ჯემპრი...). Hoodies are checked first.
- `turtleneck.png`: long-sleeve turtleneck / roll-neck / mock-neck (drawn by Claude, `tools/draw-turtleneck.py`, on sweater.png's
  shape): tall ribbed collar folded over once, 8 px above the sweater canvas (on the man `TPL_FIT.turtleneck` y = -8, covers the neck).
  Checked before the sweater; matched by turtleneck, roll-neck, polo-neck, mock-neck and Georgian ყელიანი / ბადლონი / გოლფი.
  Its icons use `TURTLE_ICON_VER` (9), so turtlenecks drawn earlier on the sweater skeleton are redrawn.
- `zipneck.png`: long-sleeve zip-neck turtleneck (half-zip / quarter-zip / zip mock neck), drawn by Claude with
  `tools/draw-zipneck.py`: same shape as turtleneck.png but a standing (not folded) collar and a zipper from the collar top
  to the chest (dark teeth keep their color, metal pull). Needs a neck word AND a zip word (`need` in `TEMPLATES`),
  checked before turtleneck. `back` hides the zipper on the back view.
- Tops: the photo AI (`garmentBox`) also returns `kind` for tops (tee, longsleeve, sweater, hoodie, turtleneck, zipneck);
  if the name put the item on another skeleton, the subtype is corrected (`subtypeForKind`), like jackets.
- `tshirt.png`: short-sleeve T-shirt / polo (drawn by Claude from sweater.png with short sleeves and hem band; approved by the owner 2026-12-05).
- `jacket.png`: warm puffer / down jacket (drawn by Claude, `tools/draw-jacket.py`): stand-up collar, full zip, horizontal
  quilted baffles on body and sleeves (scalloped edge at each stitch line), slanted welt pockets, ribbed cuffs and hem band.
  Built on sweater.png's shape, 4 px wider each side and 10 px taller on top (collar), so it fits over a sweater on the man.
  Only for the `outer` category; not for denim/leather jackets, blazers, wool coats, trench, windbreakers or vests.
- Coats and jackets drawn by Claude with `tools/draw-coats.py` (all on sweater.png's shape, 4 px wider each side,
  `outer` category only, first match wins in this order): `hooded.png` (padded jacket with a hood, hip length, wide quilting, flap pockets, optional fur in the hood), `parka.png` (fur-trimmed hood, thigh length, zip + snap
  placket, 4 flap pockets), `sherpa.png` (denim/trucker jacket with fur collar and fur at the cuffs, button front,
  chest flap pockets), `bomber.png` (rib collar, cuffs and hem, sleeve pocket), `zipup.png` (მოსაცმელი: light full-zip jacket, no hood, low stand collar, zipper teeth on both open edges, raglan seams, slanted pockets; outer and top), `leather.png` (biker: asymmetric zip,
  wide lapels, belt), `coat.png` (knee-length overcoat, notch lapels, 3 buttons; the V between the lapels is transparent
  so the top underneath shows, `open` rect fills it on the back view).
  **Fur:** fur pixels have alpha 254. If the item has fur (AI `fur` flag from the photo, the name, or `furDefault`),
  the server paints them with the photo's color at that spot and the template's fur texture; otherwise they are normal fabric.
  All jackets/coats are drawn OPEN (owner's wish 2026-12-07: you must see what is worn under): a transparent
  gap down the center front (`open_front`, wide at the collar), lining shadow at the edges; `TEMPLATES[key].open` closes it on the back view.
  Long coats widen quickly below the waist so they cover baggy trousers.
- `pants.png`: trousers / jeans / chinos / cargo / joggers (waistband with belt loops and button, fly, front
  pockets, seams, folds; drawn to below the knee with rolled cuffs). Only for items in the `bottom` category,
  never for shorts or skirts (own skeletons below). Length: `bottomLength` in
  `garments.js` decides everywhere from the item's name, then its subtype (unknown bottoms are long trousers). Photo proportions
  and the AI's `kind` never shorten trousers. Long ones get the leg rows stretched (`stretchRows`), also without a photo. The blue denim and yellow stitching were that one example's colors only.

- Drawn by Claude with `tools/draw-basics.py`:
  - `shirt.png`: long-sleeve button-up shirt on sweater.png's shape (turn-down collar 6 px above it, placket, chest pocket,
    cuffs). `backCollar` draws one whole collar on the back view. Short-sleeve shirts still use the T-shirt skeleton.
  - `shorts.png`: shorts above the knee (waistband, button, slanted pockets, turned-up hem). Knee-length ones get the legs
    stretched (`stretch`, AI `kind` = knee).
  - `sneaker.png`: low-top sneaker, SIDE view, toe left. Used in the wardrobe list; on the man `shoes.js` draws the front view
    from its colors. `facing`: mirrored when the photo's toe points right. `sole`: sole pixels have alpha 253, they stay
    off-white without a photo and keep the photo's sole color otherwise. A photo that is not one shoe from the side
    (AI `side` = false) is first redrawn by AI. Only for flat-soled casual shoes.
- Drawn by Claude with `tools/draw-shoes.py` (side view, toe left, same rules as `sneaker.png`):
  - `trainer.png` sporty shoe with a thick layered sole (owner's wish: a Nike trainer is NOT a flat sneaker), `hightop.png`,
    `boot.png` lace-up boot, `loafer.png`, `heel.png` pump, `sandal.png` strappy sandal.
  - `shoeForm` in `garments.js` picks one: subtype (what the AI saw), then the name, then the brand (Nike "sneakers" = trainer).
  - Chelsea / rain / tall boots, oxfords, ballet flats, slides have no template: they keep the shape of their own photo.
  - `ownShape`: items drawn earlier from their own photo stay as they are when the photo is gone. `darkSole`: dark sole without a photo.
  - Colors (`paintShoe` in `pix/template.js`): panels, stripes and logo stay as clean color areas; the sole (and a different
    outsole) is read from the bottom of the photo.
  - On the figure `shoes.js` has a front view for each form.
- Drawn by Claude with `tools/draw-dress.py` (drawing helpers shared with draw-basics.py: `tools/pixart.py`):
  - Dresses (`dress` category, not jumpsuits): `dress.png` sleeveless, `dresstee.png` short sleeves, `dresslong.png` long sleeves.
  - Skirts: `skirt.png` flared, `pencil.png` narrow (also denim), `pleated.png`.
  - Drawn on the WOMAN's body (`fem`): used as is on her, widened on the man (`pxman.js`). `neck` closes the neck opening on the back view.
  - The drawing ends at the knee. `stretch` also has the row counts for mini / midi / maxi; `legsLong` returns that number.
  - Sleeves, skirt type and length come from the item's name, then its subtype. What they don't say comes from the photo
    (AI `kind`, `hem`) and is saved into the subtype (`gownFix` in `garments.js`), e.g. "midi long-sleeve dress".

If the owner's drawing is in real colors (sweater.png was drawn with a blue-to-white gradient), turn it into a
skeleton first: keep the outline, replace every other pixel with the beige base plus its local light/dark
offset (lightness minus a blurred lightness), so the drawing's own colors are removed and only folds and
shading stay. Those colors belong to that one example item, not to the template.
