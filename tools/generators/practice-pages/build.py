"""Practice pages: one per deck part (DECK-RULES rule 99 draft; ODU6-PRACTICE-PLAN.md).

    python3 tools/generators/practice-pages/build.py            every src/*.json
    python3 tools/generators/practice-pages/build.py h-odu6-1   one page

Each src/<id>.json lists the real SQA items for the part: crops already in /assets, keys,
feedback for every option, Scotland facility where one exists. Never edit the page.
Standard library only (CI re-runs it).
"""
import html
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
LETTERS = "ABCDE"

# Course chrome. A page's JSON may carry "course": {...}; Higher is the default, so the Higher
# pages are unchanged. AH added 23 Nov 2026 (j 3.1b Magnetic Fields).
COURSE = {
    "name": "Higher Physics", "short": "Higher",
    "progress": "/assets/js/progress/higher-physics.js",
    "css": "/assets/css/higher-physics.css?v=hp-20261222",
    "bb": "higher",  # drawn banner subject, _includes/band-banner.html
    "lessons": "/classes/higher/slides.html",
    "p2_title": "Paper 2 questions", "theme_dark": "#0a0f1f",
}
# A unit with its own hub theme (S3 Space, 1 Dec 2026) adds "art" (drawn banner art), "body_class",
# "unit_css", "back_label"; "lessons" is then the hub, and the lesson anchor its row.
# N5 Engineering Science (26 Nov 2026, rule 106): the Engineering sheet, its own drawn banner (a
# hub-tile sprite mark on the chip) and <main class="container">. "eng_mark" switches it on.
# Engineering batch D (13 Dec 2026): the eng pages move to the drawn eng-* banners on body.ui ("bb", "art",
# "mark": "eng", "themes_css": eng-themes.css, "ui"); "eng_mark" is then dropped.


# Site audit 2027 (batch 2, 22 Dec 2026): easy-to-hard order for unrated items, a "do this first" line, the
# gap-fill instruction, worked example links, map-only outside links, a next-page link and a description.
# A course joins when its own audit batch builds; until then its pages stay byte-for-byte the same.
AUDIT_2027 = {"Higher Physics"}


def q(s):
    return s.replace('"', "&quot;")


def band(fac):
    """Teacher, 23 Nov 2026: only items with a real Scotland mean are rated."""
    if fac is None:
        return None
    return "Core" if fac >= 0.70 else "Middle" if fac >= 0.50 else "Challenge"


def weighted(item):
    """A multi-part question is placed by its mark-weighted facility (Phase 0 §0)."""
    parts = [p for p in item.get("parts", []) if p.get("facility") is not None]
    if parts:
        item["facility"] = sum(p["facility"] * p["marks"] for p in parts) / sum(p["marks"] for p in parts)
    return item


def order(items, by_difficulty=False):
    """by_difficulty: "order" is a set difficulty (low = easy) from the bank's skill and A-type tags or its
    estimated facility. It only places an unrated item; no band or number is shown for it."""
    items = [weighted(i) for i in items]
    if by_difficulty:
        return sorted(items, key=lambda i: (100 * (1 - i["facility"]) if i.get("facility") is not None
                                            else i["order"], -i["year"]))
    rated = sorted((i for i in items if i.get("facility") is not None), key=lambda i: -i["facility"])
    rest = sorted((i for i in items if i.get("facility") is None), key=lambda i: -i["year"])
    return rated + rest


def esc(s):
    return html.escape(s, quote=True)


def esc_inline(s):
    """Escape, then let the inline tags the errors lists use back through (PW1-PW3 JSONs)."""
    return re.sub(r"&lt;(/?)(strong|em|sub|sup|var)&gt;", r"<\1\2>", esc(s))


def strip_tags(s):
    return re.sub(r"<[^>]+>", "", s)


def img(d, cls="pp-img"):
    """A tall crop may come as "pieces" cut at paragraph gaps, so each prints on one A4 page;
    on screen they stack as one picture and the first carries the alt text."""
    if d.get("text") and not (d.get("img") or d.get("pieces")):
        return f'<div class="pp-text">{d["text"]}</div>'   # ORIGINAL item, no crop (S3, rule 99a)
    ps = d.get("pieces") or [d]
    tags = "".join(
        f'<img class="{cls}{" pp-piece" if len(ps) > 1 else ""}" src="{p["img"]}" width="{p["w"]}" height="{p["h"]}" '
        f'loading="lazy" style="--minw:{d["minw"]}px" alt="{esc(d["alt"]) if k == 0 else ""}">'
        for k, p in enumerate(ps))
    return f'<div class="pan">{tags}</div>'


