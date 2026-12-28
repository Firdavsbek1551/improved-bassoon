import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const [,, url, out, w='1280', h='720', wait='0'] = process.argv;
const b = await chromium.launch({ args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', m => { if (['error','warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log(m.type(), m.text().slice(0,300)); }); p.on('pageerror', e => console.log('PAGEERR', e.message.slice(0,400)));
await p.goto(url); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }).catch(() => console.log('timeout')); await p.waitForTimeout(+wait); await p.screenshot({ path: out }); await b.close();
