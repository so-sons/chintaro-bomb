// チン太郎 爆弾ゲーム
// 構成：ゲーム本体（engine）は状態 S を変えてイベントを EV に積むだけ。
// 画面（ui）はイベントを受け取って表示する。オンラインではホストだけが engine を動かし、
// 状態とイベントを全員に配る。
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rnd = n => Math.floor(Math.random()*n);

// ===== データ =====
const ITEMS = {
  aphro:  {name:"🌶️ 媚薬",        w:10, desc:"次の人のこすり効果が2倍"},
  quota:  {name:"📜 ノルマ追加",    w:10, desc:"次の人の最低ノルマ+3回"},
  mom:    {name:"👩 母の写真",      w:4,  desc:"興奮度を大きく下げる（ガチ萎え）"},
  gay:    {name:"📼 ゲイビデオ",    w:6,  desc:"ふつうは萎える…はず"},
  jukujo: {name:"📼 超熟女モノ",    w:6,  desc:"ふつうは萎える…はず"},
  junai:  {name:"📼 純愛モノ",      w:6,  desc:"興奮度アップ"},
  shirouto:{name:"📼 素人モノ",     w:6,  desc:"興奮度アップ"},
  cosplay:{name:"📼 コスプレモノ",  w:6,  desc:"興奮度アップ"},
  doM:    {name:"📼 ドM向けビデオ", w:6,  desc:"興奮度アップ"},
  unknown:{name:"📼 タイトル不明のビデオ", w:8, desc:"再生するまで中身がわからない"},
  reverse:{name:"🔄 リバース",      w:8,  desc:"順番を逆回りにする"},
  ticket: {name:"🎫 免除チケット",  w:7,  desc:"今回のノルマを0回にする"},
  scope:  {name:"👓 透視メガネ",    w:8,  desc:"今の興奮度をだいたい見る（自分だけ）"},
  ring:   {name:"💍 寸止めリング",  w:4,  desc:"持ってるだけで発動：1回だけ暴発を防ぐ"},
};
const VIDEOS = ["gay","jukujo","junai","shirouto","cosplay","doM"];
const GENRE = {gay:"ゲイビデオ",jukujo:"超熟女モノ",junai:"純愛モノ",shirouto:"素人モノ",cosplay:"コスプレモノ",doM:"ドM向けビデオ",mom:"母の写真"};
const BASE_SIGN = {gay:-1, jukujo:-1, mom:-1, junai:1, shirouto:1, cosplay:1, doM:1};
const TASTES = [
  {id:"normal", name:"ノーマル",   w:82},
  {id:"bi",     name:"バイセクシャル（ゲイビデオでも興奮できる）", w:8},
  {id:"gay",    name:"ゲイ（ゲイビデオでしか興奮しない）", w:6},
  {id:"jukujo", name:"上級紳士（超熟女でしか興奮しない）", w:4},
];
const COLORS = [
  {name:"色白",   w:18, skin:"#ffe8da", head:"#ffc4d2"},
  {name:"ふつう", w:28, skin:"#ffd9c0", head:"#ffb3c6"},
  {name:"日焼け", w:18, skin:"#e8ad86", head:"#f08a9c"},
  {name:"褐色",   w:14, skin:"#b87a55", head:"#cf6478"},
  {name:"ブラック",w:10, skin:"#7d4f38", head:"#a8475c"},
  {name:"ゴールド(激レア)",w:3, skin:"#ffd95a", head:"#ffae2a"},
  {name:"アイス(激レア)", w:3, skin:"#bfe6ff", head:"#8fb8ff"},
];
const STAMPS = ["😂","😱","🙏","👀","💦","🔥","👏","🤡","はよ！","ビビってる？","セーフ！","ざまぁｗ","やめろ！","いけいけ！","おつかれ","ゆるして"];
const BASE_MIN = 3, EXTRA_MAX = 6, MAX_PLAYERS = 30, ITEM_LIMIT = 2, HAND_MAX = 3;

function pickW(arr){ let r=Math.random()*arr.reduce((a,b)=>a+b.w,0); for(const x of arr){ if((r-=x.w)<0) return x; } return arr[0]; }
function hex2rgb(h){ return [1,3,5].map(i=>parseInt(String(h).substr(i,2),16)||0); }
function mix(a,b,t){ const A=hex2rgb(a),B=hex2rgb(b); return "#"+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,"0")).join(""); }
function drawItem(){ const k = pickW(Object.entries(ITEMS).map(([k,v])=>({k,w:v.w}))); return k.k; }
function makeLook(){
  const c = pickW(COLORS);
  const fav = ["junai","shirouto","cosplay","doM"][rnd(4)];
  return {c, label:c.name, taste:pickW(TASTES), fav, knowFav:false, knowTaste:false};
}

// ===== ゲーム本体 =====
let S = null, EV = [];
const emit = e => EV.push(e);

