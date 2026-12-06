// Agent handbook: the team's rules, roles, projects and workflows, read from ~/.config/herdr-core each time it
// opens. A floating window: cmd-shift-h (or "Agent handbook" in the palette) toggles it, Esc hides it, drag it by
// its title bar. Read-only: edit the files themselves (bruce owns them).

import { View, div } from "gpui-kit";
import { v_flex, h_flex, TextView } from "gpui-base";
import { theme, exec, checking, props, closeOverlay } from "herdr";

const CORE = "/Users/pranav/.config/herdr-core";
const HC_TEAM = "/Users/pranav/.local/bin/hc-team";
// Roles in team.md order; templates not listed here follow, by name.
const ROLE_ORDER = ["lead", "backend", "frontend", "dev", "reviewer", "qa", "planner", "builder", "scout", "machine", "comms", "coach", "tutor", "trainer", "founder"];
const rank = (r) => (ROLE_ORDER.indexOf(r) + 1 || 99);

const fail = (e) => ({ code: 1, stdout: "", stderr: String(e) });
const still = (el) => el.on_mouse_down("left", (_e, cx) => cx.stop_propagation());
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Template frontmatter: name, description, command; the body is the role's instructions.
function frontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: text.slice(m[0].length) };
}

export default class Handbook extends View {
  init(_props, cx) {
    // Each entry: { id, group, label, hint, load: async () => markdown }
    this.entries = [];
    this.cur = "rules";
    this.text = "";
    this.error = "";
    this.handle = cx.focus_handle();
    if (checking()) return;
    cx.spawn(async (cx) => {
      await this.index();
      cx.notify();
      this.show(this.cur, cx);
    });
  }

  hide() {
    const id = props()?.overlay;
    if (id) closeOverlay(id);
  }

