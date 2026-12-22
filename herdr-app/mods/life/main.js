// Life: Pranav's life game from leslie's vault. A sidebar block (level, XP, today's work window, check-in
// reminder), a toast at the stop time, and a popup to send a check-in or a planning note to leslie.
// Privacy: reads only "## Now" of ~/vault/score.md and "## Pacts" of ~/vault/me/plan.md, and tests whether
// today's ~/vault/daily/<date>.md exists without reading it. Nothing from the vault is stored or logged.

import { View, div } from "gpui-kit";
import { h_flex, v_flex, TextareaState, Textarea } from "gpui-base";
import { theme, props, home, exec, hc, readTextFile, notify, openOverlay, closeOverlay, checking } from "herdr";

const VAULT = `${home()}/vault`;
const AGENT = "leslie";
const PREFIX = "From Pranav (life mod):";
const CAL = `${home()}/.local/bin/life-cal`;  // EventKit CLI: macOS Calendar, with Google synced in via Internet Accounts
const ACCOUNTS = "x-apple.systempreferences:com.apple.Internet-Accounts-Settings.extension";
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const mins = (hm) => { const [h, m] = hm.split(":").map(Number); return h * 60 + m; };
const hm = (m) => `${Math.floor(m / 60)}h${pad(m % 60)}`;

// One "## Heading" section of a markdown file, nothing else.
function section(text, heading) {
  if (!text) return "";
  const out = []; let on = false;
  for (const line of text.split("\n")) {
    if (line.startsWith("## ")) { if (on) break; on = line.slice(3).trim() === heading; continue; }
    if (on) out.push(line);
  }
  return out.join("\n");
}

function parseNow(s) {
  const n = (re) => { const m = s.match(re); return m ? Number(m[1]) : null; };
  return { level: n(/Level:\s*(\d+)/), xp: n(/XP:\s*(\d+)/), toNext: n(/\((\d+)\s+to level/), streak: n(/Streak:\s*(\d+)/), best: n(/best\s+(\d+)/) };
}

// Rows of a markdown table (header and --- rows dropped), as arrays of trimmed cells.
function table(s) {
  return s.split("\n").filter((l) => l.trim().startsWith("|")).map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()))
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r[0]));
}
const num = (c) => (/^\d+(\.\d+)?$/.test(c ?? "") ? Number(c) : null);

// "## Days": | date | XP today | habits done/active | streak |  ("baseline" means no habit data)
function parseDays(s) {
  const out = {};
  for (const [date, xp, habits, streak] of table(s)) {
    const m = (habits ?? "").match(/^(\d+)\s*\/\s*(\d+)/);
    out[date] = { xp: num(xp), done: m ? Number(m[1]) : null, active: m ? Number(m[2]) : null, streak: num(streak) };
  }
  return out;
}

// "## Mood": | date | midday | night |, each 0-10 or "-"
function parseMood(s) {
  const out = {};
  for (const [date, midday, night] of table(s)) out[date] = { midday: num(midday), night: num(night) };
  return out;
}

// "## Track", read by its header names so new columns don't shift old ones. "-" = missing.
// | date | bed | wake | sleep h | meals | kcal | caffeine mg | last caffeine | work start | work stop | work h |
function parseTrack(s) {
  const head = s.split("\n").find((l) => /^\s*\|\s*date\s*\|/i.test(l));
  if (!head) return {};
  const cols = head.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim().toLowerCase());
  const at = (r, name) => r[cols.indexOf(name)];
  const tm = (c) => (/^\d{1,2}:\d{2}$/.test(c ?? "") ? c : null);
  const out = {};
  for (const r of table(s))
    out[r[0]] = { bed: tm(at(r, "bed")), wake: tm(at(r, "wake")), sleep: num(at(r, "sleep h")), meals: num(at(r, "meals")),
      kcal: num(at(r, "kcal")), caffeine: num(at(r, "caffeine mg")), lastCaf: tm(at(r, "last caffeine")),
      start: tm(at(r, "work start")), stop: tm(at(r, "work stop")), work: num(at(r, "work h")) };
  return out;
}

// The "day lived": before 05:00 it is still yesterday (he often checks in after midnight). Noon of that day.
const ROLLOVER = 5;
function lived(d) { const x = new Date(d); if (x.getHours() < ROLLOVER) x.setDate(x.getDate() - 1); x.setHours(12, 0, 0, 0); return x; }

