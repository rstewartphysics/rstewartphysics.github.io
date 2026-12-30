// "Check my board" switched off (check_my_board in _config.yml): nothing a pupil can see, press or hear offers it.
//   node test/planner/check-off.mjs <page url>        Works for both planners.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { ready } from './enter.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), url = process.argv[2], bread = /breadboard/.test(url);
const EX = JSON.parse(fs.readFileSync(path.join(root, 'assets/boards/planner/' + (bread ? 'breadboard-light-alarm.json' : 'light-alarm.json')), 'utf8'));
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await (await browser.newContext({ viewport: { width: 1180, height: 760 } })).newPage(), log = [];
page.on('pageerror', e => log.push(e.message)); page.on('request', r => { if (/planner-clips\/(bb-)?check\./.test(r.url())) log.push('asks for ' + r.url()); });
let n = 0, bad = 0; const is = (what, got, want) => { n++; if (!(want instanceof RegExp ? want.test(got) : got === want)) { bad++; console.log('FAIL ' + what + '\n   got  ' + got + '\n   want ' + want); } };
/* every word, label, tip and picture on the page.  "Check line" is the 50 mm line on a print, and "check your internet connection" is not this check. */
const OFFER = /check my board|\bchecks\b|(?<!aria-)\bchecked|check(s|ing)? (the|your) (wiring|board|layout|circuit)(?! yet)|problems? found|no problems|could damage parts|will not work|tidy up|checkbtn|\bfaults? (found|fixed)|(bb-)?check\.(jpg|mp4)/i;
const trace = async what => is(what + ': no trace', await page.evaluate(src => { const c = document.body.cloneNode(true); c.querySelectorAll('script,symbol').forEach(x => x.remove()); const m = new RegExp(src, 'i').exec(c.outerHTML.replace(/This planner does not check your circuit yet/g, '')); return m ? c.outerHTML.slice(Math.max(0, m.index - 60), m.index + 60) : ''; }, OFFER.source), '');
const LINE = /This planner does not check your circuit yet\. Do the short check and the voltage check on your board before you use it\./;
const links = q => page.evaluate(q => [...document.querySelectorAll(q + ' a')].map(a => a.getAttribute('href')).join(), q), TWO = '/classes/electronics/testing.html#before,/classes/electronics/testing.html#j5';

await page.goto(url); await page.waitForSelector('body[data-ready]');
await trace('opening note'); if (await page.locator('#news-go').count()) await page.click('#news-go');
await trace('rules box'); is('the rules say so', await page.locator('#pop').innerText(), LINE); is('the rules link to the two checks', await links('#pop ol'), TWO);
await ready(page); await trace('empty board');
is('the line is where the button was', await page.locator('.tools .nocheck').innerText(), LINE); is('and links to the two checks', await links('.tools .nocheck'), TWO);
for (const h of TWO.split(',')) { const r = await page.request.get(new URL(h, url).href); is(h + ' is on the site', r.status() + ' ' + (await r.text()).includes(`id="${h.split('#')[1]}"`), '200 true'); }
await page.evaluate(p => PL.setProject(p), EX);
const tabs = () => page.evaluate(() => [...document.querySelectorAll('#ptabs button')].map(b => b.textContent).join());
is('two tabs', await tabs(), 'Details,Lists'); await trace('example');
await page.click('#ptabs [data-ptab=lists]'); for (const t of ['parts', 'conn', 'links', 'wires', 'test']) { await page.click(`#info [data-ltab=${t}]`); await trace('Lists, ' + t); }
await page.click('#ptabs [data-ptab=details]'); for (const id of await page.evaluate(() => PL.state.proj.boards[0].parts.map(p => p.id))) { await page.evaluate(id => { PL.state.sel = { t: 'part', id }; PL.panel(); PL.overlay(); }, id); await trace('Details of ' + id); }
await page.focus('#pl-sheet');
for (const k of [...'abcdefghijklmnopqrstuvwxyz0123456789[]/?', 'Tab', 'Enter', 'F1']) { await page.keyboard.press('Escape'); await page.keyboard.press(k); is('key ' + k + ' opens no check', await page.evaluate(() => PL.state.ptab + document.querySelectorAll('.checks,.prob').length), /^(details|lists)0$/); }
for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
await page.evaluate(() => PL.check()); is('nor does the console', await tabs() + await page.evaluate(() => PL.state.ptab), /^Details,Lists(details|lists)$/); await trace('after every key');
await page.click('#printbtn'); await trace('Print box'); await page.evaluate(() => PL.buildPrint()); await trace('the print');
is('the print says it was not checked', await page.evaluate(() => document.getElementById('printout').textContent), LINE); await page.keyboard.press('Escape');
for (const b of ['#pl-tab-all', '#projbtn', '#howtobtn']) if (b !== '#pl-tab-all' || await page.locator(b).count()) { await page.click(b); await trace(b); if (b !== '#pl-tab-all') await page.keyboard.press('Escape'); }
const how = await page.evaluate(() => { const h = document.getElementById('howto'); return [...h.querySelectorAll('.step h4')].map(x => parseInt(x.textContent)).join() + ' ' + h.textContent; });
is('the steps still count up', how, bread ? /^1,2,3,4,5,6,7,8,9,10 / : /^1,2,3,4,5,6,7,8,9,10,11 /); is('How to use says so', how, LINE);
is('the board line is not cut off', await page.evaluate(() => { const a = document.querySelector('.nocheck').getBoundingClientRect(); return a.bottom <= innerHeight + 1 && a.right <= innerWidth && a.height > 0; }), true);
is('nothing wrong in the browser', log.join(), '');
await browser.close(); console.log(`${n - bad} of ${n} ok`); process.exit(bad ? 1 : 0);
