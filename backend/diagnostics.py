"""Static checks on the already parsed source. Never import a project module."""

import re

WEB = {"js", "ts", "tsx"}
ZERO = re.compile(rb"0+(?:\.0*)?(?:[eE][+-]?\d+)?[fFdDlLnN]?")
NUMBERS = {
    "integer",
    "float",
    "number",
    "number_literal",
    "integer_literal",
    "decimal_integer_literal",
    "decimal_floating_point_literal",
    "int_literal",
    "float_literal",
    "real_literal",
    "decimal_literal",
    "float_value",
}


def findings(node, lang):
    kind = node.type
    field = node.child_by_field_name
    if kind in ("binary_expression", "binary_operator", "multiplicative_expression"):
        right = field("right")
        left = field("left")
        if right is None or left is None:
            return
        op = next((c.type for c in node.children if not c.is_named), "")
        if op in ("/", "//", "%"):
            while right.type == "parenthesized_expression" and right.named_child_count == 1:
                right = right.named_child(0)
            if right.type in NUMBERS and ZERO.fullmatch(right.text):
                yield (
                    right,
                    "zero",
                    "Zero divisor",
                    (
                        "The divisor is a literal zero. Check the intended denominator and any fallback for zero inputs."
                    ),
                )
        if (
            lang in WEB
            and op in ("==", "===", "!=", "!==")
            and any(c.type == "identifier" and c.text == b"NaN" for c in (left, right))
        ):
            yield (
                node,
                "nan",
                "Comparison with NaN",
                (
                    "Equality cannot identify the built-in NaN value. Consider Number.isNaN(value) or its negation."
                ),
            )
    elif lang == "py" and kind in ("default_parameter", "typed_default_parameter"):
        value = field("value")
        if value and value.type in ("list", "dictionary", "set"):
            yield (
                value,
                "shared",
                "Shared mutable default",
                (
                    "This default object is shared across calls. If each call needs its own object, default to None and create it inside the function."
                ),
            )
    elif kind in ("dictionary", "object") and lang in WEB | {"py"}:
        seen = {}
        for pair in node.named_children:
            key = pair.child_by_field_name("key")
            if (
                pair.type != "pair"
                or not key
                or key.type not in ("string", "integer", "number", "property_identifier")
            ):
                continue
            text = key.text
            if key.type == "string":
                if text[:1] not in (b"'", b'"') or b"\\" in text or text.startswith(text[:1] * 3):
                    continue
                text = text[1:-1]
            elif lang == "py":
                text = (key.type, text)
            if text in seen:
                yield (
                    key,
                    "duplicate",
                    "Duplicate key",
                    (
                        f"This key also occurs on line {seen[text]}. The later value replaces the earlier one. Check which key or value was intended."
                    ),
                )
            seen[text] = key.start_point.row + 1


def syntax_issue(root):
    # A malformed subtree can produce many follow-on errors. Show the first.
    node = root
    while not (node.is_error or node.is_missing):
        child = next((c for c in node.children if c.has_error), None)
        if child is None:
            break
        node = child
    message = "Missing " + node.type if node.is_missing else "Unexpected syntax"
    return (
        node,
        "syntax",
        "Possible syntax error",
        message
        + ". Check the surrounding lines. Tree-sitter may not recognize newer syntax or dialects.",
    )
