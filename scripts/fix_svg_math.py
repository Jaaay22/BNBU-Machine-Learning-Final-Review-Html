#!/usr/bin/env python3
"""Convert raw ASCII math (^ / _) in SVG <text> nodes and Canvas fillText() calls
into balanced SVG <tspan> superscripts/subscripts and clean Unicode math, fix
SVG text font-family inheritance, and widen tight boxes in Lec4 Fig 4-3.
"""
import glob
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

TOKEN_RE = re.compile(
    r"R\^\(\(D\+1\)×N\)"
    r"|ℝ\^\(U×V×D\)"
    r"|\^\(([^()]+)\)"
    r"|_\{([^}]+)\}"
    r"|([A-Za-zα-ωΑ-Ωδ∂θλμσΣφΦωπρ]'?)_([A-Za-z0-9]+)"
)


def typeset_svg_math(raw: str) -> str:
    if "^" not in raw and "_" not in raw:
        return raw

    tokens = []
    pos = 0
    for m in TOKEN_RE.finditer(raw):
        if m.start() > pos:
            tokens.append(("text", raw[pos : m.start()]))
        full = m.group(0)
        if full == "R^((D+1)×N)":
            tokens.append(("text", "R"))
            tokens.append(("sup", "(D+1)×N"))
        elif full == "ℝ^(U×V×D)":
            tokens.append(("text", "ℝ"))
            tokens.append(("sup", "U×V×D"))
        elif m.group(1) is not None:
            tokens.append(("sup", "(" + m.group(1) + ")"))
        elif m.group(2) is not None:
            tokens.append(("sub", m.group(2)))
        else:
            tokens.append(("text", m.group(3)))
            tokens.append(("sub", m.group(4)))
        pos = m.end()

    if pos < len(raw):
        tokens.append(("text", raw[pos:]))

    # Merge adjacent plain text tokens
    merged = []
    for kind, val in tokens:
        if kind == "text" and merged and merged[-1][0] == "text":
            merged[-1] = ("text", merged[-1][1] + val)
        else:
            merged.append((kind, val))

    out = []
    cur_dy = 0.0  # in parent em units
    for kind, val in merged:
        if kind == "sup":
            target = -0.3024  # -0.42em at 0.72em
            delta_child = (target - cur_dy) / 0.72
            out.append(f'<tspan font-size="0.72em" dy="{delta_child:.4g}em">{val}</tspan>')
            cur_dy = target
        elif kind == "sub":
            target = 0.216  # +0.30em at 0.72em
            delta_child = (target - cur_dy) / 0.72
            out.append(f'<tspan font-size="0.72em" dy="{delta_child:.4g}em">{val}</tspan>')
            cur_dy = target
        else:
            if abs(cur_dy) > 1e-6:
                reset_em = -cur_dy
                out.append(f'<tspan dy="{reset_em:.4g}em">{val}</tspan>')
                cur_dy = 0.0
            else:
                out.append(val)
    return "".join(out)


def main():
    files = sorted(glob.glob(os.path.join(ROOT, "Lec[2-8]_*.html"))) + [
        os.path.join(ROOT, "Assignments_Review_Guide.html"),
        os.path.join(ROOT, "Final_Crash_Review_Ecco2k.html"),
    ]

    svg_nodes_updated = 0
    for path in files:
        fname = os.path.basename(path)
        s = open(path, encoding="utf-8").read()

        # 1. Fix SVG text font-family inside #apple-skin
        old_css = ".svg-figure svg, .demo-stage canvas { background:#fdfaf5; border:1px solid rgba(60,50,30,0.10); border-radius:10px; }"
        new_css = old_css + "\n.svg-figure svg text { font-family:var(--font-ui); letter-spacing:0; }"
        if old_css in s and ".svg-figure svg text" not in s:
            s = s.replace(old_css, new_css, 1)

        # 2. Typeset raw formula <text> nodes inside <svg>...</svg>
        def process_svg(svg_match):
            nonlocal svg_nodes_updated
            svg = svg_match.group(0)

            def process_text(tm):
                nonlocal svg_nodes_updated
                attrs, inner = tm.group(1), tm.group(2)
                if "<tspan" in inner or ("^" not in inner and "_" not in inner):
                    return tm.group(0)
                new_inner = typeset_svg_math(inner)
                if new_inner != inner:
                    svg_nodes_updated += 1
                return f"<text{attrs}>{new_inner}</text>"

            return re.sub(r"<text([^>]*)>([\s\S]*?)</text>", process_text, svg)

        s = re.sub(r"<svg\b[\s\S]*?</svg>", process_svg, s)

        # 3. Widen tight boxes in Lec4 Fig 4-3
        if fname == "Lec4_Neural_Networks.html":
            repls = [
                (
                    '<rect x="258" y="64" width="194" height="106" rx="12"',
                    '<rect x="240" y="64" width="230" height="106" rx="12"',
                ),
                (
                    '<line x1="158" y1="98" x2="252" y2="98"',
                    '<line x1="158" y1="98" x2="234" y2="98"',
                ),
                (
                    '<line x1="452" y1="98" x2="546" y2="98"',
                    '<line x1="470" y1="98" x2="546" y2="98"',
                ),
                (
                    '<line x1="552" y1="146" x2="458" y2="146"',
                    '<line x1="552" y1="146" x2="476" y2="146"',
                ),
                (
                    '<line x1="258" y1="146" x2="164" y2="146"',
                    '<line x1="240" y1="146" x2="164" y2="146"',
                ),
                (
                    '<rect x="176" y="186" width="358" height="38" rx="9"',
                    '<rect x="135" y="186" width="440" height="38" rx="9"',
                ),
            ]
            for a, b in repls:
                assert a in s, f"Missing Lec4 Fig 4-3 anchor: {a}"
                s = s.replace(a, b, 1)

        # 4. Clean Canvas fillText raw ^ strings
        if fname == "Lec2_Statistical_Learning.html":
            s = s.replace("f(x)=λe^(-λx)", "f(x) = λ·exp(−λx)")
        elif fname == "Lec5_Deep_Learning.html":
            s = s.replace("α^(L-l)", "αᴸ⁻ˡ")
            s = s.replace("(f^k)", "(fᵏ)")
            s = s.replace("(f^k,", "(fᵏ,")
            s = s.replace("0.72^k", "0.72ᵏ")
        elif fname == "Lec7_Density_Estimation.html":
            s = s.replace("p(x^(n))", "p(x⁽ⁿ⁾)")
        elif fname == "Assignments_Review_Guide.html":
            s = s.replace("w = [-1, 1]^T", "w = [-1, 1]ᵀ")

        open(path, "w", encoding="utf-8").write(s)

    print(f"Typeset {svg_nodes_updated} SVG <text> nodes across {len(files)} files.")


if __name__ == "__main__":
    main()
