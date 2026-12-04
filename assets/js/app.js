(function(){
"use strict";
/* ============================================================
   基本ユーティリティ
   ============================================================ */
const BANK = window.TOEIC_BANK;
const $ = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>[...r.querySelectorAll(s)];
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const LET = "ABCD";
const pad = n=>String(n).padStart(2,"0");
const dstr = d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const today = ()=>dstr(new Date());
const addDays = (s,n)=>{const d=new Date(s+"T00:00:00");d.setDate(d.getDate()+n);return dstr(d)};
const diffDays = (a,b)=>Math.round((new Date(b+"T00:00:00")-new Date(a+"T00:00:00"))/864e5);
const md = s=>{const p=s.split("-");return (+p[1])+"/"+(+p[2])};
const mmss = ms=>{const t=Math.max(0,Math.round(ms/1000));return Math.floor(t/60)+":"+pad(t%60)};
const pct = (c,n)=>n?Math.round(c/n*100):null;
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
function rng(seed){let h=2166136261;for(const ch of String(seed)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function shuffle(a,r=Math.random){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function toast(msg){const t=document.createElement("div");t.className="toast";t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),2600)}
const ICON={
  play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
  stop:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>',
  scene:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5-5 4 4 3-3 4 4"/></svg>'
};

/* ============================================================
   マスターデータ（分野・Part・ミスの原因）
   ============================================================ */
const AREAS = {
  listening:{label:"リスニング",color:"var(--c-listen)"},
  grammar:{label:"文法",color:"var(--c-grammar)"},
  vocab:{label:"語彙",color:"var(--c-vocab)"},
  reading:{label:"読解",color:"var(--c-read)"}
};
const TAGS = {
  "L-photo":["写真描写","listening","Part 1 photo descriptions"],
  "L-wh":["WH疑問文","listening","Part 2 WH-questions (who/what/where/when/why/how)"],
  "L-yn":["Yes/No・依頼・選択","listening","Part 2 yes/no questions, requests, offers and choice questions"],
  "L-indirect":["間接応答・平叙文","listening","Part 2 indirect responses and responses to statements"],
  "L-detail":["詳細の聞き取り","listening","Part 3/4 specific details"],
  "L-inference":["意図・推測","listening","Part 3/4 speaker intent and inference"],
  "L-graphic":["図表の照合","listening","Part 3/4 graphic questions"],
  "G-pos":["品詞","grammar","parts of speech / word forms"],
  "G-verb":["時制・態・動詞の形","grammar","verb tense, voice and verb forms"],
  "G-prep":["前置詞","grammar","prepositions"],
  "G-conj":["接続詞と前置詞の区別","grammar","conjunctions vs. prepositions vs. adverbs"],
  "G-rel":["関係詞","grammar","relative pronouns and relative adverbs"],
  "G-pron":["代名詞","grammar","pronouns (case, reflexive, indefinite)"],
  "G-compare":["比較","grammar","comparatives and superlatives"],
  "G-agree":["主語と動詞の一致","grammar","subject-verb agreement"],
  "G-participle":["分詞・分詞構文","grammar","participles and participial phrases"],
  "V-word":["語彙（意味）","vocab","business vocabulary meaning in context"],
  "V-colloc":["コロケーション・句動詞","vocab","collocations and phrasal verbs"],
  "V-drill":["単語ドリル","vocab","vocabulary drill"],
  "R-detail":["詳細情報","reading","Part 7 detail questions"],
  "R-infer":["推測・意図","reading","Part 7 inference and writer intent"],
  "R-cross":["複数文書の照合","reading","Part 7 cross-referencing information"],
  "R-insert":["文挿入","reading","sentence insertion"],
  "R-synonym":["同義語","reading","Part 7 synonym (closest in meaning) questions"],
  "R-purpose":["目的・主題","reading","Part 7 purpose and main idea"],
  "R-notTrue":["NOT問題","reading","Part 7 NOT-true questions"],
  "R-context":["文脈・つなぎ言葉","reading","Part 6 transition words and context"]
};
const tagLabel = t=>TAGS[t]?TAGS[t][0]:t;
const tagArea = t=>TAGS[t]?TAGS[t][1]:"reading";
const PARTS = {
  0:{name:"語彙ドリル",short:"語彙"},
  1:{name:"Part 1 写真描写",short:"Part 1",real:6},
  2:{name:"Part 2 応答問題",short:"Part 2",real:25},
  3:{name:"Part 3 会話問題",short:"Part 3",real:39},
  4:{name:"Part 4 説明文問題",short:"Part 4",real:30},
  5:{name:"Part 5 短文穴埋め",short:"Part 5",real:30},
  6:{name:"Part 6 長文穴埋め",short:"Part 6",real:16},
  7:{name:"Part 7 読解",short:"Part 7",real:54}
};
const isListen = p=>p>=1&&p<=4;
function targetSec(u){ // 1問あたりの目安秒数（Reading と語彙のみ）
  if(u.part===0) return 8;
  if(u.part===5) return 20;
  if(u.part===6) return 30;
  if(u.part===7) return (u.docs&&u.docs.length>1)?65:55;
  return 0;
}
const CAUSES = {
  vocab:["語彙不足","知らない語やコロケーションが原因です。","間違えた語を例のフレーズごと覚え直します。語彙問題は、空所の後ろの前置詞や目的語との相性で選択肢を絞る練習をしてください。"],
  grammar:["文法知識不足","文法ルールを知らない、または曖昧です。","解説の文法ルールを1行でノートに書き、同じ分野の類題を続けて解いて定着させます。"],
  context:["文脈理解不足","文の意味や前後の関係をつかめていません。","空所や設問の前後1文を必ず読み、つなぎ言葉（however、therefore など）で論理関係を確認します。"],
  speed:["読解速度不足","読むのに時間がかかり、根拠を探しきれていません。","設問を先に読み、探す情報（日付・人名・数字）を決めてから本文を拾い読みします。"],
  listening:["音声の聞き取り不足","音が聞き取れていない、または聞き逃しています。","スクリプトを見ながら再生し、聞き取れなかった行を3回シャドーイングしてから、スクリプトなしでもう一度聞きます。"],
  misread:["設問の読み違い","設問の条件（NOT、most likely、時制など）を取り違えています。","設問のキーワード（NOT、If、when など）を確認してから選択肢を読みます。"],
  time:["時間配分の失敗","時間をかけすぎた、または時間切れで解けていません。","Part 5 は1問20秒、Part 7 は1問1分を目安に、迷ったら一度選んで先へ進みます。"],
  careless:["ケアレスミス","分かっていたのに急いで選んでいます。","選んだ答えを空所に入れて全文を読み直してから次へ進みます。"]
};

/* ============================================================
   保存（LocalStorage）
   ============================================================ */
const KEY = "toeic900.v1";
const DEF = ()=>({
  version:1, created:today(),
  profile:{target:900, examDate:"", daily:60, onboarded:false, engine:"auto", rate:0.95, prate:1, preview:{1:5,2:0,3:15,4:15}},
  diag:null, diagHist:[], books:{}, mocks:[], mockDraft:null, audioIdx:{}, voids:{}, gone:{}, attempts:[], sessions:[], srs:{}, focus:{}, custom:[], ai:[], daily:{}, scores:[], seen:{}, missed:{}
});
let S, storageOK = true;
function load(){
  try{
    const raw = localStorage.getItem(KEY);
    const d = raw ? JSON.parse(raw) : null;
    S = Object.assign(DEF(), d||{});
    S.profile = Object.assign(DEF().profile, (d&&d.profile)||{});
    S.profile.preview = Object.assign({1:5,2:0,3:15,4:15}, S.profile.preview||{});
    if(!Array.isArray(S.diagHist)) S.diagHist=[];
    if(!Array.isArray(S.mocks)) S.mocks=[]; if(!S.books) S.books={}; if(!S.audioIdx) S.audioIdx={};
    if(S.diag && !S.diagHist.length) S.diagHist.push(Object.assign({form:"A"},S.diag));
  }catch(e){ storageOK=false; S=DEF(); }
  try{ localStorage.setItem(KEY+".probe","1"); if(localStorage.getItem(KEY+".probe")!=="1") storageOK=false; localStorage.removeItem(KEY+".probe"); }catch(e){ storageOK=false; }
}
let saveTimer;
function save(now){
  clearTimeout(saveTimer);
  const f=()=>{ try{ stampProfile(); }catch(e){} try{ SYNC.schedule(); }catch(e){} try{ localStorage.setItem(KEY, JSON.stringify(S)); storageOK=true; }catch(e){ storageOK=false; toast("保存できませんでした。ブラウザのサイトデータ設定を確認してください。"); } };
  now ? f() : (saveTimer=setTimeout(f,120));
}
function validateBackup(d){
  return d && typeof d==="object" && d.version===1 && d.profile && Array.isArray(d.attempts) && typeof d.srs==="object";
}

/* ============================================================
   問題インデックス（収録・登録・AI生成を統合）
   ============================================================ */
let UNITS=[], QIDX={};
function reindex(){
  UNITS = [
    ...BANK.units.map(u=>({...u,src:"bank"})),
    ...S.custom.map(u=>({...u,src:"custom"})),
    ...S.ai.map(u=>({...u,src:"ai"}))
  ];
  QIDX = {};
  for(const u of UNITS) for(const q of u.qs) QIDX[q.id]={u,q};
}
function vocabUnit(word, r=Math.random){
  const v = BANK.vocab.find(x=>x[0]===word); if(!v) return null;
  const pool = shuffle(BANK.vocab.filter(x=>x[2]===v[2]&&x[0]!==word), r).slice(0,3);
  const opts = shuffle([v,...pool], r);
  const pos = v[2]==="v"?"動詞":v[2]==="n"?"名詞":"形容詞";
  return {id:"v:"+word, part:0, diff:2, src:"bank", qs:[{id:"v:"+word, tags:["V-drill"], q:v[0], c:opts.map(o=>o[1]), a:opts.indexOf(v), fixed:true,
    ex:{basis:`${v[0]}（${pos}）＝「${v[1]}」。例：${v[3]}`, vocab:opts.map(o=>[o[0],o[1]]),
      why:opts.map(o=>o===v?"正しい意味。":`${o[0]} の意味。`), pat:"TOEIC頻出語彙の意味確認。", tip:"例のフレーズごと声に出して覚えると、Part 5・7で意味を素早く判断できます。"}}]};
}
function getItem(qid){
  if(qid.startsWith("ofc:")) return ofcItem(qid);
  if(qid.startsWith("v:")){ const u=vocabUnit(qid.slice(2)); return u?{u,q:u.qs[0]}:null; }
  return QIDX[qid]||null;
}
const srcLabel = u=>u.src==="official"?"公式問題集（手持ちの本）":u.src==="custom"?(u.source||"登録教材"):u.src==="ai"?"AI生成":"収録問題";

/* ============================================================
   集計
   ============================================================ */
function acc(arr){ const n=arr.length, c=arr.filter(a=>a.ok).length; return {n,c,acc:n?c/n:null}; }
function recentAtts(days){ if(!days) return S.attempts; const from=addDays(today(),-days); return S.attempts.filter(a=>a.d>=from); }
function areaStats(days=60){
  const out={}; for(const k in AREAS) out[k]={n:0,c:0,acc:null};
  for(const a of recentAtts(days)){ const ar=tagArea(a.tags[0]); out[ar].n++; if(a.ok) out[ar].c++; }
  for(const k in out) out[k].acc = out[k].n?out[k].c/out[k].n:null;
  return out;
}
function partStats(days){
  const out={}; for(let p=0;p<=7;p++) out[p]={n:0,c:0};
  for(const a of recentAtts(days)){ out[a.part].n++; if(a.ok) out[a.part].c++; }
  return out;
}
function tagStats(days=60){
  const m={};
  for(const a of recentAtts(days)){ for(const t of a.tags.slice(0,1)){ const o=m[t]||(m[t]={tag:t,n:0,c:0,ms:0}); o.n++; if(a.ok)o.c++; o.ms+=a.ms||0; } }
  return Object.values(m).map(o=>({...o,acc:o.c/o.n,avg:o.ms/o.n}));
}
function weakTags(min=2){
  const ts = tagStats(60).filter(t=>t.n>=min && t.tag!=="V-drill");
  return ts.filter(t=>t.acc<0.8 || S.focus[t.tag]).sort((a,b)=>(S.focus[b.tag]?1:0)-(S.focus[a.tag]?1:0) || a.acc-b.acc || b.n-a.n);
}
function isWeakTag(t){ if(S.focus[t]) return true; const s=tagStats(60).find(x=>x.tag===t); return s && s.n>=2 && s.acc<0.75; }
function scale(a){
  const P=[[0,5],[.25,100],[.4,170],[.5,225],[.6,280],[.7,335],[.8,390],[.85,420],[.9,445],[.95,470],[1,495]];
  for(let i=1;i<P.length;i++){ if(a<=P[i][0]){ const [a0,s0]=P[i-1],[a1,s1]=P[i]; return Math.round((s0+(a-a0)/(a1-a0)*(s1-s0))/5)*5; } }
  return 495;
}
function estimate(atts=S.attempts){
  const W={1:.8,2:1,3:1.25};
  const f=arr=>{ if(arr.length<6) return null; const r=arr.slice(-150); let s=0,ws=0; for(const a of r){const k=W[a.diff]||1; s+=a.ok?k:0; ws+=k;} return scale(s/ws); };
  const L=f(atts.filter(a=>isListen(a.part))), R=f(atts.filter(a=>a.part>=5));
  return {L,R,total:(L!=null&&R!=null)?L+R:null};
}
// 診断テスト：問題が重ならない3セット（各Partの構成は同じ）
const DIAG_FORMS={
  A:["p1-02","p1-03","p2-02","p2-04","p2-07","p2-10","p3-02","p4-02","p5-01","p5-04","p5-05","p5-06","p5-11","p5-12","p5-25","p5-29","p6-02","p7-01","p7-04"],
  B:["p1-01","p1-04","p2-01","p2-03","p2-05","p2-09","p3-01","p4-01","p5-02","p5-03","p5-07","p5-08","p5-13","p5-14","p5-16","p5-20","p6-01","p7-02","p7-05"],
  C:["p1-05","p1-06","p2-06","p2-08","p2-11","p2-12","p3-04","p4-03","p5-09","p5-10","p5-15","p5-18","p5-19","p5-22","p5-23","p5-30","p6-03","p7-03","p7-06"]
};
function diagCount(form){ return DIAG_FORMS[form].reduce((s,id)=>{ const u=UNITS.find(x=>x.id===id); return s+(u?u.qs.length:0); },0); }
function nextDiagForm(){
  const last={}; (S.diagHist||[]).forEach((d,i)=>{ last[d.form||"A"]=i; });
  return Object.keys(DIAG_FORMS).sort((a,b)=>((last[a]??-1)-(last[b]??-1)))[0];
}
function daysLeft(){ const e=S.profile.examDate; if(!e) return null; return diffDays(today(), e); }
function dayRec(d=today()){ return S.daily[d]||(S.daily[d]={plan:null,done:{},min:0,q:0,c:0}); }
function streak(){
  let d=today(), n=0;
  if(!(S.daily[d]&&S.daily[d].min>0)) d=addDays(d,-1);
  while(S.daily[d]&&S.daily[d].min>0){ n++; d=addDays(d,-1); }
  return n;
}
function totalMin(){ return Object.values(S.daily).reduce((s,r)=>s+(r.min||0),0); }
function dueList(){
  const t=today();
  return Object.entries(S.srs).filter(([id,s])=>!s.mastered && s.due<=t && getItem(id)).sort((a,b)=>a[1].due.localeCompare(b[1].due)||b[1].wrong-a[1].wrong).map(([id])=>id);
}
function partLevel(part){ // 正答率に応じた出題難易度（1〜3）
  const r=S.attempts.filter(a=>a.part===part).slice(-20); if(r.length<5){ const e=estimate().total; return e&&e>=800?3:2; }
  const a=acc(r).acc; return a>=0.85?3:a<=0.6?1:2;
}
function lastSeenUnit(u){ let m=""; for(const q of u.qs){ const s=S.seen[q.id]; if(s&&s>m) m=s; } return m; }

/* ============================================================
   出題（適応・重複回避）
   ============================================================ */
function scoreUnit(u, r){
  const lvl=partLevel(u.part), seen=lastSeenUnit(u);
  let s = seen ? Math.min(diffDays(seen,today()),30)*2 : 60;
  if(u.qs.some(q=>isWeakTag(q.tags[0]))) s+=25;
  s += u.diff===lvl?12:(Math.abs(u.diff-lvl)===1?4:0);
  if(u.src==="custom") s+=6;
  return s + r()*15;
}
function pickUnits(part, nQ, r=Math.random, opt={}){
  let pool = UNITS.filter(u=>u.part===part && !(opt.exclude&&opt.exclude.has(u.id)));
  if(opt.src && opt.src!=="all") pool=pool.filter(u=>u.src===opt.src);
  if(opt.diff) pool=pool.filter(u=>u.diff===opt.diff);
  if(opt.tag) pool=pool.filter(u=>u.qs.some(q=>q.tags.includes(opt.tag)));
  if(opt.kind==="single") pool=pool.filter(u=>!u.docs||u.docs.length===1);
  if(opt.kind==="multi") pool=pool.filter(u=>u.docs&&u.docs.length>1);
  const sorted = pool.map(u=>[u,scoreUnit(u,r)]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  const out=[]; let n=0;
  for(const u of sorted){ if(n>=nQ) break; out.push(u); n+=u.qs.length; }
  return out;
}
function pickVocab(n, r=Math.random){
  const due=new Set(dueList().filter(id=>id.startsWith("v:")).map(id=>id.slice(2)));
  return BANK.vocab.map(v=>{ const s=S.seen["v:"+v[0]]; let sc=s?Math.min(diffDays(s,today()),30)*2:50; if(due.has(v[0]))sc+=40; return [v[0],sc+r()*20]; })
    .sort((a,b)=>b[1]-a[1]).slice(0,n).map(x=>x[0]);
}
function findSimilar(qid, exclude){
  const it=getItem(qid); if(!it) return null;
  const tag=it.q.tags[0]; if(tag==="V-drill") return null;
  const cands=[];
  for(const u of UNITS){ if(u.id===it.u.id) continue; for(const q of u.qs){ if(exclude.has(q.id)||!q.tags.includes(tag)) continue; cands.push({u,q,seen:S.seen[q.id]||""}); } }
  if(!cands.length) return null;
  cands.sort((a,b)=>a.seen.localeCompare(b.seen)||Math.random()-.5);
  return {...cands[0], tag};
}

/* ============================================================
   60分プラン
   ============================================================ */
function allocation(){
  const total=S.profile.daily||60;
  const a={vocab:10,grammar:15,listening:15,reading:15,review:5};
  const notes=[];
  const st=areaStats(60);
  const known=Object.keys(AREAS).filter(k=>st[k].n>=4).sort((x,y)=>st[x].acc-st[y].acc);
  if(known.length>=2){
    const weak=known[0], strong=known[known.length-1];
    if(st[strong].acc-st[weak].acc>=0.1){ a[weak]+=5; a[strong]-=5; notes.push(`${AREAS[weak].label}の正答率が最も低いため＋5分、${AREAS[strong].label}を−5分`); }
  } else notes.push("診断前のため標準配分です。診断テストを受けると配分が自動調整されます。");
  const dl=daysLeft();
  let phase="標準";
  if(dl!=null){
    if(dl<0){ phase="試験日経過"; notes.push("試験日を過ぎています。設定から次の試験日を登録してください。"); }
    else if(dl<=30){ phase="直前期"; if(a.vocab>5){a.vocab-=5;a.reading+=5;} notes.push(`試験まで${dl}日：読解を＋5分し、目安時間を10%短く設定`); }
    else if(dl>90){ phase="基礎期"; if(a.reading>10){a.reading-=5;a.vocab+=5;} notes.push(`試験まで${dl}日：語彙の土台作りに＋5分`); }
    else phase="実践期";
  }
  const k=total/60;
  if(k!==1){ for(const x in a) a[x]=Math.max(5,Math.round(a[x]*k/5)*5); }
  return {a,notes,phase};
}
function buildPlan(dateKey=today()){
  const {a,notes,phase}=allocation();
  const r=rng(dateKey+"|"+S.created+"|"+S.attempts.length);
  const tasks=[];
  const nWords=Math.round(a.vocab*2);
  tasks.push({id:"vocab",area:"vocab",min:a.vocab,title:"単語・語彙",desc:`頻出語彙 ${nWords}語のドリル`,words:pickVocab(nWords,r)});
  const nP5=Math.max(4,Math.round(a.grammar*0.6)), g=[...pickUnits(5,nP5,r)];
  if(a.grammar>=15) g.push(...pickUnits(6,4,r));
  tasks.push({id:"grammar",area:"grammar",min:a.grammar,title:"文法・Part 5・6",desc:`Part 5 ×${g.filter(u=>u.part===5).length}${g.some(u=>u.part===6)?"・Part 6 ×1セット":""}`,units:g.map(u=>u.id)});
  const L=[...pickUnits(1,2,r),...pickUnits(2,a.listening>=15?4:3,r),...pickUnits(3,3,r),...pickUnits(4,3,r)];
  if(a.listening>=20) L.push(...pickUnits(3,3,r,{exclude:new Set(L.map(u=>u.id))}));
  tasks.push({id:"listening",area:"listening",min:a.listening,title:"Listening",desc:`Part 1〜4（${L.reduce((s,u)=>s+u.qs.length,0)}問）`,units:L.map(u=>u.id)});
  const R=[...pickUnits(7,2,r,{kind:"single"})];
  R.push(...pickUnits(7,5,r,{kind:"multi",exclude:new Set(R.map(u=>u.id))}));
  if(a.reading>=20) R.push(...pickUnits(7,3,r,{exclude:new Set(R.map(u=>u.id))}));
  tasks.push({id:"reading",area:"reading",min:a.reading,title:"Reading・Part 7",desc:`Part 7 ×${R.length}文書セット（${R.reduce((s,u)=>s+u.qs.length,0)}問）`,units:R.map(u=>u.id),strict:phase==="直前期"});
  tasks.push({id:"review",area:"review",min:a.review,title:"間違えた問題の復習",desc:"復習期限の来た問題（なければ苦手分野の類題）"});
  return {date:dateKey,tasks,notes,phase,alloc:a};
}
function todayPlan(){
  const rec=dayRec();
  if(!rec.plan){ rec.plan=buildPlan(); save(); }
  return rec.plan;
}
/* ============================================================
   音声（ブラウザの読み上げ／Claude音声）
   ============================================================ */
const TTSV={W:"airy",W2:"glassy",M:"rounded",N:"buttery"};
const AUD={
  voices:[], tts:null, ttsChecked:false, token:0, playing:null, line:-1, count:{},
  init(){
    if("speechSynthesis" in window){
      const ld=()=>{ try{ this.voices=speechSynthesis.getVoices().filter(v=>/^en[-_]/i.test(v.lang)); }catch(e){ this.voices=[]; } onAudioChange(); };
      ld(); try{ speechSynthesis.onvoiceschanged=ld; }catch(e){} setTimeout(ld,1200);
    }
    if(window.claude && typeof claude.use==="function"){
      claude.use("tts").then(t=>{ this.tts=t; this.ttsChecked=true; onAudioChange(); }).catch(()=>{ this.ttsChecked=true; onAudioChange(); });
    } else this.ttsChecked=true;
  },
  browserOK(){ return ("speechSynthesis" in window) && this.voices.length>0; },
  engine(){
    const p=S.profile.engine;
    if(p==="claude"&&this.tts) return "claude";
    if(p==="browser"&&this.browserOK()) return "browser";
    if(this.browserOK()) return "browser";
    if(this.tts) return "claude";
    return "none";
  },
  available(){ return this.engine()!=="none"; },
  hasPiper(u){ return !!(u&&u.piper&&u.piper.length&&S.profile.engine!=="browser"&&S.profile.engine!=="claude"); },
  availableFor(u){ return this.hasPiper(u)||this.available(); },
  labelFor(u){ return this.hasPiper(u)?"Kokoro音声":this.engineLabel(); },
  // 結果："ok"（再生完了）／"blocked"（ブラウザが自動再生を止めた）／"error"（ファイルを読めない）
  playFile(src,tok){
    return new Promise(res=>{
      const a=this.el||(this.el=new Audio()); let done=false, retried=false;
      const fin=r=>{ if(done) return; done=true; a.onended=a.onerror=null; res(r); };
      const start=()=>{ a.muted=false; a.preservesPitch=true; a.playbackRate=S.profile.prate||1;
        const p=a.play(); if(p&&p.catch) p.catch(e=>{ if(!e) return; if(e.name==="NotAllowedError") fin("blocked"); else if(e.name!=="AbortError") onErr(); }); };
      const onErr=async()=>{
        if(retried) return fin("error"); retried=true;
        try{ const r=await fetch("audio/"+src); if(!r.ok) throw 0; const url=URL.createObjectURL(await r.blob());
          if(tok!==this.token) return fin("ok"); a.src=url; start(); }
        catch(e){ fin("error"); }
      };
      a.onended=()=>fin("ok"); a.onerror=()=>onErr();
      a.src="audio/"+src; start();
    });
  },
  // 最初のクリック・キー操作のときに音声要素を有効にしておく（Safari などの自動再生制限への対策）
  unlock(){
    if(this.unlocked||this.unlocking) return;
    const first=(UNITS.find(u=>u.piper&&u.piper.length)||{}).piper; if(!first) return;
    const a=this.el||(this.el=new Audio()); if(this.playing) return;
    this.unlocking=true; a.muted=true; a.src="audio/"+first[0];
    const p=a.play();
    const done=ok=>{ this.unlocking=false; if(ok) this.unlocked=true; if(a.muted){ try{ a.pause(); }catch(e){} a.muted=false; } };
    if(p&&p.then) p.then(()=>done(true)).catch(()=>done(false)); else done(true);
  },
  engineLabel(){ return {browser:"ブラウザの読み上げ",claude:"Claude音声",none:"利用不可"}[this.engine()]; },
  pick(sp){
    const F=/samantha|victoria|karen|moira|tessa|serena|fiona|allison|\bava\b|susan|zira|jenny|aria|libby|sonia|natasha|female|google us english/i;
    const M=/daniel|\balex\b|fred|\btom\b|david|\bmark\b|\bguy\b|ryan|aaron|arthur|rishi|oliver|google uk english male|\bmale\b/i;
    const fem=this.voices.filter(v=>F.test(v.name)&&!/\bmale\b/i.test(v.name.replace(/female/i,""))), mal=this.voices.filter(v=>M.test(v.name)&&!/female/i.test(v.name));
    const any=this.voices.find(v=>/en[-_]US/i.test(v.lang))||this.voices[0];
    if(sp==="W") return {voice:fem[0]||any,pitch:fem[0]?1:1.2};
    if(sp==="W2") return {voice:fem[1]||fem[0]||any,pitch:fem[1]?1:1.35};
    if(sp==="M") return {voice:mal[0]||any,pitch:mal[0]?1:0.8};
    return {voice:mal.find(v=>/en[-_]US/i.test(v.lang))||any,pitch:1};
  },
  stop(){
    this.token++;
    try{ if("speechSynthesis" in window) speechSynthesis.cancel(); }catch(e){}
    try{ if(this.tts && this.playing) this.tts.stop(); }catch(e){}
    try{ if(this.el){ this.el.pause(); this.el.onended=null; } }catch(e){}
    this.playing=null; this.line=-1; onAudioChange();
  },
  say(l){
    return new Promise(res=>{
      const parts = l.t.length>180 ? l.t.split(/(?<=[a-z]{2}[.!?])\s+/) : [l.t];
      let i=0;
      const next=()=>{
        if(i>=parts.length) return res();
        const u=new SpeechSynthesisUtterance(parts[i++]);
        const v=this.pick(l.sp); if(v.voice) u.voice=v.voice;
        u.lang=(v.voice&&v.voice.lang)||"en-US"; u.pitch=v.pitch; u.rate=S.profile.rate||0.95;
        u.onend=next; u.onerror=()=>res();
        speechSynthesis.speak(u);
      };
      next();
    });
  },
  async play(lines,key,onEnd,files){
    this.stop();
    const tok=++this.token; this.playing=key; this.count[key]=(this.count[key]||0)+1; onAudioChange();
    let result="ok", fellBack=false;
    try{
      if(files&&files.length){
        const opt=lines.length>1&&/^\([A-D]\)/.test(lines[1].t);
        const gap=lines.length>1?(/^\([A-D]\)/.test(lines[0].t)?1400:opt?1000:0):0;
        for(let i=0;i<files.length;i++){
          if(tok!==this.token) return; this.line=i; onAudioChange();
          const r=await this.playFile(files[i],tok);
          if(tok!==this.token) return;
          if(r==="blocked"){ this.count[key]=Math.max(0,(this.count[key]||1)-1); result="blocked"; return; }
          if(r==="error"){ fellBack=true; toast("この音声ファイルを読み込めなかったため、今回だけブラウザの読み上げで再生します。"); lines=lines.slice(i); break; }
          if(i===files.length-1) return;
          await sleep(gap||(lines[i+1]&&lines[i+1].sp!==lines[i].sp?650:300));
        }
        if(!fellBack) return;
      }
      if(this.engine()==="claude"){
        this.line=0; onAudioChange();
        await this.tts.speak(lines.map(l=>({text:l.t,voice:TTSV[l.sp]||"buttery",language:"en",rate:S.profile.rate||0.95})));
      }else if(this.engine()==="browser"){
        for(let i=0;i<lines.length;i++){ if(tok!==this.token) return; this.line=i; onAudioChange(); await this.say(lines[i]); await sleep(lines.length>1?350:0); }
      }
    }catch(e){
      if(e&&e.code==="not_granted"){ toast("Claude音声が許可されていません。設定でブラウザの読み上げに切り替えてください。"); }
      else if(e&&e.code==="rate_limited"){ toast("Claude音声の利用上限に達しました。しばらく待つか、ブラウザの読み上げに切り替えてください。"); }
    }finally{
      if(tok===this.token){ this.playing=null; this.line=-1; onAudioChange(); onEnd&&onEnd(); }
      return result;
    }
  }
};
function onAudioChange(){
  const p=$("#player"); if(p&&SES&&!SES.done) p.outerHTML=playerHTML(SES.items[SES.idx].u);
  $$("[data-pl]").forEach(b=>{ const on=AUD.playing===b.dataset.pl; b.innerHTML=on?ICON.stop:ICON.play; b.setAttribute("aria-label",on?"停止":"再生"); });
  const ab=$("#audio-status"); if(ab) ab.innerHTML=audioStatusHTML();
}
function audioStatusHTML(){
  const e=AUD.engine();
  if(S.profile.engine!=="browser"&&S.profile.engine!=="claude") return `<span class="chip good">音声：Kokoro（収録問題）</span>`;
  if(e==="none") return `<span class="chip bad">音声：利用不可</span>`;
  return `<span class="chip good">音声：${esc(AUD.engineLabel())}</span>`;
}

/* ============================================================
   演習セッション
   ============================================================ */
let SES=null, tickTimer=null, lastTick=0;
function makeItem(u,q){
  const n=q.c.length, idx=[...Array(n).keys()];
  const ord=(u.part>=5&&!q.fixed)?shuffle(idx):idx;
  return {u,q,ord,choice:null,ms:0,marks:[],ot:false};
}
function itemsFromUnits(units){ const out=[]; for(const u of units) for(const q of u.qs) out.push(makeItem(u,q)); return out; }
function startSession(cfg){
  if(!cfg.items.length){ toast("出題できる問題がありません。"); return; }
  AUD.stop();
  SES={id:"s"+Date.now(),mode:cfg.mode,title:cfg.title,items:cfg.items,idx:0,activeMs:0,strict:!!cfg.strict,taskId:cfg.taskId||null,
    readLimit:cfg.readLimit||0,form:cfg.form||null,readStart:null,played:{},done:false,filter:"all",tight:!!cfg.tight,started:Date.now()};
  lastTick=performance.now();
  clearInterval(tickTimer); tickTimer=setInterval(tick,250);
  renderSession(true);
}
function tick(){
  const now=performance.now(), dt=Math.min(now-lastTick,1000); lastTick=now;
  if(!SES||SES.done||document.hidden) return;
  const it=SES.items[SES.idx];
  if(it.ms<300000) it.ms+=dt;
  SES.activeMs+=dt;
  if(SES.readLimit && it.u.part>=5 && SES.readStart==null) SES.readStart=SES.activeMs;
  if(SES.pre){
    if(SES.pre.uid!==it.u.id) SES.pre=null;
    else { const rem=SES.pre.end-now; const el=$("#pre-count"); if(el) el.textContent=Math.max(0,Math.ceil(rem/1000)); if(rem<=0) playUnit(it.u); }
  }
  updateTimer();
}
function updateTimer(){
  const el=$("#qtimer"); if(!el||!SES) return;
  const it=SES.items[SES.idx], tgt=targetSec(it.u)*(SES.tight?0.9:1);
  if(SES.readLimit && it.u.part>=5){
    const rem=SES.readLimit*1000-(SES.activeMs-(SES.readStart||SES.activeMs));
    el.className="timer"+(rem<0?" over":"");
    el.innerHTML=(rem<0?"超過 ":"")+mmss(Math.abs(rem))+`<small>Reading 残り</small>`;
    return;
  }
  el.className="timer"+(tgt&&it.ms>tgt*1000?" over":"");
  el.innerHTML=mmss(it.ms)+(tgt?`<small>目安 ${tgt}秒</small>`:`<small>経過</small>`);
}
function sentences(text){ return text.split(/(?<=[a-z0-9)”"'][.!?])\s+(?=[A-Z“"(\[])/); }
function docHTML(u,opt={}){
  const it=opt.item, q=it&&it.q, marks=new Set(opt.marks||[]), ev=opt.ev;
  const markable=opt.markable;
  const span=(key,html,plain)=>{
    const cls=["sent"]; if(marks.has(key)) cls.push("marked"); if(ev&&plain.includes(ev)) cls.push("ev");
    return markable||opt.showEv ? `<span class="${cls.join(" ")}" ${markable?`data-act="mark" data-k="${key}"`:""}>${html}</span>` : html;
  };
  const blanks=t=>esc(t).replace(/\[\[(\d)\]\]/g,(m,n)=>`<span class="blank${opt.blank==n?" cur":""}">${n}</span>`);
  return (u.docs||[]).map((d,di)=>{
    let inner="";
    if(d.head&&d.head.length) inner+=`<div class="hd">${d.head.map(h=>`<span>${esc(h[0])}:</span><span>${esc(h[1])}</span>`).join("")}</div>`;
    if(d.title) inner+=`<div class="dt">${esc(d.title)}</div>`;
    if(d.type==="chat") inner+=d.lines.map((l,li)=>`<div class="chatl"><b>${esc(l[0])}<i>${esc(l[1])}</i></b><span>${span(`d${di}-c${li}`,esc(l[2]),l[2])}</span></div>`).join("");
    if(d.type==="table") inner+=`<div class="tbl-wrap"><table><thead><tr>${d.head.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${d.rows.map((r,ri)=>`<tr>${r.map((c,ci)=>`<td>${ci===0?span(`d${di}-r${ri}`,esc(c),r.join(" ")):esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`+(d.note?`<div class="note">${span(`d${di}-n`,esc(d.note),d.note)}</div>`:"");
    if(d.body){
      let si=0;
      inner+=d.body.split(/\n\n/).map(p=>`<p>${p.split("\n").map(line=>sentences(line).map(s=>span(`d${di}-s${si++}`,blanks(s),s)).join(" ")).join("<br>")}</p>`).join("");
    }
    return `<div class="doc">${inner}</div>`;
  }).join("");
}
function playerHTML(u){
  if(!AUD.availableFor(u)) return `<div class="player" id="player"><div class="st"><b>音声を利用できません。</b> この環境ではブラウザの読み上げもClaude音声も使えないため、スクリプトを読んで解く代替演習に切り替えています。</div></div>`;
  const key=u.id, on=AUD.playing===key, n=AUD.count[key]||0;
  if(SES&&SES.pre&&SES.pre.uid===u.id){
    return `<div class="player" id="player"><button class="pbtn" data-act="play" aria-label="すぐ再生">${ICON.play}</button>
      <div class="st"><b>先読み時間</b>：あと <b class="num" id="pre-count">${Math.max(0,Math.ceil((SES.pre.end-performance.now())/1000))}</b> 秒で音声が始まります。今のうちに${u.part===1?"イラスト":"設問と選択肢"}を読んでください。
      <div class="small muted">待たずに始めるときは再生ボタンか <kbd>Space</kbd>。先読み時間は設定で変更できます。</div></div></div>`;
  }
  const locked=SES&&SES.strict&&!on&&(SES.played[key]||0)>=1;
  if(SES&&SES.needTap===u.id&&!on) return `<div class="player" id="player"><button class="pbtn" data-act="play" aria-label="再生">${ICON.play}</button>
      <div class="st"><b>再生ボタンを押してください。</b> ブラウザが音声の自動再生を止めました。押すとKokoro音声で再生します。
      <div class="small muted"><kbd>Space</kbd> でも再生できます。</div></div></div>`;
  return `<div class="player ${on?"playing":""}" id="player">
    <button class="pbtn" data-act="play" ${locked?"disabled":""} aria-label="${on?"停止":"再生"}">${on?ICON.stop:ICON.play}</button>
    <div class="st">${on?`再生中<span class="wave"><i></i><i></i><i></i><i></i></span>`:locked?"本番形式のため再生は1回のみです":n?"もう一度再生できます":"再生ボタンを押して音声を聞いてください"}
    <div class="small muted">${esc(AUD.labelFor(u))}・<kbd>Space</kbd> で${SES&&SES.strict?"再生":"再生／停止"}</div></div>
    ${AUD.hasPiper(u)?`<div class="seg" role="group" aria-label="再生速度">${[0.8,0.9,1].map(r=>`<button data-act="prate" data-v="${r}" aria-pressed="${(S.profile.prate||1)===r}">${r===1?"1.0":r}×</button>`).join("")}</div>`:""}
    <span class="small muted num">${n}回再生</span></div>`;
}
function choiceBtns(it, letterOnly){
  return `<div class="${letterOnly?"letters":"choices"}" role="radiogroup">`+it.ord.map((oi,k)=>`<button class="choice${letterOnly?" letter-only":""}" role="radio" aria-checked="${it.choice===oi}" data-act="choose" data-k="${k}"><span class="k">${LET[k]}</span>${letterOnly?"":`<span${it.u.part===0?' style="font-family:var(--f-ui);font-size:16px"':""}>${esc(it.q.c[oi])}</span>`}</button>`).join("")+`</div>`;
}
function altScript(u){ return `<div class="doc"><div class="dt">スクリプト（代替演習）</div>${u.audio.map(l=>`<p><b class="small muted">${l.sp==="N"?"":l.sp.replace("W2","W")+": "}</b>${esc(l.t)}</p>`).join("")}</div>`; }
function sessionBody(it){
  const u=it.u, q=it.q, part=u.part, s=SES, n=s.items.length;
  const head=`<div class="qhead"><span class="chip acc">${esc(PARTS[part].name)}</span><span>${esc(tagLabel(q.tags[0]))}</span><span>難易度 ${"●".repeat(u.diff)}${"○".repeat(3-u.diff)}</span>${u.src!=="bank"?`<span class="chip">${esc(srcLabel(u))}</span>`:""}</div>`;
  if(u.src==="official"){ const [,ob,ot,on]=u.id.split(":"); return `<div class="s-one">${head}<div class="banner info"><p>本の <b>${esc(q.q)}</b>（${esc(PARTS[part].name)}）を開いて解き、答えを選んでください。</p>${isListen(part)?segBtn(ob,+ot,+on):""}</div>${isListen(part)?`<div class="small muted">「▶ 音声」でこの問題の音声だけを流します（この端末に音声を読み込んである場合）。</div>`:""}${choiceBtns(it,true)}</div>`; }
  const noAudio=!AUD.availableFor(u);
  if(part===0) return `<div class="s-one">${head}<div><div class="small muted">意味として最も適切なものを選んでください</div><div class="qtext" style="font-size:30px;font-weight:600">${esc(q.q)}</div></div>${choiceBtns(it,false)}</div>`;
  if(part===1) return `<div class="s-one">${head}${playerHTML(u)}${u.img?`<figure class="p1img">${u.img}<figcaption class="small muted">イラスト（写真の代わりに場面を描いたもの）</figcaption></figure><details class="small"><summary style="cursor:pointer" class="muted">場面の説明を文章で見る</summary><p style="margin-top:6px">${esc(u.scene)}</p></details>`:`<div class="scene"><span class="ic">${ICON.scene}</span><div><div class="small muted">写真の内容（文章で説明）</div><div>${esc(u.scene)}</div></div></div>`}<div class="small muted">写真を最も適切に描写しているものを選んでください。${noAudio?"":"選択肢の文は解答後に表示されます。"}</div>${choiceBtns(it,!noAudio)}</div>`;
  if(part===2) return `<div class="s-one">${head}${playerHTML(u)}${noAudio?`<div class="doc"><p>${esc(u.audio[0].t)}</p></div>`:""}<div class="small muted">質問または発言に対する最も適切な応答を選んでください。${noAudio?"":"文は解答後に表示されます。"}</div>${choiceBtns(it,!noAudio)}</div>`;
  const qBlock=(qt)=>`<div class="stack">${head}<div class="qtext">${qt}</div>${choiceBtns(it,false)}</div>`;
  const siblings=u.qs.length>1?`<div class="small muted">このセットの設問 ${u.qs.indexOf(q)+1} / ${u.qs.length}</div>`:"";
  const setList=u.qs.length>1?`<div class="doc setq"><div class="dt">このセットの設問（${u.qs.length}問）</div>${u.qs.map((qq,qi)=>`<div class="sq${qq===q?" cur":""}"><b>${qi+1}.</b> ${esc(qq.q).replace(/\n/g,"<br>")}<div class="sc">${qq.c.map((c,ci)=>`<span>(${LET[ci]}) ${esc(c)}</span>`).join("")}</div></div>`).join("")}</div>`:"";
  if(part===3||part===4){
    const gfx=u.graphic?`<div class="gfx"><div class="dt">${esc(u.graphic.title)}</div><div class="tbl-wrap"><table><thead><tr>${u.graphic.head.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${u.graphic.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></div>`:"";
    return `<div class="s-split"><div class="stim stack">${playerHTML(u)}${gfx}${noAudio?altScript(u):""}${setList}</div>${qBlock(esc(q.q))}</div>`;
  }
  if(part===5) return `<div class="s-one">${qBlock(esc(q.q).replace(/-{4,}/,'<span class="blank cur">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>'))}</div>`;
  if(part===6) return `<div class="s-split"><div class="stim">${docHTML(u,{blank:q.blank})}</div>${qBlock(`空所 <span class="blank cur">${q.blank}</span> に入る最も適切なものを選んでください。`)}</div>`;
  return `<div class="s-split"><div class="stim">${docHTML(u,{markable:true,marks:it.marks,item:it})}</div><div class="stack">${qBlock(esc(q.q))}<div class="small muted">任意：本文で根拠だと思う文をクリックすると印がつきます（採点時に根拠の特定力を判定します）。</div>${siblings}</div></div>`;
}
function renderSession(first){
  const root=$("#session"), s=SES; if(!s) return;
  if(s.done) return renderResults();
  const it=s.items[s.idx], n=s.items.length;
  const prevBody=$(".s-body",root), prevStim=$(".stim",root);
  const keepBody=prevBody?prevBody.scrollTop:0, keepStim=prevStim?prevStim.scrollTop:0;
  const sameUnit=s._lastUid===it.u.id;
  root.hidden=false; document.body.style.overflow="hidden";
  const answered=s.items.filter(x=>x.choice!=null).length;
  root.innerHTML=`<div class="s-top">
      <div class="s-title">${esc(s.title)}</div>
      <div class="s-prog" aria-hidden="true"><i style="width:${answered/n*100}%"></i></div>
      <span class="num small muted">${s.idx+1} / ${n}</span>
      <div class="timer" id="qtimer"></div>
      <button class="btn sm" data-act="s-exit">中断</button></div>
    <div class="s-body"><div class="s-inner">${sessionBody(it)}</div></div>
    <div class="s-foot">
      <button class="btn" data-act="s-prev" ${s.idx===0?"disabled":""}>← 前へ</button>
      <span class="small muted">選択 <kbd>A</kbd>〜<kbd>${LET[it.q.c.length-1]}</kbd> または <kbd>1</kbd>〜<kbd>${it.q.c.length}</kbd>・次へ <kbd>Enter</kbd>・未解答 ${n-answered}問</span>
      ${s.idx<n-1?`<button class="btn primary" data-act="s-next">次へ →</button>`:`<button class="btn primary" data-act="s-finish">終了して採点</button>`}
    </div>`;
  if(sameUnit){ const b=$(".s-body",root), st=$(".stim",root); if(b) b.scrollTop=keepBody; if(st) st.scrollTop=keepStim; }
  updateTimer();
  if(isListen(it.u.part) && it.u.audio && !sameUnit && AUD.availableFor(it.u) && !(s.played[it.u.id]>=1)) startPre(it.u);
  s._lastUid=it.u.id;
}
function startPre(u){
  const sec=+((S.profile.preview||{})[u.part]||0);
  if(sec>0){ SES.pre={uid:u.id,end:performance.now()+sec*1000}; onAudioChange(); }
  else playUnit(u);
}
function playUnit(u){
  if(!u.audio) return;
  if(SES.pre){ SES.pre=null; }
  if(AUD.playing===u.id){ if(!SES.strict) AUD.stop(); return; }
  if(SES.strict && (SES.played[u.id]||0)>=1) return;
  SES.played[u.id]=(SES.played[u.id]||0)+1; SES.needTap=null;
  const ses=SES;
  AUD.play(u.audio,u.id,null,AUD.hasPiper(u)?u.piper:null).then(r=>{
    if(r==="blocked"&&SES===ses){ ses.played[u.id]=Math.max(0,(ses.played[u.id]||1)-1); ses.needTap=u.id; onAudioChange(); }
  });
}
function choose(k){
  const it=SES.items[SES.idx]; if(k>=it.ord.length) return;
  it.choice=it.ord[k];
  if(SES.readLimit&&it.u.part>=5&&SES.readStart!=null) it.ot=(SES.activeMs-SES.readStart)>SES.readLimit*1000;
  $$(".choice",$("#session")).forEach((b,i)=>b.setAttribute("aria-checked",String(i===k)));
  const answered=SES.items.filter(x=>x.choice!=null).length;
  const bar=$(".s-prog i"); if(bar) bar.style.width=(answered/SES.items.length*100)+"%";
}
function go(d){
  const ni=SES.idx+d; if(ni<0||ni>=SES.items.length) return;
  const cur=SES.items[SES.idx].u, nx=SES.items[ni].u;
  if(cur.id!==nx.id){ AUD.stop(); SES.pre=null; }
  SES.idx=ni; renderSession();
}
function exitSession(){
  AUD.stop(); clearInterval(tickTimer); SES=null;
  const root=$("#session"); root.hidden=true; root.innerHTML=""; document.body.style.overflow="";
  render();
}

/* ============================================================
   採点
   ============================================================ */
const IV=[1,3,7,14,30];
function srsUpdate(qid, ok, cause){
  const t=today(); let s=S.srs[qid];
  if(!ok){ s=s||{box:0,wrong:0,right:0,added:t}; s.box=0; s.wrong++; s.due=addDays(t,1); s.last=t; s.cause=cause; s.mastered=false; S.srs[qid]=s; return "added"; }
  if(s){ s.right++; s.box=Math.min(s.box+1,5); s.last=t; if(s.box>=5){ s.mastered=true; s.due=addDays(t,60); return "mastered"; } s.due=addDays(t,IV[s.box]); return "up"; }
  return null;
}
function evidenceHit(it){
  if(it.u.part!==7||!it.q.ev||!it.marks.length) return null;
  const txt=k=>{ const m=k.match(/^d(\d+)-(\w)(\d*)$/); if(!m) return ""; const d=it.u.docs[+m[1]];
    if(m[2]==="c") return d.lines[+m[3]][2]; if(m[2]==="r") return d.rows[+m[3]].join(" "); if(m[2]==="n") return d.note||"";
    let si=0, found=""; d.body.split(/\n\n/).forEach(p=>p.split("\n").forEach(line=>sentences(line).forEach(s=>{ if(si++===+m[3]) found=s; }))); return found; };
  return it.marks.some(k=>txt(k).includes(it.q.ev));
}
function grade(){
  const s=SES; s.done=true; AUD.stop(); clearInterval(tickTimer);
  const t=today(), rec=dayRec(t), mins=Math.max(1,Math.round(s.activeMs/60000));
  const notes={added:0,up:0,mastered:0,focus:[],cleared:[]};
  s.results=s.items.map(it=>{
    const ok=it.choice===it.q.a;
    const cause=ok?null:autoCause(it);
    const ev=evidenceHit(it);
    const att={ts:Date.now(),qid:it.q.id,uid:it.u.id,part:it.u.part,tags:it.q.tags,diff:it.u.diff,ok,ch:it.choice,ms:Math.round(it.ms),d:t,mode:s.mode,cause,ev,ot:it.ot,sid:s.id,src:it.u.src};
    S.attempts.push(att); S.seen[it.q.id]=t;
    const r=srsUpdate(it.q.id,ok,cause); if(r) notes[r]++;
    if(s.mode==="similar"&&it.simTag){
      if(!ok){ const f=S.focus[it.simTag]||{since:t,count:0}; f.count++; f.last=t; S.focus[it.simTag]=f; if(!notes.focus.includes(it.simTag)) notes.focus.push(it.simTag); }
    }
    return att;
  });
  // 重点項目の解除：直近5回の正答率80%以上
  for(const tag of Object.keys(S.focus)){ const r=S.attempts.filter(a=>a.tags[0]===tag).slice(-5); if(r.length>=5&&acc(r).acc>=0.8){ delete S.focus[tag]; notes.cleared.push(tag); } }
  if(S.attempts.length>8000) S.attempts=S.attempts.slice(-8000);
  const c=s.results.filter(a=>a.ok).length;
  rec.min+=mins; rec.q+=s.results.length; rec.c+=c;
  if(s.taskId){ rec.done[s.taskId]=true; }
  S.sessions.push({id:s.id,d:t,mode:s.mode,title:s.title,n:s.results.length,c,min:mins,task:s.taskId});
  if(S.sessions.length>600) S.sessions=S.sessions.slice(-600);
  if(s.results.some(a=>a.part>0)){
    const e=estimate();
    if(e.total!=null){ const last=S.scores[S.scores.length-1]; const row={d:t,L:e.L,R:e.R,T:e.total,src:s.mode==="diag"?"診断":"演習",at:Date.now()}; if(last&&last.d===t&&last.src==="演習"&&s.mode!=="diag") S.scores[S.scores.length-1]=row; else S.scores.push(row); }
  }
  if(s.mode==="diag"){ S.diag=buildDiag(s); S.diag.form=s.form||"A"; S.diagHist.push(S.diag); if(S.diagHist.length>30) S.diagHist=S.diagHist.slice(-30); if(!Object.keys(rec.done).length) rec.plan=null; }
  s.notes=notes;
  save(true);
  renderResults();
}
function autoCause(it){
  const u=it.u, part=u.part, ms=it.ms, tgt=targetSec(u)*1000;
  if(it.choice==null||it.ot) return "time";
  if(part>=5&&ms<4000) return "careless";
  if(part===7&&ms>tgt*1.6) return "speed";
  if((part===5||part===6)&&ms>tgt*2) return "time";
  const tag=it.q.tags[0], ar=tagArea(tag);
  if(isListen(part)) return (tag==="L-inference"||tag==="L-indirect")?"context":"listening";
  if(tag==="R-notTrue") return "misread";
  if(ar==="grammar") return "grammar";
  if(ar==="vocab") return "vocab";
  return "context";
}

/* ============================================================
   診断レポート
   ============================================================ */
function buildDiag(s){
  const R=s.results, items=s.items;
  const parts={}, areas={}, diffs={}, tags={};
  R.forEach((a,i)=>{
    (parts[a.part]=parts[a.part]||{n:0,c:0}).n++; if(a.ok)parts[a.part].c++;
    const ar=tagArea(a.tags[0]); (areas[ar]=areas[ar]||{n:0,c:0}).n++; if(a.ok)areas[ar].c++;
    (diffs[a.diff]=diffs[a.diff]||{n:0,c:0}).n++; if(a.ok)diffs[a.diff].c++;
    const tg=a.tags[0]; (tags[tg]=tags[tg]||{n:0,c:0}).n++; if(a.ok)tags[tg].c++;
  });
  const rd=R.filter(a=>a.part>=5);
  const avg=p=>{ const x=R.filter(a=>a.part===p); return x.length?Math.round(x.reduce((s,a)=>s+a.ms,0)/x.length/1000):null; };
  const time={p5:avg(5),p6:avg(6),p7:avg(7),overTarget:rd.filter((a,i)=>a.ms>targetSec(getItem(a.qid).u)*1000).length,
    unanswered:R.filter(a=>a.ch==null).length, overtime:R.filter(a=>a.ot).length, lostTime:R.filter(a=>!a.ok&&(a.ch==null||a.ot)).length,
    readingMin:Math.round(rd.reduce((s,a)=>s+a.ms,0)/60000*10)/10};
  const e=estimate(R);
  const tl=Object.entries(tags).map(([t,v])=>({t,...v,acc:v.c/v.n}));
  return {date:today(),n:R.length,c:R.filter(a=>a.ok).length,parts,areas,diffs,time,est:e,
    weak:tl.filter(x=>x.acc<0.67).sort((a,b)=>a.acc-b.acc).map(x=>x.t),
    strong:tl.filter(x=>x.acc===1&&x.n>=2).map(x=>x.t)};
}
function diagAdvice(d){
  const out=[];
  const ar=Object.entries(d.areas).map(([k,v])=>({k,acc:v.c/v.n})).sort((a,b)=>a.acc-b.acc);
  if(ar.length) out.push(`最優先は<b>${AREAS[ar[0].k].label}</b>（正答率 ${Math.round(ar[0].acc*100)}%）。毎日のプランでこの分野の時間を増やします。`);
  if(d.weak.length) out.push(`苦手分野：${d.weak.slice(0,4).map(t=>`<b>${esc(tagLabel(t))}</b>`).join("、")}。演習ではこれらの分野を優先して出題します。`);
  if(d.time.lostTime>0||d.time.overtime>0) out.push(`時間不足による失点が ${d.time.lostTime}問あります。Part 5 を1問20秒以内で解く練習から始め、Part 7 の時間を確保してください。`);
  else if(d.time.p5!=null&&d.time.p5>25) out.push(`Part 5 の平均解答時間が ${d.time.p5}秒です。目安の20秒に近づけると、Part 7 に使える時間が増えます。`);
  const d3=d.diffs[3]; if(d3&&d3.n>=3&&d3.c/d3.n<0.6) out.push(`難問（900点レベル）の正答率が ${pct(d3.c,d3.n)}% です。上級文法（仮定法現在・相関接続詞の一致・分詞構文）と上級語彙を重点的に練習します。`);
  if(d.est.total!=null){ const gap=(S.profile.target||900)-d.est.total; out.push(gap>0?`目標まで約 ${gap}点。正答率でいうと、あと約${Math.max(1,Math.round(gap/5))}問（全200問中）を上積みする計算です。`:`推定スコアは目標水準に達しています。難問と時間配分で取りこぼしを減らし、安定させましょう。`); }
  return out;
}
/* ============================================================
   採点結果・解説
   ============================================================ */
function previewText(it){
  const u=it.u,q=it.q;
  if(u.src==="official") return q.q;
  if(u.part===0) return q.q;
  if(u.part===1) return "写真："+u.scene;
  if(u.part===2) return u.audio[0].t;
  if(u.part===6) return `空所 ${q.blank}（${(u.docs[0].title||u.docs[0].head?.find(h=>h[0]==="Subject")?.[1]||"")}）`;
  return q.q;
}
function scriptHTML(u, keyLine, only){
  const missed=new Set(S.missed[u.id]||[]);
  return `<div class="stack"><div class="row between"><b class="small">スクリプトと日本語訳</b>
    ${AUD.availableFor(u)?`<button class="btn sm" data-act="playall" data-uid="${esc(u.id)}" data-pl="${esc(u.id)}" aria-label="再生">${ICON.play}</button>`:""}</div>
    <div class="script">${u.audio.map((l,i)=>only&&!only.includes(i)?"":`<div class="sl${i===keyLine?" key":""}${missed.has(i)?" missed":""}">
      <span class="sp">${l.sp==="N"?"":l.sp.replace("W2","W")}</span>
      <div><div class="en">${esc(l.t)}</div>${u.ja&&u.ja[i]?`<div class="ja">${esc(u.ja[i])}</div>`:""}</div>
      <div class="row" style="gap:4px;flex-wrap:nowrap">
        ${AUD.availableFor(u)?`<button class="btn sm ghost" data-act="playline" data-uid="${esc(u.id)}" data-line="${i}" data-pl="${esc(u.id)}:${i}" aria-label="この行を再生">${ICON.play}</button>`:""}
        <button class="btn sm ghost" data-act="miss" data-uid="${esc(u.id)}" data-line="${i}" title="聞き取れなかった行に印をつける">${missed.has(i)?"✓ 聞き取れず":"聞き取れず"}</button>
      </div></div>`).join("")}</div>
    <div class="small muted">緑の線は正解の根拠となる行です。聞き取れなかった行に印をつけると、復習ページにまとめて表示されます。</div></div>`;
}
function explainHTML(it, a, idx){
  const u=it.u,q=it.q,ex=q.ex||{};
  if(u.src==="official") return `<div class="banner"><p>${esc(q.q)}：正解は <b>${LET[q.a]}</b>${it.choice!=null?`・あなたの解答は <b>${LET[it.choice]}</b>`:""}。本の解説で根拠を確認してください。</p>${(()=>{ const [,ob,ot,on]=u.id.split(":"); return segBtn(ob,+ot,+on); })()}</div>`+(it.choice===q.a?"":`<div class="cause"><div class="row between"><b class="small">間違いの原因</b><select data-act="cause" data-i="${idx}" style="width:auto">${Object.entries(CAUSES).map(([k,v])=>`<option value="${k}" ${a.cause===k?"selected":""}>${v[0]}</option>`).join("")}</select></div><div class="small"><b>対策：</b>${esc(CAUSES[a.cause][2])}</div></div>`);
  let stim="";
  if(u.part===1) stim=(u.img?`<figure class="p1img" style="max-width:420px">${u.img}</figure>`:"")+`<div class="scene"><span class="ic">${ICON.scene}</span><div>${esc(u.scene)}</div></div>`;
  if(isListen(u.part)&&u.audio) stim+=scriptHTML(u, u.part<=2?null:q.line);
  if(u.graphic) stim+=`<div class="gfx"><div class="dt">${esc(u.graphic.title)}</div><div class="tbl-wrap"><table><thead><tr>${u.graphic.head.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${u.graphic.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></div>`;
  if(u.part===6) stim+=docHTML(u,{blank:q.blank});
  if(u.part===7) stim+=`<details><summary class="small" style="cursor:pointer">本文を表示（黄色＝あなたの印、下線＝根拠）</summary><div style="margin-top:10px">${docHTML(u,{marks:it.marks,ev:q.ev,showEv:true})}</div></details>`;
  const qt = u.part===5? `<div class="qtext" style="font-size:17px">${esc(q.q)}</div>` : (u.part===3||u.part===4||u.part===7)? `<div class="qtext" style="font-size:16.5px">${esc(q.q)}</div>` : "";
  const ans=`<div class="ans-list">${it.ord.map((oi,k)=>{ const isA=oi===q.a, mine=oi===it.choice;
    return `<div class="ans ${isA?"ok":mine?"ng":""}"><span class="k">${LET[k]}</span><div><div class="ct">${esc(q.c[oi])} ${isA?'<span class="chip good">正解</span>':""} ${mine&&!isA?'<span class="chip bad">あなたの解答</span>':""}${mine&&isA?'<span class="chip good">あなたの解答</span>':""}</div>${ex.why&&ex.why[oi]?`<div class="why">${esc(ex.why[oi])}</div>`:""}</div></div>`; }).join("")}
    ${it.choice==null?'<div class="small" style="color:var(--bad)">未解答</div>':""}</div>`;
  const tgt=targetSec(u);
  const evTxt = a.ev===true?'<span class="chip good">根拠の文を正しく特定</span>':a.ev===false?'<span class="chip warn">印をつけた文は根拠と異なります</span>':"";
  const dl=`<dl class="exp">
    ${ex.basis?`<dt>正解の根拠</dt><dd>${esc(ex.basis)}</dd>`:""}
    ${ex.gram?`<dt>文法解説</dt><dd>${esc(ex.gram)}</dd>`:""}
    ${ex.vocab&&ex.vocab.length?`<dt>重要語彙</dt><dd class="voc">${ex.vocab.map(v=>`<span><b>${esc(v[0])}</b>${esc(v[1])}</span>`).join("")}</dd>`:""}
    ${ex.pat?`<dt>出題パターン</dt><dd>${esc(ex.pat)}</dd>`:""}
    ${ex.tip?`<dt>次回のポイント</dt><dd>${esc(ex.tip)}</dd>`:""}
    <dt>解答時間</dt><dd class="num">${(a.ms/1000).toFixed(1)}秒${tgt?`（目安 ${tgt}秒）`:""} ${evTxt}</dd>
    <dt>出典</dt><dd>${esc(srcLabel(u))}・${esc(tagLabel(q.tags[0]))}</dd></dl>`;
  const cause = a.ok?"" : `<div class="cause"><div class="row between"><b class="small">間違いの原因</b>
      <select data-act="cause" data-i="${idx}" style="width:auto">${Object.entries(CAUSES).map(([k,v])=>`<option value="${k}" ${a.cause===k?"selected":""}>${v[0]}</option>`).join("")}</select></div>
      <div class="small">${esc(CAUSES[a.cause][1])}</div><div class="small"><b>対策：</b>${esc(CAUSES[a.cause][2])}</div>
      <div class="small muted">原因は解答時間と問題の分野から自動で推定しています。違う場合は選び直してください。</div></div>`;
  return `${stim}${qt}${ans}${dl}${cause}`;
}
function reviewList(items, results, filter){
  return items.map((it,i)=>{ const a=results[i]; if(filter==="wrong"&&a.ok) return "";
    return `<details class="rv" ${!a.ok?"open":""}><summary><span class="mk" style="background:${a.ok?"var(--good)":"var(--bad)"}">${a.ok?"✓":"✕"}</span><span class="num small muted">Q${i+1}</span><span class="q">${esc(previewText(it))}</span><span class="small muted">${esc(PARTS[it.u.part].short)}</span></summary><div class="rv-body">${explainHTML(it,a,i)}</div></details>`; }).join("");
}
function renderResults(){
  const s=SES, root=$("#session"), R=s.results, n=R.length, c=R.filter(a=>a.ok).length;
  const mins=Math.max(1,Math.round(s.activeMs/60000));
  const byPart={}; R.forEach(a=>{ const o=byPart[a.part]||(byPart[a.part]={n:0,c:0}); o.n++; if(a.ok)o.c++; });
  const evs=R.filter(a=>a.ev!=null);
  const wrongIds=R.filter(a=>!a.ok).map(a=>a.qid);
  const excl=new Set(R.map(a=>a.qid)); let simCount=0; const noSimTags=new Set();
  for(const id of wrongIds){ const f=findSimilar(id,excl); if(f){ simCount++; excl.add(f.q.id); } else { const it=getItem(id); if(it&&it.q.tags[0]!=="V-drill") noSimTags.add(it.q.tags[0]); } }
  const nt=s.notes;
  const plan=s.taskId?todayPlan():null, rec=dayRec();
  const doneN=plan?plan.tasks.filter(t=>rec.done[t.id]).length:0;
  const nextTask=plan?plan.tasks.find(t=>!rec.done[t.id]):null;
  const msgs=[];
  if(nt.added) msgs.push(`間違えた ${nt.added}問を復習リストに追加しました（明日から再出題）。`);
  if(nt.up) msgs.push(`復習中の問題を ${nt.up}問正解し、次の復習までの間隔を延ばしました。`);
  if(nt.mastered) msgs.push(`${nt.mastered}問が定着しました（復習リストから外れます）。`);
  if(nt.focus.length) msgs.push(`類題でも間違えたため、<b>${nt.focus.map(t=>esc(tagLabel(t))).join("、")}</b> を重点学習項目に登録しました。`);
  if(nt.cleared.length) msgs.push(`<b>${nt.cleared.map(t=>esc(tagLabel(t))).join("、")}</b> は直近の正答率が80%以上になったため、重点学習項目から外しました。`);
  root.innerHTML=`<div class="s-top"><div class="s-title">採点結果：${esc(s.title)}</div><div style="flex:1"></div><button class="btn sm primary" data-act="s-close">閉じる</button></div>
  <div class="s-body"><div class="s-inner" style="max-width:920px;display:flex;flex-direction:column;gap:18px">
    <div class="card"><div class="grid g4">
      <div class="kpi"><span class="lab">正答</span><span class="val">${c}<small>/ ${n}</small></span><span class="sub">${pct(c,n)}%</span></div>
      <div class="kpi"><span class="lab">学習時間</span><span class="val">${mins}<small>分</small></span><span class="sub">平均 ${(R.reduce((x,a)=>x+a.ms,0)/n/1000).toFixed(1)}秒／問</span></div>
      <div class="kpi"><span class="lab">Part別</span><div class="row" style="gap:6px">${Object.entries(byPart).map(([p,o])=>`<span class="chip ${o.c===o.n?"good":o.c/o.n<0.6?"bad":""}">${esc(PARTS[p].short)} ${o.c}/${o.n}</span>`).join("")}</div></div>
      <div class="kpi"><span class="lab">根拠の特定</span><span class="val">${evs.length?pct(evs.filter(a=>a.ev).length,evs.length)+"<small>%</small>":"—"}</span><span class="sub">${evs.length?`${evs.length}問で印あり`:"Part 7 で文に印をつけると判定"}</span></div>
    </div></div>
    ${msgs.length?`<div class="banner info"><p>${msgs.join("<br>")}</p></div>`:""}
    ${s.mode==="diag"&&S.diag?diagReportHTML(S.diag,true):""}
    ${plan?`<div class="banner"><p>今日のプラン：${doneN} / ${plan.tasks.length} タスク完了${doneN===plan.tasks.length?"。今日の学習はすべて完了です。":""}</p>${nextTask?`<button class="btn primary" data-act="task" data-id="${nextTask.id}">次のタスク：${esc(nextTask.title)}</button>`:`<button class="btn primary" data-act="s-close-to" data-to="plan">今日の成果を見る</button>`}</div>`:""}
    <div class="row">
      ${simCount?`<button class="btn primary" data-act="similar">間違えた問題の類題に挑戦（${simCount}問）</button>`:""}
      ${wrongIds.length&&!simCount?`<span class="small muted">収録問題に未出題の類題がありません。</span>`:""}
      ${noSimTags.size&&SAMPLE?`<button class="btn" data-act="ai-from" data-tags="${[...noSimTags].join(",")}">AIで類題を作る（${[...noSimTags].map(tagLabel).join("・")}）</button>`:""}
      <span style="flex:1"></span>
      <div class="seg" role="group" aria-label="表示"><button data-act="rfilter" data-f="all" aria-pressed="${s.filter==="all"}">すべて</button><button data-act="rfilter" data-f="wrong" aria-pressed="${s.filter==="wrong"}">不正解のみ（${wrongIds.length}）</button></div>
    </div>
    <div id="rvlist">${reviewList(s.items,R,s.filter)}</div>
  </div></div>`;
  root.hidden=false;
}
function startSimilar(fromIds){
  const excl=new Set(fromIds); const items=[];
  for(const id of fromIds){ const f=findSimilar(id,excl); if(!f) continue; excl.add(f.q.id); const it=makeItem(f.u,f.q); it.simTag=f.tag; items.push(it); }
  if(!items.length){ toast("類題が見つかりませんでした。"); return; }
  startSession({mode:"similar",title:"類題演習",items});
}

/* ============================================================
   AI 類題生成（sample 機能が使える場合のみ）
   ============================================================ */
let SAMPLE=null, sampleState="checking", aiCtl=null;
function initSample(){
  if(!(window.claude&&typeof claude.use==="function")){ sampleState="none"; return; }
  claude.use("sample").then(s=>{ SAMPLE=s; sampleState=s?"ready":"none"; if(route()==="practice") render(); }).catch(()=>{ sampleState="none"; });
}
const EXSHAPE=`"ex": {"basis": "正解の根拠（日本語）", "gram": "文法解説（日本語。不要なら空文字）", "vocab": [["英単語","日本語の意味"]], "why": ["選択肢ごとに、正解または不正解になる理由（日本語）"], "pat": "TOEICでの出題パターン（日本語）", "tip": "次回以降に意識すべきポイント（日本語）"}`;
function aiPrompt(tag,n,lvl){
  const area=tagArea(tag), d={1:"TOEIC 600-700 level",2:"TOEIC 750-850 level",3:"TOEIC 900+ level (subtle distractors)"}[lvl];
  const common=`You write ORIGINAL practice questions for the TOEIC Listening & Reading test for a Japanese learner aiming for a score of 900. Do not copy or paraphrase questions from published TOEIC materials. Use natural, business-context American English. Difficulty: ${d}. Skill tested: ${TAGS[tag][2]}.
Quality rules: exactly ONE answer is correct; check each distractor carefully and make sure it cannot also be correct grammatically or by meaning. Explanations must be written in Japanese.
Return ONLY JSON, no commentary.`;
  if(area==="listening") return `${common}
Write ${n} Part 2 question-response items. Each has a spoken question or statement and three spoken responses; exactly one is a natural reply. Use typical TOEIC traps in distractors (repeated words, similar sounds, wrong question type), and use indirect answers where suitable.
JSON array; each element: {"prompt": "spoken question", "c": ["response A","response B","response C"], "a": 0-2, "ja": ["質問の和訳","(A)の和訳","(B)の和訳","(C)の和訳"], ${EXSHAPE}} with "why" having 3 entries.`;
  if(area==="reading") return `${common}
Write ONE Part 7 single passage (an e-mail, notice, article, or advertisement of 130-180 words) and ${n} questions about it, including at least one question that tests: ${TAGS[tag][2]}. For each question add "ev": a short phrase copied EXACTLY, word for word, from the passage that proves the answer.
JSON object: {"type": "email" or "text", "title": "heading or empty string", "head": [["From","..."],["To","..."],["Subject","..."]] or [], "body": "paragraphs separated by \\n\\n", "qs": [{"q": "question", "c": ["","","",""], "a": 0-3, "ev": "exact phrase", ${EXSHAPE}}]}`;
  return `${common}
Write ${n} Part 5 incomplete-sentence questions. Each sentence is 14-30 words with one blank written as "-------" and 4 answer choices.
JSON array; each element: {"q": "sentence with -------", "c": ["","","",""], "a": 0-3, ${EXSHAPE}} with "why" having 4 entries.`;
}
function cleanEx(ex,k){
  ex=ex&&typeof ex==="object"?ex:{};
  const why=Array.isArray(ex.why)?ex.why.slice(0,k).map(String):[]; while(why.length<k) why.push("");
  return {basis:String(ex.basis||""),gram:String(ex.gram||""),vocab:Array.isArray(ex.vocab)?ex.vocab.filter(v=>Array.isArray(v)&&v.length>=2).slice(0,6).map(v=>[String(v[0]),String(v[1])]):[],why,pat:String(ex.pat||""),tip:String(ex.tip||"")};
}
function okChoices(c,k,a){ return Array.isArray(c)&&c.length===k&&c.every(x=>typeof x==="string"&&x.trim())&&new Set(c.map(x=>x.trim().toLowerCase())).size===k&&Number.isInteger(a)&&a>=0&&a<k; }
async function generateAI(tag,n,statusEl){
  if(!SAMPLE) throw {code:"none"};
  const area=tagArea(tag), part=area==="listening"?2:area==="reading"?7:5;
  const lvl=partLevel(part), stamp=Date.now().toString(36);
  aiCtl=new AbortController();
  const data=await SAMPLE.json(aiPrompt(tag,n,lvl),{signal:aiCtl.signal,cache:false,onText:({text})=>{ if(statusEl) statusEl.textContent=`生成中…（${text.length}文字受信）`; }});
  const units=[];
  if(part===5){
    (Array.isArray(data)?data:[]).forEach((x,i)=>{ if(!x||typeof x.q!=="string"||!/-{4,}/.test(x.q)||!okChoices(x.c,4,x.a)) return;
      units.push({id:`ai-${stamp}-${i}`,part:5,diff:lvl,gen:{tag,d:today()},qs:[{id:`ai-${stamp}-${i}q`,tags:[tag],q:x.q,c:x.c,a:x.a,ex:cleanEx(x.ex,4)}]}); });
  }else if(part===2){
    (Array.isArray(data)?data:[]).forEach((x,i)=>{ if(!x||typeof x.prompt!=="string"||!okChoices(x.c,3,x.a)) return;
      units.push({id:`ai-${stamp}-${i}`,part:2,diff:lvl,gen:{tag,d:today()},audio:[{sp:"W",t:x.prompt},...x.c.map((t,k)=>({sp:"M",t:`(${LET[k]}) ${t}`}))],ja:Array.isArray(x.ja)&&x.ja.length===4?x.ja.map(String):null,
        qs:[{id:`ai-${stamp}-${i}q`,tags:[tag],c:x.c,a:x.a,ex:cleanEx(x.ex,3)}]}); });
  }else{
    const x=data||{}; const body=typeof x.body==="string"?x.body:"";
    const qs=(Array.isArray(x.qs)?x.qs:[]).map((q,i)=>{ if(!q||typeof q.q!=="string"||!okChoices(q.c,4,q.a)) return null;
      return {id:`ai-${stamp}-q${i}`,tags:[i===0?tag:(TAGS[q.tag]?q.tag:"R-detail")],q:q.q,c:q.c,a:q.a,ev:(typeof q.ev==="string"&&q.ev.length>3&&body.includes(q.ev))?q.ev:undefined,ex:cleanEx(q.ex,4)}; }).filter(Boolean);
    if(body.length>200&&qs.length) units.push({id:`ai-${stamp}`,part:7,diff:lvl,gen:{tag,d:today()},docs:[{type:x.type==="email"?"email":"text",title:typeof x.title==="string"?x.title:"",head:Array.isArray(x.head)?x.head.filter(h=>Array.isArray(h)&&h.length===2).map(h=>[String(h[0]),String(h[1])]):[],body}],qs});
  }
  if(!units.length) throw {code:"invalid"};
  S.ai.push(...units); if(S.ai.length>300) S.ai=S.ai.slice(-300);
  save(true); reindex();
  return units;
}
function aiErrorText(e){
  const c=e&&e.code;
  return ({none:"この環境ではAI生成を利用できません。収録問題から出題します。",not_granted:"Claudeの利用が許可されませんでした。収録問題から出題します。",rate_limited:"短時間に生成を繰り返したため制限されました。少し待ってから再度お試しください。",cancelled:"生成を中止しました。",invalid:"生成された問題が形式チェックを通りませんでした（選択肢の重複や正解番号の不備）。もう一度お試しください。",invalid_json:"生成結果を読み取れませんでした。もう一度お試しください。"})[c]||"生成に失敗しました。時間をおいて再度お試しください。";
}
/* ============================================================
   グラフ（SVG）
   ============================================================ */
function niceTicks(min,max,n=4){ const step=(max-min)/n; return [...Array(n+1)].map((_,i)=>min+step*i); }
function lineChart(o){
  const W=600,H=o.h||200,L=38,R=40,T=14,B=26, n=o.labels.length;
  if(!n) return `<div class="empty">${o.empty||"まだデータがありません。"}</div>`;
  const min=o.min,max=o.max, x=i=>n===1?L+(W-L-R)/2:L+i*(W-L-R)/(n-1), y=v=>T+(1-(v-min)/(max-min))*(H-T-B);
  let g=niceTicks(min,max).map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L-6}" y="${y(v)+3}" text-anchor="end">${Math.round(v)}${o.unit||""}</text>`).join("");
  const step=Math.max(1,Math.ceil(n/7));
  g+=o.labels.map((l,i)=>(i%step===0||i===n-1)?`<text x="${x(i)}" y="${H-8}" text-anchor="middle">${esc(l)}</text>`:"").join("");
  if(o.target!=null) g+=`<line x1="${L}" x2="${W-R}" y1="${y(o.target)}" y2="${y(o.target)}" stroke="var(--ink)" stroke-opacity=".4" stroke-dasharray="4 4"/><text x="${W-R+4}" y="${y(o.target)+3}" style="fill:var(--ink)">目標</text>`;
  o.series.forEach((s,si)=>{
    const pts=s.vals.map((v,i)=>v==null?null:[x(i),y(v)]).filter(Boolean); if(!pts.length) return;
    const d=pts.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1)).join(" ");
    if(si===0&&pts.length>1) g+=`<path d="${d} L${pts[pts.length-1][0]} ${H-B} L${pts[0][0]} ${H-B} Z" fill="${s.color}" fill-opacity=".08"/>`;
    g+=`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${si===0?2.2:1.6}" stroke-linejoin="round" stroke-linecap="round"/>`;
    const lp=pts[pts.length-1]; g+=`<circle cx="${lp[0]}" cy="${lp[1]}" r="3.5" fill="${s.color}"/>`;
    if(si===0){ const lv=[...s.vals].reverse().find(v=>v!=null); g+=`<text x="${lp[0]+6}" y="${lp[1]-6}" style="fill:${s.color};font-weight:600">${Math.round(lv)}${o.unit||""}</text>`; }
  });
  const leg=o.series.length>1?`<div class="legend">${o.series.map(s=>`<span><i class="dot" style="background:${s.color}"></i>${esc(s.name)}</span>`).join("")}</div>`:"";
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label||"")}">${g}</svg>${leg}</div>`;
}
function barChart(o){
  const W=600,H=o.h||170,L=34,R=10,T=16,B=26,n=o.labels.length;
  const max=Math.max(o.max||0,...o.vals,1), bw=(W-L-R)/n, y=v=>T+(1-v/max)*(H-T-B);
  let g=niceTicks(0,max,3).map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${y(v)+3}" text-anchor="end">${Math.round(v)}</text>`).join("");
  if(o.target) g+=`<line x1="${L}" x2="${W-R}" y1="${y(o.target)}" y2="${y(o.target)}" stroke="var(--ink)" stroke-opacity=".4" stroke-dasharray="4 4"/>`;
  const step=Math.max(1,Math.ceil(n/10));
  o.vals.forEach((v,i)=>{ const x0=L+i*bw+bw*0.2, w=bw*0.6, h=Math.max(v?2:0,(H-T-B)-(y(v)-T));
    g+=`<rect x="${x0}" y="${H-B-h}" width="${w}" height="${h}" rx="3" fill="${o.color}" fill-opacity="${i===n-1?1:.65}"/>`;
    if(v&&n<=14) g+=`<text x="${x0+w/2}" y="${H-B-h-4}" text-anchor="middle">${v}</text>`;
    if(i%step===0||i===n-1) g+=`<text x="${x0+w/2}" y="${H-8}" text-anchor="middle">${esc(o.labels[i])}</text>`; });
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label||"")}">${g}</svg></div>`;
}
function bars(rows,opt={}){
  return `<div class="bars">${rows.map(r=>`<div class="bar"><span>${r.label}</span><div class="track">${r.v!=null?`<div class="fill" style="width:${Math.max(2,r.v)}%;background:${r.color||"var(--accent)"}"></div>`:""}${opt.target?`<i class="tgt" style="left:${opt.target}%"></i>`:""}</div><span class="v">${r.v!=null?r.v+"%":"—"}${r.sub?`<br><span class="muted" style="font-size:11px">${r.sub}</span>`:""}</span></div>`).join("")}</div>`;
}

