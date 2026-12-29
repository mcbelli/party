// Birds of a Feather: the rules of the game, with no screens or network code.
// Every function edits the room object `r` it is given.
// Wrapped in a function, not a bare { } block: Safari can lose variables declared in a bare block.
(function () {
const HAND = 6, MIN = 3, MAX = 10;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]] } return a };
const stop = m => { throw Object.assign(new Error(m), { user: true }) };
const active = r => r.order.filter(p => !r.players[p].out);
const inRound = r => r.in.filter(p => !r.players[p].out);
const flock = r => inRound(r).filter(p => p !== r.judge);           // everyone but the Lead Bird
const canGuess = r => flock(r).filter(p => r.table.some(t => t.p !== p));
const waitingOn = r => r.phase === 'play' ? flock(r).filter(p => !r.plays[p])
  : r.phase === 'choose' ? [...(r.pick ? [] : [r.judge]), ...canGuess(r).filter(p => !r.guesses[p])] : [];

const Birds = window.Birds = {
  HAND, MIN, MAX, active, flock, canGuess, waitingOn,

  newRoom(pid, name, known) {
    const r = Birds.emptyRoom(pid, name); Memory.recall(r, known || {}); return r;
  },

  emptyRoom(pid, name) {
    return { game: 'birds', host: pid, phase: 'lobby', round: 0, target: 10, order: [pid], players: { [pid]: { n: name, s: 0 } },
      in: [], judge: '', feather: '', hands: {}, need: 1, plays: {}, table: [], guesses: {}, pick: '', gains: {}, winner: '', note: '',
      birds: [], used: [], feathers: [], hist: {} };
  },

  join(r, pid, name) {
    if (r.players[pid]) { if (!r.players[pid].out) return false; delete r.players[pid].out }
    else {
      if (r.order.length >= MAX) stop('This game is full.');
      if (r.order.some(p => r.players[p].n.toLowerCase() === name.toLowerCase())) stop('Someone in this game is already called ' + name + '.');
      r.players[pid] = { n: name, s: 0 }; r.order.push(pid);
    }
    if (!r.players[r.host] || r.players[r.host].out) r.host = pid;
  },

  addBot(r) {
    if (r.phase !== 'lobby' || r.order.length >= MAX) return false;
    const n = ['Practice Robin', 'Practice Wren', 'Practice Finch', 'Practice Jay'].find(n => !r.order.some(p => r.players[p].n === n));
    if (!n) return false;
    const id = 'bot' + Math.random().toString(36).slice(2, 8); r.players[id] = { n, s: 0, bot: true }; r.order.push(id);
  },

  // Leave, or be taken out by someone else. In the lobby the seat disappears; mid-game it is kept.
  leave(r, pid) {
    if (!r.players[pid] || r.players[pid].out) return false;
    if (r.phase === 'lobby') { r.order = r.order.filter(p => p !== pid); delete r.players[pid] } else r.players[pid].out = true;
    if (r.host === pid) r.host = active(r).find(p => !r.players[p].bot) || r.host;
    if ((r.phase === 'play' || r.phase === 'choose') && r.judge === pid) return Birds.noPick(r, r.phase);
    Birds.settle(r);
  },

  start(r, deck) {
    if (r.phase !== 'lobby' && r.phase !== 'over') return false;
    r.order = active(r); for (const p in r.players) if (!r.order.includes(p)) delete r.players[p];
    if (r.order.length < MIN) stop('You need at least ' + MIN + ' players.');
    for (const p of r.order) r.players[p].s = 0;
    // A rematch carries on through the same piles, so cards don't repeat until they have to.
    r.used.push(...Object.values(r.hands).flat(), ...r.table.map(t => t.c)); r.hands = {}; r.table = [];
    // Cards are dealt from the end of a pile, so ones that somebody here has already seen go at the front.
    const pile = (ids, d) => { const seen = Memory.seen(r, d); return shuffle(ids.filter(c => seen.has(c))).concat(shuffle(ids.filter(c => !seen.has(c)))) };
    if (!r.birds.length && !r.used.length) { r.birds = pile(Object.keys(deck.birds), 'Birds'); r.feathers = pile(Object.keys(deck.feathers), 'Feathers') }
    r.order = shuffle(r.order); r.round = 0; r.judge = ''; r.winner = '';
    Birds.deal(r, deck);
  },

  deal(r, deck) {
    r.used.push(...r.table.map(t => t.c));
    const who = active(r);
    if (who.length < MIN) stop('You need at least ' + MIN + ' players. Ask someone to join with the code.');
    if (!r.feathers.length) r.feathers = shuffle(Object.keys(deck.feathers).filter(f => f !== r.feather));
    let i = r.order.indexOf(r.judge);
    do i = (i + 1) % r.order.length; while (r.players[r.order[i]].out);
    Object.assign(r, { phase: 'play', round: r.round + 1, judge: r.order[i], in: who, need: who.length === 3 ? 2 : 1, feather: r.feathers.pop(), plays: {}, table: [], guesses: {}, pick: '', gains: {}, note: '' });
    Memory.mark(r, 'Feathers', [r.feather]);
    for (const p of who) {
      const h = r.hands[p] = r.hands[p] || [];
      while (h.length < HAND) {
        if (!r.birds.length) { r.birds = shuffle(r.used); r.used = [] }
        if (!r.birds.length) break;
        h.push(r.birds.pop());
      }
    }
  },

  next(r, round, deck) {
    if (r.phase !== 'reveal' || r.round !== round) return false;
    if (r.winner) r.phase = 'over'; else Birds.deal(r, deck);
  },

  play(r, pid, round, cards) {
    if (r.phase !== 'play' || r.round !== round || r.plays[pid] || !flock(r).includes(pid)) return false;
    cards = [...new Set(cards)];
    if (cards.length !== r.need || !cards.every(c => r.hands[pid].includes(c))) return false;
    r.hands[pid] = r.hands[pid].filter(c => !cards.includes(c)); r.plays[pid] = cards;
    Birds.settle(r);
  },

  guess(r, pid, round, card) {
    if (r.phase !== 'choose' || r.round !== round || r.guesses[pid] || !canGuess(r).includes(pid) || !r.table.some(t => t.c === card && t.p !== pid)) return false;
    r.guesses[pid] = card; Birds.settle(r);
  },

  choose(r, pid, round, card) {
    if (r.phase !== 'choose' || r.round !== round || r.pick || pid !== r.judge || !r.table.some(t => t.c === card)) return false;
    r.pick = card; Birds.settle(r);
  },

  // Move on without someone who has wandered off.
  skip(r, pid, round, phase) {
    if (r.round !== round || r.phase !== phase || !waitingOn(r).includes(pid)) return false;
    if (pid === r.judge) return Birds.noPick(r, phase);
    if (phase === 'play') r.plays[pid] = []; else r.guesses[pid] = '-';
    Birds.settle(r);
  },

  noPick(r, phase) {
    if (phase === 'play') r.table = Object.keys(r.plays).flatMap(p => r.plays[p].map(c => ({ c, p })));
    r.pick = ''; r.gains = {}; r.phase = 'reveal'; r.note = r.players[r.judge].n + " didn't choose, so nobody scores this round.";
  },

  // Move to the next step once everyone has acted.
  settle(r) {
    if (r.phase === 'play' && !waitingOn(r).length) {
      r.table = shuffle(Object.keys(r.plays).flatMap(p => r.plays[p].map(c => ({ c, p }))));
      if (r.table.length) { r.phase = 'choose'; Memory.mark(r, 'Birds', r.table.map(t => t.c)) } else { r.phase = 'reveal'; r.note = 'Nobody played a card this round.' }
    } else if (r.phase === 'choose' && !waitingOn(r).length) {
      const owner = r.table.find(t => t.c === r.pick).p, add = (p, n) => { r.gains[p] = (r.gains[p] || 0) + n; r.players[p].s += n };
      add(owner, 2);
      for (const p in r.guesses) if (r.guesses[p] === r.pick) add(p, 1);
      r.phase = 'reveal';
      const top = Math.max(...active(r).map(p => r.players[p].s)), lead = active(r).filter(p => r.players[p].s === top);
      if (top >= r.target) { if (lead.length === 1) r.winner = lead[0]; else r.note = "It's a tie, so you'll play another round." }
    }
  },

  // One move for a practice player, if any is due.
  botMove(r) {
    const p = waitingOn(r).find(p => r.players[p].bot); if (!p) return false;
    const any = a => a[Math.random() * a.length | 0];
    if (r.phase === 'play') return Birds.play(r, p, r.round, shuffle([...r.hands[p]]).slice(0, r.need));
    if (p === r.judge) return Birds.choose(r, p, r.round, any(r.table).c);
    return Birds.guess(r, p, r.round, any(r.table.filter(t => t.p !== p)).c);
  }
};
})();
