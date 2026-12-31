import importlib
import posixpath as path
import re

import tree_sitter_javascript as js
import tree_sitter_python as py
import tree_sitter_typescript as ts
from tree_sitter import Language, Parser

from .diagnostics import findings, syntax_issue

langs = {
    k: Language(f())
    for k, f in dict(
        py=py.language, js=js.language, ts=ts.language_typescript, tsx=ts.language_tsx
    ).items()
}

for name in "java go rust c cpp c_sharp php ruby kotlin swift html css".split():
    module = importlib.import_module("tree_sitter_" + name)
    langs[name] = Language(module.language_php() if name == "php" else module.language())
extensions = dict(
    jsx="js",
    mjs="js",
    cjs="js",
    mts="ts",
    cts="ts",
    rs="rust",
    h="c",
    hpp="cpp",
    cc="cpp",
    cxx="cpp",
    cs="c_sharp",
    rb="ruby",
    kt="kotlin",
    kts="kotlin",
    htm="html",
)


def language(p):
    ext = p.rsplit(".", 1)[-1].lower()
    return extensions.get(ext, ext)


def supported(p):
    return (
        "." in path.basename(p)
        and language(p) in langs
        and not re.search(
            r"(^|/)(node_modules|dist|vendor|build|\.git|\.venv|\.deps|target|coverage|\.next|__pycache__)/|\.min\.(js|css)$|\.d\.ts$",
            p,
        )
    )


def analyze(files, known_paths=None):
    available = set(known_paths or files)
    result = []
    for p, s in files.items():
        if not supported(p) or len(s) > 150000 or not s.strip():
            continue
        ext = language(p)
        parser = Parser(langs.get(ext, langs["js"]))
        root = parser.parse(s.encode()).root_node
        stack = [root]
        issues = [syntax_issue(root)] if root.has_error else []
        floors = {}
        funcs = []
        symbols = []
        score = 1
        refs = set()
        for m in re.finditer(
            r"""(?m)^\s*(?:#\s*include\s*|require_relative\s*|@import\s*)["']([^"']+)""", s
        ):
            refs.add(path.normpath(path.join(path.dirname(p), m[1])))
        if ext == "html":
            for mod in re.findall(r"""(?:src|href)=["']([^"']+)""", s):
                refs.add(path.normpath(path.join(path.dirname(p), mod)))
        if ext in ("java", "kotlin"):
            for mod in re.findall(r"(?m)^\s*import\s+([\w.]+)", s):
                suffix = mod.replace(".", "/")
                refs.update(k for k in available if path.splitext(k)[0].endswith(suffix))
        if ext == "rust":
            for mod in re.findall(r"\bmod\s+(\w+)\s*;", s):
                refs.add(path.join(path.dirname(p), mod + ".rs"))
        while stack:
            n = stack.pop()
            stack.extend(reversed(n.named_children))
            if not root.has_error and len(issues) < 100:
                for issue in findings(n, ext):
                    issues.append(issue)
                    if len(issues) >= 100:
                        break
            if n.type in (
                "function_definition",
                "function_declaration",
                "arrow_function",
                "method_definition",
                "function_expression",
                "generator_function_declaration",
                "method_declaration",
                "constructor_declaration",
                "function_item",
                "method",
                "singleton_method",
                "local_function_statement",
                "lambda_expression",
                "anonymous_function",
            ):
                floors[n.id] = len(funcs)
                funcs.append(n.start_point.row + 1)
                name = n.child_by_field_name("name") or n.child_by_field_name("declarator")
                if not name and n.parent and n.parent.type in ("variable_declarator", "pair"):
                    name = n.parent.child_by_field_name("name") or n.parent.child_by_field_name(
                        "key"
                    )
                symbols.append(name.text.decode().split("(")[0][:80] if name else "Anonymous")
            if n.type in (
                "if_statement",
                "elif_clause",
                "for_statement",
                "for_in_statement",
                "while_statement",
                "catch_clause",
                "except_clause",
                "switch_case",
                "ternary_expression",
                "conditional_expression",
                "boolean_operator",
                "if_expression",
                "if",
                "unless",
                "while",
                "for",
                "match_arm",
                "for_expression",
                "while_expression",
            ):
                score += 1
            if n.type == "binary_expression" and any(
                c.type in ("&&", "||", "??") for c in n.children
            ):
                score += 1
            if ext == "py" and n.type in ("import_statement", "import_from_statement"):
                names = n.children_by_field_name("name")

                def module_name(item):
                    alias = item.child_by_field_name("name")
                    return (alias or item).text.decode().replace(".", "/")

                if n.type == "import_statement":
                    modules = [module_name(item) for item in names]
                else:
                    base = n.child_by_field_name("module_name")
                    if not base:
                        continue
                    mod = base.text.decode()
                    dots = len(mod) - len(mod.lstrip("."))
                    stem = "../" * max(0, dots - 1) + mod[dots:].replace(".", "/")
                    modules = [stem] + [path.join(stem, module_name(item)) for item in names]
                for module in modules:
                    refs.update([path.normpath(path.join(path.dirname(p), module)), module])
            elif n.type in ("import_statement", "export_statement", "call_expression") and ext in (
                "js",
                "ts",
                "tsx",
            ):
                src = n.child_by_field_name("source")
                if (
                    n.type == "call_expression"
                    and n.child_by_field_name("function")
                    and n.child_by_field_name("arguments")
                    and n.child_by_field_name("function").text in (b"require", b"import")
                ):
                    src = next(
                        (
                            c
                            for c in n.child_by_field_name("arguments").named_children
                            if c.type == "string"
                        ),
                        None,
                    )
                if src:
                    mod = src.text.decode()[1:-1]
                    if mod.startswith("."):
                        refs.add(path.normpath(path.join(path.dirname(p), mod)))
        deps = set()
        for r in refs:
            for k in [r] + [
                b + "." + e
                for b in (r, r + "/index", r + "/__init__", path.splitext(r)[0])
                for e in ("ts", "tsx", "js", "jsx", "py", "mjs", "cjs", "rb", "css", "mts", "cts")
            ]:
                if k in available:
                    if k != p:
                        deps.add(k)
                    break
        bugs = []
        for node, rule, title, detail in issues:
            owner = node
            while owner and owner.id not in floors:
                owner = owner.parent
            floor = floors[owner.id] if owner else -1
            bugs.append(
                dict(
                    rule=rule,
                    title=title,
                    detail=detail,
                    floor=floor,
                    line=node.start_point.row + 1,
                )
            )
        result.append(
            dict(
                path=p,
                language=ext,
                symbols=symbols,
                source=s,
                lines=len(s.splitlines()),
                functions=funcs,
                score=score,
                deps=sorted(deps),
                bugs=bugs,
            )
        )
        if len(result) >= 1000:
            break
    kept = available if known_paths else {f["path"] for f in result}
    for f in result:
        f["deps"] = [k for k in f["deps"] if k in kept]
    if not result:
        raise ValueError("No supported source files found.")
    return result
