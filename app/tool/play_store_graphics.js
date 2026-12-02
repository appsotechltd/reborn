// Google Play store graphics from app/assets/brand/reborn-mark.svg:
// the 512x512 app icon and the 1024x500 feature graphic.
// Run from the repo root with Playwright installed: node app/tool/play_store_graphics.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const APP = path.resolve(__dirname, '..'), OUT = `${APP}/store/google-play`;
const UMBER = '#14110E', CREAM = '#F2E8D8', AMBER = '#E9A23B';
const markSvg = fs.readFileSync(`${APP}/assets/brand/reborn-mark.svg`, 'utf8');
const inner = markSvg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const b64 = (f) => fs.readFileSync(`${APP}/assets/fonts/${f}`).toString('base64');
const fonts = `@font-face{font-family:Fraunces;font-weight:600;src:url(data:font/ttf;base64,${b64('Fraunces-SemiBold.ttf')})}`;
const mark = (s) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="100%" height="100%"><g transform="translate(512 512) scale(${s}) translate(-512 -512)">${inner}</g></svg>`;

const icon = `<div style="width:512px;height:512px;background:${UMBER}">${mark(1)}</div>`;
const feature = `
<div style="width:1024px;height:500px;position:relative;overflow:hidden;
  background:radial-gradient(circle at 26% 46%, rgba(233,162,59,.22), rgba(233,162,59,0) 42%), ${UMBER};
  font-family:Fraunces, serif;color:${CREAM}">
  <div style="position:absolute;left:62px;top:70px;width:360px;height:360px">${mark(1.12)}</div>
  <div style="position:absolute;left:440px;top:120px;right:40px">
    <div style="font-size:104px;font-weight:600;letter-spacing:-1px;line-height:1">Reborn</div>
    <div style="margin-top:26px;font-size:38px;line-height:1.25;font-weight:600">Big ideas from great books,<br>one minute at a time.</div>
    <div style="margin-top:26px;width:92px;height:5px;border-radius:3px;background:${AMBER}"></div>
  </div>
</div>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: 1 });
  for (const [name, w, h, html] of [['icon-512.png', 512, 512, icon], ['feature-graphic-1024x500.png', 1024, 500, feature]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<html><head><style>${fonts}</style></head><body style="margin:0">${html}</body></html>`, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `${OUT}/${name}`, clip: { x: 0, y: 0, width: w, height: h } });
    console.log('wrote', name);
  }
  await b.close();
})();