function newGame(members){
  S = {
    players: members.map(m=>({id:m.id, name:m.name, items:[drawItem(),drawItem()], gone:false})),
    cur: rnd(members.length), dir:1,
    ex:0, limit: 45 + rnd(40),
    next:{mult:1, extraMin:0},
    turn:null, over:false, loser:-1, look: makeLook(),
  };
  startTurn(true);
}
function startTurn(first){
  const p = S.players[S.cur], n = S.next;
  S.turn = {rubs:0, min: BASE_MIN + n.extraMin, mult:n.mult, used:0};
  S.next = {mult:1, extraMin:0};
  const notes = [];
  if(first) notes.push({t:`今回のチン太郎は「${S.look.label}」`});
  if(!first && p.items.length < HAND_MAX){
    const it = drawItem(); p.items.push(it); notes.push({t:`アイテム補充：${ITEMS[it].name}`, to:p.id});
  }
  if(S.turn.mult>1) notes.push({t:"🌶️ 媚薬が効いている！こすり効果2倍"});
  if(S.turn.min>BASE_MIN) notes.push({t:`📜 ノルマが ${S.turn.min} 回に増えている！`});
  emit({k:"turn", cur:S.cur, notes});
}
function advance(){
  const n = S.players.length; let i = S.cur;
  for(let k=0;k<n;k++){ i = (i + S.dir + n) % n; if(!S.players[i].gone) break; }
  S.cur = i; startTurn(false);
}
function tasteMult(kind){
  const L = S.look, base = BASE_SIGN[kind];
  if(kind==="mom") return -1;
  if(L.taste.id==="gay") return kind==="gay" ? 2 : -1;
  if(L.taste.id==="jukujo") return kind==="jukujo" ? 2 : -1;
  if(L.taste.id==="bi" && kind==="gay") return 1;
  if(kind===L.fav) return 2;
  return base;
}
// 手番の人の操作。pid が手番の人でなければ無視
function act(pid, a){
  if(!S || S.over || !a) return;
  const p = S.players[S.cur];
  if(p.id !== pid) return;
  if(a.type==="rub") rub(pid);
  else if(a.type==="end"){ if(S.turn.rubs >= S.turn.min) advance(); }
  else if(a.type==="item") useItem(pid, a.i|0);
}
function rub(pid){
  const t = S.turn;
  if(t.rubs >= t.min + EXTRA_MAX){ emit({k:"say", m:"これ以上はこすれない！ターン終了しよう", to:pid}); return; }
  t.rubs++;
  const g = (Math.random()<0.12 ? 3 : (Math.random()<0.55?1:2)) * t.mult;
  S.ex += g;
  emit({k:"pop", txt: g>=3 ? "ビクッ!" : ["シコ","シコッ","こすこす"][rnd(3)]});
  if(S.ex >= S.limit){
    const p = S.players[S.cur], ri = p.items.indexOf("ring");
    if(ri>=0){
      p.items.splice(ri,1);
      S.ex = Math.floor(S.limit*0.6);
      emit({k:"ring", name:p.name});
      advance();
      return;
    }
    S.over = true; S.loser = S.cur;
    emit({k:"boom"});
  }
}
function playVideo(kind, head){
  const L = S.look, m = tasteMult(kind), base = BASE_SIGN[kind];
  let tail;
  if(m>0){
    S.ex = Math.min(S.limit-1, S.ex + (6+rnd(5))*m);
    tail = m>=2 ? "効果バツグン！！めちゃくちゃ興奮してる！" : "興奮してきた…";
  } else {
    S.ex = Math.max(0, S.ex - (kind==="mom" ? 14+rnd(7) : 8+rnd(6)));
    tail = kind==="mom" ? "……（ガチ萎え）" : "しゅん…萎えた";
  }
  let reveal = "";
  if(m>=2 && kind===L.fav && L.taste.id!=="gay" && L.taste.id!=="jukujo" && !L.knowFav){ L.knowFav = true; reveal = `💡 好きなジャンルが判明：${GENRE[kind]}`; }
  if(Math.sign(m)!==base && L.taste.id!=="normal" && !L.knowTaste){ L.knowTaste = true; reveal = `‼️ 性癖が判明：${L.taste.name}`; }
  if(m<0 && base>0 && L.taste.id!=="normal") tail = "なぜか萎えた…！？";
  if(m>0 && base<0) tail = m>=2 ? "まさかの大興奮！！" : "えっ、興奮してる…！？";
  emit({k:"say", m:`${head} ${tail}`});
  if(reveal) emit({k:"reveal", text:reveal});
}
function useItem(pid, i){
  const p = S.players[S.cur], t = S.turn, k = p.items[i];
  if(!k) return;
  if(t.used >= ITEM_LIMIT){ emit({k:"say", m:`アイテムは1ターン${ITEM_LIMIT}個まで！`, to:pid}); return; }
  if(k==="ring"){ emit({k:"say", m:"💍 寸止めリングは持ってるだけで自動発動します", to:pid}); return; }
  p.items.splice(i,1); t.used++;
  switch(k){
    case "aphro": S.next.mult = 2; emit({k:"say", m:"🌶️ 次の人に媚薬を仕込んだ…"}); break;
    case "quota": S.next.extraMin += 3; emit({k:"say", m:"📜 次の人のノルマ+3！"}); break;
    case "unknown": { const v = VIDEOS[rnd(VIDEOS.length)]; playVideo(v, `📼 謎のテープを再生…中身は「${GENRE[v]}」だった！`); break; }
    case "reverse": S.dir *= -1; emit({k:"say", m:"🔄 順番が逆回りになった！"}); break;
    case "ticket": t.min = 0; emit({k:"say", m:"🎫 今回のノルマが免除された！"}); break;
    case "scope": {
      const pct = Math.round(S.ex/S.limit*100), lo = Math.max(0, pct - 8 + rnd(5));
      emit({k:"say", m:`👓 興奮度はだいたい ${lo}〜${Math.min(99,lo+12)}%`, to:pid});
      emit({k:"say", m:`👓 ${p.name} が透視メガネでのぞいた…`, notTo:pid}); break;
    }
    default: playVideo(k, k==="mom" ? "👩 母の写真を見せた…" : `📼 「${GENRE[k]}」を再生…`);
  }
}
// オンラインで誰かが抜けたとき
function dropPlayer(pid){
  if(!S || S.over) return;
  const i = S.players.findIndex(p=>p.id===pid);
  if(i<0 || S.players[i].gone) return;
  S.players[i].gone = true;
  emit({k:"left", name:S.players[i].name});
  if(S.players.filter(p=>!p.gone).length < 2){ S.over = true; emit({k:"abort", m:"人数が足りなくなったのでゲーム終了"}); return; }
  if(S.cur === i) advance();
}

