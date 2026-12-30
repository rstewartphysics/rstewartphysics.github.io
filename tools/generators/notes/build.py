"""Notes pages: one per lesson, in place of the deck PDF (teacher, 24 Dec 2026).

    python3 tools/generators/notes/build.py                every src/*.json
    python3 tools/generators/notes/build.py s3-space-l2    one page

A notes page keeps the teaching (learning intention, success criteria, copied notes, key diagrams,
equations, one example per skill) and the deck's questions, each opening to its answer (teacher,
24 Dec 2026). Wording is the deck's. What the lesson's practice page holds is not repeated. Never edit the page. Standard library only (CI re-runs it).

"deck" is the old PDF's address. Every deck named here goes into _data/notes-pages.json (old address to
notes page), which 404.html, the Lessons and practice generators and the unit hubs read, so a new
spec re-points every link by itself. A page that never had a deck leaves "deck" out: its links go by hand in the
Lessons source ("notes" on the topic) and the practice spec ("notes").

"practice" names the lesson's spec in ../practice-pages/src: its course chrome (banner, body class,
subject sheet) is used here, so the two pages always match. A lesson with several practice pages gives
lists in "practice" and "practice_label". A lesson with none names a
sister lesson in "chrome" for the look, and gives its own "kicker" and "lessons_anchor".
Section "blocks" are drawn by the b_* functions below. Figures are figures/<name>.svg, inlined.
"""
import html
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
sys.path.insert(0, str(HERE.parent / "practice-pages"))
sys.dont_write_bytecode = True
import build as practice  # noqa: E402  (course defaults and the banner)

CSS_V = "np-20261224n"


def esc(s):
    return html.escape(s, quote=True)


def maths(s):
    """{a|b} is a stacked fraction."""
    return re.sub(r"\{([^{}|]+)\|([^{}|]+)\}",
                  r'<span class="np-frac"><span class="fr-n">\1</span><span class="visually-hidden"> over </span>'
                  r'<span class="fr-d">\2</span></span>', s)


UNIT = re.compile(r"(\d) (?=(?:[kMGmμµnp]?(?:Ω|V|A|W|J|N|F|Hz|Pa|eV|m|g|s|C|H|T|Bq|Gy|Sv)|km|kg|°C|K|rad|minutes|hours)(?![A-Za-z]))")


def hold_units(h):
    """A number never leaves its unit at the end of a line. Words only: tags, attributes and drawings stay as they are."""
    out, svg = [], False
    for bit in re.split(r"(<[^>]+>)", h):
        if bit.startswith("<"):
            svg = True if bit.startswith("<svg") else False if bit.startswith("</svg") else svg
        elif not svg:
            bit = UNIT.sub("\\1\u00a0", bit)
        out.append(bit)
    return "".join(out)


def b_points(b):
    return '<ul class="np-points">' + "".join(f"<li>{maths(x)}</li>" for x in b["points"]) + "</ul>"


def b_note(b):
    return f'<p class="np-note">{b["note"]}</p>'


def figure(f):
    if "svg" in f:
        body = (HERE / "figures" / f'{f["svg"]}.svg').read_text(encoding="utf-8").strip()
    else:
        body = (f'<img src="{f["img"]}" width="{f["w"]}" height="{f["h"]}" loading="lazy" alt="{esc(f["alt"])}">')
    cls = "np-fig" + (" np-wide" if f.get("wide") else "") + (" np-paper" if f.get("paper") else "") + (" np-swipe" if f.get("swipe") else "")
    return f'<figure class="{cls}">{body}</figure>'


def b_figure(b):
    return figure(b["figure"])


def b_dual(b):
    """Words and picture side by side; words first in the page order."""
    return f'<div class="np-dual"><div>{blocks(b["dual"])}</div>{figure(b["fig"])}</div>'


def b_equation(b):
    parts = "".join(f"<div><dt>{maths(x[0])}</dt><dd>{maths(x[1])}</dd></div>" for x in b.get("symbols", []))
    parts = f'<dl class="np-symbols">{parts}</dl>' if parts else ""
    return (f'<div class="np-eq"><p class="np-formula">{maths(b["equation"])}</p>'
            f'{parts}</div>')


def b_table(b):
    head = "".join(f'<th scope="col">{x}</th>' for x in b["table"]["head"])
    rows = "".join(f'<tr><th scope="row">{maths(r[0])}</th>' + "".join(f"<td>{maths(x)}</td>" for x in r[1:]) + "</tr>"
                   for r in b["table"]["rows"])
    return (f'<table class="np-table"><caption class="visually-hidden">{b["table"]["caption"]}</caption>'
            f"<thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table>")


