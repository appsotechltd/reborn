// Captures 36 frames over a 3 s loop for each SVG job, pausing every CSS and SMIL animation at each step.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [jobsFile, w, h] = process.argv.slice(2); const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h } });
  for (const j of jobs) {
    const svg = fs.readFileSync(j.svg, 'utf8').replace(/width="1200" height="800"/, `width="${w}" height="${h}"`);
    await p.setContent(`<html><body style="margin:0;background:#14100c">${svg}</body></html>`);
    fs.mkdirSync(j.frames, { recursive: true });
    for (let i = 0; i < 36; i++) {
      const t = i * 3000 / 36;
      await p.evaluate(t => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = t; }
        const s = document.querySelector('svg'); if (s.pauseAnimations) { s.pauseAnimations(); s.setCurrentTime(t / 1000); } }, t);
      await p.screenshot({ path: `${j.frames}/${String(i).padStart(3, '0')}.png` });
    }
  }
  await b.close();
})();
