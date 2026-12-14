"""Build a module's card (modules/<slug>.card.json): public API and routes, internal and package imports,
env var names it reads, CODEOWNERS rules, test files that import it, and 90-day churn from git log."""
from __future__ import annotations

import re
import time
from pathlib import Path

from ..parse.functions import CODE_EXT, functions
from ..repo import git
from .graph import py_roots
from .imports import TsConfigs, imports, package_of, resolve_py, resolve_ts
from .layout import MAX_BYTES, _clean, module_files, read_source

MAX_API, MAX_ENV, MAX_TESTS, MAX_OWNERS, MAX_PACKAGES, DAYS = 200, 100, 100, 20, 50, 90

ROUTES = {  # decorator or call that declares an HTTP route -> (method group, path group)
    "py": re.compile(r"""^\s*@\w+(?:\.\w+)*\.(get|post|put|patch|delete|head|options|route|api_route|websocket)\(\s*[rbuf]?["']([^"']*)"""),
    "ts": re.compile(r"""^\s*(?:@(Get|Post|Put|Patch|Delete|All|Head|Options)\(\s*(?:["'`]([^"'`]*))?"""
                     r"""|(?:app|router|\w+Router|routes?)\.(get|post|put|patch|delete|all|head|options)\(\s*["'`](/[^"'`]*))"""),
}
NEXT_ROUTE = re.compile(r"(^|/)route\.[jt]sx?$")
HTTP = {"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"}
ENV = {
    "py": re.compile(r"""os\.(?:environ(?:\.get)?\s*[\[(]|getenv\()\s*["']([A-Z_][A-Z0-9_]*)["']"""),
    "ts": re.compile(r"""(?:process\.env|import\.meta\.env)(?:\.([A-Z_][A-Z0-9_]*)|\[\s*["'`]([A-Z_][A-Z0-9_]*)["'`]\s*\])"""),
}
TEST = re.compile(r"(^|/)(test|tests|__tests__|e2e)/|\.(test|spec)\.[jt]sx?$|_test\.py$|(^|/)test_[^/]*\.py$")
CODEOWNERS = [".github/CODEOWNERS", "CODEOWNERS", "docs/CODEOWNERS"]


def _glob_rx(pattern: str) -> re.Pattern:
    """A CODEOWNERS (gitignore-style) pattern as a regex over repo paths; a match also covers everything below."""
    anchored = pattern.startswith("/") or "/" in pattern.rstrip("/")
    p = pattern.strip("/")
    rx = re.sub(r"\\\*\\\*/?|\\\*|\\\?", lambda m: {"\\*\\*/": "(?:.*/)?", "\\*\\*": ".*", "\\*": "[^/]*", "\\?": "[^/]"}[m.group(0)], re.escape(p))
    return re.compile(("^" if anchored else "^(?:.*/)?") + rx + r"(?:/.*)?$")


def owners(root: Path, path: str, files: list[str]) -> list[dict]:
    for cf in CODEOWNERS:
        try:
            lines = (root / cf).read_text(errors="ignore").splitlines()
        except OSError:
            continue
        out = []
        probes = [path] + files
        for i, l in enumerate(lines, 1):
            parts = l.split("#", 1)[0].split()
            if len(parts) < 2:
                continue
            rx = _glob_rx(parts[0])
            if any(rx.match(p) for p in probes):
                out.append({"pattern": parts[0], "owners": parts[1:], "file": cf, "line": i})
        return out[-MAX_OWNERS:]  # GitHub applies the last match: keep the tail
    return []


def churn(root: Path, files: list[str]) -> dict:
    out = git(root, "log", f"--since={DAYS}.days", "--no-merges", "--numstat", "--format=%x00%an", "--", *files) if files else ""
    commits, add, dele, authors = 0, 0, 0, {}
    for l in out.splitlines():
        if l.startswith("\0"):
            commits += 1
            authors[l[1:]] = authors.get(l[1:], 0) + 1
        elif l.count("\t") >= 2:
            a, d, _ = l.split("\t", 2)
            add += int(a) if a.isdigit() else 0
            dele += int(d) if d.isdigit() else 0
    top = sorted(authors.items(), key=lambda x: (-x[1], x[0]))[:10]
    return {"days": DAYS, "commits": commits, "add": add, "del": dele, "authors": [{"name": n, "commits": c} for n, c in top]}


def test_files(root: Path) -> list[str]:
    """Test files anywhere in the repo: tests often live outside the service (a top-level tests/ or e2e/)."""
    out = git(root, "ls-files", "-z", "-co", "--exclude-standard")
    return sorted(f for f in set(out.split("\0")) if f and Path(f).suffix in CODE_EXT and TEST.search(f) and "node_modules/" not in f)


