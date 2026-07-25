# COD CRM

Cash-on-delivery CRM — Celia Group admin parity on **Next.js + Convex + Convex Auth**, without public tenant storefronts.

## What’s included (Celia admin parity)

- Dashboard KPIs
- Orders (list, create, detail, status pipeline)
- Call Center board (confirm, RDV, no-reply, agent filters)
- Delivery queue
- Customers
- Products + variants + categories
- Stock / warehouses / inventory history
- Staff & roles (`SUPER_ADMIN`, `BRAND_ADMIN`, `AGENT` + departments)
- Store settings (currency, shipping, etc.)

## Explicitly excluded

- Public tenant websites / storefronts
- Marketing CMS (blogs, landing pages)
- Custom domain / DNS verification

## Stack

- Next.js 16 App Router
- Convex (DB + backend)
- Convex Auth (password)
- shadcn/ui + Tailwind

## Setup

```bash
cd /Users/khalilakirar/Downloads/remix_-darija-script-ai/.cursor/COD-CRM
npm install
npx convex dev          # keep running — pushes schema + functions
```

In another terminal (or after Convex is linked):

```bash
npm run auth:keys       # if JWT keys not set yet
# then set JWT_PRIVATE_KEY + JWKS + SITE_URL via:
# npx convex env set --from-file …
npm run dev:frontend
```

Or combined: `npm run dev` (frontend + convex).

## First login

1. Open http://localhost:3000/signin — sign up
2. Dashboard → **Become SUPER_ADMIN**
3. **Seed demo tenant** (creates demo brand + sample product/warehouse)
4. Use Call Center / Orders / Stock like Celia

## Architecture

- UI: Celia admin components under `src/components/admin`
- Data: Convex modules under `convex/`
- Bridge: `src/app/api/admin/*` Next routes → Convex (keeps Celia fetch() URLs working)