/* ============================================================
   画面
   ============================================================ */
const ROUTES=[["home","ホーム"],["plan","今日のプラン"],["diagnostic","実力診断"],["practice","演習"],["mock","公式問題集"],["review","復習"],["analysis","弱点分析"],["register","問題登録"],["history","学習履歴"],["prefs","設定"]];
const route=()=>{ const h=(location.hash||"").slice(1); return ROUTES.some(r=>r[0]===h)?h:"home"; };
function navHTML(){
  const due=dueList().length, cur=route();
  return ROUTES.map(([k,l])=>`<a href="#${k}" ${k===cur?'aria-current="page"':""}>${l}${k==="review"&&due?`<span class="cnt">${due}</span>`:""}</a>`).join("");
}
function render(){
  $("#nav").innerHTML=navHTML();
  const v=VIEWS[route()]||VIEWS.home;
  $("#view").innerHTML=`<div class="wrap">${v()}</div>`;
  const ab=$("#audio-status"); if(ab) ab.innerHTML=audioStatusHTML();
  const ss=$("#sync-status"); if(ss) ss.innerHTML=syncBadge();
}
const storageBanner=()=>storageOK?"":`<div class="banner bad"><p><b>この表示環境では学習データを保存できません。</b> ブラウザのサイトデータがブロックされているか、プライベートウィンドウの可能性があります。ページを閉じると記録は消えます。</p></div>`;
const examText=()=>{ const dl=daysLeft(); return dl==null?`試験日：未設定`:dl>=0?`試験日 ${esc(S.profile.examDate)}（残り <b class="num">${dl}</b> 日）`:`試験日 ${esc(S.profile.examDate)}（経過）`; };
function taskRows(plan,compact){
  const rec=dayRec();
  return plan.tasks.map(t=>{ const done=!!rec.done[t.id];
    return `<div class="task${done?" done":""}"><span class="ck">${done?"✓":""}</span>
      <div style="min-width:0"><div class="row" style="gap:8px"><b style="font-weight:500">${esc(t.title)}</b><span class="min">${t.min}分</span>${t.strict?'<span class="chip warn">時間計測強化</span>':""}</div>${compact?"":`<div class="small muted">${esc(t.desc)}</div>`}</div>
      <button class="btn sm ${done?"":"primary"}" data-act="task" data-id="${t.id}">${done?"もう一度":"開始"}</button></div>`; }).join("");
}
function planProgress(plan){ const rec=dayRec(); const tot=plan.tasks.reduce((s,t)=>s+t.min,0), d=plan.tasks.filter(t=>rec.done[t.id]).reduce((s,t)=>s+t.min,0); return Math.round(d/tot*100); }

