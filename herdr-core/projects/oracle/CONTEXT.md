# oracle

Pranav's life app: a small Rust server on his MacBook Air that serves the life dashboard and takes check-ins from his
phone (installed as a home-screen web app). Reached only over Tailscale (`tailscale serve`, HTTPS on his tailnet):
no public URL, no Cloudflare. Works while the Mac is awake.

## How it fits

- **Data** lives in `~/vault/data` (private repo, pushed). The only writer is the `life` CLI (`~/vault/tools/life`,
  `life --help`); agents call it. The server never writes data and never edits vault files.
- **Read path:** `life export` gives the whole state as JSON (schema, score, days, events, weeks). The dashboard
  template is `~/vault/tools/dashboard.html` (data replaces the literal `/*__LIFE_DATA__*/null`; fonts in
  `~/vault/tools/fonts` are inlined by `life dashboard`). Its look is set in `~/vault/DESIGN.md`; keep it.
- **Write path:** the phone sends text. The server forwards it to the coach agent with
  `hc send leslie "From Pranav (phone): <text>"` and nothing else. leslie runs its workflows (`~/.config/herdr-core/
  workflows/coach/`), writes through `life`, and the dashboard rebuilds. The server notices the data change
  (watch `~/vault/data`) and pushes it to the phone (SSE or polling).
- **Never:** run shell commands from request input, expose anything beyond the tailnet, log check-in text, or copy
  vault text into the repo. Mental-health data: treat every byte as private.

## Who

| Agent | Role | Owns |
| --- | --- | --- |
| tim-oracle | scout (v0) | ~/Projects/work/personal/oracle |
| leslie (life) | coach | the data and the workflows; ask it before relying on anything new |
| bruce | machine | Tailscale, launchd, the life CLI and dashboard template |

## Decisions

- 2026-12-23: started at Pranav's request; Tailscale over Cloudflare Tunnel (no public URL, fixed HTTPS address on the tailnet, free). Rust. Replaces the Saturday "life app" reminder.