def chip(item):
    if item.get("parts"):
        chips = "".join(
            f'<span class="band-part">{p["label"]}</span><span class="band band-{band(p["facility"]).lower()}">'
            f'{band(p["facility"])}</span>' for p in item["parts"])
        pcts = ", ".join(f'{round(p["facility"] * 100)}%' for p in item["parts"])
        return chips + f'<span class="band-note">{pcts} of marks scored in Scotland</span>'
    b = band(item.get("facility"))
    if not b:
        return ""
    pct = round(item["facility"] * 100)
    return (f'<span class="band band-{b.lower()}">{b}</span>'
            f'<span class="band-note">{pct}% of marks scored in Scotland</span>')


def cloze(c, hint=""):
    n = [0]

    def gap(m):
        opts = m.group(1).split("|")
        n[0] += 1
        o = "".join(f"<option>{esc(x)}</option>" for x in sorted(opts, key=str.lower))
        return (f'<select class="cl-sel" data-answer="{esc(opts[0])}" aria-label="gap {n[0]}">'
                f'<option value="">…</option>{o}</select>')

    paras = [re.sub(r"\[\[([^\]]+)\]\]", gap, para) for para in c["text"].split("\n\n")]
    body = "".join(f'<p class="cl-text">{p}</p>' for p in paras)
    return f'''<div class="prog-cloze" data-prog-challenge="{c["id"]}" aria-label="Fill the gaps">
        <h3>{c["title"]}</h3>{hint}
        {body}
        <div class="btnrow"><button class="btn primary cl-check" type="button">Check</button><button class="btn cl-reset" type="button">Reset</button></div>
        <p class="fb-line" aria-live="polite"></p>
      </div>'''


def cloze_answers(c):
    gaps = re.findall(r"\[\[([^\]|]+)", c["text"])
    return " · ".join(f"({i}) {esc(g)}" for i, g in enumerate(gaps, 1))


def mc(q, n):
    opts = "".join(
        f'<button class="opt pp-opt" type="button" data-l="{L}" aria-label="Answer {L}">{L}</button>'
        for L in LETTERS)
    fbs = "".join(f'<template data-l="{L}">{f}</template>' for L, f in zip(LETTERS, q["fb"]))
    return f'''<article class="q pp-mc" id="{q["id"]}" data-key="{q["key"]}">
          <p class="qno">{n}. {q["ref"]} <span class="marks">({q["marks"]} mark)</span></p>
          {img(q)}
          <div class="opts pp-opts" role="group" aria-label="Question {n}: choose A to E">{opts}</div>
          <p class="q-fb" aria-live="polite" hidden></p>
          {fbs}
        </article>'''


def p2(q, n):
    m = "mark" if q["marks"] == 1 else "marks"
    return f'''<article class="q pp-p2" id="{q["id"]}">
          <p class="qno">{n}. {q["ref"]} <span class="marks">({q["marks"]} {m})</span> {chip(q)}</p>
          {f'<p class="lead-note">{q["lead"]}</p>' if q.get("lead") else ""}{img(q)}
          <details class="reveal"><summary>Show the marking</summary><div class="reveal-body">{mi_body(q)}</div></details>
        </article>'''


def mi_body(q, cls="pp-img"):
    # Open-ended (COMM) items carry both: the generic scale crop, then points a good answer could make.
    out = img(q["mi"], cls) if q.get("mi") else ""
    if q.get("mi_note"):
        out += f'<p class="mi-note">{q["mi_note"]}</p>'
    return out


def check(x, n):
    """Check your understanding (rule 106): the booklet's own questions, with its answers."""
    return f'''<article class="q pp-check" id="check-{n}">
          <p class="qno">{n}. {x["q"]}</p>
          <details class="reveal"><summary>Show the answer</summary><div class="reveal-body"><p>{x["a"]}</p></div></details>
        </article>'''


def check_section(d):
    xs = d.get("check", [])
    if not xs:
        return ""
    items = "\n        ".join(check(x, n) for n, x in enumerate(xs, 1))
    return f'''
    <section class="panel" id="check" aria-labelledby="check-title">
      <h2 id="check-title">Check your understanding</h2>
      <p class="hint">{d.get("check_hint", "Answer in your jotter first. Then open the answer.")}</p>
      <div class="pp-list">
        {items}
      </div>
    </section>
'''