// The last n local dates, oldest first, ending today.
function lastDays(n, now) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - i); out.push(ymd(d)); }
  return out;
}

// Start time for today: the latest "<date>: HH:MM" (or "<date> onward: HH:MM") on or before today.
function parsePacts(s, today) {
  const stop = s.match(/stops?\s+(\d{1,2}:\d{2})/i)?.[1] ?? null;
  let start = null, best = "";
  for (const m of s.matchAll(/(\d{4}-\d{2}-\d{2})(?:\s+onward)?:\s*(\d{1,2}:\d{2})/g))
    if (m[1] <= today && m[1] >= best) { best = m[1]; start = m[2]; }
  return { start, stop };
}

export default class Life extends View {
  init(_p, cx) {
    this.popup = Boolean(props()?.overlay);
    this.now = new Date(); this.game = null; this.pacts = null; this.checkedIn = false; this.note = ""; this.typing = false;
    this.cal = { state: "loading", blocks: [] }; this.days = {}; this.mood = {}; this.track = {}; this.pactText = ""; this.tab = "today"; this.cals = null;  // blocks live in memory only
    if (this.popup) {
      this.box = TextareaState.new({ placeholder: "Tell leslie about your day…" });
      this.box.set_auto_grow(4, 14);
      this.box.on("focus", (_e, cx) => { this.typing = true; cx.notify(); });
      this.box.on("blur", (_e, cx) => { this.typing = false; cx.notify(); });
    }
    if (checking()) return;
    this.load(cx);
    this.loadCal(cx);
    cx.timer.every(20000, (cx) => this.load(cx));
    cx.timer.every(60000, (cx) => this.loadCal(cx));
    cx.timer.every(15000, (cx) => { this.now = new Date(); if (!this.popup) { this.nudge(); this.blockToast(); } cx.notify(); });
  }

  close() { this.box?.release(); }

  load(cx) {
    cx.spawn(async (cx) => {
      const today = ymd(lived(new Date()));
      const [score, plan, daily] = await Promise.all([
        readTextFile(`${VAULT}/score.md`), readTextFile(`${VAULT}/me/plan.md`),
        exec("test", ["-f", `${VAULT}/daily/${today}.md`]).catch(() => ({ code: 1 })),
      ]);
      this.game = score ? parseNow(section(score, "Now")) : null;
      this.days = score ? parseDays(section(score, "Days")) : {};
      this.mood = score ? parseMood(section(score, "Mood")) : {};
      this.track = score ? parseTrack(section(score, "Track")) : {};
      this.pactText = plan ? section(plan, "Pacts") : "";
      this.pacts = plan ? parsePacts(section(plan, "Pacts"), today) : null;
      this.checkedIn = daily.code === 0;
      cx.notify();
    });
  }

  // Today's blocks from life-cal. Exit 4: no calendar access; 3: no calendar chosen.
  loadCal(cx) {
    cx.spawn(async (cx) => {
      const r = await exec(CAL, ["list", ymd(new Date())]).catch(() => ({ code: 127 }));
      if (r.code === 0) { try { this.cal = { state: "ok", blocks: JSON.parse(r.stdout) }; } catch { this.cal = { state: "error", blocks: [] }; } }
      else this.cal = { state: r.code === 4 ? "no-access" : r.code === 3 ? "no-calendar" : "error", blocks: [] };
      cx.notify();
    });
  }

  // Ask macOS for calendar access, then list calendars to pick from (Google ones appear once the account is added).
  connect(cx) {
    this.note = "Asking macOS for calendar access…"; cx.notify();
    cx.spawn(async (cx) => {
      const a = await exec(CAL, ["auth"]).catch(() => ({ code: 1, stdout: "" }));
      if (!/granted/.test(a.stdout)) { this.note = "Calendar access is off: allow Herdr in System Settings > Privacy & Security > Calendars."; cx.notify(); return; }
      const st = await exec(CAL, ["status"]).catch(() => ({ code: 1, stdout: "{}" }));
      if (/"found":true/.test(st.stdout)) { this.note = "Calendar connected."; this.loadCal(cx); cx.notify(); return; }
      const r = await exec(CAL, ["calendars"]).catch(() => ({ code: 1 }));
      this.cals = r.code === 0 ? JSON.parse(r.stdout).filter((c) => c.writable) : [];
      const google = this.cals.some((c) => /google|gmail/i.test(c.account));
      this.note = google ? "Pick your calendar." : "No Google account in macOS Calendar yet: add it in Internet Accounts (Calendars on), then press Connect again.";
      if (!google) await exec("open", [ACCOUNTS]).catch(() => {});
      cx.notify();
    });
  }

