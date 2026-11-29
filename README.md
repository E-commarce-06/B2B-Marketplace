# HULUM — B2B Marketplace

Headless B2B multi-vendor marketplace built on **Spree Commerce 6** (`spree/storefront` + `@spree/sdk` `^6.0.7`) for Ethiopian wholesalers, manufacturers, distributors, and corporate buyers.

## Local Setup & Spree 6 Connection

1. Install dependencies:
   ```bash
   pnpm install
   ```

2. Configure `.env.local` (already gitignored — see `.env.local.example`):
   ```dotenv
   SPREE_API_URL=https://localhost
   SPREE_PUBLISHABLE_KEY=pk_...
   SPREE_MARKETPLACE_ENABLED=true

   # Optional: enable the dedicated /wholesale portal routes & Quick Order SKU grid
   # SPREE_WHOLESALE_CHANNEL=wholesale
   # SPREE_WHOLESALE_PUBLISHABLE_KEY=

   # Optional: admin token for automatic Seller record provisioning during supplier onboarding
   # SPREE_ADMIN_TOKEN=
   ```
   - If your local Spree 6 server uses a self-signed HTTPS certificate on `https://localhost`, trust its local CA in Node via `NODE_EXTRA_CA_CERTS=/path/to/rootCA.pem` (for example with `mkcert`), or run Spree on `http://localhost:3000`.
   - Ensure your Spree 6 store/channel visibility (`login_required` / `prices_hidden`) and seller marketplace settings match your B2B configuration.

3. Run the storefront locally:
   ```bash
   pnpm dev
   ```
   The storefront runs at [http://localhost:3001](http://localhost:3001).

## HULUM B2B Capabilities & Routes

- **Gated B2B Catalog**: Guests browse catalog items with pricing masked (`HiddenPricingProvider`) and are prompted to sign in or register a business account (`B2BSignInWall` & `B2BCatalogGate`).
- **Batch MOQ & Carton Rules**: `src/lib/utils/quantity-rules.ts` mirrors Spree 6 `Spree::QuantityRule` (`minimum_order_quantity`, `order_multiple`, `purchase_unit`, `units_per_carton`, and optional `hulum_selling_unit` unit labels).
- **Order Minimum Guards**: `CartDrawer`, `/cart`, and `/wholesale/cart` display order-minimum banners and disable checkout until `cart.minimum_order_met` is satisfied.
- **B2B Routes**:
  - `/[country]/[locale]/for-buyers` — Buyer onboarding, MOQ rules, and wholesale workflow
  - `/[country]/[locale]/for-sellers` — Supplier value proposition and onboarding application
  - `/[country]/[locale]/about` — About HULUM B2B Marketplace
  - `/[country]/[locale]/account/register` — Dual Buyer / Supplier registration
  - `/[country]/[locale]/seller-portal` — Seller Portal for authenticated suppliers (inventory locations, batch MOQ/carton product creation, and submission for review)
  - `/[country]/[locale]/wholesale` & `/[country]/[locale]/wholesale/quick-order` — Gated wholesale portal & Quick Order SKU workbench (when `SPREE_WHOLESALE_CHANNEL` is set)

## Quality Checks

- Typecheck: `pnpm exec tsc --noEmit`
- Lint & format check: `pnpm check`
- Locale parity: `pnpm check:locales`
- Unit tests: `pnpm test`
- Production build (requires live `SPREE_API_URL` or mock Store API): `pnpm build`
