// Today: the life system at a glance. cmd-shift-t (or "Today" in the palette) toggles a floating window: the cycle,
// streaks, the last 14 days per area, today's plan and check-in, and a line to talk to leslie (the coach).
// Data comes from `life-stats --json` (reads ~/vault); refreshed every 20s while open.

import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, TextView } from "gpui-base";
import { terminals, agents, theme, run, exec, hc, checking, window, props, closeOverlay } from "herdr";

const LIFE_STATS = "/Users/pranav/.local/bin/life-stats";
const HC_TEAM = "/Users/pranav/.local/bin/hc-team";
const COACH = "leslie";
const AREAS = [["learn", "Learn"], ["fitness", "Fitness"], ["business", "Business"]];

const fail = (e) => ({ code: 1, stdout: "", stderr: String(e) });
const firstLine = (r) => (r.stderr || r.stdout || "").trim().split("\n")[0] || `exit ${r.code}`;
const still = (el) => el.on_mouse_down("left", (_e, cx) => cx.stop_propagation());

export default class Today extends View {
  init(_props, cx) {
    this.s = null;
    this.note = "";
    this.say = InputState.new({ placeholder: `Tell ${COACH}… (check-in, "plan my day", a new shiny idea), Enter sends` });
    this.say.on("submit", (_e, cx) => this.send(this.say.value().trim(), cx, true));
    this.handle = cx.focus_handle();
    if (checking()) return;
    this.refresh(cx);
    cx.timer.every(20_000, (cx) => { if (window()?.visible !== false) this.refresh(cx); });
  }

  close() { this.say?.release(); }

  hide() {
    const id = props()?.overlay;
    if (id) closeOverlay(id);
  }

  refresh(cx) {
    cx.spawn(async (cx) => {
      const r = await exec(LIFE_STATS, ["--json"]).catch(fail);
      if (r.code === 0) { this.s = JSON.parse(r.stdout); } else { this.note = `life-stats: ${firstLine(r)}`; }
      cx.notify();
    });
  }

  coach() { return terminals().find((x) => x.name === COACH && x.state === "live"); }

  // Send the coach a message; start the life team first if the coach isn't running.
  send(text, cx, fromBox) {
    if (!text) return;
    if (fromBox) this.say.set_value("");
    this.note = `Sending to ${COACH}…`;
    cx.notify();
    cx.spawn(async (cx) => {
      if (!this.coach()) {
        this.note = `Starting the life team…`;
        cx.notify();
        const up = await exec(HC_TEAM, ["up", "life"], { timeout: 180_000 }).catch(fail);
        if (up.code !== 0) { this.note = `Couldn't start ${COACH}: ${firstLine(up)}`; cx.notify(); return; }
      }
      const r = await hc(["send", COACH, text]).catch(fail);
      this.note = r.code === 0 ? `Sent to ${COACH} ✓ (answer in the Belfry space)` : `Not sent: ${firstLine(r)}`;
      cx.notify();
    });
  }

  goCoach() {
    const c = this.coach();
    const pane = c && new Map(agents().map((a) => [a.address, a.pane])).get(c.address);
    if (pane) { run("pane.focus", { pane }); this.hide(); }
  }

