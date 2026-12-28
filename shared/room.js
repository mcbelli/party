// Game Night rooms: keeps one shared document per game in sync across phones.
// Any future game can use this file. A room is found by its four-letter code.
window.Room = (() => {
  const V = 'https://www.gstatic.com/firebasejs/10.14.1/', LETTERS = 'BCDFGHJKLMNPQRSTVWXZ', DAY = 864e5;
  let db, ready;
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('offline')); document.head.append(s) });
  const ref = code => db.collection('rooms').doc(code);
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function connect() {
    return ready = ready || (async () => {
      for (const f of ['app', 'auth', 'firestore']) await script(V + 'firebase-' + f + '-compat.js');
      firebase.initializeApp(window.FIREBASE_CONFIG);
      await firebase.auth().signInAnonymously();
      db = firebase.firestore();
    })().catch(e => { ready = null; throw e });
  }

  // Change a room safely, even if two phones act at the same moment.
  // fn edits the room it is given. Returning false means "nothing to change".
  async function change(code, fn) {
    await connect();
    for (let i = 0; ; i++) try {
      return await db.runTransaction(async t => {
        const s = await t.get(ref(code)), r = s.exists ? JSON.parse(JSON.stringify(s.data())) : null;
        if (!r) throw tell("There's no game with that code.");
        if (fn(r) !== false) { r.at = Date.now(); r.rev = (r.rev || 0) + 1; t.set(ref(code), r) }
        return r;
      });
    } catch (e) {
      if (e.user || i > 3 || !['aborted', 'failed-precondition', 'unavailable', 'already-exists'].includes(e.code)) throw e;
      await wait(150 + Math.random() * 500);
    }
  }

  async function create(room) {
    await connect();
    for (let i = 0; i < 8; i++) {
      const code = Array.from({ length: 4 }, () => LETTERS[Math.random() * LETTERS.length | 0]).join('');
      const ok = await db.runTransaction(async t => {
        const s = await t.get(ref(code));
        if (s.exists && Date.now() - s.data().at < DAY) return false; // in use, try another
        t.set(ref(code), { ...room, code, rev: 0, at: Date.now() });
        return true;
      });
      if (ok) return code;
    }
    throw tell("Couldn't start a game. Try again.");
  }

  async function watch(code, onRoom, onError) {
    await connect();
    return ref(code).onSnapshot(s => onRoom(s.exists ? s.data() : null), onError);
  }

  const tell = msg => Object.assign(new Error(msg), { user: true });
  return { connect, change, create, watch, tell };
})();
