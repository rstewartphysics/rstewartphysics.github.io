#!/usr/bin/env python3
"""Mac only: read a lesson deck's answers out of its PowerPoint, and empty the answer slides in the PDF.

    python3 extract.py <course>.json          (needs the PowerPoints and the old -answers.pdf copies)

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
from pptx import Presentation

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
SITE = "https://mrstewartphysics.co.uk"
PT = 12700
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
TITLE = re.compile(r"(?i)^answers?:|^task \d+\w* — (some )?answers|marking instructions$|^how it.?s marked|^model answer")
TEAL, CREAM = (0, .39, .42), (.969, .957, .929)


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
        items.append({"n": num[0].text_frame.text.strip() if num else "", "a": text(p.text_frame)})
    return items


def answers(path):
    out = []
    for n, sl in enumerate(Presentation(path).slides, 1):
        head = next((x for x in sl.shapes if x.name == "CHROME title"), None)
        title = head.text_frame.text.strip() if head is not None else ""
        marked = [x for x in sl.shapes if x.name.startswith("ANSWER")]
        d = {"slide": n, "title": title or "Multiple choice", "empty": bool(TITLE.search(title))}
        if marked:
            pic = [x for x in marked if not x.has_text_frame]
            d["items"] = pills(sl, [x for x in marked if x.has_text_frame and has_text(x)])
            if pic:
                d["crop"] = box(pic[0])
            assert d["items"] or pic, (path, n, "empty pills")
        elif d["empty"]:
            pics = [x for x in sl.shapes if x.shape_type == 13 and not x.name.startswith("CUE")]
            rows = None if pics else table(sl)
            if rows:
                d["rows"] = rows
            else:
                body = [x for x in sl.shapes if x.name.startswith("TextBox") and has_text(x)]
                body.sort(key=lambda x: (round(box(x)[1] / 12), box(x)[0]))
                if pics:
                    panels = [x for x in sl.shapes if x.name.startswith("Rounded") and any(
                        box(x)[0] <= box(p)[0] + 1 and box(x)[1] <= box(p)[1] + 1
                        and box(x)[0] + box(x)[2] >= box(p)[0] + box(p)[2] - 1 for p in pics)]
                    b = [box(x) for x in panels]
                    x0, y0 = min(v[0] for v in b), min(v[1] for v in b)
                    d["crop"] = (x0, y0, max(v[0] + v[2] for v in b) - x0, max(v[1] + v[3] for v in b) - y0)
                    body = [x for x in body if not any(v[0] <= box(x)[0] < v[0] + v[2] and v[1] <= box(x)[1] < v[1] + v[3] for v in b)]
                d["text"] = [text(x.text_frame) for x in body]
        else:
            continue
        out.append(d)
    return out


def empty(pdf, page_url, found, numbered):
    """Take the content off the answer slides (really removed, not covered) and add the link."""
    d = fitz.open(pdf)
    for a in (x for x in found if x["empty"]):
        p = d[a["slide"] - 1]
        top = 138 if numbered else 84  # the older decks have a subtitle and a printed slide number
        p.add_redact_annot(fitz.Rect(0, top, 961, 500 if numbered else 541))
        p.add_redact_annot(fitz.Rect(690, 0, 961, 79))
        p.apply_redactions(images=1, graphics=2, text=0)
        p.draw_rect(p.rect, color=None, fill=CREAM, overlay=False)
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


def main():
    course = json.load(open(os.path.join(HERE, "decks", sys.argv[1]), encoding="utf-8"))
    for deck in course["decks"]:
        base = os.path.join(ROOT, course["slides"].strip("/"), deck["deck"])
        if not os.path.exists(base + "-answers.pdf"):
            print("already converted", deck["deck"])
            continue
        src = os.path.expanduser(os.path.join(course["sources"], deck["source"]))
        found = answers(src)
        old = fitz.open(base + "-answers.pdf")
        prs = Presentation(src)
        assert len(old) == len(prs.slides), (deck["deck"], len(old), len(prs.slides))
        for a in found:
            if "crop" in a:
                x, y, w, h = a.pop("crop")
                a["img"] = f'{course["figures"]}{deck["deck"]}-s{a["slide"]}.png'
                a["alt"] = deck["alt"][str(a["slide"])]
                px = old[a["slide"] - 1].get_pixmap(matrix=fitz.Matrix(1.8, 1.8), clip=fitz.Rect(x, y, x + w, y + h))
                a["w"], a["h"] = px.width, px.height
                os.makedirs(os.path.dirname(ROOT + a["img"]), exist_ok=True)
                px.save(ROOT + a["img"])
        numbered = any(x.name == "CHROME number" for s in prs.slides for x in s.shapes)
        empty(base + ".pdf", f'{course["slides"]}{deck["deck"]}-answers.html', found, numbered)
        out = {k: deck[k] for k in ("deck", "n", "name", "back")}
        out.update(slides=len(old), answers=found)
        with open(os.path.join(HERE, "src", deck["deck"] + ".json"), "w", encoding="utf-8") as f:
            json.dump(out, f, indent=1, ensure_ascii=False)
            f.write("\n")
        old.close()
        os.remove(base + "-answers.pdf")
        print(deck["deck"], len(found), "answer slides,", sum(a["empty"] for a in found), "emptied")


if __name__ == "__main__":
    main()
