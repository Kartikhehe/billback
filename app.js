// Billback app: hash-routed single page. State lives in this browser (localStorage).
(function () {
  const D = window.BBDATA, A = window.BB;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = A.inr, P = A.P;
  const dist = (id) => D.distributors.find((d) => d.id === id);
  const fmtDate = (s) => new Date(s + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const KEY = 'billback-v1';

  // ---------- state ----------
  const fresh = () => ({ audited: [], delivery: {}, claims: [], userBills: [], picked: {}, lang: 'hinglish' });
  let S = fresh();
  try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(fresh(), JSON.parse(raw)); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  const allBills = () => D.samples.concat(S.userBills);
  const getBill = (id) => allBills().find((b) => b.id === id);
  const ctxFor = (b) => ({ shop: D.shop, gstTable: D.gstTable, history: D.history, bhav: D.bhav, schemes: D.schemes, delivery: S.delivery[b.id] || {} });
  const run = (b) => A.audit(b, ctxFor(b));

  // ---------- shell ----------
  const tabs = [['#/app', 'Home'], ['#/scan', 'Scan a bill'], ['#/claims', 'Claims'], ['#/distributors', 'Distributors'], ['#/bhav', 'Bhav'], ['#/enter', 'Enter a bill']];
  function nav(active) {
    $('#nav').innerHTML = location.hash.startsWith('#/') && location.hash !== '#/' ? tabs.map(([h, t]) => `<a href="${h}" class="${active === h ? 'on' : ''}">${t}</a>`).join('') : '<a href="#/app" class="on">Open the demo shop →</a>';
  }
  const coins = (st, cls = '') => `<span class="coins ${cls}" aria-label="8 checks">${st.map((s, i) => `<span class="coin ${s === 'p' ? '' : s}" style="animation-delay:${i * 0.12}s" title="C${i + 1}"></span>`).join('')}</span>`;

  // ---------- landing ----------
  function landing() {
    const b = D.samples[0], f = run(b);
    return `
    <section class="hero">
      <div>
        <h1>Snap the bill.<br><span>Get your money back.</span></h1>
        <p class="lead">Billback checks every distributor bill a kirana store receives (GST, schemes, rates, maths and delivery), shows the rupees you can claim back, and writes the WhatsApp message to the salesman.</p>
        <div class="cta"><a class="btn gold" href="#/app">Try the demo shop, no sign-up</a><a class="btn ghost" href="#/scan">Check a sample bill</a></div>
        <p class="demo-note" style="margin-top:14px">Demo shop, distributors and bills are fictional. Product names are real; MRPs are sample values.</p>
      </div>
      <div class="billart" aria-label="Example: a distributor bill with three problems found">
        <div class="paperbill">
          <div style="display:flex;justify-content:space-between;font-weight:800"><span>${esc(dist(b.distributorId).name)}</span><span>${esc(b.invoiceNo)}</span></div>
          ${b.lines.map((l) => `<div class="row"><span>${esc(l.desc)}</span><span>${l.gst !== 5 ? `<b>GST ${l.gst}%</b>` : 'GST 5%'}</span></div>`).join('')}
          <div class="row" style="border:0;font-weight:800"><span>Total</span><span>${inr(P(b.totals.grand))}</span></div>
        </div>
        <div class="result"><div style="font-size:13px;font-weight:700">Found on this bill</div><div class="amt">${inr(A.recoverable(f))}</div><div style="font-size:13px">${f.length} problems · old GST + a maths error</div><div style="margin-top:8px">${coins(A.strip(f))}</div></div>
      </div>
    </section>
    <section class="steps3">
      <div><h3>1 · Snap</h3><p class="muted" style="margin:0">Photo of the bill the delivery boy hands over, or a WhatsApp copy.</p></div>
      <div><h3>2 · Test</h3><p class="muted" style="margin:0">8 checks run on every line. Each problem shows its rupee value and the exact formula.</p></div>
      <div><h3>3 · Claim</h3><p class="muted" style="margin:0">One tap writes a polite Hinglish message to the salesman, then tracks it until the credit note comes.</p></div>
    </section>
    <div class="sechead"><h2>The 8 checks</h2><span class="muted">gold coin = passed · rust coin = money leaking</span></div>
    <section class="checks8">
      ${[['C1 Bill maths', 'qty × rate, tax, totals, round-off'], ['C2 GST rate', 'HSN vs the official rate on the bill date (22 Sep 2025 cuts)'], ['C3 Tax type + GSTIN', 'CGST/SGST vs IGST, GSTIN checksum'], ['C4 Margin left', 'landing cost vs MRP, below your floor'], ['C5 Price creep', 'same pack, same MRP, rate went up'], ['C6 Bhav', 'what shops in your pincode pay (≥3 shops)'], ['C7 Missed scheme', 'buy-12-get-1 and % offers not applied'], ['C8 Delivery', 'short, damaged, near-expiry stock']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}
    </section>
    <p class="demo-note" style="margin-top:24px">Every rupee comes from a tested, deterministic rule you can see.</p>`;
  }

  // ---------- home ----------
  function stats() {
    let flagged = 0, open = 0;
    S.audited.forEach((id) => { const b = getBill(id); if (b) flagged += A.recoverable(run(b)); });
    const claims = D.pastClaims.concat(S.claims);
    const recovered = claims.reduce((s, c) => s + P(c.recovered || 0), 0);
    open = claims.filter((c) => c.status === 'draft' || c.status === 'sent' || c.status === 'ack').length;
    return { flagged, recovered, open, claims };
  }
  function home() {
    const s = stats();
    const audited = S.audited.map(getBill).filter(Boolean);
    return `
    <h1 class="page">${esc(D.shop.name)}</h1>
    <p class="muted" style="margin:0 0 20px">${esc(D.shop.city)} ${esc(D.shop.pincode)} · 4 distributors · demo data</p>
    <div class="kpis">
      <div class="kpi dark"><div class="l">₹ flagged on bills you checked this month</div><div class="v num">${inr(s.flagged)}</div><div class="l" style="margin-top:6px">${audited.length} bills checked</div></div>
      <div class="kpi"><div class="l">₹ recovered so far</div><div class="v num" style="color:var(--ok)">${inr(s.recovered)}</div><div class="l">from credit notes</div></div>
      <div class="kpi"><div class="l">Open claims</div><div class="v num">${s.open}</div><div class="l"><a href="#/claims">Track them →</a></div></div>
    </div>
    <a class="btn gold" href="#/scan" style="width:100%;min-height:58px;font-size:18px">Scan a bill</a>
    <div class="sechead"><h2>Bills you checked</h2>${S.audited.length ? '<button class="btn ghost sm" id="reset">Reset demo</button>' : ''}</div>
    <div class="list">${audited.length ? audited.map(billRow).join('') : `<div class="card" style="padding:22px">No bills checked yet. Tap <b>Scan a bill</b> and pick a sample bill. It takes 10 seconds.</div>`}</div>
    <div class="sechead"><h2>Waiting to be checked</h2></div>
    <div class="list">${D.samples.filter((b) => !S.audited.includes(b.id)).map((b) => `<a class="card billrow" href="#/bill/${b.id}"><div><b>${esc(dist(b.distributorId).name)}</b><div class="muted" style="font-size:14px">${esc(b.invoiceNo)} · ${fmtDate(b.date)}</div></div><div class="hide-s muted">${b.lines.length} lines</div><div class="num">${inr(P(b.totals.grand))}</div><span class="tag">Check →</span></a>`).join('') || '<p class="muted">All sample bills checked.</p>'}</div>`;
  }
  function billRow(b) {
    const f = run(b), amt = A.recoverable(f);
    return `<a class="card billrow" href="#/bill/${b.id}"><div><b>${esc(dist(b.distributorId).name)}</b><div class="muted" style="font-size:14px">${esc(b.invoiceNo)} · ${fmtDate(b.date)}</div></div><div class="hide-s">${coins(A.strip(f))}</div><div class="num">${inr(P(b.totals.grand))}</div><div class="amt num ${amt ? '' : 'zero'}">${amt ? inr(amt) + ' back' : 'All clear'}</div></a>`;
  }

  // ---------- scan ----------
  function scan() {
    return `
    <h1 class="page">Scan a bill</h1>
    <p class="muted" style="margin:0 0 18px">Pick a sample distributor bill to see Billback at work, or enter one of your own.</p>
    <div class="pick">${D.samples.map((b) => `<button data-scan="${b.id}"><div class="mini"><b>${esc(dist(b.distributorId).name)}</b><br>${esc(b.invoiceNo)} · ${fmtDate(b.date)}<br>${b.lines.map((l) => esc(l.desc) + ' ×' + l.qty).join('<br>')}</div><b>${esc(b.note)}</b><div class="muted" style="font-size:14px">${b.lines.length} lines · ${inr(P(b.totals.grand))}</div></button>`).join('')}</div>
    <div class="drop" style="margin-top:18px"><b>Your own bill</b><span class="muted">Type in the lines from any distributor bill and the same 8 checks run on it.</span><a class="btn sm" href="#/enter">Enter a bill</a></div>
    <p class="demo-note" style="margin-top:14px">In this demo, sample bills come already read (the line items are typed in). Reading bill photos automatically is the next step on the roadmap.</p>`;
  }
  function scanAnim(id) {
    $('#view').innerHTML = `<h1 class="page">Checking bill</h1><div class="progress" id="prog"><div><i></i>Reading the bill lines</div><div><i></i>Running 8 checks</div><div><i></i>Working out what you can claim</div></div>`;
    const items = [...document.querySelectorAll('#prog div')];
    items.forEach((el, i) => setTimeout(() => el.classList.add('on'), 250 + i * 450));
    setTimeout(() => { location.hash = '#/bill/' + id; }, 1700);
  }

  // ---------- bill report ----------
  function invoiceHtml(b, flaggedLines) {
    const d = dist(b.distributorId) || { name: b.supplierName || 'Distributor', gstin: b.supplierGstin };
    return `<div class="invoice ${b.user ? 'user' : ''}">
      <div style="display:flex;justify-content:space-between;gap:10px"><div><b style="font-size:15px">${esc(d.name)}</b><div class="mono" style="font-size:11px">GSTIN ${esc(b.supplierGstin)}</div></div><div style="text-align:right"><b>TAX INVOICE</b><div>${esc(b.invoiceNo)}</div><div>${fmtDate(b.date)}</div></div></div>
      <div style="margin:8px 0 10px;font-size:12px">Bill to: ${esc(D.shop.name)}, ${esc(D.shop.city)} · State 09 (Uttar Pradesh)</div>
      <div class="scroll"><table><thead><tr><th>#</th><th>Item</th><th>HSN</th><th>MRP</th><th>Qty</th><th>Free</th><th>Rate</th><th>Taxable</th><th>GST</th><th>${b.lines.some((l) => l.igst) ? 'IGST' : 'CGST+SGST'}</th><th>Total</th></tr></thead><tbody>
      ${b.lines.map((l, i) => `<tr class="${flaggedLines.has(i + 1) ? 'flag' : ''}"><td>${i + 1}</td><td style="text-align:left">${esc(l.desc)}${l.expiry ? `<div style="font-size:10px">Exp ${esc(l.expiry)}</div>` : ''}</td><td>${esc(l.hsn)}</td><td>${l.mrp}</td><td>${l.qty}</td><td>${l.free || 0}</td><td>${l.rate.toFixed(2)}</td><td>${l.taxable.toFixed(2)}</td><td>${l.gst}%</td><td>${(l.igst || l.cgst + l.sgst).toFixed(2)}</td><td>${l.total.toFixed(2)}</td></tr>`).join('')}
      </tbody></table></div>
      <div style="display:flex;justify-content:flex-end;gap:18px;margin-top:10px;font-weight:700"><span>Round off ${b.totals.roundOff.toFixed(2)}</span><span>Grand total ${inr(P(b.totals.grand))}</span></div>
    </div>`;
  }
  function report(id) {
    const b = getBill(id);
    if (!b) return `<p>Bill not found. <a href="#/scan">Back to scan</a></p>`;
    if (!S.audited.includes(id)) { S.audited.push(id); save(); }
    const f = run(b), amt = A.recoverable(f), st = A.strip(f);
    const picked = S.picked[id] || f.map((x, i) => (x.amount > 0 && !x.negotiate ? i : -1)).filter((i) => i >= 0);
    S.picked[id] = picked; save();
    const flaggedLines = new Set(f.map((x) => x.line).filter(Boolean));
    const negotiate = f.filter((x) => x.negotiate).reduce((s, x) => s + x.amount, 0);
    const d = S.delivery[id] || {};
    const existing = S.claims.find((c) => c.billId === id);
    return `
    <div class="rhead">
      <div><div style="font-weight:700;opacity:.8">${esc((dist(b.distributorId) || {}).name || 'Your distributor')} · ${esc(b.invoiceNo)} · ${fmtDate(b.date)}</div>
        <div class="amt num" id="count" data-to="${amt}">${inr(0)}</div>
        <div style="margin-top:6px">${amt ? 'you can claim back on this bill' : f.length ? 'nothing to claim, but read the warnings' : 'clean bill: every check passed'}${negotiate ? ` · plus ${inr(negotiate)} to negotiate` : ''}</div></div>
      <div>${coins(st)}<div style="font-size:13px;opacity:.75;margin-top:8px">${st.filter((x) => x === 'p').length} of 8 checks passed</div></div>
    </div>
    <div class="rgrid">
      <div>${invoiceHtml(b, flaggedLines)}
        <div class="card ginlo" style="padding:16px;margin-top:16px"><b>Gin lo: count the delivery</b><p class="muted" style="margin:4px 0 8px;font-size:14px">Enter what actually arrived. Short or damaged stock becomes a claim.</p>
          <div class="scroll"><table><thead><tr><th>Item</th><th>Billed</th><th>Received</th><th>Damaged</th></tr></thead><tbody>
          ${b.lines.map((l, i) => `<tr><td>${esc(l.desc)}</td><td>${l.qty}</td><td><input type="number" min="0" inputmode="numeric" id="rcv-${i}" data-dl="${i}" data-k="received" value="${d[i] && d[i].received != null ? d[i].received : ''}" placeholder="${l.qty}" aria-label="Received ${esc(l.desc)}"></td><td><input type="number" min="0" inputmode="numeric" id="dmg-${i}" data-dl="${i}" data-k="damaged" value="${d[i] && d[i].damaged ? d[i].damaged : ''}" placeholder="0" aria-label="Damaged ${esc(l.desc)}"></td></tr>`).join('')}
          </tbody></table></div><button class="btn sm" id="recheck" style="margin-top:10px">Re-run the checks</button></div>
      </div>
      <div class="findings">
        ${f.length ? f.map((x, i) => `<div class="card fd"><div class="row1"><span><span class="tag ${x.sev}">${x.code}${x.sev === 'high' ? ' · money' : x.sev === 'info' ? ' · negotiate' : ''}</span>${x.line ? ` <span class="muted" style="font-size:13px">line ${x.line}</span>` : ''}</span><span class="money num">${x.amount ? inr(x.amount) : x.atRisk ? inr(x.atRisk) + ' at risk' : ''}</span></div>
          <h3>${esc(x.title)}</h3><div class="muted" style="font-size:14.5px">${esc(x.detail)}</div>
          <details><summary>How we got this</summary><div class="mono" style="font-size:13px;margin-top:6px">${esc(x.formula)}</div>${x.source ? `<div style="margin-top:4px">Source: <a href="${esc(x.source)}" target="_blank" rel="noopener">GST rate change, Sep 2025</a></div>` : ''}</details>
          ${x.amount && !x.negotiate ? `<label><input type="checkbox" data-pick="${i}" ${picked.includes(i) ? 'checked' : ''}> Add to claim</label>` : ''}</div>`).join('') : `<div class="cleanbox">All 8 checks passed. Billback doesn't cry wolf.</div>`}
        ${amt ? `<button class="btn gold" id="mkclaim" style="min-height:56px">${existing ? 'Update the claim' : 'Create claim for the salesman'}</button>` : ''}
      </div>
    </div>`;
  }

  // ---------- claims ----------
  function message(c, lang) {
    const d = dist(c.distributorId), b = getBill(c.billId);
    const items = c.items.map((x, i) => `${i + 1}) ${x.title} – ${inr(x.amount)}`).join('\n');
    if (lang === 'en') return `Hello ${d.salesman} ji, this is ${D.shop.name}.\nPlease check bill ${b.invoiceNo} dated ${fmtDate(b.date)}:\n${items}\nTotal: ${inr(c.amountP)}. Kindly send a credit note for this amount. Thank you.`;
    if (lang === 'hi') return `नमस्ते ${d.salesman} जी, ${D.shop.name} से।\nबिल ${b.invoiceNo} (${fmtDate(b.date)}) में ये देख लीजिए:\n${items}\nकुल ${inr(c.amountP)} का क्रेडिट नोट भेज दीजिए। धन्यवाद।`;
    return `Namaste ${d.salesman} ji, ${D.shop.name} se.\nBill ${b.invoiceNo} (${fmtDate(b.date)}) mein ye check kar lijiye:\n${items}\nKul ${inr(c.amountP)} ka credit note bhej dijiye. Dhanyavaad.`;
  }
  function claims() {
    const s = stats();
    const label = { draft: 'Draft', sent: 'Sent', ack: 'Acknowledged', recovered: 'Credit note received', rejected: 'Rejected' };
    return `
    <h1 class="page">Claims</h1>
    <p class="muted" style="margin:0 0 18px">${inr(s.recovered)} recovered so far · ${s.open} open</p>
    <div class="list">${S.claims.length ? S.claims.slice().reverse().map((c) => {
      const d = dist(c.distributorId), msg = message(c, S.lang);
      return `<div class="card claim"><div class="row1" style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${esc(d.name)} · ${esc(getBill(c.billId).invoiceNo)}</b><span class="tag ${c.status === 'recovered' ? 'ok' : c.status === 'rejected' ? 'high' : ''}">${label[c.status]}</span></div>
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><span class="seg">${[['hinglish', 'Hinglish'], ['hi', 'हिंदी'], ['en', 'English']].map(([k, t]) => `<button data-lang="${k}" class="${S.lang === k ? 'on' : ''}">${t}</button>`).join('')}</span><b class="num" style="font-size:20px;color:var(--leak)">${inr(c.amountP)}</b></div>
        <pre>${esc(msg)}</pre>
        <div class="status"><a class="btn sm gold" target="_blank" rel="noopener" href="https://wa.me/${d.phone}?text=${encodeURIComponent(msg)}" data-sent="${c.id}">Send on WhatsApp</a><button class="btn sm ghost" data-copy="${c.id}">Copy</button>
        ${['ack', 'recovered', 'rejected'].map((k) => `<button class="btn sm ghost" data-st="${c.id}:${k}">${label[k]}</button>`).join('')}</div>
        <div class="demo-note">Salesman numbers are dummy numbers in the demo.</div></div>`;
    }).join('') : '<div class="card" style="padding:20px">No new claims yet. Check a bill and tap <b>Create claim</b>.</div>'}</div>
    <div class="sechead"><h2>Earlier claims</h2><span class="demo-note">demo history</span></div>
    <div class="scroll"><table class="t"><thead><tr><th>Date</th><th>Distributor</th><th>What</th><th class="n">Claimed</th><th class="n">Recovered</th><th>Status</th></tr></thead><tbody>
    ${D.pastClaims.map((c) => `<tr><td class="num">${fmtDate(c.date)}</td><td>${esc(dist(c.distributorId).name)}</td><td>${esc(c.title)}</td><td class="n">${inr(P(c.amount))}</td><td class="n">${inr(P(c.recovered))}</td><td><span class="tag ${c.status === 'recovered' ? 'ok' : c.status === 'rejected' ? 'high' : ''}">${label[c.status]}</span></td></tr>`).join('')}
    </tbody></table></div>`;
  }

  // ---------- distributors ----------
  function distributors() {
    const rows = D.distributors.map((d) => {
      const bills = allBills().filter((b) => b.distributorId === d.id && S.audited.includes(b.id));
      const fs = bills.flatMap(run);
      const issues = fs.filter((x) => x.sev !== 'info').length;
      const flagged = bills.reduce((s, b) => s + A.recoverable(run(b)), 0);
      const past = D.pastClaims.filter((c) => c.distributorId === d.id);
      const rec = past.reduce((s, c) => s + P(c.recovered), 0) + S.claims.filter((c) => c.distributorId === d.id).reduce((s, c) => s + P(c.recovered || 0), 0);
      return { d, bills: bills.length, issues, perBill: bills.length ? issues / bills.length : 0, flagged, rec };
    }).sort((a, b) => b.flagged - a.flagged);
    const max = Math.max(1, ...rows.map((r) => r.flagged));
    return `<h1 class="page">Distributor scorecard</h1><p class="muted" style="margin:0 0 18px">Who makes the most mistakes on your bills. Based on the bills you checked plus earlier claims.</p>
    <div class="scroll"><table class="t"><thead><tr><th>Distributor</th><th class="n">Bills checked</th><th class="n">Issues / bill</th><th>₹ flagged</th><th class="n">₹ recovered</th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td><b>${esc(r.d.name)}</b><div class="muted" style="font-size:13px">Salesman: ${esc(r.d.salesman)}</div></td><td class="n">${r.bills}</td><td class="n">${r.bills ? r.perBill.toFixed(1) : '–'}</td><td><div style="display:flex;gap:10px;align-items:center"><span class="num" style="width:76px">${inr(r.flagged)}</span><div class="bar" style="flex:1"><i style="width:${(r.flagged / max) * 100}%"></i></div></div></td><td class="n">${inr(r.rec)}</td></tr>`).join('')}
    </tbody></table></div>${S.audited.length ? '' : '<p class="muted">Check a few sample bills to fill this in.</p>'}`;
  }

  // ---------- bhav ----------
  function bhav() {
    const last = {};
    allBills().filter((b) => S.audited.includes(b.id)).forEach((b) => b.lines.forEach((l) => { if (!last[l.sku] || last[l.sku].date < b.date) last[l.sku] = { rate: l.rate, date: b.date }; }));
    D.history.forEach((h) => { if (!last[h.sku] || last[h.sku].date < h.date) last[h.sku] = { rate: h.rate, date: h.date }; });
    const rows = Object.entries(D.bhav).map(([k, v]) => ({ k, v, sku: D.skus[k], mine: last[k] })).filter((r) => r.mine);
    return `<h1 class="page">Bhav: what shops near you pay</h1><p class="muted" style="margin:0 0 18px">Pincode ${esc(D.shop.pincode)} · last 30 days · shown only when 3 or more shops contribute, and never which shop paid what.</p>
    <div class="scroll"><table class="t"><thead><tr><th>Pack</th><th class="n">Your last rate</th><th class="n">Pincode median</th><th class="n">Shops</th><th>Verdict</th></tr></thead><tbody>
    ${rows.map((r) => { const gap = (r.mine.rate - r.v.median) / r.v.median; const ok = r.v.n >= 3; return `<tr><td>${esc(r.sku.name)}</td><td class="n">${inr(P(r.mine.rate))}</td><td class="n">${ok ? inr(P(r.v.median)) : '–'}</td><td class="n">${r.v.n}</td><td>${!ok ? '<span class="tag info">not enough shops</span>' : gap > 0.03 ? `<span class="tag high">${(gap * 100).toFixed(1)}% above · negotiate</span>` : '<span class="tag ok">fair</span>'}</td></tr>`; }).join('')}
    </tbody></table></div><p class="demo-note">Network rates come from 6 demo shops in this pincode.</p>`;
  }

  // ---------- manual entry ----------
  function enter() {
    const today = new Date(); const ds = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    return `<h1 class="page">Enter a bill</h1><p class="muted" style="margin:0 0 18px">Type the lines from any distributor bill. Line values and tax fill in from qty × rate; change them to match the printed bill exactly.</p>
    <form id="ef" class="card" style="padding:18px">
      <div class="form">
        <label>Distributor<select id="e-dist">${D.distributors.map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select></label>
        <label>Invoice no.<input id="e-inv" required value="INV-001"></label>
        <label>Bill date<input id="e-date" type="date" required value="${ds}"></label>
        <label>Supplier GSTIN<input id="e-gstin" required value="${D.distributors[0].gstin}" maxlength="15"></label>
      </div>
      <div class="scroll"><table class="lines"><thead><tr><th>Pack</th><th>Qty</th><th>Free</th><th>Rate ₹</th><th>GST %</th><th>Taxable ₹</th><th>Tax type</th></tr></thead><tbody id="e-lines"></tbody></table></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button type="button" class="btn sm ghost" id="e-add">Add line</button><button class="btn gold" type="submit">Run the 8 checks</button></div>
    </form>`;
  }
  function lineRow(i) {
    return `<tr><td><select id="l-sku-${i}">${Object.entries(D.skus).map(([k, s]) => `<option value="${k}">${esc(s.name)} · MRP ${s.mrp}</option>`).join('')}</select></td><td><input id="l-qty-${i}" type="number" min="1" value="12"></td><td><input id="l-free-${i}" type="number" min="0" value="0"></td><td><input id="l-rate-${i}" type="number" step="0.01" min="0" value="20"></td><td><input id="l-gst-${i}" type="number" min="0" max="40" value="5"></td><td><input id="l-tax-${i}" type="number" step="0.01" placeholder="auto"></td><td><select id="l-type-${i}"><option value="c">CGST+SGST</option><option value="i">IGST</option></select></td></tr>`;
  }
  let lineCount = 0;
  function readEntry() {
    const lines = [];
    for (let i = 0; i < lineCount; i++) {
      const sku = $('#l-sku-' + i).value, s = D.skus[sku];
      const qty = +$('#l-qty-' + i).value || 0, rate = +$('#l-rate-' + i).value || 0, gst = +$('#l-gst-' + i).value || 0;
      const taxable = $('#l-tax-' + i).value ? +$('#l-tax-' + i).value : Math.round(qty * rate * 100) / 100;
      const tax = Math.round(taxable * gst) / 100, ig = $('#l-type-' + i).value === 'i';
      lines.push({ sku, desc: s.name, hsn: s.hsn, mrp: s.mrp, qty, free: +$('#l-free-' + i).value || 0, rate, discPct: 0, taxable, gst, cgst: ig ? 0 : Math.round(tax * 50) / 100, sgst: ig ? 0 : Math.round(tax * 50) / 100, igst: ig ? tax : 0, total: Math.round((taxable + tax) * 100) / 100 });
    }
    const sum = lines.reduce((s, l) => s + l.total, 0), grand = Math.round(sum);
    return { id: 'u' + Date.now(), user: true, invoiceNo: $('#e-inv').value.trim() || 'INV', date: $('#e-date').value, distributorId: $('#e-dist').value, supplierGstin: $('#e-gstin').value.trim().toUpperCase(), lines, totals: { taxable: 0, tax: 0, roundOff: Math.round((grand - sum) * 100) / 100, grand }, note: 'Entered by hand' };
  }

  // ---------- router ----------
  function count() {
    const el = $('#count'); if (!el) return;
    const to = +el.dataset.to; const t0 = performance.now(); const dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900;
    const step = (t) => { const k = dur ? Math.min(1, (t - t0) / dur) : 1; el.textContent = inr(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function route() {
    const h = location.hash || '#/';
    const parts = h.slice(2).split('/');
    let html = '', active = '#/' + parts[0];
    if (parts[0] === 'scan' && parts[1]) { nav('#/scan'); scanAnim(parts[1]); return; }
    switch (parts[0]) {
      case 'app': html = home(); break;
      case 'scan': html = scan(); break;
      case 'bill': html = report(parts[1]); active = '#/scan'; break;
      case 'claims': html = claims(); break;
      case 'distributors': html = distributors(); break;
      case 'bhav': html = bhav(); break;
      case 'enter': html = enter(); break;
      default: html = landing();
    }
    nav(active);
    $('#view').innerHTML = html;
    if (parts[0] === 'enter') { lineCount = 0; const tb = $('#e-lines'); tb.insertAdjacentHTML('beforeend', lineRow(lineCount++)); }
    count();
    window.scrollTo(0, 0);
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-scan],[data-pick],#mkclaim,#recheck,[data-lang],[data-st],[data-copy],[data-sent],#reset,#e-add');
    if (!t) return;
    if (t.dataset.scan) { location.hash = '#/scan/' + t.dataset.scan; return; }
    const id = (location.hash.match(/#\/bill\/(\w+)/) || [])[1];
    if (t.dataset.pick != null) { const i = +t.dataset.pick; const p = new Set(S.picked[id] || []); t.checked ? p.add(i) : p.delete(i); S.picked[id] = [...p]; save(); return; }
    if (t.id === 'recheck') {
      const dl = {}; document.querySelectorAll('[data-dl]').forEach((inp) => { if (inp.value !== '') { const i = inp.dataset.dl; dl[i] = dl[i] || {}; dl[i][inp.dataset.k] = +inp.value; } });
      S.delivery[id] = dl; delete S.picked[id]; save(); route(); return;
    }
    if (t.id === 'mkclaim') {
      const b = getBill(id), f = run(b), picked = S.picked[id] || [];
      const items = picked.map((i) => f[i]).filter(Boolean).map((x) => ({ title: x.title, amount: x.amount }));
      if (!items.length) return;
      S.claims = S.claims.filter((c) => c.billId !== id);
      S.claims.push({ id: 'c' + Date.now(), billId: id, distributorId: b.distributorId, items, amountP: items.reduce((s, x) => s + x.amount, 0), status: 'draft', recovered: 0 });
      save(); location.hash = '#/claims'; return;
    }
    if (t.dataset.lang) { S.lang = t.dataset.lang; save(); route(); return; }
    if (t.dataset.st) { const [cid, st] = t.dataset.st.split(':'); const c = S.claims.find((x) => x.id === cid); if (c) { c.status = st; c.recovered = st === 'recovered' ? A.R(c.amountP) : 0; save(); route(); } return; }
    if (t.dataset.sent) { const c = S.claims.find((x) => x.id === t.dataset.sent); if (c && c.status === 'draft') { c.status = 'sent'; save(); setTimeout(route, 300); } return; }
    if (t.dataset.copy) { const c = S.claims.find((x) => x.id === t.dataset.copy); if (c && navigator.clipboard) navigator.clipboard.writeText(message(c, S.lang)).then(() => { t.textContent = 'Copied'; }).catch(() => {}); return; }
    if (t.id === 'reset') { S = fresh(); save(); route(); return; }
    if (t.id === 'e-add') { $('#e-lines').insertAdjacentHTML('beforeend', lineRow(lineCount++)); }
  });
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'ef') return;
    e.preventDefault();
    const b = readEntry(); S.userBills.push(b); save(); location.hash = '#/bill/' + b.id;
  });
  window.addEventListener('hashchange', route);
  route();
})();
