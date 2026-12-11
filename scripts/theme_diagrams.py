#!/usr/bin/env python3
"""Harmonize all SVG and Canvas lab palettes across the 9 content HTML pages
to match the warm parchment / burgundy / sage / slate-indigo / bronze / terracotta theme.
Only modifies <svg>...</svg> blocks, Canvas <script>...</script> blocks, and the
.svg-figure svg / .demo-stage canvas container background rule inside #apple-skin.
"""
import glob
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

HEX_MAP = {
    # Neutrals (cool slate -> warm parchment/charcoal)
    "#f8fafc": "#f7f2ea",
    "#fafbfd": "#f7f2ea",
    "#f1f5f9": "#f7f2ea",
    "#eef2f6": "#f7f2ea",
    "#e2e8f0": "#e6ddd0",
    "#cbd5e1": "#d5c8b6",
    "#94a3b8": "#9e9084",
    "#64748b": "#6e6259",
    "#475569": "#4a403a",
    "#334155": "#4a403a",
    "#0f172a": "#25201f",
    "#1e293b": "#25201f",
    # Primary Blues -> Theme Burgundy
    "#1e3a8a": "#5c1f2e",
    "#1e40af": "#5c1f2e",
    "#3730a3": "#5c1f2e",
    "#2563eb": "#7a2f3f",
    "#1d4ed8": "#7a2f3f",
    "#4f46e5": "#7a2f3f",
    "#3b82f6": "#964154",
    "#0284c7": "#964154",
    "#0369a1": "#964154",
    "#93c5fd": "#d9b5be",
    "#bfdbfe": "#d9b5be",
    "#dbeafe": "#f0dfe3",
    "#e0e7ff": "#f0dfe3",
    "#eff6ff": "#f8f0f2",
    # Emerald Greens -> Muted Academic Sage
    "#065f46": "#245445",
    "#047857": "#245445",
    "#059669": "#347560",
    "#10b981": "#347560",
    "#16a34a": "#347560",
    "#6ee7b7": "#9cc2b4",
    "#86efac": "#9cc2b4",
    "#d1fae5": "#e5efe9",
    "#dcfce7": "#e5efe9",
    "#ecfdf5": "#f1f6f3",
    "#f0fdf4": "#f1f6f3",
    # Bright Purples -> Muted Slate Indigo
    "#5b21b6": "#394769",
    "#6d28d9": "#394769",
    "#7c3aed": "#4e608a",
    "#ddd6fe": "#e5eaf2",
    "#ede9fe": "#e5eaf2",
    "#f5f3ff": "#f2f4f8",
    "#f3e8ff": "#f2f4f8",
    # Bright Oranges / Ambers -> Theme Bronze / Ochre
    "#9a3412": "#6e4410",
    "#92400e": "#6e4410",
    "#c2410c": "#8a5614",
    "#b45309": "#8a5614",
    "#ea580c": "#8a5614",
    "#d97706": "#8a5614",
    "#f97316": "#8a5614",
    "#f59e0b": "#a87024",
    "#fdba74": "#dfc296",
    "#fed7aa": "#dfc296",
    "#ffedd5": "#f6eee0",
    "#fef3c7": "#f6eee0",
    "#fff7ed": "#f6eee0",
    # Bright Reds / Pinks -> Warm Terracotta
    "#7f1d1d": "#963424",
    "#991b1b": "#963424",
    "#b91c1c": "#963424",
    "#dc2626": "#b84733",
    "#ef4444": "#b84733",
    "#e11d48": "#b84733",
    "#db2777": "#b84733",
    "#fca5a5": "#dca093",
    "#fee2e2": "#f7e8e4",
    "#fef2f2": "#f7e8e4",
    # Cyan -> Muted Teal
    "#0891b2": "#3d6e75",
}

RGBA_MAP = {
    (148, 163, 184): "rgba(158, 144, 132",
    (241, 245, 249): "rgba(247, 242, 234",
    (37, 99, 235): "rgba(122, 47, 63",
    (2, 132, 199): "rgba(150, 65, 84",
    (56, 189, 248): "rgba(150, 65, 84",
    (147, 197, 253): "rgba(217, 181, 190",
    (5, 150, 105): "rgba(52, 117, 96",
    (16, 185, 129): "rgba(52, 117, 96",
    (124, 58, 237): "rgba(78, 96, 138",
    (234, 88, 12): "rgba(138, 86, 20",
    (217, 119, 6): "rgba(138, 86, 20",
    (220, 38, 38): "rgba(184, 71, 51",
    (239, 68, 68): "rgba(184, 71, 51",
    (225, 29, 72): "rgba(184, 71, 51",
    (219, 39, 119): "rgba(184, 71, 51",
    (244, 63, 94): "rgba(184, 71, 51",
    (8, 145, 178): "rgba(61, 110, 117",
    (254, 226, 226): "rgba(247, 232, 228",
    (250, 204, 21): "rgba(168, 112, 36",
}

HEX_RE = re.compile(r"#[0-9a-fA-F]{6}\b")
RGBA_RE = re.compile(r"rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)")


def remap_colors(block: str):
    count = 0

    def repl_hex(m):
        nonlocal count
        orig = m.group(0)
        mapped = HEX_MAP.get(orig.lower())
        if mapped:
            count += 1
            return mapped
        return orig

    def repl_rgba(m):
        nonlocal count
        key = (int(m.group(1)), int(m.group(2)), int(m.group(3)))
        mapped = RGBA_MAP.get(key)
        if mapped:
            count += 1
            return mapped
        return m.group(0)

    out = HEX_RE.sub(repl_hex, block)
    out = RGBA_RE.sub(repl_rgba, out)
    return out, count


def main():
    files = sorted(glob.glob(os.path.join(ROOT, "Lec[2-8]_*.html"))) + [
        os.path.join(ROOT, "Assignments_Review_Guide.html"),
        os.path.join(ROOT, "Final_Crash_Review_Ecco2k.html"),
    ]
    total_repl = 0
    for path in files:
        s = open(path, encoding="utf-8").read()
        file_repl = 0

        # 1. Warm parchment diagram surface in #apple-skin
        old_bg = ".svg-figure svg, .demo-stage canvas { background:#ffffff; border-radius:10px; }"
        new_bg = ".svg-figure svg, .demo-stage canvas { background:#fdfaf5; border:1px solid rgba(60,50,30,0.10); border-radius:10px; }"
        if old_bg in s:
            s = s.replace(old_bg, new_bg, 1)

        # 2. Remap <svg>...</svg> blocks
        def repl_svg(m):
            nonlocal file_repl
            out, n = remap_colors(m.group(0))
            file_repl += n
            return out

        s = re.sub(r"<svg\b[\s\S]*?</svg>", repl_svg, s)

        # 3. Remap Canvas <script>...</script> blocks
        def repl_script(m):
            nonlocal file_repl
            full = m.group(0)
            if "getContext" in full or "strokeStyle" in full or "fillStyle" in full:
                out, n = remap_colors(full)
                file_repl += n
                return out
            return full

        s = re.sub(r"<script(?:\s[^>]*)?>[\s\S]*?</script>", repl_script, s)

        open(path, "w", encoding="utf-8").write(s)
        total_repl += file_repl
        print(f"  {os.path.basename(path):38s} -> {file_repl:4d} color replacements")

    print(f"Total diagram color replacements: {total_repl}")


if __name__ == "__main__":
    main()