  useCal(title, cx) {
    cx.spawn(async (cx) => {
      const r = await exec(CAL, ["use", title]).catch(() => ({ code: 1 }));
      this.cals = null; this.note = r.code === 0 ? "Calendar connected." : "Couldn't use that calendar.";
      this.loadCal(cx); cx.notify();
    });
  }

  // The block running now, else the next one today.
  block() {
    const n = this.now, t = (s) => new Date(s);
    const b = this.cal.blocks;
    const cur = b.find((x) => t(x.start) <= n && n < t(x.end));
    if (cur) return { kind: "now", ...cur };
    const next = b.find((x) => t(x.start) > n);
    return next ? { kind: "next", ...next } : null;
  }

  blockLine(t) {
    if (this.cal.state !== "ok") return null;
    const b = this.block(), at = (s) => s.slice(11, 16);
    if (!b) return div().text_color(t.dim).child(this.cal.blocks.length ? "No more blocks today" : "No blocks today");
    return h_flex().gap(6).min_w(0)
      .child(div().flex_none().text_color(b.kind === "now" ? t.accent : t.dim).child(b.kind === "now" ? `till ${at(b.end)}` : at(b.start)))
      .child(div().flex_1().min_w(0).truncate().text_color(b.kind === "now" ? t.foreground : t.muted).child(b.title));
  }

  calSection(t) {
    const at = (s) => s.slice(11, 16), n = this.now;
    const head = div().text_size(10.5).text_color(t.dim).child(this.now.getHours() < ROLLOVER ? "TOMORROW" : "TODAY");
    if (this.cal.state === "ok")
      return v_flex().gap(3).child(head)
        .when(!this.cal.blocks.length, (e) => e.child(div().text_color(t.dim).child("No blocks today. leslie adds them at check-in.")))
        .children(this.cal.blocks.map((b, i) => {
          const live = new Date(b.start) <= n && n < new Date(b.end), past = new Date(b.end) <= n;
          return h_flex().id(`blk-${i}`).gap(10).text_color(live ? t.foreground : past ? t.dim : t.muted)
            .child(div().flex_none().w(84).when(live, (e) => e.text_color(t.accent)).child(`${at(b.start)}–${at(b.end)}`))
            .child(div().flex_1().min_w(0).truncate().child(b.title));
        }));
    const btn = (id, label, fn) => div().id(id).px(10).py(4).rounded(6).cursor_pointer().bg(t.raised).text_size(11.5).hover((s) => s.bg(t.hover))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click((_e, cx) => fn(cx)).child(label);
    return v_flex().gap(6).child(head)
      .when(!this.cals, (e) => e.child(h_flex().gap(8).items_center()
        .child(btn("cal-connect", "Connect Google Calendar", (cx) => this.connect(cx)))
        .child(div().text_size(10.5).text_color(t.dim).child(this.cal.state === "error" ? "life-cal failed" : "via macOS Calendar"))))
      .when(!!this.cals, (e) => e.children(this.cals.map((c, i) => btn(`cal-${i}`, `${c.title} · ${c.account}`, (cx) => this.useCal(c.title, cx)))));
  }

  // Minutes now, and the work window state.
  work() {
    const p = this.pacts; if (!p?.start || !p?.stop) return null;
    // After midnight (before the rollover) it's still the evening of the day lived.
    const n = this.now.getHours() * 60 + this.now.getMinutes() + (this.now.getHours() < ROLLOVER ? 24 * 60 : 0), a = mins(p.start), b = mins(p.stop);
    return { ...p, n, state: n < a ? "before" : n < b ? "working" : "after", left: b - n, until: a - n };
  }

