import { chromium } from 'playwright';

const urlBase = process.env.URL || 'https://testingclientweb.vercel.app';
const pages = ['/dashboard', '/dashboard/employees'];

async function measure(page, path) {
  const url = new URL(path, urlBase).toString();
  await page.goto('about:blank');
  const resp = await page.goto(url, { waitUntil: 'networkidle' });
  const status = resp ? resp.status() : 0;
  const perf = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] || {};
    const paints = performance.getEntriesByType('paint') || [];
    const resources = performance.getEntriesByType('resource') || [];
    return {
      domContentLoaded: nav.domContentLoadedEventEnd || 0,
      loadEvent: nav.loadEventEnd || 0,
      responseStart: nav.responseStart || 0,
      fetchStart: nav.fetchStart || 0,
      duration: nav.duration || 0,
      paints: paints.map(p => ({ name: p.name, start: p.startTime })),
      resourcesCount: resources.length,
      totalResourcesSize: resources.reduce((s, r) => s + (r.transferSize || 0), 0),
    };
  });
  return { url, status, perf };
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  const results = [];
  for (const p of pages) {
    try {
      const r = await measure(page, p);
      results.push(r);
    } catch (err) {
      results.push({ url: p, error: String(err) });
    }
  }
  await browser.close();
  console.log(JSON.stringify(results, null, 2));
}

run().catch(err => { console.error(err); process.exit(1); });
