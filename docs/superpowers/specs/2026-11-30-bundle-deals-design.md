# Bundle Deals Feature Design

**Date:** 2026-11-30  
**Project:** Huberduberkid Resin Creations  
**Status:** Approved for implementation

---

## Overview

Add a bundle deals system that lets Janet offer fixed-price bundles per category — e.g. "3 magnets for $1", "2 keychains for $1". Janet controls deals from the admin dashboard. Deals display as badges on product cards, in a storefront callout section, and are reflected in cart totals and inquiry emails.

### Launch deals
- Magnets → 3 for $1.00
- Keychains → 2 for $1.00
- Small ornaments → 2 for $1.00

---

## 1. Data Layer

### New table: `deals`

```sql
deals
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
  category_id     uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE
  quantity        integer NOT NULL            -- items needed to trigger bundle
  bundle_price    decimal(10,2) NOT NULL      -- flat price for one complete bundle
  active          boolean NOT NULL DEFAULT false  -- off by default; Janet activates manually
  created_at      timestamp NOT NULL DEFAULT now()
  updated_at      timestamp NOT NULL DEFAULT now()
```

No `label` column. All display text is derived at render time as `"${quantity} for $${bundlePrice}"` — badge, callout section, cart, and email all stay in sync automatically when Janet edits the price or quantity.

**Constraints:**
- One deal per category (unique on `category_id`) — Janet can run a category on one deal at a time
- `quantity` must be ≥ 2
- `bundle_price` must be > 0

**No changes to existing tables.** The `categories` and `products` tables are untouched.

### Drizzle schema addition

Add `deals` table definition and a `dealsRelations` relation to `categoriesRelations` in `src/lib/db/schema.ts`.

---

## 2. API Routes

### `GET /api/deals`
Returns all deals joined with their category name. Used by both the admin dashboard and the storefront.

Query param: `?active=true` — storefront uses this to fetch only active deals.

Response:
```json
[
  {
    "id": "...",
    "categoryId": "...",
    "categoryName": "Keychains",
    "quantity": 2,
    "bundlePrice": "1.00",
    "active": true
  }
]
```

### `POST /api/deals`
Create a new deal. Admin only (no auth currently on the admin routes — consistent with existing pattern).

Body: `{ categoryId, quantity, bundlePrice, active }`

Returns the created deal. 400 if a deal already exists for that category.

### `PATCH /api/deals/[id]`
Update any field on a deal. Used for inline edits and the active toggle.

Body: partial — any subset of `{ quantity, bundlePrice, active }`

### `DELETE /api/deals/[id]`
Hard delete. Admin use only.

---

## 3. Admin Dashboard

### New page: `/admin/deals`

**Deals list table** — columns: Category, Deal (auto-formatted), Qty, Bundle Price, Active, Actions

- **Active toggle** — switches `active` via PATCH immediately, no page reload
- **Edit** — opens an inline edit row (same pattern as the existing product edit flow): fields for quantity and bundle price only. Save commits via PATCH.
- **Delete** — single confirm dialog, then DELETE
- **Add Deal button** — opens a form above the table:
  - Category dropdown (populated from `/api/categories`, filtered to categories that don't already have a deal)
  - Quantity (number input, min 2)
  - Bundle Price (currency input)
  - New deals are inactive by default — Janet activates after reviewing

### Dashboard nav

Add "Deals" link to the admin sidebar/nav, between Products and Dashboard.

### Files touched
- `src/app/admin/deals/page.tsx` (new)
- `src/app/admin/deals/deals.module.scss` (new)
- Admin nav component (existing) — add Deals link

---

## 4. Storefront

### Product card badge

When a product's category has an active deal, `ProductCard` shows a badge auto-formatted from the deal (e.g. `"3 for $1"`). The badge reuses the existing visual treatment from the spring sale discount badge.

The active deals list is fetched once at the page level and passed down — no per-card fetch.

### Bundle Deals callout section

On the shop page (`/shop`), when at least one deal is active, a `BundleDealsSection` component renders above the product grid. It lists each active deal as a simple card: category name, label, short description ("Mix and match — add 3 to your cart").

Hidden entirely when no deals are active — no empty state needed.

### Files touched
- `src/components/shop/BundleDealsSection.tsx` (new)
- `src/components/shop/BundleDealsSection.module.scss` (new)
- `src/components/ProductCard.tsx` and `src/components/ui/ProductCard.tsx` — both exist in the repo; audit which is in active use on the shop page and update that one (likely both need the `dealLabel` prop added)
- `src/app/shop/page.tsx` — fetch active deals, pass to section and product cards

---

## 5. Cart Logic

### Bundle calculation

The cart currently stores items with `productId`, `name`, `price`, `description`, `imageUrl`. To apply deals, the cart also needs `categoryId` on each item.

**Change:** Add `categoryId: string` to the `CartItem` type (`src/types/cart.ts`) and populate it when items are added to cart. This is a breaking change to CartItem — every place that constructs a CartItem (CartContext `addItem`, any tests that create CartItem objects) must be updated to pass `categoryId`.

**Calculation (pure function, no side effects):**

```
function applyBundleDeals(items: CartItem[], deals: Deal[]): CartSummary

For each active deal:
  - eligibleItems = items where item.categoryId === deal.categoryId
  - bundles = floor(eligibleItems.length / deal.quantity)
  - remainder = eligibleItems.length % deal.quantity
  - bundleSubtotal = bundles × deal.bundlePrice
  - remainderSubtotal = sum of remainder items' actual prices
  - savings = sum(eligibleItems prices) - (bundleSubtotal + remainderSubtotal)

Return:
  - dealLines: one entry per deal with bundles applied, e.g. { label: "2× Keychain bundle (2 for $1)", total: 2.00 }
  - dealSavings: total dollars saved across all deals
  - grandTotal: sum of all items with deal pricing applied
```

### Cart page display

Add a "Deals Applied" section between the item list and the total:
- Each deal line shows: `2× Keychains bundle deal — $2.00`
- Savings callout: `You saved $X with bundle deals`
- Subtotal reflects deal pricing

### Cart inquiry email

The email sent to Janet (`src/app/api/cart/submit-inquiry/route.ts`) is updated to include the deal breakdown in the same format as the cart display. Janet needs to know the customer's expected price so she can honor it.

---

## 6. Drizzle Migration

One new migration generated via `npm run db:generate` and applied with `npm run db:migrate`.

Seed script (`src/scripts/seed-deals.ts`) inserts the three launch deals after migration. Run once against production.

---

## 7. Testing

- Unit tests for the bundle calculation pure function — covers: no deals active, partial bundle (remainder items), multiple deal categories in one cart, item count exactly equals bundle quantity
- Component test for `BundleDealsSection` — renders when deals present, hidden when empty
- Cart context tests updated to cover `categoryId` on CartItem

---

## Out of Scope

- Deal expiry dates — Janet toggles manually
- Per-product deal eligibility within a category — all products in the category qualify
- Stacking deals with the spring sale — deals and spring sale are independent; both can be active, displayed separately
- Payment processing — site remains inquiry-based
