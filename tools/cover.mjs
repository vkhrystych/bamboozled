// clean cover for README and the site: the title screen with only the logo -> docs/title.jpg; the death screen -> docs/death.jpg. node tools/cover.mjs [port]
import { chromium } from 'playwright-core'; const port = process.argv[2] || 5247;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => window.HH?.ready, null, { timeout: 60000 }); await p.waitForTimeout(2500);
const st = await p.addStyleTag({ content: '#go,#board,.keys,#title .k,#bestline{visibility:hidden!important}' }); await p.screenshot({ path: 'docs/title.jpg', type: 'jpeg', quality: 88 });
await st.evaluate((e) => e.remove()); await p.click('#go'); await p.waitForTimeout(700); await p.keyboard.down('d'); await p.waitForTimeout(3500); await p.keyboard.up('d'); await p.waitForTimeout(1500); await p.screenshot({ path: 'docs/death.jpg', type: 'jpeg', quality: 88 }); await b.close();
