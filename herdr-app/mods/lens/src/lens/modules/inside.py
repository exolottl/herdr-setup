"""Build one module's insides (modules/<slug>.module.json): its classes and functions, the calls between them,
and its calls out to other modules of the same service. Same node and edge shape as diff.json."""
from __future__ import annotations

import time
from pathlib import Path

from ..parse.functions import CODE_EXT, STOP, functions
from ..parse.search import find_files_with_words
from ..repo import git
from .layout import _clean, code_files, partition, read_source, service_dir

MAX_NODES, MAX_DEFS = 2000, 3


def _wanted(name: str) -> bool:
    return name not in STOP and len(name) > 2


def build_module(root: Path, path: str, service: str | None = None, d: str | None = None) -> dict:
    path = _clean(path)
    sid, sdir = service_dir(root, service, d, path)
    files = code_files(root, sdir)
    mod_of = partition(files, sdir)
    mine = [f for f in files if mod_of[f] == path]
    if not mine:  # not a module of the split (an arbitrary folder): everything under it
        mine = [f for f in files if path == "." or f.startswith(path + "/")]
        own = set(mine)
        mod_of = {f: (path if f in own else m) for f, m in mod_of.items()}
    nodes: list[dict] = []
    fns: list[tuple[dict, dict]] = []
    for f in mine:
        src, tree = read_source(root, f)
        if tree is None:
            continue
        for fn in functions(src, CODE_EXT[Path(f).suffix], calls=True, classes=True, root=tree):
            n = {"id": f"{f}#{fn['qual']}", "name": fn["name"], "qual": fn["qual"], "kind": fn["kind"], "file": f,
                 "line": fn["start"], "end": fn["end"], "group": f, "exported": fn["exported"]}
            nodes.append(n)
            fns.append((n, fn))
    truncated = len(nodes) > MAX_NODES
    fns = fns[:MAX_NODES]
    nodes = [n for n, _ in fns]

    index: dict[str, list[dict]] = {}
    for n, _ in fns:
        index.setdefault(n["name"], []).append(n)
    edges: set = set()
    unresolved: set = set()
    for n, fn in fns:
        for name in fn["calls"]:
            if not _wanted(name):
                continue
            ds = index.get(name)
            if not ds:
                unresolved.add(name)
                continue
            same = [x for x in ds if x["file"] == n["file"]]
            ds = same or ds
            if len(ds) > MAX_DEFS:  # defined in too many places to say which (as in lens diff)
                continue
            for x in ds:
                if x["id"] != n["id"]:
                    edges.add((n["id"], x["id"]))

    # Calls out: names this module calls but doesn't define, found defined in another module of the service.
    outside = []
    if unresolved:
        own, svc = set(mine), set(files)
        defs: dict[str, list[str]] = {}
        names = sorted(unresolved)[:2000]
        for f in find_files_with_words(root, names):
            if f in own or f not in svc:
                continue
            src, tree = read_source(root, f)
            if tree is None:
                continue
            for fn in functions(src, CODE_EXT[Path(f).suffix], calls=False, classes=True, root=tree):
                if fn["name"] in unresolved:
                    defs.setdefault(fn["name"], []).append(mod_of[f])
        for n, fn in fns:
            for name, count in sorted(fn["callsites"].items()):
                ms = defs.get(name)
                if not ms or len(ms) > MAX_DEFS:
                    continue
                for m in sorted(set(ms)):
                    outside.append({"from": n["id"], "module": m, "name": name, "count": count})

    return {
        "version": 1, "path": path, "service": sid,
        "commit": git(root, "rev-parse", "--short", "HEAD").strip(),
        "built": time.strftime("%Y-%m-%dT%H:%M:%S"), "truncated": truncated,
        "nodes": nodes, "edges": [{"from": a, "to": b, "kind": "call"} for a, b in sorted(edges)], "outside": outside,
    }