// ===== 通信 =====
const NET = {mode:"local", peer:null, conns:new Map(), host:null, myId:null, members:[], inGame:false, code:"", leaving:false, lastStamp:{}, seen:{}, hostSeen:0};
const TIMEOUT = 12000;
// 生存確認：お互い3秒ごとに ping を送り、12秒届かなければ切断とみなす
setInterval(()=>{
  const now = Date.now();
  if(NET.mode==="host"){
    hostBroadcast({t:"ping"});
    for(const id of [...NET.conns.keys()]) if(now - (NET.seen[id]||now) > TIMEOUT) hostDrop(id);
  } else if(NET.mode==="client" && NET.host && NET.host.open){
    try{ NET.host.send({t:"ping"}); }catch(e){}
    if(NET.hostSeen && now - NET.hostSeen > TIMEOUT){ try{ NET.host.close(); }catch(e){} clientLost(); }
  }
}, 3000);
addEventListener("pagehide", ()=>{
  if(NET.mode==="client" && NET.host) try{ NET.host.send({t:"bye"}); }catch(e){}
  if(NET.mode==="host") hostBroadcast({t:"reject", m:"ホストが部屋を閉じました"});
});
const PFX = "chintaro-bomb-";
const qs = new URLSearchParams(location.search);
function peerOpts(){
  // テスト用に自前のシグナリングサーバーを指定できる（?peerhost=localhost&peerport=9000）
  if(qs.get("peerhost")) return {host:qs.get("peerhost"), port:+(qs.get("peerport")||9000), path:"/", secure:false, debug:0};
  return {debug:0};
}
function loadPeer(){
  if(window.Peer) return Promise.resolve();
  return new Promise((ok,ng)=>{ const s=document.createElement("script"); s.src="peerjs.min.js"; s.onload=ok; s.onerror=ng; document.head.appendChild(s); });
}
function netMsg(m){ $("netMsg").textContent = m; }
function myName(){ const n = $("myName").value.trim().slice(0,10); try{ localStorage.setItem("chintaro-name", n); }catch(e){} return n; }
function peerError(e){
  const t = e && e.type;
  if(t==="peer-unavailable") return "部屋が見つかりません。コードを確認してね";
  if(t==="browser-incompatible") return "このブラウザではオンライン対戦が使えません";
  if(t==="network"||t==="server-error"||t==="socket-error"||t==="socket-closed") return "サーバーにつながりませんでした。通信環境を確認してね";
  return "接続エラー：" + (t || e);
}
function newPeer(id){
  try{ return id ? new window.Peer(id, peerOpts()) : new window.Peer(peerOpts()); }
  catch(e){ netMsg("この環境ではオンライン対戦が使えません（公開URLから開いてね）"); return null; }
}