def b_example(b):
    """info on the left, named steps on the right (N5 Physics: the IESSUU names, rule 96)."""
    e = b["example"]
    info = "".join(f"<p>{maths(x)}</p>" for x in e["info"])
    rows = "".join(f'<div class="np-row"><span class="np-step">{name}</span><div class="np-work">'
                   + "".join(f"<p>{maths(x)}</p>" for x in lines) + "</div></div>" for name, lines in e["steps"])
    return (f'<article class="np-example"><h3>{e["title"]}</h3><p class="np-q">{maths(e["q"])}</p>'
            f'{figure(e["fig"]) if e.get("fig") else ""}'
            f'<div class="np-iessuu"><div class="np-info"><span class="np-step">{e.get("info_name", "Information")}</span>'
            f'{info}</div><div>{rows}</div></div></article>')


def b_questions(b):
    """Each question is a row that opens to its answer. One with no answer in the deck is plain text."""
    rows = []
    for n, x in enumerate(b["questions"], 1):
        opts = "".join(f'<span class="np-opt"><b>{L}</b> {t}</span>' for L, t in zip("ABCDE", x.get("options", [])))
        q = f'<span class="np-qt"><span class="np-n">{n}.</span> {maths(x["q"])}{opts}</span>'
        if x.get("a"):
            a = "".join(f"<p>{maths(t)}</p>" for t in (x["a"] if isinstance(x["a"], list) else [x["a"]]))
            a += figure(x["fig"]) if x.get("fig") else ""   # a drawn answer, such as a sketch graph
            cls = "np-answer np-maths" if isinstance(x["a"], list) else "np-answer"   # a list is lines of working
            rows.append(f'<details class="np-ask"><summary>{q}</summary><div class="{cls}">{a}</div></details>')
        else:
            rows.append(f'<p class="np-ask">{q}</p>')
    return (f'<div class="np-group">{"<h3>" + b["title"] + "</h3>" if b.get("title") else ""}' + "\n        ".join(rows) + "</div>")


def b_sub(b):
    return f'<h3 class="np-sub">{b["sub"]}</h3>'


def b_steps(b):
    return '<ol class="np-points">' + "".join(f"<li>{maths(x)}</li>" for x in b["steps"]) + "</ol>"


def b_terms(b):
    """Key words with their meanings."""
    return '<dl class="np-terms">' + "".join(f"<div><dt>{t}</dt><dd>{maths(x)}</dd></div>" for t, x in b["terms"]) + "</dl>"


def b_figures(b):
    """Two or three small figures in one centred row, each with an optional one-line label."""
    out = "".join(figure(f).replace("</figure>", f'<figcaption>{f["label"]}</figcaption></figure>' if f.get("label") else "</figure>")
                  for f in b["figures"])
    return f'<div class="np-figs">{out}</div>'


def b_hint(b):
    return f'<p class="np-hint">{b["hint"]}</p>'


KINDS = {"questions": b_questions, "hint": b_hint, "sub": b_sub, "steps": b_steps, "terms": b_terms, "figures": b_figures,
         "points": b_points, "note": b_note, "figure": b_figure, "dual": b_dual, "equation": b_equation,
         "table": b_table, "example": b_example}


def blocks(bs):
    out = []
    for b in bs:
        kind = next(k for k in KINDS if k in b)
        out.append(KINDS[kind](b))
    return "\n      ".join(out)


def section(s):
    return f'''
    <section class="panel" id="{s["id"]}" aria-labelledby="{s["id"]}-title">
      <h2 id="{s["id"]}-title">{s["title"]}</h2>
      {blocks(s["blocks"])}
    </section>
'''


