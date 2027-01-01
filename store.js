/* Données et connexion. Deux moteurs avec les mêmes fonctions :
   - local    : tout reste dans ce navigateur (démo, sans configuration)
   - firebase : vraie base partagée, dès que config.js est rempli */
const Store = (() => {
  const cfg = window.MOTS_DOUX, ids = cfg.identifiants;
  const roleOf = id => id === ids.creator ? 'creator' : id === ids.user ? 'user' : null;
  const fail = m => Object.assign(new Error(m), {friendly: true});
  const isMap = v => v && typeof v === 'object' && !Array.isArray(v);
  const deep = (a, b) => { const o = {...a}; for (const k in b) o[k] = isMap(b[k]) && isMap(o[k]) ? deep(o[k], b[k]) : b[k]; return o; };

  function local() {
    const mem = {};
    const wrap = name => ({
      get: k => { try { return window[name].getItem(k); } catch { return mem[k] ?? null; } },
      set: (k, v) => { try { v === null ? window[name].removeItem(k) : window[name].setItem(k, v); } catch { v === null ? delete mem[k] : mem[k] = v; } }
    });
    const L = wrap('localStorage'), S = wrap('sessionStorage'), P = 'motsdoux:';
    const all = c => JSON.parse(L.get(P + c) || '{}');
    const subs = new Set();
    let onUser = () => {};
    const emit = c => subs.forEach(s => s.c === c && s.run());
    addEventListener('storage', e => { if (e.key?.startsWith(P)) emit(e.key.slice(P.length)); });
    const write = (c, id, data, merge) => { const o = all(c); if (data === null) delete o[id]; else o[id] = merge ? deep(o[id] || {}, data) : data; L.set(P + c, JSON.stringify(o)); };
    const pass = r => all('pass')[r] || cfg.demo[r];
    const digest = (r, p) => Game.hash(p, 'mots-doux:' + r);
    return {
      mode: 'local',
      async start(cb) {
        onUser = cb;
        if (!L.get(P + 'seeded')) {
          const d = Game.sample(), salt = Game.uid();
          d.pub = {sig: Game.signature(d), salt, at: Date.now()};
          write('drafts', d.id, d); write('puzzles', d.id, await Game.publish(d, salt)); write('progress', d.id, Game.newProgress(salt));
          L.set(P + 'seeded', '1');
        }
        cb(S.get(P + 'role'));
      },
      async login(id, pw) {
        const r = roleOf(id);
        if (!r || await digest(r, pw) !== pass(r)) throw fail('Identifiant ou mot de passe incorrect.');
        S.set(P + 'role', r); onUser(r);
      },
      async logout() { S.set(P + 'role', null); onUser(null); },
      async password(cur, next) {
        const r = S.get(P + 'role');
        if (await digest(r, cur) !== pass(r)) throw fail('Le mot de passe actuel est incorrect.');
        write('pass', r, await digest(r, next));
      },
      watch(c, id, cb) {
        const s = {c, run: () => { const o = all(c); cb(id ? o[id] || null : Object.values(o)); }};
        subs.add(s); queueMicrotask(() => subs.has(s) && s.run());
        return () => subs.delete(s);
      },
      async health() { return null; },
      async get(c, id) { return all(c)[id] || null; },
      async write(ops) { ops.forEach(o => write(...o)); new Set(ops.map(o => o[0])).forEach(emit); }
    };
  }

  async function firebase() {
    if (!window.FB) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'vendor/firebase.js'; s.onload = ok; s.onerror = () => ko(fail('Le fichier vendor/firebase.js est introuvable.')); document.head.append(s); });
    const F = window.FB, app = F.initializeApp(cfg.firebase), auth = F.getAuth(app), db = F.getFirestore(app);
    const mail = id => id + '@' + cfg.domaine;
    const say = e => {
      const c = e.code || '';
      if (/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(c)) return fail('Identifiant ou mot de passe incorrect.');
      if (/too-many-requests/.test(c)) return fail('Trop d’essais. Attends quelques minutes puis recommence.');
      if (/network|unavailable/.test(c)) return fail('Connexion impossible. Vérifie ton réseau puis recommence.');
      if (/weak-password/.test(c)) return fail('Choisis un mot de passe d’au moins 8 caractères.');
      if (/permission-denied/.test(c)) return fail('La base refuse l’accès. Vérifie que les règles de firestore.rules sont publiées.');
      return fail('Erreur Firebase : ' + (c || e.message));
    };
    // Sans base créée, Firestore attend sans fin : on coupe après 10 s pour pouvoir prévenir
    const limit = p => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(Object.assign(fail('Pas enregistré : la base ne répond pas.'), {base: true})), 10000))]);
    const guard = f => async (...a) => { try { return await f(...a); } catch (e) { throw e.friendly ? e : say(e); } };
    return {
      mode: 'firebase',
      async start(cb) { F.onAuthStateChanged(auth, u => { const r = u && roleOf((u.email || '').split('@')[0]); if (u && !r) F.signOut(auth); else cb(r || null); }); },
      login: guard((id, pw) => F.signInWithEmailAndPassword(auth, mail(id), pw)),
      logout: guard(() => F.signOut(auth)),
      password: guard(async (cur, next) => {
        const u = auth.currentUser;
        await F.reauthenticateWithCredential(u, F.EmailAuthProvider.credential(u.email, cur));
        await F.updatePassword(u, next);
      }),
      watch: (c, id, cb, err) => F.onSnapshot(id ? F.doc(db, c, id) : F.collection(db, c),
        s => cb(id ? (s.exists() ? s.data() : null) : s.docs.map(d => d.data())), e => err?.(say(e))),
      get: guard(async (c, id) => { const s = await limit(F.getDoc(F.doc(db, c, id))); return s.exists() ? s.data() : null; }),
      write: guard(async ops => {
        const b = F.writeBatch(db);
        for (const [c, id, data, merge] of ops) data === null ? b.delete(F.doc(db, c, id)) : b.set(F.doc(db, c, id), data, {merge: !!merge});
        await limit(b.commit());
      }),
      /* Interroge la base directement pour dire ce qui bloque. Renvoie null si tout va bien. */
      async health() {
        const project = cfg.firebase.projectId, u = auth.currentUser; if (!u) return null;
        let r;
        try { r = await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/puzzles?pageSize=1`, {headers: {Authorization: 'Bearer ' + await u.getIdToken()}}); }
        catch { return {title: 'La base est injoignable', text: 'Vérifie ta connexion. Si elle marche, désactive ton bloqueur de publicité pour ce site : il coupe parfois Firebase.'}; }
        if (r.ok) return null;
        const m = (await r.json().catch(() => ({}))).error?.message || '';
        if (r.status === 404 || /has not been used|is disabled|SERVICE_DISABLED/i.test(m)) return {title: 'La base n’est pas encore créée', text: 'Dans la console Firebase, ouvre « Firestore Database », crée la base « (default) » en mode production, puis publie les règles de firestore.rules.'};
        if (r.status === 403) return {title: 'Les règles de la base bloquent l’accès', text: 'Dans la console Firebase, ouvre « Firestore Database », onglet « Règles », remplace tout par le contenu de firestore.rules, puis clique sur « Publier ».'};
        if (r.status === 429) return {title: 'Quota gratuit du jour atteint', text: 'La base se débloque toute seule demain.'};
        return {title: 'La base renvoie une erreur', text: 'Code ' + r.status + '. ' + m};
      }
    };
  }
  return {open: () => cfg.firebase ? firebase() : Promise.resolve(local()), roleOf};
})();