  async index() {
    const ls = await exec("/bin/sh", ["-c",
      'cd "$1" 2>/dev/null || exit 0; ls templates/*.md projects/*/project.json workflows/*/*.md workflows/projects/*/*.md 2>/dev/null',
      "sh", CORE]).catch(fail);
    const paths = ls.stdout.split("\n").filter(Boolean);
    const cat = async (rel) => {
      const r = await exec("/bin/cat", [`${CORE}/${rel}`]).catch(fail);
      return r.code === 0 ? r.stdout : `_Could not read ${rel}._`;
    };
    const fence = (s) => "```\n" + s.trim() + "\n```";
    const e = [
      { id: "rules", group: "Team", label: "Rules", hint: "team.md", load: () => cat("team.md") },
      { id: "commands", group: "Team", label: "Commands", hint: "hc-team", load: async () => {
        const r = await exec(HC_TEAM, ["--help"]).catch(fail);
        const roles = await exec(HC_TEAM, ["roles"]).catch(fail);
        return `# hc-team\n\n${fence(r.stdout || r.stderr)}\n\n## Roles\n\n${fence(roles.stdout)}`;
      } },
    ];
    // Roles: one per template; the Bat-family name sits in the description's parentheses.
    const roleOf = (p) => p.slice("templates/".length, -3);
    const templates = paths.filter((x) => x.startsWith("templates/"))
      .sort((a, b) => rank(roleOf(a)) - rank(roleOf(b)) || a.localeCompare(b));
    for (const p of templates) {
      const role = p.slice("templates/".length, -3);
      const { meta } = frontmatter(await cat(p));
      const bat = /\(([^)]+)\)/.exec(meta.description ?? "")?.[1] ?? "";
      e.push({ id: `role-${role}`, group: "Roles", label: bat ? `${bat}` : role, hint: role, load: async () => {
        const { meta, body } = frontmatter(await cat(p));
        return `# ${role}${bat ? ` · ${bat}` : ""}\n\n_${meta.description ?? ""}_\n\n\`${meta.command ?? "claude"}\` · \`${CORE}/${p}\`\n\n---\n\n${body}`;
      } });
    }
    // Projects: CONTEXT.md, then the live roster and repos.
    for (const p of paths.filter((x) => x.startsWith("projects/"))) {
      const name = p.split("/")[1];
      e.push({ id: `project-${name}`, group: "Projects", label: name, hint: "context · roster", load: async () => {
        const [ctx, who, repos] = await Promise.all([
          exec("/bin/cat", [`${CORE}/projects/${name}/CONTEXT.md`]).catch(fail),
          exec(HC_TEAM, ["who", name]).catch(fail),
          exec(HC_TEAM, ["repos"]).catch(fail),
        ]);
        const mine = repos.stdout.split("\n").filter((l) => l.startsWith(name + " ")).join("\n");
        return (ctx.code === 0 ? ctx.stdout : `# ${name}\n\n_No CONTEXT.md yet._`) +
          `\n\n---\n\n## Roster\n\n${fence(who.stdout || who.stderr)}` +
          (mine ? `\n\n## Repos\n\n${fence(mine)}` : "");
      } });
    }
    // Saved workflows: per role, per project, shared.
    for (const p of paths.filter((x) => x.startsWith("workflows/"))) {
      const parts = p.split("/");
      const scope = parts[1] === "projects" ? `project ${parts[2]}` : parts[1];
      const file = parts[parts.length - 1].slice(0, -3);
      e.push({ id: `wf-${p}`, group: "Workflows", label: file, hint: scope, load: () => cat(p) });
    }
    if (!paths.some((x) => x.startsWith("workflows/")))
      e.push({ id: "wf-none", group: "Workflows", label: "None saved yet", hint: "", load: async () =>
        "# Workflows\n\nNone saved yet. Tell an agent \"save this as a workflow\" after it does something worth repeating: " +
        "role workflows go to `workflows/<role>/` and help that role in every project; project-only ones go to " +
        "`workflows/projects/<project>/`." });
    this.entries = e;
  }

  show(id, cx) {
    this.cur = id;
    this.text = "";
    cx.notify();
    const entry = this.entries.find((x) => x.id === id);
    if (!entry) return;
    cx.spawn(async (cx) => {
      let text;
      try { text = await entry.load(); } catch (err) { text = `_Could not load: ${err}_`; }
      if (this.cur !== id) return; // another entry was picked meanwhile
      this.text = text;
      cx.notify();
    });
  }

  button(t, id, text, onClick) {
    return still(h_flex().id(id).px(10).py(4).rounded(6).border_1().cursor_pointer().flex_none()
      .border_color(t.border).bg(t.background).text_color(t.foreground)
      .hover((s) => s.opacity(0.85)).on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); }).child(text));
  }

  nav(t) {
    const groups = [];
    for (const x of this.entries) {
      let g = groups.find((g) => g.name === x.group);
      if (!g) groups.push(g = { name: x.group, items: [] });
      g.items.push(x);
    }
    return v_flex().gap(14).children(groups.map((g) => v_flex().gap(2)
      .child(div().px(6).pb(2).text_size(11).text_color(t.dim).child(g.name.toUpperCase()))
      .children(g.items.map((x) => still(h_flex().id(`nav-${x.id}`).gap(8).px(6).py(4).rounded(5).items_center()
        .cursor_pointer().when(x.id === this.cur, (el) => el.bg(t.selected)).hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => this.show(x.id, cx))
        .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(g.name === "Roles" ? cap(x.label) : x.label))
        .child(div().flex_none().text_size(11).text_color(t.dim).child(x.hint)))))));
  }

  render() {
    const t = theme();
    const bar = h_flex().h(40).flex_none().px(16).items_center().gap(12).border_b(1).border_color(t.border).cursor_move()
      .child(div().text_size(14).font_semibold().text_color(t.foreground).child("Agent handbook"))
      .child(div().flex_1().text_color(t.dim).text_size(11.5).child("drag here to move · ⌘⇧H or Esc to hide"))
      .child(this.button(t, "hide", "×", () => this.hide()));
    const left = still(v_flex().w(260).flex_none().h_full().p(14).border_r(1).border_color(t.border).overflow_y_scrollbar()
      .child(this.entries.length ? this.nav(t) : div().text_color(t.dim).child("Reading ~/.config/herdr-core…")));
    const right = still(v_flex().flex_1().min_w(0).h_full().p(16)
      .child(v_flex().flex_1().min_h(0).p(18).rounded(8).bg(t.background).border_1().border_color(t.border).overflow_y_scrollbar()
        .child(this.text ? TextView.markdown(`hb-${this.cur}`, this.text).text_size(13).text_color(t.foreground)
          : div().text_color(t.dim).child("Loading…"))));
    return v_flex().id("handbook-root").size_full().bg(t.popover).text_size(12.5)
      .track_focus(this.handle).on_key_down((e, cx) => { if (e.key === "escape") { cx.stop_propagation(); this.hide(); } })
      .child(bar)
      .child(h_flex().flex_1().min_h(0).child(left).child(right));
  }
}
