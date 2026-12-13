// Billback audit engine: 8 deterministic checks on a distributor purchase bill.
// All money is handled in paise (integers). No network, no randomness.
(function (root) {
  const P = (rupees) => Math.round(rupees * 100);
  const R = (paise) => paise / 100;
  const inr = (paise) => '₹' + R(paise).toLocaleString('en-IN', { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 });

  // ---- GSTIN format + checksum (mod-36) ----
  const CS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function gstinCheckChar(first14) {
    let sum = 0;
    for (let i = 0; i < 14; i++) {
      const v = CS.indexOf(first14[i]);
      const prod = v * (i % 2 === 0 ? 1 : 2);
      sum += Math.floor(prod / 36) + (prod % 36);
    }
    return CS[(36 - (sum % 36)) % 36];
  }
  function gstinValid(g) {
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g || '')) return false;
    return gstinCheckChar(g.slice(0, 14)) === g[14];
  }

  // ---- GST rate lookup: longest HSN prefix valid on the bill date ----
  function gstRateFor(hsn, date, table) {
    const rows = table.filter((r) => hsn && hsn.startsWith(r.hsn) && r.from <= date && (!r.to || date <= r.to));
    rows.sort((a, b) => b.hsn.length - a.hsn.length);
    return rows[0] || null;
  }

  const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);

  // line helpers
  function lineNetUnit(l) { // landed cost of one unit incl. tax, before free goods
    return Math.round(P(l.rate) * (1 - (l.discPct || 0) / 100) * (1 + l.gst / 100));
  }

  /**
   * @param bill    {id, invoiceNo, date, distributorId, supplierGstin, lines[], totals{taxable,tax,roundOff,grand}}
   * @param ctx     {shop:{state, marginFloor}, gstTable, history[], bhav{sku:{median,n}}, schemes[], delivery{lineIdx:{received,damaged}}}
   * @returns Finding[] {code, sev, amount (paise), title, detail, formula, line}
   */
  function audit(bill, ctx) {
    const out = [];
    const push = (f) => out.push(Object.assign({ amount: 0, line: null }, f));
    const shopState = ctx.shop.state;
    const supState = (bill.supplierGstin || '').slice(0, 2);
    const intra = supState === shopState;

    // C3 — GSTIN + tax type
    if (!gstinValid(bill.supplierGstin)) {
      push({ code: 'C3', sev: 'high', title: 'Supplier GSTIN looks invalid', detail: `GSTIN ${bill.supplierGstin || '(missing)'} fails the format or checksum test. Ask for a corrected bill, or input-tax credit may be lost.`, formula: 'GSTIN pattern + mod-36 check digit' });
    }
    const anyIgst = bill.lines.some((l) => (l.igst || 0) > 0);
    const anyCgst = bill.lines.some((l) => (l.cgst || 0) > 0);
    if (intra && anyIgst) {
      push({ code: 'C3', sev: 'high', title: 'IGST charged on a same-state bill', detail: `Supplier state ${supState} = your state ${shopState}, so tax must be CGST + SGST, not IGST. Credit for wrongly charged IGST can be blocked.`, formula: 'GSTIN state code vs shop state' });
    } else if (!intra && anyCgst) {
      push({ code: 'C3', sev: 'high', title: 'CGST/SGST charged on an inter-state bill', detail: `Supplier state ${supState} ≠ your state ${shopState}, so tax must be IGST.`, formula: 'GSTIN state code vs shop state' });
    }

    let sumTotals = 0;
    bill.lines.forEach((l, i) => {
      const n = i + 1;
      const taxableP = P(l.taxable);
      const expectTaxable = Math.round(P(l.rate) * l.qty * (1 - (l.discPct || 0) / 100));
      const taxP = P((l.cgst || 0) + (l.sgst || 0) + (l.igst || 0));
      const totalP = P(l.total);
      sumTotals += totalP;

      // C1 — maths
      const diffTaxable = taxableP - expectTaxable;
      if (diffTaxable > 100) {
        push({ code: 'C1', sev: 'high', line: n, amount: Math.round(diffTaxable * (1 + l.gst / 100)), title: `${l.desc}: line value higher than qty × rate`, detail: `${l.qty} × ${inr(P(l.rate))}${l.discPct ? ` − ${l.discPct}%` : ''} = ${inr(expectTaxable)}, but the bill says ${inr(taxableP)}.`, formula: `(billed taxable − qty × rate) × (1 + GST)` });
      }
      const expectTax = Math.round(taxableP * l.gst / 100);
      if (Math.abs(taxP - expectTax) > 100) {
        push({ code: 'C1', sev: 'medium', line: n, amount: Math.max(0, taxP - expectTax), title: `${l.desc}: tax doesn't match the GST rate printed`, detail: `${l.gst}% of ${inr(taxableP)} is ${inr(expectTax)}, bill shows ${inr(taxP)}.`, formula: 'tax − taxable × GST%' });
      }

      // C2 — GST rate per HSN on bill date
      const row = gstRateFor(l.hsn, bill.date, ctx.gstTable);
      if (row && row.verified && l.gst > row.rate) {
        const amt = Math.round(taxableP * (l.gst - row.rate) / 100);
        push({ code: 'C2', sev: 'high', line: n, amount: amt, title: `${l.desc}: GST charged ${l.gst}%, correct rate is ${row.rate}%`, detail: `HSN ${l.hsn} (${row.desc}) is ${row.rate}% from ${row.from}. Extra tax on ${inr(taxableP)} = ${inr(amt)}.`, formula: 'taxable × (billed % − correct %)', source: row.source });
      }

      // C4 — margin left
      const units = l.qty + (l.free || 0);
      const landing = Math.round(totalP / units);
      const mrpP = P(l.mrp);
      const margin = (mrpP - landing) / mrpP;
      if (landing > mrpP) {
        push({ code: 'C4', sev: 'high', line: n, title: `${l.desc}: you pay more than MRP`, detail: `Landing cost ${inr(landing)} per unit vs MRP ${inr(mrpP)}. You lose money on every unit sold.`, formula: 'line total ÷ (qty + free) vs MRP' });
      } else if (margin < ctx.shop.marginFloor) {
        push({ code: 'C4', sev: 'info', line: n, title: `${l.desc}: thin margin (${(margin * 100).toFixed(1)}%)`, detail: `Landing ${inr(landing)} vs MRP ${inr(mrpP)}; your floor is ${(ctx.shop.marginFloor * 100).toFixed(0)}%.`, formula: '(MRP − landing) ÷ MRP' });
      }

      // C5 — price creep vs this distributor's last bill
      const prev = (ctx.history || [])
        .filter((h) => h.sku === l.sku && h.distributorId === bill.distributorId && h.date < bill.date && daysBetween(h.date, bill.date) <= 60)
        .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      if (prev && prev.mrp === l.mrp) {
        const rise = P(l.rate) - P(prev.rate);
        if (rise > Math.max(50, Math.round(P(prev.rate) * 0.02))) {
          const amt = Math.round(rise * l.qty * (1 + l.gst / 100));
          push({ code: 'C5', sev: 'medium', line: n, amount: amt, title: `${l.desc}: rate up ${inr(rise)} since ${prev.date}`, detail: `Same distributor, same MRP. Last rate ${inr(P(prev.rate))}, now ${inr(P(l.rate))} × ${l.qty} units.`, formula: '(rate − last rate) × qty × (1 + GST)' });
        }
      }

      // C6 — Bhav (pincode median, ≥3 shops)
      const b = (ctx.bhav || {})[l.sku];
      if (b && b.n >= 3) {
        const med = P(b.median);
        if (P(l.rate) > Math.round(med * 1.03)) {
          const amt = Math.round((P(l.rate) - med) * l.qty);
          push({ code: 'C6', sev: 'info', line: n, amount: amt, negotiate: true, title: `${l.desc}: ${(((P(l.rate) - med) / med) * 100).toFixed(1)}% above shops near you`, detail: `${b.n} shops in your pincode paid a median ${inr(med)}; you paid ${inr(P(l.rate))}. Worth negotiating.`, formula: '(rate − pincode median) × qty' });
        }
      }

      // C7 — missed scheme
      (ctx.schemes || []).filter((s) => s.sku === l.sku && s.from <= bill.date && bill.date <= s.to).forEach((s) => {
        const expectFree = Math.floor(l.qty / s.buy) * s.get;
        const missing = expectFree - (l.free || 0);
        if (missing > 0) {
          const amt = missing * lineNetUnit(l);
          push({ code: 'C7', sev: 'high', line: n, amount: amt, title: `${l.desc}: "${s.name}" not applied`, detail: `${l.qty} units qualify for ${expectFree} free; bill gives ${l.free || 0}. Missing ${missing} × ${inr(lineNetUnit(l))}.`, formula: '(⌊qty ÷ buy⌋ × get − free) × net unit rate' });
        }
      });

      // C8 — delivery + expiry
      const d = (ctx.delivery || {})[i] || {};
      if (d.received != null && d.received < l.qty) {
        const short = l.qty - d.received;
        push({ code: 'C8', sev: 'high', line: n, amount: short * lineNetUnit(l), title: `${l.desc}: ${short} short delivered`, detail: `Billed ${l.qty}, counted ${d.received}.`, formula: 'short qty × net unit rate' });
      }
      if (d.damaged > 0) {
        push({ code: 'C8', sev: 'high', line: n, amount: d.damaged * lineNetUnit(l), title: `${l.desc}: ${d.damaged} damaged`, detail: 'Return them or ask for credit.', formula: 'damaged qty × net unit rate' });
      }
      if (l.expiry) {
        const left = daysBetween(bill.date, l.expiry);
        if (left <= 30) {
          push({ code: 'C8', sev: 'medium', line: n, amount: 0, atRisk: totalP, title: `${l.desc}: expires in ${left} days`, detail: `Batch expires ${l.expiry}. ${inr(totalP)} of stock at risk; ask for fresher stock or a return promise.`, formula: 'expiry − bill date ≤ 30 days' });
        }
      }
    });

    // C1 — bill total
    const grandP = P(bill.totals.grand);
    const expectGrand = sumTotals + P(bill.totals.roundOff || 0);
    if (grandP - expectGrand > 100) {
      push({ code: 'C1', sev: 'high', amount: grandP - expectGrand, title: 'Bill total is more than the sum of lines', detail: `Lines add up to ${inr(expectGrand)}, bill total is ${inr(grandP)}.`, formula: 'grand total − Σ line totals − round-off' });
    }
    if (Math.abs(P(bill.totals.roundOff || 0)) > 100) {
      push({ code: 'C1', sev: 'medium', amount: Math.max(0, P(bill.totals.roundOff)), title: 'Round-off is more than ₹1', detail: `Round-off of ${inr(P(bill.totals.roundOff))} on this bill.`, formula: '|round-off| ≤ ₹1' });
    }
    return out;
  }

  // Which of the 8 checks passed / failed / not applicable for the coin strip
  function strip(findings, bill, ctx) {
    const codes = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'];
    return codes.map((c) => {
      if (findings.some((f) => f.code === c && f.sev !== 'info')) return 'f';
      if (findings.some((f) => f.code === c)) return 'w';
      return 'p';
    });
  }

  const recoverable = (findings) => findings.filter((f) => !f.negotiate).reduce((s, f) => s + (f.amount || 0), 0);

  const api = { audit, strip, recoverable, gstinValid, gstinCheckChar, gstRateFor, P, R, inr, lineNetUnit };
  if (typeof module !== 'undefined') module.exports = api; else root.BB = api;
})(typeof window !== 'undefined' ? window : globalThis);