// --- ホスト ---
async function createRoom(retry){
  const name = myName(); if(!name){ netMsg("名前を入れてね"); return; }
  netMsg("部屋を作っています…");
  try{ await loadPeer(); }catch(e){ netMsg("通信ライブラリを読み込めませんでした"); return; }
  const code = Array.from({length:5},()=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[rnd(32)]).join("");
  const peer = newPeer(PFX+code); if(!peer) return;
  peer.on("open", id=>{
    Object.assign(NET, {mode:"host", peer, myId:id, code, members:[{id, name}], inGame:false, leaving:false});
    netMsg(""); showLobby();
  });
  peer.on("error", e=>{
    if(e.type==="unavailable-id" && !retry){ peer.destroy(); createRoom(true); return; }
    if(NET.mode!=="host") netMsg(peerError(e));
  });
  peer.on("disconnected", ()=>{ if(!NET.leaving) try{ peer.reconnect(); }catch(e){} });
  peer.on("connection", conn=>{
    conn.on("data", d=>hostRecv(conn, d));
    conn.on("close", ()=>hostDrop(conn.peer));
    conn.on("error", ()=>hostDrop(conn.peer));
  });
}
function hostSend(conn, msg){ try{ if(conn.open) conn.send(msg); }catch(e){} }
function hostBroadcast(msg){ for(const c of NET.conns.values()) hostSend(c, msg); }
function hostLobby(back){ hostBroadcast({t:"lobby", members:NET.members, code:NET.code, back:!!back}); renderLobby(); }
function hostRecv(conn, d){
  if(!d || typeof d!=="object") return;
  const id = conn.peer;
  NET.seen[id] = Date.now();
  if(d.t==="ping") return;
  if(d.t==="bye"){ hostDrop(id); try{ conn.close(); }catch(e){} return; }
  if(d.t==="join"){
    const name = String(d.name||"").trim().slice(0,10) || "ななし";
    if(NET.inGame){ hostSend(conn, {t:"reject", m:"ゲーム中のため参加できません。終わるまで待ってね"}); setTimeout(()=>conn.close(), 500); return; }
    if(NET.members.length >= MAX_PLAYERS){ hostSend(conn, {t:"reject", m:"満員です（最大30人）"}); setTimeout(()=>conn.close(), 500); return; }
    if(!NET.members.some(m=>m.id===id)) NET.members.push({id, name});
    NET.seen[id] = Date.now();
    NET.conns.set(id, conn);
    hostSend(conn, {t:"welcome", id});
    hostLobby(false);
  } else if(d.t==="act"){
    if(!NET.inGame) return;
    act(id, d.a); hostFlush();
  } else if(d.t==="stamp"){
    stampFrom(id, d.s);
  }
}
function hostDrop(id){
  const conn = NET.conns.get(id); if(!conn) return;
  NET.conns.delete(id);            // 先に消す（close の中から再度呼ばれても二重処理しない）
  try{ conn.close(); }catch(e){}
  NET.members = NET.members.filter(m=>m.id!==id);
  if(NET.inGame){ dropPlayer(id); hostFlush(); }
  hostLobby(false);
}
function hostFlush(){
  const ev = EV.splice(0);
  hostBroadcast({t:"sync", S, ev});
  handleEvents(ev);
}
function stampFrom(id, s){
  s = s|0; if(s<0 || s>=STAMPS.length || !NET.inGame) return;
  const now = Date.now(); if(now - (NET.lastStamp[id]||0) < 800) return; NET.lastStamp[id] = now;
  const m = NET.members.find(m=>m.id===id); if(!m) return;
  const msg = {t:"stamp", name:m.name, s};
  hostBroadcast(msg); showStamp(m.name, s);
}
function hostStartGame(){
  if(NET.members.length < 2) return;
  NET.inGame = true;
  newGame(NET.members);
  showGame();
  hostFlush();
}
function hostToLobby(){
  NET.inGame = false; S = null; clearFX();
  showLobby(); hostLobby(true);
}

// --- 参加者 ---
async function joinRoom(){
  const name = myName(); if(!name){ netMsg("名前を入れてね"); return; }
  const code = $("roomIn").value.trim().toUpperCase(); if(code.length!==5){ netMsg("5文字の部屋コードを入れてね"); return; }
  netMsg("接続中…");
  try{ await loadPeer(); }catch(e){ netMsg("通信ライブラリを読み込めませんでした"); return; }
  const peer = newPeer(); if(!peer) return;
  let opened = false;
  const timer = setTimeout(()=>{ if(!opened){ netMsg("つながりませんでした。コードを確認してもう一度試してね"); peer.destroy(); } }, 15000);
  peer.on("error", e=>{ clearTimeout(timer); if(NET.mode!=="client") netMsg(peerError(e)); });
  peer.on("open", ()=>{
    const conn = peer.connect(PFX+code, {reliable:true});
    conn.on("open", ()=>{ opened = true; clearTimeout(timer); conn.send({t:"join", name}); });
    conn.on("data", d=>clientRecv(d));
    conn.on("close", ()=>clientLost());
    Object.assign(NET, {mode:"client", peer, host:conn, code, leaving:false, myId:peer.id, hostSeen:0});
  });
}
function clientRecv(d){
  if(!d || typeof d!=="object") return;
  NET.hostSeen = Date.now();
  if(d.t==="ping") return;
  if(d.t==="welcome"){ netMsg(""); showLobby(); }
  else if(d.t==="reject"){ resetNet(); clearFX(); showSetup(); setTab(true); netMsg(String(d.m||"参加できませんでした")); }
  else if(d.t==="lobby"){
    NET.members = Array.isArray(d.members) ? d.members : [];
    if(d.back || $("lobby").classList.contains("hidden") && $("game").classList.contains("hidden")){ S = null; clearFX(); showLobby(); }
    renderLobby();
  }
  else if(d.t==="sync"){
    S = d.S;
    if($("game").classList.contains("hidden")) showGame();
    handleEvents(Array.isArray(d.ev) ? d.ev : []);
  }
  else if(d.t==="stamp"){ showStamp(String(d.name||""), d.s|0); }
}
function clientLost(){
  if(NET.leaving) return;
  resetNet(); clearFX();
  showOverlay(`<h2>📡 ホストとの接続が切れました</h2><button class="big" id="go">トップへ</button>`, showSetup);
}
function resetNet(){
  NET.leaving = true;
  try{ NET.peer && NET.peer.destroy(); }catch(e){}
  Object.assign(NET, {mode:"local", peer:null, conns:new Map(), host:null, myId:null, members:[], inGame:false, seen:{}, hostSeen:0});
}
function sendStamp(s){
  if(NET.mode==="host") stampFrom(NET.myId, s);
  else if(NET.mode==="client" && NET.host) NET.host.send({t:"stamp", s});
}

// ===== 操作の入口 =====
function doAct(a){
  if(!S) return;
  if(NET.mode==="local"){ act(S.players[S.cur].id, a); handleEvents(EV.splice(0)); }
  else if(NET.mode==="host"){ act(NET.myId, a); hostFlush(); }
  else if(NET.host){ NET.host.send({t:"act", a}); }
}
function myId(){ return NET.mode==="local" ? (S ? S.players[S.cur].id : null) : NET.myId; }
function visibleTo(e){ const me = myId(); return !(e.to && e.to!==me) && !(e.notTo && e.notTo===me); }

