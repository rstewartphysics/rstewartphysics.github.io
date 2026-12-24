#!/usr/bin/env python3
"""Mac only: read a lesson deck's answers out of its PowerPoint, and empty the answer slides in the PDF.

    python3 extract.py <course>          (needs the PowerPoints and the old -answers.pdf copies)

For every deck in decks/<course>.json it writes src/<deck>.json and the figure crops, then rewrites the
deck PDF: a slide titled Answers / Marking keeps its place and title, loses its content, and links to
that slide's answers on the web page.  build.py turns src/ into the pages.  Answers are copied, never
retyped; only picture descriptions (alt) are written by hand, in decks/<course>.json.
"""
import html
import json
import os
import re
import sys

import fitz
from PIL import Image
from pptx import Presentation

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
SITE = "https://mrstewartphysics.co.uk"
PT = 12700
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
TEAL = (0, .39, .42)


def box(x):
    return x.left / PT, x.top / PT, x.width / PT, x.height / PT


def text(tf):
    out = []
    for p in tf.paragraphs:
        h = ""
        for r in p.runs:
            t = html.escape(r.text, quote=False)
            pr = r._r.find(A + "rPr")
            base = int(pr.get("baseline") or 0) if pr is not None else 0
            t = f"<sub>{t}</sub>" if base < 0 else f"<sup>{t}</sup>" if base > 0 else t
            if r.font.bold:
                t = f"<strong>{t}</strong>"
            if (r.font.name or "") in ("Cambria Math", "Times New Roman", "Cambria"):
                t = f'<span class="eq">{t}</span>'
            h += t
        out.append(h.strip())
    return re.sub(r'</span><span class="eq">|</strong><strong>', "", "<br>".join(x for x in out if x))


def has_text(x):
    return x.has_text_frame and x.text_frame.text.strip()


def table(sl):
    """Rows of a table drawn as rectangles, with the words in the cell or in a text box over it."""
    cells = [x for x in sl.shapes if x.name.startswith("TABLE cell")]
    if not cells:  # the older decks (L2-L5) name them Rectangle n
        cells = [x for x in sl.shapes if x.name.startswith("Rectangle") and box(x)[3] > 20 and box(x)[2] < 900]
    if len(cells) < 2:
        return None
    words = [x for x in sl.shapes if has_text(x) and not x.name.startswith(("TABLE", "CHROME", "Rectangle", "Rounded"))]
    ys, xs = sorted({round(box(c)[1]) for c in cells}), sorted({round(box(c)[0]) for c in cells})
    rows, used = [], set()
    for y in ys:
        row = []
        for x0 in xs:
            c = next((c for c in cells if round(box(c)[1]) == y and round(box(c)[0]) == x0), None)
            if c is None:
                row.append("")
                continue
            l, t, w, h = box(c)
            inside = [q for q in words if l - 2 <= box(q)[0] + 3 < l + w and t - 2 <= box(q)[1] + 4 < t + h]
            inside.sort(key=lambda q: box(q)[1])
            used |= {q.shape_id for q in inside}
            own = text(c.text_frame) if has_text(c) else ""
            row.append("<br>".join([own] * bool(own) + [text(q.text_frame) for q in inside]))
        rows.append(row)
    lost = [q.text_frame.text for q in words if q.shape_id not in used]
    assert not lost, f"text outside the table: {lost}"
    return rows


def pills(sl, shapes):
    items = []
    for p in sorted(shapes, key=lambda p: (round(box(p)[1] / 12), box(p)[0])):
        l, t, w, h = box(p)
        num = [o for o in sl.shapes if o.name.startswith("Oval") and has_text(o) and abs(box(o)[1] + box(o)[3] / 2 - t - h / 2) < 30]
        num.sort(key=lambda o: abs(box(o)[0] - l) if box(o)[0] <= l else 9999)
        items.append({"n": num[0].text_frame.text.strip() if num else "", "a": text(p.text_frame)})
    return items


def listable(items):
    """True when the answers make sense as a list on their own, away from the slide."""
    ns = [i["n"] for i in items]
    return len(items) == 1 or (all(ns) and len(set(ns)) == len(ns)) or all(re.sub("<[^>]+>", "", i["a"]).startswith("Step") for i in items)