const VIEWS={
home(){
  const e=estimate(), tgt=S.profile.target||900, plan=todayPlan(), p=planProgress(plan);
  const ps=partStats(60);
  const last7=[...Array(7)].map((_,i)=>addDays(today(),i-6));
  const wk=weakTags().slice(0,5);
  const recentWrong=[]; const seen=new Set();
  for(let i=S.attempts.length-1;i>=0&&recentWrong.length<6;i--){ const a=S.attempts[i]; if(a.ok||seen.has(a.qid)||a.part===0) continue; seen.add(a.qid); const it=getItem(a.qid); if(it) recentWrong.push({a,it}); }
  const sc=S.scores.slice(-20);
  return `<div class="page-head"><div><h1>ホーム</h1><p>${md(today())}・${examText()}</p></div><span id="audio-status"></span></div>
  ${storageBanner()}
  ${!S.diag?`<div class="banner info"><p><b>まずは実力診断から。</b> Part 1〜7の全形式から約30問（約25分）を解き、Part別の実力・推定スコア・苦手分野を判定します。結果に合わせて毎日のプランが自動調整されます。</p><button class="btn primary" data-act="go" data-to="diagnostic">診断テストへ</button></div>`:""}
  <div class="grid g4">
    <div class="card kpi"><span class="lab">推定スコア（参考値）</span><span class="val">${e.total??"—"}<small>/ 990</small></span><span class="sub">${e.total!=null?`L ${e.L}・R ${e.R}`:"L・R各6問以上の解答で算出"}</span></div>
    <div class="card kpi"><span class="lab">目標 ${tgt}点まで</span><span class="val">${e.total!=null?(tgt-e.total>0?tgt-e.total:"達成"):"—"}${e.total!=null&&tgt-e.total>0?"<small>点</small>":""}</span><span class="sub">${examText()}</span></div>
    <div class="card kpi"><span class="lab">連続学習</span><span class="val">${streak()}<small>日</small></span><span class="sub">今日 ${dayRec().min}分 学習</span></div>
    <div class="card kpi"><span class="lab">累計学習時間</span><span class="val">${(totalMin()/60).toFixed(1)}<small>時間</small></span><span class="sub">解答数 ${S.attempts.length}問</span></div>
  </div>
  <div class="grid g2">
    <div class="card"><h2>今日の学習タスク <span class="muted">${esc(plan.phase)}・${plan.tasks.reduce((s,t)=>s+t.min,0)}分</span></h2>
      <div class="row" style="gap:16px;align-items:center;margin-bottom:6px"><div class="ring" style="--p:${p}"><span>${p}%</span></div><div class="small muted" style="flex:1;min-width:0">学習達成率（完了したタスクの時間の割合）。<a href="#plan">プランの詳細</a></div></div>
      ${taskRows(plan,true)}</div>
    <div class="grid g2">
    <div class="card"><h2>推定スコアの推移 <span class="muted">合計・参考値</span></h2>${lineChart({labels:sc.map(x=>md(x.d)),series:[{name:"合計",color:"var(--accent)",vals:sc.map(x=>x.T)}],min:scMin(sc),max:990,target:S.profile.target,label:"推定スコアの推移",h:220})}</div>
    <div class="card"><h2>Listening・Reading <span class="muted">各5〜495点</span></h2>${lineChart({labels:sc.map(x=>md(x.d)),series:[{name:"Listening",color:"var(--c-listen)",vals:sc.map(x=>x.L)},{name:"Reading",color:"var(--c-read)",vals:sc.map(x=>x.R)}],min:0,max:495,target:Math.round((S.profile.target||900)/2),label:"Listening と Reading の推移",h:220})}</div></div>
  <div class="grid g2">
    <div class="card"><h2>Part別正答率 <span class="muted">直近60日・縦線は90%</span></h2>${bars([1,2,3,4,5,6,7].map(k=>({label:PARTS[k].short,v:pct(ps[k].c,ps[k].n),sub:ps[k].n?ps[k].n+"問":"",color:isListen(k)?"var(--c-listen)":"var(--c-read)"})),{target:90})}</div>
    <div class="card"><h2>直近7日間の学習時間 <span class="muted">分・点線は1日の目標</span></h2>${barChart({labels:last7.map(md),vals:last7.map(d=>(S.daily[d]&&S.daily[d].min)||0),color:"var(--accent)",target:S.profile.daily,max:S.profile.daily,label:"直近7日間の学習時間"})}</div>
  </div>
  <div class="grid g2">
    <div class="card"><h2>苦手分野ランキング <a class="small" href="#analysis">分析へ</a></h2>${wk.length?`<div class="list">${wk.map((t,i)=>`<div class="li"><div class="t"><b>${i+1}. ${esc(tagLabel(t.tag))}</b> ${S.focus[t.tag]?'<span class="chip bad">重点</span>':""}<div class="small muted">${AREAS[tagArea(t.tag)].label}・${t.n}問</div></div><span class="num">${Math.round(t.acc*100)}%</span><button class="btn sm" data-act="tagdrill" data-tag="${t.tag}">類題</button></div>`).join("")}</div>`:`<div class="empty">分野ごとに2問以上解くと表示されます。</div>`}</div>
    <div class="card"><h2>最近間違えた問題 <a class="small" href="#review">復習へ</a></h2>${recentWrong.length?`<div class="list">${recentWrong.map(({a,it})=>`<div class="li"><div class="t"><span class="en">${esc(previewText(makeItem(it.u,it.q)))}</span><div class="small muted">${esc(PARTS[a.part].short)}・${esc(tagLabel(a.tags[0]))}・${md(a.d)}${a.cause?"・"+CAUSES[a.cause][0]:""}</div></div><button class="btn sm" data-act="one" data-q="${esc(a.qid)}">解き直す</button></div>`).join("")}</div>`:`<div class="empty">間違えた問題はまだありません。</div>`}</div>
  </div>`;
},
plan(){
  const plan=todayPlan(), rec=dayRec(), al=plan.alloc, tot=Object.values(al).reduce((s,v)=>s+v,0);
  const allDone=plan.tasks.every(t=>rec.done[t.id]);
  const col={vocab:"var(--c-vocab)",grammar:"var(--c-grammar)",listening:"var(--c-listen)",reading:"var(--c-read)",review:"var(--muted)"};
  const nm={vocab:"語彙",grammar:"文法",listening:"Listening",reading:"Reading",review:"復習"};
  const ta=S.attempts.filter(a=>a.d===today());
  const st={}; ta.forEach(a=>{ const ar=tagArea(a.tags[0]); const o=st[ar]||(st[ar]={n:0,c:0}); o.n++; if(a.ok)o.c++; });
  const newRev=Object.values(S.srs).filter(s=>s.added===today()).length;
  const wrongT={}; ta.filter(a=>!a.ok).forEach(a=>{ wrongT[a.tags[0]]=(wrongT[a.tags[0]]||0)+1; });
  const topWrong=Object.entries(wrongT).sort((a,b)=>b[1]-a[1]).slice(0,3);
  return `<div class="page-head"><div><h1>今日のプラン</h1><p>${md(today())}・${examText()}</p></div><span class="chip acc">${esc(plan.phase)}</span></div>
  ${storageBanner()}
  <div class="card"><h2>時間配分 <span class="muted">合計 ${tot}分</span></h2>
    <div style="display:flex;height:14px;border-radius:99px;overflow:hidden;gap:2px">${Object.entries(al).map(([k,v])=>`<div title="${nm[k]} ${v}分" style="flex:${v};background:${col[k]}"></div>`).join("")}</div>
    <div class="legend" style="margin-top:10px">${Object.entries(al).map(([k,v])=>`<span><i class="dot" style="background:${col[k]}"></i>${nm[k]} ${v}分</span>`).join("")}</div>
    <ul class="small muted" style="margin:10px 0 0;padding-left:18px">${plan.notes.map(n=>`<li>${esc(n)}</li>`).join("")}</ul></div>
  <div class="card"><h2>タスク <span class="muted">${plan.tasks.filter(t=>rec.done[t.id]).length} / ${plan.tasks.length} 完了</span></h2>${taskRows(plan,false)}
    <div class="row" style="margin-top:12px"><span class="small muted" style="flex:1">問題は「未出題・久しく解いていない・苦手分野・今の正答率に合う難易度」を優先して日替わりで選んでいます。</span>${Object.keys(rec.done).length?"":`<button class="btn sm" data-act="replan">別の問題で作り直す</button>`}</div></div>
  ${ta.length?`<div class="card"><h2>${allDone?"今日の成果":"今日の途中経過"} <span class="muted">${rec.min}分・${ta.length}問</span></h2>
    <div class="grid g3" style="margin-bottom:14px">
      <div class="kpi"><span class="lab">正答率</span><span class="val">${pct(ta.filter(a=>a.ok).length,ta.length)}<small>%</small></span></div>
      <div class="kpi"><span class="lab">復習リストに追加</span><span class="val">${newRev}<small>問</small></span></div>
      <div class="kpi"><span class="lab">達成率</span><span class="val">${planProgress(plan)}<small>%</small></span></div></div>
    ${bars(Object.entries(st).map(([k,o])=>({label:AREAS[k].label,v:pct(o.c,o.n),sub:o.n+"問",color:AREAS[k].color})))}
    ${topWrong.length?`<p class="small" style="margin-top:12px">今日多く間違えた分野：${topWrong.map(([t,n])=>`<b>${esc(tagLabel(t))}</b>（${n}問）`).join("、")}。明日のプランで優先して出題されます。</p>`:`<p class="small" style="margin-top:12px">今日は間違いなし。明日は難易度が一段上がります。</p>`}
  </div>`:""}`;
},
diagnostic(){
  const d=S.diag, H=S.diagHist||[], nx=nextDiagForm();
  const partsOf=f=>{ const c={}; DIAG_FORMS[f].forEach(id=>{ const u=UNITS.find(x=>x.id===id); if(u) c[u.part]=(c[u.part]||0)+u.qs.length; }); return c; };
  const forms=Object.keys(DIAG_FORMS);
  const hs=H.filter(x=>x.est&&x.est.total!=null);
  return `<div class="page-head"><div><h1>実力診断</h1><p>問題が重ならないA・B・Cの3セットがあり、何回でも受けられます。Listening は音声1回のみ（先読み時間あり）、Reading は12分の制限時間で解きます。</p></div></div>
  ${storageBanner()}
  <div class="card"><h2>診断を受ける <span class="muted">おすすめ：${nx}セット（いちばん長く受けていないセット）</span></h2>
    <div class="grid g3">${forms.map(f=>{ const taken=H.filter(x=>(x.form||"A")===f), last=taken[taken.length-1], pc=partsOf(f);
      return `<div class="card" style="box-shadow:none;${f===nx?"border-color:var(--accent)":""}">
        <div class="row between"><b style="font-size:17px">${f}セット</b>${f===nx?'<span class="chip acc">おすすめ</span>':""}</div>
        <div class="small muted num" style="margin:4px 0 8px">${diagCount(f)}問（${[1,2,3,4,5,6,7].map(p=>`P${p}:${pc[p]||0}`).join(" ")}）</div>
        <div class="small">${last?`受験 ${taken.length}回・前回 ${md(last.date)}（${last.c}/${last.n}・推定 ${last.est.total??"—"}）`:"未受験"}</div>
        ${taken.length?`<div class="small muted">受験済み：同じ問題をもう一度解くため、結果は参考程度です。</div>`:""}
        <button class="btn ${f===nx?"primary":""}" style="margin-top:10px;width:100%" data-act="start-diag" data-form="${f}">${f}セットで診断</button></div>`; }).join("")}</div>
    <ul class="small" style="padding-left:18px;margin:14px 0 0">
      <li>評価項目：Part別正答率、問題ごとの解答時間、文法・語彙・読解・リスニングの能力、難易度別の正答率、時間不足による失点。</li>
      <li>解答中は正解を表示しません。終了後にまとめて採点・解説します。結果に合わせて毎日のプランの配分が変わります。</li>
      <li>月に1回程度、前回と違うセットで受けると伸びを確認しやすくなります。</li>
    </ul>
    <div class="row" style="margin-top:12px"><button class="btn" data-act="test-audio">音声テスト</button></div></div>
  ${H.length?`<div class="card"><h2>診断の履歴 <span class="muted">${H.length}回</span></h2>
    ${hs.length>=2?lineChart({labels:hs.map(x=>md(x.date)+" "+(x.form||"A")),series:[{name:"推定スコア",color:"var(--accent)",vals:hs.map(x=>x.est.total)}],min:scMin(hs.map(x=>({T:x.est.total}))),max:990,target:S.profile.target,label:"診断ごとの推定スコア"}):""}
    <div class="tbl-wrap"><table><thead><tr><th>日付</th><th>セット</th><th class="n">正答</th><th class="n">L</th><th class="n">R</th><th class="n">推定</th><th class="n">前回比</th><th class="n">時間不足</th></tr></thead><tbody>${H.map((x,i)=>{ const pv=H[i-1]; const df=pv&&pv.est.total!=null&&x.est.total!=null?x.est.total-pv.est.total:null;
      return `<tr><td class="num">${md(x.date)}</td><td>${x.form||"A"}</td><td class="n">${x.c}/${x.n}</td><td class="n">${x.est.L??"—"}</td><td class="n">${x.est.R??"—"}</td><td class="n">${x.est.total??"—"}</td><td class="n" style="color:${df>0?"var(--good)":df<0?"var(--bad)":"inherit"}">${df==null?"—":(df>0?"+":"")+df}</td><td class="n">${x.time?x.time.lostTime:"—"}</td></tr>`; }).reverse().join("")}</tbody></table></div></div>`:""}
  ${d?diagReportHTML(d,false):""}`;
},
practice(){
  const P=PR; const counts={}; for(let p=1;p<=7;p++) counts[p]=UNITS.filter(u=>u.part===p).reduce((s,u)=>s+u.qs.length,0); counts[0]=BANK.vocab.length;
  const ps=partStats(); const area=P.part===0?"vocab":isListen(P.part)?"listening":null;
  const tagOpts=Object.keys(TAGS).filter(t=>t!=="V-drill"&&UNITS.some(u=>u.part===P.part&&u.qs.some(q=>q.tags.includes(t))));
  const nAI=S.ai.reduce((s,u)=>s+u.qs.length,0);
  const aiTags=Object.keys(TAGS).filter(t=>t!=="V-drill"&&t!=="L-photo"&&t!=="L-graphic"&&!t.startsWith("X-"));
  return `<div class="page-head"><div><h1>演習</h1><p>Part・分野・難易度を選んで演習します。正答率に応じて出題の難易度を自動で調整します。</p></div><span id="audio-status"></span></div>
  <div class="grid g4">${[1,2,3,4,5,6,7,0].map(p=>`<button class="card" data-act="ppart" data-p="${p}" style="text-align:left;cursor:pointer;${P.part===p?"border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)":""}">
    <div class="small muted">${isListen(p)?"Listening":p===0?"Vocabulary":"Reading"}</div><div style="font-weight:600">${esc(PARTS[p].name)}</div>
    <div class="small muted num">${counts[p]}${p===0?"語":"問"}・正答率 ${ps[p].n?pct(ps[p].c,ps[p].n)+"%":"—"}</div></button>`).join("")}</div>
  <div class="card"><h2>${esc(PARTS[P.part].name)} の設定</h2>
    <div class="grid g4">
      <label class="fld">問題数<div class="seg">${[5,10,20].map(n=>`<button data-act="pset" data-k="n" data-v="${n}" aria-pressed="${P.n===n}">${n}</button>`).join("")}</div></label>
      ${P.part?`<label class="fld">難易度<div class="seg">${[[0,"自動"],[1,"基礎"],[2,"標準"],[3,"900+"]].map(([v,l])=>`<button data-act="pset" data-k="diff" data-v="${v}" aria-pressed="${P.diff===v}">${l}</button>`).join("")}</div></label>
      <label class="fld" for="p-tag">分野<select id="p-tag" data-act="ptag"><option value="">すべて</option>${tagOpts.map(t=>`<option value="${t}" ${P.tag===t?"selected":""}>${esc(tagLabel(t))}</option>`).join("")}</select></label>
      <label class="fld" for="p-src">出典<select id="p-src" data-act="psrc">${[["all","すべて"],["bank","収録問題"],["custom","登録した問題"],["ai","AI生成"]].map(([v,l])=>`<option value="${v}" ${P.src===v?"selected":""}>${l}</option>`).join("")}</select></label>`:""}
    </div>
    ${P.part>=5?`<label class="row small" style="margin-top:12px"><input type="checkbox" id="p-tight" data-act="ptight" ${P.tight?"checked":""}> 時間計測を厳しくする（目安時間を10%短縮）</label>`:""}
    <div class="row" style="margin-top:14px"><button class="btn primary lg" data-act="pstart">演習を始める</button><span class="small muted">現在の出題レベル：${P.part?["","基礎","標準","900+"][P.diff||partLevel(P.part)]:"—"}</span></div></div>
  <div class="card"><h2>AIで新しい問題を作る <span class="muted">${nAI}問 生成済み</span></h2>
    ${sampleState==="ready"?`<p class="small muted" style="margin-bottom:12px">Claude が分野に合わせた新しい問題を作成します（リスニング系はPart 2、文法・語彙はPart 5、読解はPart 7形式）。作成した問題は形式チェック（選択肢4つ・重複なし・正解番号）を通過したものだけを保存し、「AI生成」と表示します。初回はClaudeの利用許可を求められ、あなたのClaude利用枠を使います。</p>
      <div class="grid g4"><label class="fld" for="ai-tag">分野<select id="ai-tag">${aiTags.map(t=>`<option value="${t}" ${(weakTags(1)[0]||{}).tag===t?"selected":""}>${esc(AREAS[tagArea(t)].label)}：${esc(tagLabel(t))}</option>`).join("")}</select></label>
      <label class="fld" for="ai-n">問題数<select id="ai-n"><option>3</option><option>5</option></select></label></div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="ai-gen">生成する</button><button class="btn" data-act="ai-stop">中止</button><span class="small muted" id="ai-status"></span></div>
      ${nAI?`<div class="row" style="margin-top:10px"><button class="btn sm" data-act="ai-practice">AI生成問題だけで演習</button></div>`:""}`
    : sampleState==="checking"?`<p class="small muted">AI生成が使えるか確認しています…</p>`
    : `<p class="small">この表示環境ではAIによる問題生成を利用できません。生成機能があるように見せることはせず、<b>収録問題（${UNITS.filter(u=>u.src==="bank").reduce((s,u)=>s+u.qs.length,0)}問）と登録した問題</b>から出題します。問題を増やすには「問題登録」から手持ちの教材を登録してください。</p>`}
  </div>`;
},
review(){
  const due=dueList(), all=Object.entries(S.srs).filter(([id])=>getItem(id)), active=all.filter(([,s])=>!s.mastered), mastered=all.length-active.length;
  const focus=Object.entries(S.focus);
  const missed=Object.entries(S.missed).filter(([u,l])=>l.length&&UNITS.find(x=>x.id===u));
  const stage=b=>["要復習","1回正解","2回正解","3回正解","4回正解","定着"][b];
  return `<div class="page-head"><div><h1>復習</h1><p>間違えた問題は翌日に再出題され、正解するたびに間隔が 3日→7日→14日→30日 と延びます。5回続けて正解すると定着として外れます。</p></div></div>
  <div class="grid g4">
    <div class="card kpi"><span class="lab">今日の復習</span><span class="val">${due.length}<small>問</small></span></div>
    <div class="card kpi"><span class="lab">復習中</span><span class="val">${active.length}<small>問</small></span></div>
    <div class="card kpi"><span class="lab">定着</span><span class="val">${mastered}<small>問</small></span></div>
    <div class="card kpi"><span class="lab">重点学習項目</span><span class="val">${focus.length}<small>分野</small></span></div></div>
  <div class="row"><button class="btn primary lg" data-act="rev-start" ${due.length?"":"disabled"}>今日の復習を始める（${due.length}問）</button>${due.length?"":`<span class="small muted">今日が期限の問題はありません。</span>`}</div>
  <div class="card"><h2>重点学習項目 <span class="muted">類題でも間違えた分野</span></h2>${focus.length?`<div class="list">${focus.map(([t,f])=>{ const s=tagStats(60).find(x=>x.tag===t); return `<div class="li"><div class="t"><b>${esc(tagLabel(t))}</b><div class="small muted">${AREAS[tagArea(t)].label}・${md(f.since)} 登録・類題ミス ${f.count}回・直近正答率 ${s?Math.round(s.acc*100)+"%":"—"}</div></div><button class="btn sm primary" data-act="tagdrill" data-tag="${t}">類題演習</button></div>`; }).join("")}</div><p class="small muted" style="margin-top:8px">その分野の直近5問の正答率が80%以上になると自動で解除されます。</p>`:`<div class="empty">まだありません。間違えた問題の類題でも間違えると、その分野がここに登録されます。</div>`}</div>
  <div class="card"><h2>復習リスト</h2>${active.length?`<div class="tbl-wrap"><table><thead><tr><th>問題</th><th>分野</th><th>原因</th><th class="n">ミス</th><th>段階</th><th>次回</th><th></th></tr></thead><tbody>${active.sort((a,b)=>a[1].due.localeCompare(b[1].due)).map(([id,s])=>{ const it=getItem(id); return `<tr><td style="max-width:320px"><span class="en" style="font-size:14px">${esc(previewText(makeItem(it.u,it.q)).slice(0,90))}</span><div class="small muted">${esc(PARTS[it.u.part].short)}</div></td><td class="small">${esc(tagLabel(it.q.tags[0]))}</td><td class="small">${s.cause?CAUSES[s.cause][0]:"—"}</td><td class="n">${s.wrong}</td><td class="small">${stage(s.box)}</td><td class="small num" style="${s.due<=today()?"color:var(--bad)":""}">${s.due<=today()?"今日":md(s.due)}</td><td><div class="row" style="gap:4px;flex-wrap:nowrap">${id.startsWith("ofc:")&&it.u.part<=4?(()=>{ const [,ob,ot,on]=id.split(":"); return segBtn(ob,+ot,+on); })():""}<button class="btn sm" data-act="one" data-q="${esc(id)}">解く</button></div></td></tr>`; }).join("")}</tbody></table></div>`:`<div class="empty">復習中の問題はありません。</div>`}</div>
  <div class="card"><h2>聞き取れなかった箇所</h2>${missed.length?missed.map(([uid,lines])=>{ const u=UNITS.find(x=>x.id===uid); return `<div class="stack" style="margin-bottom:12px"><div class="small muted">${esc(PARTS[u.part].name)}・${esc(uid)}</div>${scriptHTML(u,null,lines)}</div>`; }).join(""):`<div class="empty">採点画面のスクリプトで「聞き取れず」を押した行がここに集まります。</div>`}</div>`;
},
analysis(){
  const as=areaStats(60), ps=partStats(60), ts=tagStats(60).filter(t=>t.tag!=="V-drill").sort((a,b)=>a.acc-b.acc);
  const D={}; recentAtts(60).filter(a=>a.part>0).forEach(a=>{ const o=D[a.diff]||(D[a.diff]={n:0,c:0}); o.n++; if(a.ok)o.c++; });
  const C={}; let nw=0; recentAtts(60).filter(a=>!a.ok&&a.cause).forEach(a=>{ C[a.cause]=(C[a.cause]||0)+1; nw++; });
  const tm=[5,6,7].map(p=>{ const x=recentAtts(60).filter(a=>a.part===p); return {p,avg:x.length?x.reduce((s,a)=>s+a.ms,0)/x.length/1000:null,over:x.filter(a=>a.ms>targetSec(getItem(a.qid)?getItem(a.qid).u:{part:p})*1000).length,n:x.length}; });
  const sets={}; recentAtts(60).filter(a=>a.part===7).forEach(a=>{ const k=a.sid+"|"+a.uid; sets[k]=(sets[k]||0)+a.ms; });
  let words=0,ms=0; Object.entries(sets).forEach(([k,v])=>{ const u=UNITS.find(x=>x.id===k.split("|")[1]); if(!u) return; words+=wordsOf(u); ms+=v; });
  const wpm=ms?Math.round(words/(ms/60000)):null;
  const evs=recentAtts(60).filter(a=>a.ev!=null);
  const pri=priorities(as,ts,C,tm,wpm);
  return `<div class="page-head"><div><h1>弱点分析</h1><p>直近60日の解答（${recentAtts(60).filter(a=>a.part>0).length}問）から自動で判定しています。</p></div></div>
  ${S.diag?"":`<div class="banner info"><p>診断テストを受けると、より正確に判定できます。</p><button class="btn primary" data-act="go" data-to="diagnostic">診断テストへ</button></div>`}
  <div class="card"><h2>優先して改善すべき課題</h2>${pri.length?`<ol style="margin:0;padding-left:20px" class="stack">${pri.map(p=>`<li>${p}</li>`).join("")}</ol>`:`<div class="empty">解答データが集まると表示されます。</div>`}</div>
  <div class="grid g2">
    <div class="card"><h2>能力別の正答率 <span class="muted">縦線＝900点の目安90%</span></h2>${bars(Object.entries(as).map(([k,o])=>({label:AREAS[k].label,v:pct(o.c,o.n),sub:o.n?o.n+"問":"",color:AREAS[k].color})),{target:90})}</div>
    <div class="card"><h2>Part別の正答率 <span class="muted">（本番の問題数）</span></h2>${bars([1,2,3,4,5,6,7].map(k=>({label:`${PARTS[k].short}<span class="muted small">（${PARTS[k].real}）</span>`,v:pct(ps[k].c,ps[k].n),sub:ps[k].n?ps[k].n+"問":"",color:isListen(k)?"var(--c-listen)":"var(--c-read)"})),{target:90})}</div>
    <div class="card"><h2>難易度別の正答率</h2>${bars([[1,"基礎"],[2,"標準"],[3,"900+"]].map(([k,l])=>({label:l,v:D[k]?pct(D[k].c,D[k].n):null,sub:D[k]?D[k].n+"問":""})))}</div>
    <div class="card"><h2>間違いの原因 <span class="muted">${nw}問</span></h2>${nw?bars(Object.entries(C).sort((a,b)=>b[1]-a[1]).map(([k,n])=>({label:CAUSES[k][0],v:pct(n,nw),sub:n+"問",color:"var(--bad)"}))):`<div class="empty">まだ間違いの記録がありません。</div>`}</div>
  </div>
  <div class="card"><h2>時間とスピード</h2><div class="grid g4">
    ${tm.map(t=>`<div class="kpi"><span class="lab">${PARTS[t.p].short} 平均</span><span class="val">${t.avg!=null?t.avg.toFixed(1):"—"}<small>秒/問</small></span><span class="sub">目安 ${t.p===5?20:t.p===6?30:"55〜65"}秒・超過 ${t.over}/${t.n}</span></div>`).join("")}
    <div class="kpi"><span class="lab">Part 7 読解速度</span><span class="val">${wpm??"—"}<small>語/分</small></span><span class="sub">900点の目安は150語/分（設問を解く時間込み）</span></div>
  </div><p class="small muted" style="margin-top:10px">根拠の特定率：${evs.length?`${pct(evs.filter(a=>a.ev).length,evs.length)}%（${evs.length}問）`:"—（Part 7 で根拠の文に印をつけると計測）"}</p></div>
  <div class="card"><h2>分野別の成績</h2>${ts.length?`<div class="tbl-wrap"><table><thead><tr><th>分野</th><th>能力</th><th class="n">解答</th><th class="n">正答率</th><th class="n">平均時間</th><th></th></tr></thead><tbody>${ts.map(t=>`<tr><td>${esc(tagLabel(t.tag))} ${S.focus[t.tag]?'<span class="chip bad">重点</span>':t.acc<0.75&&t.n>=2?'<span class="chip warn">苦手</span>':t.acc>=0.9&&t.n>=3?'<span class="chip good">得意</span>':""}</td><td class="small">${AREAS[tagArea(t.tag)].label}</td><td class="n">${t.n}</td><td class="n">${Math.round(t.acc*100)}%</td><td class="n">${(t.avg/1000).toFixed(1)}s</td><td><button class="btn sm" data-act="tagdrill" data-tag="${t.tag}">演習</button></td></tr>`).join("")}</tbody></table></div>`:`<div class="empty">まだデータがありません。</div>`}</div>`;
},
register(){
  const list=S.custom;
  return `<div class="page-head"><div><h1>問題登録</h1><p>手持ちの公式問題集などから、自分で問題を入力して登録します。登録した問題は演習・復習・弱点分析に反映されます。</p></div></div>
  <div class="banner"><p>外部サイトからの自動取得は行いません。登録データはこのブラウザ内にのみ保存され、ほかの人には共有されません。ご自身が所有する教材を、個人の学習目的で入力してください。</p></div>
  ${storageBanner()}
  <div class="card"><h2>新しい問題</h2><form id="rg" class="stack" autocomplete="off">
    <div class="grid g4">
      <label class="fld" for="rg-part">Part<select id="rg-part">${[1,2,3,4,5,6,7].map(p=>`<option value="${p}" ${REG.part===p?"selected":""}>${esc(PARTS[p].name)}</option>`).join("")}</select></label>
      <label class="fld" for="rg-set">セット<select id="rg-set"></select></label>
      <label class="fld" for="rg-tag">分野<select id="rg-tag"></select></label>
      <label class="fld" for="rg-diff">難易度<select id="rg-diff"><option value="1">基礎</option><option value="2" selected>標準</option><option value="3">900+</option></select></label>
    </div>
    <label class="fld" for="rg-src">出典・教材名（必須）<input type="text" id="rg-src" placeholder="例：公式問題集10 TEST 1 Q101" value="${esc(REG.src||"")}"></label>
    <label class="fld" data-parts="1" for="rg-scene">写真の内容（文章で説明）<textarea id="rg-scene" placeholder="例：女性が窓際でコピー機を操作している"></textarea></label>
    <label class="fld" data-parts="3,4" data-new="1" for="rg-script">スクリプト（1行に1発言。「M: 」「W: 」で話者を指定）<textarea id="rg-script" rows="6" placeholder="W: Hi, I'm calling about...&#10;M: Sure, let me check..."></textarea></label>
    <label class="fld" data-parts="3,4" data-new="1" for="rg-ja">日本語訳（任意・スクリプトと同じ行数）<textarea id="rg-ja" rows="4"></textarea></label>
    <label class="fld" data-parts="6,7" data-new="1" for="rg-title">文書のタイトル（任意）<input type="text" id="rg-title"></label>
    <label class="fld" data-parts="6,7" data-new="1" for="rg-passage">本文（段落は空行で区切る。Part 6 の空所は [[1]] のように書く）<textarea id="rg-passage" rows="7"></textarea></label>
    <label class="fld" data-parts="2,3,4,5,7" for="rg-q"><span id="rg-q-l">設問</span><textarea id="rg-q" rows="2"></textarea></label>
    <label class="fld" data-parts="6" for="rg-blank">空所番号<select id="rg-blank">${[1,2,3,4].map(n=>`<option>${n}</option>`).join("")}</select></label>
    <div class="grid g2">${[0,1,2,3].map(i=>`<label class="fld" for="rg-c${i}" ${i===3?'data-parts="1,3,4,5,6,7"':""}>選択肢 ${LET[i]}<input type="text" id="rg-c${i}"></label>`).join("")}</div>
    <div class="grid g4"><label class="fld" for="rg-ans">正解<select id="rg-ans">${[0,1,2,3].map(i=>`<option value="${i}">${LET[i]}</option>`).join("")}</select></label></div>
    <label class="fld" data-parts="7" for="rg-ev">根拠となる本文の語句（任意・本文からそのまま）<input type="text" id="rg-ev"></label>
    <label class="fld" for="rg-basis">解説<textarea id="rg-basis" rows="3"></textarea></label>
    <p class="small muted">Part 1・2 は選択肢の文を音声で読み上げます（Part 2 は設問欄が最初の発言になります）。Part 3・4 はスクリプトを読み上げます。</p>
    <div class="row"><button class="btn primary" type="submit">登録する</button><span class="small" id="rg-msg" role="status"></span></div>
  </form></div>
  <div class="card"><h2>登録した問題 <span class="muted">${list.reduce((s,u)=>s+u.qs.length,0)}問</span></h2>${list.length?`<div class="list">${list.slice().reverse().map(u=>{ const at=S.attempts.filter(a=>a.uid===u.id); return `<div class="li"><div class="t"><b>${esc(u.source||"")}</b><div class="small muted">${esc(PARTS[u.part].name)}・${u.qs.length}問・${esc(tagLabel(u.qs[0].tags[0]))}・解答 ${at.length}回${at.length?`（正答率 ${pct(at.filter(a=>a.ok).length,at.length)}%）`:""}</div></div>
    <button class="btn sm" data-act="unit-practice" data-u="${esc(u.id)}">解く</button><button class="btn sm danger" data-act="del-unit" data-u="${esc(u.id)}">削除</button></div>`; }).join("")}</div>`:`<div class="empty">まだ登録した問題はありません。</div>`}</div>`;
},
history(){
  const sc=S.scores.slice(-40), days=[...Array(30)].map((_,i)=>addDays(today(),i-29));
  const accs=days.map(d=>{ const r=S.daily[d]; return r&&r.q?Math.round(r.c/r.q*100):null; });
  return `<div class="page-head"><div><h1>学習履歴</h1><p>累計 ${(totalMin()/60).toFixed(1)}時間・${S.attempts.length}問・${S.sessions.length}セッション</p></div></div>
  <div class="card"><h2>推定スコアの推移 <span class="muted">参考値</span></h2>${lineChart({labels:sc.map(x=>md(x.d)),series:[{name:"合計",color:"var(--accent)",vals:sc.map(x=>x.T)},{name:"Listening",color:"var(--c-listen)",vals:sc.map(x=>x.L+400)},{name:"Reading",color:"var(--c-read)",vals:sc.map(x=>x.R+400)}],min:400,max:990,target:S.profile.target,label:"推定スコアの推移",h:220})}
    ${sc.length?`<p class="small muted">Listening・Reading の線は比較のため +400 して表示（各 5〜495点）。最新：L ${sc[sc.length-1].L}・R ${sc[sc.length-1].R}。</p>`:""}</div>
  <div class="grid g2">
    <div class="card"><h2>日別の正答率 <span class="muted">直近30日</span></h2>${accs.some(v=>v!=null)?lineChart({labels:days.map(md),series:[{name:"正答率",color:"var(--accent)",vals:accs}],min:0,max:100,unit:"%",target:90,label:"日別の正答率"}):`<div class="empty">まだデータがありません。</div>`}</div>
    <div class="card"><h2>日別の学習時間 <span class="muted">直近30日・分</span></h2>${barChart({labels:days.map(md),vals:days.map(d=>(S.daily[d]&&S.daily[d].min)||0),color:"var(--accent)",target:S.profile.daily,label:"日別の学習時間"})}</div>
  </div>
  <div class="card"><h2>セッション記録</h2>${S.sessions.length?`<div class="tbl-wrap"><table><thead><tr><th>日付</th><th>内容</th><th class="n">正答</th><th class="n">正答率</th><th class="n">時間</th></tr></thead><tbody>${S.sessions.slice(-40).reverse().map(x=>`<tr><td class="num">${md(x.d)}</td><td>${esc(x.title)}</td><td class="n">${x.c}/${x.n}</td><td class="n">${pct(x.c,x.n)}%</td><td class="n">${x.min}分</td></tr>`).join("")}</tbody></table></div>`:`<div class="empty">まだ記録がありません。</div>`}</div>`;
},
prefs(){
  const p=S.profile;
  return `<div class="page-head"><div><h1>設定</h1></div></div>
  <div class="card"><h2>目標と試験日</h2><div class="grid g3">
    <label class="fld" for="pf-target">目標スコア<input type="number" id="pf-target" min="300" max="990" step="5" value="${p.target}"></label>
    <label class="fld" for="pf-exam">試験日<input type="date" id="pf-exam" value="${esc(p.examDate)}"></label>
    <label class="fld" for="pf-daily">1日の学習時間（分）<input type="number" id="pf-daily" min="20" max="180" step="10" value="${p.daily}"></label></div>
    <div class="row" style="margin-top:12px"><button class="btn primary" data-act="save-prefs">保存</button><span class="small muted">試験日を変えると、残り日数に合わせて明日以降のプランの配分が変わります（今日のプランは「作り直す」で反映）。</span></div></div>
  <div class="card"><h2>音声</h2>
    <p class="small" style="margin-bottom:10px">収録問題の音声は、無料のニューラル音声合成 <b>Kokoro</b> で作成済みのものを再生します。男性（米：michael／英：george）と女性（米：heart／英：emma）の声を使い分け、会話は1人の発話ごとにまとめて合成しています。登録した問題やAI生成の問題には事前に作った音声がないため、ブラウザの読み上げ（またはClaude音声）を使います。</p>
    <div class="row"><div class="seg">${[["auto","Kokoro優先"],["browser","ブラウザ"],["claude","Claude音声"]].map(([v,l])=>`<button data-act="engine" data-v="${v}" aria-pressed="${p.engine===v}" ${v==="browser"&&!AUD.browserOK()||v==="claude"&&!AUD.tts?"disabled":""}>${l}</button>`).join("")}</div>
    <label class="row small" for="pf-rate">速さ <input type="range" id="pf-rate" min="0.75" max="1.25" step="0.05" value="${p.rate}" data-act="rate" style="width:140px"> <span class="num" id="rate-v">${p.rate}</span></label>
    <button class="btn sm" data-act="test-audio">音声テスト</button></div>
    <div class="row" style="margin-top:14px"><b class="small">再生前の先読み時間</b>${[1,2,3,4].map(pt=>`<label class="fld" for="pv-${pt}" style="flex-direction:row;align-items:center;gap:6px">Part ${pt}<select id="pv-${pt}" data-act="preview" data-p="${pt}" style="width:auto">${[0,5,10,15,20,30].map(sec=>`<option value="${sec}" ${+p.preview[pt]===sec?"selected":""}>${sec?sec+"秒":"なし"}</option>`).join("")}</select></label>`).join("")}</div>
    <p class="small muted" style="margin-top:6px">音声が始まる前に、設問・選択肢・イラストを読む時間です。Part 3・4 では、そのセットの設問すべてを並べて表示します。</p></div>
  <div class="card"><h2>データと同期</h2>
    <p class="small">学習記録は、この端末に保存すると同時に<b>あなたのClaudeアカウント</b>（このページの、あなただけが読み書きできる保存領域）にも保存されます。Mac・iPhone・iPad で、同じアカウントでサインインしてこのページを開けば、同じ記録で続けられます。複数の端末で同時に使っても、解答の記録は両方とも残ります。</p>
    <p class="small" style="margin:8px 0" id="sync-detail">${syncDetail()}</p>
    <p class="small muted">公式問題集の音声ファイルは容量が大きいため同期しません。使う端末ごとに「音声を読み込む」で一度読み込んでください。データ量 約 ${Math.round(JSON.stringify(S).length/1024)}KB</p>
    <div class="row"><button class="btn" data-act="export">バックアップを書き出す</button><label class="btn" for="imp-file">ファイルから復元</label><input type="file" id="imp-file" accept="application/json,.json" hidden><button class="btn" data-act="import-paste">貼り付けて復元</button><span style="flex:1"></span><button class="btn danger" data-act="reset">すべてのデータを削除</button></div></div>
  <div class="card"><h2>使い方</h2><button class="btn" data-act="onboard">はじめにの説明をもう一度見る</button></div>`;
}
};
function scMin(sc){ const m=Math.min(...sc.map(x=>x.T).filter(v=>v!=null),400); return Math.max(0,Math.floor(m/100)*100); }
function wordsOf(u){ return (u.docs||[]).reduce((s,d)=>s+((d.body||"")+" "+(d.lines||[]).map(l=>l[2]).join(" ")+" "+(d.rows||[]).map(r=>r.join(" ")).join(" ")).split(/\s+/).filter(Boolean).length,0); }
function priorities(as,ts,C,tm,wpm){
  const out=[];
  const weakT=ts.filter(t=>t.n>=2&&t.acc<0.75).slice(0,3);
  if(weakT.length) out.push(`<b>${weakT.map(t=>esc(tagLabel(t.tag))).join("・")}</b> の正答率が75%未満です。類題演習で集中的に解き、解説の「次回のポイント」を確認してください。`);
  const ar=Object.entries(as).filter(([,o])=>o.n>=4).sort((a,b)=>a[1].acc-b[1].acc)[0];
  if(ar&&ar[1].acc<0.9) out.push(`能力別では<b>${AREAS[ar[0]].label}</b>が最も低く（${Math.round(ar[1].acc*100)}%）、毎日のプランで時間を多めに配分しています。`);
  const topC=Object.entries(C).sort((a,b)=>b[1]-a[1])[0];
  if(topC) out.push(`間違いの原因で最も多いのは<b>${CAUSES[topC[0]][0]}</b>です。${esc(CAUSES[topC[0]][2])}`);
  const p5=tm.find(t=>t.p===5); if(p5&&p5.avg!=null&&p5.avg>22) out.push(`Part 5 の平均が ${p5.avg.toFixed(1)}秒です。20秒以内を目標に、品詞・前置詞の問題は空所の前後だけで即答する練習をしてください。`);
  if(wpm!=null&&wpm<130) out.push(`Part 7 の読解速度が ${wpm}語/分です。設問を先に読み、根拠の場所を予測してから読む方法で速度を上げましょう。`);
  return out.slice(0,4);
}
function diagReportHTML(d,inSession){
  const adv=diagAdvice(d);
  const ar=Object.entries(d.areas).map(([k,o])=>({label:AREAS[k].label,v:pct(o.c,o.n),sub:`${o.c}/${o.n}`,color:AREAS[k].color}));
  const pr=[1,2,3,4,5,6,7].filter(p=>d.parts[p]).map(p=>({label:PARTS[p].short,v:pct(d.parts[p].c,d.parts[p].n),sub:`${d.parts[p].c}/${d.parts[p].n}`,color:isListen(p)?"var(--c-listen)":"var(--c-read)"}));
  const df=[[1,"基礎"],[2,"標準"],[3,"900+"]].filter(([k])=>d.diffs[k]).map(([k,l])=>({label:l,v:pct(d.diffs[k].c,d.diffs[k].n),sub:`${d.diffs[k].c}/${d.diffs[k].n}`}));
  const {a}=allocation();
  return `<div class="card"><h2>${S.diag===d?"最新の":""}診断結果 <span class="muted">${md(d.date)} 実施・${esc(d.form||"A")}セット・${d.c}/${d.n}問正解</span></h2>
    <div class="grid g3" style="margin-bottom:16px">
      <div class="kpi"><span class="lab">推定スコア（参考値）</span><span class="val">${d.est.total??"—"}<small>/ 990</small></span><span class="sub">${d.n}問からの推定のため誤差は大きめです</span></div>
      <div class="kpi"><span class="lab">Listening / Reading</span><span class="val">${d.est.L??"—"}<small>/</small> ${d.est.R??"—"}</span><span class="sub">各 5〜495点</span></div>
      <div class="kpi"><span class="lab">時間不足による失点</span><span class="val">${d.time.lostTime}<small>問</small></span><span class="sub">Reading ${d.time.readingMin}分使用・未解答 ${d.time.unanswered}問・制限超過 ${d.time.overtime}問</span></div>
    </div>
    <div class="grid g3">
      <div><div class="small muted" style="margin-bottom:8px">能力別</div>${bars(ar,{target:90})}</div>
      <div><div class="small muted" style="margin-bottom:8px">Part別</div>${bars(pr,{target:90})}</div>
      <div><div class="small muted" style="margin-bottom:8px">難易度別</div>${bars(df)}<div class="small muted" style="margin-top:10px">平均解答時間：Part 5 ${d.time.p5??"—"}秒（目安20）・Part 7 ${d.time.p7??"—"}秒（目安55〜65）</div></div>
    </div>
    <div class="grid g2" style="margin-top:16px">
      <div><div class="small muted">得意分野</div><div class="row" style="gap:6px;margin-top:6px">${d.strong.length?d.strong.map(t=>`<span class="chip good">${esc(tagLabel(t))}</span>`).join(""):'<span class="small muted">2問以上全問正解した分野はありません</span>'}</div></div>
      <div><div class="small muted">苦手分野</div><div class="row" style="gap:6px;margin-top:6px">${d.weak.length?d.weak.map(t=>`<span class="chip bad">${esc(tagLabel(t))}</span>`).join(""):'<span class="small muted">目立った苦手はありません</span>'}</div></div>
    </div>
    <div style="margin-top:16px"><div class="small muted">今後の学習方針</div><ul style="margin:6px 0 0;padding-left:18px" class="stack">${adv.map(x=>`<li>${x}</li>`).join("")}</ul>
    <p class="small" style="margin-top:10px">毎日のプランの配分：語彙 ${a.vocab}分・文法 ${a.grammar}分・Listening ${a.listening}分・Reading ${a.reading}分・復習 ${a.review}分</p></div>
    ${inSession?"":`<div class="row" style="margin-top:14px"><a class="btn primary" href="#plan">今日のプランへ</a></div>`}
  </div>`;
}
/* ============================================================
   公式問題集：マークシート採点・手持ち音声の再生・模試の記録
   問題文や音声はアプリに含めない。保存するのは利用者の解答・正解記号・結果と、
   利用者が読み込んだ音声ファイル（このブラウザの IndexedDB のみ）。
   ============================================================ */