  nudge() {
    const w = this.work(); if (!w || w.state !== "after") return;
    const key = ymd(lived(this.now));
    if (localStorage.getItem("life.toasted") === key) return;
    localStorage.setItem("life.toasted", key);
    if (w.n - mins(w.stop) > 30) return;  // opened long after the stop: no late toast
    notify({ title: `${w.stop}: work stops now`, body: "Close the laptop. Check in with leslie when you're ready.", level: "info", timeout: 15000,
      action: { name: "mod.open", args: { name: "life" } } });
  }

  // A toast when a calendar block starts (backup for macOS Calendar alerts). Once per block, only near its start.
  blockToast() {
    if (this.cal.state !== "ok") return;
    const n = this.now;
    for (const b of this.cal.blocks) {
      const s = new Date(b.start), late = (n - s) / 60000;
      if (late < 0 || late > 3) continue;
      const key = `life.blk.${b.start}`;
      if (localStorage.getItem(key)) continue;
      localStorage.setItem(key, "1");
      notify({ title: b.title, body: `Now until ${b.end.slice(11, 16)}`, level: "info", timeout: 20000, action: { name: "mod.open", args: { name: "life" } } });
    }
    // And when it ends.
    for (const b of this.cal.blocks) {
      const e = new Date(b.end), late = (n - e) / 60000;
      if (late < 0 || late > 3) continue;
      const key = `life.end.${b.end}.${b.title}`;
      if (localStorage.getItem(key)) continue;
      localStorage.setItem(key, "1");
      notify({ title: `${b.title}: done`, body: `Ended ${b.end.slice(11, 16)}. Wrap up and take a break.`, level: "success", timeout: 20000, action: { name: "mod.open", args: { name: "life" } } });
    }
  }

  openPopup() { openOverlay({ mod: "life", kind: "window", key: "life", width: 440 }); }

  send(cx) {
    const text = this.box.value().trim();
    if (!text) { this.note = "Type something first."; cx.notify(); return; }
    const msg = `${PREFIX} check in:\n${text}`;
    this.note = "Sending…"; cx.notify();
    cx.spawn(async (cx) => {
      const r = await hc(["send", AGENT, msg]).catch((e) => ({ code: 1, stderr: String(e) }));
      if (r.code === 0) { this.box.set_value(""); this.note = `Sent to leslie. Answer in Belfry · Leslie.`; }
      else this.note = `Send failed: ${(r.stderr || r.stdout || "").split("\n")[0]}`;
      cx.notify();
    });
  }

  levelLine(t, big) {
    const g = this.game;
    if (!g || g.level == null) return div().text_color(t.dim).child("No score yet");
    const per = 150, inLevel = g.toNext != null ? per - g.toNext : (g.xp ?? 0) % per;
    return v_flex().gap(4)
      .child(h_flex().justify_between().items_end()
        .child(div().text_size(big ? 18 : 12.5).font_semibold().text_color(t.accent).child(`Lv ${g.level}`))
        .child(div().text_size(big ? 12 : 10.5).text_color(t.muted).child(`${g.xp ?? 0} XP · ${g.toNext ?? "?"} to Lv ${g.level + 1}`)))
      .child(div().h(big ? 6 : 3).w_full().rounded(2).bg(t.border)
        .child(div().h_full().rounded(2).bg(t.accent).w(`${Math.max(0, Math.min(100, inLevel / per * 100))}%`)));
  }

  workLine(t) {
    const w = this.work();
    if (!w) return div().text_color(t.dim).child("No work window set");
    const right = w.state === "before" ? `starts in ${hm(w.until)}` : w.state === "working" ? `${hm(w.left)} left` : "stopped";
    return h_flex().justify_between()
      .child(div().text_color(t.muted).child(`Work ${w.start}–${w.stop}`))
      .child(div().text_color(w.state === "working" ? t.accent : t.dim).child(right));
  }

  reminder(t) {
    const w = this.work();
    if (this.checkedIn) return div().text_color(t.done ?? t.muted).child("Checked in today ✓");
    if (w && w.state !== "after") return null;
    return div().id("life-remind").text_color(t.accent).cursor_pointer().hover((s) => s.text_color(t.foreground))
      .on_click(() => this.openPopup()).child("Check in with leslie →");
  }

  // ---- charts (plain divs: nothing is written to disk) ----

