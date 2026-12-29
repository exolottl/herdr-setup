# oracle

Pranav's life app. A small Rust server on his MacBook Air serves the life dashboard. A native Android app and
home-screen widgets on his OnePlus Nord CE4 show it, take check-ins and send leslie's reminders. Reached only over
Tailscale (`tailscale serve`, HTTPS on his tailnet): no public URL, no Cloudflare. Works while the Mac is awake.

## How it fits

- **Data** lives in `~/vault/data` (private repo, pushed). The only writer is the `life` CLI (`~/vault/tools/life`,
  `life --help`); agents call it. The server never writes data. Its only vault writes are
  notes Pranav saves from the phone (`src/notes.rs`: `*.md` under me/, daily/, reminders/, quests/, journal/, plus new journal/img/*.jpg from POST /api/journal, committed alone and
  pushed; approved by Pranav 2026-12-23).
- **Read path:** `life export` gives the whole state as JSON (schema, score, days, events, weeks). The dashboard
  template is `~/vault/tools/dashboard.html` (data replaces the literal `/*__LIFE_DATA__*/null`; fonts in
  `~/vault/tools/fonts` are inlined by `life dashboard`). Its look is set in `~/vault/DESIGN.md`; keep it.
- **Write path:** the phone sends text. The server forwards it to the coach agent with
  `hc send leslie "From Pranav (phone): <text>"` and nothing else. leslie runs its workflows (`~/.config/herdr-core/
  workflows/coach/`), writes through `life`, and the dashboard rebuilds. The server watches `~/vault/data` and
  `~/vault/tools` and pushes a `reload` over SSE to open pages.
- **Never:** run shell commands from request input, expose anything beyond the tailnet, log check-in text, or copy
  vault text into the repo. Mental-health data: treat every byte as private. No vault text in any notification.

## Repo map (`~/Projects/work/personal/oracle`, GitHub `exolottl/oracle`, private)

Read `CLAUDE.md` first (routes, settings, checks, rules). Then:

- `src/`: axum server.
  - `lib.rs`: routes.
  - `page.rs`: the dashboard plus `assets/head.html` and `assets/checkin.html`.
  - `checkin.rs`: POST /checkin to `hc send`.
  - `guard.rs`: Host allow-list and same-origin.
  - `live.rs`: file watch and SSE.
  - `widget.rs`: `/api/widget`.
  - `history.rs`: `/api/widget/history`, the dashboard's habit grids.
  - `notify.rs`: reminder rules. The `NOTIFY` block holds every time.
  - `urge.rs`: `GET /api/urges`: leslie's urge list and advice (`schema.rules.urges`) and "Urges this week".
  - `chat.rs`: the chat thread with leslie (`~/.local/state/oracle/chat.jsonl`, 0600), `GET /api/chat`, and the
    `oracle reply "<text>"` CLI leslie answers with. Rejects arguments starting with `-`. Keeps the last 30 days
    or 500 messages, whichever is smaller.
  - `GET /api/app`: `{version_code, version_name, sha256, size}` of the served APK, read from
    `android/dist/oracle-widget.json` next to it; the phone app uses it to update itself. Read-only.
  - `tests/app.rs` uses a fake `life` and a fake `hc`, so nothing reaches leslie.
- `assets/checkin.html`: the web check-in bar. It reloads on SSE, on return after 30s or more hidden, and on SSE
  reconnect, because Android pauses the stream in the background.
- `android/` (Kotlin, no Compose, plain Views and Canvas; README there). Package `com.pranav.oracle.widget`, v0.2.
  - `AppActivity`: the launcher. The dashboard full screen in a WebView, oracle host only, offline screen with
    retry.
  - `ChatActivity`, `Chat.kt` and `Checkin.kt`: the chat with leslie. Sending posts `{id,text}` to `/checkin`
    with `Origin: ORACLE_URL`; the draft and id are kept until sent, so a retry is idempotent. The thread polls
    every 4 s while open. Each reply notifies once (title "Leslie", "Life" on the lock screen). The phone caches
    30 days only. Inside the app a native "Message Leslie" bar replaces the page's check-in bar.
  - `UrgeActivity`, `Urge.kt`, `WaveView.kt`, `Outbox.kt`: urge surfing (brief `.impeccable/surfaces/urge.md`).
    leslie's protocol: an `urge start …` and an `urge end …` line through `/checkin` (queued offline in `Outbox`);
    leslie logs the `urge` event; an `urge update` line goes when the strength rises by 2+ or reaches 9. The main
    advice is leslie's live reply (chat polled every 4 s); urges.json lines are the fallback. Advice is shown exactly. Wording: "It passed" / "I acted on it", then "Logged.
    That's data, not failure." Never 'relapse', 'failed', 'gave in', 'clean days' or day counters; no XP. The help
    row (leslie's words, 14416 / 112 / a contact) is always one tap away and opens itself at 9–10 or on self-harm
    words. It is never a notification.
  - `Notify.kt`: leslie's 4 reminders from `/api/widget`'s `due`. Each key is shown once, ever. Lock screen
    shows "Life" only.
  - `RefreshWorker`: WorkManager every 15 min. It fetches both APIs, redraws the widgets and runs Notify.
  - Widgets: Character (`Render.kt`), Night check-in and Habit grid (`GridCard.kt`, `GridWidgets.kt`), and Stats
    and This week (`SheetCards.kt`, `SheetWidgets.kt`). Each is one bitmap per launcher size via `CardViews`.
    Shared drawing is in `Painter.kt`.
  - Previews: `GridPreviewTest`, `AppScreensTest` (Robolectric, native graphics, 420 dpi). Run with
    `-Ppreviews=<scratch dir>`. Previews with real data and Pranav's home screen go only to the gitignored
    `.impeccable/review/`. `docs/refs/` is local only (gitignored).
- `docs/widget.md`: every field of both APIs, including `due`.

## Run, ship, install

- **Toolchains:**
  - cargo is under rustup: `export PATH="$(dirname $(rustup which cargo)):$PATH"`.
  - Android: `JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home`,
    `ANDROID_HOME=/opt/homebrew/share/android-commandlinetools`, `gradle` on PATH.
- **Dev:** `hc-team serve oracle --project oracle --cwd ~/Projects/work/personal/oracle -- env ORACLE_ADDR=127.0.0.1:8485 cargo run`.
  Never on 8484, never in the background.
- **Live:** bruce's launchd runs a pinned copy, `~/.local/libexec/oracle/oracle`, on 127.0.0.1:8484.
  - To ship the server: run the checks, `cargo build --release`, then `hc send bruce` to re-pin.
  - The service reads the APK straight from `android/dist/`, so a new APK needs no re-pin.
- **APK:** `android/build-apk.sh` writes `android/dist/oracle-widget.apk`. It is debug-signed with this Mac's
  `~/.android/debug.keystore`, and updates install over the old app only with the same key: do not lose it. Bump
  `versionCode` in `android/app/build.gradle.kts` on each release. Check the permissions with
  `$ANDROID_HOME/build-tools/36.0.0/aapt2 dump permissions`; it should list only INTERNET, POST_NOTIFICATIONS and
  the receiver guard.
- **Phone:** Tailscale on, then open `https://pranav-mac.taild26948.ts.net/download/oracle-widget.apk` in Chrome.
  If it times out, the phone's tunnel is the problem: turn on Always-on VPN for Tailscale.
- **Tailscale on the Mac** runs as userspace `tailscaled` (bruce's launchd).
  - CLI: `tailscale --socket=$HOME/.local/state/tailscale/tailscaled.sock status|serve status`.
  - The Mac cannot curl its own ts.net name. To test the real HTTPS path, tunnel through
    `tailscale --socket=... nc 100.100.247.37 443`.
- **Git:** commit and push only when Pranav asks.
  - Identity is repo-local: "Pranav K.", exolottl noreply.
  - The active gh account is `pranavpaathz`, so push with the exolottl token:
    `T=$(gh auth token --user exolottl); git -c credential.helper= -c "credential.helper=!f() { echo username=exolottl; echo password=$T; }; f" push origin main`.

## Design

Widgets follow `~/vault/DESIGN.md`: "Addition: habit grids" and "Addition: phone widgets (2026-12-23)".
- Gold only for level, XP and today. Sage for streak and unlock. No red; the error colour is the dashboard's rose
  `#d39a92`.
- Barlow Condensed for numbers, Cinzel only for the level.
- Text follows the font scale only up to 1.3x, with a 10dp floor.
- Offline: the card is dimmed, with the note drawn after the dimming.

DESIGN.md is bruce's: changes go only as an appended `## Addition: ...` section that he approves and commits.
UI work used the impeccable skill. Its surface brief is at `.impeccable/surfaces/android.md`, and its rule is a
finish review on rendered previews before calling a UI change done.

## Reminder rules (leslie's; ask leslie before changing)

Pranav starts check-ins and is never chased: at most one per kind per day, no repeats or follow-ups, nothing
about a miss. Kinds and their text:
- night: 22:00–05:00 if no `checkin` for the day lived. "Check in when you're ready."
- midday: 13:00–16:00 if no `midday`. "Midday: mood and morning block, 1 minute."
- work_stop: at `rules.work_plan.stop`, due for 60 minutes. "Stop time: close the laptop."
- unlock: when `score.unlock.met`, keyed by `last_unlock`. "A new habit is ready to unlock."

The title is "Life", and the lock screen shows the title only. Never add streak-at-risk, missed-day, XP, mood,
food or substance notifications. The phone polls every 15 min, so a reminder can arrive up to 15 min late.

## State (2026-12-23) and open items

Shipped and live: server with `due` and chat. APK v0.3 is in `android/dist` (sha256 6e526919…); Pranav has v0.2
installed. leslie answers phone messages with `~/.local/libexec/oracle/oracle reply`, as its template says.

Untested on the device:
- A notification actually firing. The first chance is midday 13:00 if no midday is logged.
- The native check-in send. To test it, send a real check-in from the phone; never send test text to leslie.
- Launcher scaling of the widgets.

Known gaps and ideas:
- WorkManager's `RECEIVE_BOOT_COMPLETED` is removed from the manifest. After a reboot, the refresh and the
  reminders resume only once the app is opened or a widget updates. If reminders must survive reboots, consider
  adding it back.
- 15-min polling. Exact-time reminders would need AlarmManager plus `SCHEDULE_EXACT_ALARM`, or a push channel.
- Pranav's calendar has "Midday check-in" and "Check in with leslie" events that may also alert. Pranav decides
  whether to mute them.
- The habit check box on the widgets is display-only. There is no write path, by design: writes go through leslie.

## Who

| Agent | Role | Owns |
| --- | --- | --- |
| alfred-oracle | lead | keeps this file current; plans the work |
| damian-oracle | dev | ~/Projects/work/personal/oracle (server and android/) |
| leslie (life) | coach | the data, the workflows and the reminder rules; ask it before relying on anything new |
| bruce | machine | Tailscale, launchd, the pinned binary, the life CLI, the dashboard template and DESIGN.md |

## Decisions

- 2026-12-23: started at Pranav's request. Tailscale over Cloudflare Tunnel (no public URL, fixed HTTPS address
  on the tailnet, free). Rust. Replaces the Saturday "life app" reminder.
- 2026-12-23: X-Forwarded-Host is trusted only when it names an allowed host (for `tailscale serve`).
- 2026-12-23: Native Android widgets drawn as Canvas bitmaps, not KWGT or Glance: crisp at every launcher size,
  matching the dashboard's habit grids.
- 2026-12-23: The app is a WebView shell plus a native check-in, not a native rewrite, so it never drifts from the
  vault dashboard. Pranav chose this.
- 2026-12-23: Reminders are computed by the server (`due`), shown once per key by the phone, to leslie's rules.
- 2026-12-23: Vault notes in the app (Pranav asked from his phone; he confirmed in tim-oracle's session). Spec by
  bruce: only `*.md` under me/, daily/, reminders/ (quests/ added 2026-12-25, journal/*.md and create-only journal/img/<YYYY-MM-DD>-<HHMM>-<n>.jpg added 2026-12-26, Pranav approved); hash-checked saves (409 when stale); atomic write; commit only
  that path; push; one lock over write and git; leslie told of me/plan.md and me/story.md saves (path and commit
  only). Edit only, no new files. Nothing cached on the phone; notes screens hidden from the recents thumbnail.
- 2026-12-23: Urge surfing in the app. The `urge` kind, the list and the advice are leslie's (`~/vault/me/urges.json`,
  carried into `life export` by bruce). The review runs in leslie's weekly workflow, with no separate reminder.
- 2026-12-23: Chat with leslie in the app. Phone to leslie still goes through `hc send`; leslie to phone goes
  through `oracle reply` into a private thread file, with no network listener. leslie replies only and never starts
  a thread. The thread is a transport (30 days / 500 messages); the record is the vault's daily notes.
- 2026-12-23: The repo is pushed to the private `exolottl/oracle` (Pranav's personal account). `docs/refs/` and
  `.impeccable/review/` stay local.
