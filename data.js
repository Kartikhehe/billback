// Demo data for Billback. Shops, distributors, GSTINs, bills and network rates are fictional.
// Product names are real Indian FMCG packs; MRPs are sample values for the demo.
(function (root) {
  const BB = root.BB || (typeof require !== 'undefined' ? require('./audit.js') : null);

  function gstin(state, pan) { // builds a checksum-valid demo GSTIN
    const base = state + pan + '1Z';
    return base + BB.gstinCheckChar(base);
  }

  const shop = { name: 'Shree Ganesh Kirana (demo)', city: 'Kanpur', pincode: '208016', state: '09', marginFloor: 0.08, owner: 'Ramesh Gupta (demo)' };

  const distributors = [
    { id: 'd1', name: 'Agarwal Traders (demo)', gstin: gstin('09', 'DEMOA0001A'), salesman: 'Sunil', phone: '919000000001' },
    { id: 'd2', name: 'Shiv Shakti Agencies (demo)', gstin: gstin('09', 'DEMOS0002S'), salesman: 'Vikas', phone: '919000000002' },
    { id: 'd3', name: 'Gupta Distributors (demo)', gstin: gstin('09', 'DEMOG0003G'), salesman: 'Anil', phone: '919000000003' },
    { id: 'd4', name: 'Maa Durga Enterprises (demo)', gstin: gstin('09', 'DEMOM0004M'), salesman: 'Pankaj', phone: '919000000004' },
  ];

  // GST table. verified=true only where an official / published source confirms the rate change.
  const SRC = 'https://www.business-standard.com/economy/news/gst-rate-cut-fmcg-items-to-boost-consumption-and-demand-125090400224_1.html';
  const gstTable = [
    { hsn: '1905', desc: 'biscuits', rate: 18, from: '2017-07-01', to: '2025-09-21', verified: true, source: SRC },
    { hsn: '1905', desc: 'biscuits', rate: 5, from: '2025-09-22', verified: true, source: SRC },
    { hsn: '1902', desc: 'noodles, pasta', rate: 18, from: '2017-07-01', to: '2025-09-21', verified: true, source: SRC },
    { hsn: '1902', desc: 'noodles, pasta', rate: 5, from: '2025-09-22', verified: true, source: SRC },
    { hsn: '3401', desc: 'soap', rate: 18, from: '2017-07-01', to: '2025-09-21', verified: true, source: SRC },
    { hsn: '3401', desc: 'soap', rate: 5, from: '2025-09-22', verified: true, source: SRC },
    { hsn: '3305', desc: 'shampoo, hair oil', rate: 18, from: '2017-07-01', to: '2025-09-21', verified: true, source: SRC },
    { hsn: '3305', desc: 'shampoo, hair oil', rate: 5, from: '2025-09-22', verified: true, source: SRC },
    { hsn: '3306', desc: 'toothpaste', rate: 18, from: '2017-07-01', to: '2025-09-21', verified: true, source: SRC },
    { hsn: '3306', desc: 'toothpaste', rate: 5, from: '2025-09-22', verified: true, source: SRC },
    { hsn: '2007', desc: 'jams', rate: 5, from: '2025-09-22', verified: true, source: SRC },
    { hsn: '1806', desc: 'chocolate', rate: 5, from: '2025-09-22', verified: false, source: '' },
    { hsn: '2106', desc: 'namkeen, food preparations', rate: 5, from: '2025-09-22', verified: false, source: '' },
    { hsn: '3402', desc: 'detergents', rate: 18, from: '2017-07-01', verified: false, source: '' },
    { hsn: '0902', desc: 'tea', rate: 5, from: '2017-07-01', verified: false, source: '' },
    { hsn: '1512', desc: 'sunflower oil', rate: 5, from: '2017-07-01', verified: false, source: '' },
  ];

  const skus = {
    parleg: { name: 'Parle-G Biscuits 250g', hsn: '19053100', mrp: 25 },
    goodday: { name: 'Good Day Cashew 200g', hsn: '19053100', mrp: 40 },
    colgate: { name: 'Colgate Strong Teeth 200g', hsn: '33061020', mrp: 120 },
    maggi: { name: 'Maggi Masala Noodles 70g', hsn: '19023010', mrp: 15 },
    lux: { name: 'Lux Soap 100g', hsn: '34011190', mrp: 40 },
    dettol: { name: 'Dettol Soap 75g', hsn: '34011190', mrp: 45 },
    clinic: { name: 'Clinic Plus Shampoo 340ml', hsn: '33051090', mrp: 230 },
    surf: { name: 'Surf Excel Easy Wash 1kg', hsn: '34022090', mrp: 145 },
    fortune: { name: 'Fortune Sunflower Oil 1L', hsn: '15121910', mrp: 165 },
    redlabel: { name: 'Red Label Tea 250g', hsn: '09024020', mrp: 145 },
    jam: { name: 'Kissan Mixed Fruit Jam 500g', hsn: '20079990', mrp: 160 },
    bhujia: { name: 'Haldiram Bhujia 200g', hsn: '21069099', mrp: 60 },
  };

  // build a line with correct maths; options override for planted errors
  function L(sku, qty, rate, gst, o = {}) {
    const s = skus[sku];
    const discPct = o.discPct || 0;
    const taxable = o.taxable != null ? o.taxable : Math.round(qty * rate * (1 - discPct / 100) * 100) / 100;
    const gstUse = o.gst != null ? o.gst : gst;
    const tax = Math.round(taxable * gstUse) / 100;
    const igst = o.igst ? tax : 0;
    const half = o.igst ? 0 : Math.round(tax * 50) / 100;
    return {
      sku, desc: s.name, hsn: s.hsn, mrp: o.mrp || s.mrp, qty, free: o.free || 0, rate, discPct, taxable, gst: gstUse,
      cgst: half, sgst: o.igst ? 0 : Math.round((tax - half) * 100) / 100, igst, total: Math.round((taxable + tax) * 100) / 100, expiry: o.expiry || null, batch: o.batch || 'B' + (1000 + qty),
    };
  }
  function bill(id, invoiceNo, date, distributorId, lines, extra = {}) {
    const d = distributors.find((x) => x.id === distributorId);
    const taxable = lines.reduce((s, l) => s + l.taxable, 0);
    const tax = lines.reduce((s, l) => s + l.cgst + l.sgst + l.igst, 0);
    const sum = lines.reduce((s, l) => s + l.total, 0);
    const grand = Math.round(sum);
    return Object.assign({ id, invoiceNo, date, distributorId, supplierGstin: d.gstin, lines,
      totals: { taxable: Math.round(taxable * 100) / 100, tax: Math.round(tax * 100) / 100, roundOff: Math.round((grand - sum) * 100) / 100, grand } }, extra);
  }

  // ---- five sample bills (December 2026) ----
  const samples = [
    bill('s1', 'AT/2026/4471', '2026-12-08', 'd1', [
      L('parleg', 120, 19.2, 5, { gst: 18 }),            // C2: old 18% GST on biscuits
      L('colgate', 24, 92.5, 5, { gst: 18 }),            // C2: old 18% GST on toothpaste
      L('goodday', 48, 30.4, 5, { taxable: 1499.2 }),    // C1: 48 × 30.40 = 1459.20, billed 1499.20
      L('fortune', 12, 140, 5),
    ], { note: 'Old GST rates + a maths error' }),
    bill('s2', 'SSA-8812', '2026-12-09', 'd2', [
      L('maggi', 144, 11.6, 5),                         // C7: buy 12 get 1 not applied
      L('lux', 48, 34.5, 5),                            // C5: up ₹4 since last bill (30.50)
      L('redlabel', 12, 118, 5),
    ], { note: 'Missed scheme + price creep' }),
    bill('s3', 'GD/1209', '2026-12-10', 'd3', [
      L('clinic', 12, 182, 5, { igst: true }),          // C3: IGST on same-state bill
      L('jam', 18, 128, 5, { igst: true, expiry: '2026-12-28' }), // C8: expiry in 18 days
      L('goodday', 24, 30.4, 5, { igst: true }),
    ], { note: 'IGST on a local bill + near-expiry batch' }),
    bill('s4', 'MDE-0331', '2026-12-11', 'd4', [
      L('dettol', 72, 38.5, 5),                         // C6 above Bhav
      L('clinic', 12, 196, 5),                          // C6 above Bhav
      L('redlabel', 24, 127, 5),                        // C6 above Bhav
      L('bhujia', 30, 58, 5),                           // C4: landing above MRP
    ], { note: 'Paying more than shops nearby' }),
    bill('s5', 'AT/2026/4519', '2026-12-12', 'd1', [
      L('parleg', 96, 19.2, 5),
      L('maggi', 96, 11.6, 5, { free: 8 }),
      L('fortune', 12, 140, 5),
    ], { note: 'Clean bill: nothing wrong' }),
  ];

  // purchase history (last rates) for price-creep check
  const history = [
    { sku: 'lux', distributorId: 'd2', date: '2026-11-25', rate: 30.5, mrp: 40 },
    { sku: 'maggi', distributorId: 'd2', date: '2026-11-25', rate: 11.6, mrp: 15 },
    { sku: 'redlabel', distributorId: 'd2', date: '2026-11-25', rate: 118, mrp: 145 },
    { sku: 'parleg', distributorId: 'd1', date: '2026-11-28', rate: 19.2, mrp: 25 },
    { sku: 'fortune', distributorId: 'd1', date: '2026-11-28', rate: 140, mrp: 165 },
    { sku: 'clinic', distributorId: 'd4', date: '2026-11-20', rate: 194, mrp: 230 },
  ];

  // Bhav: pincode 208016 medians from 6 demo shops (last 30 days)
  const bhav = {
    parleg: { median: 19.2, n: 6 }, goodday: { median: 30.4, n: 5 }, colgate: { median: 92.5, n: 4 }, maggi: { median: 11.6, n: 6 },
    lux: { median: 30.8, n: 5 }, dettol: { median: 35.9, n: 4 }, clinic: { median: 182, n: 5 }, redlabel: { median: 118, n: 6 },
    fortune: { median: 140, n: 6 }, jam: { median: 128, n: 3 }, bhujia: { median: 45, n: 3 }, surf: { median: 118, n: 2 },
  };

  const schemes = [
    { sku: 'maggi', name: 'Buy 12, get 1 free', buy: 12, get: 1, from: '2026-12-01', to: '2026-12-31', brand: 'Nestlé', source: 'Scheme circular photo (demo)' },
    { sku: 'parleg', name: 'Buy 48, get 2 free', buy: 48, get: 2, from: '2026-10-01', to: '2026-10-31', brand: 'Parle', source: 'Scheme circular photo (demo, expired)' },
  ];

  // earlier months: findings already claimed (demo history)
  const pastClaims = [
    { id: 'c101', distributorId: 'd1', date: '2026-10-14', amount: 1188, status: 'recovered', recovered: 1188, title: 'Old 18% GST on biscuits (Oct)' },
    { id: 'c102', distributorId: 'd2', date: '2026-10-22', amount: 642, status: 'recovered', recovered: 642, title: 'Noodles scheme not applied (Oct)' },
    { id: 'c103', distributorId: 'd3', date: '2026-11-05', amount: 905, status: 'recovered', recovered: 760, title: 'Short supply: 2 cartons soap (Nov)' },
    { id: 'c104', distributorId: 'd4', date: '2026-11-19', amount: 430, status: 'sent', recovered: 0, title: 'Rate creep on shampoo (Nov)' },
    { id: 'c105', distributorId: 'd1', date: '2026-11-28', amount: 316, status: 'rejected', recovered: 0, title: 'Damaged jam jars (Nov)' },
  ];

  const data = { shop, distributors, gstTable, skus, samples, history, bhav, schemes, pastClaims };
  if (typeof module !== 'undefined') module.exports = data; else root.BBDATA = data;
})(typeof window !== 'undefined' ? window : globalThis);