  moodColor(t, v) { return v == null ? t.dim : v < 4 ? t.blocked : v < 7 ? t.accent : (t.done ?? t.working); }

  dayMood(d) { const m = this.mood[d]; if (!m) return null; const v = [m.midday, m.night].filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b) / v.length : null; }

  sparkline(t) {
    const ds = lastDays(14, lived(this.now)), vals = ds.map((d) => this.dayMood(d)), last = [...vals].reverse().find((v) => v != null);
    if (last == null) return null;
    return h_flex().gap(8).items_center()
      .child(div().text_color(t.dim).child("Mood"))
      .child(h_flex().flex_1().h(14).gap(2).items_end()
        .children(vals.map((v, i) => div().id(`sp-${i}`).flex_1().rounded(1).h(v == null ? 1 : Math.max(2, v / 10 * 14)).bg(this.moodColor(t, v)).when(v == null, (e) => e.opacity(0.4)))))
      .child(div().text_color(this.moodColor(t, last)).child(`${Math.round(last * 10) / 10}`));
  }

  moodChart(t) {
    const ds = lastDays(14, lived(this.now)), H = 70;
    const vals = ds.flatMap((d) => { const m = this.mood[d]; return m ? [m.midday, m.night] : []; }).filter((v) => v != null);
    const avg = vals.length ? Math.round(vals.reduce((a, b) => a + b) / vals.length * 10) / 10 : null;
    const bar = (v, id, dim) => div().id(id).w(7).rounded(2).h(v == null ? 2 : Math.max(3, v / 10 * H)).bg(this.moodColor(t, v)).when(dim || v == null, (e) => e.opacity(v == null ? 0.3 : 0.55));
    return v_flex().gap(6)
      .child(h_flex().justify_between().items_end()
        .child(div().text_size(10.5).text_color(t.dim).child("MOOD · 14 DAYS"))
        .child(div().text_size(10.5).text_color(t.muted).child(avg == null ? "no data yet" : `avg ${avg} · ▮ night ▯ midday`)))
      .child(h_flex().h(H).items_end().justify_between().border_b(1).border_color(t.border)
        .children(ds.map((d, i) => { const m = this.mood[d] ?? {}; return h_flex().id(`md-${i}`).gap(1).items_end().child(bar(m.midday, `mm-${i}`, true)).child(bar(m.night, `mn-${i}`, false)); })))
      .child(h_flex().justify_between().text_size(9.5).text_color(t.dim)
        .child(div().child(ds[0].slice(5))).child(div().child(ds[7].slice(5))).child(div().child("today")));
  }

  // One 14-day bar row: values scaled to max, a dashed target line if given, average on the right.
  miniBars(t, id, label, vals, max, fmt, color, target) {
    const H = 34, have = vals.filter((v) => v != null);
    const avg = have.length ? have.reduce((a, b) => a + b) / have.length : null;
    return v_flex().gap(3)
      .child(h_flex().justify_between().text_size(10.5)
        .child(div().text_color(t.dim).child(label))
        .child(div().text_color(t.muted).child(avg == null ? "no data yet" : `avg ${fmt(avg)}`)))
      .child(div().relative().h(H).border_b(1).border_color(t.border)
        .when(target != null, (e) => e.child(div().absolute().left(0).right(0).bottom(Math.min(1, target / max) * H).h(1).bg(t.dim).opacity(0.5)))
        .child(h_flex().absolute().left(0).right(0).bottom(0).h(H).items_end().justify_between()
          .children(vals.map((v, i) => div().id(`${id}-${i}`).w(14).rounded(2).h(v == null ? 2 : Math.max(2, Math.min(1, v / max) * H))
            .bg(v == null ? t.dim : color(v)).when(v == null, (e) => e.opacity(0.3))))));
  }

  // Minutes late (+) or early (-) against the planned start for that date, around a centre line.
  startBars(t, ds) {
    const H = 34, mid = H / 2, cap = 120;
    const vals = ds.map((d) => { const r = this.track[d], plan = parsePacts(this.pactText, d).start; return r?.start && plan ? mins(r.start) - mins(plan) : null; });
    const have = vals.filter((v) => v != null);
    const avg = have.length ? Math.round(have.reduce((a, b) => a + b) / have.length) : null;
    return v_flex().gap(3)
      .child(h_flex().justify_between().text_size(10.5)
        .child(div().text_color(t.dim).child("WORK START vs PLAN"))
        .child(div().text_color(t.muted).child(avg == null ? "no data yet" : avg === 0 ? "on time on average" : `${Math.abs(avg)}m ${avg > 0 ? "late" : "early"} on average`)))
      .child(div().relative().h(H)
        .child(div().absolute().left(0).right(0).top(mid).h(1).bg(t.border))
        .child(h_flex().absolute().left(0).right(0).top(0).h(H).justify_between()
          .children(vals.map((v, i) => {
            const h = v == null ? 2 : Math.max(2, Math.min(1, Math.abs(v) / cap) * mid);
            return div().id(`st-${i}`).w(14).h(H).relative()
              .child(div().absolute().left(0).w(14).h(h).rounded(2).top(v == null ? mid - 1 : v > 0 ? mid : mid - h)
                .bg(v == null ? t.dim : v > 10 ? t.blocked : (t.done ?? t.working)).when(v == null, (e) => e.opacity(0.3)));
          }))));
  }

  // Hours from a day's last caffeine to that night's bed (the next day's row holds it; bed before noon is after midnight).
  cafGap(ds) {
    return ds.map((d) => {
      const n = new Date(d + "T12:00"); n.setDate(n.getDate() + 1);
      const caf = this.track[d]?.lastCaf, bed = this.track[ymd(n)]?.bed;
      if (!caf || !bed) return null;
      const b = mins(bed) + (mins(bed) < 12 * 60 ? 24 * 60 : 0), c = mins(caf);
      return Math.max(0, (b - c) / 60);
    });
  }

  trackCharts(t) {
    const ds = lastDays(14, lived(this.now)), col = (k) => ds.map((d) => this.track[d]?.[k] ?? null), one = (v) => `${Math.round(v * 10) / 10}`;
    return v_flex().gap(10)
      .child(this.miniBars(t, "sl", "SLEEP HOURS", col("sleep"), 10, (v) => `${one(v)}h`, (v) => (v < 6 ? t.blocked : v < 7 ? t.accent : (t.done ?? t.working)), 8))
      .child(this.miniBars(t, "ml", "MEALS", col("meals"), 4, one, (v) => (v < 2 ? t.blocked : t.accent), 3))
      .child(this.miniBars(t, "kc", "KCAL (estimate)", col("kcal"), 3500, (v) => `${Math.round(v)}`, () => t.accent, 2200))
      .child(this.miniBars(t, "cf", "CAFFEINE MG (estimate)", col("caffeine"), 500, (v) => `${Math.round(v)} mg`, (v) => (v > 400 ? t.blocked : t.accent), 400))
      .child(this.miniBars(t, "cg", "LAST CAFFEINE → BED (hours)", this.cafGap(ds), 12, (v) => `${one(v)}h`, (v) => (v < 6 ? t.blocked : v < 8 ? t.accent : (t.done ?? t.working)), 8))
      .child(this.miniBars(t, "wk", "WORK HOURS", col("work"), 10, (v) => `${one(v)}h`, () => t.accent, null))
      .child(this.startBars(t, ds));
  }

  // Last 4 weeks, Monday first; a cell's strength is the share of Active habits done that day.
  heatmap(t) {
    const day = lived(this.now), today = ymd(day), back = (day.getDay() + 6) % 7, ds = lastDays(21 + back + 1, day);
    while (ds.length % 7) ds.push(null);
    const weeks = []; for (let i = 0; i < ds.length; i += 7) weeks.push(ds.slice(i, i + 7));
    const done = Object.keys(this.days).filter((d) => ds.includes(d)).length;
    const cell = (d, id) => {
      const r = d && this.days[d], future = !d || d > today;
      const strength = !r ? 0 : r.active ? 0.35 + 0.65 * (r.done / r.active) : 0.5;
      return div().id(id).size(20).rounded(4)
        .when(!r, (e) => e.bg(future ? t.background : t.raised))
        .when(!!r, (e) => e.bg(t.accent).opacity(strength))
        .when(d === today, (e) => e.border_1().border_color(t.foreground));
    };
    return v_flex().gap(6)
      .child(h_flex().justify_between().items_end()
        .child(div().text_size(10.5).text_color(t.dim).child("CHECK-INS · 4 WEEKS"))
        .child(div().text_size(10.5).text_color(t.muted).child(`${done} ${done === 1 ? "day" : "days"} · brighter = more habits done`)))
      .child(h_flex().gap(4).child(v_flex().gap(4).children(["M", "T", "W", "T", "F", "S", "S"].map((l, i) => div().id(`hl-${i}`).h(20).w(10).text_size(9.5).text_color(t.dim).flex().items_center().child(l))))
        .children(weeks.map((w, wi) => v_flex().id(`hw-${wi}`).gap(4).children(w.map((d, di) => cell(d, `hc-${wi}-${di}`)))))
        .child(div().flex_1())
        .child(v_flex().items_end().justify_center().gap(2)
          .child(div().text_size(26).font_semibold().text_color(t.accent).child(`${this.game?.streak ?? 0}`))
          .child(div().text_size(10.5).text_color(t.dim).child(`day streak · best ${this.game?.best ?? 0}`))));
  }

  render() { return this.popup ? this.renderPopup() : this.renderBlock(); }

  renderBlock() {
    const t = theme(), r = this.reminder(t);
    return v_flex().id("life-block").size_full().px(12).py(8).gap(6).text_size(10.5).cursor_pointer()
      .border_t(1).border_color(t.border).hover((s) => s.bg(t.hover))
      .on_click(() => this.openPopup())
      .child(div().text_color(t.dim).child("LIFE"))
      .child(this.levelLine(t, false))
      .child(this.workLine(t))
      .when(!!this.blockLine(t), (e) => e.child(this.blockLine(t)))
      .when(!!this.sparkline(t), (e) => e.child(this.sparkline(t)))
      .when(!!r, (e) => e.child(r));
  }

  renderPopup() {
    const t = theme(), g = this.game, r = this.reminder(t);
    const btn = div().id("life-checkin").px(12).py(5).rounded(6).cursor_pointer().text_size(12)
      .bg(t.accent).text_color(t.background).hover((s) => s.opacity(0.85))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => this.send(cx)).child("Check in");
    return v_flex().w_full().p(16).gap(12).bg(t.background).text_size(12).text_color(t.foreground)
      .child(h_flex().justify_between().items_center()
        .child(div().text_size(14).font_semibold().child("Life"))
        .child(div().id("life-x").px(6).cursor_pointer().text_color(t.dim).hover((s) => s.text_color(t.foreground))
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
          .on_click(() => closeOverlay(props().overlay)).child("×")))
      .child(this.levelLine(t, true))
      .child(h_flex().gap(4).children([["today", "Today"], ["stats", "Stats"]].map(([k, l]) => div().id(`tab-${k}`).px(10).py(3).rounded(6).cursor_pointer().text_size(11.5)
        .bg(this.tab === k ? t.raised : t.background).text_color(this.tab === k ? t.foreground : t.dim).hover((s) => s.text_color(t.foreground))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click((_e, cx) => { this.tab = k; cx.notify(); }).child(l))))
      .when(this.tab === "stats", (e) => e.child(this.heatmap(t)).child(this.moodChart(t)).child(this.trackCharts(t)))
      .when(this.tab === "today", (e) => e
      .child(this.workLine(t))
      .when(!!r, (e) => e.child(r))
      .child(this.calSection(t))
      .child(div().id("life-box").px(10).py(8).rounded(7).border_1().border_color(this.typing ? t.accent : t.input).bg(t.raised ?? t.background).cursor_text()
        .on_mouse_down("left", (_e, cx) => { cx.stop_propagation(); this.box.focus(); })
        .on_key_down((e, cx) => { if (e.key === "enter" && e.modifiers.platform) { cx.stop_propagation(); this.send(cx); } })
        .child(Textarea.new(this.box).w_full().text_size(12.5).text_color(t.foreground)))
      .child(h_flex().gap(8).items_center()
        .child(btn)
        .child(div().flex_1())
        .child(div().text_size(10.5).text_color(t.dim).child(this.typing ? "⌘Enter = check in" : "Click the box to type"))))
      .when(!!this.note, (e) => e.child(div().text_size(11).text_color(/failed|first/.test(this.note) ? t.blocked : t.dim).child(this.note)));
  }
}