# A quick look at import lines, to skip most test files before parsing; tree-sitter confirms every hit.
QUICK = {
    "py": re.compile(r"^[ \t]*(?:from[ \t]+(\.*)([\w.]*)[ \t]+import[ \t]+\(?([\w ,*]+)|import[ \t]+([\w.]+))", re.M),
    "ts": re.compile(r"""(?:\bfrom|\bimport|\brequire\(|\bimport\()\s*['"]([^'"\n]+)['"]"""),
}


def _quick_imports(text: str, lang: str) -> list[dict]:
    if lang != "py":
        return [{"spec": m.group(1)} for m in QUICK["ts"].finditer(text)]
    out = []
    for m in QUICK["py"].finditer(text):
        if m.group(4):
            out.append({"level": 0, "module": m.group(4), "names": []})
        else:
            names = [n.split()[0] for n in m.group(3).split(",") if n.strip()]
            out.append({"level": len(m.group(1)), "module": m.group(2), "names": names})
    return out


def build_card(root: Path, path: str, service: str | None = None, d: str | None = None, fast: bool = False) -> dict:
    path = _clean(path)
    sid, sdir, files, mod_of, mine = module_files(root, path, service, d)
    fileset, configs, roots = set(files), TsConfigs(root), py_roots(sdir)
    api, env, internal, packages = [], {}, {}, {}

    def targets(f, lang, imp):
        if lang == "py":
            return resolve_py(f, imp, fileset, roots)
        t = resolve_ts(f, imp["spec"], fileset, configs)
        return [t] if t else []

    for f in mine:
        lang = CODE_EXT[Path(f).suffix]
        src, tree = read_source(root, f)
        if tree is None:
            continue
        lines = src.decode(errors="ignore").splitlines()
        group = "py" if lang == "py" else "ts"
        for fn in functions(src, lang, calls=False, classes=True, root=tree):
            if fn["kind"] == "method" or not fn["exported"]:
                continue
            kind = "route" if group == "ts" and fn["name"] in HTTP and NEXT_ROUTE.search(f) else fn["kind"]
            api.append({"name": fn["name"], "kind": kind, "file": f, "line": fn["start"], "text": lines[fn["start"] - 1].strip()[:200]})
        for i, l in enumerate(lines, 1):
            m = ROUTES[group].match(l)
            if m:
                g = [x for x in m.groups()]
                method, rpath = (g[0], g[1]) if g[0] else (g[2], g[3]) if len(g) > 2 else (None, None)
                if method:
                    api.append({"name": f"{method.upper()} {rpath or ''}".strip(), "kind": "route", "file": f, "line": i, "text": l.strip()[:200]})
            for m in ENV[group].finditer(l):
                name = next(x for x in m.groups() if x)
                env.setdefault(name, {"name": name, "file": f, "line": i})
        for imp in imports(tree, lang):
            ts = targets(f, lang, imp)
            for mod in sorted({mod_of[t] for t in ts} - {path}):
                internal[mod] = internal.get(mod, 0) + 1
            if not ts:
                pkg = package_of(f, imp, lang, configs)
                if pkg:
                    packages[pkg] = packages.get(pkg, 0) + 1

    # Tests: test files that import a file of this module.
    own, tests = set(mine), []
    for f in test_files(root):
        lang = CODE_EXT[Path(f).suffix]
        try:
            if (root / f).stat().st_size > MAX_BYTES:
                continue
            text = (root / f).read_text(errors="ignore")
        except OSError:
            continue
        if not any(t in own for imp in _quick_imports(text, lang) for t in targets(f, lang, imp)):
            continue
        src, tree = read_source(root, f)
        if tree is not None and any(t in own for imp in imports(tree, lang) for t in targets(f, lang, imp)):
            tests.append({"file": f})
            if len(tests) >= MAX_TESTS:
                break

    api.sort(key=lambda a: (a["kind"] != "route", a["file"], a["line"]))
    by_count = lambda d_, key: [{key: k, "count": v} for k, v in sorted(d_.items(), key=lambda x: (-x[1], x[0]))]
    return {
        "version": 1, "path": path, "service": sid,
        "commit": git(root, "rev-parse", "--short", "HEAD").strip(),
        "built": time.strftime("%Y-%m-%dT%H:%M:%S"), "fast": fast,
        "api": api[:MAX_API],
        "imports": {"internal": by_count(internal, "module"), "packages": by_count(packages, "name")[:MAX_PACKAGES]},
        "env": sorted(env.values(), key=lambda e: e["name"])[:MAX_ENV],
        "owners": owners(root, path, mine),
        "tests": tests,
        "churn": None if fast else churn(root, mine),
    }
