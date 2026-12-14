"""A service's code files and their split into modules (folders), and where level files are stored."""
from __future__ import annotations

import json
import posixpath
from pathlib import Path

from ..files import SKIP_PATH
from ..parse.functions import CODE_EXT
from ..repo import git, lens_dir

MAX_MODULES, MIN_FILES = 25, 3
MAX_BYTES = 300_000  # bigger code files are generated (seed data, bundles): skipped, as in parse/search.py


def slug(d: str) -> str:
    """The file name for a dir or service id; the mod computes the same."""
    return "_root" if d in (".", "") else d.replace("/", "--")


def out_dir(root: Path) -> Path:
    d = lens_dir(root) / "modules"
    d.mkdir(exist_ok=True)
    return d


def _clean(d: str) -> str:
    d = posixpath.normpath(d.strip().rstrip("/") or ".")
    return d


def service_dir(root: Path, service: str | None, d: str | None = None, path: str | None = None) -> tuple[str, str]:
    """(service id, service dir). From --dir, else the map's node, else a folder of that name.
    With only a module path: the map node whose dir holds it, else the repo root."""
    if d is not None:
        d = _clean(d)
        return service or (Path(d).name if d != "." else root.name), d
    nodes = []
    f = lens_dir(root) / "arch.json"
    if f.exists():
        try:
            nodes = [n for n in json.loads(f.read_text()).get("nodes", []) if isinstance(n.get("dir"), str)]
        except ValueError:
            pass
    if service is not None:
        for n in nodes:
            if n["id"] == service:
                return service, _clean(n["dir"])
        if service == "." or (root / service).is_dir():
            return service, _clean(service)
        raise ValueError(f"unknown service {service!r}: run `lens map` first, or pass --dir")
    best = None
    for n in nodes:
        nd = _clean(n["dir"])
        if (nd == "." or path == nd or path.startswith(nd + "/")) and (best is None or len(nd) > len(best[1])):
            best = (n["id"], nd)
    return best or (root.name, ".")


def code_files(root: Path, sdir: str) -> list[str]:
    """Tracked and untracked (not ignored) code files under sdir; tests, vendored and generated paths left out."""
    out = git(root, "ls-files", "-z", "-co", "--exclude-standard", "--", "." if sdir == "." else sdir)
    files = []
    for f in sorted(set(out.split("\0"))):
        if f and Path(f).suffix in CODE_EXT and not SKIP_PATH.search(f):
            p = root / f
            try:
                if p.is_file() and p.stat().st_size <= MAX_BYTES:
                    files.append(f)
            except OSError:
                pass
    return files


def module_id(sdir: str, key: tuple) -> str:
    if not key:
        return sdir
    return "/".join(key) if sdir == "." else f"{sdir}/{'/'.join(key)}"


def partition(files: list[str], sdir: str) -> dict[str, str]:
    """file -> module id. The deepest folder level with at most MAX_MODULES folders, then folders with fewer
    than MIN_FILES code files folded into their parent. Files directly in sdir are the module sdir itself."""
    parts = {}
    for f in files:
        rel = f if sdir == "." else f[len(sdir) + 1:]
        parts[f] = tuple(rel.split("/")[:-1])
    depth, deepest = 1, max((len(p) for p in parts.values()), default=0)
    for d in range(1, deepest + 1):
        if len({p[:d] for p in parts.values()}) > MAX_MODULES:
            break
        depth = d
    key = {f: p[:depth] for f, p in parts.items()}
    changed = True
    while changed:
        changed = False
        count: dict[tuple, int] = {}
        for k in key.values():
            count[k] = count.get(k, 0) + 1
        small = [k for k, n in count.items() if k and n < MIN_FILES]
        if small:
            # The deepest small folders first, so a chain of thin folders folds one level at a time.
            top = max(len(k) for k in small)
            fold = {k for k in small if len(k) == top}
            for f, k in key.items():
                if k in fold:
                    key[f] = k[:-1]
            changed = True
    return {f: module_id(sdir, k) for f, k in key.items()}


def label(sdir: str, mid: str) -> str:
    if mid == sdir:
        return "(root)"
    return mid if sdir == "." else mid[len(sdir) + 1:]


MAX_JSON = 1_000_000  # the mod reads with readTextFile, capped at 1 MiB


def write(path: Path, data: dict, lists: tuple[str, ...]) -> None:
    """Write compact JSON; past MAX_JSON, halve the named lists (last first) and set truncated."""
    text = json.dumps(data, separators=(",", ":"))
    while len(text.encode()) > MAX_JSON:
        k = max(lists, key=lambda k: len(json.dumps(data[k])))
        data[k] = data[k][:len(data[k]) // 2]
        if "nodes" in data and k == "nodes":
            ids = {n["id"] for n in data["nodes"]}
            data["edges"] = [e for e in data["edges"] if e["from"] in ids and e["to"] in ids]
            data["outside"] = [o for o in data.get("outside", []) if o["from"] in ids]
        data["truncated"] = True
        text = json.dumps(data, separators=(",", ":"))
    path.write_text(text)


def read_source(root: Path, f: str):
    """(bytes, tree root node) for a code file, or (b"", None)."""
    from ..parse.functions import parser
    try:
        src = (root / f).read_bytes()
        return src, parser(CODE_EXT[Path(f).suffix]).parse(src).root_node
    except Exception:
        return b"", None