def marks_total(items):
    return sum(i["marks"] for i in items)


def plural(n, word):
    return f"{n} {word}{'' if n == 1 else 's'}"


def lesson_intro(d):
    """Key area pages (N5 Engineering pare-back, 22 Dec 2026; rule 106): "lessons" in place of "paper2", one
    section per booklet lesson with its own id, so a later split by lesson is a cut. The intro is the way in."""
    rows = "".join(
        f'<li><a href="{x["slides"]["href"]}" target="_blank" rel="noopener" aria-label="{esc(x["slides"]["aria"])}"><b>{x["code"]}</b> <span>{x["title"]}</span></a>'
        f'<span class="ll-n">slides only (PDF)</span></li>' if not x["paper2"] else   # no exam question on this lesson yet
        f'<li><a href="#{x["id"]}"><b>{x["code"]}</b> <span>{x["title"]}</span></a>'
        f'<span class="ll-n">{plural(len(x["paper2"]), "question")}, {plural(marks_total(x["paper2"]), "mark")}</span></li>'
        for x in d["lessons"])
    return f'''<section class="panel" id="intro" aria-labelledby="intro-title">
      <h2 id="intro-title">Find your lesson</h2>
      <ul class="lesson-list">{rows}</ul>
    </section>'''


def lesson_sections(d):
    out = []
    for k, x in enumerate(x for x in d["lessons"] if x["paper2"]):
        finder = '<a class="backlink" href="#intro"><span aria-hidden="true">↑</span> Find your lesson</a>'
        pill = (f'<a class="top-pill" href="{x["slides"]["href"]}" target="_blank" rel="noopener" '
                f'aria-label="{esc(x["slides"]["aria"])}">{x["slides"].get("label", x["code"] + " slides (PDF)")}</a>' if x.get("slides") else "")
        items = "\n        ".join(p2(i, n) for n, i in enumerate(order(x["paper2"]), 1))
        hint = ('\n      <p class="hint">Answer on paper first. Then open the marking and mark your own answer.</p>'
                if k == 0 else "")
        listing = f'''<div class="pp-list">
        {items}
      </div>'''
        if d.get("lessons_closed"):   # long pages: each lesson opens from its own bar or from its link in the list
            listing = (f'<details class="fold ll-fold"><summary>{plural(len(x["paper2"]), "question")}, '
                       f'{plural(marks_total(x["paper2"]), "mark")}</summary><div class="fold-body">{listing}</div></details>')
        out.append(f'''
    <section class="panel pp-lesson" id="{x["id"]}" aria-labelledby="{x["id"]}-title">
      <h2 id="{x["id"]}-title">{x["code"]} {x["title"]}</h2>{hint}
      <div class="top-pills ll-top">{pill}{finder}</div>
      {listing}
      {finder}
    </section>
''')
    return "".join(out)


def booklet_answers(d):
    """The booklet's own questions with their answers, closed, one fold per lesson."""
    b = d.get("booklet")
    if not b:
        return ""
    folds = "\n        ".join(
        f'<details class="fold"><summary>{x["code"]} {x["title"]}</summary><div class="fold-body">'
        + (x["html"] if "html" in x else
           "<ol>" + "".join(f'<li>{i["q"]}<br><b>Answer:</b> {i["a"]}</li>' for i in x["qa"]) + "</ol>") + "</div></details>"
        for x in b["lessons"])
    return f'''
    <section class="panel" id="booklet-answers" aria-labelledby="ba-title">
      <h2 id="ba-title">Booklet answers</h2>
      <p class="hint">{b["hint"]}</p>
        {folds}
    </section>
'''


def banner(d, c):
    if not c.get("eng_mark"):
        art = f' art="{c["art"]}"' if c.get("art") else ""
        art += f' mark="{c["mark"]}"' if c.get("mark") else ""
        return f'{{% include band-banner.html s="{c["bb"]}"{art} title="{q(d["title"])}" sub="{q(d["kicker"])}" %}}'
    return f'''{{% include eng-icons.html %}}

  <header class="band-banner" style="--bb-a:{c["bb_a"]};--bb-b:{c["bb_b"]}">
    <span class="bb-chip" aria-hidden="true"><svg viewBox="0 0 48 48" focusable="false"><use href="#{c["eng_mark"]}"/></svg></span>
    <div>
      <h1>{d["title"]}</h1>
      <p>{d["kicker"]}</p>
    </div>
  </header>'''


