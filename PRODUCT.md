# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The primary user is the cashier at the counter. A cashier rings up sales on a tablet or desktop with a barcode scanner, or with the device camera, and prints receipts on an 80 mm printer. They work through busy hours, power cuts and dropped connections. When the cashier's needs conflict with another user's, the cashier wins.

Other users:
- Business owners and admins manage stores, registers, products, stock, staff, roles and settings from the admin area, and read the dashboard and reports.
- Store managers run their assigned stores, check register sessions and see their stores' sales.
- Inventory staff receive stock and make adjustments.
- Accountants read sales, sessions and reports across the business and export CSV.

Each person sees only what their role allows. Roles are the six fixed defaults or custom roles the business creates, scoped to the whole business or to chosen stores.

## Product purpose

RetailPOS is a multi-tenant web point of sale for retail businesses in Myanmar. Target shops are mini-marts and convenience stores, clothing, electronics and cosmetics shops, and general merchandise retailers. It covers checkout, register cash sessions, products with variants and barcodes, stock across stores, customers, sales history, a dashboard and reports in one system. Success means fast, correct checkout at the counter, stock figures the owner can trust, and report totals that match the sales list.

## Positioning

- **Built for Myanmar:**
  - Amounts are in MMK, rounded to whole kyat, with optional cash rounding to 50 or 100 Ks.
  - Payment methods include Cash, KBZPay, WavePay, AYA Pay, MMQR, MPU, card and bank transfer.
  - Burmese text is stored as Unicode and survives receipts and Excel CSV exports.
  - Days are counted in each store's own timezone.
- **Survives outages:**
  - The cart in progress is saved in the browser and survives reloads and power cuts.
  - Checkout retries with the same key, so a sale is never lost or recorded twice.
  - The POS never shows a receipt the server hasn't confirmed.
- **Simple for small shops:** A mini-mart owner can set it up and train a cashier quickly.

## Operating context

- **Counter hardware:** tablets and desktops in a browser, USB or Bluetooth barcode scanners, the device camera as a fallback scanner, and 80 mm receipt printers through browser printing.
- **Register sessions:** a cashier opens a session with opening cash, records cash in and out, and closes with a blind count. A manager can force-close a session. Expected and counted cash are compared, and the difference is reported as short or over.
- **Outages:** power and internet outages are common. Until offline checkout ships, shops follow a paper fallback and enter those sales afterwards as normal sales with a note. Backdated sale entry is not supported.
- **Interface language:** English for now. Burmese is planned.
- **Formats:** dates are DD/MM/YYYY. Money is shown as "25,000 MMK", and Asia/Yangon is the default timezone.

## Capabilities and constraints

- **Shipped (milestones 1–6):**
  - Organizations, stores and registers.
  - Employees with default and custom roles, with store-scoped permissions.
  - Products with variants, SKUs, EAN-13 barcodes and labels, plus categories and brands.
  - Inventory, receiving, adjustments and stock movements.
  - POS checkout with line and cart discounts, split payments and receipts.
  - Register sessions.
  - Sales history and customers.
  - Dashboard, and sales, inventory and session reports with CSV export.
  - Changes are recorded in an audit log. The web app has no audit log page yet.
- **Not in the MVP:** tax, sale voids and refunds, credit sales, price overrides at the till, offline checkout and a platform admin UI. Offline checkout is the first item after the MVP.
- **Terms:**
  - A business is an "organization" in the code.
  - A sale's day is its "business day" in its store's timezone.
  - Net sales are gross sales minus discounts.
  - "Collected" means amounts taken per payment method, which include cash rounding.
- **Stack:** Next.js, React, TypeScript, Tailwind CSS, shadcn/ui and TanStack Query on the web, with the NestJS and PostgreSQL API in `retailpos-api`. The full requirements are in `retailpos-api/docs/PRD.md`.

## Brand commitments

"RetailPOS" is a working name, not final. There is no logo, brand guide or other brand material yet.

## Evidence on hand

The only data is development seed data and test fixtures. There are no customers, testimonials, case studies, usage numbers or press yet. Future work must not invent any of these.

## Product principles

1. The counter comes first. Checkout speed, touch use and scanner flow outrank admin convenience.
2. Never lose or duplicate a sale. When state is uncertain, say so, and don't show success the server hasn't confirmed.
3. Figures must reconcile. Report totals match the sales list for the same filters, and money is exact to the kyat.
4. Show only what each role allows, and keep each business's data separate from every other business's.
5. Myanmar is the default market, not a translation. Local payments, kyat rounding, Burmese text and store timezones work without extra setup.

## Accessibility and inclusion

The requirements call for accessible forms, touch-friendly checkout, and responsive desktop and tablet layouts. Every screen needs loading, empty, error, offline and success states, and sensitive actions need confirmation dialogs. No formal standard such as a WCAG level has been chosen yet.
