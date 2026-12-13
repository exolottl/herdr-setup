// Review: a floating window (cmd-shift-g, or "Review branch diff" in the palette) to read what agents changed
// before raising a PR, and send them edits.
//
// Left:   scope (the whole branch vs its base, what the PR will contain; only uncommitted work; or one commit,
//         with its message as the "why") and the files in that scope (viewed marks are kept per branch).
// Middle: the file's diff and the commits that touched it. Click a line, shift-click to extend, type a comment,
//         Enter adds it to the batch. "Why?" queues a question instead of an edit. No line picked: file-level.
// Right:  the batch, kept per repo and branch until sent, and the agent to send it to (agents in this space).
//         "Send" pastes the numbered comments into that agent's terminal (hc send). "What & why" asks the agent
//         for a one-line reason per changed file, without edits.
//
// It reviews the repo of the focused pane, and reads git only; it never commits, stages or pushes.

import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, Scrollbar, v_virtual_list } from "gpui-base";
import { spaces, panes, focused, agents, exec, hc, readTextFile, theme, settings, window, props, closeOverlay, checking, pickFolder } from "herdr";

// Reads write nothing under .git, so they never wake a folder watch.
const READ = ["--no-optional-locks", "-c", "core.fsmonitor=false", "-c", "diff.autoRefreshIndex=false"];
const MAX_ROWS = 4000;
const fail = (e) => ({ code: 1, stdout: "", stderr: String(e) });
const firstLine = (r) => (r.stderr || r.stdout || "").trim().split("\n")[0] || `exit ${r.code}`;
// A window is dragged by any press its mod doesn't stop: everything but the title bar stops it.
const still = (el) => el.on_mouse_down("left", (_e, cx) => cx.stop_propagation());
const rowHeight = (size) => Math.ceil(size * 1.8), charWidth = (size) => size * 0.64;
const untab = (text) => text.replace(/[^\t]*\t/g, (s) => s.slice(0, -1).padEnd((s.length - 1) - (s.length - 1) % 4 + 4));
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function diffRows(lines) {
  let old = 0, next = 0;
  return lines.map((line) => {
    const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
    if (m) { old = +m[1]; next = +m[2]; return { kind: "@", text: line }; }
    const kind = line[0], text = untab(line.slice(1)) || " ";
    if (kind === "-") return { kind, old: old++, text, raw: line };
    if (kind === "+") return { kind, number: next++, text, raw: line };
    if (kind === " ") { old++; return { kind, number: next++, text, raw: line }; }
    return { kind: "", text: line };
  });
}

// The repo of the focused pane (under this window), as the Changes panel finds it.
function location() {
  const space = spaces().find((s) => s.active), f = focused();
  const pane = f?.pane ? panes().find((p) => p.pane === f.pane) : null;
  const on = f?.pane === null ? (f.terminal?.includes("/") ? f.terminal.split("/")[0] : null) : space?.machine ?? null;
  // Tried in order: a folder picked for this space, the focused pane's folder, the space's folder.
  const picked = space ? localStorage.getItem(`review.folder:${space.id}`) : null;
  const tries = [...new Set([picked, pane?.cwd || f?.cwd, space?.folder].filter(Boolean))];
  return { cwd: tries[0], tries, on, space: space?.id ?? null };
}

function parseNumstat(out) {
  const stats = {};
  for (const entry of out.split("\0")) {
    const [a, d, ...parts] = entry.split("\t");
    if (!parts.length) continue;
    stats[parts.join("\t").replace(/^\n/, "")] = { add: Number(a) || 0, del: Number(d) || 0, binary: a === "-" };
  }
  return stats;
}

function parseNameStatus(out) {
  const status = {}, parts = out.split("\0").filter((x) => x !== "");
  for (let i = 0; i + 1 < parts.length; i += 2) status[parts[i + 1].replace(/^\n/, "")] = parts[i].trim()[0];
  return status;
}

