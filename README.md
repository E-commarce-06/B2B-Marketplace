# HULUM — B2B Marketplace

Headless B2B multi-vendor marketplace built on the official **Spree Commerce 6** Next.js storefront (`spree/storefront` + `@spree/sdk` `^6.0.7`).

## Local Setup & Spree 6 Connection

1. Install dependencies:
   ```bash
   pnpm install
   ```

2. Configure `.env.local` (already gitignored):
   ```dotenv
   SPREE_API_URL=https://localhost
   SPREE_PUBLISHABLE_KEY=pk_...
   SPREE_MARKETPLACE_ENABLED=true
   ```
   - If your local Spree 6 server uses a self-signed HTTPS certificate on `https://localhost`, trust its local CA in Node via `NODE_EXTRA_CA_CERTS=/path/to/rootCA.pem` (for example with `mkcert`), or run Spree on `http://localhost:3000`.
   - Ensure your Spree 6 store/channel visibility (`login_required` / `prices_hidden`) and seller marketplace settings match your B2B configuration.

3. Run the storefront locally:
   ```bash
   pnpm dev
   ```
   The storefront runs at [http://localhost:3001](http://localhost:3001).

## Quality Checks

- Typecheck: `pnpm exec tsc --noEmit`
- Lint & format check: `pnpm check`
- Locale parity: `pnpm check:locales`
- Unit tests: `pnpm test`
