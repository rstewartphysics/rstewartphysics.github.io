"""Writes classes/electronics/glossary.html: every word from the Electronics pages' Key words tables (PLAN-ELEC 5c,
teacher 17 Dec 2026: the glossary gathers every Key words word, each linked to the page that teaches it), plus the few
words in extras.json that no Key words table holds. Run after any Key words table changes:

    python3 tools/generators/elec-glossary/build.py
"""
import html, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parents[3]
EL = ROOT / 'classes/electronics'
HERE = pathlib.Path(__file__).resolve().parent

# course order (the unit hubs' order); a word on several pages takes its meaning from the first
ORDER = ['quantities', 'resistor-networks', 'testing', 'construction', 'voltage-dividers', 'transistor-switching',
         'simulation', 'magnetism-and-relays', 'signals-and-capacitors', 'logic-gates', 'block-diagram-builder',
         'op-amp-comparator', '555-monostable', '555-astable', '555-bistable', 'learn-to-test', 'practise-testing',
         '555-monostable-build', '555-astable-build', 'wiring-and-soldering', 'layout-diagrams', 'planning', 'symbols']
# the same word written two ways: one entry
SYMS = 'Signs and numbers'   # the heading for words that start with a sign, a number or µ
SAME = {'frequency (f)': 'frequency', 'period (t)': 'period'}

# a word whose first meaning is true for one of its pages only
MEANING = {'charge': 'C1 fills up and the voltage across it rises. Monostable: through R2. Astable: through R1 and R2.'}

def plain(s): return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', s)).strip()

def pages():
    names = [p.stem for p in EL.glob('*.html')]
    return [n for n in ORDER if n in names] + sorted(n for n in names if n not in ORDER and n != 'glossary')

def title(src, name):
    m = re.search(r'band-banner\.html[^%]*?title="([^"]+)"', src)
    return html.unescape(m.group(1)) if m else name

def gather():
    words = {}
    for name in pages():
        src = (EL / f'{name}.html').read_text()
        t = title(src, name)
        for m in re.finditer(r'<div class="keywords".*?</table>', src, re.S):
            secs = list(re.finditer(r'<section[^>]*\bid="([^"]+)"', src[:m.start()]))
            href = f'/classes/electronics/{name}.html' + (f'#{secs[-1].group(1)}' if secs else '')
            # the relays page's devices table has two meaning columns: "what the coil's field does" and "you get"
            for w, d, d2 in re.findall(r'<tr><th scope="row">(.*?)</th><td>(.*?)</td>(?:<td>(.*?)</td>)?</tr>', m.group(0), re.S):
                if d2: d = f'a coil whose magnetic field {d.strip()} You get {d2.strip()}'
                word = w.strip(); key = SAME.get(plain(word).lower(), plain(word).lower())
                e = words.setdefault(key, {'word': word, 'meaning': d.strip(), 'links': []})
                if '(' in plain(word) and '(' not in plain(e['word']): e['word'] = word
                if not any(l[0].split('#')[0] == href.split('#')[0] for l in e['links']): e['links'].append((href, t))
    for word, meaning, page in json.loads((HERE / 'extras.json').read_text()):
        key = plain(word).lower()
        if key in words: continue
        src = (EL / page).read_text()
        words[key] = {'word': html.escape(word, quote=False), 'meaning': html.escape(meaning, quote=False),
                      'links': [(f'/classes/electronics/{page}', title(src, page))]}
    for key, meaning in MEANING.items(): words[key]['meaning'] = meaning
    return words

def sort_key(e):
    return plain(html.unescape(e['word'])).lower()

def letter(e):
    c = sort_key(e)[:1]
    return c.upper() if c.isascii() and c.isalpha() else '#'

def build():
    words = sorted(gather().values(), key=sort_key)
    groups = {}
    for e in words: groups.setdefault(letter(e), []).append(e)
    order = sorted(groups, key=lambda c: (c == '#', c))
    az = ''.join(f'<a class="subnav-link" href="#L-{"num" if c == "#" else c}">{SYMS if c == "#" else c}</a>' for c in order)
    body = []
    for c in order:
        gid = 'num' if c == '#' else c
        items = []
        for e in groups[c]:
            links = ' · '.join(f'<a href="{h}">{html.escape(t, quote=False)}</a>' for h, t in e['links'])
            m = e['meaning']; m = m[:1].upper() + m[1:]
            items.append(f'          <div class="gloss-item"><dt>{e["word"]}</dt><dd>{m}'
                         f'<span class="gloss-where">Learn it: {links}</span></dd></div>')
        body.append(f'      <div class="gloss-group" id="L-{gid}">\n        <h2 class="gloss-letter">{SYMS if c == "#" else c}</h2>\n'
                    f'        <dl class="gloss-list">\n' + '\n'.join(items) + '\n        </dl>\n      </div>')
    page = (HERE / 'template.html').read_text()
    page = page.replace('{{AZ}}', az).replace('{{BODY}}', '\n'.join(body)).replace('{{N}}', str(len(words)))
    (EL / 'glossary.html').write_text(page)
    print(f'wrote classes/electronics/glossary.html: {len(words)} words, {len(order)} letters')

if __name__ == '__main__':
    build()
