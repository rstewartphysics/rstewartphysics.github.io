"""Lessons page: one card per topic, one row per deck part (HIGHER-HUB-PRACTICE-PLAN, 23 Nov 2026).

    python3 tools/generators/lessons/build.py          every src/*.json
    python3 tools/generators/lessons/build.py higher   one course (or ah)
    python3 tools/generators/lessons/build.py s3-n5    S3 & N5 page, from _data/s3-n5/hub.json

Writes the cards between the <!-- lessons:start --> and <!-- lessons:end --> markers of the
course's slides page; the page's head, banner and credits stay hand-written. Edit the JSON,
never the cards. deck-ship and the practice-page skill add rows here.
Standard library only (CI re-runs it).
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
START, END = "<!-- lessons:start -->", "<!-- lessons:end -->"
NEW_TAB = "Opens in a new tab"
# old deck address -> notes page, written by ../notes/build.py: a lesson in it links to its notes, not the PDFs
NOTES = json.loads((REPO / "_data" / "notes-pages.json").read_text(encoding="utf-8"))


def plain(s):
    return re.sub(r"&amp;", "and", re.sub(r"<[^>]+>", "", s)).replace("&rsquo;", "'").replace("’", "'")


def pill(href, text, label, new_tab=True):
    tgt = ' target="_blank" rel="noopener"' if new_tab else ""
    arrow = "↗" if new_tab else "→"
    return (f'<a class="deck-pill" href="{href}"{tgt}\n'
            f'                   aria-label="{label}">{text} <span aria-hidden="true">{arrow}</span></a>')


def part_row(c, t, p, n, multi):
    base = c["base"] + p["file"]
    who = t.get("say") or plain(t["name"])
    if multi:
        who = f'{who} {n}, {p.get("say") or plain(p["name"])}'
    slides = f'{p["count"]} slides'
    pills = [pill(base + ".pdf", "Slides", f"{who} — slides, PDF, {slides}. {NEW_TAB}")]
    if p.get("answers"):
        pills.append(pill(base + "-answers.pdf", "With answers", f"{who} — slides with answers, PDF, {slides}. {NEW_TAB}"))
    pr = p.get("practice")
    if isinstance(pr, list):        # one deck in several parts: a Practice pill per part (AH j)
        pills += [pill(x["href"], x["label"], f'{who} — {x["say"]} practice page', new_tab=False) for x in pr]
    elif pr:
        pills.append(pill(pr["href"], "Practice", f"{who} — practice page", new_tab=False))
    rid = f'{t["id"]}-{n}' if multi else f'{t["id"]}-slides'
    name = (f'<span class="lp-name"><span class="lp-num" aria-hidden="true">{n}</span>{p["name"]}</span>'
            if multi else "")
    pills_html = "\n                 ".join(pills)
    return f'''<li class="lesson-part" id="{rid}">
              {name}<span class="deck-meta">PDF · {slides}</span>
              <span class="deck-pills">
                 {pills_html}
              </span>
            </li>'''


def extra_row(e):
    return f'''<li class="lesson-part">
              <span class="lp-name">{e["label"]}</span><span class="deck-meta">PDF · {e["meta"]}</span>
              <span class="deck-pills">
                 {pill(e["href"], "PDF", f'{e["label"]}, {e["say"]} — PDF, {e["meta"]}. {NEW_TAB}')}
              </span>
            </li>'''


def as_list(pr):
    return pr if isinstance(pr, list) else [pr] if pr else []


def badges(t):
    ids = [x["badge"] for p in t.get("parts", []) if p.get("practice")
           for x in (p["practice"] if isinstance(p["practice"], list) else [p["practice"]])]
    ids += [x["badge"] for x in as_list(t.get("practice")) if x.get("badge")]   # a topic with no deck
    ids += [x["badge"] for x in [t.get("topic_page"), t.get("sim"), *t.get("tests", [])] if x and x.get("badge")]
    return " ".join(ids)


def topic_card(c, t):
    if t.get("soon"):
        return f'''<div class="lesson-card soon" id="{t["id"]}">
          <div class="lesson-head">
            <svg class="deck-ic" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><use href="#{t["icon"]}"/></svg>
            <span class="lesson-title"><span class="deck-name">{t["name"]}</span><span class="deck-meta">Coming soon</span></span>
          </div>
        </div>'''
    parts = t.get("parts", [])
    multi = len(parts) > 1
    rows = [part_row(c, t, p, n, multi) for n, p in enumerate(parts, 1)]
    rows += [extra_row(e) for e in t.get("extras", [])]
    tag = "ol" if multi else "ul"
    sim = ""
    if t.get("sim"):
        sim = (f'<a class="lesson-sim" href="{t["sim"]["href"]}">{t["sim"]["label"]} '
               f'<span aria-hidden="true">→</span></a>')
    more = []
    if not any(p.get("practice") for p in parts):        # D5: until the topic has practice pages
        if t.get("topic_page"):
            more.append(pill(t["topic_page"]["href"], "Topic page", f'{t.get("say") or plain(t["name"])} — topic page', False))
        for x in t.get("tests", []):
            more.append(pill(x["href"], x["label"], f'{t.get("say") or plain(t["name"])} — {x["label"].lower()}', False))
    more_html = ""
    if more:
        joined = "\n               ".join(more)
        more_html = f'''
          <div class="lesson-more deck-pills">
               {joined}
          </div>'''
    b = badges(t)
    battr = f' data-prog-badges="{b}"' if b else ""
    rows_html = "\n            ".join(rows)
    return f'''<article class="lesson-card" id="{t["id"]}" aria-labelledby="{t["id"]}-name"{battr}>
          <div class="lesson-head">
            <svg class="deck-ic" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><use href="#{t["icon"]}"/></svg>
            <span class="lesson-title"><h3 class="deck-name" id="{t["id"]}-name">{t["name"]}</h3>{sim}</span>
          </div>
          <{tag} class="lesson-parts">
            {rows_html}
          </{tag}>{more_html}
        </article>'''


def unit(c, u):
    cards = "\n\n        ".join(topic_card(c, t) for t in u["topics"])
    links = ""
    if u.get("unit_links"):
        ps = "\n             ".join(pill(x["href"], x["label"], f'{u.get("say") or plain(u["title"])} — {x["label"].lower()}', False)
                                   for x in u["unit_links"])
        links = f'''
      <div class="lesson-unit">
        <h3>Whole unit</h3>
        <div class="deck-pills">
             {ps}
        </div>
      </div>'''
    return f'''<section class="panel" id="{u["id"]}" aria-labelledby="{u["id"]}-title">
      <h2 id="{u["id"]}-title">{u["title"]}</h2>
      <p class="unit-note">{u["note"]}</p>

      <div class="lesson-list" aria-label="{u.get("say") or plain(u["title"])} lessons">
        {cards}
      </div>{links}
    </section>'''


# ---- body.ui Lessons (AH, PLAN-AH step 3): the ruled deck table of classes/n5-engineering/slides.html ----
# A course opts in with "ui": true. One row per deck; a topic with several decks or practice parts gets a heading
# row and numbered part rows. Labs, topic pages and tests share one quiet links row under the topic (no fills);
# topics still to come are one line under the table (teacher, 14 Dec: the first build read as clunky). No unit note:
# it repeated the topic titles (teacher, 14 Dec).

def cell(href, text, label, new_tab=True, cls="rc-link"):
    tgt = ' target="_blank" rel="noopener"' if new_tab else ""
    return f'<a class="{cls}" href="{href}"{tgt} aria-label="{label}">{text}</a>'


NONE = '<span class="rc-none" aria-hidden="true">–</span>'


def ui_row(rid, num, name, cells, badges="", head_tag="span", hid=None, cls=""):
    b = f' data-prog-badges="{badges}"' if badges else ""
    hid_attr = f' id="{hid}"' if hid else ""
    tag = "article" if head_tag == "h3" else "div"
    lab = f' aria-labelledby="{hid}"' if hid and tag == "article" else ""
    cs = "".join("\n          " + x for x in cells)
    return f'''<{tag} class="ruled-row{cls}" id="{rid}"{lab}>
          <span class="rc-num" aria-hidden="true">{num}</span>
          <{head_tag} class="rc-name"{hid_attr}{b}><span>{name}</span></{head_tag}>{cs}
        </{tag}>'''


def ui_deck_cells(c, who, p):
    base = c["base"] + p["file"]
    n = f'{p["count"]} slides'
    out = [cell(base + ".pdf", "Slides", f"{who} — slides, PDF, {n}. {NEW_TAB}")]
    out.append(cell(base + "-answers.pdf", "Answers", f"{who} — slides with answers, PDF, {n}. {NEW_TAB}")
               if p.get("answers") else NONE)
    return out


def ui_practice_cell(who, pr):
    return (cell(pr["href"], "Practice", f"{who} — practice page", False, "rc-link is-practice")
            if pr else NONE)


def ui_more(tid, links, cls=""):
    """links: (href, html text, aria label, badge, kind[, new_tab])"""
    out = []
    for href, text, label, badge, kind, *nt in links:
        b = f' data-prog-badges="{badge}"' if badge else ""
        k = f'<span class="rc-kind">{kind}</span> ' if kind else ""
        tgt = ' target="_blank" rel="noopener"' if nt and nt[0] else ""
        out.append(f'<a class="rc-more" href="{href}"{tgt} aria-label="{label}"{b}>{k}<span class="rc-txt">{text}</span></a>')
    joined = "\n            ".join(out)
    return f'''<div class="ruled-row is-more{cls}" id="{tid}-more">
          <span class="rc-links">
            {joined}
          </span>
        </div>'''


def ui_pills(items, cap, kind):
    """One cell, one or more pills. items: (href, text, aria, new_tab, cls). Several pills carry a caption that only
    phones show (desktop has the column heads)."""
    if not items:
        return NONE
    pills = "".join(cell(h, t, a, nt, cls) for h, t, a, nt, cls in items)
    c = f'<span class="rc-cap">{cap}</span>' if len(items) > 1 or kind == "more" else ""
    return f'<span class="rc-cell is-{kind}">{c}{pills}</span>'


def short_test(label):
    return label.replace("Practice test", "Test")


def ui_topic(c, t, practice_only=False, notes_col=False):
    """Teacher, 19 Dec 2026: one line per key area. Several decks or practice pages become numbered pills in their own
    cell; labs, topic pages, tests and sims sit in a More cell on the same line. The old part-row ids (#m-p1, #l-2,
    #pw6-more ...) stay as empty anchors in the row, so every practice page's back link still lands here."""
    tid, name = t["id"], t["name"]
    say = t.get("say") or plain(name)
    parts = t.get("parts", [])
    rid = tid if c.get("topic_ids") else f"{tid}-slides"
    multi = len(parts) > 1
    slides, answers, practice, anchors = [], [], [], []
    for n, p in enumerate(parts, 1):
        base, cnt = c["base"] + p["file"], f'{p["count"]} slides'
        who = f'{say} {n}, {p.get("say") or plain(p["name"])}' if multi else say
        txt = str(n) if multi else ""          # numbers, as Practice: the column head says what they are
        note = NOTES.get(base + ".pdf")
        slides.append((note, txt or "Notes", f"{who} — notes page", False, "rc-link") if note else
                      (base + ".pdf", txt or "Slides", f"{who} — slides, PDF, {cnt}. {NEW_TAB}", True, "rc-link"))
        if p.get("answers") and not note:
            answers.append((base + "-answers.pdf", txt or "Answers",
                            f"{who} — slides with answers, PDF, {cnt}. {NEW_TAB}", True, "rc-link"))
        if multi:
            anchors.append(f"{tid}-{n}")
        pr = p.get("practice")
        for k, x in enumerate(pr if isinstance(pr, list) else [pr] if pr else [], 1):
            many = isinstance(pr, list)
            label = (x["label"].replace("Practice ", "") if many else (str(n) if multi else "Practice"))
            whox = f'{say}, {x["say"].rstrip(",")}' if many else who
            practice.append((x["href"], label, f"{whox} — practice page", False, "rc-link is-practice"))
            if many:
                anchors.append(f"{tid}-p{k}")
    if t.get("notes"):                     # a notes page that never had a deck: its address is on the topic
        slides.append((t["notes"], "Notes", f"{say} — notes page", False, "rc-link"))
    # A key area or skill with no deck (practice pages job, 23 Dec 2026): "parts": [] and the practice page, or
    # a list of pages, on the topic itself. Same row, same anchors (#<id>-p<k> for a list).
    tp = t.get("practice")
    for k, x in enumerate(as_list(tp), 1):
        many = isinstance(tp, list)
        label = x["label"].replace("Practice ", "") if many else "Practice"
        whox = f'{say}, {x["say"].rstrip(",")}' if many else say
        practice.append((x["href"], label, f"{whox} — practice page", False, "rc-link is-practice"))
        if many:
            anchors.append(f"{tid}-p{k}")
    labs = t.get("labs", [])
    more = [(lab["href"], f"Lab {i}" if len(labs) > 1 else "Lab", f'Lab sheet: {plain(lab["label"])}', False, "rc-link is-more")
            for i, lab in enumerate(labs, 1)]
    if t.get("sim"):
        s = t["sim"]
        more.append((s["href"], "Simulation", f'{say} — {plain(s["label"]).lower()}', False, "rc-link is-more"))
    more += [(x["href"], x.get("short", "Printouts"), f'{say} — {x["say"]}, PDF. {NEW_TAB}', True, "rc-link is-more")
             for x in t.get("extras", [])]
    # The topic page and practice tests stay in the row when practice pages arrive (23 Dec 2026): they have no
    # other way in, and a page nothing links to fails the site audit. To retire one, take it out of the source.
    if t.get("topic_page"):
        more.append((t["topic_page"]["href"], "Topic page", f"{say} — topic page", False, "rc-link is-more"))
    more += [(x["href"], short_test(x["label"]), f'{say} — {x["label"].lower()}', False, "rc-link is-more")
             for x in t.get("tests", [])]
    if more:
        anchors.append(f"{tid}-more")
    b = badges(t)
    battr = f' data-prog-badges="{b}"' if b else ""
    anc = "".join(f'<span class="rc-anchor" id="{a}"></span>' for a in anchors if a != rid)
    cells = [ui_pills(slides, "Notes" if on_notes(c) else "Slides", "slides")]
    cells += [] if on_notes(c) else [ui_pills(answers, "Answers", "answers")]
    cells += [
             ui_pills(practice, "Practice", "practice"), ui_pills(more, "More", "more")]
    if practice_only:                      # a Skills group: no decks, so no empty Slides and Answers columns
        cells = ([ui_pills(slides, "Notes", "slides")] if notes_col else []) + [ui_pills(practice, "Practice", "practice")]
    cs = "".join("\n          " + x for x in cells)
    return [f'''<article class="ruled-row is-key" id="{rid}" aria-labelledby="{tid}-name">
          <h3 class="rc-name" id="{tid}-name"{battr}><span>{name}</span>{anc}</h3>{cs}
        </article>''']


def on_notes(c):
    """Every deck in the course has its notes page: the Slides and Answers columns become one Notes column."""
    return all(c["base"] + p["file"] + ".pdf" in NOTES for u in c["units"] for t in u["topics"] for p in t.get("parts", []))


def ui_unit(c, u):
    live = [t for t in u["topics"] if not t.get("soon")]
    soon = [t["name"] for t in u["topics"] if t.get("soon")]
    table = ""
    if live:
        only = bool(u.get("practice_only"))
        with_notes = only and any(t.get("notes") for t in live)
        rows = [r for t in live for r in ui_topic(c, t, only, with_notes)]
        if u.get("unit_links"):               # Higher H1: one links row for the whole unit, under its topics
            who = u.get("say") or plain(u["title"])
            rows.append(ui_more(u["id"], [(x["href"], x["label"], f'{who} — {x["label"].lower()}', x.get("badge", ""),
                                           "Whole unit" if i == 0 else "") for i, x in enumerate(u["unit_links"])],
                                " is-unit"))
        rows = "\n        ".join(rows)
        head = ('<div class="ruled-row ruled-head" aria-hidden="true"><span>Topic</span><span class="rc-c">Slides</span>'
                '<span class="rc-c">Answers</span><span class="rc-c">Practice</span><span class="rc-c">More</span></div>')
        cols = ""
        if on_notes(c):
            head = head.replace("Slides", "Notes").replace('<span class="rc-c">Answers</span>', "")
            cols = ' style="--cols:minmax(0,1fr) 11.2em 11.2em 13.2em"'
        if only:
            notes_head = '<span class="rc-c">Notes</span>' if with_notes else ""
            head = f'<div class="ruled-row ruled-head" aria-hidden="true"><span>{u.get("head", "Skill")}</span>{notes_head}<span class="rc-c">Practice</span></div>'
        table = f'''

      <div class="ruled is-decks {c.get("table_class", "is-lessons-ah")}"{cols if not only else ""}>
        {head}
        {rows}
      </div>'''
    later = ""
    if soon:
        names = soon[0] if len(soon) == 1 else ", ".join(soon[:-1]) + " and " + soon[-1]
        later = f'\n      <p class="rc-later"><b>Coming soon:</b> {names}.</p>'
    return f'''<section id="{u["id"]}" aria-labelledby="{u["id"]}-title">
      <h2 class="section-title" id="{u["id"]}-title">{u["title"]}</h2>{table}{later}
    </section>'''


def s3_card(base, l):
    who = l["name"]
    num = f'L{l["n"]} — ' if l["n"] else ""        # a unit's review deck has no lesson number
    n = f'{l["count"]} slides'
    ic = f'<svg class="deck-ic" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><use href="#{l["icon"]}"/></svg>'
    href = base + l["deck"] + ".pdf"
    if href in NOTES:
        pills = [f'<a class="deck-pill" href="{NOTES[href]}" aria-label="{who} — notes page">Notes</a>']
        if l.get("practice"):
            pills.append(f'<a class="deck-pill" href="{l["practice"]["href"]}" aria-label="{who} — practice page">Practice</a>')
        links = "\n              ".join(pills)
        return f'''<div class="deck-card" id="{l["id"]}">
          {ic}
          <span class="deck-txt">
            <span class="deck-name">{num}{who}</span>
            <span class="deck-pills">
              {links}
            </span>
          </span>
        </div>'''
    if not l["answers"] and not l.get("practice"):
        return f'''<a class="deck-card" id="{l["id"]}" href="{href}" target="_blank" rel="noopener"
           aria-label="{who} lesson slides — PDF, {n}. {NEW_TAB}">
          {ic}
          <span class="deck-txt"><span class="deck-name">{num}{who}</span><span class="deck-meta">PDF · {n}</span></span>
          <span class="go" aria-hidden="true">↗</span>
        </a>'''
    pills = [pill(href, "Notes and Questions", f"{who} — notes and questions, PDF, {n}. {NEW_TAB}")]
    if l["answers"]:
        pills.append(pill(base + l["deck"] + "-answers.pdf", "With Answers", f"{who} — with answers, PDF, {n}. {NEW_TAB}"))
    if l.get("practice"):
        pills.append(pill(l["practice"]["href"], "Practice", f"{who} — practice page", new_tab=False).replace(' <span aria-hidden="true">→</span>', ""))
    cls = "deck-card has-answers" if l["answers"] else "deck-card"
    pl = "\n              ".join(x.replace("\n                   ", "\n                 ") for x in pills)
    return f'''<div class="{cls}" id="{l["id"]}">
          {ic}
          <span class="deck-txt">
            <span class="deck-name">{num}{who}</span>
            <span class="deck-meta">PDF · {n}</span>
            <span class="deck-pills">
              {pl}
            </span>
          </span>
        </div>'''


def s3_practice(c, area, linked=()):
    """Practice pages in practise[] that no lesson links to: a key area with no slides yet, and the skills pages."""
    out = [f'''<a class="deck-card" href="{x["href"]}" aria-label="{x["title"]} — practice page">
          <svg class="deck-ic" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><use href="#{x["icon"]}"/></svg>
          <span class="deck-txt"><span class="deck-name">{x["title"]}</span><span class="deck-meta">Practice page</span></span>
          <span class="go" aria-hidden="true">→</span>
        </a>''' for x in c["practise"] if x["area"] == area and x["kind"] == "Practice page" and x["href"] not in linked]
    return "\n\n        ".join(out)


def s3_skills(c):
    cards = s3_practice(c, "skills")
    if not cards:
        return []
    return [('<section class="panel" id="skills" aria-labelledby="skills-title">\n      <h2 id="skills-title">Exam skills</h2>\n'
             '      <p class="unit-note">One page for each kind of exam question, with questions from the whole course.</p>\n\n'
             f'      <div class="deck-list" aria-label="Exam skills practice pages">\n        {cards}\n      </div>\n    </section>')]


def s3_area(c, a):
    linked = {l["practice"]["href"] for b in a.get("blocks", []) for l in b["lessons"] if l.get("practice")}
    more = s3_practice(c, a["id"], linked)
    if a["status"] != "live" and more:
        return (f'<section class="panel" id="{a["id"]}" aria-labelledby="{a["id"]}-title">\n'
                f'      <h2 id="{a["id"]}-title">{a["title"]}</h2>\n      <p class="unit-note">{a["outline"]} Notes are coming. Until then, each practice page says where to learn the topic.</p>\n\n'
                f'      <div class="deck-list" aria-label="{a["title"]} practice pages">\n        {more}\n      </div>\n    </section>')
    if a["status"] != "live":
        return (f'<section class="panel soon" id="{a["id"]}" aria-labelledby="{a["id"]}-title">\n'
                f'      <h2 id="{a["id"]}-title">{a["title"]}</h2>\n      <p class="unit-note">{c["soon_line"]}</p>\n    </section>')
    blocks = []
    for b in a["blocks"]:
        if not b["lessons"]:
            continue
        head = "" if b["title"] == a["title"] else f'\n      <h3 id="{b["id"]}">{b["title"]}</h3>'
        note = f'\n      <p class="unit-note">{b["note"]}</p>' if b.get("note") and head else ""
        cards = "\n\n        ".join(s3_card(c["base"], l) for l in b["lessons"])
        blocks.append(f'{head}{note}\n\n      <div class="deck-list" aria-label="{b["title"]} lessons">\n        {cards}\n      </div>')
    if more:
        blocks.append(f'\n      <h3 id="{a["id"]}-practice">More practice pages</h3>\n\n'
                      f'      <div class="deck-list" aria-label="More {a["title"]} practice pages">\n        {more}\n      </div>')
    return (f'<section class="panel" id="{a["id"]}" aria-labelledby="{a["id"]}-title">\n'
            f'      <h2 id="{a["id"]}-title">{a["title"]}</h2>\n      <p class="unit-note">{a["note"]}</p>'
            + "".join(blocks) + "\n    </section>")


def build_s3(name):
    c = json.loads((REPO / "_data" / "s3-n5" / "hub.json").read_text(encoding="utf-8"))
    path = REPO / c["page"]
    page = path.read_text(encoding="utf-8")
    a, b = page.index(START) + len(START), page.index(END)
    body = "\n\n    ".join([s3_area(c, x) for x in c["areas"]] + s3_skills(c))
    note = "\n    <!-- Generated by tools/generators/lessons/build.py from _data/s3-n5/hub.json. Do not edit. -->\n    "
    path.write_text(page[:a] + note + body + "\n    " + page[b:], encoding="utf-8")
    print(path.relative_to(REPO))


def build(name):
    if name == "s3-n5":
        return build_s3(name)
    c = json.loads((HERE / "src" / f"{name}.json").read_text(encoding="utf-8"))
    path = REPO / c["page"]
    page = path.read_text(encoding="utf-8")
    a, b = page.index(START) + len(START), page.index(END)
    body = "\n\n    ".join((ui_unit if c.get("ui") else unit)(c, u) for u in c["units"])
    note = f"\n    <!-- Generated by tools/generators/lessons/build.py from src/{name}.json. Do not edit. -->\n    "
    path.write_text(page[:a] + note + body + "\n    " + page[b:], encoding="utf-8")
    print(path.relative_to(REPO))


if __name__ == "__main__":
    for n in sys.argv[1:] or [*sorted(p.stem for p in (HERE / "src").glob("*.json")), "s3-n5"]:
        build(n)