  button(t, id, text, onClick, solid) {
    return still(h_flex().id(id).px(10).py(5).rounded(6).border_1().cursor_pointer().flex_none()
      .border_color(solid ? t.solid : t.border).bg(solid ? t.solid : t.background)
      .text_color(solid ? t.solid_foreground : t.foreground)
      .hover((s) => s.opacity(0.85)).on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); }).child(text));
  }

  tile(t, label, st, doneToday) {
    return v_flex().flex_1().p(12).gap(2).rounded(8).bg(t.background).border_1().border_color(doneToday ? t.done : t.border)
      .child(div().text_size(11).text_color(t.dim).child(label.toUpperCase()))
      .child(h_flex().items_end().gap(6)
        .child(div().text_size(26).font_semibold().text_color(st.current ? t.foreground : t.dim).child(String(st.current)))
        .child(div().pb(4).text_color(t.dim).child(st.current === 1 ? "day" : "days")))
      .child(div().text_size(11).text_color(t.dim).child(`best ${st.best}${doneToday ? " · done today" : ""}`));
  }

  grid(t) {
    const days = this.s.last14;
    const row = (key, label) => h_flex().gap(4).items_center()
      .child(div().w(70).text_size(11).text_color(t.dim).child(label))
      .children(days.map((d, i) => div().id(`g-${key}-${i}`).size(16).rounded(3)
        .bg(d[key] ? t.done : d.checked_in ? t.border : t.background).border_1().border_color(t.border)));
    return v_flex().gap(4)
      .children(AREAS.map(([k, l]) => row(k, l)))
      .child(h_flex().gap(4).child(div().w(70)).children(days.map((d, i) =>
        div().w(16).text_size(9).text_color(t.dim).child(i % 7 === 6 || i === 13 ? d.date.slice(8) : ""))));
  }

  render() {
    const t = theme();
    const s = this.s;
    const live = !!this.coach();
    const bar = h_flex().h(40).flex_none().px(16).items_center().gap(12).border_b(1).border_color(t.border).cursor_move()
      .child(div().text_size(14).font_semibold().text_color(t.foreground).child("Today"))
      .child(div().flex_1().text_color(t.dim).text_size(11.5).child("drag here to move · ⌘⇧T or Esc to hide"))
      .child(this.button(t, "hide", "×", () => this.hide()));
    let body;
    if (!s) {
      body = div().text_color(t.dim).child(this.note || "Reading the vault…");
    } else {
      const c = s.cycle;
      const head = c ? v_flex().gap(2)
        .child(div().text_size(15).font_semibold().text_color(t.foreground)
          .child(`Cycle ${c.n} · week ${c.week} of ${c.weeks} · ${c.days_left} days left`))
        .child(div().text_color(t.muted).child(`Deep: ${c.deep ?? "?"}   ·   Light: ${c.light ?? "?"}   ·   Fitness: ${c.fitness ?? "?"}`))
        : div().text_color(t.dim).child("No cycle in ~/vault/now.md yet.");
      const ci = s.checkin || {};
      const tiles = h_flex().gap(10)
        .children(AREAS.map(([k, l]) => this.tile(t, l, s.streaks[k], s.checked_in && ci[k] && !/^(-|skip|none|no|0)$/i.test(ci[k]))))
        .child(this.tile(t, "Check-ins", s.streaks.checkin, s.checked_in));
      const plan = v_flex().gap(6)
        .child(h_flex().items_center().gap(8)
          .child(div().flex_1().font_semibold().text_color(t.foreground).child(s.plan ? `Today's plan (${s.plan_size ?? "?"})` : "No plan yet today"))
          .when(!s.plan, (el) => el.child(this.button(t, "plan", "Plan my day", (cx) => this.send("plan my day", cx), true)))
          .when(!!s.plan && !s.checked_in, (el) => el.child(this.button(t, "ci", "Check in", (cx) => this.send("check in", cx), true))))
        .when(!!s.plan, (el) => el.child(v_flex().p(12).rounded(8).bg(t.background).border_1().border_color(t.border)
          .child(TextView.markdown("today-plan", s.plan).text_size(12.5).text_color(t.foreground))))
        .when(s.checked_in, (el) => el.child(div().text_color(t.muted)
          .child(`Checked in · learned: ${ci.learned ?? "-"} · energy ${ci.energy ?? "-"}`)));
      const talk = v_flex().gap(6)
        .child(h_flex().gap(8).items_center()
          .child(div().flex_1().text_color(t.dim).child(live ? `${COACH} is running in the Belfry` : `${COACH} isn't running: sending starts the life team`))
          .when(live, (el) => el.child(this.button(t, "go", `Open ${COACH}`, () => this.goCoach())))
          .when(s.cycle?.week && new Date().getDay() === 0, (el) => el.child(this.button(t, "rev", "Weekly review", (cx) => this.send("review", cx)))))
        .child(Input.new(this.say).h(32).px(10).rounded(6).border_1().border_color(t.input).bg(t.background))
        .when(!!this.note, (el) => el.child(div().text_color(/^(Not|Couldn)/.test(this.note) ? t.blocked : t.dim).child(this.note)));
      body = v_flex().gap(18).child(head).child(tiles).child(this.grid(t)).child(plan).child(talk)
        .when(s.backlog > 0, (el) => el.child(div().text_size(11).text_color(t.dim).child(`${s.backlog} interests parked in the backlog until the cycle ends.`)));
    }
    return v_flex().id("today-root").size_full().bg(t.popover).text_size(12.5)
      .track_focus(this.handle).on_key_down((e, cx) => { if (e.key === "escape") { cx.stop_propagation(); this.hide(); } })
      .child(bar)
      .child(still(v_flex().flex_1().min_h(0).p(18).overflow_y_scrollbar().child(body)));
  }
}
