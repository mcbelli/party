// What's the Connection? The rules of the game, with no screens or network code.
// Every function edits the room object `r` it is given. Returning false means nothing changed.
// Wrapped in a function, not a bare { } block: Safari can lose variables declared in a bare block.
(function () {
const MIN = 2, MAX = 10, EXAMPLE = 'K002'; // the example card on the start screen is never dealt
const stop = m => { throw Object.assign(new Error(m), { user: true }) };
const active = r => r.order.filter(p => !r.players[p].out);
const playing = r => ['answer', 'steal', 'buzzed'].includes(r.phase);
const stealers = r => active(r).filter(p => p !== r.up && p !== r.checker && !r.tried.includes(p));
const after = (r, pid) => { let i = r.order.indexOf(pid); for (let n = 0; n < r.order.length; n++) { i = (i + 1) % r.order.length; if (!r.players[r.order[i]].out) return r.order[i] } return pid };

const Connect = window.Connect = {
  MIN, MAX, EXAMPLE, active, playing, stealers,
  nextUp: r => after(r, r.up),

  newRoom(pid, name, deck, known) {
    const r = Connect.emptyRoom(pid, name, deck); Memory.recall(r, known || {}); return r;
  },

  emptyRoom(pid, name, deck) {
    return { game: 'connection', id: Math.random().toString(36).slice(2, 10), host: pid, phase: 'lobby', target: 5, order: [pid], players: { [pid]: { n: name, s: 0, d: deck } },
      turn: 0, up: '', checker: '', card: '', hint: false, tried: [], buzz: '', result: '', rates: {}, note: '', winner: '', undo: null, last: '', hist: {} };
  },

  join(r, pid, name, deck) {
    if (r.players[pid]) { if (!r.players[pid].out) return false; delete r.players[pid].out; r.players[pid].d = deck }
    else {
      if (r.order.length >= MAX) stop('This game is full.');
      if (r.order.some(p => r.players[p].n.toLowerCase() === name.toLowerCase())) stop('Someone in this game is already called ' + name + '.');
      // Someone arriving mid-game starts level with the lowest score.
      r.players[pid] = { n: name, s: r.phase === 'lobby' || r.phase === 'over' ? 0 : Math.min(...active(r).map(p => r.players[p].s)), d: deck }; r.order.push(pid);
    }
    if (!r.players[r.host] || r.players[r.host].out) r.host = pid;
  },

  // How many cards in each deck are new to everyone here.
  fresh(r, cards) { const n = d => { const s = Memory.seen(r, d); return cards.filter(c => c.deck === d && c.id !== EXAMPLE && !s.has(c.id)).length }; return { Kids: n('Kids'), Adult: n('Adult') } },

  setDeck(r, pid, deck) { if (!r.players[pid] || r.players[pid].d === deck) return false; r.players[pid].d = deck },

  leave(r, pid) {
    if (!r.players[pid] || r.players[pid].out) return false;
    if (r.phase === 'lobby') { r.order = r.order.filter(p => p !== pid); delete r.players[pid] } else r.players[pid].out = true;
    if (r.host === pid) r.host = active(r)[0] || r.host;
    if (!playing(r)) return;
    if (active(r).length < MIN || pid === r.up) return Connect.finish(r, 'none', '');
    if (pid === r.checker) { r.tried.push(pid); r.checker = active(r).find(p => p !== r.up && p !== r.buzz) || ''; if (!r.checker) return Connect.finish(r, 'none', '') }
    if (pid === r.buzz) { r.tried.push(pid); r.buzz = ''; r.phase = 'steal' }
    if (r.phase === 'steal' && !stealers(r).length) Connect.finish(r, 'none', '');
  },

  start(r, cards) {
    if (r.phase !== 'lobby' && r.phase !== 'over') return false;
    r.order = active(r); for (const p in r.players) if (!r.order.includes(p)) delete r.players[p];
    if (r.order.length < MIN) stop('You need at least ' + MIN + ' players.');
    for (const p of r.order) r.players[p].s = 0;
    r.winner = ''; r.up = '';
    Connect.deal(r, cards);
  },

  deal(r, cards) {
    if (active(r).length < MIN) stop('You need at least ' + MIN + ' players. Ask someone to join with the code.');
    r.up = after(r, r.up); r.checker = after(r, r.up);
    const deck = r.players[r.up].d, all = cards.filter(c => c.deck === deck && c.id !== EXAMPLE);
    // Best: a card nobody here has seen. Next: one that's new to the player who is up.
    // If they've seen the whole deck: one of the cards they saw longest ago.
    const seen = Memory.seen(r, deck), mine = Memory.list(r, r.players[r.up].n, deck);
    let pool = all.filter(c => !seen.has(c.id));
    if (!pool.length) pool = all.filter(c => !mine.includes(c.id));
    if (!pool.length) pool = all.slice().sort((a, b) => mine.indexOf(a.id) - mine.indexOf(b.id)).slice(0, Math.ceil(all.length / 6));
    const fresh = pool.filter(c => c.cat !== r.last), c = (fresh.length ? fresh : pool)[Math.random() * (fresh.length || pool.length) | 0];
    Memory.mark(r, deck, [c.id]);
    Object.assign(r, { phase: 'answer', turn: r.turn + 1, card: c.id, last: c.cat, hint: false, tried: [], buzz: '', result: '', rates: {}, note: '', undo: null });
  },

  next(r, turn, cards) {
    if (r.phase !== 'reveal' || r.turn !== turn) return false;
    // If someone with as many points came back in the meantime, the game isn't settled yet.
    if (r.winner && !active(r).some(p => p !== r.winner && r.players[p].s >= r.players[r.winner].s)) r.phase = 'over'; else { r.winner = ''; Connect.deal(r, cards) }
  },

  giveHint(r, pid, turn) { if (r.phase !== 'answer' || r.turn !== turn || r.hint || (pid !== r.up && pid !== r.checker)) return false; r.hint = true },

  // The checker rules on whoever is answering: the player who is up, or someone who buzzed in.
  judge(r, pid, turn, ok) {
    if (r.turn !== turn || pid !== r.checker) return false;
    if (r.phase === 'answer' || (r.phase === 'steal' && ok)) {
      if (ok) return Connect.finish(r, 'got', r.up);
      if (stealers(r).length) { r.phase = 'steal'; return }
      return Connect.finish(r, 'none', '');
    }
    if (r.phase !== 'buzzed') return false;
    if (ok) return Connect.finish(r, 'steal', r.buzz);
    const missed = r.buzz; r.tried.push(missed); r.buzz = '';
    if (stealers(r).length) r.phase = 'steal'; else { Connect.finish(r, 'none', ''); r.undo.buzz = missed }
  },

  buzz(r, pid, turn) { if (r.phase !== 'steal' || r.turn !== turn || !stealers(r).includes(pid)) return false; r.buzz = pid; r.phase = 'buzzed' },

  giveUp(r, pid, turn) { if (r.phase !== 'steal' || r.turn !== turn || pid !== r.checker) return false; Connect.finish(r, 'none', '') },

  // Someone else takes over when the checker has wandered off. The old checker saw the answer, so can't steal.
  takeOver(r, pid, turn) {
    if (!playing(r) || r.turn !== turn || !active(r).includes(pid) || [r.up, r.checker, r.buzz].includes(pid)) return false;
    r.tried.push(r.checker); r.checker = pid;
    if (r.phase === 'steal' && !stealers(r).length) Connect.finish(r, 'none', '');
  },

  finish(r, result, who) {
    r.undo = { phase: r.phase, buzz: r.buzz, who };
    r.phase = 'reveal'; r.result = result; r.note = ''; r.winner = '';
    if (who) r.players[who].s++;
    const a = active(r), top = Math.max(...a.map(p => r.players[p].s)), lead = a.filter(p => r.players[p].s === top);
    if (top < r.target || a.length < MIN) return;
    // Everyone gets the same number of turns, so the game can only end once the last player has gone.
    if (r.order.indexOf(after(r, r.up)) > r.order.indexOf(r.up)) r.note = lead.map(p => r.players[p].n).join(' and ') + ' reached ' + r.target + '. Everyone else still gets a turn this lap.';
    else if (lead.length === 1) r.winner = lead[0];
    else r.note = "It's a tie, so you'll go around again.";
  },

  // For a mistaken tap by the checker.
  takeBack(r, pid, turn) {
    if (r.phase !== 'reveal' || r.turn !== turn || !r.undo || (pid !== r.checker && pid !== r.host) || r.players[r.up].out || !r.players[r.checker] || r.players[r.checker].out || active(r).length < MIN) return false;
    const u = r.undo; if (u.who) r.players[u.who].s--;
    if (u.buzz && r.players[u.buzz].out) { r.phase = 'steal'; r.buzz = ''; return Connect.finish(r, 'none', '') }
    if (u.phase === 'buzzed') r.tried = r.tried.filter(p => p !== u.buzz);
    Object.assign(r, { phase: u.phase, buzz: u.phase === 'buzzed' ? u.buzz : '', result: '', note: '', winner: '', undo: null });
    if (r.phase === 'steal' && !stealers(r).length) r.phase = 'answer';
  },

  rate(r, pid, turn, rating, other) { if (r.phase !== 'reveal' || r.turn !== turn || !r.players[pid]) return false; if (rating) r.rates[pid] = { r: rating, n: String(other || '').slice(0, 80) }; else delete r.rates[pid] }
};
})();
