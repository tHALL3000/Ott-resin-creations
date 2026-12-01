# Bundle Deals — Implementation Plan

**Spec:** `docs/superpowers/specs/2026-11-30-bundle-deals-design.md`  
**Date:** 2026-11-30

Tasks are ordered by dependency. Each can be committed independently.

---

## Phase 1 — Data Layer

### Task 1: Add `deals` table to Drizzle schema
**File:** `src/lib/db/schema.ts`

Add the `deals` table definition:
- `id`, `categoryId` (FK → categories, ON DELETE CASCADE), `quantity` (int), `bundlePrice` (decimal 10,2), `active` (boolean, default false), `createdAt`, `updatedAt`
- Unique constraint on `categoryId`
- Add `dealsRelations` and wire `many(deals)` into `categoriesRelations`

Run `npm run db:generate` to create the migration, then `npm run db:migrate` to apply it.

---

### Task 2: Seed the three launch deals
**File:** `src/scripts/seed-deals.ts` (new)

Look up category IDs by slug for `magnets`, `keychains`, and `small-ornaments` (confirm slugs match what's in the DB), then insert:
- Magnets: quantity 3, bundle_price 1.00, active false
- Keychains: quantity 2, bundle_price 1.00, active false
- Small ornaments: quantity 2, bundle_price 1.00, active false

Add script to `package.json`: `"db:seed-deals": "tsx src/scripts/seed-deals.ts"`

---

## Phase 2 — API Routes

### Task 3: `GET /api/deals` and `POST /api/deals`
**File:** `src/app/api/deals/route.ts` (new)

- `GET`: return all deals joined with category name. Support `?active=true` query param to filter.
- `POST`: validate body (`categoryId`, `quantity` ≥ 2, `bundlePrice` > 0), return 400 if deal already exists for that category, insert and return created deal.

### Task 4: `PATCH /api/deals/[id]` and `DELETE /api/deals/[id]`
**File:** `src/app/api/deals/[id]/route.ts` (new)

- `PATCH`: accept partial body, update only provided fields, return updated deal.
- `DELETE`: hard delete, return 204.

---

## Phase 3 — Cart Type Update

### Task 5: Add `categoryId` to `CartItem`
**Files:** `src/types/cart.ts`, `src/contexts/CartContext.tsx`, `src/app/cart/__tests__/page.test.tsx`, `src/contexts/__tests__/CartContext.test.tsx`

- Add `categoryId: string` to the `CartItem` interface.
- Update `CartContext` `addItem` to accept and store `categoryId`.
- Fix all test files that construct `CartItem` objects to include `categoryId`.
- Update everywhere `addItem` is called (product cards, any "Add to cart" buttons) to pass `categoryId`.

---

## Phase 4 — Bundle Calculation

### Task 6: `applyBundleDeals` pure function
**File:** `src/lib/utils/deals.ts` (new)

```ts
function applyBundleDeals(items: CartItem[], deals: Deal[]): CartSummary
```

Logic per deal:
- Filter items by `categoryId`
- `bundles = floor(count / quantity)`, `remainder = count % quantity`
- `bundleSubtotal = bundles × bundlePrice`
- `remainderSubtotal = sum of remainder items' actual prices`
- `savings = sum(all eligible item prices) - (bundleSubtotal + remainderSubtotal)`

Returns: `{ dealLines, dealSavings, grandTotal }`

Write unit tests in `src/lib/utils/__tests__/deals.test.ts` covering:
- No active deals → grandTotal equals sum of all item prices
- Exact bundle match (e.g. exactly 3 magnets)
- Partial bundle with remainder (e.g. 4 keychains = 1 bundle + 2 at regular price)
- Multiple deal categories in one cart

---

## Phase 5 — Storefront

### Task 7: Deal badge on `ProductCard`
**Files:** `src/components/ProductCard.tsx`, `src/components/ui/ProductCard.tsx`

Audit which is in active use on the shop/category pages. Add optional `dealLabel?: string` prop (formatted by caller as `"${qty} for $${price}"`). Render a badge when prop is present, reusing the spring sale badge style.

### Task 8: `BundleDealsSection` component
**Files:** `src/components/shop/BundleDealsSection.tsx` (new), `BundleDealsSection.module.scss` (new)

Props: `deals: Deal[]`. Returns `null` when `deals` is empty. Otherwise renders a row of deal cards — each showing category name and auto-formatted deal text.

### Task 9: Wire deals into the shop page
**File:** `src/app/shop/page.tsx`

Fetch active deals via `GET /api/deals?active=true`. Pass deals to `BundleDealsSection` and to each `ProductCard` (match by `categoryId`).

---

## Phase 6 — Cart Display & Email

### Task 10: Cart page deal summary
**File:** `src/app/cart/page.tsx`, `src/app/cart/cart.module.scss`

Call `applyBundleDeals` with cart items and active deals. Below the item list, render:
- Each deal line: `"2× Keychains bundle (2 for $1) — $2.00"`
- Savings line: `"You saved $X with bundle deals"` (hidden if dealSavings is 0)
- Update subtotal to use `grandTotal` from the calculation.

Fetch active deals client-side on cart page load.

### Task 11: Cart inquiry email
**File:** `src/app/api/cart/submit-inquiry/route.ts`

Pass active deals into `applyBundleDeals` on the server side. Append the deal breakdown to the inquiry email body so Janet sees the customer's expected price.

---

## Phase 7 — Admin Dashboard

### Task 12: Deals admin page
**Files:** `src/app/admin/deals/page.tsx` (new), `deals.module.scss` (new)

Build the deals management page:
- Table: Category, Deal (auto-formatted), Qty, Bundle Price, Active toggle, Edit, Delete
- Active toggle fires `PATCH /api/deals/[id]` with `{ active: !current }`, updates UI optimistically
- Edit: inline row with qty and price fields, saves via PATCH
- Delete: confirm dialog, fires DELETE
- Add Deal form: category dropdown (filtered to categories without a deal), qty, bundle price. Submits via POST. New deal starts inactive.

### Task 13: Add Deals link to admin nav
**File:** Admin nav component (identify exact file — likely in `src/components/layout/` or the admin layout)

Add "Deals" nav link pointing to `/admin/deals`.

---

## Phase 8 — Cleanup & Ship

### Task 14: Verify & commit
- Run `npm test` — confirm no regressions
- Run `npm run build` — confirm no type errors
- Activate the three seed deals in the admin dashboard
- Commit and push
