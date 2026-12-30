"""Practice pages: one per deck part (DECK-RULES rule 99 draft; ODU6-PRACTICE-PLAN.md).

    python3 tools/generators/practice-pages/build.py            every src/*.json, then the question tool
    python3 tools/generators/practice-pages/build.py h-odu6-1   one page (no question tool files)
    python3 tools/generators/practice-pages/build.py --tool     only the question tool files

Each src/<id>.json lists the real SQA items for the part: crops already in /assets, keys,
feedback for every option, Scotland facility where one exists. Never edit the page.
Question tool (23 Dec 2026): tool/<course>.json; with "on": true the full run also writes
assets/data/question-practice/<course>.json and the tool page (tool_page.py). README has the fields.
Standard library only (CI re-runs it, on Python 3.9).
"""
import hashlib
import html
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
LETTERS = "ABCDE"
# old deck address -> notes page, written by ../notes/build.py: a page whose deck is in it links to the notes
NOTES = json.loads((REPO / "_data" / "notes-pages.json").read_text(encoding="utf-8"))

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


def audit(d, c):
    """A new page of any course opts in with "audit": true (23 Dec 2026), so the course's older pages stay as
    they are."""
    return c["name"] in AUDIT_2027 or bool(d.get("audit"))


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
    if len(parts) < len(item.get("parts", [])) and item.get("order") is not None:
        return item          # a part with no Scotland mean: the question is placed by its "order"
    if parts:
        # rounded: Python 3.12 changed how sum() adds floats, and a last-digit difference would swap ties
        item["facility"] = round(sum(p["facility"] * p["marks"] for p in parts) / sum(p["marks"] for p in parts), 6)
    return item


def order(items, by_difficulty=False):
    """by_difficulty: "order" is a set difficulty (low = easy) from the bank's skill and A-type tags or its
    estimated facility. It only places an unrated item; no band or number is shown for it."""
    items = [weighted(i) for i in items]
    if by_difficulty:
        return sorted(items, key=lambda i: (round(100 * (1 - i["facility"]), 4) if i.get("facility") is not None
                                            else i.get("order", 50), -i["year"]))
    rated = sorted((i for i in items if i.get("facility") is not None), key=lambda i: -i["facility"])
    rest = sorted((i for i in items if i.get("facility") is None), key=lambda i: -i["year"])
    return rated + rest


def easy_first(d):
    """S3 and N4 Engineering (24 Dec 2026): "easy_first": true puts each lesson's unrated items in easy-to-hard order."""
    return bool(d.get("easy_first"))


def esc(s):
    return html.escape(s, quote=True)


def esc_inline(s):
    """Escape, then let the inline tags the errors lists use back through (PW1-PW3 JSONs)."""
    return re.sub(r"&lt;(/?)(strong|em|sub|sup|var)&gt;", r"<\1\2>", esc(s))


def strip_tags(s):
    return re.sub(r"<[^>]+>", "", s)


def spoken(alt):
    """E_k in a description is read out as "E underscore k"; say "E k"."""
    return re.sub(r"([A-Za-z0-9])_(\w+)", r"\1 \2", alt)


def img(d, cls="pp-img"):
    """A tall crop may come as "pieces" cut at paragraph gaps, so each prints on one A4 page;
    on screen they stack as one picture and the first carries the alt text."""
    if d.get("text") and not (d.get("img") or d.get("pieces")):
        return f'<div class="pp-text">{d["text"]}</div>'   # ORIGINAL item, no crop (S3, rule 99a)
    ps = d.get("pieces") or [d]
    tags = "".join(
        f'<img class="{cls}{" pp-piece" if len(ps) > 1 else ""}" src="{p["img"]}" width="{p["w"]}" height="{p["h"]}" '
        f'loading="lazy" style="--minw:{d["minw"]}px" alt="{esc(spoken(d["alt"])) if k == 0 else ""}">'
        for k, p in enumerate(ps))
    return f'<div class="pan">{tags}</div>'


def chip(item):
    if str(item.get("lead") or "").startswith("Level Up"):    # past the S3 course: a "Core" chip beside it misleads
        return ""
    if item.get("parts"):
        rated = [p for p in item["parts"] if p.get("facility") is not None]
        if not rated:
            return ""
        chips = "".join(
            '<span class="band-pair">' + ("" if p["label"] == "(whole)" else f'<span class="band-part">{p["label"]}</span>') + f'<span class="band band-{band(p["facility"]).lower()}">'
            f'{band(p["facility"])}</span></span>' for p in rated)
        pcts = ", ".join(f'{round(p["facility"] * 100)}%' for p in rated)     # in the order of the chips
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
        words, _, why = m.group(1).partition("::")   # [[answer|word|word::reason]]
        opts = words.split("|")
        fb = f' data-fb="{esc(why)}"' if why else ""
        n[0] += 1
        o = "".join(f"<option>{esc(x)}</option>" for x in sorted(opts, key=str.lower))
        return (f'<select class="cl-sel" data-answer="{esc(opts[0])}"{fb} aria-label="gap {n[0]}">'
                f'<option value="">…</option>{o}</select>')

    paras = [re.sub(r"\[\[([^\]]+)\]\]", gap, para) for para in c["text"].split("\n\n")]
    # a full stop or comma straight after a gap stays on the gap's line
    paras = [re.sub(r"(<select(?:(?!</select>).)*</select>)([.,;:?!)]+)", r'<span style="white-space:nowrap">\1\2</span>', p) for p in paras]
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
          {f'<p class="lead-note">{q["lead"]}</p>' if q.get("lead") else ""}{img(q)}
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


