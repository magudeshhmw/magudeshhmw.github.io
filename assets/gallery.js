/* Event Gallery: one album per folder in your GitHub repo.
 * Folder name = event title. First image in the folder = cover.
 * To add an event, add a folder of photos under GALLERY.path in the repo.
 */
window.GALLERY = {
  user: 'magudeshhmw', repo: 'magudeshhmw.github.io', branch: 'main', path: 'sample/image', rootTitle: 'Highlights',
  person: 'Magudeshwaran H (Magudesh), AI developer from Salem, Tamil Nadu',  // used in photo descriptions for Google Images
  thumbs: true       // load resized previews through the free wsrv.nl image proxy (much faster than the full 5-10 MB photos); set false to always load originals
};

(() => {
  const G = window.GALLERY;
  const IMG = /\.(jpe?g|png|webp|gif|avif)$/i;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const RAW = `https://raw.githubusercontent.com/${G.user}/${G.repo}/${G.branch}/`;
  const SITE = location.hostname === `${G.user}.github.io` ? `${location.origin}/${G.repo === location.hostname ? '' : G.repo + '/'}` : '';
  const own = u => SITE && u.startsWith(RAW) ? SITE + u.slice(RAW.length) : u;
  const altOf = (a, i) => esc(`${G.person}, at ${a.title}${i ? ` (photo ${i + 1})` : ''}`);
  const rawUrl = p => `https://raw.githubusercontent.com/${G.user}/${G.repo}/${G.branch}/${p.split('/').map(encodeURIComponent).join('/')}`;
  const dateOf = name => { const m = name.match(/(20\d{2})(\d{2})(\d{2})/); return m && +m[2] >= 1 && +m[2] <= 12 ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };

  /* Albums are cached in the browser for 3 hours; if GitHub's rate limit (60/hour per visitor) is hit,
     the last saved copy is used so the gallery never shows an error to a returning visitor. */
  async function loadAlbums() {
    const key = `hmw-gal-${G.repo}-${G.path}`, TTL = 3 * 3600e3;
    let saved = null; try { saved = JSON.parse(localStorage.getItem(key) || sessionStorage.getItem(key) || 'null'); } catch (e) {}
    if (Array.isArray(saved)) saved = { t: 0, albums: saved };
    /* a saved copy from before the albums were last changed (renamed/added) is thrown away */
    const snap = Array.isArray(window.GALLERY_SNAPSHOT) ? window.GALLERY_SNAPSHOT : [];
    const sig = a => a.map(x => x.title + ':' + x.imgs.map(i => i.name).join(',')).sort().join('|'), ver = sig(snap);
    if (saved && snap.length && saved.v !== ver) { saved = null; try { localStorage.removeItem(key); } catch (e) {} }
    if (saved && Date.now() - saved.t < TTL) return saved.albums;
    try {
      const res = await fetch(`https://api.github.com/repos/${G.user}/${G.repo}/git/trees/${G.branch}?recursive=1`);
      if (!res.ok) throw new Error('GitHub API ' + res.status);
      const data = await res.json();
      const groups = {};
      data.tree.filter(t => t.type === 'blob' && t.path.startsWith(G.path + '/') && IMG.test(t.path)).forEach(t => {
        const rel = t.path.slice(G.path.length + 1).split('/');
        const title = rel.length > 1 ? rel[0] : G.rootTitle;
        (groups[title] = groups[title] || []).push({ url: rawUrl(t.path), name: rel[rel.length - 1] });
      });
      const albums = Object.entries(groups).map(([title, imgs]) => {
        const dates = imgs.map(i => dateOf(i.name)).filter(Boolean).sort((a, b) => a - b);
        return { title: title.replace(/[-_]+/g, ' '), imgs, date: dates[0] ? dates[0].getTime() : 0 };
      }).sort((a, b) => (a.title === G.rootTitle) - (b.title === G.rootTitle) || b.date - a.date);
      try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v: ver, albums })); } catch (e) {}
      return albums;
    } catch (e) {
      if (saved && saved.albums && saved.albums.length) return saved.albums;
      if (Array.isArray(window.GALLERY_SNAPSHOT) && window.GALLERY_SNAPSHOT.length) return window.GALLERY_SNAPSHOT;  // built-in copy (assets/albums.js)
      throw e;
    }
  }

  /* small previews for covers and grids; the full photo is still used in the slider */
  const thumb = (url, w) => G.thumbs ? `https://wsrv.nl/?url=${encodeURIComponent(url.replace(/^https?:\/\//, ''))}&w=${w}&output=webp&q=78` : url;
  const pic = (url, w, alt = '', cls = '') => `<img src="${thumb(url, w)}" alt="${alt}" loading="lazy" decoding="async"${cls ? ` class="${cls}"` : ''} onerror="this.onerror=null;this.src='${url}'">`;
  const plural = n => `${n} photo${n > 1 ? 's' : ''}`;
  const fmt = t => { if (!t) return 'Moments'; const d = new Date(t); return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

  function render(el, albums, limit) {
    const list = limit ? albums.slice(0, limit) : albums;
    el.innerHTML = list.map((a, i) => `
      <article class="ev ${i % 2 ? 'rt' : ''}">
        <span class="ev-dot"></span>
        <div class="ev-date">${fmt(a.date)}</div>
        <button class="ev-card" data-i="${albums.indexOf(a)}" aria-label="Open album ${esc(a.title)}">
          <div class="ev-cover"><img src="${a.imgs[0].url}" alt="${altOf(a, 0)}" loading="lazy"><span class="ev-count">${a.imgs.length} photo${a.imgs.length > 1 ? 's' : ''}</span></div>
          <div class="ev-body">
            <h4>${esc(a.title)}</h4>
            <div class="ev-thumbs">${a.imgs.slice(1, 5).map(im => `<img src="${im.url}" alt="" loading="lazy">`).join('')}${a.imgs.length > 5 ? `<span>+${a.imgs.length - 5}</span>` : ''}</div>
            <span class="ev-open">View album <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
          </div>
        </button>
      </article>`).join('');
    el.querySelectorAll('.ev-card').forEach(b => b.addEventListener('click', () => openAlbum(albums[+b.dataset.i])));
    if (window.IntersectionObserver) {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });
      el.querySelectorAll('.ev').forEach(a => io.observe(a));
    } else el.querySelectorAll('.ev').forEach(a => a.classList.add('in'));
  }


  /* Photo-box board (Napkin "toolbox" style): album labels around a box of polaroids */
  const ICON = t => /hack|hackathon/i.test(t) ? '<path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>'
    : /gen ?ai|\bai\b|agent|llm/i.test(t) ? '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 13.5h.01M15 13.5h.01"/><path d="M19 2l.7 1.8L21.5 4.5l-1.8.7L19 7l-.7-1.8-1.8-.7 1.8-.7z"/>'
    : /google|gdg|devfest|summit|conf/i.test(t) ? '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/>'
    : '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>';
  function renderBoard(el, albums, limit) {
    const list = limit ? albums.slice(0, limit) : albums;
    const L = [], R = [];
    list.forEach((a, i) => (i % 2 ? R : L).push(a));
    const item = a => { const i = albums.indexOf(a); return `
      <button class="gb-i" data-i="${i}" aria-label="Open album ${esc(a.title)}">
        <span class="gb-ic"><svg viewBox="0 0 24 24">${ICON(a.title)}</svg></span>
        <b>${esc(a.title)}${albums.indexOf(a) === 0 && a.date ? ' <span class="gb-new">Latest</span>' : ''}</b>
        <small>${plural(a.imgs.length)} · ${fmt(a.date)}</small>
        <span class="gb-th">${a.imgs.slice(0, 4).map(im => pic(im.url, 120)).join('')}</span>
        <span class="gb-go">Open album →</span>
      </button>`; };
    const pols = list.slice(0, 6);
    const n = pols.length, spread = Math.min(16, 40 / Math.max(n - 1, 1));
    const fan = pols.map((a, k) => { const t = n > 1 ? k / (n - 1) - .5 : 0; return `
      <figure class="pol" data-i="${albums.indexOf(a)}" style="--r:${(t * spread * (n - 1)).toFixed(1)}deg;--x:${(t * 62).toFixed(0)}%;--z:${k}">
        ${pic(a.imgs[0].url, 420, altOf(a, 0))}<figcaption>${esc(a.title)}</figcaption>
      </figure>`; }).join('');
    el.innerHTML = `
      <div class="gb-box">
        <div class="gb-fan">${fan}</div>
        <svg class="gb-crate" viewBox="0 0 340 190" aria-hidden="true">
          <rect x="6" y="10" width="328" height="176" rx="8" fill="#55504f"/>
          <rect x="0" y="0" width="340" height="22" rx="6" fill="#4a4544"/>
          <g fill="none" stroke="#efe6d6" stroke-width="2.4" stroke-linecap="round" opacity=".9">
            <path d="M24 62h292M24 118h292"/><path d="M60 40h40M210 40h70M40 92h26M250 92h40M90 146h60M230 146h50"/><path d="M300 30v20M120 100v12"/>
          </g>
          <rect x="120" y="76" width="100" height="34" rx="6" fill="#efe6d6"/>
          <text x="170" y="99" text-anchor="middle" font-family="Barlow,Outfit,sans-serif" font-weight="700" font-size="16" letter-spacing="3" fill="#4a3b47">EVENTS</text>
        </svg>
      </div>
      <p class="gb-hint">Tap a photo to open its album</p>`;
    const lift = (i, on) => el.querySelectorAll(`[data-i="${i}"]`).forEach(x => x.classList.toggle('up', on));
    el.querySelectorAll('.gb-i,.pol').forEach(x => {
      x.addEventListener('mouseenter', () => { el.classList.add('hov'); lift(x.dataset.i, true); });
      x.addEventListener('mouseleave', () => { el.classList.remove('hov'); lift(x.dataset.i, false); });
      x.addEventListener('focus', () => lift(x.dataset.i, true)); x.addEventListener('blur', () => lift(x.dataset.i, false));
      x.addEventListener('click', () => openAlbum(albums[+x.dataset.i]));
    });
    /* gentle idle cycle so the box feels alive */
    let k = 0; clearInterval(el._cyc);
    el._cyc = setInterval(() => { if (el.classList.contains('hov') || document.hidden) return; el.querySelectorAll('.pol.cyc').forEach(p => p.classList.remove('cyc')); const ps = el.querySelectorAll('.pol'); if (ps.length) ps[k++ % ps.length].classList.add('cyc'); }, 2600);
    if (window.IntersectionObserver) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { el.classList.add('in'); o.disconnect(); } }, { threshold: .2 }).observe(el); else el.classList.add('in');
  }



  /* 3D photo carousel: newest albums' photos on a spinning ring; drag to spin, click to open */
  function renderRing(el, albums, limit) {
    const list = albums.slice(0, limit || 8);
    const cards = [];
    for (let k = 0; cards.length < Math.max(8, list.length) && k < 40; k++) list.forEach(a => { const im = a.imgs[k]; if (im && cards.length < Math.max(8, list.length)) cards.push({ a, im }); });
    const N = cards.length, step = 360 / N;
    const touch = matchMedia('(max-width:720px), (hover:none) and (pointer:coarse)').matches;  // per-frame blur is too heavy for phones
    el.innerHTML = `
      <div class="gx-stage"><div class="gx-ring">${cards.map((c, i) => `
        <button class="gx-card" type="button" data-i="${albums.indexOf(c.a)}" style="--i:${i}" aria-label="Open album ${esc(c.a.title)}">
          ${pic(c.im.url, 360, altOf(c.a, c.a.imgs.indexOf(c.im)))}<span>${esc(c.a.title)}</span></button>`).join('')}</div>
        <div class="gx-floor"></div></div>
      <div class="gx-cap"><small>Now showing</small><b></b><em></em><button class="gx-open" type="button">Open album →</button></div>
      <p class="gb-hint">Drag to spin · tap a photo to open its album</p>`;
    const ring = el.querySelector('.gx-ring'), cs = [...el.querySelectorAll('.gx-card')], cap = el.querySelector('.gx-cap');
    let R = 0, ang = 0, vel = .12, drag = false, x0 = 0, a0 = 0, moved = false, hover = false, front = -1, lastX = 0, lastT = 0;
    const size = () => { const w = cs[0].offsetWidth; R = Math.round(w / 2 / Math.tan(Math.PI / N) + w * .55); cs.forEach((c, i) => c.style.transform = `rotateY(${i * step}deg) translateZ(${R}px)`); el.style.setProperty('--R', R + 'px'); };
    const paint = () => {
      ring.style.transform = `translateZ(${-R}px) rotateX(-7deg) rotateY(${ang}deg)`;
      let best = -2, bi = 0;
      cs.forEach((c, i) => { const d = Math.cos((i * step + ang) * Math.PI / 180); c.style.opacity = (.25 + .75 * (d + 1) / 2).toFixed(3); if (!touch) c.style.filter = d < .2 ? `blur(${((.2 - d) * 2.5).toFixed(2)}px) saturate(.7)` : ''; if (d > best) { best = d; bi = i; } });
      if (bi !== front) { front = bi; cs.forEach((c, i) => c.classList.toggle('front', i === bi)); const a = albums[+cs[bi].dataset.i];
        cap.querySelector('b').textContent = a.title; cap.querySelector('em').textContent = `${fmt(a.date)} · ${plural(a.imgs.length)}`; cap.dataset.i = cs[bi].dataset.i; cap.classList.remove('pop'); void cap.offsetWidth; cap.classList.add('pop'); }
    };
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let vis = false;
    const loop = () => { if (touch && window.hmwScrolling && !drag) { if (vis) requestAnimationFrame(loop); return; } if (!drag) { if (!hover && !reduce) vel += (.12 - vel) * .02; else vel *= .9; ang += vel; } paint(); if (vis) requestAnimationFrame(loop); };
    const stage = el.querySelector('.gx-stage');
    stage.addEventListener('pointerdown', e => { drag = true; moved = false; x0 = lastX = e.clientX; a0 = ang; lastT = performance.now(); stage.setPointerCapture(e.pointerId); stage.classList.add('drag'); });
    stage.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - x0; if (Math.abs(dx) > 5) moved = true; ang = a0 + dx * .35; const t = performance.now(); vel = (e.clientX - lastX) * .35 / Math.max(16, t - lastT) * 16; lastX = e.clientX; lastT = t; });
    const up = e => { if (!drag) return; drag = false; stage.classList.remove('drag');
      if (!moved) { const hit = document.elementFromPoint(e.clientX, e.clientY); const c = hit && hit.closest('.gx-card'); if (c) openAlbum(albums[+c.dataset.i]); } };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', () => { drag = false; stage.classList.remove('drag'); });
    stage.addEventListener('mouseenter', () => hover = true); stage.addEventListener('mouseleave', () => hover = false);
    cs.forEach(c => c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAlbum(albums[+c.dataset.i]); } }));
    cap.querySelector('.gx-open').onclick = () => openAlbum(albums[+cap.dataset.i]);
    addEventListener('resize', () => { size(); paint(); }); size(); paint();
    new IntersectionObserver(([e]) => { const was = vis; vis = e.isIntersecting; if (vis) el.classList.add('in'); if (vis && !was) requestAnimationFrame(loop); }, { threshold: .1 }).observe(el);
  }

  /* Album card shared by the film strip and the full gallery grid */
  const card = (a, albums) => `
    <button class="gc" data-i="${albums.indexOf(a)}" aria-label="Open album ${esc(a.title)}, ${plural(a.imgs.length)}">
      <span class="gc-pile">${a.imgs.slice(1, 3).map(im => pic(im.url, 260)).join('')}</span>
      <span class="gc-frame">${pic(a.imgs[0].url, 520, altOf(a, 0))}<span class="gc-n">${plural(a.imgs.length)}</span></span>
      <b>${esc(a.title)}</b><small>${fmt(a.date)}</small>
    </button>`;
  const monthKey = a => a.date ? fmt(a.date) : 'Moments';
  const groupByMonth = list => list.reduce((g, a) => { const k = monthKey(a); (g.at(-1) && g.at(-1)[0] === k) ? g.at(-1)[1].push(a) : g.push([k, [a]]); return g; }, []);
  const bindCards = (root, albums) => root.querySelectorAll('.gc').forEach(b => b.addEventListener('click', () => { if (!root._drag) openAlbum(albums[+b.dataset.i]); }));

  /* Film strip: every album, newest first, grouped by month on a timeline; scales to any number of events */
  function renderRail(host, albums) {
    const total = albums.reduce((n, a) => n + a.imgs.length, 0);
    host.innerHTML = `
      <div class="gr-head"><div><small>Every event so far</small><h3>${albums.length} albums · ${total} photos</h3></div>
        <div class="gr-nav"><button class="gr-b prev" type="button" aria-label="Scroll back">‹</button><button class="gr-b next" type="button" aria-label="Scroll forward">›</button></div></div>
      <div class="gr-track" tabindex="0" aria-label="All event albums. Scroll sideways to see more."><div class="gr-in">
        ${groupByMonth(albums).map(([m, list]) => `<div class="gr-g"><span class="gr-m">${m}</span><div class="gr-cards">${list.map(a => card(a, albums)).join('')}</div></div>`).join('')}
      </div></div>
      <div class="gr-prog"><i></i></div>`;
    const tr = host.querySelector('.gr-track'), bar = host.querySelector('.gr-prog i'), prev = host.querySelector('.prev'), next = host.querySelector('.next');
    const upd = () => { const max = tr.scrollWidth - tr.clientWidth; const k = max > 0 ? tr.scrollLeft / max : 1;
      bar.style.width = Math.max(8, tr.clientWidth / tr.scrollWidth * 100) + '%'; bar.style.left = k * (100 - parseFloat(bar.style.width)) + '%';
      prev.disabled = tr.scrollLeft < 4; next.disabled = tr.scrollLeft > max - 4; host.classList.toggle('fits', max <= 4); };
    tr.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd(); setTimeout(upd, 600);
    prev.onclick = () => tr.scrollBy({ left: -tr.clientWidth * .8, behavior: 'smooth' });
    next.onclick = () => tr.scrollBy({ left: tr.clientWidth * .8, behavior: 'smooth' });
    /* drag to scroll with a mouse (touch already swipes natively) */
    let x0 = 0, s0 = 0, down = false;
    tr.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; host._drag = false; x0 = e.clientX; s0 = tr.scrollLeft; });
    addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - x0; if (Math.abs(dx) > 6) { host._drag = true; tr.classList.add('drag'); } tr.scrollLeft = s0 - dx; });
    addEventListener('pointerup', () => { if (!down) return; down = false; tr.classList.remove('drag'); setTimeout(() => host._drag = false, 0); });
    bindCards(host, albums);
    if (window.IntersectionObserver) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { host.classList.add('in'); o.disconnect(); } }, { threshold: .15 }).observe(host); else host.classList.add('in');
  }

  /* Full gallery page: year filter + search, albums grouped by month in a responsive grid */
  function renderGrid(el, albums) {
    const years = [...new Set(albums.map(a => a.date ? new Date(a.date).getFullYear() : null).filter(Boolean))].sort((a, b) => b - a);
    el.innerHTML = `
      <div class="gg-bar"><div class="gg-chips"><button class="on" data-y="all" type="button">All <span>${albums.length}</span></button>${years.map(y => `<button data-y="${y}" type="button">${y} <span>${albums.filter(a => a.date && new Date(a.date).getFullYear() === y).length}</span></button>`).join('')}</div>
        <label class="gg-search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input type="search" placeholder="Search events" aria-label="Search events"></label></div>
      <div class="gg-body"></div>`;
    const body = el.querySelector('.gg-body'), input = el.querySelector('input');
    let year = 'all';
    const draw = () => {
      const q = input.value.trim().toLowerCase();
      const list = albums.filter(a => (year === 'all' || (a.date && new Date(a.date).getFullYear() === +year)) && (!q || a.title.toLowerCase().includes(q)));
      const byYear = list.reduce((g, a) => { const k = a.date ? String(new Date(a.date).getFullYear()) : 'More moments'; (g.at(-1) && g.at(-1)[0] === k) ? g.at(-1)[1].push(a) : g.push([k, [a]]); return g; }, []);
      body.innerHTML = list.length ? byYear.map(([m, l]) => `<section class="gg-sec"><h3>${m}<span>${l.length} album${l.length > 1 ? 's' : ''}</span></h3><div class="gg-grid">${l.map(a => card(a, albums)).join('')}</div></section>`).join('')
        : '<p class="gg-empty">No events match that search.</p>';
      bindCards(body, albums);
      body.querySelectorAll('.gc').forEach((c, i) => c.style.setProperty('--d', Math.min(i, 10) * 50 + 'ms'));
      requestAnimationFrame(() => body.classList.add('in'));
    };
    el.querySelectorAll('.gg-chips button').forEach(b => b.onclick = () => { year = b.dataset.y; el.querySelectorAll('.gg-chips button').forEach(x => x.classList.toggle('on', x === b)); body.classList.remove('in'); draw(); });
    input.addEventListener('input', () => { body.classList.remove('in'); draw(); });
    draw();
  }

  /* Album viewer: grid, then full-screen slider with keys and swipe */
  let viewer;
  function ensureViewer() {
    if (viewer) return viewer;
    viewer = document.createElement('div');
    viewer.className = 'av';
    viewer.innerHTML = `
      <div class="av-head"><div><small>Event album</small><h3></h3></div><button class="av-x" aria-label="Close">✕</button></div>
      <div class="av-grid"></div>
      <div class="av-slide" hidden><button class="av-nav prev" aria-label="Previous">‹</button><img alt=""><button class="av-nav next" aria-label="Next">›</button><div class="av-cap"></div><button class="av-back" aria-label="Back to album">✕</button></div>`;
    document.body.appendChild(viewer);
    const slide = viewer.querySelector('.av-slide'), img = slide.querySelector('img'), cap = slide.querySelector('.av-cap');
    let cur = [], idx = 0, curA = null;
    viewer.show = (a) => {
      cur = a.imgs; curA = a; viewer.querySelector('h3').textContent = a.title;
      viewer.querySelector('.av-grid').innerHTML = a.imgs.map((im, i) => `<button data-k="${i}" style="--d:${Math.min(i, 12) * 40}ms">${pic(im.url, 520, altOf(a, i))}</button>`).join('');
      viewer.querySelectorAll('.av-grid button').forEach(b => b.onclick = () => go(+b.dataset.k));
      slide.hidden = true; viewer.classList.add('open'); document.body.style.overflow = 'hidden';
    };
    const go = i => { idx = (i + cur.length) % cur.length; img.src = cur[idx].url; img.alt = `${G.person}, at ${curA.title} (photo ${idx + 1})`; cap.textContent = `${idx + 1} / ${cur.length}`; slide.hidden = false; };
    const close = () => { viewer.classList.remove('open'); document.body.style.overflow = ''; };
    viewer.querySelector('.av-x').onclick = close;
    slide.querySelector('.av-back').onclick = () => slide.hidden = true;
    slide.querySelector('.prev').onclick = () => go(idx - 1);
    slide.querySelector('.next').onclick = () => go(idx + 1);
    addEventListener('keydown', e => {
      if (!viewer.classList.contains('open')) return;
      if (e.key === 'Escape') slide.hidden ? close() : (slide.hidden = true);
      if (!slide.hidden && e.key === 'ArrowRight') go(idx + 1);
      if (!slide.hidden && e.key === 'ArrowLeft') go(idx - 1);
    });
    let sx = 0; slide.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
    slide.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) go(idx + (dx < 0 ? 1 : -1)); });
    return viewer;
  }
  function openAlbum(a) { ensureViewer().show(a); }

  window.initGallery = async (el, limit, mode) => {
    if (!el) return;
    el.innerHTML = '<div class="ev-loading"><i></i><i></i><i></i></div>';
    try {
      const albums = (await loadAlbums()).map(a => ({ ...a, imgs: a.imgs.map(im => ({ ...im, url: own(im.url) })) }));
      if (!albums.length) throw new Error('empty');
      if (mode === 'board') {
        renderRing(el, albums, limit || 8);
        let host = el.nextElementSibling;
        if (!host || !host.classList.contains('gr')) { host = document.createElement('div'); host.className = 'gr'; el.after(host); }
        renderRail(host, albums);
      } else if (mode === 'grid') renderGrid(el, albums);
      else render(el, albums, limit);
      const c = document.querySelector('[data-album-count]'); if (c) c.textContent = albums.length;
    } catch (e) {
      console.warn('Gallery:', e);
      el.innerHTML = `<p class="ev-err">The gallery couldn't load right now. <a href="https://github.com/${G.user}/${G.repo}/tree/${G.branch}/${G.path}" target="_blank" rel="noopener">See the photos on GitHub ↗</a></p>`;
    }
  };
})();
