/* =========================================================
   SLOUCH — Store config + real product catalogue
   ========================================================= */
window.STORE = {
  currency: 'EGP',
  locale: 'en-EG',
  freeShippingAt: 1500,
  cartKey: 'slouch-rail-cart-v1'
};

window.money = function (value) {
  return new Intl.NumberFormat(STORE.locale, {
    style: 'currency',
    currency: STORE.currency,
    maximumFractionDigits: 0
  }).format(value);
};

// All 7 real SLOUCH colorways: transparent PNG cutouts for the hanging rail + untouched HD studio JPEGs for gallery view
var ALL_COLORS = [
  { name: 'Blush Pink',     hex: '#e8a7c1', image: 'images/cutouts/1.png', gallery: 'images/1.jpeg' },
  { name: 'Midnight Navy',  hex: '#252e4d', image: 'images/cutouts/2.png', gallery: 'images/2.jpeg' },
  { name: 'Butter Yellow',  hex: '#f1e295', image: 'images/cutouts/3.png', gallery: 'images/3.jpeg' },
  { name: 'Espresso Brown', hex: '#58362a', image: 'images/cutouts/4.png', gallery: 'images/4.jpeg' },
  { name: 'Forest Green',   hex: '#2d3e31', image: 'images/cutouts/5.png', gallery: 'images/5.jpeg' },
  { name: 'Pure White',     hex: '#f4f4f2', image: 'images/cutouts/6.png', gallery: 'images/6.jpeg' },
  { name: 'Soft Lilac',     hex: '#b793c8', image: 'images/cutouts/7.png', gallery: 'images/7.jpeg' }
];

function colorsStartingWith(name) {
  var first = ALL_COLORS.find(function (c) { return c.name === name; });
  return [first].concat(ALL_COLORS.filter(function (c) { return c.name !== name; }));
}

window.PRODUCTS = [
  {
    id: 'slouch-tank-blush',
    name: 'Ribbed Tank — Blush',
    type: 'tank',
    category: 'pastels',
    price: 550,
    badge: 'New',
    colors: colorsStartingWith('Blush Pink'),
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    soldOut: { 'Blush Pink': ['XL'] },
    description: 'Signature SLOUCH ribbed cotton tank top, crafted in Egypt from breathable 2x2 Egyptian cotton rib with a flattering scoop neckline.',
    details: ['95% Egyptian cotton, 5% elastane', '2x2 fine-rib stretch knit', 'Fitted silhouette, scoop neck', 'Made in Egypt']
  },
  {
    id: 'slouch-tank-navy',
    name: 'Ribbed Tank — Midnight',
    type: 'tank',
    category: 'classics',
    price: 550,
    badge: 'Bestseller',
    colors: colorsStartingWith('Midnight Navy'),
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    soldOut: {},
    description: 'Deep midnight navy ribbed tank cut for everyday layering or solo wear. Soft-washed Egyptian cotton that holds its shape all day.',
    details: ['95% Egyptian cotton, 5% elastane', '2x2 fine-rib stretch knit', 'Fitted silhouette, scoop neck', 'Made in Egypt']
  },
  {
    id: 'slouch-tank-butter',
    name: 'Ribbed Tank — Butter',
    type: 'tank',
    category: 'pastels',
    price: 550,
    colors: colorsStartingWith('Butter Yellow'),
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    soldOut: { 'Butter Yellow': ['XS'] },
    description: 'Sun-washed butter yellow in our signature Egyptian cotton rib. Effortless warmth with a clean bound neckline and armholes.',
    details: ['95% Egyptian cotton, 5% elastane', '2x2 fine-rib stretch knit', 'Fitted silhouette, scoop neck', 'Made in Egypt']
  },
  {
    id: 'slouch-tank-espresso',
    name: 'Ribbed Tank — Espresso',
    type: 'tank',
    category: 'earth',
    price: 550,
    colors: colorsStartingWith('Espresso Brown'),
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    soldOut: {},
    description: 'Rich espresso brown ribbed essential made in Egypt. Pairs effortlessly with denim, linen trousers, or tonal layering.',
    details: ['95% Egyptian cotton, 5% elastane', '2x2 fine-rib stretch knit', 'Fitted silhouette, scoop neck', 'Made in Egypt']
  },
  {
    id: 'slouch-tank-forest',
    name: 'Ribbed Tank — Forest',
    type: 'tank',
    category: 'earth',
    price: 550,
    badge: 'Limited',
    colors: colorsStartingWith('Forest Green'),
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    soldOut: { 'Forest Green': ['XS'] },
    description: 'Deep forest green ribbed tank with soft recovery stretch and reinforced neck binding. Small-batch dyed in Egypt.',
    details: ['95% Egyptian cotton, 5% elastane', '2x2 fine-rib stretch knit', 'Fitted silhouette, scoop neck', 'Made in Egypt']
  },
  {
    id: 'slouch-tank-white',
    name: 'Ribbed Tank — Pure White',
    type: 'tank',
    category: 'classics',
    price: 520,
    badge: 'Core',
    colors: colorsStartingWith('Pure White'),
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    soldOut: {},
    description: 'The ultimate wardrobe foundation. Opaque heavyweight Egyptian cotton rib in crisp pure white with zero sheer.',
    details: ['95% Egyptian cotton, 5% elastane', 'Heavyweight non-sheer 2x2 rib', 'Fitted silhouette, scoop neck', 'Made in Egypt']
  },
  {
    id: 'slouch-tank-lilac',
    name: 'Ribbed Tank — Soft Lilac',
    type: 'tank',
    category: 'pastels',
    price: 550,
    colors: colorsStartingWith('Soft Lilac'),
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    soldOut: {},
    description: 'Muted lavender-lilac hue in our signature ultra-soft Egyptian cotton rib. Designed to drape cleanly without losing structure.',
    details: ['95% Egyptian cotton, 5% elastane', '2x2 fine-rib stretch knit', 'Fitted silhouette, scoop neck', 'Made in Egypt']
  }
];

window.getProduct = function (id) {
  return PRODUCTS.find(function (p) { return p.id === id; });
};
window.getColor = function (product, name) {
  return product.colors.find(function (c) { return c.name === name; }) || product.colors[0];
};
window.productUrl = function (product, colorName) {
  var url = 'product.html?id=' + encodeURIComponent(product.id);
  if (colorName) url += '&color=' + encodeURIComponent(colorName);
  return url;
};
