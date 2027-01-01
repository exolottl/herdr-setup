# stridton

Shared context for every agent on this project. Keep it short: facts an agent needs before touching code.

## What it is

Stridton is Pranav's AI services company (new name, 2027-01). One offer: we turn a business's existing
enquiries into paid customers. Segments: hospitals, brands with dealers, study-abroad consultancies, plus
custom work.

## Repos

- **enquiry-to-paid** (static site): ~/Projects/personal/enquiry-to-paid, private GitHub
  exolottl/enquiry-to-paid, branch `main`. Start with README.md, PRODUCT.md (confirmed facts, what must never
  be claimed) and RESEARCH.md (source and limits of every public figure).
- Live draft: https://stridton.pages.dev (Cloudflare Pages project `stridton`, `tools/deploy.sh`).
- Blog: posts live in Sanity (project `f8gpf6jb`, public dataset `production`), edited at https://stridton.sanity.studio. `src/lib/posts.js` reads them at build time; the editor's code is in `studio/`.
- Business notes: ~/vault/business/ (read only that folder of the vault).

## Still open (2027-01-02)

- Buy stridton.com.
- Trademark check for Stridton (Indian registry).
- WhatsApp number or calendar link for the booking form (`WHATSAPP`, `BOOKING_URL` in app.js).

## Conventions

- Commit, push and deploy only when Pranav asks.
