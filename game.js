/* Règles du jeu : lettres, placement des mots, chiffrement des réponses. Aucun affichage ici. */
const Game = (() => {
  const POINTS = {A:1,B:3,C:3,D:2,E:1,F:4,G:2,H:4,I:1,J:8,K:10,L:1,M:2,N:1,O:1,P:3,Q:8,R:1,S:1,T:1,U:1,V:4,W:10,X:10,Y:10,Z:10};
  const norm = s => String(s || '').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae')
    .normalize('NFD').replace(/[^a-z]/gi, '').toUpperCase();
  const uid = () => 'w' + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(36).padStart(2, '0')).join('');
  const key = (r, c) => r + '_' + c;
  // d = 'h' (horizontal) ou 'v' (vertical)
  const cellsAt = (len, r, c, d) => Array.from({length: len}, (_, i) => d === 'h' ? [r, c + i] : [r + i, c]);
  const placed = w => w.r !== null && w.r !== undefined;
  const cellsOf = w => placed(w) ? cellsAt(w.len || norm(w.a).length, w.r, w.c, w.d).map(p => key(...p)) : [];

  /* Le mot peut-il aller là ? Renvoie {ok, cross} */
  function fits(words, word, r, c, d, size) {
    const a = norm(word.a), n = a.length, no = {ok: false, cross: 0};
    if (n < 2 || r < 0 || c < 0 || (d === 'h' ? c + n > size || r >= size : r + n > size || c >= size)) return no;
    const grid = new Map();
    for (const w of words) if (w.id !== word.id && placed(w)) {
      const t = norm(w.a);
      cellsOf(w).forEach((k, i) => { const g = grid.get(k) || {l: t[i], dirs: ''}; g.dirs += w.d; grid.set(k, g); });
    }
    const before = d === 'h' ? key(r, c - 1) : key(r - 1, c), after = d === 'h' ? key(r, c + n) : key(r + n, c);
    if (grid.has(before) || grid.has(after)) return no;
    let cross = 0;
    for (const [i, [y, x]] of cellsAt(n, r, c, d).entries()) {
      const g = grid.get(key(y, x));
      if (!g) continue;
      if (g.l !== a[i] || g.dirs.includes(d)) return no;
      cross++;
    }
    // un autre mot ne doit pas buter contre celui-ci
    const mine = new Set(cellsAt(n, r, c, d).map(p => key(...p)));
    for (const w of words) if (w.id !== word.id && placed(w)) {
      const m = norm(w.a).length, e = w.d === 'h' ? [key(w.r, w.c - 1), key(w.r, w.c + m)] : [key(w.r - 1, w.c), key(w.r + m, w.c)];
      if (e.some(k => mine.has(k))) return no;
    }
    return {ok: true, cross};
  }

  /* Nombre de cases qui frôlent un autre mot sans le croiser : à éviter pour la lisibilité */
  function touching(words, word, r, c, d) {
    const occ = new Set(words.filter(w => w.id !== word.id).flatMap(cellsOf));
    let n = 0;
    for (const [y, x] of cellsAt(norm(word.a).length, r, c, d)) {
      if (occ.has(key(y, x))) continue;
      for (const [q, s] of d === 'h' ? [[y - 1, x], [y + 1, x]] : [[y, x - 1], [y, x + 1]]) if (occ.has(key(q, s))) n++;
    }
    return n;
  }

  function bestSpot(words, word, size, rnd = Math.random, dirs = ['h', 'v']) {
    let best = null;
    const others = words.filter(w => w.id !== word.id && placed(w));
    for (const d of dirs) for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      const f = fits(words, word, r, c, d, size);
      if (!f.ok) continue;
      const n = norm(word.a).length, cy = r + (d === 'v' ? n / 2 : 0), cx = c + (d === 'h' ? n / 2 : 0);
      const s = f.cross * 40 - touching(words, word, r, c, d) * 14 - Math.hypot(cy - size / 2, cx - size / 2) * 1.5 + rnd() * 5 - (others.length && !f.cross ? 60 : 0);
      if (!best || s > best.s) best = {s, r, c, d, cross: f.cross};
    }
    return best;
  }

  /* Place tous les mots, en gardant le meilleur de plusieurs essais */
  function autoPlace(words, size, rnd = Math.random) {
    let best = null;
    for (let t = 0; t < 24; t++) {
      const ws = words.map(w => ({...w, r: null, c: null}));
      const order = ws.filter(w => { const n = norm(w.a).length; return n > 1 && n <= size; })
        .sort((x, y) => norm(y.a).length - norm(x.a).length + (rnd() - .5) * 5);
      let score = 0;
      const late = [];
      const put = (w, last) => {
        const b = bestSpot(ws, w, size, rnd);
        if (b && (b.cross || last || !ws.some(placed))) { Object.assign(w, {r: b.r, c: b.c, d: b.d}); score += 100 + b.s; } else if (!last) late.push(w);
      };
      order.forEach(w => put(w));
      late.splice(0).forEach(w => put(w, true));
      if (!best || score > best.score) best = {score, ws};
    }
    return best.ws;
  }

  const conflicts = (words, size) => new Set(words.filter(w => placed(w) && !fits(words, w, w.r, w.c, w.d, size).ok).map(w => w.id));

  /* Cadre utile autour des mots, avec une case de marge */
  function bounds(words, size) {
    let a = size, b = size, c = 0, d = 0;
    for (const w of words) for (const k of cellsOf(w)) { const [r, x] = k.split('_').map(Number); a = Math.min(a, r); b = Math.min(b, x); c = Math.max(c, r); d = Math.max(d, x); }
    a = Math.max(0, a - 1); b = Math.max(0, b - 1); c = Math.min(size - 1, c + 1); d = Math.min(size - 1, d + 1);
    return {r0: a, c0: b, rows: c - a + 1, cols: d - b + 1};
  }

  /* --- Réponses : le joueur ne reçoit que des empreintes, jamais les mots --- */
  const enc = new TextEncoder(), b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const base = s => crypto.subtle.importKey('raw', enc.encode(s), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
  const kdf = salt => ({name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 120000});
  const hash = async (text, salt) => b64(await crypto.subtle.deriveBits(kdf(salt), await base(text), 256));
  const aes = async (text, salt) => crypto.subtle.deriveKey(kdf(salt), await base(text), {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
  async function seal(msg, text, salt) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return {iv: b64(iv), ct: b64(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, await aes(text, salt), enc.encode(msg)))};
  }
  const unseal = async (m, text, salt) => new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: un64(m.iv)}, await aes(text, salt), un64(m.ct)));

  const blank = w => !w.q.trim() && !norm(w.a);
  const live = d => d.words.filter(w => !blank(w));
  const signature = d => JSON.stringify([d.size, ...live(d).map(w => [w.id, norm(w.a), w.r, w.c, w.d])]);

  /* Version publique de la grille (sans les réponses) */
  async function publish(d, salt) {
    const ws = live(d);
    const words = await Promise.all(ws.map(async (w, i) => ({
      id: w.id, n: i + 1, q: w.q.trim(), r: w.r, c: w.c, d: w.d, len: norm(w.a).length, h: await hash(norm(w.a), salt + w.id)
    })));
    const msg = d.message.trim() ? await seal(d.message.trim(), ws.map(w => norm(w.a)).join('-'), salt) : null;
    return {id: d.id, title: d.title.trim() || 'Grille sans titre', size: d.size, salt, words, msg, at: Date.now()};
  }
  const newProgress = salt => ({v: salt, letters: {}, hints: {}, solved: {}, tries: 0, doneAt: null, at: Date.now()});

  const newWord = () => ({id: uid(), q: '', a: '', r: null, c: null, d: 'h'});
  const newDraft = n => ({id: 'g' + uid().slice(1), title: '', size: 15, message: '', words: Array.from({length: n}, newWord), pub: null, at: Date.now()});
  function sample() {
    const d = newDraft(0);
    d.title = 'Soleil rouge';
    d.message = 'Bien joué. À toi d’écrire la prochaine grille.';
    d.words = [
      ['Fleur de cerisier, au Japon', 'Sakura'], ['Portail à l’entrée des sanctuaires', 'Torii'],
      ['Guerrier du Japon féodal', 'Samouraï'], ['Art de plier le papier', 'Origami'],
      ['Tenue traditionnelle fermée par une large ceinture', 'Kimono'], ['Rivière qui saute dans le vide', 'Cascade'],
      ['Fleur posée sur l’eau', 'Lotus'], ['Sabre courbe à un seul tranchant', 'Katana'],
      ['Nouilles servies dans un bouillon brûlant', 'Ramen'], ['Couleur du disque sur le drapeau japonais', 'Rouge']
    ].map(([q, a]) => ({...newWord(), q, a}));
    d.words = autoPlace(d.words, d.size);
    return d;
  }
  return {POINTS, norm, uid, key, cellsAt, cellsOf, placed, fits, bestSpot, autoPlace, conflicts, bounds, hash, unseal, blank, live, signature, publish, newProgress, newWord, newDraft, sample};
})();