def answers(d, warm, mcs, p2s):
    out = [f'<h3>Say it the exam way</h3><p>{cloze_answers(d["cloze"])}</p>']
    if d.get("check"):
        out.append('<h3>Check your understanding</h3><ol>'
                   + "".join(f'<li>{x["a"]}</li>' for x in d["check"]) + '</ol>')
    for n, q in enumerate(warm + mcs, 1):
        fb = "".join(f"<li><b>{L}</b> {f}</li>" for L, f in zip(LETTERS, q["fb"]))
        out.append(f'<div class="ans-mc"><h3>{q["ref"]}: answer {q["key"]}</h3><ul>{fb}</ul></div>')
    for q in p2s:
        out.append(f'<div class="ans-p2"><h3>{q["ref"]}</h3>{mi_body(q, "pp-img print-mi")}</div>')
    return "\n        ".join(out)


def credit_html(d, c, cred):
    """"credit_line" (AH, M15, 14 Dec 2026): the foot keeps the credits link and the ownership line; the
    full text is on classes/credits.html under the page's name (credit_text gives it for that page)."""
    if c.get("credit_line"):
        return (f'<p class="credit-line" data-credit-note><a href="/classes/credits.html">Sources &amp; credits</a>'
                f' · {d["owner"]}</p>')
    return f'<p data-credit-note>{credit_text(d, cred)}</p>'


def credit_text(d, cred):
    return (f'Sources &amp; credits: past-paper questions and marking instructions from {cred}. © Qualifications '
            f'Scotland (SQA), reproduced for educational use. Answer feedback and the gap-fill by R Stewart.'
            f'{" " + d["credit_extra"] if d.get("credit_extra") else ""} {d["owner"]}.')


def answers_href(d):
    """The answers copy is <name>-answers.pdf beside the plain file, or a web page once the deck is in deck-answers/."""
    return d["deck"]["href"][:-4] + ("-answers.html" if answers_page(d) else "-answers.pdf")


def answers_page(d):
    return (HERE.parent / "deck-answers" / "src" / (Path(d["deck"]["href"]).stem + ".json")).exists()


def label_2021(items):
    """2021 papers were an assessment resource, not a sat exam (X53)."""
    return [{**i, "ref": re.sub(r"^2021 (Paper \d)", r"2021 assessment resource, \1", i["ref"])} for i in items]


def first_line(d, n_mc, p2s):
    steps = ["Start with the warm-up."]
    if d.get("mc"):
        steps.append("Then do the multiple choice.")
    if p2s:
        steps.append("Finish with the Paper 2 questions on paper.")
    return f'\n      <p class="hint pp-first">{" ".join(steps)}</p>'


