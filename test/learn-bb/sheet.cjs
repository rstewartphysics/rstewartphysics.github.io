// Contact sheet of the worked layouts, each beside its circuit diagram.   node test/learn-bb/sheet.cjs <out folder>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const E = path.resolve(__dirname, '../../tools/generators/stripboard/engine') + '/', out = process.argv[2];
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), p = await b.newPage({ viewport: { width: 1640, height: 1000 }, deviceScaleFactor: 2 });
  await p.setContent('<style>body{margin:16px;font:16px "Trebuchet MS",sans-serif;background:#fbf8f2}.g{display:grid;grid-template-columns:1fr 1fr;gap:16px}.k{background:#fff;border:1px solid #bbb;border-radius:6px;padding:10px;display:grid;grid-template-columns:190px 1fr;gap:10px;align-items:center}.k h2{grid-column:1/-1;margin:0;font-size:17px}.k svg{max-width:100%;height:auto}</style><div class="g"></div>');
  for (const f of ['sbd-engine', 'sbd-render', 'sbd-circuit', 'sbd-project', 'sbd-project-checks', 'sbd-project-render', 'questions', 'learn-boards', 'learn-boards-bb', 'sbd-learn']) await p.addScriptTag({ path: E + f + '.js' });
  const ids = await p.evaluate(() => { const st = document.createElement('style'); st.textContent = SBD.render.STYLE; document.head.appendChild(st);
    QUESTIONS.forEach((q0, i) => { const y = LEARN_BOARDS_BB[q0.id], q = SBD.learn.question(q0, y), m = SBD.project.build(SBD.learn.project(q, y)), d = SBD.learn.diagram(q), k = document.createElement('div'); k.className = 'k'; k.id = q.id;
      k.innerHTML = `<h2>${i + 1}. ${q.title} (half board)</h2><svg class="sbd-circ" viewBox="${d.x} 0 ${d.w} ${d.h}">${d.body}</svg><div>${SBD.projectRender.board(m, 1, { scale: 1, shortPads: true }).svg}</div>`;
      document.querySelector('.g').appendChild(k); }); return QUESTIONS.map(q => q.id); });
  fs.mkdirSync(out, { recursive: true });
  for (let i = 0; i < ids.length; i += 6) { await p.evaluate(a => document.querySelectorAll('.k').forEach((k, j) => k.style.display = j >= a && j < a + 6 ? '' : 'none'), i); await p.screenshot({ path: path.join(out, `boards-${i / 6 + 1}.png`), fullPage: true }); }
  await b.close();
})();
