/* Opening the planner in a test: wait for it, then pass the rules box the way a pupil does. */
export async function ready(page) {
  await page.waitForSelector('body[data-ready]');
  if (await page.locator('.pop[data-kind=rules]').isVisible()) { await page.check('#agree'); await page.click('#rules-go'); }
  if (await page.locator('#howto[data-full]').count()) await page.click('#how-go');      // it fills the screen the first time
}
export async function open(page, url) { await page.goto(url); await ready(page); }