def page(d):
    by_lesson = d.get("lessons")
    c = {**COURSE, **d.get("course", {})}
    on = c["name"] in AUDIT_2027
    warm, mcs = order(d.get("warmup_mc", []), on), order(d.get("mc", []), on)
    p2s = [i for x in by_lesson for i in order(x["paper2"], on)] if by_lesson else order(d["paper2"], on)
    warm_p2 = order(d.get("warmup_p2", []), on)
    if on:
        warm, mcs, p2s, warm_p2 = map(label_2021, (warm, mcs, p2s, warm_p2))
    s = d["store"]
    ican = "".join(f"<li>{x}</li>" for x in d.get("ican", []))
    warm_html = "\n        ".join([mc(q, i) for i, q in enumerate(warm, 1)]
                                  + [p2(q, i) for i, q in enumerate(warm_p2, len(warm) + 1)])
    mc_html = "\n        ".join(mc(q, i) for i, q in enumerate(mcs, 1))
    p2_html = "\n        ".join(p2(q, i) for i, q in enumerate(p2s, 1))
    p2_hint = ("Answer on paper first. Then open the marking and mark your own answer." if p2s
               else d["paper2_note"])
    done = "; ".join(esc(x) for x in d.get("done_in_class", []))
    errs = d.get("errors", [])
    errors_section = ("" if not errs else
        '\n    <section class="panel" id="errors" aria-labelledby="err-title">\n'
        '      <h2 id="err-title">Errors that cost marks</h2>\n'
        '      <ul class="err-list">' + "".join(f"<li>{esc_inline(e)}</li>" for e in errs) + '</ul>\n'
        '    </section>')
    xb = d.get("xb")
    # PP-2: with "xb", outside links come only from the resource map; keep_going keeps the site's own links
    kg = [k for k in d.get("keep_going", []) if not (xb and k.get("href", "").startswith("http"))]
    more = "".join(
        (f'<li><a class="try-link" href="{k["href"]}"{" target=" + chr(34) + "_blank" + chr(34) + " rel=" + chr(34) + "noopener" + chr(34) if k["href"].endswith(".pdf") else ""}>{esc(k["label"])}</a>'
         if xb and k.get("href") else
         f'<li><a class="try-link" href="{k["href"]}" target="_blank" rel="noopener">{esc(k["label"])} '
         f'<span aria-hidden="true">↗</span></a>' if k.get("href") else
         f'<li><span class="more-label">{esc(k["label"])}</span>')
        + f'<span class="more-role">{esc(k["role"])}</span></li>'
        for k in kg)
    xb_spec = f' spec="{xb["spec"]}"' if xb and xb.get("spec") else ""
    xb_html = (f'\n    {{% include external-block.html course="{xb["course"]}" area="{xb["area"]}"{xb_spec} end=true %}}\n' if xb else "")
    if xb and by_lesson:
        xb_html = (f'\n    {{% include external-block.html course="{xb["course"]}" area="{xb["area"]}" spec="{xb.get("spec", "ALL")}" '
                   f'mark=true title="{q(xb["title"])}" %}}\n')
    if d.get("next"):
        more = f'<li><a class="try-link" href="{d["next"]["href"]}">Next: {esc(d["next"]["label"])} <span aria-hidden="true">→</span></a></li>' + more
    cred = "; ".join(d["credits"])
    n_mc = len(warm) + len(mcs)
    title_plain = strip_tags(d["title"])
    # a lesson with no slides on the site has no deck pills; answers: false = no answers copy (S3 Space L1)
    deck_pills = (f'<a class="top-pill" href="{d["deck"]["href"]}" target="_blank" rel="noopener" aria-label="{esc(d["deck"]["aria"])}">{d["deck"]["label"]}</a>' if d.get("deck") else "")
    if d.get("deck") and d["deck"].get("answers", True) and answers_page(d):
        deck_pills += (f'\n        <a class="top-pill" href="{answers_href(d)}" aria-label="{esc(d["deck"]["aria"].replace(". PDF, opens in a new tab", ", answers"))}">{d["deck"]["label"].replace(" slides (PDF)", " answers")}</a>')
    elif d.get("deck") and d["deck"].get("answers", True):
        deck_pills += (f'\n        <a class="top-pill" href="{answers_href(d)}" target="_blank" rel="noopener" aria-label="{esc(d["deck"]["aria"].replace(". PDF", ", with answers. PDF"))}">{d["deck"]["label"].replace(" (PDF)", " with answers (PDF)")}</a>')
    examples = "".join(
        f'\n        <a class="top-pill" href="{d["deck"]["href"]}#page={x["slide"]}" target="_blank" rel="noopener" '
        f'aria-label="Worked example, {esc(x["ref"])}, slide {x["slide"]}. PDF, opens in a new tab">Worked example: slide {x["slide"]}</a>'
        for x in d.get("examples", []))
    first = first_line(d, n_mc, p2s) if on else ""
    cloze_hint = '\n        <p class="hint">Choose a word for each gap. Then press Check.</p>' if on else ""
    descr = f'\ndescription: {json.dumps(d["description"], ensure_ascii=False)}' if on else ""
    mc_section = f'''
    <section class="panel" id="mc" aria-labelledby="mc-title">
      <h2 id="mc-title">Multiple choice</h2>
      <p class="hint">Real {c["short"]} questions, 1 mark each. Tap A to E. Each answer tells you why it is right or wrong.</p>
      <div class="pp-list">
        {mc_html}
      </div>
      <div class="pp-score" data-prog-challenge="mc-all" data-pp-total="{n_mc}">
        <p class="score" id="pp-score" aria-live="polite"></p>
        <button class="pp-reset" type="button" id="pp-reset">Reset my answers</button>
      </div>
    </section>
''' if n_mc else ""
    warm_list = f'''
      <div class="pp-list">
        {warm_html}
      </div>''' if warm_html else ""
    intro_html = lesson_intro(d) if by_lesson else f'''<section class="panel" id="intro" aria-labelledby="intro-title">
      <h2 id="intro-title">What this page practises</h2>
      <ul class="ican">{ican}</ul>{first}
      <div class="top-pills">
        {deck_pills}{examples}{"".join(f'{chr(10)}        <a class="top-pill" href="{x["href"]}"{" target=" + chr(34) + "_blank" + chr(34) + " rel=" + chr(34) + "noopener" + chr(34) if x.get("new_tab", True) else ""} aria-label="{esc(x["aria"])}">{x["label"]}</a>' for x in d.get("links", []))}
      </div>
    </section>'''
    body_html = lesson_sections(d) if by_lesson else f'''    <section class="panel" id="paper2" aria-labelledby="p2-title">
      <h2 id="p2-title">{c["p2_title"]}</h2>
      <p class="hint{"" if p2s else " p2-note"}">{p2_hint}</p>{f'{chr(10)}      <p class="p2-tip">{d["p2_tip"]}</p>' if d.get("p2_tip") else ""}
      <div class="pp-list">
        {p2_html}
      </div>
    </section>

    <section class="panel" id="more" aria-labelledby="more-title">
      <h2 id="more-title">Keep going</h2>
      <ul class="more-list">{more}</ul>
    </section>'''
    css_v = "pp-20261222" if by_lesson else "pp-20261222h" if on else "pp-20261124s3"
    return f'''---
layout: none
title: {json.dumps(title_plain + " — " + c["name"], ensure_ascii=False)}
search_keywords: {json.dumps(d["search_keywords"], ensure_ascii=False)}{descr}
---
<!-- Generated by tools/generators/practice-pages/build.py from src/{d["_id"]}.json. Do not edit. -->
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="color-scheme" content="light dark" />
  <meta name="theme-color" content="{d["theme_color"]}" media="(prefers-color-scheme: light)" />
  <meta name="theme-color" content="{c["theme_dark"]}" media="(prefers-color-scheme: dark)" />

  <link rel="stylesheet" href="/assets/css/site-menu.css">
{"" if c.get("eng_mark") else chr(10).join(["  <link rel=" + chr(34) + "stylesheet" + chr(34) + " href=" + chr(34) + "/assets/css/band-banner.css?v=bb-20261126b" + chr(34) + ">", ""])}  <script src="/assets/js/site-menu.js" defer></script>
  <script src="/assets/js/progress.js" defer></script>
  <script src="{c["progress"]}" defer></script>
  <script src="/assets/js/practice-page.js" defer></script>

  <link rel="stylesheet" href="{c["css"]}">
  <link rel="stylesheet" href="/assets/css/practice-page.css?v={css_v}">{f'{chr(10)}  <link rel="stylesheet" href="{c["unit_css"]}">' if c.get("unit_css") else ""}{f'{chr(10)}  <link rel="stylesheet" href="{c.get("themes_css", "/assets/css/s3-themes.css")}">{chr(10)}  <link rel="stylesheet" href="/assets/css/site-ui.css">{chr(10)}  <script src="/assets/js/site-ui.js" defer></script>' if c.get("ui") else ""}

  <title>{title_plain} — {c["name"]}</title>
  {{% include site-head-icons.html %}}
</head>

<body{f' class="{c["body_class"]}"' if c.get("body_class") else ""}>
  {{% include site-menu.html %}}

  {banner(d, c)}

  <main class="{c.get("main_class", "page-wrap")}" id="mainContent" data-pp-store="{s}">
    <div class="pp-top">
      <a class="backlink" href="{c["lessons"]}#{d["lessons_anchor"]}"><span aria-hidden="true">←</span> {c.get("back_label", "Back to Lessons")}</a>
    </div>

    {intro_html}

    <section class="panel" id="warm-up" aria-labelledby="warm-title">
      <h2 id="warm-title">Warm-up</h2>
      {cloze(d["cloze"], cloze_hint)}{warm_list}
    </section>
{check_section(d)}{mc_section}{errors_section}
{body_html}{xb_html}{booklet_answers(d)}

    <section class="pp-answers" aria-labelledby="ans-title">
      <h2 id="ans-title">Answers</h2>
      {answers(d, warm, mcs, warm_p2 + p2s)}
    </section>

{f'    <p class="done-line">Done in class, so not repeated here: {done}.</p>{chr(10)}' if done else ""}    {credit_html(d, c, cred)}
  </main>

  {{% include site-footer.html %}}
</body>
</html>
'''


def main():
    ids = sys.argv[1:] or sorted(p.stem for p in (HERE / "src").glob("*.json"))
    for i in ids:
        d = json.loads((HERE / "src" / f"{i}.json").read_text(encoding="utf-8"))
        d["_id"] = i
        out = REPO / d["out"]
        out.write_text(page(d), encoding="utf-8")
        print(out.relative_to(REPO))


if __name__ == "__main__":
    main()
