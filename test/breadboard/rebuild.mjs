// Builds two finished circuits on an empty planner, click by click as a pupil would, then compares the connections.
//   node test/planner/run.mjs --page breadboard-planner-beta.html rebuild
import { open, tools, is, done, json } from './kit.mjs'; import { checkOn } from '../planner/enter.mjs';
for (const [name, file] of [['light alarm', json('../../assets/boards/planner/breadboard-light-alarm.json')], ['two switches', json('projects/two-switches.json')]]) {
  const page = await open(), { ev, click } = tools(page), pads = new Set(file.wires.flatMap(w => [w.from.split('.')[0], w.to.split('.')[0]]));
  const swap = {}, at = id => { for (const [i, b] of file.boards.entries()) for (const x of b.parts) if (x.id === id) return [i, x]; };
  const first = x => ev(x => SBD.ref(SBD.cellsOf(SBD.FOOTPRINTS[x.footprint], SBD.parseRef(x.at), x.rot || 0, PL.state.model.boards[PL.state.board - 1].board).pins[0].hole), x);
  const last = k => ev(k => PL.state.proj.boards[PL.state.board - 1][k].slice(-1)[0], k);
  for (const [i, b] of file.boards.entries()) {
    if (i) await page.click('#pl-addboard');
    await page.click('#boardbtn'); await page.fill('#bs-name', b.name); await page.check(`[name=bs-size][value=${b.size.holes > 30 ? 'full' : 'half'}]`); await page.click('[data-b=save]');
    for (const x of b.parts.filter(x => !pads.has(x.id))) {
      const d = await ev(x => { const d = PL.defFor(x); return d && { name: d.name, ti: d.ti, rot: d.type.rot }; }, x); if (!d) throw new Error('no Components row for ' + x.footprint);
      await ev(n => PL.place(n), d.name); const k = page.locator(`#hint [data-f="pl-type"][data-v="${d.ti}"]`); if (await k.count()) await k.click();
      for (let t = ((x.rot || 0) - d.rot + 360) % 360; t > 0; t -= 90) await page.keyboard.press('r');
      await click(await first(x)); let got = await last('parts');
      for (let t = 0; t < 6 && got.footprint !== x.footprint; t++) { await page.click('#actbar [data-a="legs+"]'); got = await last('parts'); }
      swap[got.id] = x.id; is(name + ': ' + x.id + ' went where it should', [got.footprint, got.at, got.rot || 0].join(' '), [x.footprint, x.at, x.rot || 0].join(' ')); await page.keyboard.press('Escape');
    }
    for (const o of b.offBoard) { await ev(n => PL.place(n), await ev(o => PL.defFor(o).name, o)); const ti = await ev(o => PL.defFor(o).ti, o), k = page.locator(`#hint [data-f="pl-type"][data-v="${ti}"]`); if (await k.count()) await k.click(); for (const l of o.leads) await click(l.at); swap[(await last('offBoard')).id] = o.id; await page.keyboard.press('Escape'); }
    for (const l of b.links) { await page.keyboard.press('Escape'); await page.keyboard.press('l'); await page.click(`#info button[data-f=linkcolour][data-v="${l.colour}"]`); await click(l.a); await click(l.b); }
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    is(name + ': ' + b.name + ' has every jumper wire', await ev(() => PL.state.proj.boards[PL.state.board - 1].links.map(l => l.a + l.b + l.colour).sort().join()), b.links.map(l => l.a + l.b + l.colour).sort().join());
  }
  for (const w of file.wires) { const [i, a] = at(w.from.split('.')[0]), [j, z] = at(w.to.split('.')[0]); await page.click('#pl-tab-' + (i + 1)); await page.keyboard.press('w'); await click(a.at); await page.click('#pl-tab-' + (j + 1)); await click(z.at); await page.keyboard.press('Escape');
    const e = await ev(() => { const w = PL.state.proj.wires.slice(-1)[0]; return [w.from.split('.')[0], w.to.split('.')[0]]; }); swap[e[0]] = a.id; swap[e[1]] = z.id; }
  const r = await ev(([file, swap]) => { const key = m => SBD.project.netList(m).map(n => n.kind + ' ' + n.pins.filter(p => !/^TB/.test(p)).map(p => { const [a, b] = p.split('.'); return (m === PL.state.model ? swap[a] || a : a) + '.' + b; }).sort().join()).sort(); return { want: key(SBD.project.build(file)), got: key(PL.state.model), errors: PL.state.model.errors.length }; }, [file, swap]);
  is(name + ': the same connections', r.got, r.want); is(name + ': nothing misses a hole', r.errors, 0);
  if (await checkOn(page, 'each rebuilt board is checked')) { await page.click('#checkbtn'); is(name + ': Check my board finds nothing to fix', await ev(() => SBD.project.check(PL.state.model).messages.filter(x => x.level < 3).map(x => x.text)), []); }
  await page.context().close();
}
await done('rebuild checks');