// ===== 画面 =====
function show(id){
  for(const s of ["setup","lobby","game"]) $(s).classList.toggle("hidden", s!==id);
  document.body.classList.toggle("playing", id==="game");
}
function showSetup(){ show("setup"); }
function showLobby(){ show("lobby"); renderLobby(); }
function showGame(){ show("game"); $("stampBtn").classList.toggle("hidden", NET.mode==="local"); $("stampPanel").classList.add("hidden"); }

function renderLobby(){
  $("code").textContent = NET.code;
  $("mcount").textContent = `${NET.members.length}/${MAX_PLAYERS}人`;
  $("members").innerHTML = NET.members.map((m,i)=>`<span>${i===0?"👑 ":""}${esc(m.name)}${m.id===NET.myId?"（あなた）":""}</span>`).join("");
  const host = NET.mode==="host";
  $("hostStart").classList.toggle("hidden", !host);
  $("hostStart").disabled = NET.members.length < 2;
  $("hostStart").textContent = NET.members.length < 2 ? "2人以上で開始できます" : "ゲーム開始";
  $("waitMsg").classList.toggle("hidden", host);
}

function level(){ const r = S.ex / S.limit; return r<0.3?0 : r<0.55?1 : r<0.75?2 : r<0.9?3 : 4; }
function profileHTML(all){
  const L = S.look;
  const special = L.taste.id==="gay"||L.taste.id==="jukujo";
  const fav = (special && (all||L.knowTaste)) ? "—" : (all||L.knowFav ? GENRE[L.fav] : "？？？");
  const taste = all||L.knowTaste ? L.taste.name : "？？？";
  if(all) return `<div>色：${esc(L.c.name)}</div><div>好きなジャンル：${esc(fav)}</div><div>性癖：${esc(taste)}</div>`;
  return `<span>🔍 色：${esc(L.c.name)}</span><span>💗 好き：${esc(fav)}</span><span>🌀 性癖：${esc(taste)}</span>`;
}
function chinSVG(lv){
  // 横向き。先端（顔つき）が左、根元は右の画面外へ
  const L = S.look;
  const skin = mix(L.c.skin, "#ff5a6a", lv*0.09);
  const head = mix(L.c.head, "#ff2a5a", lv*0.12);
  const skinLine = mix(L.c.skin, "#4a2010", 0.35);
  const headLine = mix(L.c.head, "#5a0a20", 0.35);
  const h = [70,74,78,84,90][lv];
  const hx = 22, hd = 96, hh = [116,120,124,128,132][lv];
  const ht = 100 - hh/2, hb = 100 + hh/2;
  const fx = hx + 46, fy = 100;
  const eyes = [
    `<circle cx="${fx-16}" cy="${fy-10}" r="6" fill="#3a2a20"/><circle cx="${fx+16}" cy="${fy-10}" r="6" fill="#3a2a20"/>`,
    `<circle cx="${fx-16}" cy="${fy-10}" r="6" fill="#3a2a20"/><circle cx="${fx+16}" cy="${fy-10}" r="6" fill="#3a2a20"/>`,
    `<path d="M${fx-24} ${fy-10} q8 -8 16 0 M${fx+8} ${fy-10} q8 -8 16 0" stroke="#3a2a20" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    `<path d="M${fx-24} ${fy-16} l14 6 l-14 6 M${fx+24} ${fy-16} l-14 6 l14 6" stroke="#3a2a20" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    `<path d="M${fx-24} ${fy-16} l14 6 l-14 6 M${fx+24} ${fy-16} l-14 6 l14 6" stroke="#3a2a20" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  ][lv];
  const mouth = [
    `<path d="M${fx-10} ${fy+8} q10 6 20 0" stroke="#3a2a20" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    `<path d="M${fx-8} ${fy+8} h16" stroke="#3a2a20" stroke-width="3" stroke-linecap="round"/>`,
    `<ellipse cx="${fx}" cy="${fy+10}" rx="6" ry="5" fill="#7a2030"/>`,
    `<ellipse cx="${fx}" cy="${fy+11}" rx="8" ry="7" fill="#7a2030"/>`,
    `<path d="M${fx-12} ${fy+6} q12 22 24 0 z" fill="#7a2030"/><path d="M${fx-2} ${fy+14} q4 10 8 0" fill="#ff7090"/>`,
  ][lv];
  const blush = lv>=1 ? `<ellipse cx="${fx-28}" cy="${fy+4}" rx="8" ry="5" fill="#ff6f95" opacity="${0.3+lv*0.15}"/><ellipse cx="${fx+28}" cy="${fy+4}" rx="8" ry="5" fill="#ff6f95" opacity="${0.3+lv*0.15}"/>` : "";
  const sweat = lv>=2 ? `<path d="M${hx+hd+10} ${100-h/2-18} q6 10 0 14 q-6 -4 0 -14z" fill="#8fd0ff"/>` : "";
  const sweat2 = lv>=3 ? `<path d="M${hx-2} ${ht+6} q6 10 0 14 q-6 -4 0 -14z" fill="#8fd0ff"/>` : "";
  const steam = lv>=4 ? `<text x="${hx+hd+24}" y="${100-h/2-8}" font-size="22">💦</text><text x="${hx+30}" y="${ht-4}" font-size="20">♨️</text>` : "";
  const headD = `M${hx+hd-14} ${ht} Q${hx} ${ht} ${hx} 100 Q${hx} ${hb} ${hx+hd-14} ${hb} Q${hx+hd+4} 100 ${hx+hd-14} ${ht}z`;
  return `
    <rect x="${hx+hd-30}" y="${100-h/2}" width="320" height="${h}" rx="${h/2}" fill="${skin}" stroke="${skinLine}" stroke-width="3"/>
    <path d="${headD}" fill="${head}" stroke="${headLine}" stroke-width="3"/>
    <path d="M${hx+4} 100 h10" stroke="${headLine}" stroke-width="3" stroke-linecap="round"/>
    ${blush}${eyes}${mouth}${sweat}${sweat2}${steam}`;
}