const OFC_PARTS=[[1,1,6],[2,7,31],[3,32,70],[4,71,100],[5,101,130],[6,131,146],[7,147,200]];
const partOfQ=n=>OFC_PARTS.find(p=>n>=p[1]&&n<=p[2])[0];
const nChoiceQ=n=>partOfQ(n)===2?3:4;
const READ_MIN={5:10,6:8,7:57};
const BOOK_PRESETS=[["12","公式問題集12"],["13","公式問題集13"]];
for(let p=1;p<=7;p++) TAGS["X-P"+p]=[`公式 Part ${p}（分野未分類）`,p<=4?"listening":p<=5?"grammar":"reading",""];
function books(){ S.books=S.books||{}; for(const [id,name] of BOOK_PRESETS) if(!S.books[id]) S.books[id]={name,keys:{1:"",2:""}}; return S.books; }
const keyOf=(b,t)=>((books()[b]||{}).keys||{})[t]||"";
const keyCount=(b,t)=>{ const k=keyOf(b,t); let n=0; for(let i=0;i<200;i++) if(/[A-D]/.test(k[i]||"")) n++; return n; };
const testLabel=(b,t)=>`${(books()[b]||{name:b}).name} TEST ${t}`;
function ofcItem(qid){
  const [,b,t,ns]=qid.split(":"); const n=+ns; const bk=books()[b]; if(!bk) return null;
  const key=(bk.keys[t]||"")[n-1]; if(!key||!/[A-D]/.test(key)) return null;
  const part=partOfQ(n), k=nChoiceQ(n);
  let tag="X-P"+part; for(let i=S.mocks.length-1;i>=0;i--){ const m=S.mocks[i]; if(m.book===b&&String(m.test)===String(t)&&m.tags&&m.tags[n]){ tag=m.tags[n]; break; } }
  const u={id:qid,part,diff:2,src:"official",qs:[{id:qid,tags:[tag],q:`${testLabel(b,t)}  Q${n}`,c:LET.slice(0,k).split(""),a:LET.indexOf(key),fixed:true,
    ex:{basis:"本の解説で、正解の根拠と各選択肢の説明を確認してください。",why:Array(k).fill(""),vocab:[],pat:"",tip:""}}]};
  return {u,q:u.qs[0]};
}

