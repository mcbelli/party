// Runs inside the old Safari engine, after the page's own scripts and pretend-page.js.
// drive the real page scripts with a pretend shared room, through every stage of a game
(function(){var conn=typeof CARDS!=='undefined',db={},cb=null,log=[],R=conn?window.Connect:window.Birds,cards=conn?CARDS.map(function(l){var f=l.split('|');return{id:f[0],deck:f[1],cat:f[2]}}):window.DECK;
 var app=__els.app;function html(){return app.innerHTML}function need(c,m){if(!c)throw new Error('CHECK FAILED: '+m+' :: '+String(html()).slice(0,120))}
 need(html().length>500,'start screen');
 var me='pme',r=conn?R.newRoom(me,'Me','Kids',{}):R.newRoom(me,'Me');r.code='ABCD';r.rev=1;
 ['b','c','d'].forEach(function(x){conn?R.join(r,'p'+x,'N'+x,'Adult'):R.join(r,'p'+x,'N'+x)});
 var W=[];Room.watch=function(c,f){W.push(f);return Promise.resolve(function(){})};localStorage.getItem=function(k){return k==='party-seat-ABCD'?me:null};
 location.hash='#ABCD';__listen.hashchange.forEach(function(f){f()});
 need(W.length,'watch started');var seen={},turns=0;function push(){r.rev++;W[W.length-1](JSON.parse(JSON.stringify(r)));seen[r.phase]=(seen[r.phase]||0)+1;need(html().length>200,'screen for '+r.phase)}
 push();R.start(r,cards);push();var any=function(a){return a[Math.random()*a.length|0]};
 for(var g=0;g<30;g++){for(var k=0;r.phase!=='over'&&k<900;k++){
  if(conn){if(r.phase==='answer'){if(Math.random()<.4)R.giveHint(r,r.up,r.turn);push();R.judge(r,r.checker,r.turn,Math.random()<.5)}else if(r.phase==='steal')R.buzz(r,any(R.stealers(r)),r.turn);else if(r.phase==='buzzed')R.judge(r,r.checker,r.turn,Math.random()<.4);else{R.rate(r,'pb',r.turn,'Another answer fits','x');push();turns++;R.next(r,r.turn,cards)}}
  else{var w=any(R.waitingOn(r));if(r.phase==='play')R.play(r,w,r.round,r.hands[w].slice(0,r.need));else if(r.phase==='choose')w===r.judge?R.choose(r,w,r.round,any(r.table).c):R.guess(r,w,r.round,any(r.table.filter(function(t){return t.p!==w})).c);else{turns++;R.next(r,r.round,cards)}}
  push()}need(r.phase==='over','finished');R.start(r,cards);push()}
 throw 'RESULT: 30 games, '+turns+' turns, screens drawn per stage '+JSON.stringify(seen);
})();
