// HANDYPAD catalogue. Every size × add-on combination is one exact SKU so the cart, order
// summary and checkout work on fixed products exactly like Hyperion.
// Reflective photos are WebP (replaced 2026-09-29); standard photos are still JPG.
const itemImage = (size, finish) =>
  `./src/assets/products/handypad/items/${size.replace('_', '-')}-${finish}.${finish === 'reflective' ? 'webp' : 'jpg'}`;

// List prices in VND per SKU, from HandyPad/HANDYPAD-Odoo-import-PRICED.xlsx (2026-12-07):
// 1 Metre = Double × 2.265; reflective +10%, fireproof +20%, both +30%, rounded to 10,000 ₫.
// The file has no USD prices: USD list = VND ÷ USD_RATE, to the cent.
// Every price shown — on the site, in the specs catalogue and in the Odoo export — is
// PRICE_FACTOR × the list price of that SKU.
const PRICE_FACTOR = 0.9; // 10% off, from 2026-10-01
const USD_RATE = 26000;   // ₫ per US$ (the rate the earlier USD prices were set at)
const SIZE_INFO = [
  { id: 'single', code: 'SGL', label_en: 'Single', label_vi: 'Single', dimensions: '24 × 10 × 5 cm' },
  { id: 'double', code: 'DBL', label_en: 'Double', label_vi: 'Double', dimensions: '24 × 20 × 5 cm' },
  { id: 'one_metre', code: '1M', label_en: '1 Metre', label_vi: '1 Mét', dimensions: '100 × 24 × 5 cm' },
];
//                   standard  reflective  fireproof  reflective + fireproof
const LIST_VND = {
  single:    { STD:  550000, REF:  610000, FR:  660000, REF_FR:  720000 },
  double:    { STD: 1050000, REF: 1160000, FR: 1260000, REF_FR: 1370000 },
  one_metre: { STD: 2380000, REF: 2620000, FR: 2860000, REF_FR: 3090000 },
};
// VND to the whole đồng, USD to the cent. Integer maths (× percent ÷ 100) so a half rounds up reliably.
const percent = Math.round(PRICE_FACTOR * 100);
const priceFromList = vnd => ({
  VND: Math.round(vnd * percent / 100),
  USD: Math.round(Math.round(vnd * 100 / USD_RATE) * percent / 100) / 100,
});
const listKey = (reflective, fireproof) =>
  reflective && fireproof ? 'REF_FR' : reflective ? 'REF' : fireproof ? 'FR' : 'STD';
const cents = value => Math.round(value * 100);
const difference = (a, b) => ({ VND: a.VND - b.VND, USD: (cents(a.USD) - cents(b.USD)) / 100 });

export const ADD_ONS = Object.freeze([
  { id: 'reflective', label_en: 'Reflective tape', label_vi: 'Băng phản quang' },
  { id: 'fireproof', label_en: 'Fireproof canvas', label_vi: 'Vải chống cháy' },
]);

export const products = SIZE_INFO.flatMap(size => [false, true].flatMap(reflective => [false, true].map(fireproof => {
  const finish = reflective ? 'reflective' : 'standard';
  return Object.freeze({
    id: `HP-${size.code}-${reflective ? 'REF' : 'STD'}${fireproof ? '-FR' : ''}`,
    size: size.id,
    reflective,
    fireproof,
    dimensions_display: size.dimensions,
    display_name_en: `HANDYPAD ${size.label_en} ${reflective ? 'Reflective' : 'Standard'}`,
    display_name_vi: `HANDYPAD ${size.label_vi} ${reflective ? 'Phản quang' : 'Tiêu chuẩn'}`,
    prices: Object.freeze(priceFromList(LIST_VND[size.id][listKey(reflective, fireproof)])),
    image_url: itemImage(size.id, finish),
  });
})));

export const findProduct = (size, { reflective = false, fireproof = false } = {}) =>
  products.find(product => product.size === size && product.reflective === reflective && product.fireproof === fireproof) ?? null;

// Per size: base = the standard SKU's price; addOns = what each add-on adds to the standard SKU
// (the catalogue lists these). The add-on steps on the site show the exact difference for the
// current selection instead (addOnPrice), since each SKU price is set on its own.
export const SIZES = Object.freeze(SIZE_INFO.map(size => {
  const base = findProduct(size.id).prices;
  return {
    ...size,
    base,
    addOns: {
      reflective: difference(findProduct(size.id, { reflective: true }).prices, base),
      fireproof: difference(findProduct(size.id, { fireproof: true }).prices, base),
    },
  };
}));

// What ticking `addOn` adds to the SKU chosen now (size + the other add-on as selected).
export const addOnPrice = (size, addOn, selection = {}, currency = 'VND') => {
  const others = { reflective: Boolean(selection.reflective), fireproof: Boolean(selection.fireproof) };
  const without = findProduct(size, { ...others, [addOn]: false });
  const withIt = findProduct(size, { ...others, [addOn]: true });
  return without && withIt ? difference(withIt.prices, without.prices)[currency] : undefined;
};

// Product Range gallery: the six looks customers recognise (fireproof is an option, not a look).
export const RANGE = SIZES.flatMap(size => [false, true].map(reflective => products.find(product =>
  product.size === size.id && product.reflective === reflective && !product.fireproof)));