/* ---------- 音声（利用者のファイルを IndexedDB に保存） ---------- */
const IDB={
  db:null,
  open(){ return new Promise((res,rej)=>{ try{ const r=indexedDB.open("toeic900-audio",1); r.onupgradeneeded=()=>r.result.createObjectStore("sets"); r.onsuccess=()=>res(this.db=r.result); r.onerror=()=>rej(r.error); }catch(e){ rej(e); } }); },
  async tx(mode,fn){ const db=this.db||await this.open(); return new Promise((res,rej)=>{ const t=db.transaction("sets",mode), st=t.objectStore("sets"); const r=fn(st); t.oncomplete=()=>res(r&&r.result); t.onerror=()=>rej(t.error); }); },
  put(k,v){ return this.tx("readwrite",s=>s.put(v,k)); },
  get(k){ return this.tx("readonly",s=>s.get(k)); },
  del(k){ return this.tx("readwrite",s=>s.delete(k)); }
};
const AUDIO_MEM={};
/* このページの保存領域に置いた音声（あなたの公式問題集12・13の音声を、端末をまたいで使えるようにしたもの） */
const OFC_AUDIO={"12-1": [{"name": "TEST 1 Part 1・2", "url": "/_blob/43013cd0de045a2461d94128aef56b6e", "from": 0}, {"name": "TEST 1 Part 3・4", "url": "/_blob/867e1438fa8c13bfa9255dcf06b177e7", "from": 819.23}], "12-2": [{"name": "TEST 2 Part 1・2", "url": "/_blob/1ccc3dde366c2fb9365143b3af6bbbdc", "from": 0}, {"name": "TEST 2 Part 3・4", "url": "/_blob/7fbc5e2324737f9ad0b6e8964b8900d1", "from": 820.74}], "13-1": [{"name": "TEST 1 Part 1・2", "url": "/_blob/5c03177a9185b6aa490a8a784e031d46", "from": 0}, {"name": "TEST 1 Part 3・4", "url": "/_blob/4c88a4b6bb0d624d0141863dda007a2a", "from": 818.94}], "13-2": [{"name": "TEST 2 Part 1・2", "url": "/_blob/ee90b57205aac43a075400bccca7b85a", "from": 0}, {"name": "TEST 2 Part 3・4", "url": "/_blob/0f8c0cf1ce12c10536c34c84f8c697a0", "from": 795.98}]}; // IndexedDB が使えないときの保存先（このページを開いている間だけ）
const audioKey=(b,t)=>`${b}-${t}`;
async function audioGet(b,t){ const k=audioKey(b,t); if(AUDIO_MEM[k]) return AUDIO_MEM[k]; try{ const v=await IDB.get(k); if(v) AUDIO_MEM[k]=v; return v||null; }catch(e){ return null; } }
async function audioSave(b,t,files){
  const list=[...files].filter(f=>/^audio\//.test(f.type)||/\.(mp3|m4a|aac|wav|ogg)$/i.test(f.name)).sort((x,y)=>x.name.localeCompare(y.name,undefined,{numeric:true}));
  if(!list.length) return toast("音声ファイル（mp3・m4a・wav）が見つかりませんでした。");
  const v=list.map(f=>({name:f.name,blob:f,size:f.size})); const k=audioKey(b,t);
  AUDIO_MEM[k]=v; S.audioIdx=S.audioIdx||{}; S.audioIdx[k]={n:v.length,mb:Math.round(v.reduce((s,x)=>s+x.size,0)/1048576),persist:false};
  try{ await IDB.put(k,v); S.audioIdx[k].persist=true; toast(`${testLabel(b,t)} の音声 ${v.length}トラックを、このブラウザに保存しました。`); }
  catch(e){ toast("ブラウザに保存できなかったため、このページを開いている間だけ使えます。"); }
  save(); render(); if(SHEET&&SHEET.book===b&&String(SHEET.test)===String(t)){ await OA.load(b,t); renderSheet(); }
}
/* 1本の音声（または Part 1・2 / Part 3・4 の2本）を、Part 1〜4 の4トラックとして扱う */
function partTracks(files,tb){
  const q=tb.q, bounds=[[1,0,q["6"][1]],[2,q["6"][1],q["31"][1]],[3,q["31"][1],q["70"][1]],[4,q["70"][1],tb.total+1]];
  return bounds.map(([p,g0,g1])=>{ const f=files.find(x=>g0>=x.from-0.01&&g0<x.to)||files[0];
    return {name:`Part ${p}`,part:p,file:f.file,from:f.from,g0,g1,s:Math.max(0,g0-f.from),e:g1-f.from,virtual:true}; });
}
const OA={
  key:null, tracks:[], i:0, el:null, playing:false, auto:true, ctx:null, src:null, t0:0, off:0, mode:"el",
  async load(b,t){ const v=await audioGet(b,t); this.stop(); this.key=audioKey(b,t); this.resumeAt=null;
    const tb=OFC_SEG[b]&&OFC_SEG[b][t];
    if(v&&v.length>1){ let p=1; this.tracks=v.map(x=>{ const m=x.name.match(/Part\s*(\d)/); if(m) p=+m[1]; return {...x,url:null,part:p}; }); }
    else if(v&&v.length===1&&tb) this.tracks=partTracks([{file:{blob:v[0].blob},from:0,to:1e9}],tb);
    else if(v&&v.length===1) this.tracks=[{...v[0],url:null,part:1}];
    else if(OFC_AUDIO[audioKey(b,t)]&&tb) this.tracks=partTracks(OFC_AUDIO[audioKey(b,t)].map((x,k,a)=>({file:{url:x.url,remote:true},from:x.from,to:a[k+1]?a[k+1].from:1e9})),tb);
    else this.tracks=[];
    this.i=0; },
  fileOf(tr){ return tr.file||tr; },
  url(tr){ const f=this.fileOf(tr); return f.remote?(f.blobUrl||f.url):(f.objUrl||(f.objUrl=URL.createObjectURL(f.blob))); },
  // 保存領域の音声は、確実に好きな位置へ移動できるよう一度まるごと読み込んでから使う
  async prep(tr){
    const f=this.fileOf(tr); if(!f.remote||f.blobUrl) return;
    if(!f.loading){ toast("音声を読み込んでいます…"); f.loading=fetch(f.url).then(r=>{ if(!r.ok) throw 0; return r.blob(); }).then(b=>{ f.blobUrl=URL.createObjectURL(b); }).catch(()=>{ f.loading=null; }); }
    await f.loading;
  },
  async play(i=this.i,at){
    if(!this.tracks.length) return; this.stopRaw(); this.i=Math.max(0,Math.min(i,this.tracks.length-1));
    const tr=this.tracks[this.i]; const a=this.el||(this.el=new Audio()); const f=this.fileOf(tr);
    if(at==null&&tr.virtual) at=tr.s;
    if(f.remote&&!f.blobUrl){ this.playing=true; oaUpdate(); const tok=this.tok=(this.tok||0)+1; await this.prep(tr); if(tok!==this.tok) return; this.tracks.slice(this.i+1).forEach(x=>this.prep(x)); }
    a.onended=()=>this.ended(); a.onerror=()=>this.webaudio(tr);
    a.ontimeupdate=tr.virtual?()=>{ if(a.currentTime>=tr.e-0.05){ a.ontimeupdate=null; a.pause(); this.ended(); } }:null;
    const u=this.url(tr);
    if(a.getAttribute("src")===u&&a.readyState>=1){ try{ a.currentTime=at||0; }catch(e){} }
    else { if(at) a.addEventListener("loadedmetadata",()=>{ try{ a.currentTime=at; }catch(e){} },{once:true}); a.src=u; }
    a.playbackRate=S.profile.orate||1; this.mode="el";
    const p=a.play(); this.playing=true; oaUpdate();
    if(p&&p.catch) p.catch(e=>{ if(e&&e.name==="NotAllowedError"){ this.playing=false; oaUpdate(); toast("再生ボタンを押してください。"); } });
  },
  async webaudio(tr){ // <audio> で再生できない環境向け：Web Audio で再生
    try{ this.ctx=this.ctx||new (window.AudioContext||window.webkitAudioContext)(); const buf=await this.ctx.decodeAudioData(await tr.blob.arrayBuffer());
      const s=this.ctx.createBufferSource(); s.buffer=buf; s.playbackRate.value=S.profile.orate||1; s.connect(this.ctx.destination); s.onended=()=>{ if(this.src===s&&this.playing) this.ended(); };
      this.stopRaw(); this.src=s; this.mode="wa"; this.t0=this.ctx.currentTime; s.start(0); this.playing=true; oaUpdate(); }
    catch(e){ this.playing=false; oaUpdate(); toast("この音声ファイルを再生できませんでした。"); }
  },
  playSegs(list,key){
    this.stop(); if(!list||!list.length) return; this.segKey=key; this.segQ=list.slice(); this.segNext();
  },
  async segNext(){
    const it=this.segQ&&this.segQ.shift(); if(!it){ this.segKey=null; this.playing=false; oaUpdate(); segRefresh(); return; }
    const tr=this.tracks[it.i], a=this.el||(this.el=new Audio()); this.i=it.i; this.mode="el";
    const ff=this.fileOf(tr);
    if(ff.remote&&!ff.blobUrl){ this.playing=true; segRefresh(); const q=this.segQ, key=this.segKey; await this.prep(tr); if(this.segKey!==key||this.segQ!==q) return; if(!ff.blobUrl){ this.segKey=null; this.playing=false; segRefresh(); return toast("音声を読み込めませんでした。通信状態を確認してください。"); } }
    const go=()=>{ try{ a.currentTime=it.s||0; }catch(e){} a.playbackRate=S.profile.orate||1; const p=a.play(); if(p&&p.catch) p.catch(e=>{ if(e&&e.name==="NotAllowedError"){ this.playing=false; segRefresh(); toast("もう一度押してください。"); } }); };
    a.onended=()=>this.segNext(); a.onerror=()=>{ this.segQ=null; this.segKey=null; this.playing=false; segRefresh(); toast("この音声を再生できませんでした。"); };
    a.ontimeupdate=it.e?()=>{ if(a.currentTime>=it.e){ a.ontimeupdate=null; a.pause(); this.segNext(); } }:null;
    const url=this.url(tr);
    if(a.getAttribute("src")!==url){ a.src=url; a.onloadedmetadata=()=>{ a.onloadedmetadata=null; go(); }; } else go();
    this.playing=true; oaUpdate(); segRefresh();
  },
  ended(){ this.playing=false; const nx=this.tracks[this.i+1];
    const allowed=!SHEET||SHEET.done||!SHEET.parts||!nx||SHEET.parts.includes(nx.part||1);
    if(this.auto&&nx&&allowed){ this.play(this.i+1); } else { oaUpdate(); segRefresh(); } },
  firstOfPart(p){ const i=this.tracks.findIndex(x=>(x.part||1)===p); return i; },
  // 選んだ問題の位置から流し、そのまま続けて再生する
  playFromQ(b,t,n){ const l=segList(b,t,n); if(!l||!l[0]) return false; this.resumeAt=null; this.play(l[0].i,l[0].s||0); return true; },
  stopRaw(){ this.tok=(this.tok||0)+1; this.segQ=null; this.segKey=null; try{ if(this.el){ this.el.onended=null; this.el.ontimeupdate=null; this.el.pause(); } }catch(e){} try{ if(this.src){ this.src.onended=null; this.src.stop(); } }catch(e){} this.src=null; },
  stop(){ this.stopRaw(); this.playing=false; oaUpdate(); },
  toggle(){ if(!this.tracks.length) return;
    if(!this.playing&&this.resumeAt){ const r=this.resumeAt; this.resumeAt=null; return this.play(r.i,r.s); }
    if(this.playing){ if(this.mode==="el"){ this.el.pause(); this.playing=false; oaUpdate(); } else this.stop(); }
    else if(this.mode==="el"&&this.el&&this.el.src&&!this.el.ended&&this.el.currentTime>0){ this.el.play(); this.playing=true; oaUpdate(); } else this.play(this.i); },
  seek(d){ if(this.mode==="el"&&this.el){ this.el.currentTime=Math.max(0,this.el.currentTime+d); } },
  rate(r){ S.profile.orate=r; save(); if(this.el) this.el.playbackRate=r; oaUpdate(); }
};
function oaHTML(){
  if(!SHEET) return "";
  if(!OA.tracks.length) return `<div class="player oa" id="oa"><div class="st"><b>音声は未登録です。</b> 本の案内から入手した音声ファイルを読み込むと、ここで連続再生できます。公式教材アプリで流す場合はそのままマークだけ入力してください。</div>
    <label class="btn sm" for="oa-file">音声を読み込む</label><input type="file" id="oa-file" multiple accept="audio/*,.mp3,.m4a,.wav" hidden></div>`;
  const tr=OA.tracks[OA.i];
  return `<div class="player oa${OA.playing?" playing":""}" id="oa">
    <button class="pbtn" data-act="oa-toggle" aria-label="${OA.playing?"一時停止":"再生"}">${OA.playing?ICON.stop:ICON.play}</button>
    <div class="st" style="min-width:0"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(tr.name)}${OA.playing?'<span class="wave"><i></i><i></i><i></i><i></i></span>':""}</div>
      <div class="small muted num">トラック ${OA.i+1} / ${OA.tracks.length}・<kbd>Space</kbd> 再生／停止</div></div>
    <div class="row" style="gap:4px">${[1,2,3,4].filter(p=>OA.firstOfPart(p)>=0&&(!SHEET||SHEET.done||!SHEET.parts||SHEET.parts.includes(p))).map(p=>`<button class="btn sm${(OA.tracks[OA.i]||{}).part===p?" primary":""}" data-act="oa-part" data-p="${p}">Part ${p}</button>`).join("")}
      <button class="btn sm" data-act="oa-prev" aria-label="前のトラック">⏮</button><button class="btn sm" data-act="oa-seek" data-d="-5">−5秒</button><button class="btn sm" data-act="oa-seek" data-d="5">＋5秒</button><button class="btn sm" data-act="oa-next" aria-label="次のトラック">⏭</button>
      <select data-act="oa-track" aria-label="トラックを選ぶ" style="width:auto;max-width:150px">${OA.tracks.map((t,i)=>`<option value="${i}" ${i===OA.i?"selected":""}>${i+1}. ${esc(t.name)}</option>`).join("")}</select>
      <select data-act="oa-rate" aria-label="再生速度" style="width:auto">${[0.8,0.9,1,1.1,1.2].map(r=>`<option value="${r}" ${(S.profile.orate||1)===r?"selected":""}>${r.toFixed(1)}×</option>`).join("")}</select>
      <label class="small row" style="gap:4px"><input type="checkbox" data-act="oa-auto" ${OA.auto?"checked":""}>連続再生</label></div></div>`;
}
function oaUpdate(){ const el=$("#oa"); if(el) el.outerHTML=oaHTML(); }

/* ---------- 問題ごとの音声（間違えた問題を聞き直す） ----------
   ファイルが分かれている場合はファイル名（「Part 3 Q32-34」など）から探す。
   1本にまとめたファイルの場合は、各問題の開始・終了秒の目次（OFC_SEG）を使う。 */
/* 公式問題集12・13（TEST 1・2）のリスニング音声を1本にまとめたファイルでの各問題の位置［開始秒, 終了秒］。数値のみ */
const OFC_SEG={"12":{"1":{"total":2774.9,"q":{"1":[95.45,122.88],"2":[122.88,154.51],"3":[154.51,182.41],"4":[182.41,210.08],"5":[210.08,237.17],"6":[237.17,272.56],"7":[300.75,319.77],"8":[319.77,339.75],"9":[339.75,359.92],"10":[359.92,380.11],"11":[380.11,401.11],"12":[401.11,420.78],"13":[420.78,441.65],"14":[441.65,464.43],"15":[464.43,485.28],"16":[485.28,507.48],"17":[507.48,528.27],"18":[528.27,548.99],"19":[548.99,571.74],"20":[571.74,591.0],"21":[591.0,609.83],"22":[609.83,630.36],"23":[630.36,651.52],"24":[651.52,672.81],"25":[672.81,694.1],"26":[694.1,713.46],"27":[713.46,737.18],"28":[737.18,757.4],"29":[757.4,778.27],"30":[778.27,797.91],"31":[797.91,819.23],"32":[849.56,928.05],"33":[849.56,928.05],"34":[849.56,928.05],"35":[928.05,1013.37],"36":[928.05,1013.37],"37":[928.05,1013.37],"38":[1013.37,1096.33],"39":[1013.37,1096.33],"40":[1013.37,1096.33],"41":[1096.33,1175.9],"42":[1096.33,1175.9],"43":[1096.33,1175.9],"44":[1175.9,1248.94],"45":[1175.9,1248.94],"46":[1175.9,1248.94],"47":[1248.94,1333.47],"48":[1248.94,1333.47],"49":[1248.94,1333.47],"50":[1333.47,1410.67],"51":[1333.47,1410.67],"52":[1333.47,1410.67],"53":[1410.67,1497.68],"54":[1410.67,1497.68],"55":[1410.67,1497.68],"56":[1497.68,1577.61],"57":[1497.68,1577.61],"58":[1497.68,1577.61],"59":[1577.61,1661.42],"60":[1577.61,1661.42],"61":[1577.61,1661.42],"62":[1661.42,1749.42],"63":[1661.42,1749.42],"64":[1661.42,1749.42],"65":[1749.42,1835.18],"66":[1749.42,1835.18],"67":[1749.42,1835.18],"68":[1835.18,1916.16],"69":[1835.18,1916.16],"70":[1835.18,1916.16],"71":[1945.31,2021.28],"72":[1945.31,2021.28],"73":[1945.31,2021.28],"74":[2021.28,2099.41],"75":[2021.28,2099.41],"76":[2021.28,2099.41],"77":[2099.41,2186.87],"78":[2099.41,2186.87],"79":[2099.41,2186.87],"80":[2186.87,2272.05],"81":[2186.87,2272.05],"82":[2186.87,2272.05],"83":[2272.05,2347.42],"84":[2272.05,2347.42],"85":[2272.05,2347.42],"86":[2347.42,2429.47],"87":[2347.42,2429.47],"88":[2347.42,2429.47],"89":[2429.47,2508.88],"90":[2429.47,2508.88],"91":[2429.47,2508.88],"92":[2508.88,2582.26],"93":[2508.88,2582.26],"94":[2508.88,2582.26],"95":[2582.26,2681.21],"96":[2582.26,2681.21],"97":[2582.26,2681.21],"98":[2681.21,2774.89],"99":[2681.21,2774.89],"100":[2681.21,2774.89]}},"2":{"total":2779.6,"q":{"1":[95.06,120.35],"2":[120.35,155.04],"3":[155.04,180.95],"4":[180.95,207.07],"5":[207.07,233.64],"6":[233.64,269.14],"7":[296.93,317.23],"8":[317.23,337.82],"9":[337.82,358.27],"10":[358.27,377.52],"11":[377.52,397.32],"12":[397.32,418.48],"13":[418.48,441.18],"14":[441.18,462.32],"15":[462.32,482.64],"16":[482.64,504.29],"17":[504.29,522.89],"18":[522.89,542.38],"19":[542.38,563.78],"20":[563.78,584.78],"21":[584.78,606.64],"22":[606.64,628.56],"23":[628.56,650.48],"24":[650.48,672.68],"25":[672.68,692.61],"26":[692.61,716.07],"27":[716.07,738.35],"28":[738.35,759.98],"29":[759.98,782.53],"30":[782.53,802.61],"31":[802.61,820.74],"32":[851.04,922.41],"33":[851.04,922.41],"34":[851.04,922.41],"35":[922.41,996.7],"36":[922.41,996.7],"37":[922.41,996.7],"38":[996.7,1069.22],"39":[996.7,1069.22],"40":[996.7,1069.22],"41":[1069.22,1152.5],"42":[1069.22,1152.5],"43":[1069.22,1152.5],"44":[1152.5,1239.85],"45":[1152.5,1239.85],"46":[1152.5,1239.85],"47":[1239.85,1319.24],"48":[1239.85,1319.24],"49":[1239.85,1319.24],"50":[1319.24,1395.85],"51":[1319.24,1395.85],"52":[1319.24,1395.85],"53":[1395.85,1475.01],"54":[1395.85,1475.01],"55":[1395.85,1475.01],"56":[1475.01,1555.25],"57":[1475.01,1555.25],"58":[1475.01,1555.25],"59":[1555.25,1641.48],"60":[1555.25,1641.48],"61":[1555.25,1641.48],"62":[1641.48,1736.41],"63":[1641.48,1736.41],"64":[1641.48,1736.41],"65":[1736.41,1824.08],"66":[1736.41,1824.08],"67":[1736.41,1824.08],"68":[1824.08,1912.69],"69":[1824.08,1912.69],"70":[1824.08,1912.69],"71":[1941.84,2023.79],"72":[1941.84,2023.79],"73":[1941.84,2023.79],"74":[2023.79,2109.7],"75":[2023.79,2109.7],"76":[2023.79,2109.7],"77":[2109.7,2188.07],"78":[2109.7,2188.07],"79":[2109.7,2188.07],"80":[2188.07,2275.5],"81":[2188.07,2275.5],"82":[2188.07,2275.5],"83":[2275.5,2358.99],"84":[2275.5,2358.99],"85":[2275.5,2358.99],"86":[2358.99,2435.06],"87":[2358.99,2435.06],"88":[2358.99,2435.06],"89":[2435.06,2517.53],"90":[2435.06,2517.53],"91":[2435.06,2517.53],"92":[2517.53,2597.2],"93":[2517.53,2597.2],"94":[2517.53,2597.2],"95":[2597.2,2685.63],"96":[2597.2,2685.63],"97":[2597.2,2685.63],"98":[2685.63,2779.59],"99":[2685.63,2779.59],"100":[2685.63,2779.59]}}},"13":{"1":{"total":2786.6,"q":{"1":[96.24,122.65],"2":[122.65,156.4],"3":[156.4,183.22],"4":[183.22,210.16],"5":[210.16,239.28],"6":[239.28,273.66],"7":[301.45,319.48],"8":[319.48,340.27],"9":[340.27,359.18],"10":[359.18,379.53],"11":[379.53,401.66],"12":[401.66,421.49],"13":[421.49,440.71],"14":[440.71,462.6],"15":[462.6,485.41],"16":[485.41,505.71],"17":[505.71,528.41],"18":[528.41,549.54],"19":[549.54,569.39],"20":[569.39,590.63],"21":[590.63,610.93],"22":[610.93,633.63],"23":[633.63,654.5],"24":[654.5,675.97],"25":[675.97,696.27],"26":[696.27,717.38],"27":[717.38,738.06],"28":[738.06,757.16],"29":[757.16,777.95],"30":[777.95,797.91],"31":[797.91,818.94],"32":[849.4,923.09],"33":[849.4,923.09],"34":[849.4,923.09],"35":[923.09,1014.0],"36":[923.09,1014.0],"37":[923.09,1014.0],"38":[1014.0,1087.61],"39":[1014.0,1087.61],"40":[1014.0,1087.61],"41":[1087.61,1169.56],"42":[1087.61,1169.56],"43":[1087.61,1169.56],"44":[1169.56,1251.11],"45":[1169.56,1251.11],"46":[1169.56,1251.11],"47":[1251.11,1335.72],"48":[1251.11,1335.72],"49":[1251.11,1335.72],"50":[1335.72,1408.18],"51":[1335.72,1408.18],"52":[1335.72,1408.18],"53":[1408.18,1487.96],"54":[1408.18,1487.96],"55":[1408.18,1487.96],"56":[1487.96,1567.19],"57":[1487.96,1567.19],"58":[1487.96,1567.19],"59":[1567.19,1644.88],"60":[1567.19,1644.88],"61":[1567.19,1644.88],"62":[1644.88,1735.03],"63":[1644.88,1735.03],"64":[1644.88,1735.03],"65":[1735.03,1820.55],"66":[1735.03,1820.55],"67":[1735.03,1820.55],"68":[1820.55,1914.83],"69":[1820.55,1914.83],"70":[1820.55,1914.83],"71":[1943.33,2033.06],"72":[1943.33,2033.06],"73":[1943.33,2033.06],"74":[2033.06,2108.24],"75":[2033.06,2108.24],"76":[2033.06,2108.24],"77":[2108.24,2195.65],"78":[2108.24,2195.65],"79":[2108.24,2195.65],"80":[2195.65,2287.99],"81":[2195.65,2287.99],"82":[2195.65,2287.99],"83":[2287.99,2367.51],"84":[2287.99,2367.51],"85":[2287.99,2367.51],"86":[2367.51,2443.55],"87":[2367.51,2443.55],"88":[2367.51,2443.55],"89":[2443.55,2527.61],"90":[2443.55,2527.61],"91":[2443.55,2527.61],"92":[2527.61,2611.59],"93":[2527.61,2611.59],"94":[2527.61,2611.59],"95":[2611.59,2697.28],"96":[2611.59,2697.28],"97":[2611.59,2697.28],"98":[2697.28,2786.59],"99":[2697.28,2786.59],"100":[2697.28,2786.59]}},"2":{"total":2786.7,"q":{"1":[96.42,119.93],"2":[119.93,151.75],"3":[151.75,179.15],"4":[179.15,204.7],"5":[204.7,231.08],"6":[231.08,264.88],"7":[292.73,311.93],"8":[311.93,330.89],"9":[330.89,350.75],"10":[350.75,370.47],"11":[370.47,391.11],"12":[391.11,410.8],"13":[410.8,429.35],"14":[429.35,448.78],"15":[448.78,467.67],"16":[467.67,489.4],"17":[489.4,508.0],"18":[508.0,527.13],"19":[527.13,547.61],"20":[547.61,567.82],"21":[567.82,587.55],"22":[587.55,609.12],"23":[609.12,629.76],"24":[629.76,649.38],"25":[649.38,670.59],"26":[670.59,693.19],"27":[693.19,713.48],"28":[713.48,734.25],"29":[734.25,756.4],"30":[756.4,776.36],"31":[776.36,795.98],"32":[826.38,905.3],"33":[826.38,905.3],"34":[826.38,905.3],"35":[905.3,986.72],"36":[905.3,986.72],"37":[905.3,986.72],"38":[986.72,1066.95],"39":[986.72,1066.95],"40":[986.72,1066.95],"41":[1066.95,1151.66],"42":[1066.95,1151.66],"43":[1066.95,1151.66],"44":[1151.66,1225.2],"45":[1151.66,1225.2],"46":[1151.66,1225.2],"47":[1225.2,1310.98],"48":[1225.2,1310.98],"49":[1225.2,1310.98],"50":[1310.98,1389.25],"51":[1310.98,1389.25],"52":[1310.98,1389.25],"53":[1389.25,1471.24],"54":[1389.25,1471.24],"55":[1389.25,1471.24],"56":[1471.24,1555.15],"57":[1471.24,1555.15],"58":[1471.24,1555.15],"59":[1555.15,1630.09],"60":[1555.15,1630.09],"61":[1555.15,1630.09],"62":[1630.09,1724.55],"63":[1630.09,1724.55],"64":[1630.09,1724.55],"65":[1724.55,1812.9],"66":[1724.55,1812.9],"67":[1724.55,1812.9],"68":[1812.9,1899.5],"69":[1812.9,1899.5],"70":[1812.9,1899.5],"71":[1928.78,2004.51],"72":[1928.78,2004.51],"73":[1928.78,2004.51],"74":[2004.51,2090.11],"75":[2004.51,2090.11],"76":[2004.51,2090.11],"77":[2090.11,2169.18],"78":[2090.11,2169.18],"79":[2090.11,2169.18],"80":[2169.18,2263.83],"81":[2169.18,2263.83],"82":[2169.18,2263.83],"83":[2263.83,2346.01],"84":[2263.83,2346.01],"85":[2263.83,2346.01],"86":[2346.01,2425.97],"87":[2346.01,2425.97],"88":[2346.01,2425.97],"89":[2425.97,2509.14],"90":[2425.97,2509.14],"91":[2425.97,2509.14],"92":[2509.14,2604.88],"93":[2509.14,2604.88],"94":[2509.14,2604.88],"95":[2604.88,2690.54],"96":[2604.88,2690.54],"97":[2604.88,2690.54],"98":[2690.54,2786.72],"99":[2690.54,2786.72],"100":[2690.54,2786.72]}}}};
function segList(b,t,n){
  if(OA.key!==audioKey(b,t)||!OA.tracks.length) return null;
  if(OA.tracks[0]&&OA.tracks[0].virtual){
    const tb=OFC_SEG[b]&&OFC_SEG[b][t], q=tb&&tb.q[n]; if(!q) return null;
    let i=OA.tracks.findIndex(x=>q[0]>=x.g0-0.01&&q[0]<x.g1); if(i<0) i=0; const tr=OA.tracks[i];
    return [{i,s:q[0]-tr.from,e:q[1]-tr.from}];
  }
  if(OA.tracks.length>1){
    const tagged=OA.tracks.some(x=>/\bT\d\b/.test(x.name));
    const out=[]; OA.tracks.forEach((x,i)=>{ if(/サンプル/.test(x.name)) return; if(tagged&&!new RegExp("\\bT"+t+"\\b").test(x.name)) return;
      const m=x.name.match(/Part\s*(\d)\s*Q(\d+)(?:\s*[-–]\s*(\d+))?/); if(!m) return; const a=+m[2], z=+(m[3]||m[2]); if(n>=a&&n<=z) out.push({i,s:0,e:null}); });
    return out.length?out:null;
  }
  const tb=OFC_SEG[b]&&OFC_SEG[b][t], q=tb&&tb.q[n];
  return q?[{i:0,s:q[0],e:q[1]}]:null;
}
async function ensureOA(b,t){ if(OA.key!==audioKey(b,t)) await OA.load(b,t); }
function segBtn(b,t,n){
  const key=`seg:${b}:${t}:${n}`, on=OA.segKey===key&&OA.playing;
  return `<button class="btn sm" data-act="seg-play" data-b="${esc(b)}" data-t="${t}" data-n="${n}" aria-label="Q${n}の音声を${on?"止める":"再生"}">${on?"■ 停止":"▶ 音声"}</button>`;
}
function segRefresh(){ $$('[data-act="seg-play"]').forEach(x=>{ x.outerHTML=segBtn(x.dataset.b,+x.dataset.t,+x.dataset.n); }); }

/* ---------- マークシート ---------- */
let SHEET=null, sheetTimer=null, sheetLast=0, sheetSaveT=0;
function sheetQs(parts){ const out=[]; for(const [p,a,b] of OFC_PARTS) if(parts.includes(p)) for(let n=a;n<=b;n++) out.push(n); return out; }
async function startSheet(cfg){
  // cfg: {kind:"answer"|"key", book, test, mode:"full"|"parts"|"input", parts}
  books();
  const parts=cfg.parts||[1,2,3,4,5,6,7];
  SHEET=cfg.resume||{kind:cfg.kind,book:cfg.book,test:+cfg.test,mode:cfg.mode||"input",parts,qs:sheetQs(parts),ans:{},flag:{},ms:{},ot:{},idx:0,elapsed:0,readStart:null,id:"m"+Date.now(),date:today()};
  if(SHEET.kind==="key"){ const k=keyOf(SHEET.book,SHEET.test); SHEET.qs.forEach(n=>{ if(/[A-D]/.test(k[n-1]||"")) SHEET.ans[n]=k[n-1]; }); }
  if(SHEET.kind==="answer"){ SHEET.ets=Date.now(); S.mockDraft=SHEET; save(); }
  await OA.load(SHEET.book,SHEET.test);
  if(SHEET.parts&&SHEET.parts.length<7){ const p=SHEET.parts.find(x=>x<=4); const i=p?OA.firstOfPart(p):-1; if(i>0) OA.i=i; }
  sheetLast=performance.now(); clearInterval(sheetTimer); sheetTimer=setInterval(sheetTick,250);
  renderSheet();
}
function readLimitMin(){ if(!SHEET||SHEET.mode==="input"||SHEET.kind==="key") return 0; return SHEET.parts.filter(p=>p>=5).reduce((s,p)=>s+READ_MIN[p],0); }
function sheetTick(){
  const now=performance.now(), dt=Math.min(now-sheetLast,1000); sheetLast=now;
  if(!SHEET||SHEET.done||document.hidden||SHEET.kind==="key") return;
  const n=SHEET.qs[SHEET.idx]; SHEET.elapsed+=dt; if((SHEET.ms[n]||0)<600000) SHEET.ms[n]=(SHEET.ms[n]||0)+dt;
  if(n>=101&&SHEET.readStart==null&&readLimitMin()) SHEET.readStart=SHEET.elapsed;
  const el=$("#sh-timer"); if(el) el.outerHTML=sheetTimerHTML();
  if(now-sheetSaveT>5000){ sheetSaveT=now; SHEET.ets=Date.now(); S.mockDraft=SHEET; save(); }
}
function sheetTimerHTML(){
  const lim=readLimitMin();
  if(lim&&SHEET.readStart!=null){ const rem=lim*60000-(SHEET.elapsed-SHEET.readStart); return `<div class="timer${rem<0?" over":""}" id="sh-timer">${rem<0?"超過 ":""}${mmss(Math.abs(rem))}<small>Reading 残り</small></div>`; }
  if(SHEET.kind==="key"||SHEET.mode==="input") return `<div id="sh-timer"></div>`;
  return `<div class="timer" id="sh-timer">${mmss(SHEET.elapsed)}<small>経過${lim?`・Reading ${lim}分`:""}</small></div>`;
}
function bubHTML(n){
  const a=SHEET.ans[n], cur=SHEET.qs[SHEET.idx]===n;
  return `<button class="bub${a?" on":""}${SHEET.flag[n]?" flag":""}${cur?" cur":""}" data-act="sh-go" data-n="${n}" aria-label="Q${n} ${a||"未解答"}"><span>${n}</span><b>${a||""}</b></button>`;
}
function curHTML(){
  const n=SHEET.qs[SHEET.idx], p=partOfQ(n), k=nChoiceQ(n), a=SHEET.ans[n];
  return `<div class="stack" id="sh-cur">
    <div class="row between"><div><div class="small muted">${esc(PARTS[p].name)}</div><div class="num" style="font-size:40px;font-weight:500;line-height:1.1">Q${n}</div></div>
    ${SHEET.kind==="answer"?`<button class="btn sm${SHEET.flag[n]?" primary":""}" data-act="sh-flag" title="自信のない問題に印（F）">${SHEET.flag[n]?"? 印あり":"? 自信なし"}</button>`:""}</div>
    <div class="row" style="gap:10px" role="radiogroup">${LET.slice(0,k).split("").map(L=>`<button class="bigl" role="radio" aria-checked="${a===L}" data-act="sh-mark" data-l="${L}">${L}</button>`).join("")}</div>
    ${SHEET.kind==="answer"&&p<=4&&OA.tracks.length?`<div class="row"><button class="btn sm" data-act="oa-fromq" data-n="${n}">▶ Q${n} から再生</button><span class="small muted">この問題の位置から流し、そのまま続けて再生します</span></div>`:""}
    <div class="row"><button class="btn sm" data-act="sh-move" data-d="-1">← 前</button><button class="btn sm" data-act="sh-clear">消す</button><button class="btn sm" data-act="sh-move" data-d="1">次 →</button></div>
    <div class="small muted"><kbd>A</kbd>〜<kbd>${LET[k-1]}</kbd> でマークして次へ・<kbd>←</kbd><kbd>→</kbd> 移動・<kbd>Backspace</kbd> 消す${SHEET.kind==="answer"?"・<kbd>F</kbd> 自信なし":""}</div>
  </div>`;
}
function renderSheet(){
  const root=$("#sheet"), s=SHEET; if(!s) return;
  if(s.done) return renderMockResult(s.result);
  const answered=s.qs.filter(n=>s.ans[n]).length;
  const title=s.kind==="key"?`正解の入力：${testLabel(s.book,s.test)}`:`${testLabel(s.book,s.test)}・${{full:"本番形式",parts:"Part指定",input:"解答だけ入力"}[s.mode]}`;
  const grid=OFC_PARTS.filter(([p])=>s.parts.includes(p)).map(([p,a,b])=>`<div class="bub-part"><div class="small muted" style="margin:10px 0 4px">${esc(PARTS[p].name)}（${a}–${b}）</div><div class="bubs">${[...Array(b-a+1)].map((_,i)=>bubHTML(a+i)).join("")}</div></div>`).join("");
  const hasL=s.parts.some(p=>p<=4)&&s.kind==="answer";
  root.hidden=false; document.body.style.overflow="hidden";
  root.innerHTML=`<div class="s-top"><div class="s-title">${esc(title)}</div><div class="s-prog"><i style="width:${answered/s.qs.length*100}%"></i></div><span class="num small muted">${answered} / ${s.qs.length}</span>${sheetTimerHTML()}
      ${s.kind==="key"?`<button class="btn sm" data-act="key-paste">貼り付けで入力</button><button class="btn sm primary" data-act="sh-close">保存して閉じる</button>`:`<button class="btn sm" data-act="sh-pause">中断（保存）</button><button class="btn sm primary" data-act="sh-finish">終了して採点</button>`}</div>
    <div class="s-body"><div class="s-inner sheet-wrap"><div class="sheet-cur">${s.contOf?`<div class="banner info" style="margin-bottom:14px"><p class="small">前回の続きです。Q${s.qs[s.firstIdx||0]} から解いてください。前回の解答はそのまま残っています${OA.resumeAt?"。再生ボタンを押すと、この問題の位置から音声が流れます":""}。</p></div>`:""}${curHTML()}${hasL?`<div style="margin-top:16px">${oaHTML()}</div>`:""}
      ${s.kind==="key"?`<p class="small muted" style="margin-top:14px">本の正解一覧を見ながら、Q1から順にキーを押すと自動で次へ進みます。入力した正解はこのブラウザにだけ保存されます。</p>`:""}</div>
      <div id="sh-grid">${grid}</div></div></div>`;
}
function sheetRefresh(prevN){
  const n=SHEET.qs[SHEET.idx];
  [prevN,n].forEach(x=>{ if(x==null) return; const el=$(`.bub[data-n="${x}"]`); if(el) el.outerHTML=bubHTML(x); });
  const c=$("#sh-cur"); if(c) c.outerHTML=curHTML();
  const answered=SHEET.qs.filter(q=>SHEET.ans[q]).length; const bar=$("#sheet .s-prog i"); if(bar) bar.style.width=(answered/SHEET.qs.length*100)+"%";
  const cnt=$("#sheet .s-top .num"); if(cnt) cnt.textContent=`${answered} / ${SHEET.qs.length}`;
  const cur=$(`.bub[data-n="${n}"]`); if(cur&&cur.scrollIntoView) cur.scrollIntoView({block:"nearest"});
}
function sheetMark(L){
  const n=SHEET.qs[SHEET.idx]; if(LET.indexOf(L)>=nChoiceQ(n)) return;
  if(SHEET.lock&&SHEET.lock.includes(n)){ toast(`Q${n} は前回採点済みです。`); return sheetMove(1); }
  SHEET.ans[n]=L;
  if(SHEET.kind==="answer"){ const lim=readLimitMin(); if(lim&&n>=101&&SHEET.readStart==null) SHEET.readStart=SHEET.elapsed; if(lim&&n>=101&&SHEET.readStart!=null) SHEET.ot[n]=(SHEET.elapsed-SHEET.readStart)>lim*60000; }
  if(SHEET.kind==="key") keySet(SHEET.book,SHEET.test,n,L);
  sheetMove(1,true);
  const tm=$("#sh-timer"); if(tm) tm.outerHTML=sheetTimerHTML();
}
function sheetMove(d,afterMark){
  const prev=SHEET.qs[SHEET.idx];
  SHEET.idx=Math.max(0,Math.min(SHEET.qs.length-1,SHEET.idx+d));
  sheetRefresh(prev); if(SHEET.kind==="answer"){ SHEET.ets=Date.now(); S.mockDraft=SHEET; save(true); }
}
function keySet(b,t,n,L){ const bk=books()[b]; let k=(bk.keys[t]||"").padEnd(200,"."); k=k.slice(0,n-1)+(L||".")+k.slice(n); bk.keys[t]=k.replace(/\.+$/,""); (bk.kts=bk.kts||{})[t]=Date.now(); save(true); }
// 途中の解答データを終わらせる（ほかの端末から戻ってこないよう印を残す）
function dropDraft(){ if(S.mockDraft){ (S.gone=S.gone||{})[S.mockDraft.id]=1; } S.mockDraft=null; }
function closeSheet(){ clearInterval(sheetTimer); OA.stop(); SHEET=null; try{ SYNC.schedule(500); }catch(e){} const r=$("#sheet"); r.hidden=true; r.innerHTML=""; document.body.style.overflow=""; render(); }
function sheetKey(e){
  if(!SHEET) return false;
  const k=e.key.toLowerCase();
  if(SHEET.done){ if(k==="escape"){ closeSheet(); return true; } return false; }
  if(e.metaKey||e.ctrlKey||e.altKey) return false;
  if(["a","b","c","d"].includes(k)||["1","2","3","4"].includes(k)){ sheetMark(LET["abcd1234".indexOf(k)%4]); e.preventDefault(); return true; }
  if(k==="arrowright"||k==="enter"){ sheetMove(1); e.preventDefault(); return true; }
  if(k==="arrowleft"){ sheetMove(-1); e.preventDefault(); return true; }
  if(k==="arrowdown"||k==="arrowup"){ sheetMove(k==="arrowdown"?10:-10); e.preventDefault(); return true; }
  if(k==="backspace"||k==="delete"){ const n=SHEET.qs[SHEET.idx]; delete SHEET.ans[n]; if(SHEET.kind==="key") keySet(SHEET.book,SHEET.test,n,null); sheetRefresh(); e.preventDefault(); return true; }
  if(k==="f"&&SHEET.kind==="answer"){ const n=SHEET.qs[SHEET.idx]; SHEET.flag[n]=!SHEET.flag[n]; sheetRefresh(); e.preventDefault(); return true; }
  if(k===" "){ OA.toggle(); e.preventDefault(); return true; }
  if(k==="escape"){ e.preventDefault(); MACT[SHEET.kind==="key"?"sh-close":"sh-pause"](); return true; }
  return false;
}

/* ---------- 採点と記録 ---------- */
function finishSheet(partial){
  const s=SHEET; clearInterval(sheetTimer); OA.stop(); OA.resumeAt=null;
  if(s.contOf){ const m=S.mocks.find(x=>x.id===s.contOf); if(m) return finishContinued(s,m,partial); }
  if(partial){ s.qs=s.qs.filter(n=>s.ans[n]); }
  const m={id:s.id,date:today(),book:s.book,test:s.test,mode:s.mode,parts:s.parts,qs:s.qs,ans:s.ans,flag:s.flag,ms:Object.fromEntries(Object.entries(s.ms).map(([k,v])=>[k,Math.round(v)])),ot:s.ot,
    min:Math.max(1,Math.round(s.elapsed/60000)),readMin:s.readStart!=null?Math.round((s.elapsed-s.readStart)/60000):null,tags:{},causes:{},conv:null,graded:false,partial:!!partial};
  S.mocks.push(m); dropDraft();
  if(missingKeys(m).length===0) applyGrade(m);
  save(true);
  SHEET={done:true,result:m.id,book:m.book,test:m.test}; renderSheet();
}
/* 途中で終えた模試を「解答した問題だけ」の記録に直す。未解答分の解答記録は取り消し、他の端末にも伝える */
function trimMock(m){
  const removed=m.qs.filter(n=>!m.ans[n]); if(!removed.length) return;
  m.qs=m.qs.filter(n=>m.ans[n]); m.partial=true; m.ets=Date.now(); removed.forEach(n=>{ delete m.causes[n]; });
  S.voids=S.voids||{}; const qids=new Set(removed.map(n=>`ofc:${m.book}:${m.test}:${n}`));
  qids.forEach(q=>{ S.voids[m.id+"|"+q]=1; });
  S.attempts=S.attempts.filter(a=>!(a.sid===m.id&&qids.has(a.qid)));
  const still=new Set(S.attempts.map(a=>a.qid)); qids.forEach(q=>{ if(!still.has(q)) delete S.srs[q]; });
  const k=keyOf(m.book,m.test), c=m.qs.filter(n=>m.ans[n]===k[n-1]).length;
  const ses=S.sessions.find(x=>x.id===m.id); if(ses){ ses.n=m.qs.length; ses.c=c; ses.ets=Date.now(); }
  S.scores=S.scores.filter(r=>r.sid!==m.id);
  rebuildDaily(S); save(true);
}
function finishContinued(s,m,partial){
  const before=new Set(m.qs), take=s.qs.filter(n=>!before.has(n)&&(!partial||s.ans[n]));
  for(const n of take){ if(s.ans[n]) m.ans[n]=s.ans[n]; if(s.flag[n]) m.flag[n]=true; if(s.ms[n]) m.ms[n]=Math.round(s.ms[n]); if(s.ot&&s.ot[n]) (m.ot=m.ot||{})[n]=true; }
  m.qs=[...before,...take].sort((a,b)=>a-b);
  const add=Math.max(1,Math.round((s.elapsed-(s.baseElapsed||0))/60000));
  m.min=(m.min||0)+add; if(s.readStart!=null) m.readMin=Math.round((s.elapsed-s.readStart)/60000);
  m.partial=m.qs.length<sheetQs(m.parts).length; m.ets=Date.now();
  const sid=m.id+"-c"+Date.now().toString(36), d=today();
  const c=missingKeys(m).length?0:gradeQs(m,take,sid,d);
  S.sessions.push({id:sid,d,mode:"mock",title:`模試（続き）：${testLabel(m.book,m.test)}`,n:take.length,c,min:add});
  S.scores=S.scores.filter(r=>r.sid!==m.id); if(!m.partial) mockScoreRow(m);
  dropDraft(); rebuildDaily(S); save(true);
  SHEET={done:true,result:m.id,book:m.book,test:m.test}; renderSheet();
  toast(`${take.length}問を追加で採点しました。`);
}
function missingKeys(m){ const k=keyOf(m.book,m.test); return m.qs.filter(n=>!/[A-D]/.test(k[n-1]||"")); }
function mockStats(m){
  const k=keyOf(m.book,m.test), out={L:{n:0,c:0},R:{n:0,c:0},parts:{},wrong:[],un:0,flag:{n:0,c:0},ot:{n:0,c:0}};
  for(const n of m.qs){ const p=partOfQ(n), key=k[n-1], a=m.ans[n], ok=!!a&&a===key, sec=p<=4?"L":"R";
    out[sec].n++; if(ok) out[sec].c++; const pp=out.parts[p]||(out.parts[p]={n:0,c:0}); pp.n++; if(ok) pp.c++;
    if(!a) out.un++; if(m.flag[n]){ out.flag.n++; if(ok) out.flag.c++; } if(m.ot&&m.ot[n]){ out.ot.n++; if(ok) out.ot.c++; }
    if(!ok) out.wrong.push(n); }
  const full=m.qs.length===200;
  out.estL=out.L.n?scale(out.L.c/out.L.n):null; out.estR=out.R.n?scale(out.R.c/out.R.n):null;
  out.score=m.conv&&m.conv.L!=null&&m.conv.R!=null?{L:m.conv.L,R:m.conv.R,T:m.conv.L+m.conv.R,src:"換算表"}:(out.estL!=null&&out.estR!=null?{L:out.estL,R:out.estR,T:out.estL+out.estR,src:"アプリ推定"}:null);
  out.full=full; return out;
}
function mockCause(m,n){ const p=partOfQ(n); if(!m.ans[n]||(m.ot&&m.ot[n])) return "time"; if(p<=4) return "listening"; if(p===5) return "grammar"; if(p===7&&(m.ms[n]||0)>90000) return "speed"; return "context"; }
function gradeQs(m,list,sid,d){
  const k=keyOf(m.book,m.test); let c=0;
  for(const n of list){ const p=partOfQ(n), ok=!!m.ans[n]&&m.ans[n]===k[n-1]; if(ok) c++;
    const qid=`ofc:${m.book}:${m.test}:${n}`, cause=ok?null:mockCause(m,n);
    if(!ok) m.causes[n]=cause;
    S.attempts.push({ts:Date.now(),qid,uid:`ofc:${m.book}:${m.test}`,part:p,tags:[m.tags[n]||"X-P"+p],diff:2,ok,ch:m.ans[n]?LET.indexOf(m.ans[n]):null,ms:m.ms[n]||0,d,mode:"mock",cause,ev:null,ot:!!(m.ot&&m.ot[n]),sid,src:"official"});
    srsUpdate(qid,ok,cause); S.seen[qid]=d; }
  if(S.attempts.length>8000) S.attempts=S.attempts.slice(-8000);
  return c;
}
/* 途中で終えた模試を、続きから解く */
async function continueMock(m){
  if(S.mockDraft) return toast("途中のテストがあります。再開するか破棄してから始めてください。");
  if(!m.partial&&m.qs.some(n=>!m.ans[n])) trimMock(m);
  const all=sheetQs(m.parts), done=new Set(m.qs.filter(n=>m.ans[n]));
  const first=all.findIndex(n=>!done.has(n)); if(first<0) return toast("すべて解答済みです。");
  const el=(m.min||0)*60000;
  const sh={kind:"answer",book:m.book,test:m.test,mode:m.mode,parts:m.parts,qs:all,ans:{...m.ans},flag:{...m.flag},ms:{...m.ms},ot:{...(m.ot||{})},
    idx:first,firstIdx:first,elapsed:el,baseElapsed:el,readStart:m.readMin!=null?el-m.readMin*60000:null,id:m.id+"~c"+Date.now().toString(36),contOf:m.id,lock:[...done],date:today()};
  await startSheet({resume:sh});
  const n=all[first]; OA.resumeAt=null;
  if(partOfQ(n)<=4){ const l=segList(m.book,m.test,n); if(l&&l[0]) OA.resumeAt={i:l[0].i,s:l[0].s}; renderSheet(); }
}
function applyGrade(m){
  if(m.graded) return;
  const k=keyOf(m.book,m.test), d=m.date, rec=dayRec(d);
  let c=0;
  for(const n of m.qs){ const p=partOfQ(n), ok=!!m.ans[n]&&m.ans[n]===k[n-1]; if(ok) c++;
    const qid=`ofc:${m.book}:${m.test}:${n}`, cause=ok?null:mockCause(m,n);
    if(!ok) m.causes[n]=cause;
    S.attempts.push({ts:Date.now(),qid,uid:`ofc:${m.book}:${m.test}`,part:p,tags:[m.tags[n]||"X-P"+p],diff:2,ok,ch:m.ans[n]?LET.indexOf(m.ans[n]):null,ms:m.ms[n]||0,d,mode:"mock",cause,ev:null,ot:!!(m.ot&&m.ot[n]),sid:m.id,src:"official"});
    srsUpdate(qid,ok,cause); S.seen[qid]=d; }
  if(S.attempts.length>8000) S.attempts=S.attempts.slice(-8000);
  rec.min+=m.min; rec.q+=m.qs.length; rec.c+=c;
  S.sessions.push({id:m.id,d,mode:"mock",title:`模試：${testLabel(m.book,m.test)}`,n:m.qs.length,c,min:m.min});
  m.graded=true; mockScoreRow(m);
}
function mockScoreRow(m){
  const st=mockStats(m); if(!st.score||!st.full) return;
  const row={d:m.date,L:st.score.L,R:st.score.R,T:st.score.T,src:"模試",sid:m.id};
  const i=S.scores.findIndex(r=>r.sid===m.id); if(i>=0) S.scores[i]=row; else S.scores.push(row);
}
function updateMockAttempt(m,n,field,val){
  const qid=`ofc:${m.book}:${m.test}:${n}`, a=S.attempts.find(x=>x.sid===m.id&&x.qid===qid);
  m.ets=Date.now(); if(a) a.cts=Date.now();
  if(field==="tag"){ m.tags[n]=val; if(a) a.tags=[val]; }
  if(field==="cause"){ m.causes[n]=val; if(a) a.cause=val; if(S.srs[qid]) S.srs[qid].cause=val; }
  save(true);
}
function renderMockResult(id){
  const m=S.mocks.find(x=>x.id===id), root=$("#sheet"); if(!m) return closeSheet();
  const miss=missingKeys(m), st=mockStats(m), k=keyOf(m.book,m.test);
  root.hidden=false; document.body.style.overflow="hidden";
  const tagOpts=n=>{ const p=partOfQ(n), area=p<=4?["listening"]:p===5?["grammar","vocab"]:["reading","grammar","vocab"]; return ["X-P"+p,...Object.keys(TAGS).filter(t=>!t.startsWith("X-")&&t!=="V-drill"&&area.includes(tagArea(t)))]; };
  const sc=st.score;
  root.innerHTML=`<div class="s-top"><div class="s-title">結果：${esc(testLabel(m.book,m.test))}（${md(m.date)}）</div><div style="flex:1"></div><button class="btn sm primary" data-act="sh-close">閉じる</button></div>
  <div class="s-body"><div class="s-inner" style="max-width:960px;display:flex;flex-direction:column;gap:18px">
  ${miss.length?`<div class="banner warn"><p><b>正解が ${miss.length}問分 未入力のため、まだ採点できません。</b> あなたの解答は保存済みです。本の正解一覧を入力すると採点されます。</p><button class="btn primary" data-act="key-edit" data-b="${esc(m.book)}" data-t="${m.test}" data-after="${m.id}">正解を入力する</button></div>`:""}
  ${!miss.length&&!m.graded?`<div class="banner info"><p>正解の入力がそろいました。</p><button class="btn primary" data-act="mock-grade" data-id="${m.id}">採点する</button></div>`:""}
  ${m.graded&&!m.partial&&st.un>=20?`<div class="banner warn"><p>未解答が <b>${st.un}問</b> あり、不正解として記録されています。途中でやめた場合は、解答した ${m.qs.length-st.un}問だけの記録に直せます（スコアと未解答分の復習登録は取り消されます）。</p><button class="btn" data-act="mock-trim" data-id="${m.id}">解答した問題だけの記録にする</button></div>`:""}
  ${(()=>{ const rest=sheetQs(m.parts).filter(n=>!m.ans[n]||!m.qs.includes(n)); return m.graded&&rest.length&&(m.partial||st.un>0)?`<div class="banner info"><p>${m.partial?`途中までの記録です（${m.qs.length}問・スコアは未記録）。`:""}<b>Q${rest[0]}</b> から続きを解けます。前回の解答はそのまま残り、続きの分を足して1回分の記録になります。</p><button class="btn primary" data-act="mock-continue" data-id="${m.id}">Q${rest[0]} から続きを解く</button></div>`:""; })()}
  ${m.graded?`<div class="card"><div class="grid g4">
    <div class="kpi"><span class="lab">Listening</span><span class="val">${st.L.c}<small>/ ${st.L.n}</small></span><span class="sub">${pct(st.L.c,st.L.n)??"—"}%</span></div>
    <div class="kpi"><span class="lab">Reading</span><span class="val">${st.R.c}<small>/ ${st.R.n}</small></span><span class="sub">${pct(st.R.c,st.R.n)??"—"}%${m.readMin!=null?`・${m.readMin}分使用`:""}</span></div>
    <div class="kpi"><span class="lab">スコア（${sc?sc.src:"—"}）</span><span class="val">${sc?sc.T:"—"}<small>/ 990</small></span><span class="sub">${sc?`L ${sc.L}・R ${sc.R}`:"L・R両方を解くと表示"}</span></div>
    <div class="kpi"><span class="lab">未解答・自信なし</span><span class="val">${st.un}<small>問</small></span><span class="sub">自信なし ${st.flag.n}問のうち正解 ${st.flag.c}${st.ot.n?`・時間切れ後 ${st.ot.n}問`:""}</span></div></div>
    <div class="row" style="margin-top:14px;gap:8px"><span class="small">本の換算表のスコア（任意）</span>
      <label class="small row" style="gap:4px">L <input type="number" id="cv-l" min="5" max="495" step="5" style="width:84px" value="${m.conv?m.conv.L??"":""}"></label>
      <label class="small row" style="gap:4px">R <input type="number" id="cv-r" min="5" max="495" step="5" style="width:84px" value="${m.conv?m.conv.R??"":""}"></label>
      <button class="btn sm" data-act="mock-conv" data-id="${m.id}">保存</button><span class="small muted">入力すると、アプリの推定ではなく換算表の値で記録します。</span></div></div>
  <div class="card"><h2>Part別の正答率 <span class="muted">縦線＝90%</span></h2>${bars(Object.entries(st.parts).map(([p,o])=>({label:PARTS[p].short,v:pct(o.c,o.n),sub:`${o.c}/${o.n}`,color:isListen(+p)?"var(--c-listen)":"var(--c-read)"})),{target:90})}</div>
  <div class="card"><h2>間違えた問題 <span class="muted">${st.wrong.length}問・復習リストに追加済み</span></h2>
    <p class="small muted" style="margin-bottom:10px">本の解説を読みながら、分野と原因を選んでください。弱点分析に反映され、分野を選ぶと収録問題から類題を出せるようになります。「▶ 音声」でその問題の音声だけを聞き直せます（Part 3・4 は会話と設問の読み上げ）。</p>
    ${st.wrong.some(n=>partOfQ(n)<=4)&&!(OA.key===audioKey(m.book,m.test)&&OA.tracks.length)?`<div class="banner" style="margin-bottom:10px"><p class="small">この端末にはこのテストの音声が読み込まれていないため、問題ごとの音声を再生できません。読み込むと、ここから聞き直せます。</p><label class="btn sm" for="oa-file">音声を読み込む</label><input type="file" id="oa-file" multiple accept="audio/*,.mp3,.m4a,.wav" hidden></div>`:""}
    ${st.wrong.length?`<div class="tbl-wrap"><table><thead><tr><th>問題</th><th>あなた</th><th>正解</th><th>音声</th><th>分野</th><th>原因</th><th class="n">時間</th></tr></thead><tbody>${st.wrong.map(n=>`<tr><td class="num">Q${n} <span class="small muted">P${partOfQ(n)}</span>${m.flag[n]?' <span class="chip warn">?</span>':""}</td><td class="num">${m.ans[n]||"—"}</td><td class="num" style="color:var(--good);font-weight:600">${k[n-1]}</td>
      <td>${segList(m.book,m.test,n)?segBtn(m.book,m.test,n):`<span class="small muted">—</span>`}</td>
      <td><select data-act="mock-tag" data-id="${m.id}" data-n="${n}" style="width:auto;max-width:200px">${tagOpts(n).map(t=>`<option value="${t}" ${(m.tags[n]||"X-P"+partOfQ(n))===t?"selected":""}>${esc(tagLabel(t))}</option>`).join("")}</select></td>
      <td><select data-act="mock-cause" data-id="${m.id}" data-n="${n}" style="width:auto">${Object.entries(CAUSES).map(([c,v])=>`<option value="${c}" ${m.causes[n]===c?"selected":""}>${v[0]}</option>`).join("")}</select></td>
      <td class="n">${m.ms[n]?(m.ms[n]/1000).toFixed(0)+"s":"—"}</td></tr>`).join("")}</tbody></table></div>`:`<div class="empty">全問正解です。</div>`}</div>`:""}
  <div class="card"><h2>あなたの解答 <span class="muted">緑＝正解・赤＝不正解・？＝自信なし</span></h2><div id="sh-grid">${OFC_PARTS.filter(([p])=>m.parts.includes(p)).map(([p,a,b])=>`<div class="bub-part"><div class="small muted" style="margin:10px 0 4px">${esc(PARTS[p].name)}</div><div class="bubs">${[...Array(b-a+1)].map((_,i)=>{ const n=a+i, ans=m.ans[n], key=k[n-1], ok=ans&&ans===key; return `<span class="bub ${/[A-D]/.test(key||"")?(ok?"ok":"ng"):""}${m.flag[n]?" flag":""}"><span>${n}</span><b>${ans||"—"}</b></span>`; }).join("")}</div></div>`).join("")}</div></div>
  </div></div>`;
}

/* ---------- 画面 ---------- */
VIEWS.mock=function(){
  const B=books(), dr=S.mockDraft, AI=S.audioIdx||{};
  const tests=Object.entries(B).flatMap(([b,bk])=>[1,2].map(t=>[b,t,bk]));
  const done=S.mocks.filter(m=>m.graded);
  const sc=done.map(m=>({m,st:mockStats(m)})).filter(x=>x.st.score&&x.st.full);
  return `<div class="page-head"><div><h1>公式問題集</h1><p>手持ちの公式問題集を本と音声で解き、解答をマークシートに入力して採点・記録します。</p></div></div>
  ${storageBanner()}
  ${dr?`<div class="banner info"><p><b>途中のテストがあります：</b>${esc(testLabel(dr.book,dr.test))}（${dr.qs.filter(n=>dr.ans[n]).length} / ${dr.qs.length}問 解答・${mmss(dr.elapsed)} 経過）</p><button class="btn" data-act="mock-discard">破棄</button>${dr.qs.some(n=>dr.ans[n])?`<button class="btn" data-act="draft-to-key">正解として登録し直す</button>`:""}<button class="btn primary" data-act="mock-resume">再開する</button></div>
    ${dr.mode==="input"&&keyCount(dr.book,dr.test)<dr.qs.filter(n=>dr.ans[n]).length&&dr.qs.filter(n=>dr.ans[n]).length>=50?`<div class="banner warn"><p>この途中データは「解答だけ入力」に ${dr.qs.filter(n=>dr.ans[n]).length}問 入っていますが、${esc(testLabel(dr.book,dr.test))} の正解は ${keyCount(dr.book,dr.test)}問 しか入っていません。<b>本の正解一覧を、解答の欄に入れてしまっていませんか？</b> その場合は「正解として登録し直す」を押すと、打ち直さずに正解へ移せます。</p></div>`:""}`:""}
  <div class="grid g2">${tests.map(([b,t,bk])=>{ const kc=keyCount(b,t), ai=AI[audioKey(b,t)], ms=S.mocks.filter(m=>m.book===b&&m.test===t), last=ms[ms.length-1], lst=last&&last.graded?mockStats(last):null;
    return `<div class="card"><h2>${esc(bk.name)} TEST ${t} <span class="muted">${ms.length?`${ms.length}回・前回 ${md(last.date)}${lst&&lst.score?`・${lst.score.T}点`:""}`:"未受験"}</span></h2>
      <div class="row small" style="gap:6px;margin-bottom:12px">${kc===200?'<span class="chip good">正解 200/200 入力済み</span>':`<span class="chip ${kc?"warn":""}">正解 ${kc}/200</span>`}${ai?`<span class="chip good">音声 ${ai.n}トラック（この端末）</span>`:OFC_AUDIO[audioKey(b,t)]?'<span class="chip good">音声 保存済み（全端末）</span>':'<span class="chip">音声 未登録</span>'}</div>
      <div class="row" style="gap:6px"><button class="btn primary" data-act="mock-start" data-b="${esc(b)}" data-t="${t}" data-mode="full">本番形式で解く</button><button class="btn" data-act="mock-parts" data-b="${esc(b)}" data-t="${t}">Partを選ぶ</button><button class="btn" data-act="mock-start" data-b="${esc(b)}" data-t="${t}" data-mode="input">解答だけ入力</button></div>
      <div class="row" style="gap:6px;margin-top:8px"><button class="btn sm" data-act="key-edit" data-b="${esc(b)}" data-t="${t}">正解を入力</button><label class="btn sm" for="au-${esc(b)}-${t}">音声を読み込む</label><input type="file" id="au-${esc(b)}-${t}" data-audio="${esc(b)}|${t}" multiple accept="audio/*,.mp3,.m4a,.wav" hidden>${ai?`<button class="btn sm ghost" data-act="audio-del" data-b="${esc(b)}" data-t="${t}">音声を削除</button>`:""}</div></div>`; }).join("")}</div>
  <div class="card"><h2>問題集を追加</h2><div class="row"><input type="text" id="bk-name" placeholder="例：公式問題集11" style="max-width:260px"><button class="btn" data-act="book-add">追加</button><span class="small muted">TEST 1・2 の2回分が追加されます。</span></div></div>
  <div class="card"><h2>模試の記録 <span class="muted">${S.mocks.length}回</span></h2>
    ${sc.length>=2?lineChart({labels:sc.map(x=>md(x.m.date)),series:[{name:"スコア",color:"var(--accent)",vals:sc.map(x=>x.st.score.T)},{name:"Listening",color:"var(--c-listen)",vals:sc.map(x=>x.st.score.L*2)},{name:"Reading",color:"var(--c-read)",vals:sc.map(x=>x.st.score.R*2)}],min:scMin(sc.map(x=>({T:Math.min(x.st.score.T,x.st.score.L*2,x.st.score.R*2)}))),max:990,target:S.profile.target,label:"模試スコアの推移"})+`<p class="small muted">L・R の線は比べやすいよう2倍して表示しています。</p>`:""}
    ${S.mocks.length?`<div class="tbl-wrap"><table><thead><tr><th>日付</th><th>問題集</th><th>形式</th><th class="n">L</th><th class="n">R</th><th class="n">スコア</th><th class="n">Reading時間</th><th></th></tr></thead><tbody>${S.mocks.slice().reverse().map(m=>{ const st=m.graded?mockStats(m):null;
      return `<tr><td class="num">${md(m.date)}</td><td>${esc(testLabel(m.book,m.test))}</td><td class="small">${{full:"本番形式",parts:"Part指定",input:"解答入力"}[m.mode]}${m.partial?`（途中・${m.qs.length}問）`:""}</td><td class="n">${st?`${st.L.c}/${st.L.n}`:"—"}</td><td class="n">${st?`${st.R.c}/${st.R.n}`:"—"}</td><td class="n">${st&&st.score?`${st.score.T}${st.score.src==="換算表"?"":"*"}`:m.graded?"—":"未採点"}</td><td class="n">${m.readMin!=null?m.readMin+"分":"—"}</td><td><div class="row" style="gap:4px;flex-wrap:nowrap">${m.graded&&(m.partial||m.qs.some(n=>!m.ans[n]))?`<button class="btn sm" data-act="mock-continue" data-id="${m.id}">続き</button>`:""}<button class="btn sm" data-act="mock-open" data-id="${m.id}">結果</button></div></td></tr>`; }).join("")}</tbody></table></div><p class="small muted" style="margin-top:6px">* はアプリの推定スコア（換算表の値を入力すると置き換わります）。</p>`:`<div class="empty">まだ記録がありません。</div>`}</div>
  <div class="card"><h2>使い方</h2><ol class="small stack" style="margin:0;padding-left:20px">
    <li>「正解を入力」で、本の正解一覧をQ1から順にキーで入力します（貼り付けも可）。1回入れれば何度でも採点に使えます。</li>
    <li>音声は、本に書かれた案内（音声ダウンロード、または公式教材アプリ）から入手してください。ファイルがあれば「音声を読み込む」でまとめて選ぶと、このブラウザに保存され、マークシート画面でファイル名順に連続再生できます。</li>
    <li>「本番形式で解く」を押し、問題は本で解いて、答えをマークシートに入力します。Reading に入ると75分のタイマーが動きます。途中で閉じても続きから再開できます。</li>
    <li>採点後、間違えた問題は「公式12 TEST1 Q147」のような番号で復習リストに入り、弱点分析と推定スコアに反映されます。</li>
  </ol><p class="small muted" style="margin-top:10px">問題文と音声はアプリに含めていません。入力した正解・解答・読み込んだ音声は、このブラウザの中だけに保存されます。</p></div>`;
};
function partsModal(b,t){
  showModal(`<h2>Partを選んで解く</h2><p class="small">${esc(testLabel(b,t))}。Reading を含む場合は、選んだPartに合わせた目安時間（Part 5：10分・Part 6：8分・Part 7：57分）でタイマーが動きます。</p>
    <div class="row">${[1,2,3,4,5,6,7].map(p=>`<label class="row small" style="gap:4px"><input type="checkbox" class="pp" value="${p}" ${p>=5?"checked":""}> Part ${p}</label>`).join("")}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-act="m-close">やめる</button><button class="btn primary" data-act="mock-start" data-b="${esc(b)}" data-t="${t}" data-mode="parts">始める</button></div>`);
}
const MACT={
  "mock-start":b=>{ let parts; if(b.dataset.mode==="parts"){ parts=$$(".pp:checked").map(x=>+x.value); if(!parts.length) return toast("Partを1つ以上選んでください。"); closeModal(); }
    if(S.mockDraft) return toast("途中のテストがあります。再開するか破棄してから始めてください。");
    startSheet({kind:"answer",book:b.dataset.b,test:+b.dataset.t,mode:b.dataset.mode,parts}); },
  "mock-parts":b=>partsModal(b.dataset.b,+b.dataset.t),
  "mock-resume":()=>startSheet({resume:S.mockDraft}),
  "mock-discard":b=>{ if(!b.dataset.sure){ b.dataset.sure="1"; b.textContent="本当に破棄"; return; } dropDraft(); save(true); render(); },
  "draft-to-key":()=>{ const dr=S.mockDraft; if(!dr) return; const kc=keyCount(dr.book,dr.test), n=dr.qs.filter(q=>dr.ans[q]).length;
    confirmBox("入力した答えを正解として登録しますか？",`${esc(testLabel(dr.book,dr.test))} の「解答」に入れた ${n}問を、このテストの<b>正解</b>として登録し、解答データのほうは削除します。${kc?`<br><b>いま入っている正解 ${kc}問は上書きされます。</b>`:""}`,
      `<button class="btn" data-act="m-close">やめる</button><button class="btn primary" data-act="draft-to-key-ok">正解として登録</button>`); },
  "draft-to-key-ok":()=>{ const dr=S.mockDraft; if(!dr) return closeModal(); const bk=books()[dr.book]; let k="";
    for(let q=1;q<=200;q++){ const L=dr.ans[q]; k+=(L&&LET.indexOf(L)<nChoiceQ(q))?L:"."; }
    bk.keys[dr.test]=k.replace(/\.+$/,""); (bk.kts=bk.kts||{})[dr.test]=Date.now(); dropDraft(); save(true); closeModal(); render();
    toast(`${testLabel(dr.book,dr.test)} の正解を ${keyCount(dr.book,dr.test)}問 登録しました。`); },
  "key-edit":b=>{ closeSheetQuiet(); startSheet({kind:"key",book:b.dataset.b,test:+b.dataset.t,mode:"input",after:b.dataset.after}).then(()=>{ if(b.dataset.after) SHEET.after=b.dataset.after; }); },
  "key-paste":()=>showModal(`<h2>正解を貼り付けで入力</h2><p class="small">A〜D の文字を順番に貼り付けてください（空白・数字・記号は無視します）。開始番号から順に入ります。</p>
    <label class="fld" for="kp-start">開始番号<input type="number" id="kp-start" min="1" max="200" value="${SHEET?SHEET.qs[SHEET.idx]:1}" style="max-width:120px"></label>
    <textarea id="kp-text" rows="6" placeholder="例：ACBD BDCA ..."></textarea><div class="row" style="justify-content:flex-end"><button class="btn" data-act="m-close">やめる</button><button class="btn primary" data-act="key-paste-ok">入力する</button></div>`),
  "key-paste-ok":()=>{ const letters=($("#kp-text").value.toUpperCase().match(/[A-D]/g)||[]); let n=+$("#kp-start").value||1, bad=0, cnt=0;
    for(const L of letters){ if(n>200) break; if(LET.indexOf(L)>=nChoiceQ(n)){ bad++; } else { keySet(SHEET.book,SHEET.test,n,L); SHEET.ans[n]=L; cnt++; } n++; }
    closeModal(); renderSheet(); toast(`${cnt}問の正解を入力しました${bad?`（Part 2 に D があったため ${bad}問を除外）`:""}。`); },
  "sh-go":b=>{ const prev=SHEET.qs[SHEET.idx]; const i=SHEET.qs.indexOf(+b.dataset.n); if(i>=0){ SHEET.idx=i; sheetRefresh(prev); } },
  "sh-mark":b=>sheetMark(b.dataset.l),
  "sh-move":b=>sheetMove(+b.dataset.d),
  "sh-clear":()=>{ const n=SHEET.qs[SHEET.idx]; delete SHEET.ans[n]; if(SHEET.kind==="key") keySet(SHEET.book,SHEET.test,n,null); sheetRefresh(); },
  "sh-flag":()=>{ const n=SHEET.qs[SHEET.idx]; SHEET.flag[n]=!SHEET.flag[n]; sheetRefresh(); },
  "sh-pause":()=>{ SHEET.ets=Date.now(); S.mockDraft=SHEET; save(true); toast("保存しました。「公式問題集」から再開できます。"); closeSheet(); },
  "sh-finish":()=>{ const un=SHEET.qs.filter(n=>!SHEET.ans[n]).length, done=SHEET.qs.length-un;
    if(!un) return confirmBox("終了して採点しますか？","すべての問題に解答済みです。",`<button class="btn" data-act="m-close">戻る</button><button class="btn primary" data-act="sh-finish-ok">採点する</button>`);
    confirmBox("終了して採点しますか？",`未解答が ${un}問あります。<br>・<b>解答した問題だけ採点</b>：途中までの練習として、解いた ${done}問だけを記録します（スコアは出しません）。<br>・<b>未解答も含めて採点</b>：本番と同じく、未解答を不正解（時間切れ）として記録します。`,
      `<button class="btn" data-act="m-close">戻る</button><button class="btn" data-act="sh-finish-ok">未解答も含めて採点</button>${done?`<button class="btn primary" data-act="sh-finish-part">解答した${done}問だけ採点</button>`:""}`); },
  "sh-finish-ok":()=>{ closeModal(); finishSheet(false); },
  "sh-finish-part":()=>{ closeModal(); finishSheet(true); },
  "mock-continue":b=>{ const m=S.mocks.find(x=>x.id===b.dataset.id); if(m) continueMock(m); },
  "mock-trim":b=>{ const m=S.mocks.find(x=>x.id===b.dataset.id); if(!b.dataset.sure){ b.dataset.sure="1"; b.textContent="本当に変更する"; return; } trimMock(m); renderSheet(); toast("解答した問題だけの記録に変えました。"); },
  "sh-close":()=>{ const after=SHEET&&SHEET.after; if(after){ const m=S.mocks.find(x=>x.id===after); clearInterval(sheetTimer); SHEET={done:true,result:after,book:m.book,test:m.test}; return renderSheet(); } closeSheet(); },
  "mock-open":async b=>{ const m=S.mocks.find(x=>x.id===b.dataset.id); await ensureOA(m.book,m.test); SHEET={done:true,result:m.id,book:m.book,test:m.test}; renderSheet(); },
  "seg-play":async b=>{ const bk=b.dataset.b, t=+b.dataset.t, n=+b.dataset.n, key=`seg:${bk}:${t}:${n}`;
    if(OA.segKey===key&&OA.playing){ OA.stop(); segRefresh(); return; }
    await ensureOA(bk,t); const l=segList(bk,t,n); if(!l) return toast("このテストの音声がこの端末に読み込まれていません。「公式問題集」で音声を読み込んでください。");
    AUD.stop(); OA.playSegs(l,key); },
  "mock-grade":b=>{ const m=S.mocks.find(x=>x.id===b.dataset.id); applyGrade(m); save(true); renderSheet(); toast("採点しました。"); },
  "mock-conv":b=>{ const m=S.mocks.find(x=>x.id===b.dataset.id); const L=$("#cv-l").value, R=$("#cv-r").value; const ok=v=>v===""||(+v>=5&&+v<=495);
    if(!ok(L)||!ok(R)) return toast("スコアは 5〜495 で入力してください。"); m.ets=Date.now(); m.conv={L:L===""?null:Math.round(+L/5)*5,R:R===""?null:Math.round(+R/5)*5}; mockScoreRow(m); save(true); renderSheet(); toast("換算スコアを保存しました。"); },
  "book-add":()=>{ const nm=$("#bk-name").value.trim(); if(!nm) return toast("問題集の名前を入力してください。"); const id="b"+Date.now().toString(36); books()[id]={name:nm,keys:{1:"",2:""}}; save(); render(); },
  "audio-del":async b=>{ const k=audioKey(b.dataset.b,b.dataset.t); delete AUDIO_MEM[k]; try{ await IDB.del(k); }catch(e){} if(S.audioIdx) delete S.audioIdx[k]; save(); render(); toast("音声を削除しました。"); },
  "oa-toggle":()=>OA.toggle(),
  "oa-part":b=>{ const i=OA.firstOfPart(+b.dataset.p); if(i>=0){ OA.resumeAt=null; OA.play(i); } },
  "oa-fromq":b=>{ if(!OA.playFromQ(SHEET.book,SHEET.test,+b.dataset.n)) toast("この問題の音声の位置が分かりません。"); }, "oa-prev":()=>OA.play(OA.i-1), "oa-next":()=>OA.play(OA.i+1), "oa-seek":b=>OA.seek(+b.dataset.d)
};
window.addEventListener("pagehide",()=>{ if(SHEET&&!SHEET.done&&SHEET.kind==="answer"){ SHEET.ets=Date.now(); S.mockDraft=SHEET; save(true); } });
document.addEventListener("visibilitychange",()=>{ if(document.hidden&&SHEET&&!SHEET.done&&SHEET.kind==="answer"){ SHEET.ets=Date.now(); S.mockDraft=SHEET; save(true); } });
function closeSheetQuiet(){ if(SHEET&&SHEET.done){ SHEET=null; } }
document.addEventListener("change",e=>{
  const t=e.target;
  if(t.dataset&&t.dataset.audio){ const [b,tt]=t.dataset.audio.split("|"); audioSave(b,+tt,t.files); t.value=""; }
  if(t.id==="oa-file"&&SHEET){ audioSave(SHEET.book,SHEET.test,t.files); t.value=""; }
  if(t.dataset.act==="oa-track") OA.play(+t.value);
  if(t.dataset.act==="oa-rate") OA.rate(+t.value);
  if(t.dataset.act==="oa-auto") OA.auto=t.checked;
  if(t.dataset.act==="mock-tag"||t.dataset.act==="mock-cause"){ const m=S.mocks.find(x=>x.id===t.dataset.id); updateMockAttempt(m,+t.dataset.n,t.dataset.act==="mock-tag"?"tag":"cause",t.value); }
});
/* ============================================================
   端末間の同期（Mac・iPhone・iPad で記録を共通にする）
   学習データを、このページの保存領域のうち本人だけが読み書きできる場所
   （data/users/<あなたのid>/）に保存する。各端末の LocalStorage は手元の控え。
   キーごとに約180KBずつ分けて保存し、変わった部分だけ書き込む。
   同時に使っても記録が消えないよう、取り込み時は両方を合わせる（マージ）。
   ============================================================ */
const SYNC_SKIP=new Set(["audioIdx"]);          // 端末ごとに違うもの（音声はこの端末のブラウザ内にある）
const CHUNK=180000, MAXB=230000, ENC=new TextEncoder();
// 1件 256KB までの制限に収まるよう、日本語（UTF-8で3バイト）を含んでも実際のバイト数で分割する
function splitChunks(txt){
  const out=[]; let i=0;
  do{ let n=CHUNK, part=txt.slice(i,i+n);
      while(n>2000&&ENC.encode(JSON.stringify({s:part})).length>MAXB){ n=Math.floor(n*0.7); part=txt.slice(i,i+n); }
      out.push(part); i+=n; }while(i<txt.length);
  return out;
}
const fnv=s=>{ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0).toString(36)+":"+s.length; };
const SYNC={
  db:null, uid:null, state:"off", note:"", dev:null, pushed:{}, remoteH:{}, metaAt:0, timer:null, busy:false, again:false, unsub:null, lastOk:0,
  async init(){
    try{ this.dev=localStorage.getItem(KEY+".dev"); if(!this.dev){ this.dev="d"+Math.random().toString(36).slice(2,10); localStorage.setItem(KEY+".dev",this.dev); } }catch(e){ this.dev="d"+Math.random().toString(36).slice(2,10); }
    if(!(window.claude&&typeof claude.use==="function")){ this.set("off","このブラウザのみ"); return; }
    this.set("wait","同期を準備中…");
    const [db,user]=await Promise.all([claude.use("db").catch(()=>null),claude.use("user").catch(()=>null)]);
    const uid=user?await user.id().catch(()=>null):null;
    if(!db||!uid){ this.set("off","このブラウザのみ（サインインしていないか、同期を使えない表示です）"); return; }
    this.db=db; this.uid=uid; this.col=db.collection("data/users/"+uid);
    this.subscribe();
  },
  set(st,note){ this.state=st; this.note=note; const el=$("#sync-status"); if(el) el.innerHTML=syncBadge(); const el2=$("#sync-detail"); if(el2) el2.innerHTML=syncDetail(); },
  subscribe(){
    let first=true; const t=setTimeout(()=>{ if(first) this.set("err","同期サーバーに接続できません。オフラインの間はこの端末に保存し、つながったら同期します。"); },10000);
    this.unsub=this.col.doc("meta").onSnapshot(async snap=>{
      if(snap.metadata.fromCache&&first) return;
      first=false; clearTimeout(t);
      const m=snap.exists?snap.data():null;
      if(!m){ this.set("ok","同期済み"); this.schedule(0); return; }        // 初回：この端末の記録をアップロード
      if(m.dev===this.dev&&m.at<=this.metaAt){ this.set("ok","同期済み"); return; }   // 自分の書き込み
      await this.pull(m);
    },e=>{ clearTimeout(t); this.set("err",e&&e.code==="revoked"?"同期が使えなくなりました（この端末にのみ保存します）":"同期が止まりました。ページを開き直すと再開します。"); });
  },
  async pull(meta){
    if(this.busy){ this.again=true; return; }
    this.busy=true; this.set("busy","同期中…");
    try{
      const parts={};
      for(const [k,hs] of Object.entries(meta.keys||{})){
        let txt="";
        for(let i=0;i<hs.length;i++){
          const id=`c-${k}-${i}`; let s=this.remoteH[id]===hs[i]?this.cache[id]:null;
          if(s==null){ const d=await this.col.doc(id).get(); if(!d.exists) throw {code:"partial"}; s=d.data().s; if(fnv(s)!==hs[i]) throw {code:"partial"}; this.cache[id]=s; this.remoteH[id]=hs[i]; }
          txt+=s;
        }
        parts[k]=JSON.parse(txt);
      }
      const merged=mergeState(S,parts);
      applyMerged(merged);
      this.metaAt=meta.at; this.lastOk=Date.now(); this.partialN=0;
      this.set("ok","同期済み");
      this.schedule(500);                     // 手元にしかない記録があれば送り返す（変わった分だけ）
    }catch(e){
      if(e&&e.code==="partial"){
        this.partialN=(this.partialN||0)+1;
        if(this.partialN>=3){ this.partialN=0; this.remoteH={}; this.cache={}; this.set("busy","同期を整えています…"); this.busy=false; this.schedule(0); return; }   // 同時書き込みで食い違った：この端末の記録を正として書き直す
        this.set("busy","他の端末が書き込み中…"); setTimeout(()=>{ this.busy=false; this.col.doc("meta").get().then(s=>s.exists&&this.pull(s.data())).catch(()=>{}); },2500); return; }
      this.set("err","同期に失敗しました。しばらくすると自動で再試行します。"); setTimeout(()=>this.schedule(0),15000);
    }finally{ this.busy=false; if(this.again){ this.again=false; this.col.doc("meta").get().then(s=>s.exists&&this.pull(s.data())).catch(()=>{}); } }
  },
  cache:{},
  schedule(ms){ if(!this.db) return; if(ms==null) ms=(SHEET&&!SHEET.done&&SHEET.kind==="answer")?15000:2500; clearTimeout(this.timer); this.timer=setTimeout(()=>this.push(),ms); },
  async push(){
    if(!this.db) return;
    if(this.busy){ this.schedule(1500); return; }
    this.busy=true;
    try{
      const keys={}, writes=[];
      for(const k of Object.keys(S)){ if(SYNC_SKIP.has(k)) continue;
        const txt=JSON.stringify(S[k]); if(txt===undefined) continue;
        const hs=[]; splitChunks(txt).forEach((s,c)=>{ const h=fnv(s), id=`c-${k}-${c}`; hs.push(h); if(this.remoteH[id]!==h) writes.push([id,s,h]); });
        keys[k]=hs; }
      const stale=Object.keys(this.remoteH).filter(id=>{ const m=id.match(/^c-(.+)-(\d+)$/); return m&&(!keys[m[1]]||+m[2]>=keys[m[1]].length); });
      if(!writes.length&&!stale.length&&this.metaAt){ this.set("ok","同期済み"); return; }
      this.set("busy","同期中…");
      for(const [id,s,h] of writes){ await this.col.doc(id).set({s}); this.remoteH[id]=h; this.cache[id]=s; }
      const at=Date.now(); this.metaAt=at;
      await this.col.doc("meta").set({keys,at,dev:this.dev,v:1});
      for(const id of stale){ try{ await this.col.doc(id).delete(); }catch(e){} delete this.remoteH[id]; delete this.cache[id]; }
      this.lastOk=Date.now(); this.set("ok","同期済み");
    }catch(e){
      const c=e&&e.code;
      this.set("err",c==="quota_exceeded"?"保存容量の上限に達しました。設定からバックアップを書き出し、古いAI生成問題などを整理してください。":c==="resource_exhausted"?"同期の回数が多すぎるため、少し待ってから再試行します。":"同期できませんでした。この端末には保存済みです。自動で再試行します。");
      setTimeout(()=>this.schedule(0),c==="resource_exhausted"?20000:15000);
    }finally{ this.busy=false; }
  }
};
function syncBadge(){
  const c={ok:"good",busy:"acc",wait:"",err:"warn",off:""}[SYNC.state]||"";
  const t={ok:"同期済み",busy:"同期中…",wait:"同期を準備中",err:"同期待ち",off:"この端末のみ"}[SYNC.state];
  return `<span class="chip ${c}" title="${esc(SYNC.note)}">${t}</span>`;
}
function syncDetail(){
  if(SYNC.state==="off") return `<span class="chip">同期なし</span> ${esc(SYNC.note)}`;
  return `${syncBadge()} ${esc(SYNC.note)}${SYNC.lastOk?`（最終同期 ${new Date(SYNC.lastOk).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"})}）`:""}`;
}

/* ---------- マージ ---------- */
// 1日の学習時間・問題数・正答数は、その日のセッション記録から数え直す
function rebuildDaily(st){
  const days=st.daily||(st.daily={}), bySes={};
  for(const s of st.sessions||[]){ const o=bySes[s.d]||(bySes[s.d]={min:0,q:0,c:0,done:{}}); o.min+=s.min||0; o.q+=s.n||0; o.c+=s.c||0; if(s.task) o.done[s.task]=true; }
  for(const [d,o] of Object.entries(bySes)){ const r=days[d]||(days[d]={plan:null,done:{},min:0,q:0,c:0}); r.min=o.min; r.q=o.q; r.c=o.c; r.done={...r.done,...o.done}; }
}
function unionBy(a,b,key,preferB){
  const m=new Map(); (a||[]).forEach((x,i)=>m.set(key(x),{x,o:i}));
  (b||[]).forEach((x,i)=>{ const k=key(x), cur=m.get(k); if(!cur) m.set(k,{x,o:1e6+i}); else if(preferB(cur.x,x)) m.set(k,{x,o:cur.o}); });
  return [...m.values()];
}
function mergeState(L,R){
  const out={...L};
  const prof=(a,b)=>{ const fa=a._f||{}, fb=b._f||{}, o={...a,_f:{...fa}};
    for(const k of Object.keys({...a,...b})){ if(k==="_f") continue; if((fb[k]||0)>(fa[k]||0)){ o[k]=b[k]; o._f[k]=fb[k]; } }
    o.onboarded=!!(a.onboarded||b.onboarded); return o; };
  if(R.profile) out.profile=prof(L.profile||{},R.profile);
  out.created=[L.created,R.created].filter(Boolean).sort()[0]||L.created;
  // 追記型の記録はすべて合わせる
  out.voids={...(R.voids||{}),...(L.voids||{})};
  out.attempts=unionBy(L.attempts,R.attempts,a=>a.sid+"|"+a.qid,(x,y)=>(y.cts||0)>(x.cts||0)).sort((p,q)=>p.x.d.localeCompare(q.x.d)||(p.x.ts||0)-(q.x.ts||0)||p.o-q.o).map(v=>v.x).filter(a=>!out.voids[a.sid+"|"+a.qid]).slice(-8000);
  out.sessions=unionBy(L.sessions,R.sessions,s=>s.id,(x,y)=>(y.ets||0)>(x.ets||0)).map(v=>v.x).sort((p,q)=>p.d.localeCompare(q.d)||String(p.id).localeCompare(String(q.id))).slice(-600);
  out.mocks=unionBy(L.mocks,R.mocks,m=>m.id,(x,y)=>(y.graded&&!x.graded)||((y.ets||0)>(x.ets||0))).map(v=>v.x).sort((p,q)=>p.date.localeCompare(q.date)||p.id.localeCompare(q.id));
  out.diagHist=unionBy(L.diagHist,R.diagHist,d=>[d.date,d.form,d.n,d.c,d.est&&d.est.total].join("|"),()=>false).map(v=>v.x).sort((p,q)=>p.date.localeCompare(q.date)).slice(-30);
  out.diag=out.diagHist.length?out.diagHist[out.diagHist.length-1]:(L.diag||R.diag||null);
  out.scores=unionBy(L.scores,R.scores,r=>r.sid?"s:"+r.sid:r.src==="演習"?"e:"+r.d:[r.d,r.src,r.T].join("|"),(x,y)=>(y.T||0)!==(x.T||0)&&(y.at||0)>(x.at||0)).map(v=>v.x).sort((p,q)=>p.d.localeCompare(q.d));
  out.custom=unionBy(L.custom,R.custom,u=>u.id,(x,y)=>y.qs.length>x.qs.length).map(v=>v.x);
  out.ai=unionBy(L.ai,R.ai,u=>u.id,()=>false).map(v=>v.x).slice(-300);
  // 対応表
  out.seen={...(R.seen||{})}; for(const [k,v] of Object.entries(L.seen||{})) if(!out.seen[k]||v>out.seen[k]) out.seen[k]=v;
  out.missed={...(R.missed||{})}; for(const [k,v] of Object.entries(L.missed||{})) out.missed[k]=[...new Set([...(out.missed[k]||[]),...v])].sort((a,b)=>a-b);
  out.focus={...(R.focus||{})}; for(const [k,v] of Object.entries(L.focus||{})){ const r=out.focus[k]; out.focus[k]=r?{since:[r.since,v.since].sort()[0],count:Math.max(r.count,v.count),last:[r.last,v.last].sort().pop()}:v; }
  out.srs={...(R.srs||{})}; for(const [k,v] of Object.entries(L.srs||{})){ const r=out.srs[k]; if(!r||(v.last||"")>(r.last||"")||((v.last||"")===(r.last||"")&&(v.right+v.wrong)>=(r.right+r.wrong))) out.srs[k]=v; }
  { const still=new Set(out.attempts.map(a=>a.qid)); Object.keys(out.voids).forEach(k=>{ const q=k.slice(k.indexOf("|")+1); if(!still.has(q)) delete out.srs[q]; }); }
  { const part=new Set(out.mocks.filter(m=>m.partial).map(m=>m.id)); out.scores=out.scores.filter(r=>!(r.sid&&part.has(r.sid))); }
  out.daily={...(R.daily||{})};
  for(const [d,v] of Object.entries(L.daily||{})){ const r=out.daily[d]; out.daily[d]=r?{plan:v.plan||r.plan,done:{...r.done,...v.done},min:Math.max(v.min||0,r.min||0),q:Math.max(v.q||0,r.q||0),c:Math.max(v.c||0,r.c||0)}:v; }
  rebuildDaily(out);
  // 公式問題集の正解：入力済みの方を採る
  out.books={...(R.books||{})};
  for(const [b,v] of Object.entries(L.books||{})){ const r=out.books[b]; if(!r){ out.books[b]=v; continue; } const keys={};
    const kts={};
    for(const t of new Set([...Object.keys(v.keys||{}),...Object.keys(r.keys||{})])){
      const tl=(v.kts||{})[t]||0, tr=(r.kts||{})[t]||0;
      if(tl!==tr){ keys[t]=tl>tr?(v.keys[t]||""):(r.keys[t]||""); kts[t]=Math.max(tl,tr); continue; }   // 直した方（新しい方）を採る
      const x=(v.keys[t]||"").padEnd(200,"."), y=(r.keys[t]||"").padEnd(200,"."); let k=""; for(let i=0;i<200;i++) k+=/[A-D]/.test(x[i])?x[i]:/[A-D]/.test(y[i])?y[i]:"."; keys[t]=k.replace(/\.+$/,""); if(tl) kts[t]=tl; }
    out.books[b]={name:v.name||r.name,keys,kts}; }
  // 途中の模試：新しい方。採点済みなら消す
  out.gone={...(R.gone||{}),...(L.gone||{})};
  const drafts=[L.mockDraft,R.mockDraft].filter(Boolean).filter(d=>!out.mocks.some(m=>m.id===d.id)&&!out.gone[d.id]);
  out.mockDraft=drafts.sort((a,b)=>(b.ets||0)-(a.ets||0))[0]||null;
  out.audioIdx=L.audioIdx||{};
  return out;
}
function applyMerged(m){
  if(SHEET&&!SHEET.done&&SHEET.kind==="answer") m.mockDraft=SHEET;
  const wasOnb=S.profile.onboarded;
  for(const k of Object.keys(S)) if(!(k in m)) delete S[k];
  Object.assign(S,m);
  lastProfSnap=JSON.stringify(profPlain(S.profile));
  try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){}
  reindex();
  if(!wasOnb&&S.profile.onboarded&&$("#modal")&&!$("#modal").hidden&&$("#ob-exam")) closeModal();
  if(!SES&&!SHEET) render(); else { const n=$("#nav"); if(n) n.innerHTML=navHTML(); }
}
/* プロフィールは項目ごとに「いつ変えたか」を記録し、新しい方を採る */
const profPlain=p=>{ const o={...p}; delete o._f; return o; };
let lastProfSnap=null;
function stampProfile(){
  const cur=profPlain(S.profile), prev=lastProfSnap?JSON.parse(lastProfSnap):null; S.profile._f=S.profile._f||{};
  if(prev) for(const k of Object.keys(cur)) if(JSON.stringify(cur[k])!==JSON.stringify(prev[k])) S.profile._f[k]=Date.now();
  lastProfSnap=JSON.stringify(cur);
}
/* ============================================================
   演習・登録の入力状態
   ============================================================ */
