// Remembers which cards each player has seen, by name, so the next game doesn't repeat them.
//
// Every phone keeps a list for everyone it has played with. When people gather for a new game,
// each phone adds what it knows about the players who are there, so it doesn't matter who hosts
// or whether someone has a new phone. A room only ever holds the lists of its own players.
//
// In a room:     r.hist = { 'n ella': { Kids: ['K001', ...], Adult: [...] } }   oldest card first
// On this phone: localStorage 'party-people' = { 'n ella': { n: 'Ella', t: lastPlayed, g: { connection: { Kids: [...] } } } }
window.Memory = (function () {
  const STORE = 'party-people';
  const key = name => 'n ' + name.trim().toLowerCase().replace(/\s+/g, ' ');
  const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {} } catch (e) { return {} } };
  const keep = all => { try { localStorage.setItem(STORE, JSON.stringify(all)) } catch (e) {} };
  const here = r => r.order.filter(p => !r.players[p].out && !r.players[p].bot).map(p => r.players[p].n);

  // Add older cards to the front of a list. Says whether anything was new.
  function blend(into, from) {
    let changed = false;
    for (const d in from) { const have = into[d] || [], extra = from[d].filter(c => !have.includes(c)); if (extra.length) { into[d] = extra.concat(have); changed = true } }
    return changed;
  }

  return {
    key, here,

    // ---- used by the rules of a game, on a room ----
    list: (r, name, deck) => (((r.hist || {})[key(name)] || {})[deck]) || [],
    // Everyone present has now seen these cards.
    mark(r, deck, cards) {
      r.hist = r.hist || {};
      for (const n of here(r)) { const h = r.hist[key(n)] = r.hist[key(n)] || {}; h[deck] = (h[deck] || []).filter(c => !cards.includes(c)).concat(cards) }
    },
    // Has anyone present seen it?
    seen(r, deck) { const s = new Set(); for (const n of here(r)) for (const c of this.list(r, n, deck)) s.add(c); return s },
    // Add what a phone knows about the players in this room.
    recall(r, known) {
      let changed = false; r.hist = r.hist || {};
      for (const n of here(r)) { const k = key(n); if (known[k]) { r.hist[k] = r.hist[k] || {}; changed = blend(r.hist[k], known[k]) || changed } }
      return changed;
    },

    // ---- this phone's own copy ----
    known(game) { const all = load(), out = {}; for (const k in all) if (all[k].g[game]) out[k] = all[k].g[game]; return out },
    // Does this phone know of cards the room hasn't heard about?
    helps(r, game) { return this.recall({ order: r.order, players: r.players, hist: JSON.parse(JSON.stringify(r.hist || {})) }, this.known(game)) },
    save(r, game) {
      const all = load(); let changed = false;
      for (const n of here(r)) {
        const k = key(n), room = (r.hist || {})[k], p = all[k] = all[k] || { n, t: 0, g: {} }, mine = p.g[game] || {};
        if (Date.now() - p.t > 6e4) { p.t = Date.now(); changed = true }
        if (!room) continue;
        const next = JSON.parse(JSON.stringify(room)); blend(next, mine);
        if (JSON.stringify(next) !== JSON.stringify(mine)) { p.g[game] = next; changed = true }
      }
      if (changed) keep(all);
    },
    // Bring in a list saved before names were tracked.
    adopt(name, game, lists) { const all = load(), k = key(name), p = all[k] = all[k] || { n: name, t: Date.now(), g: {} }; p.g[game] = p.g[game] || {}; blend(p.g[game], lists); keep(all) },
    // Names played on this phone, most recent first.
    names() { const all = load(); return Object.keys(all).map(k => all[k]).sort((a, b) => b.t - a.t).map(p => p.n) },
    forget() { const all = load(); for (const k in all) all[k].g = {}; keep(all) }
  };
})();
