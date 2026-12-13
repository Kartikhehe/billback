# Billback

**Snap the bill. Get your money back.**

Billback checks every distributor purchase bill a kirana store receives, finds the money leaking out of it, and writes the claim to the salesman.

**Live demo:** https://kartikhehe.github.io/billback/ (tap **Try the demo shop**, no sign-up)

**Demo video (2 min):** [Billback_Demo.mp4](https://kartikhehe.github.io/billback/Billback_Demo.mp4) · **Deck:** [PDF](KartikRaj_RackItUp2026_Billback.pdf)

![Billback landing](screenshot-landing.png)

## The problem

A kirana store keeps a thin margin on packaged goods, and the distributor's bill decides how much of it the shop actually keeps:

- **Old GST rates on new bills.** From 22 Sep 2025, GST on biscuits, noodles, soaps, shampoo, toothpaste and jams moved to 5%. A line still billed at 18% overcharges 13% of its value.
- **Schemes that never reach the shop.** Brand offers such as "buy 12, get 1 free" are released to distributors first and often don't get passed on.
- **Rate creep, maths errors, IGST on local bills, short or near-expiry stock.** These are small errors spread over many distributors and hundreds of lines, checked from memory at a busy counter.

Billing and khata apps record purchases but don't test them. Brand apps show one brand's schemes only. Nothing checks the purchase bill from the shop's side.

## What Billback does

1. **Snap.** Pick a bill (sample bills in the demo, or type in your own).
2. **Test.** 8 deterministic checks run on every line, and each problem shows its rupee value and the formula behind it.
3. **Claim.** One tap writes a polite message in Hinglish, Hindi or English and opens WhatsApp to the salesman. The claim is tracked until the credit note arrives.

![Leak report](screenshot-report.png)

### The 8 checks

| Code | Check | Rule | ₹ amount |
|---|---|---|---|
| C1 | Bill maths | qty × rate − discount vs taxable value; tax vs GST %; Σ lines vs total; round-off ≤ ₹1 | overcharged difference |
| C2 | GST rate | HSN looked up in the rate table valid on the bill date (22 Sep 2025 cuts); only verified rows can flag | taxable × (billed % − correct %) |
| C3 | Tax type & GSTIN | same state → CGST + SGST, else IGST; GSTIN format + mod-36 checksum | flags input-tax-credit risk |
| C4 | Margin left | landing cost per unit (free goods included) vs MRP | warning; landing above MRP is high |
| C5 | Price creep | same pack, same distributor, same MRP, rate up > max(2%, ₹0.50) within 60 days | rise × qty × (1 + GST) |
| C6 | Bhav | rate > 3% above the pincode median, shown only with ≥ 3 shops | gap × qty (to negotiate) |
| C7 | Missed scheme | expected free = ⌊qty ÷ buy⌋ × get on the bill date | missing free × net unit rate |
| C8 | Delivery (Gin lo) | counted vs billed, damaged units, expiry within 30 days | short or damaged × net unit rate |

All money is handled in paise (integers). The engine (`audit.js`) is pure JavaScript with no network calls, and it is covered by unit tests.

Also in the app: home dashboard (₹ flagged vs ₹ recovered), claim tracker, distributor scorecard, Bhav (pincode rate benchmark), manual bill entry, and a "Gin lo" delivery count.

![Claim message](screenshot-claim.png)

## Run it

```bash
npm test        # 13 unit tests for the audit engine
npx serve .     # or open index.html in a browser
```

No build step, no dependencies. It's plain HTML, CSS and JavaScript, so it runs anywhere, including GitHub Pages.

## Files

| File | What it is |
|---|---|
| `index.html` | App shell and styles |
| `app.js` | Screens, routing, claims, WhatsApp messages, local storage |
| `audit.js` | The 8-check audit engine |
| `data.js` | Demo shop, distributors, sample bills, GST table, Bhav network, schemes |
| `audit.test.mjs` | Unit tests (`node --test`) |

## Honest notes

- The demo shop, distributors, GSTINs, salesman numbers and network rates are fictional. Product names are real Indian FMCG packs; MRPs are sample values.
- Sample bills come already read (their line items are typed in). Reading bill photos automatically with a vision model is the next step.
- GST rows are used for flags only when the rate change is confirmed by a published source (see `data.js`).

## Roadmap

Photo reading with a vision model, a WhatsApp bill-intake bot, GSTR-2B reconciliation for GST-registered shops, regional languages, a real pincode network with k-anonymity, a "clean bill" badge for distributors, and ONDC DigiDukaan integration.

## Author

Kartik Raj · Rack It Up 2026 (Local Business & Commerce) · MIT licence
