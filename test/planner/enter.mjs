/* Opening the planner in a test: wait for it, then pass the opening note and the rules box the way a pupil does. */
export async function ready(page) {
  await page.waitForSelector('body[data-ready]');
  await past(page);
  if (await page.locator('.pop[data-kind=rules]').isVisible()) { await page.check('#agree'); await page.click('#rules-go'); }
  if (await page.locator('#howto[data-full]').count()) await page.click('#how-go');      // it fills the screen the first time
}
export async function past(page) { if (await page.locator('#news-go').count()) await page.click('#news-go'); }      // the opening note, on every open until its tick
export async function open(page, url) { await page.goto(url); await ready(page); }
/* "Check my board" can be switched off (check_my_board in _config.yml).  Tests that press it ask first; with it off they are left out, and the run says so. */
const told = new Set();
export async function checkOn(page, what) {
  const on = await page.evaluate(() => document.body.hasAttribute('data-check-my-board'));
  if (!on && !told.has(what)) { told.add(what); console.log('     skipped, Check my board is switched off: ' + what); }
  return on;
}
