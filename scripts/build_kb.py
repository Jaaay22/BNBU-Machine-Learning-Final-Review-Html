#!/usr/bin/env python3
"""Build static course knowledge base assets/ml-kb.js from all 9 content HTML pages."""
import json
import os
import re
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "assets", "ml-kb.js")

PAGES = [
    ("Lec2_Statistical_Learning.html", "Lec 2 · Statistical Learning"),
    ("Lec3_Supervised_Learning.html", "Lec 3 · Supervised Learning"),
    ("Lec4_Neural_Networks.html", "Lec 4 · Neural Networks"),
    ("Lec5_Deep_Learning.html", "Lec 5 · Deep Learning"),
    ("Lec6_Clustering.html", "Lec 6 · Clustering"),
    ("Lec7_Density_Estimation.html", "Lec 7 · Density Estimation"),
    ("Lec8_Dimensionality_Reduction.html", "Lec 8 · Dimensionality Reduction"),
    ("Assignments_Review_Guide.html", "Assignments 1–5"),
    ("Final_Crash_Review_Ecco2k.html", "Final Crash Review"),
]

MAX_TEXT_CHARS = 1200
VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
}


class TopicCardParser(HTMLParser):
    """Extract all .topic-card blocks with title, slides, terms, and clean text."""

    def __init__(self, filename: str, course: str):
        super().__init__(convert_charrefs=True)
        self.filename = filename
        self.stem = os.path.splitext(filename)[0]
        self.course = course
        self.cards = []
        self._stack = []
        self._card = None
        self._skip_depth = 0
        self._in_header = False
        self._header_depth = 0
        self._in_title = False
        self._in_slide_badge = False
        self._in_doc_btn = False
        self._in_term = False

    def _has_class(self, attrs_dict, target):
        cls = attrs_dict.get("class", "")
        return target in cls.split()

    def handle_starttag(self, tag, attrs):
        attrs_dict = dict(attrs)
        if self._card is None:
            if tag in ("article", "section") and self._has_class(attrs_dict, "topic-card"):
                anchor = attrs_dict.get("id", "") or f"card-{len(self.cards) + 1}"
                slides_attr = attrs_dict.get("data-slides", "").strip()
                self._card = {
                    "id": f"{self.stem}#{anchor}",
                    "file": self.filename,
                    "anchor": anchor,
                    "course": self.course,
                    "title_parts": [],
                    "slides_list": [f"Slide {slides_attr}"] if slides_attr else [],
                    "terms": [],
                    "text_parts": [],
                    "tag_depth": 1,
                }
                self._skip_depth = 0
                self._in_header = False
                self._in_title = False
                self._in_slide_badge = False
                self._in_doc_btn = False
                self._in_term = False
            return

        # Inside a topic-card
        if tag in VOID_TAGS:
            if tag == "br" and self._skip_depth == 0:
                self._card["text_parts"].append(" ")
            return

        self._card["tag_depth"] += 1

        if self._skip_depth > 0:
            self._skip_depth += 1
            return

        if tag in ("script", "style", "svg", "canvas", "noscript"):
            self._skip_depth = 1
            return

        if tag == "button" and self._has_class(attrs_dict, "quiz-toggle"):
            self._skip_depth = 1
            return

        if self._has_class(attrs_dict, "topic-header"):
            self._in_header = True
            self._header_depth = 1
        elif self._in_header:
            self._header_depth += 1

        if self._in_header and tag in ("h2", "h3") and not self._card["title_parts"]:
            self._in_title = True

        if self._has_class(attrs_dict, "slide-badge"):
            self._in_slide_badge = True
            self._badge_buf = []

        if self._has_class(attrs_dict, "doc-btn"):
            self._in_doc_btn = True
            self._doc_buf = []

        if self._has_class(attrs_dict, "term"):
            self._in_term = True
            self._term_buf = []

        if tag in ("p", "li", "tr", "div", "h2", "h3", "h4", "pre", "blockquote"):
            self._card["text_parts"].append(" ")

    def handle_endtag(self, tag):
        if self._card is None:
            return

        if self._skip_depth > 0:
            self._skip_depth -= 1
            self._card["tag_depth"] -= 1
            if self._card["tag_depth"] == 0:
                self._finalize_card()
            return

        if self._in_title and tag in ("h2", "h3"):
            self._in_title = False

        if self._in_slide_badge and tag == "span":
            self._in_slide_badge = False
            val = re.sub(r"\s+", " ", "".join(self._badge_buf)).strip()
            if val and val not in self._card["slides_list"]:
                self._card["slides_list"].append(val)

        if self._in_doc_btn and tag == "button":
            self._in_doc_btn = False
            val = re.sub(r"\s+", " ", "".join(self._doc_buf)).strip()
            if val and val not in self._card["slides_list"]:
                self._card["slides_list"].append(val)

        if self._in_term and tag == "span":
            self._in_term = False
            val = re.sub(r"\s+", " ", "".join(self._term_buf)).strip()
            if val and val not in self._card["terms"]:
                self._card["terms"].append(val)

        if self._in_header:
            self._header_depth -= 1
            if self._header_depth <= 0:
                self._in_header = False

        if tag in ("p", "li", "tr", "div", "h2", "h3", "h4", "pre", "blockquote", "td", "th"):
            self._card["text_parts"].append(" ")

        self._card["tag_depth"] -= 1
        if self._card["tag_depth"] == 0:
            self._finalize_card()

    def handle_data(self, data):
        if self._card is None or self._skip_depth > 0:
            return
        if self._in_title:
            self._card["title_parts"].append(data)
        if self._in_slide_badge:
            self._badge_buf.append(data)
        if self._in_doc_btn:
            self._doc_buf.append(data)
        if self._in_term:
            self._term_buf.append(data)
        self._card["text_parts"].append(data)

    def _finalize_card(self):
        c = self._card
        self._card = None
        title = re.sub(r"\s+", " ", "".join(c["title_parts"])).strip()
        # Fallback if title wasn't inside .topic-header
        text = re.sub(r"\s+", " ", "".join(c["text_parts"])).strip()
        if not title:
            title = text[:60]
        # Clean slide badges
        slides_clean = []
        for s in c["slides_list"]:
            s_norm = s.replace("📽", "").strip()
            if s_norm and s_norm not in slides_clean:
                slides_clean.append(s_norm)
        slides = " · ".join(slides_clean[:3])
        if len(text) > MAX_TEXT_CHARS:
            text = text[:MAX_TEXT_CHARS].rstrip() + "…"
        self.cards.append({
            "id": c["id"],
            "file": c["file"],
            "anchor": c["anchor"],
            "course": c["course"],
            "title": title,
            "slides": slides,
            "terms": c["terms"][:18],
            "text": text,
        })


def main():
    chunks = []
    outline = []
    for filename, course in PAGES:
        path = os.path.join(ROOT, filename)
        html = open(path, encoding="utf-8").read()
        parser = TopicCardParser(filename, course)
        parser.feed(html)
        parser.close()
        chunks.extend(parser.cards)
        outline.append({
            "file": filename,
            "course": course,
            "topics": [
                {"anchor": x["anchor"], "title": x["title"], "slides": x["slides"]}
                for x in parser.cards
            ],
        })
        print(f"  {filename:38s} -> {len(parser.cards):2d} cards")

    payload = {
        "version": 1,
        "totalChunks": len(chunks),
        "outline": outline,
        "chunks": chunks,
    }
    js = "window.__ML_KB__ = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n"
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        f.write(js)
    size_kb = os.path.getsize(OUT_PATH) / 1024
    print(f"Built {OUT_PATH}: {len(chunks)} chunks, {size_kb:.1f} KB")


if __name__ == "__main__":
    main()
