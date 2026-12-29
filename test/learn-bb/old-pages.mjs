// The two old planner pages share one saved record.  Saving on one, or on Learn Breadboard, must leave the other's board alone.
//   node test/planner/run.mjs --serve   then   node test/learn-bb/old-pages.mjs <page url>
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), base = process.argv[2].replace(/[^/]*$/, '');
let n = 0, bad = 0; const is = (what, got, want) => { n++; if (got !== want) { bad++; console.log(`FAIL ${what}\n   got  ${got}\n   want ${want}`); } };
const c = await browser.newContext({ viewport: { width: 1180, height: 760 } }), p = await c.newPage(), kept = () => p.evaluate(() => { const w = JSON.parse(localStorage.getItem('el-sbd-v1') || '{"work":{}}').work; return Object.keys(w).filter(k => /__free/.test(k)).sort().map(k => k + ':' + w[k].title).join(); });
let name = ''; p.on('dialog', d => d.type() === 'prompt' ? d.accept(name) : d.accept());
const save = async (file, title) => { name = title; await p.goto(base + file); await p.waitForLoadState('load'); await p.evaluate(() => document.getElementById('btnSaveFile').click()); await p.waitForTimeout(300); };
await save('stripboard-planner.html', 'S'); is('stripboard saved', (await kept()).split(',').length, 1);
await save('breadboard-planner.html', 'B'); const two = await kept(); is('both are kept', two.split(',').length + (/S/.test(two.split(',').join()) && /:B/.test(two) && /:S/.test(two) ? ' ok' : ' ' + two), '2 ok');
await save('stripboard-planner.html', 'S2'); is('and after the first is saved again', /:B(,|$)/.test(await kept()) && /:S2/.test(await kept()), true); const was = await p.evaluate(() => localStorage.getItem('el-sbd-v1'));
await p.goto(process.argv[2]); await p.waitForSelector('body[data-ready]'); await p.click('#lrn-convert'); await p.evaluate(() => { const e = LEARN.list[0]; PL.setProject(SBD.learn.project(e.q, e.y)); }); await p.click('#checkbtn');
is('Learn Breadboard never writes the old record', await p.evaluate(() => localStorage.getItem('el-sbd-v1')), was);
console.log(bad ? `${bad} FAILED of ${n}` : `ok  ${n} old page checks`); await browser.close(); process.exit(bad ? 1 : 0);