def slides_link(x):
    """(href and attributes, pill label, intro note) for a lesson's slides, or its notes page once it has one."""
    if x.get("notes"):   # a notes page that never had a deck
        return (f'href="{x["notes"]}" aria-label="Lesson notes, {esc(x["code"] + " " + x["title"])}"', x["code"] + " notes", "notes only")
    v = x["slides"]
    if v["href"] in NOTES:
        name = re.sub(r"^Class slides, (.*?)\. PDF.*$", r"\1", v["aria"])
        return (f'href="{NOTES[v["href"]]}" aria-label="Lesson notes, {esc(name)}"',
                v.get("label", x["code"] + " slides (PDF)").replace(" slides (PDF)", " notes"), "notes only")
    return (f'href="{v["href"]}" target="_blank" rel="noopener" aria-label="{esc(v["aria"])}"',
            v.get("label", x["code"] + " slides (PDF)"), "slides only (PDF)")


def lesson_intro(d):
    """Key area pages (N5 Engineering pare-back, 22 Dec 2026; rule 106): "lessons" in place of "paper2", one
    section per booklet lesson with its own id, so a later split by lesson is a cut. The intro is the way in."""
    rows = "".join(
        f'<li><a {slides_link(x)[0]}><b>{x["code"]}</b> <span>{x["title"]}</span></a>'
        f'<span class="ll-n">{slides_link(x)[2]}</span></li>' if not x["paper2"] else   # no exam question on this lesson yet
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
        pill = f'<a class="top-pill" {slides_link(x)[0]}>{slides_link(x)[1]}</a>' if x.get("slides") or x.get("notes") else ""
        items = "\n        ".join(p2(i, n) for n, i in enumerate(order(x["paper2"], easy_first(d)), 1))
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


def quick(x, n):
    """One question with its answer closed. A table in the answer stands on its own, not in a paragraph."""
    a = x["a"] if x["a"].startswith("<div") else f'<p>{x["a"]}</p>'
    return f'''<article class="q pp-check">
          <p class="qno">{n}. {x["q"]}</p>
          <details class="reveal"><summary>Show the answer</summary><div class="reveal-body">{a}</div></details>
        </article>'''


def booklet_answers(d):
    """The booklet's own questions with their answers, closed, one fold per lesson. "title" is "Quick questions"
    where the page gives the questions in full and no booklet is needed."""
    b = d.get("booklet")
    if not b:
        return ""
    folds = "\n        ".join(
        f'<details class="fold"><summary>{x["code"]} {x["title"]}</summary><div class="fold-body">'
        + (x["html"] if "html" in x else
           '<div class="pp-list">' + "".join(quick(i, n) for n, i in enumerate(x["qa"], 1)) + "</div>") + "</div></details>"
        for x in b["lessons"])
    return f'''
    <section class="panel" id="booklet-answers" aria-labelledby="ba-title">
      <h2 id="ba-title">{b.get("title", "Booklet answers")}</h2>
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
    """DECK-RULES 29a: the answers copy is <name>-answers.pdf beside the plain file."""
    return d["deck"]["href"][:-4] + "-answers.pdf"


def label_2021(items):
    """2021 papers were an assessment resource, not a sat exam (X53)."""
    return [{**i, "ref": re.sub(r"^2021 (Paper \d)", r"2021 assessment resource, \1", i["ref"])} for i in items]


def first_line(d, n_mc, p2s, p2_title):
    steps = ["Start with the warm-up."]
    if d.get("mc"):
        steps.append("Then do the multiple choice.")
    if p2s:
        what = p2_title if p2_title.startswith("Paper") else p2_title[0].lower() + p2_title[1:]
        steps.append(f"Finish with the {what} on paper.")
    return f'\n      <p class="hint pp-first">{" ".join(steps)}</p>'


def page(d):
    by_lesson = d.get("lessons")
    c = {**COURSE, **d.get("course", {})}
    on = audit(d, c)
    p2_title = d.get("p2_title", c["p2_title"])
    warm, mcs = order(d.get("warmup_mc", []), on), order(d.get("mc", []), on)
    p2s = [i for x in by_lesson for i in order(x["paper2"], on or easy_first(d))] if by_lesson else order(d["paper2"], on)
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
    notes = NOTES.get(d["deck"]["href"]) if d.get("deck") else None
    if notes:
        name = d["deck"]["label"].replace(" (PDF)", "").replace("slides", "notes").replace("Slides", "Notes")
        deck_pills = f'<a class="top-pill" href="{notes}">{name}</a>'
    elif d.get("deck") and d["deck"].get("answers", True):
        deck_pills += (f'\n        <a class="top-pill" href="{answers_href(d)}" target="_blank" rel="noopener" aria-label="{esc(d["deck"]["aria"].replace(". PDF", ", with answers. PDF"))}">{d["deck"]["label"].replace(" (PDF)", " with answers (PDF)")}</a>')
    if d.get("notes") and not d.get("deck"):   # notes with no deck, or a page that covers several lessons
        several = d["notes"] if isinstance(d["notes"], list) else [d["notes"]]
        deck_pills = "\n        ".join(f'<a class="top-pill" href="{x["href"]}">{esc(x["label"])}</a>' for x in several)
    examples = "".join(
        f'\n        <a class="top-pill" href="{d["deck"]["href"]}#page={x["slide"]}" target="_blank" rel="noopener" '
        f'aria-label="Worked example, {esc(x["ref"])}, slide {x["slide"]}. PDF, opens in a new tab">Worked example: slide {x["slide"]}</a>'
        for x in ([] if notes else d.get("examples", [])))
    first = first_line(d, n_mc, p2s, p2_title) if on else ""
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
    link_pills = "".join(f'{chr(10)}        <a class="top-pill" href="{x["href"]}"{" target=" + chr(34) + "_blank" + chr(34) + " rel=" + chr(34) + "noopener" + chr(34) if x.get("new_tab", True) else ""} aria-label="{esc(x["aria"])}">{x["label"]}</a>' for x in d.get("links", []))
    # a page with no deck and no links (a no-deck key area, a skills page) has no pill row
    top_pills = f'''
      <div class="top-pills">
        {deck_pills}{examples}{link_pills}
      </div>''' if deck_pills or examples or link_pills else ""
    # "learn": where to learn a topic that has no notes yet: the resource map's Bitesize guide(s), then pages on this site
    learn = ""
    if d.get("learn"):
        links = [f'<a href="{x["href"]}">{esc(x["label"])}</a>' for x in d["learn"]["here"]]
        here = links[0] if len(links) == 1 else ", ".join(links[:-1]) + " and " + links[-1]
        learn = (f'\n      <p class="hint pp-learn"><b>Learn it first:</b> {{% include learn-first.html area="{d["learn"]["area"]}" %}}. '
                 f'On this site: {here}. Our own notes for this topic are coming.</p>')
    # "facts": one short panel of facts the questions need, straight after the intro
    facts = f'''

    <section class="panel" id="facts" aria-labelledby="facts-title">
      <style>#facts a{{color:var(--accent-2);font-weight:700}}@media (max-width:700px){{#facts .fold-body{{padding-inline:0}}#facts table{{table-layout:fixed;width:100%;font-size:.86rem;line-height:1.4}}#facts th,#facts td{{padding:.3rem .32rem;overflow-wrap:break-word}}}}</style>
      <h2 id="facts-title">{d["facts"]["title"]}</h2>
      <div class="fold-body">{d["facts"]["html"]}</div>
    </section>''' if d.get("facts") else ""
    intro_html = lesson_intro(d) if by_lesson else f'''<section class="panel" id="intro" aria-labelledby="intro-title">
      <h2 id="intro-title">What this page practises</h2>{learn}
      <ul class="ican">{ican}</ul>{first}{top_pills}
    </section>'''
    # "guidance" (skills pages): one panel above the written questions, e.g. how a 3 mark open-ended answer is
    # marked. An HTML string, or {"title": ..., "html": ...}.
    g = d.get("guidance")
    if isinstance(g, str):
        g = {"html": g}
    guidance = f'''    <section class="panel" id="guidance" aria-labelledby="guide-title">
      <h2 id="guide-title">{g.get("title", "How these questions are marked")}</h2>
      <div class="pp-guidance">{g["html"]}</div>
    </section>

''' if g else ""
    # Keep going: no panel when there is nothing to link to (new pages carry no outside links)
    more_section = f'''

    <section class="panel" id="more" aria-labelledby="more-title">
      <h2 id="more-title">Keep going</h2>
      <ul class="more-list">{more}</ul>
    </section>''' if more else ""
    body_html = lesson_sections(d) if by_lesson else f'''    <section class="panel" id="paper2" aria-labelledby="p2-title">
      <h2 id="p2-title">{p2_title}</h2>
      <p class="hint{"" if p2s else " p2-note"}">{p2_hint}</p>{f'{chr(10)}      <p class="p2-tip">{d["p2_tip"]}</p>' if d.get("p2_tip") else ""}
      <div class="pp-list">
        {p2_html}
      </div>
    </section>{more_section}'''
    css_v = "pp-20261223"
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

    {intro_html}{facts}

    <section class="panel" id="warm-up" aria-labelledby="warm-title">
      <h2 id="warm-title">Warm-up</h2>
      {cloze(d["cloze"], cloze_hint)}{warm_list}
    </section>
{check_section(d)}{mc_section}{errors_section}
{guidance}{body_html}{xb_html}{booklet_answers(d)}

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


# ---- Question tool (job brief 5; 23 Dec 2026) ----
# tool/<course key>.json: the course's name, units, skills and data sheets, plus the key area of each page
# that existed before the tool ("pages") and the per-part marks of their items ("items"), since those specs
# are never edited. A new spec names its course and key area (or skill) itself, in "tool".
# With "on": true the full run writes assets/data/question-practice/<course key>.json and the tool page.
# The data file holds what the page already shows and nothing else: no boxes, no bank columns.
# tool-items/<course key>.json: past-paper questions that are in the question tool only, on no practice page
# (same fields as a page's items, plus "type", "unit" and "ka"). "replaces" names a page's item that is only
# part of this one: the tool then shows the whole question in its place, linked to that item's page.
TOOL_DIR = HERE / "tool"
TOOL_ITEMS = HERE / "tool-items"
DATA_DIR = "assets/data/question-practice"
ITEM_LISTS = ("warmup_mc", "mc", "warmup_p2", "paper2")


def load_spec(i):
    d = json.loads((HERE / "src" / f"{i}.json").read_text(encoding="utf-8"))
    d["_id"] = i
    return d


def load_tools():
    return {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted(TOOL_DIR.glob("*.json"))}


def spec_items(d):
    """(kind, item) for every question on the page, in the spec's own order."""
    out = [("mc" if k.endswith("mc") else "written", i) for k in ITEM_LISTS for i in d.get(k) or []]
    out += [("written", i) for x in d.get("lessons") or [] for i in x.get("paper2") or []]
    return out


def original(i):
    """The teacher's own questions (rule 99a) never go into the question tool."""
    ref = i.get("ref", "")
    return ((i.get("text") and not (i.get("img") or i.get("pieces"))) or not i.get("year")
            or "ORIGINAL" in ref or "not from an exam paper" in ref)


def first_img(x):
    return x.get("img") or (x.get("pieces") or [{}])[0].get("img")


def check_spec(d, tools):
    """Mistakes that would spoil a page or the question tool. Returns messages; the run stops on any."""
    sid, errs = d["_id"], []
    c = {**COURSE, **d.get("course", {})}
    new = bool(d.get("audit"))
    tool = d.get("tool")
    if new and not tool:
        errs.append('"audit": true but no "tool" block (course and key area, or course and skill)')
    if tool:
        cfg = tools.get(tool.get("course"))
        if cfg is None:
            errs.append(f'tool.course "{tool.get("course")}" has no tools/generators/practice-pages/tool/<course>.json')
        elif not (tool.get("skill") or (tool.get("ka") and tool.get("unit"))):
            errs.append('"tool" needs "unit" and "ka" (key-area page) or "skill" (skills page)')
        elif tool.get("skill") and tool["skill"] not in [x["id"] for x in cfg.get("skills", [])]:
            errs.append(f'tool.skill "{tool["skill"]}" is not in tool/{tool["course"]}.json "skills"')
        elif tool.get("unit") and tool["unit"] not in [x["id"] for x in cfg.get("units", [])]:
            errs.append(f'tool.unit "{tool["unit"]}" is not in tool/{tool["course"]}.json "units"')
    seen = set()
    for kind, i in spec_items(d):
        iid = i.get("id", "?")
        if iid in seen:
            errs.append(f"{iid}: the id is used twice on the page")
        seen.add(iid)
        if kind == "mc":
            fb, key = i.get("fb") or [], i.get("key")
            if len(fb) != 5:
                errs.append(f'{iid}: {len(fb)} "fb" lines; the page draws A to E, so it needs 5')
            if key not in tuple(LETTERS):
                errs.append(f'{iid}: key "{key}" is not one of A to E')
            elif len(fb) == 5 and not strip_tags(fb[LETTERS.index(key)]).lstrip().startswith("Right."):
                errs.append(f'{iid}: the feedback for the key ({key}) must start "Right."')
        parts = i.get("parts")
        if parts and new:
            total = sum(x.get("marks", 0) for x in parts)
            if total != i.get("marks"):
                errs.append(f'{iid}: the parts add up to {total} marks but "marks" is {i.get("marks")}')
        if new and kind == "written" and not original(i) and not parts:
            errs.append(f'{iid}: a written item on a new page needs "parts" (label, marks, facility or null)')
    return [f"src/{sid}.json: {e}" for e in errs]


def check_all(specs, tools):
    errs = [e for d in specs for e in check_spec(d, tools)]
    for field, what in (("store", "store prefix"), ("out", "out path")):
        used = {}
        for d in specs:
            used.setdefault(d.get(field), []).append(d["_id"])
        for k, cfg in tools.items():
            if field == "out" and cfg.get("out"):
                used.setdefault(cfg["out"], []).append(f"tool/{k}")
        errs += [f'{what} "{v}" is used by {" and ".join(ids)}' for v, ids in sorted(used.items(), key=str) if len(ids) > 1]
    # One id, one question. Pages older than the tool may show the same question from two cuts of the paper
    # (same ref and marks: the first copy is used) or two halves of it under one id (tool/<course>.json
    # "rename" gives the second its own id in the pool). A new page gets neither allowance.
    imgs = {}
    for d in specs:
        for kind, i in spec_items(d):
            if not original(i):
                iid = pool_id(tools, d["_id"], i["id"])
                imgs.setdefault(iid, {}).setdefault(first_img(i), []).append((d, i))
    for iid, by in sorted(imgs.items()):
        uses = [u for us in by.values() for u in us]
        same = len({(i.get("ref"), i.get("marks")) for d, i in uses}) == 1
        if len(by) > 1 and (any(d.get("audit") for d, i in uses) or not same):
            where = "; ".join(f'{path} ({", ".join(d["_id"] for d, i in us)})' for path, us in sorted(by.items(), key=str))
            errs.append(f"item id {iid} is used with different crops: {where}. Same crop, or a different id")
    for k, cfg in tools.items():
        ids = {d["_id"] for d in specs}
        errs += [f'tool/{k}.json "pages": no spec called {x}' for x in sorted(cfg.get("pages", {})) if x not in ids]
    return errs


def pool_id(tools, sid, iid):
    for cfg in tools.values():
        if iid in cfg.get("rename", {}).get(sid, {}):
            return cfg["rename"][sid][iid]
    return iid


def pic(x):
    out = {k: x[k] for k in ("img", "w", "h", "minw", "alt") if k in x}
    if x.get("pieces"):
        out["pieces"] = [{k: p[k] for k in ("img", "w", "h")} for p in x["pieces"]]
    return out


LABEL = re.compile(r"\(([a-zA-Z]+)\)")
ROMAN = ("i", "ii", "iii", "iv", "v", "vi", "vii", "viii")


def part_keys(e):
    """The parts an item covers, as tuples: "(b)(ii)(A)" -> ("b", "ii", "A"). [()] is the whole question."""
    tail = re.sub(r"\(also .*", "", re.split(r"Question \d+", e["ref"], maxsplit=1)[-1])
    lead = [tuple(LABEL.findall(x)) for x in re.findall(r"(?:\([a-zA-Z]+\))+", tail)]
    out = [tuple(LABEL.findall(p["label"])) for p in e["parts"]]
    if out == [()]:
        return lead or [()]
    # a page that labels its parts "(i)" under "Question 14(c)"
    if len(lead) == 1 and all(k and k[0] in ROMAN for k in out) and lead[0][0] not in ROMAN:
        out = [lead[0] + k for k in out]
    return out


def part_order(k):
    return tuple(ROMAN.index(x) if x in ROMAN else ord(x[0]) for x in k)


def overlap(a, b):
    return any(x[:len(y)] == y or y[:len(x)] == x for x in a for y in b)


SENTENCE = re.compile(r"(?<=[.:!?])\s+(?=[A-Z<])")


def bracket(k):
    return "".join(f"({x})" for x in k)


def join_parts(keys):
    x = [bracket(k) for k in keys if k]
    return x[0] if len(x) == 1 else ", ".join(x[:-1]) + " and " + x[-1] if x else ""


def whole_lead(lead, held):
    """An item's lead note, for when its question is shown whole: a sentence that says which parts are on
    the page, or gives the answer to a part that is now on the screen, comes out."""
    out, cut = [], False
    for t in SENTENCE.split(lead):
        plain = strip_tags(t)
        named = set(re.findall(r"\(([a-h])\)", plain))
        if re.search(r"\b[Pp]arts?\b", plain) or (named and re.search(r"\bis |\bare ", plain)):
            cut = named <= held or bool(re.search(r"\bpages?\b|left out|in class|\bonly\b|practice|in S3|other parts?", plain))
        elif re.search(r"\bThis page\b|\bpractice page\b|Booklet|worksheets|[Dd]iagrams? belongs?|You (do not|only) need|^The stem", plain):
            cut = True
        elif not (cut and re.match(r"(It|They|Use|Do) ", plain)):
            cut = False
        if not cut:
            out.append(t)
    return " ".join(out).strip()


# sentences that place a question among the lessons and pages: the tool is not one of those pages
PAGE_ONLY = re.compile(r"^It draws on|\bLessons? \d|\b(?:practice|lab|light-years|spectra|telescopes) (?:pages?|sheet)\b|\bin class\b|\bnot in S3\b|"
                       r"\bleft out\b|\bnot shown here\b|\bother lessons?\b|\banother lesson\b|\bthis lesson\b|\byour (?:booklet|worksheets)\b|^Here it is in full|as here\.|"
                       r"\b(?:is|are)(?: also)? on [A-Z](?!pril|ugust)[^.]*?(?: \d| practice|, data and graphs| from space| as 20\d\d Question [^.]*)\.?$")


def tool_lead(lead):
    """A page's lead note as the tool shows it: "this page" means nothing there, and an open-ended question's
    hint that the answer is in "the ideas on this page" gives nothing."""
    lead = re.sub(r"\bThis page (?:uses|shows) (parts?)\b", lambda m: ("These are " if m.group(1) == "parts" else "This is ") + m.group(1), lead)
    lead = lead.replace("not on this page", "not shown here")
    lead = re.sub(r" ideas from Key Area \d", " ideas", lead)
    lead = re.sub(r"(?:^|(?<=\. ))They stay with the rest of the question\.|^Another real assignment task on [a-z ]*\.", "", lead).strip()
    lead = re.sub(r",? from (?:Booklet \d\w*|(?:Quantum|Stellar|Rotational|Electric|Magnetic|Waves)[a-z ]* \d)", "", lead)
    out = [t for t in SENTENCE.split(lead) if not re.search(r"\b[Tt]his page\b|^Do that part first", t) and not PAGE_ONLY.search(strip_tags(t))]
    return " ".join(out).strip()


def sit_lead(lead):
    """What is left of a note while a whole paper is being sat: only what a screen cannot give (a drawing's
    true size, paper to draw on) or the tool's data sheet does not (a value from that year's own sheet),
    never the working."""
    out = [re.sub(r": \d+ × [^.]*|, so [^.]*| \d+ × [^=]*= [^.]*\.", "", t) for t in SENTENCE.split(lead)
           if re.search(r"^Data sheet values? you need|^The charge on a |true size|measures (about )?\d|graph paper|jotter to the scale", t)]
    return " ".join(out).strip()


def exam_questions(key, cfg, items):
    """Find a question: the pool put back into exam questions, and those into papers. A question held
    only in parts is its parts in exam order; where one part is held twice (alone, and inside a longer
    item) the set that covers the most marks is used. A paper is "full" when its questions add up to the paper's marks."""
    papers, found, errs = cfg.get("papers", []), {}, []
    # "repeats": the SQA has used some questions in two papers. One item, one crop; it is listed under both.
    pool, again = {e["id"]: e for e in items}, []
    for r in cfg.get("repeats", []):
        for i in r["ids"]:
            if i in pool:
                again.append({**pool[i], "ref": r["ref"], "year": r["year"]})
            else:
                errs.append(f'tool/{key}.json "repeats": no item called {i}')
    # one paper can be written two ways ("Specimen Paper 2", "2019 Specimen Paper 2"): its number says the section
    number = lambda m: (re.search(r"(?:Paper|Section) (\d)$", m) or [0, "1"])[1]
    sects = {p["id"]: sorted({number(m) for m in p["match"]}) for p in papers}
    starts = sorted(((m, p["id"], sects[p["id"]].index(number(m))) for p in papers for m in p["match"]), key=lambda x: -len(x[0]))
    for e in items + again:
        m = re.match(r"(.*?),? *(?:Question (\d+)|Task (\d+))", e["ref"])
        hit = m and next(((p, n) for start, p, n in starts if m.group(1).rstrip(", ") == start), None)
        if not hit:
            errs.append(f'{e["id"]}: "{e["ref"]}" is in no paper of tool/{key}.json "papers"')
            continue
        num = int(m.group(2) or m.group(3))
        name = e["ref"] if m.group(3) else f"{m.group(1).rstrip(', ')}, Question {num}"
        k = (hit[0], hit[1], e["year"] if m.group(3) else 0, num)
        found.setdefault(k, {"ref": name, "items": []})["items"].append(e)
    order = {p["id"]: n for n, p in enumerate(papers)}
    questions, held = [], {}
    for k in sorted(found, key=lambda k: (order[k[0]], k[1], -k[2], k[3])):
        its = found[k]["items"]
        keys = {e["id"]: part_keys(e) for e in its}
        best = []
        def pick(rest, chosen):
            nonlocal best
            if not rest:
                mk = lambda c: (sum(e["marks"] for e in c), -len(c))
                if mk(chosen) > mk(best):
                    best = chosen
                return
            e, rest = rest[0], rest[1:]
            if not any(overlap(keys[e["id"]], keys[c["id"]]) for c in chosen):
                pick(rest, chosen + [e])
            pick(rest, chosen)
        pick(sorted(its, key=lambda e: -e["marks"]), [])
        best.sort(key=lambda e: part_order(min(keys[e["id"]], key=part_order)))
        name = found[k]["ref"]
        said = {e["id"]: join_parts(keys[e["id"]]) for e in its}
        q = {"id": "-".join([k[0], f"s{k[1] + 1}"] + ([str(k[2])] if k[2] else []) + [f"q{k[3]}"]), "p": k[0],
             "ref": best[0]["ref"] if len(best) == 1 else name, "ids": [e["id"] for e in best]}
        if len(best) > 1:
            if any(e["type"] == "mc" for e in best):
                errs.append(f'{q["id"]}: a multiple choice question cannot be shown in parts ({q["ids"]})')
            # the marks buttons need the full label when several parts are on one screen: "(c)(i)", not "(i)" or "whole question"
            q["labels"] = {e["id"]: [bracket(x) for x in keys[e["id"]]] if len(keys[e["id"]]) == len(e["parts"]) else [said[e["id"]]]
                           for e in best}
            if any(sum(1 for _ in q["labels"][e["id"]]) != len(e["parts"]) for e in best):
                errs.append(f'{q["id"]}: the part labels do not fit the marks ({q["labels"]})')
            q["leads"] = {e["id"]: whole_lead(e.get("lead", ""), {x[0] for e2 in best for x in keys[e2["id"]] if x}) for e in best}
            q["leads"] = {i: t for i, t in q["leads"].items() if t}
        sit = {e["id"]: sit_lead(e.get("lead", "")) for e in best}
        if any(sit.values()):
            q["sit"] = {i: t for i, t in sit.items() if t}
        run = [x for e in best for x in keys[e["id"]]]
        if [part_order(x) for x in run] != sorted(part_order(x) for x in run):
            q["order"] = "The parts are in this order here: " + ", ".join(bracket(x) for x in run) + "."
        if q["id"] in cfg.get("order_notes", {}):
            q["order"] = (q.get("order", "") + " " + cfg["order_notes"][q["id"]]).strip()
        q["at"] = {i: t for i, t in said.items() if t}
        other = [e["id"] for e in its if e not in best]
        if other:
            q["also"] = other                # the same marks held another way: filters look at these too
        questions.append(q)
        held[k[0]] = held.get(k[0], 0) + sum(e["marks"] for e in best)
    out = []
    for p in papers:
        if p["id"] not in held:
            continue
        x = {f: p[f] for f in ("id", "name", "year", "marks", "minutes") if f in p}
        x["held"] = held[p["id"]]
        if x.get("marks") and x["held"] > x["marks"]:
            errs.append(f'tool/{key}.json: paper {p["id"]} holds {x["held"]} marks of {x["marks"]}')
        x["full"] = bool(x.get("marks")) and x["held"] == x["marks"]
        out.append(x)
    return out, questions, errs


def tool_data(key, cfg, specs):
    """The course's pool: every official item on its practice and skills pages, once each. The key-area
    page's copy wins (it gives the page and the key area); a skills page adds its skill."""
    units = [u["id"] for u in cfg.get("units", [])]
    skill_ids = [x["id"] for x in cfg.get("skills", [])]
    code_skill = {code: x["id"] for x in cfg.get("skills", []) for code in x.get("codes", [])}
    pages = []                                # (is a skills page, spec id, spec, tag)
    for d in specs:
        t = d.get("tool") if d.get("tool", {}).get("course") == key else cfg.get("pages", {}).get(d["_id"])
        if t:
            pages.append((1 if t.get("skill") else 0, d["_id"], d, t))
    pages.sort(key=lambda x: (x[0], x[1]))
    kas, items, errs, unsplit = {}, {}, [], []
    for is_skill, sid, d, t in pages:
        url = "/" + d["out"]
        on = audit(d, {**COURSE, **d.get("course", {})})
        if not is_skill and t["ka"] not in kas:
            if t.get("unit") not in units:
                errs.append(f'src/{sid}.json: unit "{t.get("unit")}" is not in tool/{key}.json "units"')
            kas[t["ka"]] = {"id": t["ka"], "unit": t.get("unit", ""), "name": t.get("ka_name", t["ka"]), "page": url}
        for kind, i in spec_items(d):
            if original(i):
                continue
            pid = cfg.get("rename", {}).get(sid, {}).get(i["id"], i["id"])
            extra = cfg.get("items", {}).get(pid, {})
            # bank skill codes become the course's skill ids; a code no skill takes is left out of the data file
            tags = [code_skill.get(x, x) for x in extra.get("skills", i.get("skills", []))]
            tags = [x for x in tags if x in skill_ids]
            if is_skill:
                tags.append(t["skill"])
            if pid in items:
                e = items[pid]
                e["skills"] += [x for x in tags if x not in e["skills"]]
                e["a"] = e["a"] or bool(extra.get("a", i.get("a", False)))
                continue
            if on:
                i = label_2021([i])[0]
            parts = extra.get("parts") or i.get("parts")
            if extra.get("parts") and sum(x["marks"] for x in parts) != i["marks"]:
                errs.append(f'{pid}: the parts in tool/{key}.json add up to {sum(x["marks"] for x in parts)} marks, the item has {i["marks"]}')
            if not parts or sum(x.get("marks", 0) for x in parts) != i["marks"]:
                parts = [{"label": "whole question", "marks": i["marks"]}]   # an older item with no full list of parts
                if kind == "written" and i["marks"] > 1:
                    unsplit.append(pid)
            e = {"id": pid, "type": kind, "ref": i["ref"], "year": i["year"], "marks": i["marks"],
                 "unit": i.get("unit", "") if is_skill else t.get("unit", ""),
                 "ka": i.get("ka", "") if is_skill else t["ka"],
                 "skills": tags, "a": bool(extra.get("a", i.get("a", False))),
                 "page": f'{url}#{i["id"]}', "q": pic(i)}
            if i.get("lead"):
                e["lead"] = i["lead"]
            if kind == "mc":
                e["key"], e["fb"] = i["key"], list(i["fb"])
            if i.get("mi"):
                e["mi"] = pic(i["mi"])
            if i.get("mi_note"):
                e["mi_note"] = i["mi_note"]
            e["parts"] = [{"label": x["label"], "marks": x["marks"]} for x in parts]
            items[pid] = e
    extra_file = TOOL_ITEMS / f"{key}.json"
    for i in json.loads(extra_file.read_text(encoding="utf-8"))["items"] if extra_file.exists() else []:
        # "page": the practice page a question goes with, when it is not the first page of its key area. An
        # experiment question with no key area must have one, as on the skills pages
        skill_only = not i["ka"] and not i["unit"] and i["skills"] and i.get("page")
        if i["id"] in items or not skill_only and (i["ka"] not in kas or i["unit"] != kas[i["ka"]]["unit"]):
            errs.append(f'tool-items/{key}.json: {i["id"]} has an id already used, or a key area and unit with no page')
            continue
        e = {**{k: i[k] for k in ("id", "type", "ref", "year", "marks", "unit", "ka")}, "skills": list(i["skills"]),
             "a": i["a"], "page": i.get("page") or kas[i["ka"]]["page"], "q": pic(i)}
        for k in ("lead", "mi_note"):
            if i.get(k):
                e[k] = i[k]
        if i.get("replaces"):
            old = [i["replaces"]] if isinstance(i["replaces"], str) else i["replaces"]
            if any(x not in items for x in old):
                errs.append(f'tool-items/{key}.json: {i["id"]} replaces "{old}", which is on no page')
                continue
            e["page"] = [items.pop(x)["page"] for x in old][0]
        if i["type"] == "mc":
            fb = i.get("fb") or []
            if len(fb) != 5 or i.get("key") not in tuple(LETTERS) or not strip_tags(fb[LETTERS.index(i["key"])]).startswith("Right."):
                errs.append(f'tool-items/{key}.json: {i["id"]} needs a key and five feedback lines, the key\'s starting "Right."')
            e["key"], e["fb"] = i["key"], fb
        else:
            e["mi"] = pic(i["mi"])
        e["parts"] = i.get("parts") or [{"label": "whole question", "marks": i["marks"]}]
        if sum(x["marks"] for x in e["parts"]) != i["marks"]:
            errs.append(f'tool-items/{key}.json: the parts of {i["id"]} do not add up to {i["marks"]} marks')
        items[i["id"]] = e
    # a question that sits on one key area's page but is about another ("move"): listed under the other in the tool
    for i, k in cfg.get("move", {}).items():
        if i in items and k in kas:
            items[i]["ka"], items[i]["unit"] = k, kas[k]["unit"]
        else:
            errs.append(f'tool/{key}.json: "move" names {i} or "{k}", which is not in the tool')
    # key areas in course order: "ka_order" where the config gives one, then unit by unit as first met
    given = cfg.get("ka_order", [])
    met = list(kas)
    rank = lambda k: (given.index(k) if k in given else len(given),
                      units.index(kas[k]["unit"]) if kas[k]["unit"] in units else len(units), met.index(k))
    ka_list = [kas[k] for k in sorted(kas, key=rank)]
    place = {k["id"]: n for n, k in enumerate(ka_list)}
    # a skill can list its questions here ("items"), on top of those its codes and its pages give it
    for x in cfg.get("skills", []):
        for i in x.get("items", []):
            if i in items:
                items[i]["skills"].append(x["id"])
            else:
                errs.append(f'tool/{key}.json: skill "{x["id"]}" lists {i}, which is not in the tool')
        # and leave out ones a page or code gives it that do not ask for that skill ("not")
        for i in x.get("not", []):
            if i in items and x["id"] in items[i]["skills"]:
                items[i]["skills"] = [y for y in items[i]["skills"] if y != x["id"]]
            else:
                errs.append(f'tool/{key}.json: skill "{x["id"]}" leaves out {i}, which does not have it')
    for e in items.values():
        if e["ka"] and e["ka"] not in place:
            errs.append(f'{e["id"]}: key area "{e["ka"]}" has no key-area page in {key}')
        e["skills"] = sorted(set(e["skills"]), key=lambda x: (skill_ids.index(x) if x in skill_ids else len(skill_ids), x))
    pool = sorted(items.values(), key=lambda e: (place.get(e["ka"], len(place)), e["type"], e["id"]))
    for e in pool:
        if e.get("lead"):
            e["lead"] = tool_lead(e["lead"])
            if not e["lead"]:
                del e["lead"]
    papers, questions, more = exam_questions(key, cfg, pool)
    errs += more
    data = {"course": key, "name": cfg["name"], "ns": cfg["ns"], "badge": cfg["badge"],
            "units": [{k: u[k] for k in ("id", "name", "theme") if u.get(k)} for u in cfg.get("units", [])],
            "key_areas": ka_list,
            "skills": [{"id": x["id"], "name": x["name"]} for x in cfg.get("skills", [])],
            "sheets": cfg.get("sheets", []), "papers": papers, "questions": questions, "items": pool}
    if unsplit:                               # not in the data file: for the person switching the course on
        print(f'tool/{key}.json: {len(unsplit)} written question(s) of more than 1 mark have no parts in their spec or in '
              f'"items", so the tool marks each as a whole question: {", ".join(unsplit)}', file=sys.stderr)
    return data, errs


def dump(data):
    """Stable JSON, one unit, key area, skill, sheet or question to a line, so a change reads as a short diff."""
    one = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    rows = []
    for k, v in data.items():
        if isinstance(v, list):
            inner = ",\n".join("  " + one(x) for x in v)
            rows.append(f' {one(k)}: [\n{inner}\n ]' if v else f' {one(k)}: []')
        else:
            rows.append(f' {one(k)}: {one(v)}')
    return "{\n" + ",\n".join(rows) + "\n}\n"


def write_tools(specs, tools):
    """Data file and tool page for every course that is switched on."""
    live = {k: cfg for k, cfg in tools.items() if cfg.get("on")}
    if not live:
        return
    built, errs = {}, []
    for k, cfg in live.items():
        built[k], e = tool_data(k, cfg, specs)
        errs += e
        if not built[k]["items"]:
            errs.append(f"tool/{k}.json is on but the course has no official item on any page")
    stop(errs)
    sys.dont_write_bytecode = True         # no __pycache__ beside the generator: regen_all --check wants a clean tree
    sys.path.insert(0, str(HERE))
    from tool_page import tool_page        # the question-tool page; only needed once a course is on
    for k, cfg in live.items():
        data = built[k]
        text = dump(data)
        f = REPO / DATA_DIR / f"{k}.json"
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(text, encoding="utf-8")
        print(f.relative_to(REPO))
        its = data["items"]
        summary = {"course": k, "data": f"/{DATA_DIR}/{k}.json",
                   "v": hashlib.sha1(text.encode("utf-8")).hexdigest()[:10],
                   "items": len(its), "mc": sum(1 for x in its if x["type"] == "mc"),
                   "written": sum(1 for x in its if x["type"] == "written"),
                   "marks": sum(x["marks"] for x in its), "a_items": sum(1 for x in its if x["a"]),
                   "units": len(data["units"]), "key_areas": len(data["key_areas"]), "skills": len(data["skills"])}
        out = REPO / cfg["out"]
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(tool_page({**cfg, "key": k}, summary), encoding="utf-8")
        print(out.relative_to(REPO))


def stop(errs):
    if errs:
        print("practice-pages/build.py: nothing more written, fix these first:", file=sys.stderr)
        for e in errs:
            print("  " + e, file=sys.stderr)
        sys.exit(1)


def main():
    args = [a for a in sys.argv[1:] if a != "--tool"]
    tool_only = "--tool" in sys.argv[1:]
    every = sorted(p.stem for p in (HERE / "src").glob("*.json"))
    tools = load_tools()
    if args:                               # named pages only: their own checks, no question tool files
        specs = [load_spec(i) for i in args]
        stop([e for d in specs for e in check_spec(d, tools)])
    else:
        specs = [load_spec(i) for i in every]
        stop(check_all(specs, tools))
    for d in [] if tool_only else specs:
        out = REPO / d["out"]
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(page(d), encoding="utf-8")
        print(out.relative_to(REPO))
    if not args:
        write_tools(specs, tools)


if __name__ == "__main__":
    main()