def head_foot(sl):
    """Where the slide's own content starts and stops, and the badge or cue icon beside its title."""
    top = max([box(x)[1] + box(x)[3] for x in sl.shapes if x.name in ("CHROME title", "CHROME subtitle")] or [84])
    foot = [box(x)[1] for x in sl.shapes if x.name in ("CHROME footer", "CHROME number")]
    side = [box(x) for x in sl.shapes if not x.name.startswith("CHROME") and box(x)[0] > 600 and box(x)[1] + box(x)[3] < top + 6 and box(x)[2] < 330]
    return top, min(foot or [541]), side


def content_box(sl):
    top, foot, _ = head_foot(sl)
    b = [box(x) for x in sl.shapes if not x.name.startswith(("CHROME", "CUE")) and box(x)[1] >= top - 12 and box(x)[1] < foot - 4 and not (box(x)[2] > 940 and box(x)[3] > 400)]
    x0, y0 = max(0, min(v[0] for v in b) - 4), max(0, min(v[1] for v in b) - 4)
    return x0, y0, min(960, max(v[0] + v[2] for v in b) + 4) - x0, min(foot, max(v[1] + v[3] for v in b) + 4) - y0


def words(sl):
    """Every word on the slide below its title, in reading order: the description of a whole-slide picture."""
    top, foot, _ = head_foot(sl)
    b = [x for x in sl.shapes if has_text(x) and "………" not in x.text_frame.text and not x.name.startswith("CHROME") and top - 12 <= box(x)[1] < foot - 4]
    b.sort(key=lambda x: (round(box(x)[1] / 14), box(x)[0]))
    return ". ".join(re.sub(r"\s+", " ", x.text_frame.text).strip().rstrip(".") for x in b)


def answers(slides, empty):
    """One entry per slide that holds an answer. `empty` is the list of answer slides (1-based)."""
    out = []
    for n, sl in enumerate(slides, 1):
        head = next((x for x in sl.shapes if x.name == "CHROME title"), None)
        title = re.sub(r"\s+", " ", head.text_frame.text).strip() if head is not None else ""
        marked = [x for x in sl.shapes if x.name.startswith("ANSWER")]
        if not marked and n not in empty:
            continue
        d = {"slide": n, "title": title or "Multiple choice", "empty": n in empty}
        out.append(d)
        pic = [x for x in marked if not x.has_text_frame]
        its = pills(sl, [x for x in marked if x.has_text_frame and has_text(x)])
        if its and not pic and listable(its):
            d["items"] = its
            continue
        big = [x for x in (pic or [x for x in sl.shapes if x.shape_type == 13 and not x.name.startswith("CUE")]) if box(x)[2] > 450]
        loose = [x for x in sl.shapes if x.name.startswith("TextBox") and has_text(x) and box(x)[1] > head_foot(sl)[0]]
        if len(pic) == 1 and " MI" in pic[0].name:
            d["crop"], d["kind"] = box(pic[0]), "mi"
            if its:
                d["items"] = its
            continue
        if not marked:
            try:
                rows = None if any(x.shape_type == 13 and not x.name.startswith("CUE") for x in sl.shapes) else table(sl)
            except AssertionError:  # words outside the table: show the slide as it is
                rows = None
            if rows:
                d["rows"] = rows
                continue
            if len(big) == 1 and not loose:
                d["crop"], d["kind"] = box(big[0]), "mi"
                continue
        d["crop"], d["kind"], d["alt"] = content_box(sl), "slide", words(sl)
    return out


def visible_slides(s, pages):
    """The slides the PDF shows: hidden ones are in some exports and not in others."""
    return s if len(s) == pages else [x for x in s if x._element.get("show") != "0"]


