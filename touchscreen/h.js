const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.addInitScript(() => { Object.defineProperty(window,'TOUCHSCREEN_CONFIG',{configurable:true,set(v){ v.apps[0].url='http://127.0.0.1:8123'; v.apps[1].url='http://127.0.0.1:8096'; Object.defineProperty(window,'TOUCHSCREEN_CONFIG',{value:v,writable:true}); }}); });
await p.goto('file:///home/claude/Homelab/touchscreen/index.html'); await p.waitForTimeout(1200);
await p.screenshot({path:'/home/claude/Homelab/touchscreen/docs/home.png'}); await b.close(); })();
