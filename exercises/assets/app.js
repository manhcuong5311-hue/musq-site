// MUSQ exercise guide: the Android waitlist, 3D viewer controls, the phones, the x-ray films and the stretches.
(() => {
  const root = document.documentElement;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  // Nothing starts to move by itself for people who asked for less motion or less data.
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);

  // ---- waitlist (android_page.py): the public sees only how many people wait. Each list has a name, '' is October's ----
  const ENDPOINT = root.dataset.waitlist;
  const lastCount = (list) => `musq_waiting_${list}`;
  function showCount(list, n) {
    document.querySelectorAll('[data-count]').forEach((el) => {
      if (el.dataset.count !== list) return;
      const [before, after] = (n === 1 ? el.dataset.one : el.dataset.many).split('%');
      const b = document.createElement('strong');
      b.textContent = n.toLocaleString(root.lang);
      el.replaceChildren(...(n > 0 ? [before, b, after] : [el.dataset.none]));
      // Only on the owner's own devices, switched on at /waitlist/ (which has a button instead). The sheet opens for nobody else.
      const sheet = store.get('musq_sheet');
      if (sheet && !document.querySelector('[data-owner-switch]')) {
        const a = document.createElement('a');
        a.href = sheet; a.target = '_blank'; a.rel = 'noopener';
        a.textContent = 'Xem email';
        el.append(' · ', a);
      }
    });
  }
  const askCount = (list) => fetch(ENDPOINT + (list ? `?list=${list}` : '')).then((r) => r.json()).then((d) => {
    if (!Number.isInteger(d.count)) return;
    store.set(lastCount(list), d.count);
    showCount(list, d.count);
  }).catch(() => {});
  if (ENDPOINT) {
    new Set([...document.querySelectorAll('[data-count]')].map((el) => el.dataset.count)).forEach((list) => {
      // The answer takes a second or two: until then the number of the last visit.
      const known = store.get(lastCount(list));
      if (known !== null) showCount(list, +known);
      askCount(list);
    });
  }

  document.querySelectorAll('form[data-waitlist]').forEach((form) => {
    const say = form.dataset, list = say.waitlist, joined = `musq_joined_${list}`;
    const msg = form.querySelector('.wl-msg');
    const btn = form.querySelector('[type="submit"]');
    const done = (on) => form.classList.toggle('wl-done', on);
    const wrong = () => { msg.textContent = say.wrong; form.email.setAttribute('aria-invalid', 'true'); form.email.focus(); };
    const clear = () => { msg.textContent = ''; form.email.removeAttribute('aria-invalid'); };
    form.noValidate = true;
    done(store.get(joined) === '1');
    form.email.addEventListener('input', clear);
    form.querySelector('[data-again]').addEventListener('click', () => { done(false); form.reset(); form.email.focus(); });
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const email = form.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { wrong(); return; }
      clear();
      const label = btn.textContent;
      btn.disabled = true;
      btn.textContent = say.busy;
      try {
        const res = await fetch(ENDPOINT, {
          method: 'POST',
          body: JSON.stringify({ list, email, test: form.test.checked, wl_b: form.wl_b.value, page: location.pathname, lang: root.lang }),
          signal: AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined,  // a line that hangs instead of failing gets the same words
        });
        const d = await res.json();
        if (d.ok) {
          store.set(joined, '1');
          done(true);
          form.querySelector('.wl-ok').focus({ preventScroll: true });  // the button that had it is gone, and it is read aloud
          askCount(list);
        } else if (d.error === 'invalid') wrong();
        else msg.textContent = say.failed;
      } catch (err) {
        msg.textContent = say.failed;
      }
      btn.disabled = false;
      btn.textContent = label;
    });
  });

  // ---- 3D viewer controls ----
  document.querySelectorAll('.viewer').forEach((box) => {
    const mv = box.querySelector('model-viewer');
    if (!mv) return;
    const orbit = mv.getAttribute('camera-orbit');
    mv.addEventListener('load', () => box.classList.add('ready'));
    mv.addEventListener('error', () => box.classList.add('ready'));
    box.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'play') {
        const words = { vi: ['Tạm dừng', 'Phát'], es: ['Pausa', 'Reproducir'], pt: ['Pausar', 'Reproduzir'], ja: ['一時停止', '再生'], ko: ['일시정지', '재생'], 'zh-Hant': ['暫停', '播放'], fr: ['Pause', 'Lire'], de: ['Pause', 'Abspielen'], it: ['Pausa', 'Riproduci'], id: ['Jeda', 'Putar'] }[document.documentElement.lang] || ['Pause', 'Play'];
        if (mv.paused) { mv.play(); b.setAttribute('aria-pressed', 'false'); b.querySelector('span').textContent = words[0]; }
        else { mv.pause(); b.setAttribute('aria-pressed', 'true'); b.querySelector('span').textContent = words[1]; }
      } else if (act === 'slow') {
        const slow = mv.timeScale !== 0.5;
        mv.timeScale = slow ? 0.5 : 1;
        b.setAttribute('aria-pressed', String(slow));
      } else if (act === 'reset') {
        mv.cameraOrbit = orbit;
        mv.cameraTarget = 'auto auto auto';
        mv.fieldOfView = 'auto';
      } else if (act === '3d' && self.musq3d) {
        self.musq3d();  // no graphics chip found: load the viewer only on request
      } else if (act === 'tips') {
        b.setAttribute('aria-pressed', String(!box.classList.toggle('no-tips')));
      }
    }));
  });

  // ---- the phone in the hero: the app's labels, each with a line to its joint ----
  document.querySelectorAll('.stage').forEach((stage) => {
    const mv = stage.querySelector('model-viewer');
    const svg = stage.querySelector('.leaders');
    const tips = [...stage.querySelectorAll('.tip')].map((el) => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      svg.append(line);
      return { el, line, x: +el.dataset.x, y: +el.dataset.y, before: el.classList.contains('leading') };
    });
    if (!mv || !tips.length) return;
    // As in the app: the label's edge sits on its point, moved just far enough to stay inside the stage and off the legend.
    const legend = stage.querySelector('.ui-legend');
    // A label on two lines is as wide as its words, not as wide as it may be.
    const fit = (el) => {
      el.style.width = '';
      const words = document.createRange();
      words.selectNodeContents(el);
      const w = words.getBoundingClientRect().width, pad = 2 * parseFloat(getComputedStyle(el).paddingLeft);
      if (el.offsetWidth - pad - w > 2) el.style.width = Math.ceil(w + pad) + 'px';
    };
    const place = () => {
      const W = stage.clientWidth, H = stage.clientHeight, m = W * 0.021;
      tips.forEach((t) => {
        fit(t.el);
        const w = t.el.offsetWidth, h = t.el.offsetHeight;
        const x = t.before ? Math.min(Math.max(t.x * W, m + w), W - m) : Math.max(m, Math.min(t.x * W, W - m - w));
        const low = legend && (t.before ? x - w : x) < legend.offsetLeft + legend.offsetWidth ? legend.offsetTop : H;
        const y = Math.min(Math.max(t.y * H, m + h / 2), low - m / 2 - h / 2);
        t.el.style.transform = `translate(${t.before ? x - w : x}px, ${y - h / 2}px)`;
        t.line.setAttribute('x1', x);
        t.line.setAttribute('y1', y);
      });
    };
    let seen = false;
    const draw = () => {
      if (!seen) return;
      tips.forEach((t) => {
        const spot = mv.queryHotspot && mv.queryHotspot('hotspot-' + t.el.dataset.pin);
        if (!spot || !spot.canvasPosition) return;
        t.line.setAttribute('x2', spot.canvasPosition.x);
        t.line.setAttribute('y2', spot.canvasPosition.y);
      });
      requestAnimationFrame(draw);
    };
    place();
    if (document.fonts) document.fonts.ready.then(place);
    addEventListener('resize', place);
    mv.addEventListener('load', () => {
      place();
      // The app's lifter: charcoal skin, no plinth.
      const paint = (name, ...rgba) => mv.model.materials.filter((m) => m.name === name).forEach((m) => {
        if (!rgba[3]) { m.setAlphaMode('MASK'); m.setAlphaCutoff(0.5); }
        m.pbrMetallicRoughness.setBaseColorFactor(rgba);
      });
      paint(mv.dataset.skin, 0.069, 0.076, 0.091, 1);
      paint('MUSQ_Platform', 0, 0, 0, 0);
      paint('MUSQ_Silver', 0, 0, 0, 0);
      if (calm) setTimeout(() => mv.pause(), 300);  // the labels find their joints on the first frames
      new IntersectionObserver((es) => { const was = seen; seen = es[0].isIntersecting; if (seen && !was) draw(); }).observe(stage);
    }, { once: true });
  });

  // ---- films without controls play only while on screen: a phone's stage, the stretches ----
  const start = (v) => { if (v.preload === 'none') v.preload = 'auto'; v.play().catch(() => {}); };
  const watch = (els, video, options) => {
    if (!els.length || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      const v = video(en.target);
      if (en.isIntersecting && !calm && !v.dataset.held) start(v); else v.pause();
    }), options);
    els.forEach((el) => io.observe(el));
  };
  const inview = [...document.querySelectorAll('video[data-inview]')];
  inview.forEach((v) => v.addEventListener('playing', () => v.classList.add('on')));
  watch(inview, (v) => v, { threshold: 0.35 });
  const loops = [...document.querySelectorAll('[data-loop]')];
  loops.forEach((box) => {
    const v = box.querySelector('video');
    v.addEventListener('playing', () => box.classList.add('on'));
    box.addEventListener('click', () => {
      if (v.paused) { delete v.dataset.held; start(v); } else { v.dataset.held = '1'; v.pause(); }
    });
  });
  watch(loops, (box) => box.querySelector('video'), { rootMargin: '-10% 0px -10% 0px', threshold: 0.4 });

  // ---- the x-ray lessons: one film at a time, its lines follow it and jump to their moment ----
  const films = [...document.querySelectorAll('[data-film]')].map((box) => {
    const v = box.querySelector('video');
    const btn = box.querySelector('.film-btn');
    const verdict = box.querySelector('[data-verdict]');
    const bars = [...box.querySelectorAll('.segs b')];
    const rows = [...document.querySelectorAll(`[data-lines="${box.dataset.film}"] [data-at]`)]
      .map((el) => ({ el, li: el.closest('li'), at: +el.dataset.at, to: +el.dataset.to }));
    const caption = document.querySelector(`[data-now="${box.dataset.film}"]`);
    const film = { box, v, held: false, now: -1 };
    const show = () => {
      const t = v.currentTime;
      let now = rows.findIndex((r) => t < r.to);
      if (now < 0) now = rows.length - 1;
      bars.forEach((b, i) => { b.style.transform = `scaleX(${Math.min(1, Math.max(0, (t - rows[i].at) / (rows[i].to - rows[i].at)))})`; });
      if (now === film.now) return;
      film.now = now;
      rows.forEach((r, i) => r.li.classList.toggle('now', i === now));
      const label = rows[now].li.querySelector('b'), words = rows[now].li.querySelector('span');
      if (caption) {
        caption.querySelector('strong').textContent = label.textContent;
        caption.querySelector('span').textContent = words.textContent;
      } else {
        verdict.hidden = false;
        verdict.textContent = label.textContent;
        verdict.className = 'verdict ' + rows[now].li.classList[0];
      }
    };
    const tick = () => { if (v.paused) return; show(); requestAnimationFrame(tick); };
    film.play = () => { films.forEach((f) => { if (f !== film) f.v.pause(); }); start(v); };
    v.addEventListener('playing', () => { box.classList.add('on', 'playing'); btn.setAttribute('aria-label', btn.getAttribute('aria-label').replace(btn.dataset.play, btn.dataset.pause)); tick(); });
    v.addEventListener('pause', () => { box.classList.remove('playing'); btn.setAttribute('aria-label', btn.getAttribute('aria-label').replace(btn.dataset.pause, btn.dataset.play)); });
    v.addEventListener('seeked', show);
    v.addEventListener('timeupdate', () => { if (!v.paused) show(); });
    btn.addEventListener('click', () => { if (v.paused) { film.held = false; film.play(); } else { film.held = true; v.pause(); } });
    v.addEventListener('click', () => btn.click());
    film.from = (t) => {
      const go = () => { v.currentTime = t + 0.04; film.play(); };
      film.held = false;
      if (v.readyState >= 1) go();
      else { v.addEventListener('loadedmetadata', go, { once: true }); v.preload = 'auto'; v.load(); }
    };
    rows.forEach((r) => r.el.addEventListener('click', () => film.from(r.at)));
    return film;
  });
  // Search results link to a moment of a lesson (?t=12).
  const moment = parseFloat(new URLSearchParams(location.search).get('t'));
  if (films.length && moment > 0) films[0].from(moment);
  if (films.length && 'IntersectionObserver' in window) {
    const wait = new Map();
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      const film = films.find((f) => f.box === en.target);
      clearTimeout(wait.get(film));
      if (en.isIntersecting) wait.set(film, setTimeout(() => { if (!calm && !film.held && film.v.paused) film.play(); }, 350));
      else film.v.pause();
    }), { threshold: 0.6 });
    films.forEach((f) => io.observe(f.box));
  }

  // ---- picture walls: a stretch moves while the pointer is on it ----
  if (!calm && matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.wall a').forEach((a) => {
      const img = a.querySelector('img');
      let v;
      a.addEventListener('pointerenter', () => {
        if (!v) {
          v = document.createElement('video');
          v.src = img.src.replace('.webp', '.mp4');
          v.muted = v.loop = v.playsInline = true;
          v.setAttribute('aria-hidden', 'true');
          v.addEventListener('playing', () => a.classList.add('on'));
          img.after(v);
        }
        v.play().catch(() => {});
      });
      a.addEventListener('pointerleave', () => { if (v) { v.pause(); a.classList.remove('on'); } });
    });
  }

  // ---- the phones rise as their card comes into view ----
  if (!calm && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { threshold: 0.18 });
    document.querySelectorAll('.app-card').forEach((c) => {
      if (c.getBoundingClientRect().top > innerHeight) { c.classList.add('will-rise'); io.observe(c); }
    });
  }

  // ---- library: search, equipment filter ----
  const tools = document.querySelector('[data-library]');
  if (tools) {
    const input = tools.querySelector('input[type="search"]');
    const chips = tools.querySelectorAll('[data-equip]');
    const rows = [...document.querySelectorAll('.lib-row')];
    const groups = [...document.querySelectorAll('.lib-group')];
    const empty = document.querySelector('.lib-empty');
    let equip = 'all';
    // A row is found by its English name, its local name, its equipment, its level, its muscle and the words people
    // use for the movement (search_words.py). A word typed without accents finds the accented one (ta don = tạ đòn,
    // tạ đơn); typed with accents it means just that.
    const bare = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
    const known = new Map();
    const textOf = (r) => {
      if (!known.has(r)) {
        const t = [r.dataset.search, r.querySelector('.mt').textContent, r.closest('.lib-group').querySelector('h2').textContent]
          .join(' ').toLowerCase().normalize('NFC');
        const all = ` ${t} ${t.replace(/-/g, ' ')} ${t.replace(/-/g, '')} `;
        known.set(r, { full: all, bare: bare(all) });
      }
      return known.get(r);
    };
    // One or two letters have to begin a word (Po is not in Supported). Words written together are looked up piece by
    // piece: Kurzhantelrudern, 啞鈴划船, ダンベルカール. A piece begins a word too; a very short one is the whole word.
    const has = (t, w) => {
      const cjk = /[\u3040-\u9fff\uac00-\ud7af]/.test(w);
      if (t.includes(cjk || w.length > 2 ? w : ` ${w}`)) return true;
      const [start, whole] = cjk ? [2, 1] : [4, 3];
      const fits = (p) => (p.length >= start && t.includes(` ${p}`)) || (p.length >= whole && t.includes(` ${p} `));
      let from = 0;
      while (from < w.length) {
        let to = w.length;
        while (to > from && !fits(w.slice(from, to))) to -= 1;
        if (to === from) return false;
        from = to;
      }
      return true;
    };
    const apply = () => {
      const words = input.value.trim().toLowerCase().normalize('NFC').split(/\s+/).filter(Boolean)
        .map((w) => [bare(w) === w ? 'bare' : 'full', w]);
      let shown = 0;
      rows.forEach((r) => {
        const ok = words.every(([kind, w]) => has(textOf(r)[kind], w)) && (equip === 'all' || r.dataset.equip === equip);
        r.hidden = !ok;
        if (ok) shown += 1;
      });
      groups.forEach((g) => {
        const n = g.querySelectorAll('.lib-row:not([hidden])').length;
        g.hidden = n === 0;
        g.querySelector('[data-n]').textContent = n;
      });
      empty.hidden = shown > 0;
    };
    input.addEventListener('input', apply);
    chips.forEach((c) => c.addEventListener('click', () => {
      equip = c.dataset.equip;
      chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
      apply();
    }));
  }

  // ---- exercises without a web guide: they're in the app ----
  const sheet = document.getElementById('app-sheet');
  if (sheet && sheet.showModal) {
    document.querySelectorAll('[data-in-app]').forEach((b) => b.addEventListener('click', () => {
      sheet.querySelector('[data-sheet-name]').textContent = b.dataset.inApp;
      sheet.showModal();
    }));
    sheet.addEventListener('click', (ev) => { if (ev.target === sheet) sheet.close(); });
  }

  // ---- owner switch on /waitlist/ ----
  const sw = document.querySelector('[data-owner-switch]');
  if (sw) {
    const sheet = document.querySelector('[data-sheet]').href;
    if (store.get('musq_owner') === '1') { store.set('musq_sheet', sheet); store.set('musq_owner', ''); }  // how the switch was kept until 2026-12-29
    sw.checked = !!store.get('musq_sheet');
    sw.addEventListener('change', () => { store.set('musq_sheet', sw.checked ? sheet : ''); location.reload(); });
  }
})();

// Close the language menu when tapping anywhere else.
document.addEventListener('click', (ev) => {
  document.querySelectorAll('details.lang[open]').forEach((d) => { if (!d.contains(ev.target)) d.open = false; });
});