def page(d):
    p = {}
    names = d.get("practice") or []
    pages = [json.loads((HERE.parent / "practice-pages" / "src" / f"{n}.json").read_text(encoding="utf-8"))
             for n in (names if isinstance(names, list) else [names])]
    if pages:
        p = pages[0]
    look = p
    if not p and d.get("chrome"):   # no practice page: borrow a sister lesson's course chrome
        look = json.loads((HERE.parent / "practice-pages" / "src" / f'{d["chrome"]}.json').read_text(encoding="utf-8"))
    c = {**practice.COURSE, **look.get("course", {}), **d.get("course", {})}
    kicker, theme, anchor = (d.get(k) or look[k] for k in ("kicker", "theme_color", "lessons_anchor"))
    own = d.get("practice_href") or []   # one address or a list
    hrefs = (own if isinstance(own, list) else [own]) if own else [f'/{x["out"]}' for x in pages]
    labels = d.get("practice_label", []) if isinstance(d.get("practice_label", []), list) else [d["practice_label"]]
    assert len(hrefs) == len(labels) or not hrefs, d["_id"] + ": one practice_label for each practice page"
    href = hrefs[0] if hrefs else None
    title_plain = re.sub(r"<[^>]+>", "", d["title"])
    criteria = "".join(f"<li>{x}</li>" for x in d["criteria"])
    go = "\n      ".join(f'<a class="top-pill" href="{h}">{x} <span aria-hidden="true">→</span></a>' for h, x in zip(hrefs, labels))
    lessons = f'\n      <p>{d["lessons"]}</p>' if d.get("lessons") else ""   # a long page says how to split it
    learn = (f'\n      <p>Missed the lesson? Try the learn page{"s" if len(d["learn"]) > 2 else ""} too: '
             + " and ".join(f'<a href="{h}">{x}</a>' for h, x in zip(d["learn"][::2], d["learn"][1::2])) + '.</p>'
             if d.get("learn") else "")   # only where a learn page covers the same lesson
    ui = (f'''
  <link rel="stylesheet" href="{c.get("themes_css", "/assets/css/s3-themes.css")}">
  <link rel="stylesheet" href="/assets/css/site-ui.css">
  <script src="/assets/js/site-ui.js" defer></script>''' if c.get("ui") else "")
    unit = f'\n  <link rel="stylesheet" href="{c["unit_css"]}">' if c.get("unit_css") else ""
    words = (f'\n      <a class="top-pill" href="/classes/adv/definitions.html#{d["definitions"]}">Definitions and laws <span aria-hidden="true">→</span></a>'
             if d.get("definitions") else "")   # an Advanced Higher page links to its unit's exact wording
    finish = f'''
    <section class="panel" id="practise" aria-labelledby="practise-title">
      <h2 id="practise-title">Practise</h2>
      <p>{d["practice_line"]}</p>
      <div class="top-pills">{go}{words}</div>
    </section>
''' if href else ""
    return f'''---
layout: none
title: {json.dumps(title_plain + " — " + c["name"], ensure_ascii=False)}
search_keywords: {json.dumps(d["search_keywords"], ensure_ascii=False)}
description: {json.dumps(d["description"], ensure_ascii=False)}
---
<!-- Generated by tools/generators/notes/build.py from src/{d["_id"]}.json. Do not edit. -->
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="color-scheme" content="light dark" />
  <meta name="theme-color" content="{theme}" media="(prefers-color-scheme: light)" />
  <meta name="theme-color" content="{c["theme_dark"]}" media="(prefers-color-scheme: dark)" />

  <link rel="stylesheet" href="/assets/css/site-menu.css">
  <link rel="stylesheet" href="/assets/css/band-banner.css?v=bb-20261126b">
  <script src="/assets/js/site-menu.js" defer></script>

  <link rel="stylesheet" href="{c["css"]}">{unit}{ui}
  <link rel="stylesheet" href="/assets/css/notes-page.css?v={CSS_V}">

  <title>{title_plain} — {c["name"]}</title>
  {{% include site-head-icons.html %}}
</head>

<body{f' class="{c["body_class"]}"' if c.get("body_class") else ""}>
  {{% include site-menu.html %}}

  {practice.banner({"title": d["title"], "kicker": kicker}, c)}

  <main class="{c.get("main_class", "page-wrap")} notes-page" id="mainContent">
    <div class="np-top">
      <a class="backlink" href="{c["lessons"]}#{anchor}"><span aria-hidden="true">←</span> {c.get("back_label", "Back to Lessons")}</a>
      {go}
    </div>

    <section class="panel" id="learning" aria-labelledby="learning-title">
      <h2 id="learning-title">Learning intention</h2>
      <p>{d["intention"]}</p>{learn}{lessons}
      <h3>Success Criteria</h3>
      <ul class="np-criteria">{criteria}</ul>
    </section>
{hold_units("".join(section(s) for s in d["sections"]))}{finish}
    <p class="credit-line" data-credit-note><a href="/classes/credits.html">Sources &amp; credits</a> · {d["owner"]}</p>
  </main>

  {{% include site-footer.html %}}
</body>
</html>
'''


def write_map():
    m = {}
    for p in sorted((HERE / "src").glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        page_url = "/" + d["out"]
        decks = d.get("deck") or []            # a page written with no deck has no old address to forward
        for deck in decks if isinstance(decks, list) else [decks]:
            m[deck] = m[deck[:-4] + "-answers.pdf"] = page_url
    (REPO / "_data" / "notes-pages.json").write_text(json.dumps(m, indent=1) + "\n", encoding="utf-8")


def main():
    ids = sys.argv[1:] or sorted(p.stem for p in (HERE / "src").glob("*.json"))
    for i in ids:
        d = json.loads((HERE / "src" / f"{i}.json").read_text(encoding="utf-8"))
        d["_id"] = i
        out = REPO / d["out"]
        out.write_text(page(d), encoding="utf-8")
        print(out.relative_to(REPO))
    write_map()


if __name__ == "__main__":
    main()
