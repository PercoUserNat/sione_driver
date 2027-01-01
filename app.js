/* Affichage : connexion, espace joueur, espace creator, plateau. */
(async () => {
  const G = Game, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const app = $('#app'), dlg = $('#dlg'), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const s = (n, one, many = one + 's') => n + ' ' + (n > 1 ? many : one);
  const ICON = {
    h: '<path d="M3 12h17M14 6l6 6-6 6"/>', v: '<path d="M12 3v17M6 14l6 6 6-6"/>', back: '<path d="M19 5H9L3 12l6 7h10zM16 9l-6 6M10 9l6 6"/>',
    up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>',
    del: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', ok: '<path d="M4 13l5 5L20 6"/>'
  };
  const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
  const dirName = d => d === 'h' ? 'horizontal' : 'vertical';

  let store, role = null, bag = [], leave = null;
  const later = f => bag.push(f);
  const watch = (c, id, cb) => later(store.watch(c, id, cb, e => toast(e.message, true)));
  const on = (t, e, f, o) => { t.addEventListener(e, f, o); later(() => t.removeEventListener(e, f, o)); };

  let tt;
  function toast(m, bad) { const t = $('#toast'); t.textContent = m; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => t.className = '', bad ? 6500 : 3500); }
  const attempt = async f => { try { return await f(); } catch (e) { if (!e.friendly) console.error(e); toast(e.friendly ? e.message : 'Une erreur est survenue. Recharge la page puis recommence.', true); return false; } };
  function modal(html, bind) {
    dlg.innerHTML = html; dlg.className = ''; if (!dlg.open) dlg.showModal();
    $$('[data-close]', dlg).forEach(b => b.onclick = () => dlg.close()); bind?.(dlg);
  }
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  const confirmBox = (title, text, label, go) => modal(`<h2>${title}</h2><p>${text}</p><div class="acts"><button class="btn main" id="yes">${label}</button><button class="btn" data-close>Annuler</button></div>`,
    d => $('#yes', d).onclick = () => { d.close(); go(); });

  /* ---------- Pétales ---------- */
  const cv = $('#petals'), cx = cv.getContext('2d'); let ps = [], raf = 0;
  function petals(n, x = innerWidth / 2, y = innerHeight / 3, spread = 60) {
    if (still) return;
    cv.width = innerWidth; cv.height = innerHeight;
    for (let i = 0; i < n; i++) ps.push({x: x + (Math.random() - .5) * spread, y: y + (Math.random() - .5) * spread / 3, vx: (Math.random() - .5) * 5, vy: -Math.random() * 4, a: Math.random() * 6, w: (Math.random() - .5) * .12, z: 5 + Math.random() * 8, c: ['#fff3e6', '#e23a1e', '#ff8a5a'][i % 3]});
    if (!raf) raf = requestAnimationFrame(step);
  }
  function step() {
    cx.clearRect(0, 0, cv.width, cv.height);
    ps = ps.filter(p => p.y < innerHeight + 20);
    for (const p of ps) {
      p.vy = Math.min(p.vy + .07, 2.4); p.vx = p.vx * .98 + Math.sin(p.a) * .08; p.x += p.vx; p.y += p.vy; p.a += p.w;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.scale(1, .55 + .35 * Math.sin(p.a * 1.7)); cx.fillStyle = p.c;
      cx.beginPath(); cx.moveTo(0, p.z); cx.bezierCurveTo(-p.z, p.z * .3, -p.z * .8, -p.z, 0, -p.z * .75); cx.bezierCurveTo(p.z * .8, -p.z, p.z, p.z * .3, 0, p.z); cx.fill(); cx.restore();
    }
    raf = ps.length ? requestAnimationFrame(step) : (cx.clearRect(0, 0, cv.width, cv.height), 0);
  }

  /* ---------- Cadre commun ---------- */
  const frame = (nav, body) => `<header class="top"><a class="logo" href="#accueil"><i lang="ja" aria-hidden="true">言</i>Kotoba</a><nav>${nav}</nav><button class="btn box" id="account">Compte</button></header><main>${body}</main>`;
  const demoNote = () => store.mode === 'local' ? '<p class="demo">Mode démo : les grilles restent dans ce navigateur. Branche Firebase pour jouer sur deux appareils.</p>' : '';
  function account() {
    modal(`<h2>Ton compte</h2><p>Tu es connecté en tant que ${role === 'creator' ? 'creator' : 'joueur'}.</p>
      <form id="pw"><h3>Changer le mot de passe</h3>
      <label>Mot de passe actuel<input type="password" name="cur" autocomplete="current-password" required></label>
      <label>Nouveau mot de passe (8 caractères minimum)<input type="password" name="next" autocomplete="new-password" minlength="8" required></label>
      <p class="err" role="alert"></p><button class="btn main">Changer le mot de passe</button></form>
      <div class="acts"><button class="btn" id="out">Se déconnecter</button><button class="btn" data-close>Fermer</button></div>`, d => {
      $('#out', d).onclick = () => { d.close(); attempt(() => store.logout()); };
      $('#pw', d).onsubmit = async e => {
        e.preventDefault(); const f = e.target;
        try { await store.password(f.cur.value, f.next.value); d.close(); toast('Mot de passe changé.'); } catch (x) { $('.err', f).textContent = x.message; }
      };
    });
  }
  function mount(world, nav, body) {
    document.body.dataset.world = world; app.innerHTML = nav === null ? body : frame(nav, body);
    const a = $('#account'); if (a) a.onclick = account; scrollTo(0, 0);
  }

  /* Miniature d'une grille */
  function mini(words, size, done = {}) {
    const ws = words.filter(G.placed); if (!ws.length) return '<svg class="mini" viewBox="0 0 10 10" aria-hidden="true"></svg>';
    const b = G.bounds(ws, size), full = new Set(ws.filter(w => done[w.id]).flatMap(G.cellsOf)), m = Math.max(b.rows, b.cols);
    return `<svg class="mini" viewBox="${(b.cols - m) / 2} ${(b.rows - m) / 2} ${m} ${m}" aria-hidden="true">${[...new Set(ws.flatMap(G.cellsOf))].map(k => { const [r, c] = k.split('_'); return `<rect x="${c - b.c0 + .06}" y="${r - b.r0 + .06}" width=".88" height=".88" rx=".16" class="${full.has(k) ? 'f' : ''}"/>`; }).join('')}</svg>`;
  }

  /* Bandeau qui explique pourquoi la base ne répond pas */
  async function health() {
    const h = await store.health().catch(() => null), e = $('#health'); if (!e) return !h;
    e.innerHTML = h ? `<h2>${esc(h.title)}</h2><p>${esc(h.text)}</p><button class="btn">Réessayer</button>` : ''; e.hidden = !h;
    const b = $('button', e); if (b) b.onclick = () => { b.disabled = true; b.textContent = 'Vérification…'; health().then(ok => ok && route()); };
    return !h;
  }
  /* Bouton qui montre qu'il travaille */
  async function busy(b, label, f) { const t = b.innerHTML; b.disabled = true; b.textContent = label; try { return await attempt(f); } finally { b.disabled = false; b.innerHTML = t; } }

  /* ---------- Connexion ---------- */
  function vLogin() {
    mount('login', null, `<main class="login"><div class="disc" lang="ja" aria-hidden="true">言葉</div>
      <section class="door"><h1>Kotoba</h1><p class="lead">Kotoba, « mot » en japonais. Des questions, un plateau, tes lettres.</p>
      <form id="in"><label>Identifiant<input name="id" id="login-id" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
      <label>Mot de passe<input name="pw" id="login-pw" type="password" autocomplete="current-password" required></label>
      <label class="see"><input type="checkbox" id="see"> Afficher le mot de passe</label>
      <p class="err" role="alert"></p><button class="btn main">Entrer</button></form>${demoNote()}</section></main>`);
    $('#see').onchange = e => $('#login-pw').type = e.target.checked ? 'text' : 'password';
    $('#in').onsubmit = async e => {
      e.preventDefault(); const f = e.target, b = $('.btn', f); b.disabled = true; $('.err', f).textContent = '';
      try { await store.login(f.elements.id.value.trim().toLowerCase().split('@')[0], f.elements.pw.value); }
      catch (x) { if (!x.friendly) console.error(x); $('.err', f).textContent = x.friendly ? x.message : 'Connexion impossible. Recharge la page.'; b.disabled = false; }
    };
  }

  /* ---------- Accueil joueur ---------- */
  function vPlayer() {
    mount('nuit', '<a href="#accueil" aria-current="page">Grilles</a>', `<section class="home"><h1 id="ht">Grilles</h1><p id="hp">Chargement…</p><div id="health" class="health" role="alert" hidden></div><div id="list" class="list"></div>${demoNote()}</section>`);
    health();
    let P = null, R = null;
    const draw = () => {
      if (!P || !R) return;
      const rows = P.sort((a, b) => b.at - a.at).map(p => { const g = R.find(x => x.v === p.salt) || {solved: {}}; return {p, g, n: Object.keys(g.solved).length}; });
      const open = rows.filter(x => x.n < x.p.words.length).length;
      $('#ht').textContent = !rows.length ? 'Aucune grille pour l’instant' : open ? s(open, 'grille') + ' à résoudre' : 'Tout est résolu';
      $('#hp').textContent = !rows.length ? 'La prochaine apparaîtra ici dès sa publication.' : 'Lis les questions, pose les lettres, valide tes mots.';
      $('#list').innerHTML = rows.map(({p, g, n}) => `<a class="row" href="#jouer-${esc(p.id)}">${mini(p.words, p.size, g.solved)}<span><b>${esc(p.title)}</b><small>${n === p.words.length ? 'Terminée' : n ? n + ' sur ' + s(p.words.length, 'mot') : s(p.words.length, 'question')}</small></span><span class="btn ${n === p.words.length ? '' : 'main'}">${n === p.words.length ? 'Revoir' : n || Object.values(g.letters || {}).some(Boolean) ? 'Continuer' : 'Jouer'}</span></a>`).join('');
    };
    watch('puzzles', null, x => { P = x; draw(); }); watch('progress', null, x => { R = x; draw(); });
  }

  /* ---------- Accueil creator ---------- */
  function vCreator() {
    mount('nuit', '<a href="#accueil" aria-current="page">Mes grilles</a>', `<section class="home"><h1>Mes grilles</h1><p>Écris les questions, place les réponses, publie.</p><div id="health" class="health" role="alert" hidden></div><div class="acts big"><button class="btn main" id="new">Nouvelle grille</button><button class="btn" id="ex">Ajouter la grille d’exemple</button></div><div id="list" class="list"><p class="empty">Chargement…</p></div>${demoNote()}</section>`);
    health();
    const make = (b, d) => busy(b, 'Création…', async () => { try { await store.write([['drafts', d.id, d]]); } catch (e) { health(); throw e; } location.hash = 'editer-' + d.id; });
    $('#new').onclick = e => make(e.currentTarget, G.newDraft(10)); $('#ex').onclick = e => make(e.currentTarget, G.sample());
    let D = null, R = null;
    const draw = () => {
      if (!D || !R) return;
      $('#list').innerHTML = D.sort((a, b) => b.at - a.at).map(d => {
        const g = d.pub && R.find(x => x.v === d.pub.salt), n = g ? Object.keys(g.solved).length : 0, all = G.live(d).length;
        return `<article class="row">${mini(d.words, d.size, g?.solved)}<span><b>${esc(d.title || 'Grille sans titre')}</b><small>${d.pub ? 'Publiée, ' + n + ' sur ' + s(all, 'mot trouvé', 'mots trouvés') : 'Brouillon, ' + s(all, 'question')}</small></span>
          <span class="acts"><a class="btn main" href="#editer-${esc(d.id)}">Modifier</a>${d.pub ? `<a class="btn" href="#suivre-${esc(d.id)}">Suivre la partie</a>` : ''}<button class="btn sq" data-del="${esc(d.id)}" aria-label="Supprimer la grille ${esc(d.title)}">${icon('del')}</button></span></article>`;
      }).join('') || '<p class="empty">Aucune grille pour l’instant. Commence par « Nouvelle grille ».</p>';
      $$('[data-del]').forEach(b => b.onclick = () => confirmBox('Supprimer cette grille ?', 'Les questions, les réponses et la partie en cours seront effacées pour de bon.', 'Supprimer la grille',
        () => attempt(() => store.write([['drafts', b.dataset.del, null], ['puzzles', b.dataset.del, null], ['progress', b.dataset.del, null]]))));
    };
    watch('drafts', null, x => { D = x; draw(); }); watch('progress', null, x => { R = x; draw(); });
  }

  /* ---------- Plateau : jouer, tester, suivre ---------- */
  async function vBoard(id, mode) {
    const live = mode === 'live', test = mode === 'test';
    let P, draft = null;
    if (mode !== 'play') draft = await store.get('drafts', id);
    if (test) { if (!draft) return missing(); P = await G.publish(draft, G.uid()); } else P = await store.get('puzzles', id);
    if (!P || (live && !draft)) return missing();
    if (hashNow() !== current) return;
    const words = P.words, B = G.bounds(words, P.size), byCell = {}, answers = {};
    words.forEach(w => G.cellsOf(w).forEach((k, i) => { (byCell[k] ||= []).push({w, i}); }));
    if (draft) draft.words.forEach(w => answers[w.id] = G.norm(w.a));
    let st = G.newProgress(P.salt), pend = {}, cur = {w: words[0], i: 0}, bad = new Set(), timer, busy = false, opened = false;
    const letter = k => st.hints[k] || (k in pend ? pend[k] : st.letters[k]) || '';
    const locked = k => !!st.hints[k] || byCell[k].some(x => st.solved[x.w.id]);
    const text = w => G.cellsOf(w).map(k => letter(k) || ' ').join('');
    const points = w => G.cellsOf(w).reduce((n, k) => n + (st.hints[k] ? 0 : G.POINTS[letter(k)] || 0), 0);

    const nav = role === 'creator' ? `<a href="#accueil">Mes grilles</a><a href="#editer-${esc(id)}">Modifier</a>` : '<a href="#accueil">Grilles</a>';
    mount(role === 'creator' ? 'nuit' : 'rouge', nav, `<section class="play ${mode}">
      <div class="head"><h1>${esc(P.title)}</h1><p><b id="found"></b><b id="score"></b></p></div>
      ${test ? '<p class="demo">Essai : rien n’est enregistré et le joueur ne voit rien.</p>' : live ? '<p class="demo">Tu vois les lettres du joueur en direct. Touche une case vide pour lui offrir la lettre.</p>' : ''}
      <div class="boardwrap"><div class="board" id="board" style="--c:${B.cols};--r:${B.rows}">${Array.from({length: B.rows * B.cols}, (_, i) => {
        const r = B.r0 + (i / B.cols | 0), c = B.c0 + i % B.cols, k = G.key(r, c), x = byCell[k]; if (!x) return '<i class="void"></i>';
        const n = x.filter(y => y.i === 0).map(y => y.w.n).join('/');
        return `<button class="cell" data-k="${k}" tabindex="-1">${n ? `<i>${n}</i>` : ''}<b></b><s></s></button>`;
      }).join('')}</div></div>
      <div class="dock"><div class="ask"><button class="btn sq" id="prev" aria-label="Question précédente">${icon('prev')}</button><p id="q" aria-live="polite"></p><button class="btn sq" id="next" aria-label="Question suivante">${icon('next')}</button></div>
        <p id="say" role="status"></p>
        ${live ? '<div class="acts mid"><button class="btn main" id="gift">Offrir cette lettre</button></div>' : `<div class="rack">${['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'].map((l, i) => `<div>${[...l].map(x => `<button class="tile" data-l="${x}">${x}<s>${G.POINTS[x]}</s></button>`).join('')}${i === 2 ? `<button class="tile back" id="back" aria-label="Effacer">${icon('back')}</button>` : ''}</div>`).join('')}</div>
        <div class="acts mid"><button class="btn main" id="check">Valider le mot</button><button class="btn" id="checkall">Valider tout</button></div>`}</div>
      <ol class="qs" id="qs">${words.map(w => `<li><button data-w="${w.id}"><b class="num">${w.n}</b><span>${esc(w.q)}<small></small></span>${icon(w.d)}</button></li>`).join('')}</ol>
      ${live ? '<div class="acts mid"><button class="btn" id="reset">Remettre la partie à zéro</button></div>' : ''}</section>${role === 'creator' ? '' : '<div class="sun" aria-hidden="true"></div>'}`);
    const cells = Object.fromEntries($$('.cell').map(b => [b.dataset.k, b])), say = m => $('#say').textContent = m;
    const curK = () => G.cellsOf(cur.w)[cur.i];

    function draw() {
      const act = new Set(G.cellsOf(cur.w)), ck = curK();
      for (const k in cells) {
        const b = cells[k], l = letter(k), done = byCell[k].some(x => st.solved[x.w.id]);
        b.className = 'cell' + (done ? ' done' : st.hints[k] ? ' hint' : l ? ' on' : '') + (act.has(k) ? ' act' : '') + (k === ck ? ' cur' : '') + (bad.has(k) && !done ? ' bad' : '');
        b.children[b.children.length - 2].textContent = l; b.lastChild.textContent = l && (done || st.hints[k]) ? (st.hints[k] ? 0 : G.POINTS[l]) : '';
        b.setAttribute('aria-label', `Question ${byCell[k].map(x => x.w.n + ', lettre ' + (x.i + 1)).join(' et ')}, ${l || 'case vide'}`);
      }
      const w = cur.w, n = words.filter(x => st.solved[x.id]).length;
      $('#q').innerHTML = `<b class="num">${w.n}</b><span>${esc(w.q)}<small>${w.len} lettres, ${dirName(w.d)}${live ? ', réponse : ' + esc(answers[w.id] || '?') : ''}</small></span>`;
      $('#found').textContent = `${n} sur ${s(words.length, 'mot')}`;
      $('#score').textContent = s(words.filter(x => st.solved[x.id]).reduce((t, x) => t + points(x), 0), 'point');
      $$('#qs button').forEach(b => {
        const x = words.find(y => y.id === b.dataset.w), ok = st.solved[x.id];
        b.className = (ok ? 'ok' : '') + (x === w ? ' sel' : ''); b.setAttribute('aria-current', x === w);
        $('small', b).textContent = ok ? `${text(x)}, ${s(points(x), 'point')}` : live ? `${x.len} lettres, posé : ${text(x).replace(/ /g, '·')}` : `${x.len} lettres`;
      });
      const chk = $('#check'); if (chk) chk.disabled = !!st.solved[w.id];
      const gf = $('#gift'); if (gf) gf.disabled = locked(ck);
    }
    const save = (patch, whole) => { if (!test) attempt(() => store.write([['progress', id, {v: P.salt, at: Date.now(), ...patch}, !whole]])); };
    const flush = () => { clearTimeout(timer); if (Object.keys(pend).length) { const p = pend; Object.assign(st.letters, p); pend = {}; save({letters: p}); } };
    leave = flush;
    const go = (w, i) => { cur = {w, i: i ?? Math.max(0, G.cellsOf(w).findIndex(k => !letter(k)))}; say(''); draw(); reveal(); };
    // garde la case active visible au-dessus de la barre de jeu
    const reveal = () => { const a = cells[curK()].getBoundingClientRect(), d = $('.dock').getBoundingClientRect().top; if (a.bottom > d - 6 && d < innerHeight) scrollBy({top: a.bottom - d + 60}); else if (a.top < 0) scrollBy({top: a.top - 60}); };
    function put(l) {
      if (live || st.solved[cur.w.id]) return;
      const ks = G.cellsOf(cur.w);
      // case déjà fixée : même lettre, on avance ; autre lettre, elle va dans la prochaine case libre
      if (locked(ks[cur.i]) && letter(ks[cur.i]) !== l) { let j = cur.i; while (j < ks.length && locked(ks[j])) j++; if (j === ks.length) return; cur.i = j; }
      const k = ks[cur.i];
      if (!locked(k)) { pend[k] = l; bad.delete(k); clearTimeout(timer); timer = setTimeout(flush, 700); }
      if (cur.i < ks.length - 1) cur.i++; say(''); draw(); reveal();
    }
    function erase() {
      if (live) return; const ks = G.cellsOf(cur.w);
      if (!letter(ks[cur.i]) || locked(ks[cur.i])) { let j = cur.i - 1; while (j >= 0 && locked(ks[j])) j--; if (j >= 0) cur.i = j; }
      const k = ks[cur.i]; if (letter(k) && !locked(k)) { pend[k] = ''; bad.delete(k); clearTimeout(timer); timer = setTimeout(flush, 700); } draw();
    }
    async function check(list, all) {
      if (busy) return; busy = true;
      try {
        const full = list.filter(w => !st.solved[w.id] && !text(w).includes(' '));
        if (!full.length) { const m = list.length === 1 ? [...text(list[0])].filter(x => x === ' ').length : 0; return say(m ? `Il manque encore ${s(m, 'lettre')}.` : 'Aucun mot complet à valider.'); }
        const res = await Promise.all(full.map(async w => [w, await G.hash(text(w), P.salt + w.id) === w.h]));
        const good = res.filter(x => x[1]).map(x => x[0]), ko = res.filter(x => !x[1]).map(x => x[0]);
        good.forEach(w => st.solved[w.id] = true); bad.clear(); ko.forEach(w => G.cellsOf(w).forEach(k => bad.add(k)));
        const end = words.every(w => st.solved[w.id]), p = pend; st.tries += ko.length; if (end) st.doneAt = Date.now();
        // une seule écriture : l'écoute de la base peut répondre avant la ligne suivante
        clearTimeout(timer); Object.assign(st.letters, p); pend = {};
        save({letters: p, solved: Object.fromEntries(good.map(w => [w.id, true])), tries: st.tries, doneAt: st.doneAt});
        for (const w of good) { const r = cells[G.cellsOf(w)[w.len >> 1]].getBoundingClientRect(); petals(16, r.x, r.y, 160); }
        if (good.length && !end && st.solved[cur.w.id]) { const from = words.indexOf(cur.w); go(words.slice(from).concat(words).find(w => !st.solved[w.id])); } else draw();
        say(all && res.length > 1 ? `${s(good.length, 'mot juste', 'mots justes')}, ${ko.length} à revoir.` : good.length ? `${text(good[0])}, c’est ça ! ${s(points(good[0]), 'point')}.` : 'Ce n’est pas ça. Change une lettre et recommence.');
        if (end) finish();
      } finally { busy = false; }
    }
    async function finish() {
      opened = true; let msg = '';
      if (P.msg) try { msg = await G.unseal(P.msg, words.map(text).join('-'), P.salt); } catch { /* message illisible : grille modifiée */ }
      petals(110, innerWidth / 2, 0, innerWidth);
      modal(`<span class="seal" lang="ja" aria-hidden="true">完成</span><h2>Grille terminée</h2>${msg ? `<p class="letter">${esc(msg)}</p>` : ''}<p>${s(words.length, 'mot trouvé', 'mots trouvés')}, ${s(words.reduce((t, w) => t + points(w), 0), 'point')}, ${st.tries ? s(st.tries, 'essai raté', 'essais ratés') : 'sans une erreur'}.</p><div class="acts"><button class="btn main" data-close>Revoir la grille</button></div>`);
      dlg.className = 'win';
    }

    $('#board').onclick = e => {
      const b = e.target.closest('.cell'); if (!b) return; const opts = byCell[b.dataset.k];
      let o = opts.find(x => x.w === cur.w);
      if (o && o.i === cur.i && opts[1]) o = opts.find(x => x !== o); else if (!o) o = opts.find(x => !st.solved[x.w.id]) || opts[0];
      go(o.w, o.i);
    };
    $('#qs').onclick = e => { const b = e.target.closest('button'); if (b) { go(words.find(w => w.id === b.dataset.w)); $('.boardwrap').scrollIntoView({block: 'center', behavior: still ? 'auto' : 'smooth'}); } };
    const move = n => go(words[(words.indexOf(cur.w) + n + words.length) % words.length]);
    $('#prev').onclick = () => move(-1); $('#next').onclick = () => move(1);
    if (live) {
      $('#gift').onclick = () => { const k = curK(), l = answers[cur.w.id]?.[cur.i]; if (l && !locked(k)) { save({hints: {[k]: l}, letters: {[k]: l}}); toast(`Lettre ${l} offerte au joueur.`); } };
      $('#reset').onclick = () => confirmBox('Remettre la partie à zéro ?', 'Les lettres et les mots trouvés par le joueur seront effacés.', 'Remettre à zéro', () => save(G.newProgress(P.salt), true));
    } else {
      $('.rack').onclick = e => { const b = e.target.closest('.tile'); if (b) b.id === 'back' ? erase() : put(b.dataset.l); };
      $('#check').onclick = () => check([cur.w]); $('#checkall').onclick = () => check(words, true);
    }
    on(document, 'keydown', e => {
      if (dlg.open || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const btn = e.target.closest?.('button:not(.cell):not(.tile),a');
      const arrow = {ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0]}[e.key];
      if (arrow) {
        e.preventDefault(); let [r, c] = curK().split('_').map(Number);
        for (let i = 0; i < P.size; i++) { r += arrow[0]; c += arrow[1]; const x = byCell[G.key(r, c)]; if (x) { const o = x.find(y => y.w.d === (arrow[0] ? 'v' : 'h')) || x[0]; return go(o.w, o.i); } }
      } else if (e.key === 'Backspace') { e.preventDefault(); erase(); }
      else if (e.key === 'Enter' && !btn && !live) { e.preventDefault(); check([cur.w]); }
      else if (e.key.length === 1) { const l = G.norm(e.key); if (l.length === 1) put(l); }
    });
    on(window, 'pagehide', flush);
    draw(); if (test) return;
    let first = true;
    watch('progress', id, x => {
      if (!x || x.v !== P.salt) x = G.newProgress(P.salt);
      const fresh = Object.keys(x.hints || {}).filter(k => !st.hints[k]);
      st = {...G.newProgress(P.salt), ...x}; fresh.forEach(k => delete pend[k]);
      if (first) { const w = words.find(y => !st.solved[y.id]) || words[0]; go(w); } else { if (fresh.length && !live) { toast(fresh.length > 1 ? 'Tu as reçu des lettres.' : `Tu as reçu un ${st.hints[fresh[0]]}.`); petals(8); } draw(); }
      if (first && !live && words.every(w => st.solved[w.id]) && !opened) finish();
      first = false;
    });
    let seen = false;
    watch('puzzles', id, x => {
      if (!x) { toast('Cette grille n’est plus publiée.'); location.hash = 'accueil'; return; }
      if (seen && x.at !== P.at) { toast('La grille vient d’être mise à jour.'); route(); } seen = true;
      if (x.at !== P.at) P.at = x.at;
    });
  }
  function missing() { toast('Cette grille n’existe pas ou plus.', true); location.hash = 'accueil'; }

  /* ---------- Éditeur ---------- */
  async function vEdit(id) {
    const D = await store.get('drafts', id); if (!D) return missing();
    if (hashNow() !== current) return;
    let sel = D.words.find(w => !G.blank(w)) || D.words[0] || null, ghostD = 'h', timer, dirty = false, drag = null;
    mount('nuit', `<a href="#accueil">Mes grilles</a>${D.pub ? `<a href="#suivre-${esc(id)}">Suivre</a>` : ''}`, `<section class="edit" data-tab="q">
      <div class="head"><label class="title">Titre de la grille<input id="title" maxlength="60" value="${esc(D.title)}" placeholder="Sans titre"></label><p id="saved" role="status">Enregistré</p>
        <div class="acts"><button class="btn" id="test">Tester</button><button class="btn main" id="pub"></button></div></div>
      <div class="tabs" role="group" aria-label="Partie à modifier"><button class="btn" data-go="q" aria-pressed="true">Questions</button><button class="btn" data-go="b" aria-pressed="false">Plateau</button></div>
      <div class="cols"><div class="left"><div class="chips" id="chips"></div><div class="boardwrap"><div class="board big" id="board" tabindex="0" role="application" aria-label="Plateau. Flèches : déplacer le mot choisi. Espace : changer de sens. Suppr : retirer."></div></div>
        <p class="tip" id="tip"></p>
        <div class="acts"><button class="btn main" id="auto">Placer tous les mots</button><button class="btn" id="turn">Tourner le mot</button><button class="btn" id="clear">Vider le plateau</button>
        <label class="inl">Taille<select id="size">${[9, 11, 13, 15, 17, 19, 21].map(n => `<option value="${n}" ${n === D.size ? 'selected' : ''}>${n} × ${n}</option>`).join('')}</select></label></div></div>
      <div class="right"><div class="count"><h2>Questions</h2><div class="step"><button class="btn sq" id="less" aria-label="Une question de moins">−</button><output id="n"></output><button class="btn sq" id="more" aria-label="Une question de plus">+</button></div></div>
        <ol id="rows"></ol><button class="btn wide" id="add">Ajouter une question</button>
        <label class="msg">Message final, révélé quand tous les mots sont trouvés<textarea id="message" rows="3" maxlength="600">${esc(D.message)}</textarea></label></div></div></section>`);
    const board = $('#board'), words = () => D.words, idx = w => D.words.indexOf(w);
    let cells = [], ghost;

    $$('[data-go]').forEach(b => b.onclick = () => { $('.edit').dataset.tab = b.dataset.go; $$('[data-go]').forEach(x => x.setAttribute('aria-pressed', x === b)); paint(); });
    $('#chips').onclick = e => { const b = e.target.closest('button'); if (b) { sel = D.words[b.dataset.i]; ghostD = sel.d; paint(); } };
    const persist = async () => { clearTimeout(timer); if (!dirty) return; dirty = false; D.at = Date.now(); const ok = await attempt(async () => { await store.write([['drafts', id, D]]); return true; }); const e = $('#saved'); if (e) { e.textContent = ok ? 'Enregistré' : 'Non enregistré, nouvel essai…'; e.classList.toggle('ko', !ok); }; if (!ok) { dirty = true; if ($('#saved') === e && e) timer = setTimeout(persist, 8000); } };
    leave = persist; on(window, 'pagehide', persist);
    const touch = () => { dirty = true; $('#saved').textContent = 'Enregistrement…'; clearTimeout(timer); timer = setTimeout(persist, 800); };

    function grid() {
      board.style.setProperty('--c', D.size); board.style.setProperty('--r', D.size);
      board.innerHTML = '<i class="void"></i>'.repeat(D.size * D.size) + '<div id="ghost" hidden></div>';
      cells = [...board.children].slice(0, -1); ghost = $('#ghost');
    }
    function paint() {
      const bad = G.conflicts(words(), D.size), at = {};
      words().forEach((w, i) => { const a = G.norm(w.a); if (a.length > 1) G.cellsOf(w).forEach((k, j) => { const o = at[k] ||= {l: a[j], n: [], cls: ''}; if (!j) o.n.push(i + 1); if (w === sel) o.cls += ' act'; if (bad.has(w.id)) o.cls += ' bad'; }); });
      cells.forEach((e, i) => { const o = at[G.key(i / D.size | 0, i % D.size)]; e.className = o ? 'cell done' + o.cls : 'void'; e.innerHTML = o ? `${o.n.length ? `<i>${o.n.join('/')}</i>` : ''}<b>${o.l}</b><s>${G.POINTS[o.l]}</s>` : ''; });
      $$('#rows li').forEach((li, i) => {
        const w = words()[i], n = G.norm(w.a).length, st = $('.state', li);
        li.classList.toggle('sel', w === sel);
        st.textContent = n < 2 ? 'Écris une réponse d’au moins 2 lettres' : n > D.size ? `Trop long pour le plateau (${n} lettres)` : bad.has(w.id) ? 'Conflit avec un autre mot' : G.placed(w) ? `${n} lettres, ${dirName(w.d)}` : `${n} lettres, pas encore placé`;
        st.classList.toggle('ko', bad.has(w.id) || n > D.size);
        const p = $('.place', li); p.disabled = n < 2 || n > D.size; p.textContent = G.placed(w) ? 'Retirer' : 'Placer';
      });
      $('#chips').innerHTML = words().map((w, i) => { const a = G.norm(w.a); return a.length > 1 ? `<button data-i="${i}" class="${w === sel ? 'sel ' : ''}${bad.has(w.id) ? 'ko' : G.placed(w) ? 'in' : ''}" aria-pressed="${w === sel}">${i + 1}. ${a}</button>` : ''; }).join('');
      $('#n').textContent = D.words.length;
      $('#tip').textContent = !sel || G.norm(sel.a).length < 2 ? 'Écris une réponse, puis place-la sur le plateau.' : G.placed(sel) ? `Fais glisser ${G.norm(sel.a)} pour le déplacer.` : `Touche la case où ${G.norm(sel.a)} doit commencer.`;
      const same = D.pub && D.pub.sig === G.signature(D); $('#pub').textContent = !D.pub ? 'Publier' : 'Mettre à jour'; $('#pub').dataset.reset = D.pub && !same ? '1' : '';
    }
    function rows() {
      $('#rows').innerHTML = D.words.map((w, i) => `<li data-i="${i}"><b class="num">${i + 1}</b><div class="f">
        <label>Question<textarea class="q" id="q-${w.id}" rows="2" maxlength="240">${esc(w.q)}</textarea></label>
        <label>Réponse<input class="a" id="a-${w.id}" maxlength="30" value="${esc(w.a)}" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>
        <p class="state"></p><div class="acts"><button class="btn place">Placer</button><button class="btn sq up" aria-label="Monter la question ${i + 1}" ${i ? '' : 'disabled'}>${icon('up')}</button><button class="btn sq dn" aria-label="Descendre la question ${i + 1}" ${i < D.words.length - 1 ? '' : 'disabled'}>${icon('down')}</button><button class="btn sq rm" aria-label="Supprimer la question ${i + 1}">${icon('del')}</button></div></div></li>`).join('');
      paint();
    }
    const change = () => { touch(); paint(); };
    const R = $('#rows'), wordAt = e => D.words[e.target.closest('li')?.dataset.i];
    R.addEventListener('focusin', e => { const w = wordAt(e); if (w && w !== sel) { sel = w; ghostD = w.d; paint(); } });
    R.addEventListener('input', e => { const w = wordAt(e); if (e.target.matches('.q')) w.q = e.target.value; else { w.a = e.target.value; if (G.norm(w.a).length < 2) w.r = w.c = null; } change(); });
    R.onclick = e => {
      const w = wordAt(e), b = e.target.closest('button'); if (!w || !b) return; const i = idx(w); sel = w;
      if (b.matches('.place')) {
        if (G.placed(w)) w.r = w.c = null; else { const p = G.bestSpot(D.words, w, D.size); if (!p) return toast('Plus de place pour ce mot. Agrandis le plateau ou déplace les autres.', true); Object.assign(w, {r: p.r, c: p.c, d: p.d}); }
        change();
      } else if (b.matches('.rm')) {
        const rm = () => { D.words.splice(idx(w), 1); sel = D.words[Math.min(i, D.words.length - 1)] || null; touch(); rows(); };
        G.blank(w) ? rm() : confirmBox('Supprimer cette question ?', esc(w.q || w.a), 'Supprimer la question', rm);
      } else { const j = i + (b.matches('.up') ? -1 : 1); D.words.splice(i, 1); D.words.splice(j, 0, w); touch(); rows(); ($(`[data-i="${j}"] ${b.matches('.up') ? '.up' : '.dn'}:not(:disabled)`) || $(`[data-i="${j}"] .q`)).focus(); }
    };
    const add = f => { D.words.push(G.newWord()); touch(); rows(); if (f) $('#rows li:last-child .q').focus(); };
    $('#add').onclick = () => add(true); $('#more').onclick = () => add();
    $('#less').onclick = () => { const l = D.words.at(-1); if (!l) return; if (!G.blank(l)) return toast('La dernière question est remplie. Supprime-la depuis la liste.', true); D.words.pop(); if (sel === l) sel = D.words[0] || null; touch(); rows(); };
    $('#title').oninput = e => { D.title = e.target.value; touch(); }; $('#message').oninput = e => { D.message = e.target.value; touch(); };
    $('#size').onchange = e => { D.size = +e.target.value; let out = 0; D.words.forEach(w => { const n = G.norm(w.a).length; if (G.placed(w) && ((w.d === 'h' ? w.c : w.r) + n > D.size || w.r >= D.size || w.c >= D.size)) { w.r = w.c = null; out++; } }); grid(); change(); if (out) toast(`${s(out, 'mot ne tient', 'mots ne tiennent')} plus : à replacer.`, true); };
    $('#clear').onclick = () => { D.words.forEach(w => w.r = w.c = null); change(); };
    $('#auto').onclick = () => {
      if (!D.words.some(w => G.norm(w.a).length > 1)) return toast('Écris d’abord quelques réponses.', true);
      const i = idx(sel); D.words = G.autoPlace(D.words, D.size); sel = D.words[i] || null; change();
      const k = D.words.filter(w => G.norm(w.a).length > 1 && !G.placed(w)).length; toast(k ? `${s(k, 'mot n’a', 'mots n’ont')} pas trouvé de place. Agrandis le plateau.` : 'Tous les mots sont placés. Appuie encore pour une autre disposition.', !!k);
    };
    function turn() {
      if (!sel) return; const d = (G.placed(sel) ? sel.d : ghostD) === 'h' ? 'v' : 'h';
      if (!G.placed(sel)) { sel.d = ghostD = d; return toast('Sens ' + dirName(d) + '.'); }
      const n = G.norm(sel.a).length; let best = null;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const r = d === 'v' ? sel.r - i : sel.r + j, c = d === 'v' ? sel.c + j : sel.c - i; if (G.fits(D.words, sel, r, c, d, D.size).ok && (!best || i + j < best.s)) best = {r, c, s: i + j}; }
      if (!best) return toast('Pas la place de le tourner ici.', true);
      Object.assign(sel, {r: best.r, c: best.c, d}); ghostD = d; change();
    }
    $('#turn').onclick = turn;

    /* Souris et doigt sur le plateau */
    const spot = e => { const b = cells[0].getBoundingClientRect(), z = cells.at(-1).getBoundingClientRect(); return [Math.floor((e.clientY - b.top) / (z.bottom - b.top) * D.size), Math.floor((e.clientX - b.left) / (z.right - b.left) * D.size)]; };
    const hits = (r, c) => D.words.filter(w => G.norm(w.a).length > 1 && G.cellsOf(w).includes(G.key(r, c)));
    function show(w, r, c, d) {
      const a = G.norm(w.a), first = cells[0], i = r * D.size + c;
      if (r < 0 || c < 0 || r >= D.size || c >= D.size) return ghost.hidden = true;
      const e = cells[i]; ghost.hidden = false; ghost.className = d + (G.fits(D.words, w, r, c, d, D.size).ok ? '' : ' no');
      ghost.style.cssText = `left:${e.offsetLeft}px;top:${e.offsetTop}px;--s:${first.offsetWidth}px;--g:${cells[1].offsetLeft - first.offsetLeft - first.offsetWidth}px`;
      ghost.innerHTML = [...a].map(l => `<b>${l}</b>`).join('');
    }
    board.addEventListener('pointerdown', e => {
      if (e.button) return; const [r, c] = spot(e), h = hits(r, c), free = sel && G.norm(sel.a).length > 1 && !G.placed(sel);
      if (free && G.fits(D.words, sel, r, c, ghostD, D.size).ok) { drag = {w: sel, d: ghostD, off: 0, r, c, tap: true}; }
      else if (h.length) { const w = h.includes(sel) ? sel : h[0]; sel = w; ghostD = w.d; drag = {w, d: w.d, off: w.d === 'h' ? c - w.c : r - w.r, r: w.r, c: w.c, alt: h.length > 1 ? h.find(x => x !== w) : null, x: e.clientX, y: e.clientY}; paint(); }
      else if (free) return toast('Le mot ne tient pas ici.', true);
      else if (sel && G.norm(sel.a).length > 1 && G.fits(D.words, sel, r, c, sel.d, D.size).ok) drag = {w: sel, d: sel.d, off: 0, r, c, tap: true};
      else return;
      board.setPointerCapture(e.pointerId); if (drag.tap) show(drag.w, r, c, drag.d);
    });
    board.addEventListener('pointermove', e => {
      const [r, c] = spot(e);
      if (!drag) { if (e.pointerType === 'mouse' && sel && !G.placed(sel) && G.norm(sel.a).length > 1) show(sel, r, c, ghostD); return; }
      drag.r = drag.d === 'v' ? r - drag.off : r; drag.c = drag.d === 'h' ? c - drag.off : c;
      if (drag.tap || drag.r !== drag.w.r || drag.c !== drag.w.c) drag.moved = true; if (drag.moved) show(drag.w, drag.r, drag.c, drag.d);
    });
    const drop = e => {
      if (!drag) return; const g = drag; drag = null; ghost.hidden = true; if (e.type === 'pointercancel') return;
      if (!g.tap && !g.moved) return paint();
      if (!G.fits(D.words, g.w, g.r, g.c, g.d, D.size).ok) return toast('Le mot ne tient pas ici.', true);
      Object.assign(g.w, {r: g.r, c: g.c, d: g.d}); change();
    };
    board.addEventListener('pointerup', drop); board.addEventListener('pointercancel', drop);
    board.addEventListener('pointerleave', () => { if (!drag) ghost.hidden = true; });
    board.addEventListener('dblclick', e => { const o = hits(...spot(e)); if (o.length > 1) { sel = o.find(w => w !== sel); paint(); } });
    board.addEventListener('keydown', e => {
      if (!sel) return; const a = {ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0]}[e.key];
      if (a && G.placed(sel)) { e.preventDefault(); for (let i = 1; i < D.size; i++) if (G.fits(D.words, sel, sel.r + a[0] * i, sel.c + a[1] * i, sel.d, D.size).ok) { sel.r += a[0] * i; sel.c += a[1] * i; return change(); } }
      else if (e.key === ' ') { e.preventDefault(); turn(); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); sel.r = sel.c = null; change(); }
    });

    function problem() {
      const ws = G.live(D), nums = f => ws.filter(f).map(w => idx(w) + 1).join(', '), c = G.conflicts(D.words, D.size);
      if (!ws.length) return 'Écris au moins une question et sa réponse.';
      let x; if (x = nums(w => !w.q.trim())) return 'Il manque l’énoncé de : ' + x + '.';
      if (x = nums(w => G.norm(w.a).length < 2)) return 'Il manque la réponse de : ' + x + '.';
      if (x = nums(w => !G.placed(w))) return 'À placer sur le plateau : ' + x + '.';
      if (x = nums(w => c.has(w.id))) return 'Mots en conflit : ' + x + '.';
    }
    $('#test').onclick = async () => { const p = problem(); if (p) return toast(p, true); await persist(); location.hash = 'tester-' + id; };
    async function publish(b) {
      const old = D.pub; let done = false; b.disabled = true; b.textContent = 'Publication…';
      await attempt(async () => {
        const sig = G.signature(D), keep = D.pub?.sig === sig, salt = keep ? D.pub.salt : G.uid(), P = await G.publish(D, salt);
        D.pub = {sig, salt, at: P.at}; D.at = P.at; clearTimeout(timer); dirty = false;
        await store.write([['drafts', id, D], ['puzzles', id, P], ...(keep ? [] : [['progress', id, G.newProgress(salt)]])]);
        done = true; $('#saved').textContent = 'Enregistré'; toast('Publié. Le joueur peut y jouer.'); petals(30);
      });
      if (!done) { D.pub = old; touch(); }
      b.disabled = false; if (b.isConnected) paint();
    }
    $('#pub').onclick = e => { const b = e.currentTarget, p = problem(); if (p) return toast(p, true); b.dataset.reset ? confirmBox('Mettre à jour la grille ?', 'Les réponses ou leur place ont changé : la partie du joueur repart de zéro.', 'Mettre à jour', () => publish(b)) : publish(b); };
    grid(); rows();
  }

  /* ---------- Navigation ---------- */
  let current = null; const hashNow = () => location.hash.slice(1);
  async function route() {
    leave?.(); leave = null; bag.splice(0).forEach(f => f()); if (dlg.open) dlg.close(); current = hashNow();
    if (!role) return vLogin();
    const [, act, id] = current.match(/^(jouer|editer|tester|suivre)-(\w+)$/) || [];
    await attempt(async () => {
      if (role === 'user') return act === 'jouer' ? vBoard(id, 'play') : vPlayer();
      if (act === 'editer') return vEdit(id); if (act === 'tester') return vBoard(id, 'test'); if (act === 'suivre') return vBoard(id, 'live');
      vCreator();
    });
  }
  addEventListener('hashchange', route);
  try { store = await Store.open(); await store.start(r => { role = r; route(); }); }
  catch (e) { console.error(e); app.innerHTML = `<main class="fatal"><h1>Le jeu ne démarre pas</h1><p>${esc(e.friendly ? e.message : 'Vérifie le bloc firebase de config.js, puis recharge la page.')}</p></main>`; }
})();