function render(){
  const p = S.players[S.cur], t = S.turn, lv = S.over ? 4 : level(), online = NET.mode!=="local";
  const mine = p.id === myId();
  $("chin").innerHTML = chinSVG(lv);
  $("chin").classList.toggle("shake", lv>=3 && !S.over);
  $("plist").innerHTML = S.players.map((q,i)=>`<span class="pl${i===S.cur?" now":""}${q.gone?" gone":""}${online&&q.id===NET.myId?" me":""}">${esc(q.name)}（${q.items.length}）</span>`).join("");
  const now = $("plist").children[S.cur];
  if(now) $("plist").scrollLeft = now.offsetLeft - $("plist").clientWidth/2 + now.offsetWidth/2;
  $("who").textContent = `${p.name} の番${online && mine ? "（あなた）" : ""}`;
  $("prof").innerHTML = profileHTML(false);
  $("mods").textContent = [S.dir>0?"▶順":"◀逆", t.mult>1?"🌶️媚薬中":"", `🎒あと${Math.max(0, ITEM_LIMIT - t.used)}個`].filter(Boolean).join(" ");
  const left = Math.max(0, t.min - t.rubs);
  $("counter").textContent = left>0 ? `ノルマあと ${left} 回` : (t.min===0 && t.rubs===0 ? "ノルマ免除中" : `ノルマ達成！（追加 ${t.rubs - t.min}/${EXTRA_MAX}）`);
  $("rubBtn").disabled = !mine || S.over || t.rubs >= t.min + EXTRA_MAX;
  $("endBtn").disabled = !mine || S.over || left>0;
  $("rubBtn").textContent = mine || !online ? "✋ シコる" : "👀 観戦中";
  const hand = online ? S.players.find(q=>q.id===NET.myId) : p;
  $("itemsTitle").textContent = online ? (mine ? "あなたのアイテム" : "あなたのアイテム（自分の番に使える）") : "手持ちアイテム";
  const items = hand ? hand.items : [];
  $("items").innerHTML = items.length ? items.map((k,i)=>ITEMS[k] ? `<button class="item" data-i="${i}"${mine&&!S.over?"":" disabled"}>${ITEMS[k].name}<br><small style="font-weight:normal">${ITEMS[k].desc}</small></button>` : "").join("") : "<small>なし</small>";
  $("items").querySelectorAll("button").forEach(b=>b.onclick=()=>doAct({type:"item", i:+b.dataset.i}));
  $("msg").textContent = ["まだ余裕そう","ちょっと元気になってきた","はぁ…はぁ…","や、やばいかも…！","もう限界寸前！！"][lv];
}

function handleEvents(evs){
  if(!S) return;
  render();
  const online = NET.mode!=="local";
  for(const e of evs){
    if(!e || !visibleTo(e)) continue;
    switch(e.k){
      case "say": $("msg").textContent = e.m; break;
      case "pop": popText(e.txt); break;
      case "turn": {
        const p = S.players[e.cur]; if(!p) break;
        const notes = (e.notes||[]).filter(visibleTo).map(n=>n.t);
        if(!online){
          showOverlay(`<h2>${esc(p.name)} の番</h2><p>${esc(p.name)} にスマホを渡してください</p>
            ${notes.map(x=>`<p style="color:#d2436b">${esc(x)}</p>`).join("")}
            <button class="big" id="go">はじめる</button>`);
        } else {
          const mine = p.id===NET.myId;
          banner(mine ? "🫵 あなたの番！" : `${p.name} の番`);
          if(notes.length) $("msg").textContent = notes.join(" ／ ");
          if(mine && navigator.vibrate) navigator.vibrate([60,40,60]);
        }
        break;
      }
      case "ring":
        if(!online) showOverlay(`<h2>💍 寸止めリング発動！</h2><p>${esc(e.name)} はギリギリで耐えた！<br>（リングは壊れた。ターン強制終了）</p><button class="big" id="go">次へ</button>`);
        else { banner(`💍 ${e.name} は寸止めリングで耐えた！`); $("msg").textContent = `💍 ${e.name} は寸止めリングで耐えた！（リングは壊れた）`; }
        break;
      case "reveal": showOverlay(`<h2>${esc(e.text)}</h2><p>プロフィールに追記されました</p><button class="big" id="go">OK</button>`); break;
      case "left": banner(`🚪 ${e.name} が抜けた`); $("msg").textContent = `🚪 ${e.name} が抜けた（順番から外れました）`; break;
      case "boom": explodeFX(); break;
      case "abort": endOverlay(`<h2>🚪 ${esc(e.m)}</h2>`); break;
    }
  }
}
function banner(text){ const b = $("banner"); b.textContent = text; b.classList.remove("show"); void b.offsetWidth; b.classList.add("show"); }
function popText(txt){
  const el = document.createElement("div");
  el.className="pop"; el.textContent=txt;
  el.style.left = (30+Math.random()*60)+"%"; el.style.top = (40+Math.random()*30)+"%";
  $("stage").appendChild(el); setTimeout(()=>el.remove(),700);
  $("chin").style.transform = "scaleY(0.96)"; setTimeout(()=>$("chin").style.transform="",80);
}
function showStamp(name, s){
  if($("game").classList.contains("hidden")) return;
  const el = document.createElement("div");
  el.className = "stampb";
  el.innerHTML = `<small>${esc(name)}</small>${esc(STAMPS[s]||"")}`;
  el.style.left = (8+Math.random()*55)+"%"; el.style.top = (45+Math.random()*30)+"%";
  $("stage").appendChild(el); setTimeout(()=>el.remove(), 2300);
}

