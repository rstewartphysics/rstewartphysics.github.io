// Runs every planner page test at once, against this checkout, with no Jekyll build.
//   node test/planner/run.mjs [names...]      e.g. node test/planner/run.mjs edit save
// --page <file> tests another page in classes/electronics.  The breadboard page has its own suites, in test/breadboard:
//   node test/planner/run.mjs --page breadboard-planner-beta.html [names...]
// "Check my board" is a switch, check_my_board in _config.yml.  The suites press it, so they get the page with it on;
// check-off tests the page with it off.  A suite run on a page with it off leaves out the tests that press it, and says so.  --serve gives the page as the site has it, or with it on after --check-on.
// It serves the site folder on a free port (front matter and Jekyll tags stripped).  With no Playwright browser
// installed it uses Google Chrome on a Mac.  --serve keeps the server up and prints the address.  --lan does the same
// for an iPad on the same Wi-Fi: only the classes and assets folders are served, and only until Ctrl C.
import http from 'node:http'; import os from 'node:os'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' };
const args = process.argv.slice(2), at = args.indexOf('--page'), file = at < 0 ? 'board-planner-beta.html' : args.splice(at, 2)[1];
const suites = file.startsWith('breadboard-') ? path.resolve(here, '../breadboard') : here, lan = args.includes('--lan'), serve = lan || args.includes('--serve');
const now = /^check_my_board:\s*(on|true|yes)\b/m.test(fs.readFileSync(path.join(ROOT, '_config.yml'), 'utf8'));
const liquid = (t, on) => t.replace(/\{% if site\.check_my_board %\}([\s\S]*?)(?:\{% else %\}([\s\S]*?))?\{% endif %\}/g, (_, a, b) => on ? a : b || '').replace(/\{%[\s\S]*?%\}/g, '');
const site = on => http.createServer((q, s) => {
  const p = path.join(ROOT, path.normalize(decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT + path.sep) || (lan && !/^\/(classes|assets)\//.test(p.slice(ROOT.length))) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(q.url === '/favicon.ico' ? 204 : 404); return s.end(); }
  let b = fs.readFileSync(p); if (p.endsWith('.html')) b = liquid(b.toString().replace(/^---[\s\S]*?\n---\n/, ''), on);
  // Safari only plays a video from a server that sends it in parts
  const part = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || '');
  if (part) { const a = +part[1], z = Math.min(part[2] ? +part[2] : Infinity, b.length - 1); s.writeHead(206, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'content-range': `bytes ${a}-${z}/${b.length}`, 'accept-ranges': 'bytes', 'cache-control': 'no-store' }); return s.end(b.slice(a, z + 1)); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(b);
});
const server = site(serve ? now || args.includes('--check-on') : true), off = site(false);
await new Promise(r => server.listen(serve ? 8123 : 0, lan ? '0.0.0.0' : '127.0.0.1', r)); if (!serve) await new Promise(r => off.listen(0, '127.0.0.1', r));
const at0 = v => `http://127.0.0.1:${v.address().port}/classes/electronics/${file}`, url = at0(server);
if (lan) for (const a of Object.values(os.networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal)) console.log('On the iPad open  ' + url.replace('127.0.0.1', a.address));
else if (serve) console.log(url);
if (!serve) {
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', env = { ...process.env };
  if (!env.CHROME && fs.existsSync(mac)) env.CHROME = mac;
  const all = [...fs.readdirSync(suites), ...(suites === here ? [] : ['check-off.mjs'])].filter(f => f.endsWith('.mjs') && !['run.mjs', 'enter.mjs', 'kit.mjs', 'make-old-fixtures.mjs'].includes(f)).map(f => f.slice(0, -4));
  const names = args.length ? args : all; let bad = 0, i = 0;
  const one = async () => { while (i < names.length) { const n = names[i++], t = Date.now();
    const out = await new Promise(r => { let o = ''; const c = spawn(process.execPath, [path.join(n === 'check-off' ? here : suites, n + '.mjs'), n === 'check-off' ? at0(off) : url], { env }); c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', code => { if (code) bad++; r(o); }); });
    console.log(`[${n}, ${((Date.now() - t) / 1000).toFixed(0)} s]\n${out.trimEnd()}`); } };
  await Promise.all([one(), one(), one(), one()]);
  server.close(); off.close(); console.log(bad ? `${bad} suites FAILED` : `all ${names.length} suites pass`); process.exit(bad ? 1 : 0);
}
