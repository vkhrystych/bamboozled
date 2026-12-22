// node tools/shot.mjs <name> [query] [js to run in page] ... renders frames in headless Chrome, muted
import { chromium } from 'playwright-core'; import { mkdirSync } from 'fs';
const [name = 'title', query = '', js = '', size = '1600x900'] = process.argv.slice(2), [w, h] = size.split('x').map(Number); mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: w, height: h } });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 900)); }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message, e.stack?.split('\n')[1]));
await p.goto(`http://localhost:5246/?manual&nolock&${query}`); await p.waitForFunction(() => window.HH?.ready, null, { timeout: 60000 });
const r = await p.evaluate(async (js) => { const H = window.HH; const run = (s, f = 60) => { for (let i = 0; i < s * f; i++) H.step(1 / f); }; window.run = run; if (js) return await eval(`(async()=>{${js}})()`); run(1); }, js); if (r !== undefined) console.log(JSON.stringify(r)); await p.waitForTimeout(900); await p.evaluate(() => HH.step(1 / 1000)); await p.screenshot({ path: `shots/${name}.png` }); await b.close();