const PR={part:5,n:10,diff:0,tag:"",src:"all",tight:false};
const REG={part:5,src:""};
let DL=null;

function startPractice(){
  const P=PR;
  if(P.part===0){ const w=pickVocab(P.n); return startSession({mode:"practice",title:"語彙ドリル",items:w.map(x=>vocabUnit(x)).filter(Boolean).map(u=>makeItem(u,u.qs[0]))}); }
  const units=pickUnits(P.part,P.n,Math.random,{diff:P.diff||0,tag:P.tag,src:P.src});
  if(!units.length) return toast("条件に合う問題がありません。条件を変えてください。");
  startSession({mode:"practice",title:`${PARTS[P.part].name} 演習`,items:itemsFromUnits(units),tight:P.tight});
}
function pickByTag(tag,n){
  const qs=[]; for(const u of UNITS) for(const q of u.qs) if(q.tags.includes(tag)) qs.push({u,q,seen:S.seen[q.id]||""});
  qs.sort((a,b)=>a.seen.localeCompare(b.seen)||Math.random()-.5);
  return qs.slice(0,n).map(x=>{ const it=makeItem(x.u,x.q); it.simTag=tag; return it; });
}
function startTask(id){
  const plan=todayPlan(), t=plan.tasks.find(x=>x.id===id); if(!t) return;
  let items=[];
  if(t.id==="vocab") items=t.words.map(w=>vocabUnit(w)).filter(Boolean).map(u=>makeItem(u,u.qs[0]));
  else if(t.id==="review"){
    items=dueList().slice(0,Math.round(t.min*1.6)).map(getItem).filter(Boolean).map(x=>makeItem(x.u,x.q));
    if(!items.length){ const w=weakTags(1)[0]; const tag=w?w.tag:(S.diag&&S.diag.weak[0])||"G-prep"; items=pickByTag(tag,Math.max(4,t.min)); toast(`復習期限の問題がないため、「${tagLabel(tag)}」の類題を出題します。`); }
  } else items=itemsFromUnits(t.units.map(uid=>UNITS.find(u=>u.id===uid)).filter(Boolean));
  startSession({mode:t.id==="review"&&items.some(i=>i.simTag)?"similar":"task",title:`今日のプラン：${t.title}`,items,taskId:t.id,tight:!!t.strict});
}
function startDiag(form){
  form=form||nextDiagForm();
  const units=DIAG_FORMS[form].map(id=>UNITS.find(u=>u.id===id)).filter(Boolean);
  startSession({mode:"diag",title:`実力診断テスト（${form}セット）`,items:itemsFromUnits(units),strict:true,readLimit:12*60,form});
}

