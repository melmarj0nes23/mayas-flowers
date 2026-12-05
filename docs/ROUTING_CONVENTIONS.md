# Maya's Flower Shop — Routing Conventions (On Record)

Every page created in Maya's Flower Shop must have its own dedicated, clean URL path using standard path-based routing (no `#hash` URLs for pages).

## Registered Routes (Phase 1)

| Page | Clean URL |
| :--- | :--- |
| Home | `/` |
| Shop Flowers | `/shop` |
| Shop Flowers (by Occasion) | `/shop/birthday`, `/shop/anniversary`, `/shop/just-because`, `/shop/sympathy` |
| Occasions | `/occasions` |
| About Us | `/about` |
| Contact | `/contact` |

## Rules for All Future Pages (Phase 2 Onwards)

1. Register every new page in `src/types/storefront.ts` (`StorefrontRoute`) and `src/routing/routes.ts` (`ROUTE_REGISTRY`) with a lowercase, hyphenated clean path (for example: `/account`, `/product/:slug`, `/faq`, `/delivery-areas`, `/checkout`).
2. Render navigation links using `<a href="/clean-path">` and intercept plain left-clicks via `shouldInterceptNavClick` + `window.history.pushState`.
3. Synchronize browser `popstate` events and update `document.title` for each route.
4. Keep routing compatible with Cloudflare Pages SPA fallback (`index.html` serving for clean URLs).