// ===== 爆発演出 =====
function splatSVG(x, y, R){
  const r=(a,b)=>a+Math.random()*(b-a);
  const n=28, ph=Math.random()*6, k=Math.floor(r(5,9)); let d="";
  for(let i=0;i<=n;i++){ const t=i/n*Math.PI*2, rr=R*(1+0.12*Math.sin(k*t+ph)+0.06*Math.sin(3*t+ph*2)); d+=(i?"L":"M")+(Math.cos(t)*rr).toFixed(1)+" "+(Math.sin(t)*rr).toFixed(1); }
  let parts=`<path d="${d}z"/>`;
  for(let i=0,a=Math.floor(r(5,10));i<a;i++){ const t=r(0,Math.PI*2), L=R*r(1.15,1.7), w=R*r(.18,.32), ex=Math.cos(t)*L, ey=Math.sin(t)*L;
    parts+=`<line x1="0" y1="0" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="#fff" stroke-width="${w.toFixed(1)}" stroke-linecap="round"/><circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="${(w*r(.7,1.1)).toFixed(1)}"/>`; }
  for(let i=0,a=Math.floor(r(4,9));i<a;i++){ const t=r(0,Math.PI*2), L=R*r(1.5,2.3); parts+=`<circle cx="${(Math.cos(t)*L).toFixed(1)}" cy="${(Math.sin(t)*L).toFixed(1)}" r="${(R*r(.06,.16)).toFixed(1)}"/>`; }
  let drips="";
  for(let i=0,a=Math.floor(r(0,3));i<a;i++){ const dx=r(-R*.6,R*.6), w=R*r(.14,.24), L=R*r(.8,2.2);
    drips+=`<g class="drip" style="animation-delay:${(0.1+Math.random()*.15).toFixed(2)}s"><rect x="${(dx-w/2).toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${L.toFixed(1)}" rx="${(w/2).toFixed(1)}"/><circle cx="${dx.toFixed(1)}" cy="${(L-w*.2).toFixed(1)}" r="${(w*.75).toFixed(1)}"/></g>`; }
  return `<g transform="translate(${x.toFixed(0)},${y.toFixed(0)}) rotate(${r(0,360).toFixed(0)})"><g class="sp" fill="#fff">${parts}</g></g><g transform="translate(${x.toFixed(0)},${y.toFixed(0)})" fill="#fff">${drips}</g>`;
}
const timers = [];
const later = (f, ms) => timers.push(setTimeout(f, ms));
function inkAttack(count, interval){
  const W=innerWidth, H=innerHeight, ink=$("ink");
  ink.setAttribute("viewBox",`0 0 ${W} ${H}`); ink.innerHTML="";
  for(let i=0;i<count;i++) later(()=>{
    const R = Math.min(W,H)*(0.07+Math.random()*0.1) * (i>count-3?1.5:1);
    ink.insertAdjacentHTML("beforeend", splatSVG(Math.random()*W, Math.random()*H, R));
    if(navigator.vibrate) navigator.vibrate(30);
  }, i*interval);
}
function explodeFX(){
  const p = S.players[S.loser] || S.players[S.cur];
  const st = $("stage"), W = st.clientWidth, H = st.clientHeight;
  const sc = Math.min(W/300, H/200);
  const cx = (W-300*sc)/2 + 22*sc, cy = (H-200*sc)/2 + 100*sc;
  for(let i=0;i<40;i++){
    const d = document.createElement("div"); d.className="drop"; st.appendChild(d);
    const ang = -Math.PI/2 + (Math.random()-0.55)*2.2, sp = 7+Math.random()*10;
    let x=cx, y=cy, vx=Math.cos(ang)*sp, vy=Math.sin(ang)*sp;
    (function step(){ x+=vx; y+=vy; vy+=0.4; d.style.left=x+"px"; d.style.top=y+"px"; if(y<H+30) requestAnimationFrame(step); else d.remove(); })();
  }
  later(()=>inkAttack(12, 35), 120);
  later(()=>{ $("flash").classList.remove("hidden"); requestAnimationFrame(()=>$("flash").classList.add("on")); }, 650);
  const mine = NET.mode!=="local" && p.id===NET.myId;
  later(()=>endOverlay(`<h2 style="font-size:28px">💥 ${esc(p.name)} の負け 💥</h2>
      <p>${mine ? "あなた" : esc(p.name)} がイかせてしまった…！</p>
      <p style="font-size:13px">限界値は <b>${S.limit|0}</b> でした</p>
      <div style="font-size:13px;background:#fff4e8;border-radius:10px;padding:8px;margin-bottom:10px"><b>今回のチン太郎</b>${profileHTML(true)}</div>`), 2300);
}
// 終了画面：モードでボタンが変わる
function endOverlay(html){
  if(NET.mode==="local") showOverlay(html+`<button class="big" id="go">もう一回</button>`, ()=>{ clearFX(); showSetup(); });
  else if(NET.mode==="host") showOverlay(html+`<button class="big" id="go">みんなでロビーに戻る</button>`, hostToLobby);
  else showOverlay(html+`<p style="font-size:13px">ホストがロビーに戻すのを待っています</p><button class="big" id="go">OK</button>`);
}
function clearFX(){
  while(timers.length) clearTimeout(timers.pop());
  $("flash").classList.remove("on"); $("flash").classList.add("hidden"); $("ink").innerHTML="";
  document.querySelectorAll(".drop,.stampb").forEach(e=>e.remove());
  OQ.length = 0; $("overlay").classList.add("hidden");
}

