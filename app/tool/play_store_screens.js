// Google Play phone screenshots, "Lit moments" look (Moses chose 2026-12-02):
// a candlelit photo of people full-bleed, a headline in Fraunces, and the app screen
// in a tilted phone. Inputs: app/store/google-play/photos/*.jpg (AI photos, paid once)
// and app/store/google-play/raw/*.png (phone captures, 1080x1920).
// Run from the repo root with Playwright installed: node app/tool/play_store_screens.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const APP = path.resolve(__dirname, '..'), STORE = `${APP}/store/google-play`, OUT = `${STORE}/screenshots`;
const SLIDES = [
  { photo: 'feed', screen: 'feed', kicker: 'ONE IDEA A MINUTE', title: 'Read, listen and grow a little every day' },
  { photo: 'summary', screen: 'library', kicker: '5,000+ IDEAS · 200 BOOKS', title: 'Big ideas from great books, in one minute' },
  { photo: 'card', screen: 'topic', kicker: 'RELATIONSHIPS · WORK · MIND', title: 'Ideas you can use with real people, today' },
  { photo: 'listen', screen: 'discover', kicker: 'READ OR LISTEN, ANYWHERE', title: 'See what readers love this week' },
  { photo: 'subject', screen: 'subject', kicker: 'GUIDES AND COURSES', title: 'Short courses for a calmer, stronger you' },
  { photo: 'universe', screen: 'universe', kicker: 'CURIOUS MINDS', title: 'From Stoic wisdom to the edge of the universe' },
];
const b64 = (p) => fs.readFileSync(p).toString('base64');
const font = (n, w, f) => `@font-face{font-family:${n};font-weight:${w};src:url(data:font/ttf;base64,${b64(`${APP}/assets/fonts/${f}`)})}`;
const fonts = font('Fraunces', 600, 'Fraunces-SemiBold.ttf') + font('Figtree', 500, 'Figtree-Medium.ttf');
const data = (p) => `data:image/${p.endsWith('.png') ? 'png' : 'jpeg'};base64,${b64(p)}`;

function slide(s, i) {
  let screen = `${STORE}/raw/${s.screen}.png`;
  if (!fs.existsSync(screen) && s.fallback) screen = `${STORE}/raw/${s.fallback}.png`;
  const left = i % 2 === 0; // alternate the phone's side and tilt
  const w = 540, h = w * 16 / 9 + 36;
  return `<div style="width:1080px;height:1920px;position:relative;overflow:hidden;background:#14110E">
  <img src="${data(`${STORE}/photos/${s.photo}.jpg`)}" style="position:absolute;top:-180px;${left ? 'left:-420px' : 'left:0'};width:1500px;height:2250px;object-fit:cover">
  <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(20,17,14,.94) 0%,rgba(20,17,14,.55) 26%,rgba(20,17,14,0) 45%,rgba(20,17,14,.8) 100%)"></div>
  <div style="position:absolute;top:140px;left:90px;right:90px">
    <div style="font-family:Figtree;font-weight:500;letter-spacing:6px;font-size:30px;color:#E9A23B">${s.kicker}</div>
    <div style="font-family:Fraunces;font-weight:600;color:#F2E8D8;font-size:94px;line-height:1.07;margin-top:24px;text-wrap:balance">${s.title}</div>
  </div>
  <div style="position:absolute;${left ? 'right:-30px' : 'left:-30px'};top:860px;width:${w}px;height:${h}px;transform:rotate(${left ? -4 : 4}deg);border-radius:${w * 0.12}px;background:#0b0908;padding:18px;box-shadow:0 40px 120px rgba(0,0,0,.6),0 0 0 2px rgba(242,232,216,.16)">
    <img src="${data(screen)}" style="width:100%;height:100%;object-fit:cover;object-position:top;border-radius:${w * 0.1}px;display:block">
  </div></div>`;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (f.endsWith('.png')) fs.unlinkSync(`${OUT}/${f}`);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const [i, s] of SLIDES.entries()) {
    await p.setContent(`<html><head><style>${fonts}body{margin:0}</style></head><body>${slide(s, i)}</body></html>`, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    const name = `${String(i + 1).padStart(2, '0')}-${s.photo}.png`;
    await p.screenshot({ path: `${OUT}/${name}` });
    console.log('wrote', name);
  }
  await b.close();
})();
