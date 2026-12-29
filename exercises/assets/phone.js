// The phone of a filmed lift: the app's exercise page around a film without a word on it, so that one film serves every language.
// The labels keep the app's places and its rule for making way (DesignSystem/CalloutSpacing.swift, PillFitter); their lines follow
// the film with the track made while filming (film/, <lift>/track.json). Tapping a label shows the mistake it prevents, as in the app.
(() => {
  const W = 382, H = 655;  // the app's stage in points: the drawing's own units
  const MARGIN = 8, GAP = 3;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);
  const fitted = !/^(en|vi)/.test(document.documentElement.lang);
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

  // ---- CalloutSpacing.swift: where the labels go ----
  function attempt(labels, step, corners, stacksAll) {
    const boxes = labels.map((l) => {
      const [w, h] = l.sizes[step], half = [w / 2, h / 2];
      const mid = [l.x + (l.leading ? -w : w) / 2, l.y], least = [half[0] + MARGIN, half[1] + MARGIN], most = [W - least[0], H - least[1]];
      for (const a of [0, 1]) {
        if (least[a] <= most[a]) mid[a] = clamp(mid[a], least[a], most[a]); else least[a] = most[a] = mid[a];
      }
      return { mid, half, least, most };
    });
    const own = boxes.map((b) => [...b.mid]);
    const detours = corners.flatMap((c) => boxes.map((b, i) => {
      const [x0, y0, x1, y1] = [c[0] - GAP, c[1] - GAP, c[2] + GAP, c[3] + GAP];
      const right = (x0 + x1) / 2 < W / 2, down = (y0 + y1) / 2 < H / 2;
      const beside = right ? x1 + b.half[0] : x0 - b.half[0], past = down ? y1 + b.half[1] : y0 - b.half[1];
      const across = right ? beside - b.mid[0] : b.mid[0] - beside, drop = down ? past - b.mid[1] : b.mid[1] - past;
      const sideways = across <= 0 || (drop > 0 && across < drop && beside >= b.least[0] && beside <= b.most[0]);
      return { i, zone: [x0, y0, x1, y1], axis: sideways ? 0 : 1, spot: sideways ? beside : past };
    }));
    const clear = () => detours.reduce((worst, d) => {
      const b = boxes[d.i], z = d.zone, off = [0, 1].some((a) => b.mid[a] + b.half[a] <= z[a] + 0.05 || b.mid[a] - b.half[a] >= z[a + 2] - 0.05);
      if (off) return worst;
      const far = Math.abs(d.spot - b.mid[d.axis]);
      b.mid[d.axis] = clamp(d.spot, b.least[d.axis], b.most[d.axis]);
      return Math.max(worst, far);
    }, 0);
    clear();
    const home = boxes.map((b) => [...b.mid]);
    const pairs = [];
    boxes.forEach((a, i) => boxes.forEach((b, j) => {
      if (j <= i) return;
      const lack = [0, 1].map((k) => a.half[k] + b.half[k] + GAP - Math.abs(a.mid[k] - b.mid[k]));
      const axis = stacksAll ? 1 : lack[0] <= 0 || lack[1] <= 0 ? (lack[0] < lack[1] ? 0 : 1) : (lack[1] <= 12 || lack[1] <= lack[0] ? 1 : 0);
      const first = a.mid[axis] === b.mid[axis] ? own[i][axis] <= own[j][axis] : a.mid[axis] < b.mid[axis];
      pairs.push(first ? [i, j, axis] : [j, i, axis]);
    }));
    let isClear = false;
    for (let pass = 0; pass < 200 && !isClear; pass += 1) {
      let worst = 0;
      pairs.forEach(([p, q, axis]) => {
        const a = boxes[p], b = boxes[q], reach = [0, 1].map((k) => a.half[k] + b.half[k] + GAP);
        if ([0, 1].some((k) => reach[k] - Math.abs(a.mid[k] - b.mid[k]) <= 0.05)) return;
        const lack = reach[axis] - (b.mid[axis] - a.mid[axis]);
        const before = Math.max(a.mid[axis] - a.least[axis], 0), after = Math.max(b.most[axis] - b.mid[axis], 0);
        const second = Math.min(lack - Math.min(lack / 2, before), after), first = Math.min(lack - second, before);
        a.mid[axis] -= first;
        b.mid[axis] += second;
        worst = Math.max(worst, lack);
      });
      isClear = Math.max(worst, clear()) <= 0.05;
    }
    return { step, isClear, boxes, drift: Math.max(0, ...boxes.map((b, i) => Math.abs(b.mid[1] - home[i][1]))) };
  }

  function place(labels, corners) {
    const steps = Math.min(...labels.map((l) => l.sizes.length));
    let last;
    for (const stacksAll of [false, true]) {
      let far;
      for (let step = 0; step < steps; step += 1) {
        last = attempt(labels, step, corners, stacksAll);
        if (last.isClear && last.drift <= 10) return last;
        if (last.isClear) far = last;
      }
      if (far) return far;
    }
    return last;
  }

  document.querySelectorAll('[data-reel]').forEach((phone) => {
    const stage = phone.querySelector('.reel'), video = stage.querySelector('video'), svg = stage.querySelector('.leads');
    const tips = [...stage.querySelectorAll('.tip')], controls = document.querySelector(`[data-controls="${phone.id}"]`);
    const leads = tips.map(() => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.innerHTML = '<line/><circle class="ring" r="8"/><circle class="dot" r="3.4"/>';
      svg.append(g);
      return { line: g.children[0], ring: g.children[1], dot: g.children[2], g };
    });
    let track, at = 0;

    // ---- the labels: measured as drawn, in points ----
    const SHARES = [13.5, 13, 12.5, 12, 11.5].map((s) => s / 13.5);
    const lay = () => {
      const pt = stage.clientWidth / W;
      if (!pt || !tips.length) return;
      const box = (el) => { const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(); return [(r.left - s.left) / pt, (r.top - s.top) / pt, (r.right - s.left) / pt, (r.bottom - s.top) / pt]; };
      const range = document.createRange();
      const measure = (el, share) => {
        stage.style.setProperty('--share', share);
        el.style.width = el.style.fontSize = '';
        el.classList.remove('two');
        const pad = 2 * parseFloat(getComputedStyle(el).paddingLeft);
        let w = el.getBoundingClientRect().width;
        if (fitted && el.dataset.en) {  // as PillFitter: the room of the English label, then a smaller face, then two lines
          const words = el.textContent;
          el.textContent = el.dataset.en;
          const room = Math.max(1.1 * el.getBoundingClientRect().width, 96 * pt);
          el.textContent = words;
          if (w > room) {
            const small = (room - pad) / (w - pad);
            if (small >= 10.5 / 12) {
              el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * small * 0.995}px`;
            } else {
              el.classList.add('two');
              el.style.width = `${room}px`;
              range.selectNodeContents(el);
              el.style.width = `${Math.min(room, Math.ceil(range.getBoundingClientRect().width + pad + 1))}px`;
            }
          }
        }
        const r = el.getBoundingClientRect();
        return { size: [r.width / pt, r.height / pt], width: el.style.width, font: el.style.fontSize, two: el.classList.contains('two') };
      };
      const shapes = SHARES.map((share) => tips.map((el) => measure(el, share)));
      const labels = tips.map((el, i) => ({ x: el.dataset.x * W, y: el.dataset.y * H, leading: el.classList.contains('leading'), sizes: shapes.map((s) => s[i].size) }));
      const corners = [...stage.querySelectorAll('[data-corner]')].map(box);
      const found = place(labels, corners);
      stage.style.setProperty('--share', SHARES[found.step]);
      tips.forEach((el, i) => {
        const b = found.boxes[i], shape = shapes[found.step][i];
        el.style.width = shape.width;
        el.style.fontSize = shape.font;
        el.classList.toggle('two', shape.two);
        el.style.transform = `translate(${(b.mid[0] - b.half[0]) * pt}px, ${(b.mid[1] - b.half[1]) * pt}px)`;
        leads[i].x = b.mid[0] + (labels[i].leading ? b.half[0] : -b.half[0]);
        leads[i].y = b.mid[1];
        leads[i].line.setAttribute('x1', leads[i].x);
        leads[i].line.setAttribute('y1', leads[i].y);
      });
      draw(at);
    };

    // ---- their lines, from the film's track ----
    const draw = (time) => {
      at = time;
      if (!track) return;
      const n = track.xy.length / (2 * tips.length), p = ((time * track.fps) % n + n) % n, i = Math.floor(p), k = p - i, j = (i + 1) % n;
      leads.forEach((lead, t) => {
        const v = (row, a) => track.xy[(row * tips.length + t) * 2 + a];
        const x0 = v(i, 0), y0 = v(i, 1), gone = x0 < 0 || v(j, 0) < 0;
        lead.g.style.display = gone ? 'none' : '';
        if (gone) return;
        const x = (x0 + (v(j, 0) - x0) * k) / 1000 * W, y = (y0 + (v(j, 1) - y0) * k) / 1000 * H;
        lead.line.setAttribute('x2', x);
        lead.line.setAttribute('y2', y);
        for (const c of [lead.ring, lead.dot]) { c.setAttribute('cx', x); c.setAttribute('cy', y); }
      });
    };
    const follow = () => {
      if (video.paused) return;
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback((now, frame) => { draw(frame.mediaTime); follow(); });
      else requestAnimationFrame(() => { draw(video.currentTime); follow(); });
    };
    fetch(phone.dataset.reel).then((r) => r.json()).then((d) => { track = d; lay(); stage.classList.add('drawn'); }).catch(() => {});
    lay();
    if (document.fonts) document.fonts.ready.then(lay);
    if ('ResizeObserver' in window) new ResizeObserver(lay).observe(stage); else addEventListener('resize', lay);

    // ---- playing: while it is on screen ----
    const play = () => { if (video.preload === 'none') video.preload = 'auto'; video.play().catch(() => {}); };
    const button = controls && controls.querySelector('[data-act="play"]');
    const say = (paused) => { if (button) { button.setAttribute('aria-pressed', String(paused)); button.querySelector('span').textContent = paused ? button.dataset.play : button.dataset.pause; } };
    let held = calm;
    video.addEventListener('playing', () => { stage.classList.add('on'); say(false); follow(); });
    video.addEventListener('pause', () => say(true));
    const toggle = () => { held = !video.paused; if (held) video.pause(); else play(); };
    say(true);
    new IntersectionObserver((entries) => { if (entries[entries.length - 1].isIntersecting) { if (!held) play(); } else video.pause(); }, { threshold: 0.3 }).observe(stage);
    video.addEventListener('click', toggle);
    if (controls) {
      controls.hidden = false;
      controls.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
        if (b.dataset.act === 'play') { toggle(); return; }
        const slow = video.playbackRate !== 0.5;
        video.defaultPlaybackRate = video.playbackRate = slow ? 0.5 : 1;
        b.setAttribute('aria-pressed', String(slow));
      }));
    }

    // ---- the eye, and a label's mistake ----
    const eye = stage.querySelector('[data-eye]'), sheet = phone.querySelector('.ui-sheet');
    if (eye) eye.addEventListener('click', () => { eye.setAttribute('aria-pressed', String(!stage.classList.toggle('no-tips'))); });
    if (sheet) {
      const close = () => { sheet.classList.remove('open'); tips.forEach((t) => t.classList.remove('now')); };
      tips.forEach((tip) => tip.addEventListener('click', () => {
        const words = document.querySelector(`#cue-${tip.dataset.cue} [data-mistake]`);
        if (!words) return;
        if (tip.classList.contains('now')) { close(); return; }
        tips.forEach((t) => t.classList.toggle('now', t === tip));
        sheet.querySelector('[data-words]').textContent = words.textContent;
        sheet.classList.add('open');
      }));
      sheet.querySelector('button').addEventListener('click', close);
    }
  });
})();