// オーバーレイは順番待ちにして、重なっても1つずつ出す
const OQ = [];
function showOverlay(html, onGo){ OQ.push({html, onGo}); if(OQ.length===1) openOverlay(); }
function openOverlay(){
  const o = OQ[0];
  $("ovBody").innerHTML = o.html; $("overlay").classList.remove("hidden");
  $("go").onclick = ()=>{ OQ.shift(); $("overlay").classList.add("hidden"); o.onGo && o.onGo(); if(OQ.length) openOverlay(); };
}

// ===== セットアップ画面 =====
let names = ["プレイヤー1","プレイヤー2","プレイヤー3"];
function drawNames(){
  $("names").innerHTML = names.map((n,i)=>`<input data-i="${i}" value="${esc(n)}" maxlength="10">`).join("");
  $("names").querySelectorAll("input").forEach(el=>el.oninput=e=>names[+e.target.dataset.i]=e.target.value);
  $("pcount").textContent = `${names.length}人`;
  $("addP").disabled = names.length >= MAX_PLAYERS;
  $("delP").disabled = names.length <= 2;
}
$("addP").onclick = ()=>{ if(names.length<MAX_PLAYERS){ names.push("プレイヤー"+(names.length+1)); drawNames(); } };
$("delP").onclick = ()=>{ if(names.length>2){ names.pop(); drawNames(); } };
function setTab(online){
  $("tabLocal").classList.toggle("on", !online); $("tabOnline").classList.toggle("on", online);
  $("localBox").classList.toggle("hidden", online); $("onlineBox").classList.toggle("hidden", !online);
}
$("tabLocal").onclick = ()=>setTab(false);
$("tabOnline").onclick = ()=>setTab(true);
$("start").onclick = ()=>{
  NET.mode = "local";
  newGame(names.map((n,i)=>({id:"p"+i, name:n.trim().slice(0,10)||("P"+(i+1))})));
  showGame();
  handleEvents(EV.splice(0));
};
$("create").onclick = ()=>createRoom(false);
$("join").onclick = joinRoom;
$("hostStart").onclick = hostStartGame;
$("leave").onclick = ()=>{
  if(NET.mode==="host") hostBroadcast({t:"reject", m:"ホストが部屋を閉じました"});
  resetNet(); showSetup(); setTab(true);
};
$("copyLink").onclick = ()=>{
  const url = location.origin + location.pathname + "?room=" + NET.code;
  const done = m => $("copyMsg").textContent = m;
  if(navigator.clipboard) navigator.clipboard.writeText(url).then(()=>done("コピーしました！LINEなどで送ってね"), ()=>done(url));
  else done(url);
};

// ===== ゲーム画面の操作 =====
$("rubBtn").onclick = ()=>doAct({type:"rub"});
$("endBtn").onclick = ()=>doAct({type:"end"});
$("stampPanel").innerHTML = STAMPS.map((s,i)=>`<button data-s="${i}">${esc(s)}</button>`).join("");
$("stampPanel").querySelectorAll("button").forEach(b=>b.onclick=()=>{ sendStamp(+b.dataset.s); $("stampPanel").classList.add("hidden"); });
$("stampBtn").onclick = ()=>$("stampPanel").classList.toggle("hidden");

// ===== 画面サイズ合わせ =====
// スマホがPC幅で表示する場合（縦長なのに幅が広い）でも、画面幅いっぱいに拡大する
function fit(){
  const w = document.documentElement.clientWidth, h = innerHeight;
  const z = (h > w && w > 500) ? w / 480 : 1;
  $("app").style.zoom = z;
  $("ovBody").style.zoom = z;
  document.documentElement.style.setProperty("--vh", (h / z) + "px");
}
addEventListener("resize", fit);
fit();

// ===== 起動 =====
drawNames();
try{ $("myName").value = localStorage.getItem("chintaro-name") || ""; }catch(e){}
if(qs.get("room")){ setTab(true); $("roomIn").value = qs.get("room").toUpperCase().slice(0,5); }

// テスト用の窓口
window.__chintaro = {get S(){return S;}, set S(v){S=v;}, NET, level, render, TASTES, COLORS};
}