def empty(pdf, page_url, found, slides):
    """Take the content off the answer slides (really removed, not covered) and add the link."""
    d = fitz.open(pdf)
    numbered = any(x.name == "CHROME number" for s in slides for x in s.shapes)
    for a in (x for x in found if x["empty"]):
        p = d[a["slide"] - 1]
        top, foot, side = head_foot(slides[a["slide"] - 1])
        px = p.get_pixmap(dpi=20).pixel(1, 1)
        p.add_redact_annot(fitz.Rect(0, top + 1, p.rect.width, foot))
        t = next((box(x) for x in slides[a["slide"] - 1].shapes if x.name == "CHROME title"), None)
        if t and t[2] < 330:  # a tall narrow title: the content starts beside it, not below
            p.add_redact_annot(fitz.Rect(t[0] + t[2] + 2, 0, p.rect.width, top + 2))
        for x, y, w, h in side:
            p.add_redact_annot(fitz.Rect(x - 1, y - 1, x + w + 1, y + h + 1))
        p.apply_redactions(images=1, graphics=2, text=0)
        p.draw_rect(p.rect, color=None, fill=[v / 255 for v in px[:3]], overlay=False)
        r = fitz.Rect(330, 240, 630, 300)
        p.draw_rect(r, color=TEAL, fill=(1, 1, 1), width=1.5, radius=.4)
        assert 0 <= p.insert_textbox(fitz.Rect(330, 256, 630, 300), "Answers: web page", fontsize=22, fontname="hebo", color=TEAL, align=1)
        p.insert_link({"kind": fitz.LINK_URI, "from": r, "uri": f"{SITE}{page_url}#s{a['slide']}"})
    if not numbered:
        for i, p in enumerate(d, 1):
            p.insert_text(fitz.Point(946 - fitz.get_text_length(str(i), fontsize=12), 531), str(i), fontsize=12, color=(.4, .4, .4))
    d.save(pdf + ".new", garbage=3, deflate=True)
    d.close()
    os.replace(pdf + ".new", pdf)


def save_crop(page, rect, path):
    """The slide's own pixels, in as few colours as they need (a table of black text needs 24)."""
    x, y, w, h = rect
    px = page.get_pixmap(matrix=fitz.Matrix(1.8, 1.8), clip=fitz.Rect(x, y, x + w, y + h))
    im = Image.frombytes("RGB", (px.width, px.height), px.samples)
    im.quantize(64, method=Image.MEDIANCUT, dither=Image.NONE).save(path, optimize=True)
    return px.width, px.height


def main():
    name = sys.argv[1]
    course = json.load(open(os.path.join(HERE, "decks", name + ".json"), encoding="utf-8"))
    for deck in course["decks"]:
        folder = deck.get("slides", course["slides"])
        base = os.path.join(ROOT, folder.strip("/"), deck["deck"])
        if not os.path.exists(base + "-answers.pdf"):
            continue
        old = fitz.open(base + "-answers.pdf")
        prs = Presentation(os.path.expanduser(os.path.join(course["sources"], deck["source"])))
        slides = [s for i, s in enumerate(prs.slides, 1) if i not in deck.get("drop", [])]
        slides = visible_slides(slides, len(old))
        assert len(old) == len(slides), (deck["deck"], len(old), len(slides))
        found = answers(slides, set(deck["empty"]))
        os.makedirs(ROOT + course["figures"], exist_ok=True)
        for a in found:
            if "crop" not in a:
                continue
            a["img"] = f'{course["figures"]}{deck["deck"]}-s{a["slide"]}.png'
            given = deck["alt"].get(str(a["slide"]))
            if a["kind"] == "mi":
                if not given:
                    sys.exit(f'{deck["deck"]} slide {a["slide"]}: write its description')
                q = re.sub(r"^(Marking|How it.s marked)( Instructions)?(:| —) *", "", a["title"])
                lead = "" if given.startswith(("Marking", "A real")) else f"Marking instructions, {q}. "
                a["alt"] = lead + given
            elif given:
                a["alt"] = given
            a["w"], a["h"] = save_crop(old[a["slide"] - 1], a.pop("crop"), ROOT + a["img"])
        empty(base + ".pdf", f'{folder}{deck["deck"]}-answers.html', found, slides)
        out = {"course": name, **{k: deck[k] for k in ("deck", "name", "sub", "unit", "back", "slides") if k in deck}}
        out.update(pages=len(old), answers=found)
        with open(os.path.join(HERE, "src", deck["deck"] + ".json"), "w", encoding="utf-8") as f:
            json.dump(out, f, indent=1, ensure_ascii=False)
            f.write("\n")
        old.close()
        os.remove(base + "-answers.pdf")
        print(deck["deck"], len(found), "answer slides,", sum(a["empty"] for a in found), "emptied")


if __name__ == "__main__":
    main()