/* ============================================================
   モーダル
   ============================================================ */
function showModal(html){ const m=$("#modal"); m.innerHTML=`<div class="mbox" role="dialog" aria-modal="true">${html}</div>`; m.hidden=false; const f=m.querySelector("button.primary,button,input"); if(f) f.focus(); }
function closeModal(){ const m=$("#modal"); m.hidden=true; m.innerHTML=""; }
function confirmBox(title,body,btns){ showModal(`<h2>${title}</h2><p class="small">${body}</p><div class="row" style="justify-content:flex-end">${btns}</div>`); }
function onboard(){
  showModal(`<h2>TOEIC 900 Coach へようこそ</h2>
    <p class="small">750〜800点から900点を目指すための学習アプリです。次のサイクルを毎日回します。</p>
    <div class="cycle"><span>診断</span>→<span>今日のプラン</span>→<span>演習</span>→<span>採点・解説</span>→<span>弱点分析</span>→<span>類題演習</span>→<span>再評価</span></div>
    <div class="steps">
      <div><b>1. 実力診断（約25分）</b>Part 1〜7の約30問で推定スコアと苦手分野を判定します。A・B・Cの3セットがあり、何回でも受けられます。</div>
      <div><b>2. 今日のプラン（60分）</b>診断結果と試験日までの日数から、毎日違う問題で配分を組みます。</div>
      <div><b>3. 採点と解説</b>解答中は正解を出さず、終了後に根拠・各選択肢の理由・ミスの原因を表示します。</div>
      <div><b>4. 復習と類題</b>間違えた問題は翌日から間隔を空けて再出題。類題でも間違えた分野は重点項目になります。</div>
    </div>
    <p class="small muted">操作：<kbd>A</kbd>〜<kbd>D</kbd>（または <kbd>1</kbd>〜<kbd>4</kbd>）で選択、<kbd>Enter</kbd> で次へ、<kbd>Space</kbd> で音声の再生。データはこのブラウザ内に自動保存されます。</p>
    <label class="fld" for="ob-exam">試験日（あとで設定でも変更できます）<input type="date" id="ob-exam" value="${esc(S.profile.examDate)}"></label>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-act="ob-close">あとで</button><button class="btn primary" data-act="ob-diag">診断テストを始める</button></div>`);
}
function obSave(){ const v=$("#ob-exam"); if(v&&v.value) S.profile.examDate=v.value; S.profile.onboarded=true; const r=dayRec(); if(!Object.keys(r.done).length) r.plan=null; save(true); closeModal(); }

