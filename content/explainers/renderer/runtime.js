/* Reborn explainer runtime.
 *
 * The page is a pure function of time: the renderer calls window.__setup(timeline)
 * once, then window.__seek(t) for every frame and screenshots the stage. Nothing
 * here may depend on wall-clock time, timers or randomness without a seed, so a
 * render is identical every time.
 */
(function () {
  const FADE = 0.45; // crossfade between scenes, seconds

  let timeline = null;
  let mounted = [];
  let words = [];

  function el(id) { return document.getElementById(id); }

  window.__setup = async function (tl) {
    timeline = tl;
    const card = tl.card;
    if (tl.theme) document.body.dataset.theme = tl.theme; else delete document.body.dataset.theme;
    document.body.dataset.orient = tl.width > tl.height ? "landscape" : "portrait";
    R.bg.setup(el("bgcanvas"), tl.theme, [...tl.scenes.slice(1).map((s) => s.start), ...tl.scenes.flatMap((s) => (s.beats || []).map((b) => b.start))], tl.scale || 2, tl);
    el("topic").textContent = card.topicName;
    el("health").hidden = !card.health;
    el("footer").innerHTML =
      `From <b>${R.esc(card.sourceTitle)}</b> · ${R.esc(card.authors.join(", "))}<br>${R.esc(card.licenceName)}`;

    const host = el("scenes");
    host.innerHTML = "";
    mounted = tl.scenes.map((s, i) => {
      const impl = R.scenes[s.type];
      if (!impl) throw new Error(`unknown scene type "${s.type}" (scene ${i})`);
      const node = document.createElement("div");
      node.className = "scene";
      node.style.opacity = "0";
      host.appendChild(node);
      const ctx = { card, params: s.params || {}, duration: s.duration, index: i,
        captions: (s.captions || []).map((c) => ({ start: c.start - s.start, end: c.end - s.start, text: c.text })) };
      const state = impl.setup(node, ctx) || {};
      return { s, node, impl, ctx, state };
    });
    // "words": the narration appears a phrase at a time (whole, easy to read), low in the frame. Scenes that show their
    // own spoken words (shape with params.spoken) or a title/apply/end card are left alone.
    words = [];
    if (tl.words) {
      const box = document.createElement("div");
      box.id = "words";
      host.appendChild(box);
      const own = new Set(["title", "apply", "end"]);
      for (const s of tl.scenes) {
        if (own.has(s.type) || s.params?.spoken) continue;
        for (const c of s.captions || []) {
          const node = document.createElement("div");
          node.className = "phrase";
          node.textContent = c.text;
          box.appendChild(node);
          words.push({ node, start: c.start, end: c.end, sceneEnd: s.start + s.duration });
        }
      }
      words.forEach((w, i) => { w.out = Math.min(words[i + 1] && words[i + 1].start < w.sceneEnd ? words[i + 1].start : w.end + 1.2, w.sceneEnd); });
    }
    await document.fonts.ready;
    await R.bg.ready; // images for the photo look
    window.__seek(0);
    return true;
  };

  window.__seek = function (t) {
    if (!timeline) return;
    R.bg.draw(t);
    for (const m of mounted) {
      const local = t - m.s.start;
      const d = m.s.duration;
      // A scene marked "cut" continues the previous one exactly, so it switches without a crossfade.
      const next = mounted[m.ctx.index + 1];
      const first = m.ctx.index === 0 || m.s.cut;
      const last = !next || next.s.cut;
      let a = 1;
      if (!first) a = Math.min(a, R.clamp((local + FADE) / FADE)); // fade in during the previous scene's tail
      if (!last) a = Math.min(a, R.clamp((d - local) / FADE));
      if (local < (first ? 0 : -FADE) || local >= d + (last ? 0 : FADE)) a = 0;
      m.node.style.opacity = a.toFixed(3);
      m.node.style.visibility = a > 0 ? "visible" : "hidden";
      if (a > 0) m.impl.update(m.node, R.clamp(local, 0, d), m.ctx, m.state);
    }

    for (const w of words) {
      const inP = R.easeOut(R.seg(t, w.start - 0.15, w.start + 0.25)); // the whole phrase glides in
      const a = inP * R.clamp((w.out - t) / 0.15);
      w.node.style.transform = `translateY(${((1 - inP) * 10).toFixed(2)}px)`;
      w.node.style.opacity = a.toFixed(3);
      w.node.style.visibility = a > 0 ? "visible" : "hidden";
    }

    el("progress").style.width = `${(R.clamp(t / timeline.duration) * 100).toFixed(2)}%`;
  };
})();
