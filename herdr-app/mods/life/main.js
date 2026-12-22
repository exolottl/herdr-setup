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
    this.cal = { state: "loading", blocks: [] }; this.cals = null;  // blocks live in memory only
    if (this.popup) {
      this.box = TextareaState.new({ placeholder: "Tell leslie about your day, or what to plan…" });
      this.box.set_auto_grow(4, 14);
      this.box.on("focus", (_e, cx) => { this.typing = true; cx.notify(); });
      this.box.on("blur", (_e, cx) => { this.typing = false; cx.notify(); });
    }
    if (checking()) return;
    this.load(cx);
    this.loadCal(cx);
    cx.timer.every(20000, (cx) => this.load(cx));
    cx.timer.every(60000, (cx) => this.loadCal(cx));
    cx.timer.every(15000, (cx) => { this.now = new Date(); if (!this.popup) this.nudge(); cx.notify(); });
  }

  close() { this.box?.release(); }

  load(cx) {
    cx.spawn(async (cx) => {
      const today = ymd(new Date());
      const [score, plan, daily] = await Promise.all([
        readTextFile(`${VAULT}/score.md`), readTextFile(`${VAULT}/me/plan.md`),
        exec("test", ["-f", `${VAULT}/daily/${today}.md`]).catch(() => ({ code: 1 })),
      ]);
      this.game = score ? parseNow(section(score, "Now")) : null;
      this.pacts = plan ? parsePacts(section(plan, "Pacts"), today) : null;
      this.checkedIn = daily.code === 0;
      cx.notify();
    });
  }

  // Today's blocks from life-cal. Exit 4: no calendar access; 3: no calendar chosen.
  loadCal(cx) {
    cx.spawn(async (cx) => {
      const r = await exec(CAL, ["list", "today"]).catch(() => ({ code: 127 }));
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
    const head = div().text_size(10.5).text_color(t.dim).child("TODAY");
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
    const n = this.now.getHours() * 60 + this.now.getMinutes(), a = mins(p.start), b = mins(p.stop);
    return { ...p, n, state: n < a ? "before" : n < b ? "working" : "after", left: b - n, until: a - n };
  }

  nudge() {
    const w = this.work(); if (!w || w.state !== "after") return;
    const key = ymd(this.now);
    if (localStorage.getItem("life.toasted") === key) return;
    localStorage.setItem("life.toasted", key);
    if (w.n - mins(w.stop) > 30) return;  // opened long after the stop: no late toast
    notify({ title: `${w.stop}: work stops now`, body: "Close the laptop. Check in with leslie when you're ready.", level: "info", timeout: 15000,
      action: { name: "mod.open", args: { name: "life" } } });
  }

  openPopup() { openOverlay({ mod: "life", kind: "window", key: "life", width: 440 }); }

  send(kind, cx) {
    const text = this.box.value().trim();
    if (!text) { this.note = "Type something first."; cx.notify(); return; }
    const msg = `${PREFIX} ${kind === "checkin" ? "check in" : "plan"}:\n${text}`;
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
      .when(!!r, (e) => e.child(r));
  }

  renderPopup() {
    const t = theme(), g = this.game, r = this.reminder(t);
    const btn = (id, label, kind, solid) => div().id(id).px(12).py(5).rounded(6).cursor_pointer().text_size(12)
      .bg(solid ? t.accent : t.raised).text_color(solid ? t.background : t.foreground).hover((s) => s.opacity(0.85))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => this.send(kind, cx)).child(label);
    return v_flex().w_full().p(16).gap(12).bg(t.background).text_size(12).text_color(t.foreground)
      .child(h_flex().justify_between().items_center()
        .child(div().text_size(14).font_semibold().child("Life"))
        .child(div().id("life-x").px(6).cursor_pointer().text_color(t.dim).hover((s) => s.text_color(t.foreground))
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
          .on_click(() => closeOverlay(props().overlay)).child("×")))
      .child(this.levelLine(t, true))
      .child(h_flex().justify_between().text_color(t.muted)
        .child(div().child(`Streak ${g?.streak ?? 0}`)).child(div().text_color(t.dim).child(`best ${g?.best ?? 0}`)))
      .child(this.workLine(t))
      .when(!!r, (e) => e.child(r))
      .child(this.calSection(t))
      .child(div().id("life-box").px(10).py(8).rounded(7).border_1().border_color(this.typing ? t.accent : t.input).bg(t.raised ?? t.background).cursor_text()
        .on_mouse_down("left", (_e, cx) => { cx.stop_propagation(); this.box.focus(); })
        .on_key_down((e, cx) => { if (e.key === "enter" && e.modifiers.platform) { cx.stop_propagation(); this.send("checkin", cx); } })
        .child(Textarea.new(this.box).w_full().text_size(12.5).text_color(t.foreground)))
      .child(h_flex().gap(8).items_center()
        .child(btn("life-checkin", "Check in", "checkin", true))
        .child(btn("life-plan", "Plan with leslie", "plan", false))
        .child(div().flex_1())
        .child(div().text_size(10.5).text_color(t.dim).child(this.typing ? "⌘Enter = check in" : "Click the box to type")))
      .when(!!this.note, (e) => e.child(div().text_size(11).text_color(/failed|first/.test(this.note) ? t.blocked : t.dim).child(this.note)));
  }
}