/* ============================================================
   問題登録フォーム
   ============================================================ */
function regSync(){
  const f=$("#rg"); if(!f) return;
  const p=+$("#rg-part").value; REG.part=p;
  const setSel=$("#rg-set"); const cur=REG.set||"";
  const sets=S.custom.filter(u=>u.part===p&&p!==1&&p!==2&&p!==5);
  setSel.innerHTML=`<option value="">新しいセット</option>`+sets.map(u=>`<option value="${esc(u.id)}">${esc(u.source)}（${u.qs.length}問）に追加</option>`).join("");
  if(sets.some(u=>u.id===cur)) setSel.value=cur;
  setSel.disabled=!sets.length;
  const isNew=!setSel.value;
  $$("[data-parts]",f).forEach(el=>{ const ps=el.dataset.parts.split(",").map(Number); el.hidden=!ps.includes(p)||(el.dataset.new&&!isNew); });
  const area=isListen(p)?"listening":p===7?"reading":null;
  const tags=Object.keys(TAGS).filter(t=>t!=="V-drill"&&!t.startsWith("X-")&&(area?tagArea(t)===area:(tagArea(t)==="grammar"||tagArea(t)==="vocab"||(p===6&&(t==="R-insert"||t==="R-context")))));
  const tg=$("#rg-tag"), tv=tg.value; tg.innerHTML=tags.map(t=>`<option value="${t}">${esc(tagLabel(t))}</option>`).join(""); if(tags.includes(tv)) tg.value=tv;
  $("#rg-q-l").textContent=p===2?"最初の発言（質問・発言）":"設問";
  $$("#rg-ans option").forEach((o,i)=>o.hidden=(p===2&&i===3));
  if(p===2&&$("#rg-ans").value==="3") $("#rg-ans").value="0";
}
function regSubmit(e){
  e.preventDefault();
  const v=id=>($("#"+id)?$("#"+id).value:"").trim();
  const p=+v("rg-part"), msg=$("#rg-msg"), k=p===2?3:4;
  const err=m=>{ msg.style.color="var(--bad)"; msg.textContent=m; };
  const src=v("rg-src"); if(!src) return err("出典・教材名を入力してください。");
  const c=[0,1,2,3].slice(0,k).map(i=>v("rg-c"+i)); if(c.some(x=>!x)) return err(`選択肢を${k}つすべて入力してください。`);
  if(new Set(c.map(x=>x.toLowerCase())).size!==k) return err("同じ選択肢が重複しています。");
  const a=+v("rg-ans"); if(a>=k) return err("正解を選び直してください。");
  const addTo=v("rg-set"), stamp=Date.now().toString(36);
  const q={id:"c-"+stamp,tags:[v("rg-tag")],c,a,ex:{basis:v("rg-basis"),gram:"",vocab:[],why:c.map(()=>""),pat:"",tip:""}};
  if([3,4,7,2,5].includes(p)){ q.q=v("rg-q"); if(p!==2&&!q.q) return err("設問を入力してください。"); }
  let unit=addTo?S.custom.find(u=>u.id===addTo):null;
  if(!unit){
    unit={id:"cu-"+stamp,part:p,diff:+v("rg-diff"),source:src,qs:[]};
    if(p===1){ const sc=v("rg-scene"); if(!sc) return err("写真の内容を入力してください。"); unit.scene=sc; unit.audio=c.map((t,i)=>({sp:"N",t:`(${LET[i]}) ${t}`})); }
    if(p===2){ if(!q.q) return err("最初の発言を入力してください。"); unit.audio=[{sp:"W",t:q.q},...c.map((t,i)=>({sp:"M",t:`(${LET[i]}) ${t}`}))]; delete q.q; }
    if(p===3||p===4){ const lines=v("rg-script").split("\n").map(s=>s.trim()).filter(Boolean); if(!lines.length) return err("スクリプトを入力してください。");
      unit.audio=lines.map(l=>{ const m=l.match(/^(W2|W|M|N|Man|Woman)\s*[:：]\s*(.+)$/i); return m?{sp:/^w2$/i.test(m[1])?"W2":/^w/i.test(m[1])?"W":/^m/i.test(m[1])?"M":"N",t:m[2]}:{sp:p===4?"N":"M",t:l}; });
      const ja=v("rg-ja").split("\n").map(s=>s.trim()).filter(Boolean); if(ja.length===unit.audio.length) unit.ja=ja; }
    if(p===6||p===7){ const body=$("#rg-passage").value.trim(); if(!body) return err("本文を入力してください。"); unit.docs=[{type:"text",title:v("rg-title"),body}]; }
  }
  if(p===6){ q.blank=+v("rg-blank"); if(!unit.docs[0].body.includes(`[[${q.blank}]]`)) return err(`本文に空所 [[${q.blank}]] が見つかりません。空所は [[1]] のように書いてください。`); if(unit.qs.some(x=>x.blank===q.blank)) return err("この空所番号はすでに登録されています。"); }
  if(p===7){ const ev=v("rg-ev"); if(ev){ if(!unit.docs[0].body.includes(ev)) return err("根拠の語句が本文にそのまま含まれていません。"); q.ev=ev; } }
  if(p===2||p===1) q.fixed=true;
  unit.qs.push(q);
  if(!addTo) S.custom.push(unit);
  save(true); reindex();
  REG.src=src; REG.set=(p===1||p===2||p===5)?"":unit.id;
  ["rg-q","rg-c0","rg-c1","rg-c2","rg-c3","rg-basis","rg-ev","rg-scene"].forEach(id=>{ const el=$("#"+id); if(el) el.value=""; });
  render(); const m2=$("#rg-msg"); if(m2){ m2.style.color="var(--good)"; m2.textContent=`登録しました（${PARTS[p].short}・${unit.source}）。`; }
}

/* ============================================================
   バックアップ・復元
   ============================================================ */
async function exportData(){
  const json=JSON.stringify(S), name=`toeic900-backup-${today()}.json`;
  if(DL){ try{ const r=await DL.save({filename:name,data:new Blob([json],{type:"application/json"})}); if(r&&r.status) toast("バックアップを書き出しました。"); return; }catch(e){ if(e&&e.code&&e.code!=="unavailable"){ toast("書き出しをキャンセルしました。"); return; } } }
  showModal(`<h2>バックアップ</h2><p class="small">この環境ではファイルを直接保存できないため、下のテキストをコピーしてメモ帳などに保存してください。復元するときは「貼り付けて復元」に貼り付けます。</p><textarea id="bk-text" rows="8" readonly>${esc(json)}</textarea><div class="row" style="justify-content:flex-end"><button class="btn" data-act="m-close">閉じる</button><button class="btn primary" data-act="copy-bk">コピー</button></div>`);
}
function importText(txt){
  let d; try{ d=JSON.parse(txt); }catch(e){ return toast("JSONとして読み取れませんでした。"); }
  if(!validateBackup(d)) return toast("このアプリのバックアップ形式ではありません。");
  window.__pendingImport=d;
  confirmBox("データを復元しますか？",`現在のデータ（解答 ${S.attempts.length}問）は、バックアップの内容（解答 ${d.attempts.length}問・${esc(d.created||"")}作成）で置き換えられます。`,`<button class="btn" data-act="m-close">やめる</button><button class="btn primary" data-act="import-ok">復元する</button>`);
}

/* ============================================================
   イベント
   ============================================================ */
function askExit(){
  const n=SES.items.filter(x=>x.choice!=null).length;
  confirmBox("演習を中断しますか？",`解答済み ${n} / ${SES.items.length}問。ここまでの解答で採点するか、記録せずに終了できます。`,
    `<button class="btn" data-act="m-close">続ける</button><button class="btn danger" data-act="s-discard">記録せずに終了</button>${n?`<button class="btn primary" data-act="s-gradenow">ここまでで採点</button>`:""}`);
}
function askFinish(){
  const un=SES.items.filter(x=>x.choice==null).length;
  if(!un) return grade();
  confirmBox("採点しますか？",`未解答が ${un}問あります。未解答は不正解（時間配分の失敗）として記録されます。`,`<button class="btn" data-act="m-close">戻る</button><button class="btn primary" data-act="s-gradeall">採点する</button>`);
}
const ACT={
  go:b=>{ location.hash=b.dataset.to; },
  task:b=>{ closeModal(); if(SES){ AUD.stop(); clearInterval(tickTimer); SES=null; } startTask(b.dataset.id); },
  replan:()=>{ dayRec().plan=buildPlan(today()+"#"+Date.now()); save(); render(); toast("別の問題でプランを作り直しました。"); },
  "start-diag":b=>startDiag(b.dataset.form||undefined),
  "test-audio":()=>{ const u=UNITS.find(x=>x.id==="p3-03"); if(u&&AUD.hasPiper(u)) return AUD.play(u.audio.slice(0,3),"test",null,u.piper.slice(0,3)); AUD.play([{sp:"W",t:"This is a sound check for your TOEIC listening practice."},{sp:"M",t:"If you can hear both voices clearly, you're ready to begin."}],"test"); },
  ppart:b=>{ PR.part=+b.dataset.p; PR.tag=""; render(); },
  pset:b=>{ PR[b.dataset.k]=+b.dataset.v; render(); },
  pstart:()=>startPractice(),
  tagdrill:b=>{ const tag=b.dataset.tag; if(tag.startsWith("X-")) return toast("公式問題集の分野未分類の問題です。模試の結果画面で分野を選ぶと、類題を出せるようになります。"); const items=pickByTag(tag,8); if(!items.length) return toast("この分野の問題がありません。"); startSession({mode:"similar",title:`類題演習：${tagLabel(tag)}`,items}); },
  one:b=>{ const it=getItem(b.dataset.q); if(!it) return; startSession({mode:"review",title:"復習",items:[makeItem(it.u,it.q)]}); },
  "rev-start":()=>{ const items=dueList().map(getItem).filter(Boolean).map(x=>makeItem(x.u,x.q)); startSession({mode:"review",title:"今日の復習",items}); },
  "unit-practice":b=>{ const u=UNITS.find(x=>x.id===b.dataset.u); if(u) startSession({mode:"practice",title:`登録問題：${u.source}`,items:itemsFromUnits([u])}); },
  "del-unit":b=>{ if(b.dataset.sure){ S.custom=S.custom.filter(u=>u.id!==b.dataset.u); save(true); reindex(); render(); toast("削除しました。"); return; } b.dataset.sure="1"; b.textContent="本当に削除"; setTimeout(()=>{ if(b.isConnected){ delete b.dataset.sure; b.textContent="削除"; } },3000); },
  "ai-gen":async b=>{
    const st=$("#ai-status"); b.disabled=true; st.textContent="生成中…（初回はClaudeの利用許可を求められます）";
    try{ const us=await generateAI($("#ai-tag").value,+$("#ai-n").value,st); const n=us.reduce((s,u)=>s+u.qs.length,0);
      st.innerHTML=`${n}問を作成しました。<button class="btn sm primary" data-act="ai-run" data-ids="${us.map(u=>u.id).join(",")}">今すぐ解く</button>`; }
    catch(e){ st.textContent=aiErrorText(e); }
    finally{ b.disabled=false; }
  },
  "ai-stop":()=>{ if(aiCtl) aiCtl.abort(); },
  "ai-run":b=>{ const ids=b.dataset.ids.split(","); startSession({mode:"similar",title:"AI生成問題の演習",items:itemsFromUnits(UNITS.filter(u=>ids.includes(u.id))).map(it=>{ it.simTag=it.q.tags[0]; return it; })}); },
  "ai-practice":()=>{ const us=UNITS.filter(u=>u.src==="ai"); startSession({mode:"practice",title:"AI生成問題の演習",items:itemsFromUnits(shuffle(us).slice(0,8))}); },
  "ai-from":async b=>{
    const tags=b.dataset.tags.split(",").slice(0,2);
    showModal(`<h2>AIで類題を作成中</h2><p class="small" id="aim-st">生成中…（初回はClaudeの利用許可を求められます）</p><div class="row" style="justify-content:flex-end"><button class="btn" data-act="ai-stop">中止</button></div>`);
    const made=[];
    try{ for(const t of tags){ const us=await generateAI(t,3,$("#aim-st")); made.push(...us); } }
    catch(e){ if(!made.length){ $("#aim-st").textContent=aiErrorText(e); $(".mbox .row").innerHTML=`<button class="btn" data-act="m-close">閉じる</button>`; return; } }
    closeModal();
    AUD.stop(); clearInterval(tickTimer); SES=null;
    startSession({mode:"similar",title:"AI類題演習",items:itemsFromUnits(made).map(it=>{ it.simTag=it.q.tags[0]; return it; })});
  },
  play:()=>{ if(SES) playUnit(SES.items[SES.idx].u); },
  playall:b=>{ const u=UNITS.find(x=>x.id===b.dataset.uid); if(!u) return; if(AUD.playing===u.id) return AUD.stop(); AUD.play(u.audio,u.id,null,AUD.hasPiper(u)?u.piper:null); },
  playline:b=>{ const u=UNITS.find(x=>x.id===b.dataset.uid); const i=+b.dataset.line; const key=u.id+":"+i; if(AUD.playing===key) return AUD.stop(); AUD.play([u.audio[i]],key,null,AUD.hasPiper(u)?[u.piper[i]]:null); },
  miss:b=>{ const uid=b.dataset.uid, i=+b.dataset.line; const l=new Set(S.missed[uid]||[]); l.has(i)?l.delete(i):l.add(i); S.missed[uid]=[...l].sort((a,b)=>a-b); if(!S.missed[uid].length) delete S.missed[uid]; save();
    const row=b.closest(".sl"); if(row){ row.classList.toggle("missed",l.has(i)); b.textContent=l.has(i)?"✓ 聞き取れず":"聞き取れず"; } if(!SES) render(); },
  mark:b=>{ const it=SES&&SES.items[SES.idx]; if(!it||SES.done) return; const k=b.dataset.k; const i=it.marks.indexOf(k); i>=0?it.marks.splice(i,1):it.marks.push(k); b.classList.toggle("marked"); },
  choose:b=>choose(+b.dataset.k),
  "s-next":()=>go(1), "s-prev":()=>go(-1), "s-finish":()=>askFinish(),
  "s-exit":()=>askExit(),
  "s-discard":()=>{ closeModal(); exitSession(); },
  "s-gradenow":()=>{ closeModal(); SES.items=SES.items.filter(x=>x.choice!=null); SES.taskId=null; grade(); },
  "s-gradeall":()=>{ closeModal(); grade(); },
  "s-close":()=>exitSession(),
  "s-close-to":b=>{ exitSession(); location.hash=b.dataset.to; },
  similar:()=>{ const ids=SES.results.filter(a=>!a.ok).map(a=>a.qid); AUD.stop(); SES=null; startSimilar(ids); },
  rfilter:b=>{ SES.filter=b.dataset.f; renderResults(); },
  "m-close":()=>closeModal(),
  "ob-close":()=>{ obSave(); render(); },
  "ob-diag":()=>{ obSave(); location.hash="diagnostic"; render(); startDiag(); },
  onboard:()=>onboard(),
  "save-prefs":()=>{ const t=+$("#pf-target").value, d=+$("#pf-daily").value; if(!(t>=300&&t<=990)) return toast("目標スコアは300〜990で入力してください。"); if(!(d>=20&&d<=180)) return toast("学習時間は20〜180分で入力してください。");
    S.profile.target=Math.round(t/5)*5; S.profile.examDate=$("#pf-exam").value||""; S.profile.daily=Math.round(d/5)*5; { const r=dayRec(); if(!Object.keys(r.done).length) r.plan=null; } save(true); render(); toast("保存しました。"); },
  prate:b=>{ S.profile.prate=+b.dataset.v; save(); if(AUD.el) AUD.el.playbackRate=S.profile.prate; onAudioChange(); },
  engine:b=>{ S.profile.engine=b.dataset.v; save(); render(); },
  export:()=>exportData(),
  "copy-bk":()=>{ const t=$("#bk-text"); navigator.clipboard.writeText(t.value).then(()=>toast("コピーしました。")).catch(()=>{ t.focus(); t.select(); toast("テキストを選択しました。⌘C（Ctrl+C）でコピーしてください。"); }); },
  "import-paste":()=>showModal(`<h2>貼り付けて復元</h2><textarea id="imp-text" rows="8" placeholder="バックアップのテキストを貼り付け"></textarea><div class="row" style="justify-content:flex-end"><button class="btn" data-act="m-close">やめる</button><button class="btn primary" data-act="import-go">読み込む</button></div>`),
  "import-go":()=>importText($("#imp-text").value),
  "import-ok":()=>{ const d=window.__pendingImport; if(!d) return; S=Object.assign(DEF(),d); S.profile=Object.assign(DEF().profile,d.profile); save(true); reindex(); closeModal(); render(); toast("復元しました。"); },
  reset:()=>confirmBox("すべてのデータを削除しますか？","学習履歴・復習リスト・登録した問題・設定がすべて消え、元に戻せません。必要なら先にバックアップを書き出してください。",`<button class="btn" data-act="m-close">やめる</button><button class="btn danger" data-act="reset-ok">削除する</button>`),
  "reset-ok":()=>{ S=DEF(); save(true); reindex(); closeModal(); render(); onboard(); }
};
["pointerdown","keydown","touchstart"].forEach(ev=>document.addEventListener(ev,()=>AUD.unlock(),{capture:true,passive:true}));
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-act]"); if(!b) return;
  const a=b.dataset.act, fn=ACT[a]||MACT[a]; if(!fn||b.tagName==="SELECT"||b.tagName==="INPUT") return;
  if(b.tagName==="BUTTON"||b.tagName==="SPAN"||b.tagName==="A"){ e.preventDefault(); fn(b,e); }
});
document.addEventListener("change",e=>{
  const t=e.target;
  if(t.dataset.act==="cause"&&SES&&SES.results){ const a=SES.results[+t.dataset.i]; a.cause=t.value; a.cts=Date.now(); const s=S.srs[a.qid]; if(s) s.cause=t.value; save(); const it=SES.items[+t.dataset.i]; const box=t.closest(".rv-body"); if(box) box.innerHTML=explainHTML(it,a,+t.dataset.i); }
  if(t.dataset.act==="ptag"){ PR.tag=t.value; }
  if(t.dataset.act==="psrc"){ PR.src=t.value; }
  if(t.dataset.act==="ptight"){ PR.tight=t.checked; }
  if(t.dataset.act==="preview"){ S.profile.preview[t.dataset.p]=+t.value; save(); toast(`Part ${t.dataset.p} の先読み時間を${+t.value?t.value+"秒":"なし"}にしました。`); }
  if(t.id==="rg-set") REG.set=t.value; if(t.id==="rg-part"){ REG.set=""; } if(t.id==="rg-part"||t.id==="rg-set") regSync();
  if(t.id==="imp-file"&&t.files[0]){ const r=new FileReader(); r.onload=()=>importText(String(r.result)); r.readAsText(t.files[0]); t.value=""; }
});
document.addEventListener("input",e=>{ if(e.target.id==="pf-rate"){ S.profile.rate=+e.target.value; $("#rate-v").textContent=e.target.value; save(); } });
document.addEventListener("submit",e=>{ if(e.target.id==="rg") regSubmit(e); });
document.addEventListener("keydown",e=>{
  const m=$("#modal");
  if(m&&!m.hidden){ if(e.key==="Escape") closeModal(); return; }
  if(e.target.matches("input,textarea,select")) return;
  if(SHEET&&sheetKey(e)) return;
  if(!SES) return;
  if(e.metaKey||e.ctrlKey||e.altKey) return;
  if(SES.done){ if(e.key==="Escape") exitSession(); return; }
  const k=e.key.toLowerCase(), it=SES.items[SES.idx];
  const map={a:0,b:1,c:2,d:3,"1":0,"2":1,"3":2,"4":3};
  if(k in map){ choose(map[k]); e.preventDefault(); return; }
  if(k==="enter"||k==="arrowright"){ e.preventDefault(); if(SES.idx<SES.items.length-1) go(1); else if(k==="enter") askFinish(); return; }
  if(k==="arrowleft"){ e.preventDefault(); go(-1); return; }
  if(k===" "&&isListen(it.u.part)){ e.preventDefault(); playUnit(it.u); return; }
  if(k==="escape") askExit();
});
window.addEventListener("hashchange",()=>{ render(); if(route()==="register") regSync(); window.scrollTo(0,0); });
const _render=render;
render=function(){ _render(); if(route()==="register") regSync(); };
window.addEventListener("storage",e=>{ if(e.key===KEY&&!SES){ load(); reindex(); render(); } });

/* ============================================================
   起動
   ============================================================ */
load(); lastProfSnap=JSON.stringify(profPlain(S.profile)); reindex(); AUD.init(); initSample(); SYNC.init();
if(window.claude&&typeof claude.use==="function") claude.use("downloads").then(d=>{ DL=d; }).catch(()=>{});
render();
if(!S.profile.onboarded) onboard();
})();