export default class Review extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.repo = null;        // { root, on, branch, base, mb, key }
    this.commits = [];       // [{ sha, short, subject, body, author, when }] base..HEAD, newest first
    this.touched = {};       // path -> [short sha] in base..HEAD
    this.files = [];         // [{ path, status, add, del, binary, fresh }]
    this.scope = "all";      // "all" | "wip" | a commit sha
    this.open = null; this.rows = []; this.longest = 0; this.gutterChars = 4;
    this.sel = null;         // { path, a, b } row indices in this.rows
    this.comments = []; this.viewed = {};
    this.agent = null;       // chosen agent address
    this.note = ""; this.error = null; this.loading = false; this.typing = false;
    this.input = InputState.new({ placeholder: "Comment on the selected lines (or the whole file). Enter adds it to the batch" });
    this.input.on("submit", (_e, cx) => this.addComment(cx));
    this.input.on("focus", (_e, cx) => { this.typing = true; cx.notify(); });
    this.input.on("blur", (_e, cx) => { this.typing = false; cx.notify(); });
    if (checking()) return;
    this.refresh(cx, true);
    // Agents keep editing while you read: pick up new changes, reloading the open diff only when it changed.
    cx.timer.every(4000, (cx) => { if (window()?.visible !== false && !this.loading) this.refresh(cx); });
  }

  close() { this.input?.release(); }

  pickRepo(cx) {
    const space = location().space;
    cx.spawn(async (cx) => {
      const dir = await pickFolder({ prompt: "Repo to review" }).catch(() => null);
      if (!dir || !space) return;
      localStorage.setItem(`review.folder:${space}`, dir);
      this.refresh(cx, true);
    });
  }

  hide() { const id = props()?.overlay; if (id) closeOverlay(id); }

  save() {
    if (!this.repo) return;
    localStorage.setItem(`review.comments:${this.repo.key}`, JSON.stringify(this.comments));
    localStorage.setItem(`review.viewed:${this.repo.key}`, JSON.stringify(this.viewed));
  }

  restore() {
    const read = (k, d) => { try { return JSON.parse(localStorage.getItem(`${k}:${this.repo.key}`) ?? "") ?? d; } catch { return d; } };
    this.comments = read("review.comments", []);
    this.viewed = read("review.viewed", {});
  }

  async findBase(git) {
    const head = await git(["symbolic-ref", "--short", "refs/remotes/origin/HEAD"]);
    const candidates = [head.code === 0 ? head.stdout.trim() : null, "origin/main", "main", "origin/master", "master", "origin/develop", "develop"];
    for (const c of candidates.filter(Boolean)) {
      if ((await git(["rev-parse", "--verify", "--quiet", `${c}^{commit}`])).code === 0) return c;
    }
    return null;
  }

  // Diff arguments for the current scope.
  scopeArgs() {
    const s = this.scope, r = this.repo;
    if (s === "wip") return { cmd: "diff", range: ["HEAD"], untracked: true };
    if (s === "all") return { cmd: "diff", range: [r.mb ?? "HEAD"], untracked: true };
    return { cmd: "show", range: ["--format=", s], untracked: false };
  }

  refresh(cx, force = false) {
    const loc = location();
    if (!loc.cwd) { this.error = "No folder: focus a pane in the repo, then reopen."; cx.notify(); return; }
    this.loading = true;
    cx.spawn(async (cx) => {
      try {
        const { on } = loc;
        let top = null;
        for (const cwd of loc.tries) {
          top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd, on }).catch(fail);
          if (top.code === 0) break;
        }
        if (top?.code !== 0) { this.repo = null; this.files = []; this.commits = []; this.setLines([]); this.error = `No git repo in ${loc.tries.join(" or ")}. Pick a folder.`; return; }
        const root = top.stdout.trim(), git = (args) => exec("git", [...READ, ...args], { cwd: root, on }).catch(fail);
        const branch = (await git(["branch", "--show-current"])).stdout.trim() || "HEAD";
        const key = JSON.stringify([on, root, branch]);
        if (this.repo?.key !== key) {
          const base = await this.findBase(git);
          this.repo = { root, on, branch, base, mb: null, key };
          this.scope = "all"; this.open = null; this.sel = null; this.sig = null; this.setLines([]);
          this.restore();
          force = true;
        }
        const r = this.repo;
        r.mb = r.base ? ((await git(["merge-base", r.base, "HEAD"])).stdout.trim() || null) : null;
        if (r.mb) {
          const log = await git(["log", "--format=%H%x1f%h%x1f%s%x1f%b%x1f%an%x1f%ar%x1e", `${r.mb}..HEAD`]);
          this.commits = log.stdout.split("\x1e").map((x) => x.trim()).filter(Boolean).map((x) => {
            const [sha, short, subject, body, author, when] = x.split("\x1f");
            return { sha, short, subject, body: (body ?? "").trim(), author, when };
          });
          const names = await git(["log", "--format=%x1e%h", "--name-only", `${r.mb}..HEAD`]);
          this.touched = {};
          for (const block of names.stdout.split("\x1e").filter(Boolean)) {
            const [short, ...paths] = block.split("\n").map((l) => l.trim()).filter(Boolean);
            for (const p of paths) (this.touched[p] ??= []).push(short);
          }
        } else { this.commits = []; this.touched = {}; }
        if (this.scope !== "all" && this.scope !== "wip" && !this.commits.some((c) => c.sha === this.scope)) this.scope = "all";

        const s = this.scopeArgs();
        const [num, names] = await Promise.all([
          git([s.cmd, ...s.range, "--numstat", "-z", "--no-renames"]),
          git([s.cmd, ...s.range, "--name-status", "-z", "--no-renames"]),
        ]);
        if (num.code !== 0) throw new Error(firstLine(num));
        const stats = parseNumstat(num.stdout), status = parseNameStatus(names.stdout);
        const files = Object.keys(status).map((path) => ({ path, status: status[path], ...(stats[path] ?? { add: 0, del: 0 }) }));
        if (s.untracked) {
          const st = await git(["status", "--porcelain=v1", "-z", "--untracked-files=all"]);
          for (const e of st.stdout.split("\0")) if (e.startsWith("?? ")) files.push({ path: e.slice(3), status: "A", fresh: true, add: 0, del: 0 });
        }
        files.sort((a, b) => a.path.localeCompare(b.path));
        const sig = JSON.stringify([this.scope, files]);
        const changed = sig !== this.sig;
        this.sig = sig; this.files = files; this.error = null;
        if (this.open && !files.some((f) => f.path === this.open)) { this.open = null; this.sel = null; this.setLines([]); }
        if (!this.open && files.length) this.open = (files.find((f) => !this.isViewed(f)) ?? files[0]).path;
        if (this.open && (changed || force)) await this.load(this.open, changed);
      } catch (e) { this.error = String(e.message ?? e); }
      finally { this.loading = false; cx.notify(); }
    });
  }

  async load(path, changed = true) {
    const r = this.repo, file = this.files.find((f) => f.path === path);
    if (!r || !file) return;
    let lines;
    if (file.fresh) {
      const text = await readTextFile(`${r.root}/${path}`, { on: r.on }).catch(() => null);
      if (text === null) lines = ["Cannot preview this file (binary, too large, or unreadable)"];
      else if (text.includes("\0")) lines = ["Binary file · no text diff"];
      else {
        const body = text.replace(/\n$/, "").split("\n");
        file.add = body.length;
        lines = [`@@ -0,0 +1,${body.length} @@ new file, not yet tracked`, ...body.map((l) => `+${l}`)];
      }
    } else {
      const s = this.scopeArgs();
      const d = await exec("git", [...READ, s.cmd, ...s.range, "--no-ext-diff", "--no-textconv", "--no-color", "-U4", "--", path], { cwd: r.root, on: r.on }).catch(fail);
      const all = d.stdout.replace(/\n$/, "").split("\n"), first = all.findIndex((l) => l.startsWith("@@"));
      lines = first < 0 ? [file.binary ? "Binary file changed" : "No text diff available"] : all.slice(first);
    }
    if (this.open !== path) return;
    const before = this.rows.length;
    this.setLines(lines.slice(0, MAX_ROWS).map((l) => (l.length > 4000 ? l.slice(0, 4000) + "… (line truncated)" : l)));
    if (lines.length > MAX_ROWS) this.rows.push({ kind: "", text: `… ${lines.length - MAX_ROWS} more lines not shown` });
    // A refresh that changed this file's diff moves its lines: drop a selection that may now point elsewhere.
    if (changed && this.sel && (this.sel.path !== path || before !== this.rows.length)) this.sel = null;
  }

  setLines(lines) {
    this.rows = diffRows(lines);
    this.longest = Math.max(0, ...this.rows.map((row) => row.text.length));
    this.gutterChars = Math.max(4, String(Math.max(0, ...this.rows.map((row) => row.number ?? row.old ?? 0))).length);
  }

  pickScope(scope, cx) {
    if (this.scope === scope) return;
    this.scope = scope; this.open = null; this.sel = null; this.sig = null; this.setLines([]);
    this.refresh(cx, true);
    cx.notify();
  }

  pickFile(path, cx) {
    this.open = path; this.sel = null; this.setLines([]);
    cx.spawn(async (cx) => { await this.load(path); cx.notify(); });
    cx.notify();
  }

  fileSig(f) { return `${f.add}/${f.del}/${f.status}`; }
  isViewed(f) { return this.viewed[f.path] === this.fileSig(f); }
  toggleViewed(f, cx) {
    if (this.isViewed(f)) delete this.viewed[f.path]; else this.viewed[f.path] = this.fileSig(f);
    this.save();
    // Marking the open file viewed moves on to the next unviewed one.
    if (this.isViewed(f) && this.open === f.path) {
      const next = this.files.find((x) => !this.isViewed(x));
      if (next) this.pickFile(next.path, cx);
    }
    cx.notify();
  }

  clickRow(i, e, cx) {
    const row = this.rows[i];
    if (!row || !"+- ".includes(row.kind) || row.kind === "") return;
    if (e?.modifiers?.shift && this.sel?.path === this.open) this.sel = { ...this.sel, b: i };
    else if (this.sel?.path === this.open && this.sel.a === i && this.sel.b === i) this.sel = null;
    else this.sel = { path: this.open, a: i, b: i };
    this.input.focus();
    cx.notify();
  }

  // What a comment points at: path, line label, the code lines.
  target() {
    if (!this.open) return null;
    if (!this.sel || this.sel.path !== this.open) return { path: this.open, label: `${this.open} (whole file)`, snippet: [] };
    const lo = Math.min(this.sel.a, this.sel.b), hi = Math.max(this.sel.a, this.sel.b);
    const rows = this.rows.slice(lo, hi + 1).filter((r) => r.raw !== undefined);
    const news = rows.map((r) => r.number).filter((n) => n !== undefined);
    const olds = rows.map((r) => r.old).filter((n) => n !== undefined);
    const range = (ns) => (ns.length ? (ns[0] === ns[ns.length - 1] ? `${ns[0]}` : `${ns[0]}-${ns[ns.length - 1]}`) : null);
    const label = news.length ? `${this.open}:${range(news)}` : `${this.open}:${range(olds)} (removed lines, old numbering)`;
    const snippet = rows.map((r) => r.raw);
    return { path: this.open, label, snippet: snippet.length > 14 ? [...snippet.slice(0, 12), `… ${snippet.length - 12} more lines`] : snippet };
  }

  addComment(cx, text = this.input.value().trim(), kind = "edit") {
    const t = this.target();
    if (!t || !text) return;
    this.comments.push({ id: Date.now() + Math.random(), kind, ...t, text });
    this.save();
    this.input.set_value(""); this.sel = null; this.note = "";
    cx.notify();
  }

  agentsHere() {
    const space = location().space, all = agents();
    const here = all.filter((a) => a.space === space);
    return here.length ? here : all;
  }

  chosenAgent() {
    const list = this.agentsHere();
    return list.find((a) => a.address === this.agent) ?? list.find((a) => a.focused) ?? list[0] ?? null;
  }

  agentName(a) { return a.pane_name || (a.tab_name && !/^\d+$/.test(a.tab_name) ? a.tab_name : null) || a.program?.name || a.app || "agent"; }

  message() {
    const r = this.repo, scope = this.scope === "all" ? `branch ${r.branch} vs ${r.base ?? "HEAD"}` : this.scope === "wip" ? "uncommitted changes" : `commit ${this.scope.slice(0, 8)}`;
    const head = `Review comments from Pranav on ${scope} (${r.root}). Handle each one: make edits where asked; ` +
      `for questions, explain and only change code if it is wrong. Don't commit. When done, reply with one line per number: what you changed and why.`;
    const body = this.comments.map((c, i) => {
      const code = c.snippet.length ? "\n" + c.snippet.map((l) => `   | ${l}`).join("\n") : "";
      return `${i + 1}. ${c.kind === "why" ? "[question] " : ""}${c.label}${code}\n   ${c.text.replace(/\n/g, "\n   ")}`;
    });
    return [head, "", ...body].join("\n");
  }

  send(cx, text, after) {
    const a = this.chosenAgent();
    if (!a) { this.note = "No agent in this space to send to."; cx.notify(); return; }
    this.busy = true; this.note = "";
    cx.spawn(async (cx) => {
      const res = await hc(["send", a.address, text]).catch(fail);
      this.busy = false;
      if (res.code !== 0) this.note = `Send failed: ${firstLine(res)}`;
      else { this.note = `Sent to ${this.agentName(a)} (${a.address}).`; after?.(); this.save(); }
      cx.notify();
    });
    cx.notify();
  }

  sendBatch(cx) {
    if (!this.comments.length || !this.repo) return;
    this.send(cx, this.message(), () => { this.comments = []; });
  }

  askWhatWhy(cx) {
    const r = this.repo;
    if (!r) return;
    this.send(cx, `Before I raise the PR for ${r.branch} (${r.root}): list every file changed vs ${r.base ?? "HEAD"}, including uncommitted ones, ` +
      `and for each give one line on what changed and why. Flag anything you are unsure of or that is unrelated to the task. Don't edit anything.`);
  }

  // ---- drawing ----

  button(t, id, text, onClick, { solid = false, enabled = true } = {}) {
    return still(h_flex().id(id).h(26).px(10).rounded(6).border_1().flex_none().items_center().text_size(12)
      .border_color(solid && enabled ? t.solid : t.border).bg(solid && enabled ? t.solid : t.background)
      .text_color(!enabled ? t.dim : solid ? t.solid_foreground : t.foreground)
      .when(enabled, (e) => e.cursor_pointer().hover((s) => s.opacity(0.85)).on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); }))
      .child(text));
  }

  label(t, text) { return div().px(8).pt(10).pb(4).text_size(10.5).font_semibold().text_color(t.muted).child(text); }

  statusColor(t, s) { return s === "A" ? t.ansi2 : s === "D" ? t.ansi1 : s === "U" ? t.ansi1 : t.blocked; }

  scopeRow(t, id, title, sub, scope) {
    const on = this.scope === scope;
    return h_flex().id(id).px(8).py(5).gap(8).rounded(6).cursor_pointer().items_start()
      .when(on, (e) => e.bg(t.selected)).hover((s) => s.bg(t.hover)).on_click((_e, cx) => this.pickScope(scope, cx))
      .child(v_flex().flex_1().min_w(0).gap(1)
        .child(div().truncate().text_color(on ? t.foreground : t.muted).child(title))
        .when(!!sub, (e) => e.child(div().truncate().text_size(11).text_color(t.dim).child(sub))));
  }

  left(t) {
    const r = this.repo, cur = this.commits.find((c) => c.sha === this.scope);
    const done = this.files.filter((f) => this.isViewed(f)).length;
    return still(v_flex().w(330).flex_none().h_full().border_r(1).border_color(t.border).id("review-left").overflow_y_scrollbar().p(6)
      .child(this.label(t, "SCOPE"))
      .child(this.scopeRow(t, "s-all", "Whole branch: what the PR will contain", r?.base ? `vs ${r.base}, plus uncommitted work` : r ? "no base branch found: HEAD only" : null, "all"))
      .child(this.scopeRow(t, "s-wip", "Uncommitted only", "working tree vs HEAD", "wip"))
      .when(this.commits.length > 0, (e) => e.child(this.label(t, `COMMITS (${this.commits.length})`)))
      .children(this.commits.map((c) => this.scopeRow(t, `s-${c.sha}`, `${c.short}  ${c.subject}`, `${c.author} · ${c.when}`, c.sha)))
      .when(!!cur?.body, (e) => e.child(div().mx(8).my(6).p(8).rounded(6).bg(t.raised).text_size(11.5).text_color(t.muted).child(cur.body)))
      .child(this.label(t, `FILES (${done}/${this.files.length} viewed)`))
      .children(this.files.map((f) => {
        const parts = f.path.split("/"), name = parts.pop(), viewed = this.isViewed(f);
        return h_flex().id(`f-${f.path}`).h(26).flex_none().px(8).gap(7).items_center().rounded(6).cursor_pointer()
          .when(this.open === f.path, (e) => e.bg(t.selected)).hover((s) => s.bg(t.hover)).on_click((_e, cx) => this.pickFile(f.path, cx))
          .child(div().id(`v-${f.path}`).w(14).h(14).flex_none().rounded(3).border_1().border_color(viewed ? t.accent : t.input)
            .bg(viewed ? t.accent : t.background).text_size(10).text_color(t.accent_foreground).flex().items_center().justify_center()
            .on_click((_e, cx) => { cx.stop_propagation(); this.toggleViewed(f, cx); }).child(viewed ? "✓" : ""))
          .child(div().w(10).text_size(11).text_color(this.statusColor(t, f.status)).child(f.fresh ? "U" : f.status))
          .child(h_flex().flex_1().min_w(0).when(viewed, (e) => e.opacity(0.55))
            .child(div().text_color(t.dim).truncate().child(parts.length ? parts.join("/") + "/" : "")).child(div().min_w(0).truncate().child(name)))
          .when(f.add > 0, (e) => e.child(div().text_size(11).text_color(t.ansi2).child(`+${f.add}`)))
          .when(f.del > 0, (e) => e.child(div().text_size(11).text_color(t.ansi1).child(`−${f.del}`)));
      }))
      .when(!this.files.length, (e) => e.child(div().px(8).py(6).text_color(t.dim).child(this.error || (this.loading ? "Loading…" : "No changes in this scope")))));
  }

  gutter(size) { return Math.ceil(this.gutterChars * charWidth(size)) + 4; }

  diffRow(row, i, t, size) {
    const h = rowHeight(size);
    if (row.kind === "@") return div().id(`r-${i}`).w_full().px(12).h(h).flex_none().truncate().bg(t.raised).text_color(t.dim).child(row.text);
    const lo = this.sel ? Math.min(this.sel.a, this.sel.b) : -1, hi = this.sel ? Math.max(this.sel.a, this.sel.b) : -2;
    const picked = this.sel?.path === this.open && i >= lo && i <= hi;
    const marked = this.comments.some((c) => c.path === this.open && row.number !== undefined && c.label.startsWith(`${this.open}:`) &&
      ((m) => m && row.number >= +m[1] && row.number <= +(m[2] ?? m[1]))(/:(\d+)(?:-(\d+))?$/.exec(c.label)));
    return h_flex().id(`r-${i}`).w_full().h(h).flex_none().cursor_pointer()
      .when(row.kind === "+", (e) => e.bg(t.ansi2 + "1c")).when(row.kind === "-", (e) => e.bg(t.ansi1 + "1c"))
      .when(picked, (e) => e.bg(t.selection)).hover((s) => s.bg(picked ? t.selection : t.hover))
      .on_click((e, cx) => this.clickRow(i, e, cx))
      .child(div().w(3).h_full().flex_none().when(marked, (e) => e.bg(t.accent)))
      .child(div().w(this.gutter(size)).flex_none().text_right().text_color(t.dim).child(row.old !== undefined ? "" : row.number === undefined ? "" : String(row.number)))
      .child(div().w(this.gutter(size)).flex_none().text_right().text_color(t.dim).child(row.old !== undefined ? String(row.old) : ""))
      .child(div().w(18).flex_none().text_center().text_color(row.kind === "+" ? t.ansi2 : row.kind === "-" ? t.ansi1 : t.dim).child(row.kind === " " ? "" : row.kind))
      .child(div().flex_1().min_w(0).truncate().child(row.text));
  }

  middle(t) {
    const size = settings().font_size, f = this.files.find((x) => x.path === this.open);
    const by = f ? (this.touched[f.path] ?? []).map((s) => this.commits.find((c) => c.short === s)).filter(Boolean) : [];
    const target = this.target();
    const header = h_flex().flex_none().px(12).py(8).gap(8).items_center().border_b(1).border_color(t.border)
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().truncate().font_semibold().child(`${this.open ?? "No file selected"} [dbg rows=${this.rows.length} longest=${this.longest} err=${this.error}]`))
        .when(this.scope === "all" && !!f, (e) => e.child(div().truncate().text_size(11).text_color(t.dim)
          .child(f.fresh ? "new file, not tracked yet" : by.length ? `touched by ${by.map((c) => `${c.short} ${c.subject}`).join(" · ")}`
            : "uncommitted change, no commit yet"))))
      .when(!!f, (e) => e
        .child(this.button(t, "why-file", "Why this file?", (cx) => { this.sel = null; this.addComment(cx, `Why did you change ${f.path}? What does it do for the task?`, "why"); }))
        .child(this.button(t, "viewed", this.isViewed(f) ? "✓ Viewed" : "Mark viewed", (cx) => this.toggleViewed(f, cx), { solid: !this.isViewed(f) })));
    const diff = div().flex_1().min_h(0).relative().font_family(settings().font_family ?? "JetBrains Mono").text_size(size)
      .child(div().id("review-diff-x").size_full().overflow_x_scrollbar()
        .child(div().w_full().min_w(Math.max(400, this.longest * charWidth(size) + this.gutter(size) * 2 + 40)).h_full()
          .child(v_virtual_list("review-diff", this.rows.length, rowHeight(size), (i) => String(i),
            (range) => this.rows.slice(range.start, range.end).map((row, k) => this.diffRow(row, range.start + k, t, size))).size_full())))
      .child(Scrollbar.vertical("review-diff").viewport_from_layout().absolute().inset_0())
      .when(!this.rows.length, (e) => e.child(div().absolute().top(10).px(14).text_color(t.dim)
        .child(this.loading ? "Loading…" : this.open ? "" : this.files.length ? "Pick a file" : "Nothing to review")));
    const composer = v_flex().flex_none().p(10).gap(6).border_t(1).border_color(t.border)
      .child(div().text_size(11).text_color(t.dim).truncate()
        .child(target ? `On ${target.label}  ·  click a line, shift-click to extend` : "Pick a file, then click a line"))
      .child(h_flex().gap(8)
        .child(still(div().id("review-input").flex_1().min_w(0).h(30).px(10).flex().items_center().rounded(7).border_1()
          .border_color(this.typing ? t.accent : t.input).bg(t.background).cursor_text().child(Input.new(this.input).h_full().text_size(12.5).text_color(t.foreground))))
        .child(this.button(t, "add", "Add", (cx) => this.addComment(cx), { solid: true, enabled: !!target }))
        .child(this.button(t, "why", "Why?", (cx) => this.addComment(cx, "Why this change? Explain what it does for the task.", "why"), { enabled: !!target })));
    return still(v_flex().flex_1().min_w(0).h_full().child(header).child(diff).child(composer));
  }

  right(t) {
    const list = this.agentsHere(), chosen = this.chosenAgent();
    return still(v_flex().w(340).flex_none().h_full().border_l(1).border_color(t.border)
      .child(h_flex().px(12).py(8).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().font_semibold().child(`Batch · ${plural(this.comments.length, "comment")}`))
        .when(this.comments.length > 0, (e) => e.child(this.button(t, "clear", "Clear", (cx) => { this.comments = []; this.save(); cx.notify(); }))))
      .child(v_flex().id("review-batch").flex_1().min_h(0).overflow_y_scrollbar().p(8).gap(8)
        .children(this.comments.map((c, i) => v_flex().id(`c-${c.id}`).p(8).gap(4).rounded(7).border_1().border_color(t.border).bg(t.background)
          .child(h_flex().gap(6).items_center()
            .child(div().text_size(11).text_color(t.dim).child(`${i + 1}.`))
            .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(c.kind === "why" ? t.blocked : t.accent)
              .child(`${c.kind === "why" ? "? " : ""}${c.label}`))
            .child(div().id(`x-${c.id}`).px(4).cursor_pointer().text_color(t.dim).hover((s) => s.text_color(t.foreground))
              .on_click((_e, cx) => { this.comments = this.comments.filter((x) => x.id !== c.id); this.save(); cx.notify(); }).child("×")))
          .when(c.snippet.length > 0, (e) => e.child(v_flex().px(6).py(4).rounded(4).bg(t.raised)
            .font_family(settings().font_family ?? "JetBrains Mono").text_size(10.5)
            .children(c.snippet.slice(0, 4).map((l, k) => div().id(`cs-${c.id}-${k}`).truncate()
              .text_color(l[0] === "+" ? t.ansi2 : l[0] === "-" ? t.ansi1 : t.muted).child(untab(l))))
            .when(c.snippet.length > 4, (e) => e.child(div().text_color(t.dim).child(`… ${c.snippet.length - 4} more`)))))
          .child(div().text_size(12.5).child(c.text))))
        .when(!this.comments.length, (e) => e.child(div().p(4).text_color(t.dim)
          .child("Comments you add land here. Nothing goes to an agent until you press Send."))))
      .child(v_flex().flex_none().p(10).gap(8).border_t(1).border_color(t.border)
        .child(div().text_size(10.5).font_semibold().text_color(t.muted).child("SEND TO"))
        .child(h_flex().gap(6).flex_wrap()
          .children(list.map((a) => h_flex().id(`a-${a.address}`).px(8).py(3).gap(5).rounded(10).border_1().cursor_pointer().items_center()
            .border_color(chosen?.address === a.address ? t.accent : t.border).text_color(chosen?.address === a.address ? t.foreground : t.muted)
            .hover((s) => s.border_color(t.accent)).on_click((_e, cx) => { this.agent = a.address; cx.notify(); })
            .child(div().w(6).h(6).rounded(3).bg(t[a.status] ?? t.unknown))
            .child(`${this.agentName(a)} · ${a.address}`)))
          .when(!list.length, (e) => e.child(div().text_color(t.dim).child("No agents running"))))
        .when(!!this.note, (e) => e.child(div().text_size(11.5).text_color(/fail|No agent/.test(this.note) ? t.blocked : t.dim).child(this.note)))
        .child(h_flex().gap(8)
          .child(this.button(t, "whatwhy", "What & why?", (cx) => this.askWhatWhy(cx), { enabled: !!chosen && !this.busy }))
          .child(div().flex_1())
          .child(this.button(t, "send", this.busy ? "Sending…" : `Send ${this.comments.length || ""}`.trim(), (cx) => this.sendBatch(cx),
            { solid: true, enabled: !!chosen && this.comments.length > 0 && !this.busy })))));
  }

  render(cx) {
    const t = theme(), r = this.repo;
    const add = this.files.reduce((n, f) => n + f.add, 0), del = this.files.reduce((n, f) => n + f.del, 0);
    const bar = h_flex().h(40).flex_none().px(16).items_center().gap(12).border_b(1).border_color(t.border).cursor_move()
      .child(div().text_size(14).font_semibold().child("Review"))
      .when(!!r, (e) => e.child(div().text_color(t.muted).child(`${r.root.split("/").pop()} · ${r.branch}${r.base ? ` → ${r.base}` : ""}`)))
      .child(div().text_size(11.5).text_color(t.ansi2).child(`+${add}`)).child(div().text_size(11.5).text_color(t.ansi1).child(`−${del}`))
      .child(div().flex_1().text_color(t.dim).text_size(11.5).truncate().child("drag here to move · ⌘⇧G or Esc to hide"))
      .child(this.button(t, "folder", "Folder…", (cx) => this.pickRepo(cx)))
      .child(this.button(t, "refresh", this.loading ? "…" : "Refresh", (cx) => this.refresh(cx, true)))
      .child(this.button(t, "hide", "×", () => this.hide()));
    return v_flex().id("review-root").size_full().bg(t.popover).text_color(t.foreground).text_size(12.5)
      .track_focus(this.handle).on_key_down((e, cx) => {
        if (e.key !== "escape") return;
        cx.stop_propagation();
        if (this.typing) { this.input.blur(); this.typing = false; cx.notify(); }
        else if (this.sel) { this.sel = null; cx.notify(); }
        else this.hide();
      })
      .child(bar)
      .when(!!this.error && !!r, (e) => e.child(div().px(16).py(4).text_size(11.5).text_color(t.blocked).child(this.error)))
      .child(h_flex().flex_1().min_h(0).child(this.left(t)).child(this.middle(t)).child(this.right(t)));
  }
}
