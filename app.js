// Shared exam engine. Each page loads /exams/<exam>.js first, which defines
// the globals EXAM (config), BQ (questions), BS (scenarios) and REFS (links).
// Keep this file free of exam-specific literals: copy belongs in EXAM.copy.
const SUPABASE_URL='https://vuzdypmlfpeslsfezapd.supabase.co';
const SUPABASE_ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ1emR5cG1sZnBlc2xzZmV6YXBkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgzNjYyNDcsImV4cCI6MjEwMzk0MjI0N30.UGbcFwFLeKnTITJLQm8QO4YPn1hDhWe8ptz1-QJ19ik';

const IC={plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>',edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',reset:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>',upload:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',download:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',play:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>',book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>',gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>',flag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>',home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>'};

// ---- Exam configuration -------------------------------------------------
// Everything exam-specific lives here so a second certification is data, not
// code. DM and WEIGHTS below are derived from it and keep their old
// shape, so existing call sites are untouched.
const PALETTE=[['#0097A7','#E8F6F8'],['#2E86C1','#D6EAF8'],['#5B38B6','#F0EBF9'],['#C0522A','#FDF0EB'],['#1B4F8A','#EEF5FB'],['#0E7C66','#E6F4F1'],['#8E44AD','#F3EAF7'],['#B7791F','#FBF3E2'],['#2C7A7B','#E6F4F4'],['#9B2C2C','#FBEAEA']];
const EX=EXAM;
// What the exam calls its parts: "domain" by default; an exam can set copy.domainWord (GAIL: "section").
const DW=(EX.copy&&EX.copy.domainWord)||'domain',DWC=DW[0].toUpperCase()+DW.slice(1),DL=DWC[0];
const EXAM_ID=EX.id;
// Largest-remainder apportionment so the picks always total questionCount
// exactly, whatever the weights are. An explicit `pick` wins over the weight.
function weightsFor(ex){
 const keys=Object.keys(ex.domains),N=ex.blueprint.questionCount,out={};
 if(keys.every(k=>typeof ex.domains[k].pick==='number')){
  keys.forEach(k=>out[k]=ex.domains[k].pick);
  const sum=keys.reduce((a,k)=>a+out[k],0);
  if(sum!==N)console.warn('EXAM_CONFIG: picks total '+sum+' but questionCount is '+N);
  return out;
 }
 let used=0;
 const rem=keys.map(k=>{const v=ex.domains[k].weightPct/100*N;out[k]=Math.floor(v);used+=out[k];return{k,r:v-Math.floor(v)};});
 rem.sort((a,b)=>b.r-a.r).slice(0,N-used).forEach(x=>out[x.k]++);
 return out;
}
function domainIdx(n){return Object.keys(EX.domains).indexOf(String(n));}
function domainColor(n,i){const d=EX.domains[n];if(!d)return 'var(--text-m)';return d.color||PALETTE[(i===undefined?domainIdx(n):i)%PALETTE.length][0];}
function domainTint(n,i){const d=EX.domains[n];if(!d)return 'var(--bg)';return d.tint||PALETTE[(i===undefined?domainIdx(n):i)%PALETTE.length][1];}
// Publish every domain colour as a CSS variable so --d<n> works for any count.
function applyDomainTheme(){const r=document.documentElement;Object.keys(EX.domains).forEach((k,i)=>{r.style.setProperty('--d'+k,domainColor(k,i));r.style.setProperty('--d'+k+'b',domainTint(k,i));});}
const DM={};
Object.keys(EX.domains).forEach(k=>{DM[k]={n:EX.domains[k].n};});
const WEIGHTS=weightsFor(EX);

// Numeric id order, so Q2 sorts before Q10.
function byDomainThenId(a,b){return a.domain-b.domain||a.id.localeCompare(b.id,undefined,{numeric:true});}
const BUILTIN=BQ.map(q=>({id:q.id,scenario:q.s,domain:q.d,type:q.ty,select:q.se,question:q.q,options:q.o,answer:q.a,rationale:q.r,whynot:q.w,statements:q.st||null,notes:q.x||null,difficulty:q.df||'',objective:q.ob||'',ref:REFS[q.id]||''})).sort(byDomainThenId);
let CQ=[],CS={};let view='home';const homeOpen=new Set();
let st={as:0,rev:{},sel:{},sub:{},modal:null,pq:[],pi:0,psec:EX.blueprint.durationSec,pflag:{},pdone:false,ptest:0,rf:'all',stest:0,rk:'retry',rq:[],ri:0,rd:0};

// ---- Practice tests and progress ------------------------------------------
// FIXED holds the numbered tests from exams/<exam>.js (TESTS, made by
// tools/make-tests.js). Test 0 is the Random mix, drawn fresh each time.
// Progress lives in this browser only, under <prefix>-progress:
//   attempts: finished runs {t, d (ISO date), c, n, ds:{domain:[correct,total]}, wrong, flag, secs}
//   cur:      the unfinished run {t, ids (in shown order), pi, psec, sel, flag}, for resume
const FIXED=typeof TESTS!=='undefined'?TESTS:[];
// A test whose questions were rewritten gets "v":2 (then 3...) in tests.json. Everything saved about it
// carries that version (none = 1), and what was saved for another version is ignored: study answers
// (sk), exam scores (attemptsFor), the unfinished run and the latest results per question (cleanProg).
function tv(t){return t>0&&FIXED[t-1]&&FIXED[t-1].v||1;}
function qv(id){const t=FIXED.find(t=>t.ids.includes(id));return t&&t.v||1;}
function sk(n){return tv(n)>1?n+'.'+tv(n):n;}
function stamp(ids){const vs=ids.map(qv);return vs.some(v=>v>1)?{vs}:{};}
function fits(o){return(o.ids||[]).every((id,i)=>qv(id)===((o.vs||[])[i]||1));}
function qres(id,ok,d){return qv(id)>1?[ok,d,qv(id)]:[ok,d];}
function cleanProg(p){if(p.cur&&!fits(p.cur))p.cur=null;Object.keys(p.ql||{}).forEach(id=>{if(((p.ql[id]||[])[2]||1)!==qv(id))delete p.ql[id];});return p;}
// Learning-guide lessons (exams/<exam>.js, from the guide's outline): answer panels link
// a question's objective to the lesson that teaches it. Exams without a guide have none.
const LESSONS=typeof LEARN!=='undefined'?LEARN.lessons:[];
const lessonForOb=ob=>LESSONS.find(l=>l.t===ob);
// Return point. "Read lesson" saves where the reader was in localStorage['<prefix>-back'];
// the guide's header then reads "Back to ..." and links to #/back, which restores that
// view on that question. Review, Retry, Drill and Flagged live only in memory, so their state goes in the
// record too; Study is already saved per test. A browser Back to the same URL restores it
// as well. Used once, and ignored after BACK_TTL.
const BKEY=EX.storagePrefix+'-back',BACK_TTL=24*3600*1000;
function saveBack(q){const r={at:Date.now(),h:location.hash||'#/',v:view,q:q.id,y:Math.round(window.scrollY||0)};
 const ids=a=>a.map(x=>x.id),on=o=>Object.keys(o).filter(k=>o[k]);
 if(view==='study'){saveStudy();saveStudyScroll();r.label=testLabel(st.stest);}
 else if(view==='review'){Object.assign(r,{ids:ids(st.pq),sel:st.sel,flag:on(st.pflag),t:st.ptest,psec:st.psec,rf:st.rf});r.label='your review';}
 else if(SESSION[view]){Object.assign(r,{ids:ids(st.rq),ri:st.ri,rd:st.rd,sel:st.sel,sub:on(st.sub),rev:on(st.rev)});r.label={retry:'Retry mistakes',drilling:'your drill',flagged:'Flagged questions'}[view];}
 else r.label='the practice tests';
 if(r.ids)Object.assign(r,stamp(r.ids));
 try{localStorage.setItem(BKEY,JSON.stringify(r));}catch(e){}}
function readBack(){try{const r=JSON.parse(localStorage.getItem(BKEY)||'null');if(r&&Date.now()-r.at<BACK_TTL)return r;}catch(e){}return null;}
// Rebuild the saved view. False when there is nothing usable (then the caller routes home).
function restoreBack(r){try{localStorage.removeItem(BKEY);}catch(e){}
 if(!fits(r))return false;
 const by=new Map(allQ().map(q=>[q.id,q])),list=a=>(a||[]).map(id=>by.get(id)).filter(Boolean),flags=a=>{const o={};(a||[]).forEach(id=>o[id]=true);return o;};
 if(r.v==='review'){const pq=list(r.ids);if(!pq.length)return false;clearInterval(timerInt);
  Object.assign(st,{pq,pi:0,pdone:true,ptest:r.t||0,psec:r.psec||0,sel:r.sel||{},pflag:flags(r.flag),rev:{},rf:r.rf||'all'});st.sub=flags(r.ids);}
 else if(SESSION[r.v]){const rq=list(r.ids);if(!rq.length)return false;if(st.pdone)st.pq=[];
  Object.assign(st,{rk:SESSION[r.v],rq,ri:Math.min(r.ri||0,rq.length),rd:r.rd||0,sel:r.sel||{},sub:flags(r.sub),rev:flags(r.rev)});}
 else if(r.v==='study'){const m=(r.h||'').match(/^#\/study\/(\d+)/),n=m?+m[1]:0;if(st.pdone)st.pq=[];st.stest=FIXED[n-1]?n:0;loadStudy(st.stest);}
 else return false;
 view=r.v;history.replaceState(null,'',hashFor(view));render();
 const el=document.querySelector('[data-q="'+r.q+'"]');if(el&&el.scrollIntoView){el.scrollIntoView({block:'start'});window.scrollBy(0,-12);}else window.scrollTo(0,r.y||0);
 return true;}
// Home lists the tests; the selected one (0 = Random Mix) shows its two modes.
// Remembered per viewer. Default: the first test not yet taken in exam mode.
// FOCUS is the "Focused practice" tab: Drill, Retry mistakes and Flagged questions.
const FOCUS=-1,TKEY=EX.storagePrefix+'-test';
let homeTest=(()=>{try{const v=localStorage.getItem(TKEY);if(v!==null&&(v==='0'||+v===FOCUS||FIXED[+v-1]))return +v;}catch(e){}return null;})();
function selectedTest(){if(homeTest!==null&&(homeTest===0||homeTest===FOCUS||FIXED[homeTest-1]))return homeTest;const t=FIXED.find(t=>!attemptsFor(t.n).length);return t?t.n:FIXED.length?1:0;}
function selectTest(n){homeTest=n;try{localStorage.setItem(TKEY,String(n));}catch(e){}render();}
const PKEY=EX.storagePrefix+'-progress';
function freshProgress(){return{v:1,attempts:[],cur:null,ql:{}};}
function loadProgress(){try{const p=JSON.parse(localStorage.getItem(PKEY)||'null');if(p&&p.v===1&&Array.isArray(p.attempts)){if(!p.ql||typeof p.ql!=='object')p.ql=qlFromProgress(p);return cleanProg(p);}}catch(e){}return freshProgress();}
function saveProgress(){try{localStorage.setItem(PKEY,JSON.stringify(PROG));}catch(e){}if(window.cpSync)window.cpSync(PKEY);}
// Signed-in sync (account.js) merged in progress from another device: reload it, and redraw
// the home page, the only view that summarises it (an exam in progress is left alone).
// Signed in or out (account.js): the home page's "Saved in this browser / to your account" line changes.
window.addEventListener('cp-auth',()=>{ADM=null;if(view==='home')render();});
window.addEventListener('cp-sync',e=>{const ks=(e.detail&&e.detail.keys)||[];
 if(ks.indexOf(PKEY)>=0)PROG=loadProgress();
 if(view==='home'&&(ks.indexOf(PKEY)>=0||ks.indexOf(EX.storagePrefix+'-learn')>=0))render();});
let PROG=loadProgress();
// A test's time limit: its own secs, else the blueprint's scaled to its length
// (a 40-question test of a 60-question, 120-minute exam gets 80 minutes).
function testSecs(t){const T=t&&FIXED[t-1];if(!T)return EX.blueprint.durationSec;return T.secs||Math.round(EX.blueprint.durationSec*T.ids.length/EX.blueprint.questionCount/60)*60;}
function testLabel(t){return t&&FIXED[t-1]?FIXED[t-1].title:'Random Mix';}
function attemptsFor(t){return PROG.attempts.filter(a=>a.t===t&&(t<1||(a.v||1)===tv(t)));}
function pctOf(a){return a.n?Math.round(a.c/a.n*100):0;}
function fmtTime(sec){const m=Math.floor(sec/60),s=sec%60;return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');}
// Yes/No and Match items (q.statements) keep one answer per statement, in order: sel[i] is
// 'Yes'/'No' or an option letter. Select items keep a set of letters. All or nothing for both.
const isGrid=q=>q.type==='yn'||q.type==='match';
function answerMatches(q,sel){sel=sel||[];if(isGrid(q))return q.answer.length===sel.length&&q.answer.every((a,i)=>sel[i]===a);return sel.slice().sort().join(',')===q.answer.slice().sort().join(',');}
function hasAnswer(q,S){return((S||st).sel[q.id]||[]).some(Boolean);}
function isCorrect(q,S){S=S||st;return answerMatches(q,S.sel[q.id]);}
function saveCur(){if(!st.pq.length||st.pdone)return;const sel={};st.pq.forEach(q=>{if(st.sel[q.id])sel[q.id]=st.sel[q.id];});
 PROG.cur={t:st.ptest,ids:st.pq.map(q=>q.id),...stamp(st.pq.map(q=>q.id)),pi:st.pi,psec:st.psec,sel,flag:Object.keys(st.pflag).filter(k=>st.pflag[k])};PROG.curU=new Date().toISOString();saveProgress();}
// Every change to the unfinished run (saved, discarded, submitted) stamps PROG.curU, so
// account sync keeps the newer side. Without it a discarded run came back from the account.
function clearCur(){PROG.cur=null;PROG.curU=new Date().toISOString();}
// Rebuild st from the saved unfinished run. False if nothing usable is saved.
function restoreCur(){const c=PROG.cur;if(!c)return false;const by=new Map(allQ().map(q=>[q.id,q]));const pq=c.ids.map(id=>by.get(id)).filter(Boolean);
 if(!pq.length){clearCur();saveProgress();return false;}
 st.pq=pq;st.pi=Math.min(c.pi||0,pq.length-1);st.psec=c.psec;st.ptest=c.t||0;st.pdone=false;st.sel={...c.sel};st.sub={};st.rev={};st.pflag={};(c.flag||[]).forEach(id=>st.pflag[id]=true);st.rf='all';
 fitSaved();const now=st.pq[st.pi];st.pq=groupScn(st.pq);st.pi=st.pq.indexOf(now);
 startTimer();return true;}
const EXIT_MSG='Leave this exam? Your answers are saved and the timer pauses. You can resume from the home page.';
function resumePractice(){if(restoreCur())go('practice');else render();}
function discardCur(){clearCur();saveProgress();}
// Study mode state per test, kept in PROG.study[n] = {sel, sub:[ids], rev:[ids], as, y}.
// Saved on every change (renderStudy runs on each option click; Submit, Show
// Answer and Hide call saveStudy themselves), never "on leave": by then st may
// already hold a practice run. Only the scroll position is saved on leave.
function saveStudy(){if(view!=='study')return;const ids=new Set(studySet(st.stest).map(q=>q.id)),pick=o=>Object.keys(o).filter(k=>ids.has(k)&&o[k]);
 const sel={};Object.keys(st.sel).forEach(k=>{if(ids.has(k)&&st.sel[k]&&st.sel[k].length)sel[k]=st.sel[k];});
 PROG.study=PROG.study||{};const prev=PROG.study[sk(st.stest)]||{};
 PROG.study[sk(st.stest)]={sel,sub:pick(st.sub),rev:pick(st.rev),as:st.as,y:prev.y||0};saveProgress();}
function saveStudyScroll(){if(view!=='study'||!PROG.study||!PROG.study[sk(st.stest)])return;PROG.study[sk(st.stest)].y=Math.round(window.scrollY||0);saveProgress();}
function loadStudy(n){const s=(PROG.study||{})[sk(n)]||{};st.sel={...(s.sel||{})};st.sub={};st.rev={};(s.sub||[]).forEach(id=>st.sub[id]=true);(s.rev||[]).forEach(id=>st.rev[id]=true);fitSaved();st.as=s.as||0;return s.y||0;}
function studyStats(n){const s=(PROG.study||{})[sk(n)];if(!s||!s.sub||!s.sub.length)return null;const by=new Map(allQ().map(q=>[q.id,q]));let c=0;
 s.sub.forEach(id=>{const q=by.get(id);if(q&&answerMatches(q,(s.sel||{})[id]))c++;});return{done:s.sub.length,c};}
// Latest graded answer per question: PROG.ql[id] = [1 right | 0 wrong, ISO date].
// Written by every grading event (exam submit, Study Submit, Retry Submit),
// never by a peek. Retry mistakes and Readiness both read it.
function attemptIds(a){return Array.isArray(a.ids)?a.ids:a.t>0&&FIXED[a.t-1]?FIXED[a.t-1].ids:null;}
// Rebuilds ql from saved attempts and study state, for progress saved before ql
// existed and for imported backups. Study answers carry no date, so they go
// first and any exam attempt overrides them. Old Random Mix attempts did not
// store their ids, so only their wrong answers are known.
function qlFromProgress(p){const ql={},by=new Map([...BUILTIN,...CQ].map(q=>[q.id,q]));
 const put=(id,ok,d,v)=>{ql[id]=v>1?[ok,d,v]:[ok,d];};
 Object.entries(p.study||{}).forEach(([k,s])=>{(s&&s.sub||[]).forEach(id=>{const q=by.get(id);if(q)put(id,answerMatches(q,(s.sel||{})[id])?1:0,'',+k.split('.')[1]||1);});});
 (p.attempts||[]).slice().sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0).forEach(a=>{const w=new Set(a.wrong||[]);const v=id=>a.t>0?a.v||1:(a.vs||[])[(a.ids||[]).indexOf(id)]||1;(attemptIds(a)||[]).forEach(id=>put(id,w.has(id)?0:1,a.d,v(id)));w.forEach(id=>put(id,0,a.d,v(id)));});
 return ql;}
// An answer in a Drill, Retry or Flagged session also stamps PROG.fp, which ticks the Focused practice tab.
function recordResult(q,ok,d){d=d||new Date().toISOString();PROG.ql=PROG.ql||{};PROG.ql[q.id]=qres(q.id,ok?1:0,d);if(SESSION[view])PROG.fp=d;}
// Saved Flagged list: PROG.fl[id] = [1 on | 0 off, ISO date]. The off entry stays so account
// sync and backups can tell a removed flag from one never set (newer date wins, like ql).
// The Flag button in Study, Retry, Drill, Flagged and Review writes it. A flag in Exam mode
// (st.pflag) belongs to that attempt; those still on when the exam is submitted are added.
function isFlagged(id){const v=(PROG.fl||{})[id];return!!v&&v[0]===1;}
function setFlag(id,on,d){PROG.fl=PROG.fl||{};PROG.fl[id]=[on?1:0,d||new Date().toISOString()];}
function flaggedIds(){const have=new Set(allQ().map(q=>q.id));return Object.keys(PROG.fl||{}).filter(id=>PROG.fl[id][0]===1&&have.has(id));}
// Questions whose latest answer was wrong, optionally in one domain. Ids no
// longer in the bank (removed or held-back questions) are skipped.
function missedIds(d){const by=new Map(allQ().map(q=>[q.id,q]));return Object.keys(PROG.ql||{}).filter(id=>PROG.ql[id][0]===0&&by.has(id)&&(!d||by.get(id).domain===d));}
// Per-domain readiness from ql. A domain needs READY_MIN answers before it gets
// a verdict; the overall figure weights the domains that have one by blueprint.
const READY_MIN=5;
function readiness(){const DT=EX.blueprint.domainThreshold,ql=PROG.ql||{},rows=[];let wSum=0,wAcc=0;
 Object.keys(EX.domains).forEach(k=>{const d=Number(k),pool=allQ().filter(q=>q.domain===d),seen=pool.filter(q=>ql[q.id]),c=seen.filter(q=>ql[q.id][0]===1).length,n=seen.length,acc=n?Math.round(c/n*100):0;
  const status=!n||n<Math.min(READY_MIN,pool.length)?'none':acc>=DT?'ok':acc>=DT-15?'close':'work';
  if(status!=='none'){wSum+=EX.domains[k].weightPct;wAcc+=EX.domains[k].weightPct*c/n;}
  rows.push({d,pool:pool.length,n,c,acc,miss:n-c,status});});
 return{rows,overall:wSum?Math.round(wAcc/wSum*100):null,rated:rows.filter(r=>r.status!=='none').length};}
// Export/import is how progress moves between browsers without an account.
// Import merges: attempts already present (same test and date) are skipped.
function exportProgress(){const d={app:'certprep',exam:EX.id,exported:new Date().toISOString(),progress:PROG};
 const b=new Blob([JSON.stringify(d,null,1)],{type:'application/json'});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=EX.id+'-progress.json';document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(u);}
function mergeProgress(d){
 if(!d||d.app!=='certprep'||!d.progress||!Array.isArray(d.progress.attempts))throw new Error('This is not a progress file from this site.');
 if(d.exam!==EX.id)throw new Error('This file is for '+String(d.exam).toUpperCase()+', not '+EX.code+'.');
 const have=new Set(PROG.attempts.map(a=>a.t+'|'+a.d));let added=0;
 d.progress.attempts.forEach(a=>{if(a&&typeof a.t==='number'&&typeof a.c==='number'&&typeof a.n==='number'&&a.d&&!have.has(a.t+'|'+a.d)){PROG.attempts.push(a);have.add(a.t+'|'+a.d);added++;}});
 PROG.attempts.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
 if(!PROG.cur&&d.progress.cur&&Array.isArray(d.progress.cur.ids))PROG.cur=d.progress.cur;
 // Study state: take the imported one only for tests with nothing saved here.
 if(d.progress.study&&typeof d.progress.study==='object'){PROG.study=PROG.study||{};Object.keys(d.progress.study).forEach(k=>{const s=d.progress.study[k];if(!PROG.study[k]&&s&&typeof s==='object')PROG.study[k]=s;});}
 // Latest answer per question: keep whichever side answered more recently.
 const inQl=d.progress.ql&&typeof d.progress.ql==='object'?d.progress.ql:qlFromProgress(d.progress);PROG.ql=PROG.ql||{};
 Object.keys(inQl).forEach(id=>{const v=inQl[id];if(Array.isArray(v)&&(v[0]===0||v[0]===1)&&(v[2]||1)===qv(id)&&(!PROG.ql[id]||String(v[1]||'')>String(PROG.ql[id][1]||'')))PROG.ql[id]=[v[0],String(v[1]||''),...(v[2]>1?[v[2]]:[])];});cleanProg(PROG);
 if(typeof d.progress.fp==='string'&&d.progress.fp>String(PROG.fp||''))PROG.fp=d.progress.fp;
 const inFl=d.progress.fl&&typeof d.progress.fl==='object'?d.progress.fl:{};
 Object.keys(inFl).forEach(id=>{const v=inFl[id],h=(PROG.fl||{})[id];if(Array.isArray(v)&&(v[0]===0||v[0]===1)&&(!h||String(v[1]||'')>String(h[1]||'')))setFlag(id,v[0]===1,String(v[1]||''));});
 saveProgress();return added;}
function importProgress(){const inp=document.createElement('input');inp.type='file';inp.accept='.json,application/json';
 inp.onchange=()=>{const f=inp.files[0];if(!f)return;const r=new FileReader();r.onload=ev=>{try{const n=mergeProgress(JSON.parse(ev.target.result));alert(n?'Imported '+n+(n===1?' attempt.':' attempts.'):'Nothing new to import.');render();}catch(e){alert(e instanceof SyntaxError?'That file is not valid JSON.':e.message);}};r.readAsText(f);};inp.click();}

function hasSupa(){return SUPABASE_URL&&SUPABASE_ANON;}
// Questions ship with the page (exams/<exam>.js, generated by tools/build.js).
// Supabase is used for visitor metrics only; the browser keeps custom questions.
async function loadData(){try{CQ=JSON.parse(localStorage.getItem(EX.storagePrefix+'-cq')||'[]');}catch(e){CQ=[];}try{CS=JSON.parse(localStorage.getItem(EX.storagePrefix+'-cs')||'{}');}catch(e){CS={};}}
async function saveData(){localStorage.setItem(EX.storagePrefix+'-cq',JSON.stringify(CQ));localStorage.setItem(EX.storagePrefix+'-cs',JSON.stringify(CS));}

// Visit tracking
// Where the visit came from: utm_source/utm_campaign from a shared link (e.g. a LinkedIn post),
// else the referring site. The utm_ tags are then removed from the address bar so a bookmark or
// a re-shared link does not credit the same post again. Mirrored in learn.js.
function visitMeta(){const q=new URLSearchParams(location.search),m={path:location.pathname.slice(0,200),src:(q.get('utm_source')||'').slice(0,40),campaign:(q.get('utm_campaign')||'').slice(0,60),ref:''};
 try{const h=document.referrer&&new URL(document.referrer).hostname;if(h&&h!==location.hostname)m.ref=h.slice(0,80);}catch(e){}
 const tags=[...q.keys()].filter(k=>k.startsWith('utm_'));
 if(tags.length){tags.forEach(k=>q.delete(k));const s=q.toString();try{history.replaceState(history.state,'',location.pathname+(s?'?'+s:'')+location.hash);}catch(e){}}
 return m;}
// Anonymous visitor ID for unique-visitor counts: random, kept only in this browser ('cp-vid',
// same key in site.js and learn.js), never linked to an account. '' if storage is blocked.
function cpVid(){try{var v=localStorage.getItem('cp-vid');if(!v||!/^[0-9a-f]{24}$/.test(v)){var a=new Uint8Array(12),i;if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(a);else for(i=0;i<12;i++)a[i]=Math.random()*256|0;v='';for(i=0;i<12;i++)v+=(a[i]<16?'0':'')+a[i].toString(16);localStorage.setItem('cp-vid',v);}return v;}catch(e){return '';}}
async function trackVisit(){if(!hasSupa()||/^(localhost|127\.0\.0\.1)$/.test(location.hostname))return;// local previews are not visits
 try{const base={page:EX.visitPage||'home',ua:navigator.userAgent.substring(0,200)};
 const post=b=>fetch(SUPABASE_URL+'/rest/v1/visits',{method:'POST',headers:{'apikey':SUPABASE_ANON,'Authorization':'Bearer '+SUPABASE_ANON,'Content-Type':'application/json','Prefer':'return=minimal'},body:JSON.stringify(b)});
 const full=Object.assign({},base,visitMeta(),{vid:cpVid()});let r=await post(full);
 if(r.status===400){delete full.vid;r=await post(full);}// vid column not migrated yet
 if(r.status===400)r=await post(base);// source columns not migrated yet: still count the visit
 if(!r.ok)console.warn('Visit tracking:',r.status,await r.text());}catch(e){console.warn('Visit tracking error:',e);}}
function allQ(){return[...BUILTIN,...CQ];}
function allS(){return{...BS,...CS};}
function nextId(sn){const p='C'+sn+'.';const ex=CQ.filter(q=>q.id.startsWith(p)).map(q=>parseInt(q.id.split('.')[1])||0);return p+((ex.length?Math.max(...ex):0)+1);}

function selectPracticeQuestions(){const pool=allQ();const selected=[];const byD={};pool.forEach(q=>{if(!byD[q.domain])byD[q.domain]=[];byD[q.domain].push(q);});Object.entries(WEIGHTS).forEach(([d,count])=>{const avail=byD[d]||[];const sh=[...avail].sort(()=>Math.random()-.5);selected.push(...sh.slice(0,count));});return selected.sort(()=>Math.random()-.5);}
function shuffled(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
// Shared scenarios: a BS entry with set:1 is a case that several questions refer to. groupScn keeps
// the questions of one scenario next to each other, in the order in which the scenarios first appear.
function scnOf(q){const s=q&&allS()[q.scenario];return s&&s.set?s:null;}
function groupScn(list){const g=new Map();list.forEach((q,i)=>{const k=scnOf(q)?'s'+q.scenario:'q'+i;if(!g.has(k))g.set(k,[]);g.get(k).push(q);});return[...g.values()].flat();}
// A question may change its type or its statements between versions of the bank. A saved answer that no
// longer fits is dropped, with its result, so that the question can be answered again.
function fitSaved(){Object.keys(st.sel).forEach(id=>{const q=allQ().find(x=>x.id===id),v=st.sel[id];if(!q||!Array.isArray(v))return;
 const ok=isGrid(q)?v.length<=q.statements.length&&v.every(x=>x==null||(q.type==='yn'?x==='Yes'||x==='No':q.options.some(o=>o.l===x))):v.length<=(q.type==='multi'?q.select||2:1)&&v.every(x=>q.options.some(o=>o.l===x));
 if(!ok){delete st.sel[id];delete st.sub[id];}});}
// t: a fixed test number, or 0 for the Random mix. A fixed test always has the
// same questions; only their order changes between attempts (scenarios stay together).
function startPractice(t){t=typeof t==='number'?t:0;
 if(PROG.cur&&!confirm(testLabel(PROG.cur.t)+' is still in progress. Discard it and start '+testLabel(t)+'?'))return;
 if(t&&FIXED[t-1]){const by=new Map(allQ().map(q=>[q.id,q]));st.pq=groupScn(shuffled(FIXED[t-1].ids.map(id=>by.get(id)).filter(Boolean)));}
 else{t=0;st.pq=groupScn(selectPracticeQuestions());}
 st.ptest=t;st.pi=0;st.psec=testSecs(t);st.pflag={};st.pdone=false;st.sel={};st.sub={};st.rev={};st.rf='all';
 saveCur();startTimer();go('practice');}
let timerInt=null;
function startTimer(){clearInterval(timerInt);timerInt=setInterval(()=>{if(st.psec>0){st.psec--;if(st.psec%15===0)saveCur();const el=document.getElementById('timer');if(el){el.textContent=fmtTime(st.psec);el.className=st.psec<=600?'timer warn':'timer';}}else{clearInterval(timerInt);submitPractice();}},1000);}
// Leaving mid-exam keeps the run: the timer pauses and Home offers Resume.
// The saved copy (PROG.cur) is then the only source, so Discard really discards
// and Forward to #/practice goes through restoreCur(), which restarts the timer.
function pausePractice(){saveCur();clearInterval(timerInt);st.pq=[];}
function submitPractice(){if(st.pdone)return;clearInterval(timerInt);st.pdone=true;st.pq.forEach(q=>{st.sub[q.id]=true;});
 const now=new Date().toISOString();st.pq.forEach(q=>{recordResult(q,isCorrect(q),now);if(st.pflag[q.id]&&!isFlagged(q.id))setFlag(q.id,true,now);});
 const sc=calcScore(st.pq),ds={};Object.entries(sc.ds).forEach(([d,x])=>{if(x.t)ds[d]=[x.c,x.t];});
 PROG.attempts.push({t:st.ptest,...(tv(st.ptest)>1?{v:tv(st.ptest)}:{}),d:now,c:sc.c,n:sc.tot,ds,...(st.ptest?{}:{ids:st.pq.map(q=>q.id),...stamp(st.pq.map(q=>q.id))}),wrong:st.pq.filter(q=>!isCorrect(q)).map(q=>q.id),flag:Object.keys(st.pflag).filter(k=>st.pflag[k]),secs:testSecs(st.ptest)-st.psec});
 if(PROG.attempts.length>300)PROG.attempts=PROG.attempts.slice(-300);
 clearCur();saveProgress();go('report');}
function calcScore(questions){let c=0,at=0;const ds={};Object.keys(DM).forEach(d=>ds[d]={c:0,t:0,a:0});questions.forEach(q=>{if(ds[q.domain])ds[q.domain].t++;if(st.sub[q.id]){at++;if(ds[q.domain])ds[q.domain].a++;if(answerMatches(q,st.sel[q.id])){c++;if(ds[q.domain])ds[q.domain].c++;}}});return{c,at,tot:questions.length,ds};}
function E(tag,a,...ch){const e=document.createElement(tag);if(a)Object.entries(a).forEach(([k,v])=>{if(k==='className')e.className=v;else if(k==='innerHTML')e.innerHTML=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2).toLowerCase(),v);else if(k==='style'&&typeof v==='object')Object.assign(e.style,v);else e.setAttribute(k,v);});ch.flat().forEach(c=>{if(typeof c==='string')e.appendChild(document.createTextNode(c));else if(c)e.appendChild(c);});return e;}
// Rich text for exams that opt in (EXAM.richText): **bold** and `code` only. Returns text strings and
// <b>/<code> elements, never innerHTML, so question text cannot inject markup. Triple backticks inside a line are left as they are.
function rich(s){s=String(s==null?'':s);if(!EX.richText)return s;
  // An exhibit (``` lines in a stem: a log, config, API response or usage table) becomes a <pre>.
  if(s.indexOf('```\n')>=0){var out=[];s.split(/```\n([\s\S]*?)\n```/).forEach(function(p,i){if(i%2)out.push(E('pre',{className:'exh',tabindex:'0',role:'region','aria-label':'Exhibit'},p));else if(p.trim())out=out.concat(rich(p.trim()));});return out;}
  var f=[],re=/\*\*([^*]+)\*\*|(?<!`)`([^`\n]+)`(?!`)/g,i=0,m;while((m=re.exec(s))){if(m.index>i)f.push(s.slice(i,m.index));f.push(E(m[1]!==undefined?'b':'code',null,m[1]!==undefined?m[1]:m[2]));i=re.lastIndex;}if(i<s.length)f.push(s.slice(i));return f;}

// CSV helpers
function parseCSV(text){const rows=[];let row=[];let cell='';let inQ=false;for(let i=0;i<text.length;i++){const c=text[i];if(inQ){if(c==='"'){if(i+1<text.length&&text[i+1]==='"'){cell+='"';i++;}else inQ=false;}else cell+=c;}else{if(c==='"')inQ=true;else if(c===','){row.push(cell.trim());cell='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&i+1<text.length&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(c=>c))rows.push(row);row=[];cell='';}else cell+=c;}}row.push(cell.trim());if(row.some(c=>c))rows.push(row);return rows;}
function generateTemplate(){const h=['scenario_number','scenario_title','scenario_description','domain','type','select_count','question','option_a','option_b','option_c','option_d','option_e','correct_answers','rationale','why_not'];const e1=['1','','','1','single','','What signal drives the agentic loop?','Parsing NL text','Checking stop_reason','Counting iterations','Token threshold','','B','stop_reason is the designed signal.','A is unreliable.'];const q=v=>v.includes(',')||v.includes('"')||v.includes('\n')?'"'+v.replace(/"/g,'""')+'"':v;return[h,e1].map(r=>r.map(q).join(',')).join('\n');}
function downloadTemplate(){const b=new Blob([generateTemplate()],{type:'text/csv'});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=EX.exportNames.template;document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(u);}
function parseUploadRows(rows){if(rows.length<2)return{questions:[],errors:['No data rows.']};const hdr=rows[0].map(h=>h.toLowerCase().replace(/\s+/g,'_'));const col=n=>hdr.indexOf(n);const iSN=col('scenario_number'),iST=col('scenario_title'),iSD=col('scenario_description'),iDM=col('domain'),iTY=col('type'),iSE=col('select_count'),iQ=col('question'),iA=col('option_a'),iB=col('option_b'),iC=col('option_c'),iD=col('option_d'),iE=col('option_e'),iCA=col('correct_answers'),iR=col('rationale'),iWN=col('why_not');if(iQ<0||iCA<0||iSN<0||iDM<0)return{questions:[],errors:['Missing required columns.']};const questions=[];const errors=[];for(let i=1;i<rows.length;i++){const r=rows[i];if(!r[iQ])continue;const rn=i+1;const sn=parseInt(r[iSN]);if(!sn){errors.push('Row '+rn+': bad scenario_number');continue;}const dm=parseInt(r[iDM]);if(!dm||!EX.domains[dm]){errors.push('Row '+rn+': domain must be 1-'+Object.keys(EX.domains).length);continue;}const ty=(r[iTY]||'single').toLowerCase();const se=parseInt(r[iSE])||2;const labs='ABCDE';const optCols=[iA,iB,iC,iD,iE];const opts=[];optCols.forEach((ci,j)=>{if(ci>=0&&r[ci])opts.push({l:labs[j],t:r[ci]});});if(opts.length<2){errors.push('Row '+rn+': need 2+ options');continue;}const ans=(r[iCA]||'').split(',').map(a=>a.trim().toUpperCase()).filter(a=>a);if(!ans.length){errors.push('Row '+rn+': no answers');continue;}questions.push({sn,st:r[iST]||'',sd:r[iSD]||'',dm,ty,se,q:r[iQ],opts,ans,rat:r[iR]||'',wn:r[iWN]||''});}return{questions,errors};}

// Yes/No and Match items: one row per statement, one button per choice (Yes/No, or option
// letters A-D for Match). Same three states as renderQCard (graded / revealed / untouched),
// read at build time; every action updates state and calls render(), which rebuilds this
// card from state, so nothing is toggled on a node that render() is about to replace.
function renderGrid(q,opts,S,card,graded,revealed,showAns,allowSel){
  var yn=q.type==='yn',choices=yn?[{l:'Yes'},{l:'No'}]:q.options,n=q.statements.length;
  var sel=S.sel[q.id]||[],locked=graded||revealed;
  var body=E('div',{className:'qb'},E('p',null,rich(q.question)));
  if(!yn){var mo=E('ul',{className:'gq-opts'});q.options.forEach(function(o){mo.appendChild(E('li',null,E('span',{className:'ol'},o.l+'.'),' ',rich(o.t)));});body.appendChild(mo);}
  var hr=E('tr',null,E('th',{className:'gq-s'},yn?'Statement':'Item'));
  choices.forEach(function(c){hr.appendChild(E('th',null,c.l));});
  var tb=E('tbody');
  q.statements.forEach(function(stx,i){
    var tr=E('tr',{className:'gq-r'+(graded?(sel[i]===q.answer[i]?' ok':' wrong'):'')});
    tr.appendChild(E('td',{className:'gq-s'},E('span',{className:'ol'},(i+1)+'.'),' ',rich(stx)));
    choices.forEach(function(c){var isSel=sel[i]===c.l,isCor=q.answer[i]===c.l,cls='gq-c';
      if(locked&&isCor)cls+=' ok';if(isSel)cls+=' sel';if(graded&&isSel&&!isCor)cls+=' wrong';if(!allowSel||locked)cls+=' disabled';
      tr.appendChild(E('td',null,E('button',{type:'button',className:cls,'aria-pressed':String(isSel),'aria-label':'Statement '+(i+1)+': '+c.l,
        onClick:function(){if(!allowSel||S.sub[q.id]||S.rev[q.id]===true)return;var a=(S.sel[q.id]||[]).slice();while(a.length<n)a.push(null);a[i]=a[i]===c.l?null:c.l;S.sel[q.id]=a;render();}},c.l)));});
    tb.appendChild(tr);});
  body.appendChild(E('div',{className:'gq-w'},E('table',{className:'gq'+(yn?' gq-yn':' gq-m')},E('thead',null,hr),tb)));
  card.appendChild(body);

  var ab=E('div',{className:'ans-b',style:{display:revealed?'block':'none'}});
  ab.appendChild(E('div',{className:'al'},'Correct Answer'));
  ab.appendChild(E('div',{className:'av'},q.answer.map(function(a,i){return(i+1)+' '+a;}).join(', ')));
  ab.appendChild(E('div',{className:'rat'},rich(q.rationale)));
  if(q.objective){var ls=lessonForOb(q.objective),ow=E('div',{className:'wn'},'Exam objective: '+q.objective);if(ls)ow.appendChild(E('span',null,' · ',E('a',{href:ls.u,onClick:()=>saveBack(q)},'Read lesson '+ls.id)));ab.appendChild(ow);}
  if(q.notes&&q.notes.length===n){var nl=E('div',{className:'on'},E('div',{className:'al'},'Explanation of each statement'));
    q.notes.forEach(function(t,i){nl.appendChild(E('div',{className:'on-i'+(graded&&sel[i]!==q.answer[i]?'':' ok')},E('span',{className:'on-l'},(i+1)+'.'),' ',rich(t)));});ab.appendChild(nl);}
  if(q.ref){var parts=q.ref.split('|');ab.appendChild(E('div',{style:{marginTop:'.6rem',paddingTop:'.6rem',borderTop:'1px solid rgba(6,95,70,.12)'}},E('a',{href:parts[0],target:'_blank',style:{fontSize:'.78rem',color:'#2E86C1',textDecoration:'none',fontWeight:'600'}},'📖 '+parts[1]+' →')));}
  card.appendChild(ab);

  if(!showAns&&!opts.hideActions){var act=E('div',{className:'qa'});
    var peek=function(){if(q.id)S.rev[q.id]=true;saveStudy();render();};
    if(revealed)act.appendChild(E('button',{className:'btn btn-g',onClick:function(){if(q.id)delete S.rev[q.id];saveStudy();render();}},'Hide'));
    else if(graded)act.appendChild(E('button',{className:'btn btn-p',onClick:peek},'Show Answer'));
    else{
      // Submit appears once every statement has an answer, so a partial grid is never graded by accident.
      if(q.answer.every(function(_,i){return!!sel[i];}))act.appendChild(E('button',{className:'btn btn-p',onClick:function(){S.sub[q.id]=true;recordResult(q,isCorrect(q,S));saveStudy();saveProgress();render();}},'Submit'));
      act.appendChild(E('button',{className:'btn btn-g',onClick:peek},'Show Answer'));}
    card.appendChild(act);}
  return card;}

// The scenario a question belongs to. mode 'side' (exam, retry, drill, flagged): open, beside the question on
// wide screens; 'top' (Try a question, Study by domain): open above it; 'shut': one line that opens.
// Whether the reader opened or closed it is kept across re-renders, per scenario (per question for 'shut').
const scnOpen={};
function renderScn(q,s,mode,card){const key=mode==='shut'?q.id:'s'+q.scenario,open=key in scnOpen?scnOpen[key]:mode!=='shut';
  const box=E('details',{className:'scn'},E('summary',null,E('span',{className:'scn-l'},'Scenario'),' ',s.t),E('div',{className:'scn-b'},...String(s.d||'').split('\n\n').map(p=>E('p',null,rich(p)))));
  const cls=on=>{card.className=card.className.replace(/ scn-(side|top|shut|off)/g,'')+' scn-'+(mode==='side'&&!on?'off':mode);};
  if(open)box.setAttribute('open','');cls(open);
  box.addEventListener('toggle',()=>{scnOpen[key]=box.open;cls(box.open);});
  card.appendChild(box);}

// Shared question card renderer
function renderQCard(q,opts){
  var S=opts.state||st;var showAns=opts.showAnswer===true;var allowSel=opts.allowSelect!==false;var showAdmin=opts.showAdmin;
  var card=E('div',{className:'qc'+(q.custom?' cust':''),'data-q':q.id});var d=DM[q.domain];var tl=q.type==='yn'?'Yes / No':q.type==='match'?'Match':q.type==='multi'?'Select '+(q.select||2):'Select one';
  var qh=E('div',{className:'qh'},E('span',{className:'qn'},q.id),E('span',{className:'badge',style:{background:domainTint(q.domain),color:domainColor(q.domain)}},DL+q.domain),E('span',{className:'badge b-type'},tl));
  if(q.difficulty)qh.appendChild(E('span',{className:'badge b-type'},q.difficulty.charAt(0).toUpperCase()+q.difficulty.slice(1)));
  if(q.custom&&showAdmin){qh.appendChild(E('span',{className:'badge b-custom'},'Custom'));var rt=E('div',{className:'qhr'});rt.appendChild(E('button',{className:'btn btn-g btn-sm',innerHTML:IC.edit,onClick:()=>{st.modal={t:'eq',q};render();}}));rt.appendChild(E('button',{className:'btn btn-g btn-sm',innerHTML:IC.trash,style:{color:'var(--danger)'},onClick:()=>{if(confirm('Delete?')){CQ=CQ.filter(c=>c.id!==q.id);saveData();render();}}}));qh.appendChild(rt);}
  if(opts.flaggable){var isFl=S.pflag[q.id];qh.appendChild(E('button',{className:'btn btn-g btn-sm',innerHTML:IC.flag,style:isFl?{color:'#C0522A'}:{},onClick:()=>{S.pflag[q.id]=!S.pflag[q.id];render();}}));}
  else if(S===st){// Saved Flagged list. Updated in place: no re-render, so an open answer and the scroll stay put.
   var fb=E('button',{type:'button',className:'btn btn-g btn-sm qflag'}),drawF=function(){var on=isFlagged(q.id);fb.innerHTML=IC.flag+(on?'Flagged':'Flag');fb.className='btn btn-g btn-sm qflag'+(on?' on':'');fb.setAttribute('aria-pressed',String(on));fb.setAttribute('title',on?'Remove from your Flagged list':'Save to your Flagged list');};
   drawF();fb.addEventListener('click',function(){setFlag(q.id,!isFlagged(q.id));saveProgress();drawF();});qh.appendChild(fb);}
  card.appendChild(qh);
  var sc=scnOf(q);if(sc)renderScn(q,sc,opts.scn||'side',card);

  // Two independent states, deliberately kept apart:
  //   graded (S.sub)  - set ONLY by Submit. Permanent: it is the user's
  //                      result, counts in calcScore, and survives Hide.
  //   revealed (S.rev)- set by Show Answer. A peek, not an attempt. It is
  //                      fully undone by Hide and never reaches calcScore.
  // Keyed strictly by this card's own q.id, so one card can never affect
  // another. Merging these two was what made Hide leave the correct answer
  // highlighted and made peeking silently score a question as wrong.
  var graded=S.sub[q.id]===true;
  var revealed=showAns||(!!q.id&&S.rev[q.id]===true);
  var locked=graded||revealed;
  if(isGrid(q))return renderGrid(q,opts,S,card,graded,revealed,showAns,allowSel);

  var body=E('div',{className:'qb'},E('p',null,rich(q.question)));
  var ol=E('ul',{className:'opts'});
  q.options.forEach(function(opt){var sel=S.sel[q.id]||[];var isSel=sel.includes(opt.l);var isCor=q.answer.includes(opt.l);
    var cls='';
    if(graded&&isCor)cls=' ok';else if(graded&&isSel&&!isCor)cls=' wrong';
    else if(revealed&&isCor)cls=' ok'+(isSel?' sel':'');
    else if(isSel)cls=' sel';
    if(!allowSel||locked)cls+=' disabled';
    ol.appendChild(E('li',{className:cls,onClick:function(){if(!allowSel||S.sub[q.id]||(!!q.id&&S.rev[q.id]===true))return;if(q.type==='multi'){var s=S.sel[q.id]||[];if(s.includes(opt.l))s=s.filter(function(x){return x!==opt.l;});else if(s.length<(q.select||2))s=s.concat([opt.l]);S.sel[q.id]=s;}else S.sel[q.id]=[opt.l];render();}},E('span',{className:'ol'},opt.l+'.'),' ',rich(opt.t)));
  });body.appendChild(ol);card.appendChild(body);

  var ab=E('div',{className:'ans-b',style:{display:revealed?'block':'none'}});
  ab.appendChild(E('div',{className:'al'},'Correct Answer'));
  ab.appendChild(E('div',{className:'av'},q.answer.join(', ')));
  ab.appendChild(E('div',{className:'rat'},rich(q.rationale)));
  if(q.objective){var ls=lessonForOb(q.objective),ow=E('div',{className:'wn'},'Exam objective: '+q.objective);if(ls)ow.appendChild(E('span',null,' \u00b7 ',E('a',{href:ls.u,onClick:()=>saveBack(q)},'Read lesson '+ls.id)));ab.appendChild(ow);}
  if(q.notes&&q.notes.length===q.options.length){var nl=E('div',{className:'on'},E('div',{className:'al'},'Explanation of each option'));q.options.forEach(function(op,i){var good=q.answer.includes(op.l);nl.appendChild(E('div',{className:'on-i'+(good?' ok':'')},E('span',{className:'on-l'},op.l+'.'),' ',rich(q.notes[i])));});ab.appendChild(nl);}
  else if(q.whynot)ab.appendChild(E('div',{className:'wn'},'Why not the others: ',rich(q.whynot)));
  if(q.ref){var parts=q.ref.split('|');ab.appendChild(E('div',{style:{marginTop:'.6rem',paddingTop:'.6rem',borderTop:'1px solid rgba(6,95,70,.12)'}},E('a',{href:parts[0],target:'_blank',style:{fontSize:'.78rem',color:'#2E86C1',textDecoration:'none',fontWeight:'600'}},'📖 '+parts[1]+' →')));}
  card.appendChild(ab);

  // Actions - use DOM toggling, NOT re-render
  if(!showAns&&!opts.hideActions){
    var actions=E('div',{className:'qa'});
    var submitBtn=E('button',{className:'btn btn-p',style:{display:'none'},onClick:function(){
      S.sub[q.id]=true;recordResult(q,isCorrect(q,S));saveStudy();saveProgress();
      // Highlight correct/wrong options
      var lis=ol.querySelectorAll('li');
      lis.forEach(function(li){
        var label=li.querySelector('.ol').textContent.replace('.','').trim();
        var isCorrect=q.answer.includes(label);
        var isSelected=(S.sel[q.id]||[]).includes(label);
        li.classList.remove('sel');li.classList.add('disabled');
        if(isCorrect)li.classList.add('ok');
        else if(isSelected)li.classList.add('wrong');
      });
      submitBtn.style.display='none';
      skipBtn.style.display='none';
      showAnsBtn.style.display='inline-flex';
    }},'Submit');

    // Peeking marks the correct option and locks the list, but never sets
    // S.sub, so it is not an attempt and never reaches calcScore.
    function applyPeek(){
      ol.querySelectorAll('li').forEach(function(li){
        var label=li.querySelector('.ol').textContent.replace('.','').trim();
        if(q.answer.includes(label))li.classList.add('ok');
        li.classList.add('disabled');
      });
    }
    // Undo of applyPeek. Only ever called for an ungraded question, so it
    // cannot wipe real Submit feedback: the user's own 'sel' is left intact.
    function clearPeek(){
      ol.querySelectorAll('li').forEach(function(li){
        li.classList.remove('ok');li.classList.remove('disabled');
      });
    }
    function reveal(){
      ab.style.display='block';
      if(q.id)S.rev[q.id]=true;saveStudy();
      submitBtn.style.display='none';showAnsBtn.style.display='none';skipBtn.style.display='none';
      hideBtn.style.display='inline-flex';
      if(!S.sub[q.id])applyPeek();
    }

    var showAnsBtn=E('button',{className:'btn btn-p',style:{display:'none'},onClick:reveal},'Show Answer');
    var skipBtn=E('button',{className:'btn btn-g',style:{display:'none'},onClick:reveal},'Show Answer');

    var hideBtn=E('button',{className:'btn btn-g',style:{display:'none'},onClick:function(){
      ab.style.display='none';
      if(q.id)delete S.rev[q.id];saveStudy();
      hideBtn.style.display='none';
      if(S.sub[q.id]){
        // Graded: Submit's ok/wrong marking is the user's result, so it stays.
        showAnsBtn.style.display='inline-flex';
      }else{
        // Only peeked: undo the reveal completely, back to the user's own
        // selection, and let them still answer the question properly.
        clearPeek();
        if((S.sel[q.id]||[]).length>0)submitBtn.style.display='inline-flex';
        skipBtn.style.display='inline-flex';
      }
    }},'Hide');

    // Initial button visibility. Selection state is read directly here rather
    // than via a click listener: clicking an option calls render(), which
    // rebuilds the card, so a listener on the old node could never show
    // Submit. That is why Submit was previously unreachable.
    if(revealed){
      hideBtn.style.display='inline-flex';
    }else if(S.sub[q.id]){
      showAnsBtn.style.display='inline-flex';
    }else{
      if((S.sel[q.id]||[]).length>0)submitBtn.style.display='inline-flex';
      skipBtn.style.display='inline-flex';
    }
    actions.appendChild(submitBtn);actions.appendChild(showAnsBtn);actions.appendChild(skipBtn);actions.appendChild(hideBtn);
    card.appendChild(actions);
  }
  return card;}
function renderDomainScores(sc){const sm=E('div',{className:'score-s'},E('h3',null,'Score by '+DWC));const rs=E('div',{className:'ds'});Object.entries(DM).forEach(([d,info])=>{const dd=sc.ds[d];const dp=dd.a?Math.round(dd.c/dd.a*100):0;rs.appendChild(E('div',{className:'dsr'},E('span',{className:'dn'},DL+d+': '+info.n),E('div',{className:'db'},E('div',{className:'dbf',style:'width:'+dp+'%;background:'+domainColor(d)})),E('span',{className:'dp',style:'color:'+domainColor(d)},dd.a?dp+'%':'-')));});sm.appendChild(rs);return sm;}

// Views
// A returning reader of the learning guide gets one compact line above the tests: lesson
// progress (kept by the guide's learn.js in '<prefix>-learn') and a link to the next unread
// lesson. Shown only once a lesson is complete: the exam tab bar already links the guide itself.
function learnDone(){try{const p=JSON.parse(localStorage.getItem(EX.storagePrefix+'-learn')||'null');if(p&&p.done)return p.done;}catch(e){}return{};}
function learnProgress(){const done=learnDone();
 return{n:LESSONS.filter(l=>done[l.id]).length,next:LESSONS.find(l=>!done[l.id])};}
function learnStrip(){const {n,next}=learnProgress();
 const go=next?{href:next.u,t:'Continue with '+next.id+' '+next.n}:{href:LEARN.u,t:'Review the guide'};
 return E('div',{className:'learn-strip'},E('div',{className:'ls-t'},E('span',{className:'ls-k'},'Learning guide'),
   E('span',{className:'ls-p'},n+' of '+LESSONS.length+' lessons complete')),
  E('a',{className:'ls-go',href:go.href},go.t+' →'));}
// Exam overview pieces for the home page. Every number is derived from the
// data (blueprint, tests, bank, guide index), never typed into copy.
function lessonsIn(d){return LESSONS.filter(l=>String(l.id).split('.')[0]===String(d));}
function domainUrl(d){const l=lessonsIn(d)[0];return l?l.u.replace(/[^/]+\/$/,''):null;}
function renderStats(){const B=EX.blueprint,s=E('div',{className:'ov-stats','aria-label':'At a glance'});
 const tile=(v,l)=>s.appendChild(E('div',{className:'ov-t'},E('span',{className:'ov-v'},v),E('span',{className:'ov-l'},l)));
 if(LESSONS.length)tile(String(LESSONS.length),'Lessons');
 tile(String(BQ.length),'Practice questions');
 if(FIXED.length)tile(String(FIXED.length),FIXED.length===1?'Practice test':'Practice tests');
 tile(B.questionCount+' / '+Math.round(B.durationSec/60)+' min','Exam items / time');
 if(B.passScaled)tile(B.passScaled+' / '+B.scaledMax,'Pass mark');else tile(B.tiers.pass+'%','Our target');
 if(B.fee)tile(B.fee,'Exam fee');
 return s;}
// Ten fixed sample questions from published Test 1, answered in place and shown
// in order (TRY_N, spread over the domains round-robin in Test 1 order). They
// keep their own state (tryS), so they never touch a study or exam run, but a
// submitted answer is graded like any other and counts in Readiness. After the
// tenth the card points to the full test instead of repeating.
const TRY_N=10;let tryI=null;const tryS={sel:{},sub:{},rev:{},pflag:{}};
function tryPool(){const T=FIXED[0];if(!T)return[];const by=new Map(allQ().map(q=>[q.id,q]));
 const qs=T.ids.map(id=>by.get(id)).filter(Boolean),g=new Map();qs.forEach(q=>{if(!g.has(q.domain))g.set(q.domain,[]);g.get(q.domain).push(q);});
 const ds=[...g.keys()].sort((x,y)=>x-y),out=[];while(out.length<Math.min(TRY_N,qs.length))ds.forEach(d=>{const l=g.get(d);if(l.length&&out.length<TRY_N)out.push(l.shift());});return out;}
function firstTry(){const pool=tryPool(),ql=PROG.ql||{};const i=pool.findIndex(q=>!ql[q.id]);return i<0?0:i;}
function renderTryCard(){const pool=tryPool();if(!pool.length)return null;if(tryI===null)tryI=firstTry();
 const n=pool.length,cur=PROG.cur&&PROG.cur.t===1,start=E('button',{type:'button',className:'btn btn-p',onClick:()=>cur?resumePractice():startPractice(1)},(cur?'Resume ':'Start ')+FIXED[0].title+' (Exam mode)');
 const p=E('section',{className:'panel try-card','aria-label':'Try a question'});
 if(tryI>=n){p.appendChild(E('div',{className:'try-h'},E('h2',null,'Try a question'),E('span',null,n+' samples from '+FIXED[0].title)));
  p.appendChild(E('p',{className:'ov-p'},'That was the last of the '+n+' sample questions. For more, take '+FIXED[0].title+' in Exam mode ('+FIXED[0].ids.length+' questions, timed) or open it in Study mode.'));
  const acts=E('div',{className:'try-acts'});acts.appendChild(E('button',{type:'button',className:'btn btn-g',onClick:()=>{tryS.sel={};tryS.sub={};tryS.rev={};tryI=0;render();}},'Start the samples again'));acts.appendChild(start);p.appendChild(acts);return p;}
 const q=pool[tryI];
 p.appendChild(E('div',{className:'try-h'},E('h2',null,'Try a question'),E('span',null,'Sample '+(tryI+1)+' of '+n+' from '+FIXED[0].title)));
 p.appendChild(renderQCard(q,{state:tryS,scn:'top'}));
 const acts=E('div',{className:'try-acts'});
 acts.appendChild(E('button',{type:'button',className:'btn btn-g',onClick:()=>{tryI++;render();}},tryI+1<n?'Next sample':'Finish samples'));
 acts.appendChild(start);p.appendChild(acts);return p;}
function renderDomainCards(){const p=E('section',{className:'panel',style:{margin:'0 0 1rem'}});
 p.appendChild(E('h2',{className:'ov-h'},'Exam '+DWC+'s'));
 p.appendChild(E('p',{className:'ov-p'},EX.copy.domainsIntro));
 const g=E('div',{className:'dom-cards'});
 Object.keys(EX.domains).forEach((k,i)=>{const D=EX.domains[k],c=domainColor(k,i),n=lessonsIn(k).length,u=domainUrl(k);
  const card=E('div',{className:'dom-card',style:{borderTopColor:c}});
  card.appendChild(E('div',{className:'dc-top'},E('span',{className:'dc-d',style:{color:c}},DL+k),E('span',{className:'dc-w',style:{color:c}},D.weightPct+'%')));
  card.appendChild(E('div',{className:'dc-n'},D.n));
  card.appendChild(E('div',{className:'dc-bar'},E('span',{style:{width:D.weightPct+'%',background:c}})));
  card.appendChild(E('p',{className:'dc-b'},D.blurb));
  if(u&&n)card.appendChild(E('a',{className:'dc-l',href:u},'Read the '+n+(n===1?' lesson':' lessons')+' →'));
  g.appendChild(card);});
 p.appendChild(g);return p;}
function renderIncluded(){const p=E('section',{className:'panel',style:{margin:'0 0 1rem'}});
 p.appendChild(E('h2',{className:'ov-h'},'What\'s included, free'));
 const ul=E('ul',{className:'incl'}),li=(...k)=>ul.appendChild(E('li',null,...k));
 if(LESSONS.length){li(E('a',{href:LEARN.u},'Learning guide'),': '+LESSONS.length+' lessons, one per exam objective, with check questions and exercises');
  li(E('a',{href:LEARN.u+'cheat-sheet/'},'Cheat sheet'),': every '+DW+' on a few printable pages');}
 const nt=FIXED.length;
 li(BQ.length+' original practice questions'+(nt?' in '+nt+' fixed '+(nt===1?'test':'tests')+' of '+FIXED[0].ids.length+', plus Random Mix':''));
 li('Study mode (self-paced) and Exam mode (timed, scored by '+DW+')');
 li('Every answer explained, with a documentation link'+(LESSONS.length?' and the matching lesson':''));
 li('Readiness by '+DW+', a retry list of the questions you missed, drills on the '+DW+'s you choose and a saved Flagged list');
 li('Progress saved as you go; sign in (optional) to continue on another device');
 p.appendChild(ul);
 p.appendChild(E('p',{style:{fontSize:'.76rem',color:'var(--text-m)',lineHeight:'1.6',marginTop:'.6rem'}},EX.copy.disclaimer));
 return p;}
function renderFaq(){const F=EX.copy.faq;if(!F||!F.length)return null;
 const p=E('section',{className:'panel',style:{margin:'0 0 1rem'}});
 p.appendChild(E('h2',{className:'ov-h'},'Exam FAQ'));
 F.forEach((f,i)=>{const d=E('details',{className:'faq'}),key='faq'+i;if(homeOpen.has(key))d.open=true;d.addEventListener('toggle',()=>{if(d.open)homeOpen.add(key);else homeOpen.delete(key);});d.appendChild(E('summary',null,f.q));d.appendChild(E('p',null,f.a));p.appendChild(d);});
 return p;}
function renderHome(){const app=document.getElementById('app');app.innerHTML='';const aq=allQ();
 // The site header and exam tabs above #app (static in the shell) handle navigation.
 app.appendChild(E('div',{className:'hdr'},E('h1',null,EX.code+' Practice Exam'),E('div',{className:'sub'},EX.name)));
 const ct=E('div',{className:'container'});
 // A version note (EX.copy.versionNote) links exams that come in more than one version.
 const vn=EX.copy.versionNote;if(vn)ct.appendChild(E('div',{className:'vnote'},E('span',null,vn.text),' ',E('a',{href:vn.href},vn.label+' →'),...(vn.more?[' · ',E('a',{href:vn.more.href},vn.more.label+' →')]:[])));
 ct.appendChild(renderStats());
 if(LESSONS.length&&learnProgress().n)ct.appendChild(learnStrip());

 // Tests come first so a returning user can start without scrolling; the exam
 // reference material follows for anyone who wants it.
 const modeHdr=E('div',{style:{margin:'1rem 0 .6rem'}});
 modeHdr.appendChild(E('h2',{style:{fontSize:'1rem',fontWeight:'700',marginBottom:'.3rem'}},'Practice Tests'));
 modeHdr.appendChild(E('p',{style:{fontSize:'.82rem',color:'var(--text-2)',lineHeight:'1.65'}},EX.copy.modeIntro));
 ct.appendChild(modeHdr);
 const mins=Math.round(EX.blueprint.durationSec/60),qn=EX.blueprint.questionCount;

 // An unfinished run (closed tab, Exit, reload) can be resumed or discarded.
 if(PROG.cur){const c=PROG.cur,done=Object.keys(c.sel||{}).length;
  ct.appendChild(E('div',{className:'resume-bar'},
   E('div',null,E('strong',null,testLabel(c.t)+' in progress'),E('span',null,done+' of '+c.ids.length+' answered · '+fmtTime(c.psec)+' left · timer paused')),
   E('div',{className:'resume-acts'},E('button',{className:'btn btn-p',onClick:resumePractice},'Resume'),
    E('button',{className:'btn btn-g',onClick:()=>{if(confirm('Discard this unfinished run? Its answers are not scored.')){discardCur();render();}}},'Discard'))));}

 // One card: a tab per test across the top (ticked once taken in exam mode)
 // and, below it, the selected test with its two modes. Tabs rather than a side
 // list, so the card has no empty column however many tests there are.
 const cur=selectedTest(),isMix=cur===0&&FIXED.length>0;
 const layout=E('div',{className:'test-card'});
 const side=E('nav',{className:'test-list','aria-label':'Practice tests'});
 const item=(n,label,done,extra)=>{const b=E('button',{type:'button',className:'tl-item'+(n===cur?' on':''),'aria-current':n===cur?'true':'false',onClick:()=>selectTest(n)});
  b.appendChild(E('span',{className:'tl-box'+(done?' done':''),'aria-hidden':'true'},done?'\u2713':''));
  b.appendChild(E('span',{className:'tl-name'},label));if(extra)b.appendChild(E('span',{className:'tl-x'},extra));return b;};
 // Tabs use a short label ("Test 2"): the section heading already says
 // Practice Tests and the panel below shows the full title. Keeps five tests
 // plus Random Mix on one line on desktop.
 FIXED.forEach(t=>{const at=attemptsFor(t.n);side.appendChild(item(t.n,t.short||t.title.replace(/^Practice /,''),at.length>0,at.length?'Best '+at.reduce((m,a)=>Math.max(m,pctOf(a)),0)+'%':''));});
 const ra=attemptsFor(0);
 side.appendChild(item(0,FIXED.length?'Random Mix':'All Questions',ra.length>0,ra.length?'Last '+pctOf(ra[ra.length-1])+'%':''));
 side.appendChild(item(FOCUS,'Focused practice',!!PROG.fp,''));

 const main=E('section',{className:'test-main'});
 const T=FIXED[cur-1],isFocus=cur===FOCUS;
 main.appendChild(E('div',{className:'tm-k'},T?'Test '+T.n+' of '+FIXED.length:isFocus?'Untimed':isMix?'Exam mode only':'Question bank'));
 main.appendChild(E('h3',{className:'tm-h'},T?T.title:isFocus?'Focused practice':isMix?'Random Mix':'All Questions'));
 const shortT=T&&T.ids.length<qn;
 main.appendChild(E('p',{className:'tm-p'},T?(shortT?'A shorter test: the '+T.ids.length+' questions that are not in the other tests, so its '+DW+' mix differs from the real exam. The timer is scaled to match.':'A fixed set of '+T.ids.length+' questions in the exam\'s '+DW+' proportions'+(FIXED.length>1?', with no question shared with the other tests':'')+'.')+' Take it as many times as you like, in either mode.':isFocus?'Short sessions on what you need most, with the answer and rationale after each question. Your answers count toward Readiness.':isMix?EX.copy.practiceCard:'Every question in the bank, grouped by '+DW+'.'));
 main.appendChild(E('h4',{className:'tm-h2'},isFocus?'Choose what to practice':'Choose a mode to begin'));
 const modes=E('div',{className:'mode2-grid'+(isFocus?' three':'')});
 const fact=(icon,label,value)=>E('div',{className:'m2f'},E('span',{className:'m2f-l'},icon+' '+label),E('span',{className:'m2f-v'},value));
 const hm=m=>m%60?Math.floor(m/60)+'h '+(m%60)+'min':(m/60)+'h';
 const mcard=(title,text,facts,status,onGo,cls)=>{const c=E('button',{type:'button',className:'mode2'+(cls?' '+cls:''),onClick:onGo});
  c.appendChild(E('div',{className:'m2-top'},E('span',{className:'m2-ic',innerHTML:{exam:IC.play,drill:IC.play,retry:IC.reset,flag:IC.flag}[cls]||IC.book}),E('div',null,E('span',{className:'m2-t'},title),E('span',{className:'m2-d'},text))));
  const fr=E('div',{className:'m2-facts'});facts.forEach(x=>fr.appendChild(x));c.appendChild(fr);
  // Always present (empty if no status) so both cards line up row for row.
  c.appendChild(E('div',{className:'m2-s'},status||''));return c;};
 const nq=T?T.ids.length:isMix?qn:allQ().length;
 if(isFocus){const m=missedIds().length,f=flaggedIds().length,add=(c,off)=>{if(off)c.setAttribute('disabled','');modes.appendChild(c);},qs=n=>[fact('\u2630','Questions',n),fact('\u23F1','Duration','Untimed')];
  add(mcard('Drill by '+DW,'Questions from the '+DW+'s you choose, missed and unseen ones first.',qs(DRILL_N.slice(0,-1).join(', ')+' or '+DRILL_N[DRILL_N.length-1]),'',()=>openDrill(),'drill'));
  add(mcard('Retry mistakes','Every question whose latest answer was wrong. It leaves the list once you get it right.',qs(String(m)),m?'':'Nothing to retry yet',()=>startRetry(0),'retry'),!m);
  add(mcard('Flagged questions','The questions you saved with the Flag button, from any test.',qs(String(f)),f?'':'Nothing flagged yet',startFlagged,'flag'),!f);}
 else if(!isMix)modes.appendChild(mcard('Study mode','Self-paced, with the answer and rationale after each question.',
  [fact('\u2630','Questions',String(nq)),fact('\u23F1','Duration','Untimed'),fact('\u2691','Target','No target')],(ss=>ss?'Answered '+ss.done+' of '+nq+' \u00b7 '+ss.c+' correct':'')(studyStats(cur)),()=>startStudy(cur),'study'));
 if(T||cur===0){const at=attemptsFor(cur),last=at[at.length-1],best=at.reduce((m,a)=>Math.max(m,pctOf(a)),0),live=PROG.cur&&PROG.cur.t===cur;
  modes.appendChild(mcard('Exam mode','Timed like the real exam, scored by '+DW+' at the end.',
   [fact('\u2630','Questions',String(T?T.ids.length:qn)),fact('\u23F1','Duration',hm(Math.round(testSecs(cur)/60))),fact('\u2691','Target',EX.blueprint.tiers.pass+'%')],
   live?'In progress: select to resume':at.length?'Best '+best+'% · Last '+pctOf(last)+'% · '+at.length+(at.length===1?' attempt':' attempts'):'Not taken yet',
   ()=>live?resumePractice():startPractice(cur),'exam'));}
 main.appendChild(modes);
 layout.appendChild(side);layout.appendChild(main);ct.appendChild(layout);
 if(Object.keys(PROG.ql||{}).length)ct.appendChild(renderReadiness());
 ct.appendChild(renderPlan());

 // Progress is per browser. One short line; the backup/restore/reset tools sit
 // in a panel it opens (direct DOM toggle, remembered in homeOpen like the
 // other collapsibles), so the home page stays uncluttered, also on phones.
 const hasData=PROG.attempts.length>0||!!PROG.cur||Object.keys(PROG.ql||{}).length>0||Object.keys(PROG.fl||{}).length>0||(PROG.study&&Object.keys(PROG.study).length>0);
 const pl=E('div',{className:'prog-links'});
 const dataBtn=E('button',{type:'button','aria-expanded':'false'},'Move or reset progress');
 pl.appendChild(E('span',null,document.documentElement.hasAttribute('data-cp-in')?'Saved to your account':'Saved in this browser'));pl.appendChild(E('span',{className:'pl-sep','aria-hidden':'true'},'·'));pl.appendChild(dataBtn);
 const dp=E('div',{className:'data-panel'});
 dp.appendChild(E('p',null,document.documentElement.hasAttribute('data-cp-in')?'You are signed in, so your scores and study progress are saved to your account and appear on any device where you sign in. You can also download a backup file.':'Your scores and study progress are kept in this browser. To continue on another device, sign in (top right), or download a backup here and restore it there.'));
 const acts=E('div',{className:'dp-acts'});
 acts.appendChild(E('button',{className:'btn btn-g',type:'button',onClick:exportProgress},E('span',{innerHTML:IC.download}),'Download backup'));
 acts.appendChild(E('button',{className:'btn btn-g',type:'button',onClick:importProgress},E('span',{innerHTML:IC.upload}),'Restore from backup'));
 if(hasData)acts.appendChild(E('button',{className:'btn btn-g dp-reset',type:'button',onClick:()=>{if(confirm('Delete all saved scores, study progress and any unfinished exam for '+EX.code+' in this browser?')){const pl=PROG.plan;PROG=freshProgress();if(pl)PROG.plan=pl;PROG.rs=PROG.curU=new Date().toISOString();saveProgress();render();}}},E('span',{innerHTML:IC.reset}),'Reset'));
 dp.appendChild(acts);
 const setDp=open=>{if(open)homeOpen.add('data');else homeOpen.delete('data');dp.style.display=open?'block':'none';dataBtn.setAttribute('aria-expanded',String(open));};
 setDp(homeOpen.has('data'));dataBtn.addEventListener('click',()=>setDp(!homeOpen.has('data')));
 ct.appendChild(pl);ct.appendChild(dp);

 // A real question to try, then the exam reference material.
 const tc=renderTryCard();if(tc)ct.appendChild(tc);

 // About the exam
 const info=E('div',{className:'panel',style:{margin:'1rem 0'}});
 info.appendChild(E('h2',{style:{fontSize:'1rem',fontWeight:'700',marginBottom:'.5rem'}},'About the '+EX.code+' Exam'));
 info.appendChild(E('p',{style:{fontSize:'.82rem',color:'var(--text-2)',lineHeight:'1.65',marginBottom:'.6rem'}},EX.copy.aboutExam));
 // Columns live in app.css (.exam-facts) so they can drop to one on phones.
 const details=E('div',{className:'exam-facts'});
 const dt=(label,value)=>{const d=E('div',{className:'exam-fact'});d.appendChild(E('span',{style:{color:'var(--text-2)'}},label));d.appendChild(E('span',{style:{fontWeight:'600'}},value));return d;};
 details.appendChild(dt('Format',EX.blueprint.format));details.appendChild(dt('Questions',String(EX.blueprint.questionCount)));details.appendChild(dt('Duration',Math.round(EX.blueprint.durationSec/60)+' minutes'));details.appendChild(dt('Passing Score',EX.blueprint.passScaled?EX.blueprint.passScaled+' / '+EX.blueprint.scaledMax:(EX.blueprint.passNote||'Not published')));details.appendChild(dt('Scoring',EX.blueprint.scoring));details.appendChild(dt('Delivery',EX.blueprint.delivery));if(EX.blueprint.fee)details.appendChild(dt('Exam fee',EX.blueprint.fee));
 info.appendChild(details);
 info.appendChild(E('p',{style:{fontSize:'.76rem',color:'var(--text-m)',lineHeight:'1.6'}},EX.copy.scoringNote));
 ct.appendChild(info);

 ct.appendChild(renderDomainCards());
 ct.appendChild(renderIncluded());
 const fq=renderFaq();if(fq)ct.appendChild(fq);

 // Collapsible section: a button row that shows and hides `body` by direct DOM
 // toggling, never render(). homeOpen remembers what is open in case
 // something else re-renders the home page.
 const collapsible=(key,head,body,cls)=>{const row=E('button',{className:'dom-btn'+(cls?' '+cls:''),type:'button','aria-expanded':'false'});head.forEach(h=>row.appendChild(h));row.appendChild(E('span',{className:'dom-chev','aria-hidden':'true'},'›'));
  const t={row,isOpen:()=>homeOpen.has(key),set:open=>{if(open)homeOpen.add(key);else homeOpen.delete(key);body.style.display=open?'block':'none';row.setAttribute('aria-expanded',String(open));row.classList.toggle('open',open);}};
  t.set(t.isOpen());return t;};

 // Tips, collapsed by default.
 const ft=(icon,text)=>{const f=E('div',{style:{display:'flex',gap:'.4rem',marginBottom:'.25rem'}});f.appendChild(E('span',null,icon));f.appendChild(E('span',null,text));return f;};
 const tips=E('div',{className:'panel panel-tint',style:{padding:'.6rem 1.25rem',margin:'0 0 1rem'}});
 const tipBody=E('div',{style:{padding:'.2rem 0 .4rem'}});
 tipBody.appendChild(E('p',{style:{fontSize:'.78rem',color:'#1B4F8A',lineHeight:'1.65',marginBottom:'.5rem',opacity:'.9'}},EX.copy.tipsIntro));
 const tipList=E('div',{style:{fontSize:'.78rem',color:'#1B4F8A',lineHeight:'1.7'}});
 EX.copy.tips.forEach(t=>tipList.appendChild(ft(t[0],t[1])));
 tipBody.appendChild(tipList);
 const tt=collapsible('tips',[E('span',{style:{flex:'1',fontSize:'.88rem',fontWeight:'700',color:'#1A2E45'}},'Preparation Tips')],tipBody,'tips-btn');
 tt.row.addEventListener('click',()=>tt.set(!tt.isOpen()));
 tips.appendChild(tt.row);tips.appendChild(tipBody);ct.appendChild(tips);
 if(EX.crossLink){const xl=E('a',{href:EX.crossLink.href,className:'panel panel-link',style:{display:'block',textDecoration:'none',padding:'1rem 1.25rem',margin:'0 0 1rem'}});
  xl.appendChild(E('div',{style:{fontSize:'.72rem',color:'var(--text-m)',marginBottom:'.2rem'}},EX.crossLink.label));
  xl.appendChild(E('div',{style:{fontSize:'.95rem',fontWeight:'700',color:'var(--ac)',marginBottom:'.25rem'}},EX.crossLink.title+' \u2192'));
  xl.appendChild(E('div',{style:{fontSize:'.78rem',color:'var(--text-2)',lineHeight:'1.6'}},EX.crossLink.blurb));
  ct.appendChild(xl);}

 // The Important Note closes the page; it replaced the old credits footer.
 if(EX.copy.contentNotice)ct.appendChild(E('div',{className:'notice notice-end'},E('strong',null,'Important Note'),E('p',null,EX.copy.contentNotice)));
 app.appendChild(ct);
 // Phones scroll the tabs sideways: bring the selected one into view and fade
 // whichever edge has more tabs hidden past it.
 const onTab=side.querySelector('.tl-item.on'),syncFade=()=>{side.classList.toggle('more',side.scrollLeft+side.clientWidth<side.scrollWidth-4);side.classList.toggle('less',side.scrollLeft>4);};
 if(onTab&&side.scrollWidth>side.clientWidth)side.scrollLeft=Math.max(0,onTab.offsetLeft-side.clientWidth/2+onTab.offsetWidth/2);
 syncFade();side.addEventListener('scroll',syncFade,{passive:true});
 if(st.modal)renderModals();}

// Study plan: the reader enters their exam date and gets the guide's lessons spread over the
// first 70% of the time, the published tests in exam mode from the middle on, then Retry
// mistakes and the cheat sheet in the last days. Stored in PROG.plan = {date, start, u, ck}
// so it syncs with an account (account.js keeps the newer u). Lessons and tests tick
// themselves from guide progress and attempts; Retry and the cheat sheet are ticked by hand
// (ck). Remove leaves {u} with no date, so the removal also syncs. Reset keeps the plan.
const DAYMS=864e5;
function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function dayNum(s){const [y,m,d]=String(s).split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/DAYMS);}
function fmtDay(n,wd){const d=new Date(n*DAYMS);return d.toLocaleDateString('en-US',{timeZone:'UTC',...(wd===false?{}:{weekday:'short'}),month:'short',day:'numeric'});}
function todayNum(){return dayNum(ymd(new Date()));}
function activePlan(){const p=PROG.plan;return p&&/^\d{4}-\d{2}-\d{2}$/.test(p.date||'')&&/^\d{4}-\d{2}-\d{2}$/.test(p.start||'')?p:null;}
function planItems(p){const s=dayNum(p.start),span=Math.max(1,dayNum(p.date)-s),ck=p.ck||{};
 const at=f=>s+Math.min(span-1,Math.max(0,Math.ceil(f*span)-1)),done=learnDone(),N=LESSONS.length,T=FIXED.length,items=[];
 LESSONS.forEach((l,i)=>items.push({k:'lesson',t:l.id+' '+l.n,href:l.u,due:at((i+1)/N*(T?0.7:0.85)),done:!!done[l.id]}));
 FIXED.forEach((t,i)=>items.push({k:'test',n:t.n,t:t.title+', exam mode',due:at(T===1?0.8:0.45+0.43*i/(T-1)),done:attemptsFor(t.n).length>0}));
 if(T)items.push({k:'retry',t:'Retry your mistakes',due:at(0.93),done:!!ck.retry});
 if(N)items.push({k:'cheat',t:'Read the cheat sheet',href:LEARN.u+'cheat-sheet/',due:at(1),done:!!ck.cheat});
 return items.map((it,i)=>Object.assign(it,{i})).sort((a,b)=>a.due-b.due||a.i-b.i);}
// Weeks for a plan of two weeks or more, otherwise days.
function planBuckets(p,items){const s=dayNum(p.start),e=dayNum(p.date),wk=e-s>=14,m=new Map();
 items.forEach(it=>{const k=wk?Math.floor((it.due-s)/7):it.due-s;if(!m.has(k)){const a=wk?s+7*k:it.due,b=wk?Math.min(a+6,e-1):a;
  m.set(k,{k,a,b,label:wk?'Week '+(k+1)+' · '+fmtDay(a,false)+(b>a?' to '+fmtDay(b,false):''):fmtDay(a),items:[]});}m.get(k).items.push(it);});
 return{wk,list:[...m.values()]};}
function setPlan(date){const t=todayNum();if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')){alert('Choose your exam date first.');return;}
 const n=dayNum(date);if(n<=t){alert('Choose a date after today.');return;}if(n>t+366){alert('Choose a date within the next year.');return;}
 const old=activePlan();PROG.plan={date,start:ymd(new Date()),u:new Date().toISOString(),ck:old&&old.ck||{}};saveProgress();render();}
function renderPlan(){const p=activePlan(),box=E('section',{className:'panel plan'}),t=todayNum();
 const dateIn=v=>E('input',{type:'date',className:'pl-in','aria-label':'Exam date',min:ymd(new Date(Date.now()+DAYMS)),max:ymd(new Date(Date.now()+366*DAYMS)),...(v?{value:v}:{})});
 if(!p){const inp=dateIn();
  box.appendChild(E('div',{className:'pl-head'},E('h2',null,'Study plan')));
  box.appendChild(E('p',{className:'pl-p'},'Booked your exam, or aiming for a date? Enter it to get '+(LESSONS.length?'the '+LESSONS.length+' lessons, then ':'')+(FIXED.length===1?'the practice test':'the '+FIXED.length+' practice tests')+' in exam mode and a final review, spread over the time you have. It ticks itself off as you go.'));
  box.appendChild(E('div',{className:'pl-form'},inp,E('button',{type:'button',className:'btn btn-p',onClick:()=>setPlan(inp.value)},'Create plan')));
  return box;}
 const items=planItems(p),e=dayNum(p.date),left=e-t,done=items.filter(x=>x.done).length,late=items.filter(x=>!x.done&&x.due<t);
 const head=E('div',{className:'pl-head'},E('h2',null,'Study plan'));
 const acts=E('div',{className:'pl-acts'}),edit=E('div',{className:'pl-form pl-edit',style:{display:'none'}});
 const inp=dateIn(p.date);edit.appendChild(inp);edit.appendChild(E('button',{type:'button',className:'btn btn-p',onClick:()=>setPlan(inp.value)},'Save'));
 acts.appendChild(E('button',{type:'button',onClick:()=>{edit.style.display=edit.style.display==='none'?'flex':'none';}},'Change date'));
 acts.appendChild(E('span',{className:'pl-sep','aria-hidden':'true'},'·'));
 acts.appendChild(E('button',{type:'button',onClick:()=>{if(confirm('Remove your study plan? Your lessons and scores are kept.')){PROG.plan={u:new Date().toISOString()};saveProgress();render();}}},'Remove'));
 head.appendChild(acts);box.appendChild(head);box.appendChild(edit);
 box.appendChild(E('p',{className:'pl-when'},E('strong',null,left>0?left+(left===1?' day left':' days left'):left===0?'Exam day':'Exam date passed'),
  E('span',null,left>=0?' · exam on '+fmtDay(e)+(left===0?'. Good luck!':''):' ('+fmtDay(e)+'). Hope it went well. Set a new date if you are retaking it.')));
 const pct=Math.round(done/items.length*100);
 box.appendChild(E('div',{className:'pl-prog'},E('div',{className:'pl-bar'},E('div',{style:{width:pct+'%'}})),E('span',null,done+' of '+items.length+' done'),
  left>0?E('span',{className:'pl-st'+(late.length?' late':'')},late.length?late.length+' behind':'On track'):null));
 const row=it=>{const r=E('li',{className:'pi'+(it.done?' done':'')+(!it.done&&it.due<t?' late':'')});
  r.appendChild(E('span',{className:'pi-b','aria-hidden':'true'},it.done?'✓':''));
  r.appendChild(it.k==='test'?E('button',{type:'button',className:'pi-a',onClick:()=>PROG.cur&&PROG.cur.t===it.n?resumePractice():startPractice(it.n)},it.t)
   :it.k==='retry'?E('button',{type:'button',className:'pi-a',onClick:()=>startRetry(0)},it.t):E('a',{className:'pi-a',href:it.href},it.t));
  if(!it.done&&it.due<t)r.appendChild(E('span',{className:'pi-d'},'was due '+fmtDay(it.due)));
  if(it.k==='retry'||it.k==='cheat')r.appendChild(E('button',{type:'button',className:'pi-ck',onClick:()=>{p.ck=Object.assign({},p.ck,{[it.k]:!it.done});p.u=new Date().toISOString();saveProgress();render();}},it.done?'Undo':'Mark done'));
  return r;};
 const B=planBuckets(p,items),cur=B.list.find(b=>t<=b.b)||B.list[B.list.length-1];
 if(left>0&&cur){const now=cur.items.concat(late.filter(x=>!cur.items.includes(x)));
  box.appendChild(E('h3',{className:'pl-h'},t>=cur.a?(B.wk?'This week':'Today'):'Next up: '+cur.label.replace(/^Week \d+ · /,'')));
  const ul=E('ul',{className:'pl-list'});now.sort((a,b)=>a.due-b.due||a.i-b.i).forEach(it=>ul.appendChild(row(it)));box.appendChild(ul);}
 const tog=E('button',{type:'button',className:'pl-tog','aria-expanded':'false'}),all=E('div',{className:'pl-all'});
 B.list.forEach(b=>{all.appendChild(E('h3',{className:'pl-h'+(b===cur?' cur':'')},b.label));const ul=E('ul',{className:'pl-list'});b.items.forEach(it=>ul.appendChild(row(it)));all.appendChild(ul);});
 const setOpen=o=>{if(o)homeOpen.add('plan');else homeOpen.delete('plan');all.style.display=o?'block':'none';tog.setAttribute('aria-expanded',String(o));tog.textContent=o?'Hide full plan':'Show full plan';};
 setOpen(homeOpen.has('plan')||left<=0);tog.addEventListener('click',()=>setOpen(!homeOpen.has('plan')));
 box.appendChild(tog);box.appendChild(all);
 const N=LESSONS.length;if(N&&left>0&&!done){const days=Math.max(1,Math.ceil((e-dayNum(p.start))*(FIXED.length?0.7:0.85))),per=N/days;
  box.appendChild(E('p',{className:'pl-p pl-pace'},per>=1?'Pace: about '+Math.round(per)+' lesson'+(Math.round(per)===1?'':'s')+' a day.':'Pace: about '+Math.max(1,Math.round(per*7))+' lessons a week.'));}
 return box;}

// Readiness by domain, from the latest answer to each question (PROG.ql), with
// the way into Retry mistakes: all of them, or one domain's. Home shows one
// summary line; the domain table opens under it on request (direct DOM toggle,
// remembered in homeOpen like the other collapsibles).
function renderReadiness(){const R=readiness(),DT=EX.blueprint.domainThreshold,P=EX.blueprint.tiers.pass,miss=missedIds();
 const wrap=E('div',null),line=E('div',{className:'prog-links rd-line'});
 line.appendChild(E('span',null,'Readiness '));
 if(R.overall!==null)line.appendChild(E('strong',{className:R.overall>=P?'ok':''},R.overall+'%'));
 line.appendChild(E('span',null,R.overall!==null?'target '+P+'%':'not rated yet'));
 if(miss.length){line.appendChild(E('span',{className:'pl-sep','aria-hidden':'true'},'·'));line.appendChild(E('button',{type:'button',onClick:()=>startRetry(0)},'Retry '+miss.length+(miss.length===1?' mistake':' mistakes')));}
 line.appendChild(E('span',{className:'pl-sep','aria-hidden':'true'},'·'));
 const tog=E('button',{type:'button','aria-expanded':'false'});line.appendChild(tog);
 const box=E('div',{className:'panel ready'});
 const setOpen=open=>{if(open)homeOpen.add('ready');else homeOpen.delete('ready');box.style.display=open?'block':'none';tog.setAttribute('aria-expanded',String(open));tog.textContent=open?'Hide by '+DW:'Show by '+DW;};
 setOpen(homeOpen.has('ready'));tog.addEventListener('click',()=>setOpen(!homeOpen.has('ready')));
 wrap.appendChild(line);wrap.appendChild(box);
 box.appendChild(E('div',{className:'rd-head'},E('h2',null,'Readiness by '+DWC)));
 box.appendChild(E('p',{className:'rd-intro'},'Based on your latest answer to each question, in Study mode, Exam mode, drills and retries. Aim for '+DT+'%+ in every '+DW+'. A '+DW+' gets a verdict once you have answered '+READY_MIN+' of its questions.'));
 if(R.overall!==null){const n=R.rows.length;box.appendChild(E('div',{className:'rd-overall'},E('span',null,'Weighted by the exam blueprint'),E('strong',{className:R.overall>=P?'ok':''},R.overall+'%'),
  E('span',null,'target '+P+'%'+(R.rated<n?' · '+R.rated+' of '+n+' '+DW+'s rated so far':''))));}
 const label={ok:'On track',close:'Close',work:'Needs work',none:'Not enough yet'};
 R.rows.forEach(r=>{const c=domainColor(r.d),row=E('div',{className:'rd-row'});
  row.appendChild(E('span',{className:'rd-d',style:{color:c}},DL+r.d));
  row.appendChild(E('span',{className:'rd-n'},DM[r.d].n));
  row.appendChild(E('div',{className:'rd-bar'},E('div',{style:{width:(r.n?r.acc:0)+'%',background:c}})));
  row.appendChild(E('span',{className:'rd-p',style:{color:c}},r.n?r.acc+'%':'-'));
  row.appendChild(E('span',{className:'rd-s '+r.status},label[r.status]));
  const meta=E('div',{className:'rd-m'},E('span',null,r.n+' of '+r.pool+' answered'+(r.n?' · '+r.c+' right':'')));
  if(r.miss)meta.appendChild(E('button',{type:'button',onClick:()=>startRetry(r.d)},'Retry '+r.miss+' missed'));
  meta.appendChild(E('button',{type:'button',onClick:()=>openDrill(r.d)},'Drill'));
  row.appendChild(meta);box.appendChild(row);});
 return wrap;}

// Retry mistakes, Drill and Flagged questions are one kind of session: untimed, one card
// at a time, each Submit recorded at once, so leaving early loses nothing. st.rk says which
// ('retry' | 'drill' | 'flagged'), st.rq is the fixed list, st.ri the position (=== length
// is the summary screen), st.rd the domain of a one-domain retry.
//   retry:   questions whose latest answer was wrong (all, one domain, or one exam's misses)
//   drill:   chosen domains, missed and unseen questions first (pickDrill)
//   flagged: the saved Flagged list
const SESSION={retry:'retry',drilling:'drill',flagged:'flagged'};
function qsOf(ids){const by=new Map(allQ().map(q=>[q.id,q]));return ids.map(id=>by.get(id)).filter(Boolean);}
function retryQs(d,ids){return qsOf(shuffled(ids||missedIds(d)));}
function initSession(kind,d,qs){qs=groupScn(qs);if(st.pdone)st.pq=[];// a finished run's review is replaced, as with Study
 st.rk=kind;st.rq=qs;st.ri=0;st.rd=d||0;st.sel={};st.sub={};st.rev={};}
function startRetry(d,ids){const qs=retryQs(d,ids);if(!qs.length){alert('Nothing to retry: every question you have answered is now correct.');render();return;}initSession('retry',d,qs);go('retry');window.scrollTo(0,0);}
function startFlagged(){const qs=qsOf(shuffled(flaggedIds()));if(!qs.length){alert('Your Flagged list is empty. Use the Flag button on any question to add it.');render();return;}initSession('flagged',0,qs);go('flagged');window.scrollTo(0,0);}

// Drill by domain. The setup screen (#/drill) picks domains and a length; the session runs
// at #/drilling. Order of choice: missed, then never answered, then right (longest ago
// first), taking turns between the domains so none crowds out the others.
const DRILL_N=[10,20,30];
let drill=null;// {ds:[domains], n}, kept while the page is open
function drillSetup(){if(!drill){const w=readiness().rows.filter(r=>r.status==='work'||r.status==='close').sort((a,b)=>a.acc-b.acc)[0];drill={ds:w?[w.d]:[],n:DRILL_N[0]};}return drill;}
function pickDrill(ds,n){const ql=PROG.ql||{},out=[],tiers=[[],[],[]];
 allQ().filter(q=>ds.includes(q.domain)).forEach(q=>{const v=ql[q.id];tiers[!v?1:v[0]===0?0:2].push(q);});
 tiers.forEach((t,i)=>{const by=new Map();(i===2?t.slice().sort((a,b)=>String(ql[a.id][1])<String(ql[b.id][1])?-1:1):shuffled(t)).forEach(q=>{if(!by.has(q.domain))by.set(q.domain,[]);by.get(q.domain).push(q);});
  const lists=shuffled([...by.values()]);while(out.length<n&&lists.some(l=>l.length))lists.forEach(l=>{if(l.length&&out.length<n)out.push(l.shift());});});
 return shuffled(out);}
function openDrill(d){if(d)drill={ds:[d],n:drill?drill.n:DRILL_N[0]};go('drill');window.scrollTo(0,0);}
function startDrill(){const D=drillSetup(),qs=pickDrill(D.ds,D.n);if(!qs.length)return;initSession('drill',0,qs);go('drilling');window.scrollTo(0,0);}
function renderDrill(){const app=document.getElementById('app');app.innerHTML='';const D=drillSetup(),R=readiness(),ql=PROG.ql||{};
 app.appendChild(E('div',{className:'hdr'},E('h1',null,'Drill by '+DWC),E('div',{className:'sub'},'Untimed, with the answer after each question'),
  E('div',{className:'hdr-actions'},E('button',{className:'btn-h',onClick:()=>go('home')},E('span',{innerHTML:IC.home}),'Home'))));
 const ct=E('div',{className:'container'}),p=E('div',{className:'panel drill'});
 p.appendChild(E('h2',{className:'ov-h',id:'dr-d'},'1. Choose one or more '+DW+'s'));
 const list=E('div',{className:'dr-list',role:'group','aria-labelledby':'dr-d'});
 R.rows.forEach(r=>{const on=D.ds.includes(r.d),c=domainColor(r.d);
  list.appendChild(E('button',{type:'button',className:'dr-i'+(on?' on':''),'aria-pressed':String(on),style:on?{borderColor:c}:{},onClick:()=>{D.ds=on?D.ds.filter(x=>x!==r.d):D.ds.concat([r.d]);render();}},
   E('span',{className:'dr-c','aria-hidden':'true',style:on?{background:c,borderColor:c}:{}},on?'✓':''),
   E('span',{className:'dr-t'},E('span',null,E('b',{style:{color:c}},DL+r.d),' '+DM[r.d].n),
    E('span',{className:'dr-m'},r.pool+' questions · '+(r.n?r.acc+'% right · '+(r.miss?r.miss+' missed · ':'')+(r.pool-r.n)+' new':'none answered yet')))));});
 p.appendChild(list);
 p.appendChild(E('h2',{className:'ov-h',id:'dr-n'},'2. How many questions?'));
 const ns=E('div',{className:'dr-ns',role:'group','aria-labelledby':'dr-n'});
 DRILL_N.forEach(n=>ns.appendChild(E('button',{type:'button',className:'dr-nb'+(D.n===n?' on':''),'aria-pressed':String(D.n===n),onClick:()=>{D.n=n;render();}},String(n))));
 p.appendChild(ns);
 const pool=allQ().filter(q=>D.ds.includes(q.domain)).length,n=Math.min(D.n,pool);
 p.appendChild(E('p',{className:'dr-p'},!D.ds.length?'Choose at least one '+DW+' to start.':(pool<D.n?'Only '+pool+' questions are available here, so you will get all of them. ':'')+'Questions you missed or have not seen come first. Your answers count toward Readiness.'));
 const start=E('button',{type:'button',className:'btn btn-p',onClick:startDrill},E('span',{innerHTML:IC.play}),n?'Start '+n+' questions':'Start');if(!n)start.setAttribute('disabled','');
 p.appendChild(E('div',{className:'dr-go'},start));
 const left=FIXED.filter(t=>!attemptsFor(t.n).length);
 if(left.length)p.appendChild(E('p',{className:'dr-note'},'These questions also appear in the practice tests. For a true first score, take '+left.map(t=>testLabel(t.n)).join(' and ')+' in Exam mode before you drill.'));
 ct.appendChild(p);app.appendChild(ct);}

function sessionTitle(){return st.rk==='drill'?'Drill by '+DWC:st.rk==='flagged'?'Flagged Questions':st.rd&&DM[st.rd]?'Retry Mistakes: '+DL+st.rd:'Retry Mistakes';}
function renderSession(){const app=document.getElementById('app');app.innerHTML='';const N=st.rq.length,done=st.rq.filter(q=>st.sub[q.id]),right=done.filter(q=>isCorrect(q)).length;
 const fin=st.ri>=N,kind=st.rk;
 app.appendChild(E('div',{className:'hdr'},E('h1',null,sessionTitle()),E('div',{className:'sub'},fin?'Session complete':'Question '+(st.ri+1)+' of '+N+' · untimed'),
  E('div',{className:'hdr-actions'},E('button',{className:'btn-h',onClick:()=>go('home')},E('span',{innerHTML:IC.home}),'Home'))));
 app.appendChild(E('div',{className:'prog'},E('div',{className:'prog-bar'},E('div',{className:'prog-fill',style:'width:'+Math.round(done.length/Math.max(N,1)*100)+'%'})),E('span',{className:'prog-lbl'},right+' right · '+done.length+'/'+N)));
 const ct=E('div',{className:'container'});
 if(fin){const sum=E('div',{className:'panel retry-done'}),acts=E('div',{className:'dp-acts'}),wrong=done.filter(q=>!isCorrect(q)),intro=t=>sum.appendChild(E('p',{className:'rd-intro'},t));
  const act=(cls,icon,label,fn)=>acts.appendChild(E('button',{type:'button',className:'btn '+cls,onClick:fn},E('span',{innerHTML:icon}),label));
  sum.appendChild(E('div',{className:'big-score '+(done.length&&right===done.length?'pass':'border')},right+' / '+done.length));
  sum.appendChild(E('p',null,done.length?'You got '+right+' of the '+done.length+' you answered right'+(done.length<N?' ('+(N-done.length)+' skipped)':'')+'.':'You did not submit any answers this time.'));
  if(kind==='retry'){const left=missedIds(st.rd).length,inD=st.rd?' in '+DL+st.rd:'';
   intro(left?left+(left===1?' question is':' questions are')+' still marked as missed'+inD+'.':'Nothing left to retry'+inD+'. Take a fresh exam-mode test to confirm it sticks.');
   if(left)act('btn-p',IC.reset,'Retry the '+left+' still missed',()=>startRetry(st.rd));}
  else{
   if(kind==='drill'){const by={};done.forEach(q=>{const b=by[q.domain]=by[q.domain]||[0,0];b[1]++;if(isCorrect(q))b[0]++;});const ds=Object.keys(by).map(Number).sort((a,b)=>a-b);
    if(ds.length>1)sum.appendChild(E('div',{className:'dr-res'},...ds.map(d=>E('span',null,E('b',{style:{color:domainColor(d)}},DL+d),' '+by[d][0]+' of '+by[d][1]))));
    act('btn-p',IC.play,'New drill, same '+DW+(drillSetup().ds.length===1?'':'s'),drillSetup().ds.length?startDrill:()=>openDrill());}
   else{const left=flaggedIds().length;intro(left?left+(left===1?' question is':' questions are')+' still on your Flagged list.':'Your Flagged list is now empty.');
    if(left){act('btn-p',IC.reset,'Go through the '+left+' again',startFlagged);act('btn-g',IC.x,'Clear the list',()=>{if(confirm('Remove all '+flaggedIds().length+' questions from your Flagged list?')){flaggedIds().forEach(id=>setFlag(id,false));saveProgress();render();}});}}
   if(wrong.length)act('btn-g',IC.reset,'Retry the '+wrong.length+' you missed',()=>startRetry(0,wrong.map(q=>q.id)));
   if(kind==='drill')act('btn-g',IC.edit,'Change '+DW+'s',()=>openDrill());
   // Lessons behind the wrong answers, each once.
   const ls=[...new Set(wrong.map(q=>q.objective&&lessonForOb(q.objective)).filter(Boolean))].slice(0,5);
   if(ls.length)sum.appendChild(E('div',{className:'dr-ls'},E('b',null,'Lessons for what you missed'),E('ul',null,...ls.map(l=>E('li',null,E('a',{href:l.u},l.id+' '+l.n))))));}
  act('btn-g',IC.home,'Home',()=>go('home'));
  sum.appendChild(acts);ct.appendChild(sum);app.appendChild(ct);return;}
 if(scnOf(st.rq[st.ri]))ct.className='container wide';
 ct.appendChild(renderQCard(st.rq[st.ri],{}));
 const last=st.ri===N-1;
 ct.appendChild(E('div',{className:'retry-nav'},E('button',{className:'btn btn-g',style:st.ri===0?{opacity:'.4',pointerEvents:'none'}:{},onClick:()=>{if(st.ri>0){st.ri--;render();window.scrollTo(0,0);}}},'< Previous'),
  E('button',{className:'btn btn-p',onClick:()=>{st.ri++;render();window.scrollTo(0,0);}},last?'Finish':'Next >')));
 app.appendChild(ct);}

// Every answer, flag and navigation click comes through here (they all call
// render()), so this is where an unfinished run is saved for resume.
function renderPractice(){const app=document.getElementById('app');app.innerHTML='';const q=st.pq[st.pi];if(!q)return;saveCur();const answered=st.pq.filter(q=>hasAnswer(q)).length;
 app.appendChild(E('div',{className:'hdr',style:{padding:'1rem 1.5rem'}},E('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center'}},E('button',{className:'btn-h',onClick:()=>{if(confirm(EXIT_MSG)){pausePractice();go('home');}}},E('span',{innerHTML:IC.home}),'Exit'),E('h1',{style:{fontSize:'1.1rem'}},testLabel(st.ptest)),E('button',{className:'btn-h',onClick:()=>{const left=st.pq.length-answered;if(confirm(left?'Submit now? '+left+' question'+(left===1?' is':'s are')+' unanswered and will be marked wrong.':'Submit your exam now?'))submitPractice();}},E('span',{innerHTML:IC.flag}),'Submit'))));
 app.appendChild(E('div',{className:'timer-bar'},E('span',{className:'qi'},'Q '+(st.pi+1)+'/'+st.pq.length),E('span',{id:'timer',className:st.psec<=600?'timer warn':'timer'},fmtTime(st.psec)),E('span',{className:'qi'},answered+' answered')));
 const ct=E('div',{className:'container'+(scnOf(q)?' wide':'')});ct.appendChild(renderQCard(q,{flaggable:true,hideActions:true}));
 ct.appendChild(E('div',{style:{display:'flex',justifyContent:'space-between',padding:'.5rem 0',gap:'.5rem'}},E('button',{className:'btn btn-g',style:st.pi===0?{opacity:'.4',pointerEvents:'none'}:{},onClick:()=>{if(st.pi>0){st.pi--;render();}}},'< Previous'),E('button',{className:'btn btn-p',style:st.pi===st.pq.length-1?{opacity:'.4',pointerEvents:'none'}:{},onClick:()=>{if(st.pi<st.pq.length-1){st.pi++;render();}}},'Next >')));
 const grid=E('div',{style:{display:'flex',flexWrap:'wrap',gap:'3px',justifyContent:'center',padding:'.75rem 0'}});st.pq.forEach((pq,i)=>{const hasSel=hasAnswer(pq);const isCur=i===st.pi;const isFl=st.pflag[pq.id];let cls='qnum-dot';if(isCur)cls+=' cur';else if(hasSel)cls+=' ans';if(isFl)cls+=' flagged';grid.appendChild(E('button',{className:cls,onClick:()=>{st.pi=i;render();}},String(i+1)));});
 ct.appendChild(grid);app.appendChild(ct);}

function renderReport(){const app=document.getElementById('app');app.innerHTML='';const sc=calcScore(st.pq);const pct=sc.at?Math.round(sc.c/sc.at*100):0;
 const T=EX.blueprint.tiers,DT=EX.blueprint.domainThreshold;const tier=pct>=T.pass?'pass':pct>=T.border?'border':'fail';const tierLabel=tier==='pass'?'STRONG PASS':tier==='border'?'BORDERLINE - STRENGTHEN WEAK DOMAINS':'NEEDS MORE STUDY';
 app.appendChild(E('div',{className:'hdr'},E('h1',null,'Exam Results'),E('div',{className:'sub'},testLabel(st.ptest)+' Complete')));
 const ct=E('div',{className:'container'});const rpt=E('div',{className:'report'});rpt.appendChild(E('div',{className:'big-score '+tier},pct+'%'));rpt.appendChild(E('div',null,E('span',{className:'verdict '+tier},tierLabel)));
 rpt.appendChild(E('p',{style:{fontSize:'.85rem',color:'var(--text-2)',margin:'.5rem 0'}},sc.c+' of '+sc.at+' correct'));
 // Compare with the attempt before this one on the same test (this run is the last saved).
 const prevs=attemptsFor(st.ptest),prev=prevs.length>1?prevs[prevs.length-2]:null;
 if(prev){const dlt=pct-pctOf(prev);rpt.appendChild(E('p',{className:'vs-prev '+(dlt>0?'up':dlt<0?'down':'same')},(dlt>0?'Up '+dlt+' points':dlt<0?'Down '+(-dlt)+' points':'Same score')+' from your previous attempt ('+pctOf(prev)+'%, '+new Date(prev.d).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})+')'+(st.ptest?'':'. Random mixes differ, so treat this as a rough guide.')));}
 rpt.appendChild(E('p',{style:{fontSize:'.78rem',color:'var(--text-m)',margin:'0 0 .75rem',lineHeight:'1.5'}},'The real exam uses scaled scoring where questions carry different weights. Target '+T.pass+'%+ overall and '+DT+'%+ in every '+DW+' for a confident pass.'));
 const weakD=[];Object.entries(sc.ds).forEach(([d,dd])=>{if(dd.a>0&&(dd.c/dd.a)<DT/100)weakD.push('D'+d+': '+DM[d].n+' ('+Math.round(dd.c/dd.a*100)+'%)');});
 if(weakD.length){const wd=E('div',{style:{textAlign:'left',padding:'.6rem .8rem',margin:'.5rem 0',borderRadius:'8px',background:'#FDF0EB',border:'1px solid #e8a88a',fontSize:'.78rem',color:'#C0522A',lineHeight:'1.5'}});wd.appendChild(E('strong',null,'Focus areas (below '+DT+'%): '));wd.appendChild(document.createTextNode(weakD.join(', ')));rpt.appendChild(wd);}
 rpt.appendChild(renderDomainScores(sc));rpt.appendChild(renderCourse());rpt.appendChild(renderShare(pct,tier==='pass'));rpt.appendChild(renderHelpful());ct.appendChild(rpt);
 ct.appendChild(E('div',{style:{display:'flex',justifyContent:'center',gap:'.75rem',margin:'1.5rem 0',flexWrap:'wrap'}},E('button',{className:'btn btn-p',onClick:()=>{go('review');}},E('span',{innerHTML:IC.book}),'Review Answers'),E('button',{className:'btn btn-p',onClick:()=>startPractice(st.ptest)},E('span',{innerHTML:IC.play}),st.ptest?'Retake '+testLabel(st.ptest):'New Random Mix'),(w=>w.length?E('button',{className:'btn btn-g',onClick:()=>startRetry(0,w)},E('span',{innerHTML:IC.reset}),'Retry the '+w.length+' you missed'):null)(st.pq.filter(q=>!isCorrect(q)).map(q=>q.id)),E('button',{className:'btn btn-g',onClick:()=>{go('home');}},E('span',{innerHTML:IC.home}),'Home')));app.appendChild(ct);}

// Share box on the results screen. Nothing is sent anywhere: LinkedIn receives only the exam
// page's address (it no longer accepts pre-filled post text), so the suggested line is shown to
// copy. The link carries utm_source=share, so visits it brings appear as "share" in the admin
// traffic sources (visitMeta strips the tags on arrival).
// "Was this helpful?" under a test's results: each choice opens the site's feedback form (site.js, [data-fb])
// with that rating and the test preset; Send works with the rating alone; nothing is stored unless Send is clicked.
// "Want more practice?" on the results screen: this exam's Udemy course (with its coupon until the
// coupon's 'until' date) and Gumroad pack, from /courses.json (one entry per exam id). Filled after the
// fetch; stays empty if the file, the fetch or the exam's entry is missing. site.js counts the clicks.
function renderCourse(){
 const box=E('div',{className:'crs',hidden:true});
 if(typeof fetch!=='function')return box;
 Promise.all([fetch('/courses.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null),window.cpOffers?window.cpOffers():{}]).then(([all,offers])=>{
  const c=all&&all[EX.id];if(!c||!(c.udemy||c.gumroad))return;
  const u=c.udemy,until=u&&offers[EX.id],live=!!until;
  box.appendChild(E('div',{className:'crs-h'},'Want more practice?'));
  box.appendChild(E('p',{className:'crs-p'},u?'The full '+EX.code+' course on Udemy has '+(u.tests?u.tests+' practice tests, ':'')+(u.questions?u.questions+' questions, ':'')+'each answer explained'+(live?'. Free coupon by email for the first 100 people, until '+window.cpDay(until)+'.':'.'):'More '+EX.code+' practice tests with every answer explained.'));
  const a=E('div',{className:'crs-a'});
  if(u){const l=E('a',{className:'btn btn-p',href:u.url,target:'_blank',rel:'noopener','data-course':EX.code+' Udemy (results)','data-coupon':EX.id},live?'Email me the free coupon':'See the course on Udemy');if(live)window.cpCoupon(l,until,EX.code);a.appendChild(l);}
  if(c.gumroad)a.appendChild(E('a',{className:'btn btn-g',href:c.gumroad.url,target:'_blank',rel:'noopener','data-course':EX.code+' Gumroad (results)'},'2 extra tests on Gumroad'));
  box.appendChild(a);if(c.gumroad&&c.gumroad.label)box.appendChild(E('p',{className:'crs-n'},'Gumroad: '+c.gumroad.label+', new questions not on Udemy or this site.'));
  box.hidden=false;}).catch(()=>{});
 return box;}

function renderHelpful(){
 const about=EX.code+' '+testLabel(st.ptest),hint='What would make this test more useful? A question number helps if it is about one question.';
 const b=(r,label)=>E('button',{className:'hlp-b','data-fb':'','data-fb-rating':r,'data-fb-cat':'tests','data-fb-about':about,'data-fb-hint':hint},label);
 return E('div',{className:'hlp'},E('span',{className:'hlp-q'},'Was this practice test helpful?'),E('div',{className:'hlp-a'},b('3','Yes'),b('2','Somewhat'),b('1','No')));}

function renderShare(pct,passed){
 const loc=typeof location!=='undefined'?location:{origin:'',pathname:'/'},nav=typeof navigator!=='undefined'?navigator:{};
 const url=loc.origin+loc.pathname+'?utm_source=share&utm_campaign='+encodeURIComponent(String(EX.code||'exam').toLowerCase());
 const name=String(EX.name||'').replace(/\s*\([^)]*\)\s*$/,''),test=testLabel(st.ptest);
 const text=(passed?'I scored '+pct+'% on the '+EX.code+' '+test+' ('+name+') on CertPrep.':'Preparing for the '+EX.code+' exam ('+name+'). I am practicing with the timed tests on CertPrep.')+
  ' Free learning guides, cheat sheets and timed practice tests: '+url;
 const box=E('div',{className:'share'});
 box.appendChild(E('div',{className:'share-h'},'Share your progress'));
 box.appendChild(E('p',{className:'share-p'},(passed?'Post your result':'Studying with colleagues? Tell them where you practice')+'. LinkedIn opens with a link to this exam; paste the line below as your post, or write your own.'));
 const ta=E('textarea',{className:'share-t',readOnly:true,rows:4,'aria-label':'Suggested post text'});ta.value=text;box.appendChild(ta);
 const note=E('span',{className:'share-n',role:'status'});
 const copy=()=>{const done=()=>{note.textContent='Copied';setTimeout(()=>{note.textContent='';},2500);};
  if(nav.clipboard&&nav.clipboard.writeText)nav.clipboard.writeText(text).then(done,()=>{ta.select();try{document.execCommand('copy');done();}catch(e){}});
  else{ta.select();try{document.execCommand('copy');done();}catch(e){}}};
 const acts=E('div',{className:'share-a'});
 acts.appendChild(E('button',{className:'btn btn-p',onClick:()=>{copy();window.open('https://www.linkedin.com/sharing/share-offsite/?url='+encodeURIComponent(url),'_blank','noopener');}},'Copy text and open LinkedIn'));
 acts.appendChild(E('button',{className:'btn btn-g',onClick:copy},'Copy text'));
 if(nav.share)acts.appendChild(E('button',{className:'btn btn-g',onClick:()=>{nav.share({title:EX.code+' practice tests',text:text.replace(' '+url,''),url}).catch(()=>{});}},'More sharing options'));
 acts.appendChild(note);box.appendChild(acts);return box;}

function renderReview(){const app=document.getElementById('app');app.innerHTML='';app.appendChild(E('div',{className:'hdr',style:{padding:'1rem 1.5rem'}},E('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center'}},E('button',{className:'btn-h',onClick:()=>{go('report');}},E('span',{innerHTML:IC.home}),'Back'),E('h1',{style:{fontSize:'1.1rem'}},'Review Answers'),E('span',null,''))));
 const F={all:['All',()=>true],wrong:['Incorrect',q=>!isCorrect(q)],flag:['Flagged',q=>!!st.pflag[q.id]],skip:['Unanswered',q=>!hasAnswer(q)]};
 const nav=E('div',{className:'nav'});Object.entries(F).forEach(([k,[label,fn]])=>{const n=st.pq.filter(fn).length;if(k!=='all'&&k!=='wrong'&&!n)return;nav.appendChild(E('button',{className:'nav-t'+(st.rf===k?' on':''),onClick:()=>{st.rf=k;render();}},label,E('span',{className:'tc'},String(n))));});app.appendChild(nav);
 const list=st.pq.filter((F[st.rf]||F.all)[1]);
 const ct=E('div',{className:'container'});list.forEach(q=>ct.appendChild(renderQCard(q,{showAnswer:true,allowSelect:false,scn:'shut'})));
 if(!list.length)ct.appendChild(E('div',{className:'empty'},st.rf==='wrong'?'No incorrect answers. Well done.':'Nothing to show.'));app.appendChild(ct);}

// Study works on one test's questions (st.stest = test number). Test 0 means
// the whole bank including custom questions: reached from the admin panel, or
// when an exam has no fixed tests.
function studySet(n){if(n&&FIXED[n-1]){const ids=new Set(FIXED[n-1].ids);return allQ().filter(q=>ids.has(q.id));}return allQ();}
function studyTitle(n){return n&&FIXED[n-1]?FIXED[n-1].title+': Study':'All Questions: Study';}
function startStudy(n){n=typeof n==='number'&&FIXED[n-1]?n:0;
 if(st.pdone)st.pq=[];// a finished run's review is replaced by the study session
 st.stest=n;const y=loadStudy(n);go('study');if(y)window.scrollTo(0,y);}
function renderStudy(){saveStudy();const app=document.getElementById('app');app.innerHTML='';const aq=studySet(st.stest);const as=allS();const sc=calcScore(aq);
 app.appendChild(E('div',{className:'hdr'},E('h1',null,studyTitle(st.stest)),E('div',{className:'sub'},aq.length+' Questions - Self-paced'),E('div',{className:'hdr-actions'},E('button',{className:'btn-h',onClick:()=>{go('home');}},E('span',{innerHTML:IC.home}),'Home'),E('button',{className:'btn-h',onClick:()=>{if(!confirm('Clear your saved answers for '+studyTitle(st.stest).replace(': Study','')+' and start studying it again?'))return;st.rev={};st.sel={};st.sub={};st.as=0;render();window.scrollTo(0,0);}},E('span',{innerHTML:IC.reset}),'Reset'))));
 const nav=E('div',{className:'nav'});nav.appendChild(E('button',{className:'nav-t'+(st.as===0?' on':''),onClick:()=>{st.as=0;render();}},'All',E('span',{className:'tc'},String(aq.length))));
 Object.entries(DM).forEach(([id,d])=>{const cnt=aq.filter(q=>q.domain===Number(id)).length;nav.appendChild(E('button',{className:'nav-t'+(st.as===Number(id)?' on':''),onClick:()=>{st.as=Number(id);render();}},DL+id+': '+(EX.domains[id].short||d.n.split(' ')[0]),E('span',{className:'tc'},String(cnt))));});app.appendChild(nav);
 const fl=st.as===0?aq:aq.filter(q=>q.domain===st.as);const pct=Math.round(sc.at/Math.max(sc.tot,1)*100);
 app.appendChild(E('div',{className:'prog'},E('div',{className:'prog-bar'},E('div',{className:'prog-fill',style:'width:'+pct+'%'})),E('span',{className:'prog-lbl'},sc.at+'/'+sc.tot)));
 const ct=E('div',{className:'container'});if(sc.at>0)ct.appendChild(renderDomainScores(sc));
 // A test built from shared scenarios is studied scenario by scenario; other questions follow by domain.
 let rest=fl;if(st.as===0){const by=new Map();fl.filter(scnOf).forEach(q=>{if(!by.has(q.scenario))by.set(q.scenario,[]);by.get(q.scenario).push(q);});rest=fl.filter(q=>!scnOf(q));
  [...by.keys()].sort((a,b)=>a-b).forEach((k,i,all)=>{const s=as[k];ct.appendChild(E('div',{className:'sc-hdr scn-hdr'},E('div',null,E('span',{className:'scn-l'},'Scenario '+(i+1)+' of '+all.length),E('h2',null,s.t),...s.d.split('\n\n').map(p=>E('p',null,rich(p))))));
   by.get(k).forEach(q=>ct.appendChild(renderQCard(q,{showAdmin:true,scn:'shut'})));});}
 if(st.as===0){let ld=0;rest.forEach(q=>{if(q.domain!==ld){ld=q.domain;const d=DM[q.domain];ct.appendChild(E('div',{className:'sc-hdr'},E('div',null,E('h2',null,DWC+' '+q.domain+': '+d.n),E('p',null,(EX.domains[q.domain]||{}).keywords||''))));}ct.appendChild(renderQCard(q,{showAdmin:true}));});}else{fl.forEach(q=>ct.appendChild(renderQCard(q,{showAdmin:true,scn:'top'})));}
 if(!fl.length)ct.appendChild(E('div',{className:'empty'},'No questions found.'));
 app.appendChild(ct);}

// Admin modals
function renderModals(){if(st.modal==='admin')adminModal();else if(st.modal==='q')qModal(null);else if(st.modal==='s')sModal();else if(st.modal==='u')uModal();else if(st.modal&&st.modal.t==='eq')qModal(st.modal.q);}

// The admin panel opens only for a signed-in admin account (window.cpAdmin from site.js, admins
// table in schema.sql). ADM caches the answer: {state:'admin'|'signin'|'denied'|'error', rpc}.
let ADM=null,ADMcheck=false;
function checkAdmin(){if(ADMcheck)return;ADMcheck=true;
 // #admin can open at boot, before site.js (which defines cpAdmin) has run.
 const go=()=>(window.cpAdmin?window.cpAdmin():Promise.resolve({state:'error'})).catch(()=>({state:'error'}))
  .then(a=>{ADM=a;ADMcheck=false;if(st.modal==='admin')render();});
 if(window.cpAdmin||document.readyState!=='loading')go();else document.addEventListener('DOMContentLoaded',go,{once:true});}
function adminGate(bd){const msg=!ADM?'Checking access...':ADM.state==='signin'?'Sign in with an admin account to open this panel.':
  ADM.state==='denied'?'You are signed in as '+(ADM.email||'this account')+', which is not an admin account.':'Could not check admin access. Try again later.';
 const g=E('div',{style:{textAlign:'center',padding:'1.2rem .5rem',color:'var(--text-2)'}},E('p',null,msg));
 if(ADM&&ADM.state==='signin')g.appendChild(E('button',{className:'btn btn-p',style:{marginTop:'.8rem'},onClick:()=>{if(window.cpSignIn)window.cpSignIn();}},'Sign in'));
 bd.appendChild(g);if(!ADM)checkAdmin();}
function adminModal(){const ov=E('div',{className:'modal-ov',onClick:e=>{if(e.target===e.currentTarget){st.modal=null;window.location.hash='';render();}}});const m=E('div',{className:'modal'});m.appendChild(E('div',{className:'modal-hd'},E('h2',null,'Admin Panel'),E('button',{className:'modal-x',innerHTML:IC.x,onClick:()=>{st.modal=null;window.location.hash='';render();}})));const bd=E('div',{className:'modal-bd'});
 if(!ADM||ADM.state!=='admin'){adminGate(bd);m.appendChild(bd);ov.appendChild(m);document.getElementById('app').appendChild(ov);return;}
 bd.appendChild(E('div',{className:'u-st info'},'The '+EX.code+' question bank ships with the site (exams/'+EX.id+'.js). Questions you add here are saved in this browser only: export a backup to keep them.'));
 const acts=E('div',{style:{display:'grid',gap:'.5rem',marginTop:'1rem'}});
  acts.appendChild(E('button',{className:'btn btn-p',onClick:()=>{st.modal='q';render();}},E('span',{innerHTML:IC.plus}),'Add Question'));
 acts.appendChild(E('button',{className:'btn btn-p',onClick:()=>{st.modal='s';render();}},E('span',{innerHTML:IC.plus}),'Add Scenario'));
 acts.appendChild(E('button',{className:'btn btn-p',onClick:()=>{st.modal='u';render();}},E('span',{innerHTML:IC.upload}),'Upload CSV'));
 // Users only study one test at a time; this is the way to every question, custom ones included (edit/delete).
 acts.appendChild(E('button',{className:'btn btn-g',onClick:()=>{st.modal=null;startStudy(0);}},E('span',{innerHTML:IC.book}),'Browse All Questions ('+allQ().length+')'));
 acts.appendChild(E('button',{className:'btn btn-g',onClick:()=>{const d={customQuestions:CQ,customScenarios:CS};const b=new Blob([JSON.stringify(d,null,2)],{type:'application/json'});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=EX.exportNames.backup;document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(u);}},E('span',{innerHTML:IC.download}),'Export JSON'));
 acts.appendChild(E('button',{className:'btn btn-g',onClick:()=>{const inp=document.createElement('input');inp.type='file';inp.accept='.json';inp.onchange=()=>{const reader=new FileReader();reader.onload=ev=>{try{const d=JSON.parse(ev.target.result);if(d.customQuestions)CQ.push(...d.customQuestions);if(d.customScenarios)Object.assign(CS,d.customScenarios);saveData();alert('Imported!');st.modal=null;render();}catch(e){alert('Invalid JSON.');}};reader.readAsText(inp.files[0]);};inp.click();}},E('span',{innerHTML:IC.upload}),'Import JSON'));
 bd.appendChild(acts);// Visit stats
 const vstats=E('div',{id:'vstats',style:{marginTop:'1rem',padding:'.75rem',background:'var(--bg)',borderRadius:'8px',fontSize:'.82rem'}});
 vstats.appendChild(E('div',{style:{fontWeight:'700',marginBottom:'.4rem',color:'var(--text)'}},'📊 Visitor Metrics'));
 vstats.appendChild(E('div',{style:{color:'var(--text-m)'}},'Loading...'));
 bd.appendChild(vstats);
 ADM.rpc('visit_stats').catch(()=>null).then(v=>{v=v||{};const el=document.getElementById('vstats');if(!el)return;el.innerHTML='';
 el.appendChild(E('div',{style:{fontWeight:'700',marginBottom:'.5rem',color:'var(--text)'}},'📊 Visitor Metrics'));
 const grid=E('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'.5rem'}});
 const metric=(label,value)=>{const d=E('div',{style:{textAlign:'center',padding:'.5rem',background:'var(--surface)',borderRadius:'6px',border:'1px solid var(--border)'}});d.appendChild(E('div',{style:{fontSize:'1.2rem',fontWeight:'800',color:'var(--ac)'}},String(value)));d.appendChild(E('div',{style:{fontSize:'.7rem',color:'var(--text-m)',marginTop:'.15rem'}},label));return d;};
 grid.appendChild(metric('Total Visits',v.total||0));grid.appendChild(metric('Visits today (IST)',v.today||0));grid.appendChild(metric('Unique Visitors',v.v_all||0));
 grid.appendChild(metric('Visitors today (IST)',v.v_today||0));grid.appendChild(metric('Visitors, 7 days',v.v_7d||0));grid.appendChild(metric('Visitors, 30 days',v.v_30d||0));
 grid.appendChild(metric('Crawler visits',v.crawl_total||0));grid.appendChild(metric('Crawlers today',v.crawl_today||0));grid.appendChild(metric('Crawlers, 7 days',v.crawl_7d||0));
 if(v.adm_total!=null){grid.appendChild(metric('Admin visits',v.adm_total));grid.appendChild(metric('Admin visits today',v.adm_today));grid.appendChild(metric('Admin visits, 7 days',v.adm_7d));}
 el.appendChild(grid);
 });
 bd.appendChild(E('div',{style:{marginTop:'.75rem',fontSize:'.8rem',color:'var(--text-2)'}},'Built-in: '+BUILTIN.length+' | Custom: '+CQ.length+' | Total: '+allQ().length));
 m.appendChild(bd);m.appendChild(E('div',{className:'modal-ft'},E('button',{className:'btn btn-g',onClick:()=>{st.modal=null;window.location.hash='';render();}},'Close')));ov.appendChild(m);document.getElementById('app').appendChild(ov);}

function qModal(eq){const scenarios=allS();const isEd=!!eq;const f=eq?{sc:String(eq.scenario),dm:String(eq.domain),ty:eq.type,se:eq.select||2,q:eq.question,opts:eq.options.map(o=>({...o,cor:eq.answer.includes(o.l)})),rat:eq.rationale,wn:eq.whynot||'',nst:'',nsd:'',shn:false}:{sc:'',dm:'1',ty:'single',se:2,q:'',opts:[{l:'A',t:'',cor:false},{l:'B',t:'',cor:false},{l:'C',t:'',cor:false},{l:'D',t:'',cor:false}],rat:'',wn:'',nst:'',nsd:'',shn:false};
 function rf(){const b=document.getElementById('mb');if(!b)return;b.innerHTML='';const fg1=E('div',{className:'fg'});fg1.appendChild(E('label',null,'Scenario'));const sel=E('select',{onChange:e=>{f.sc=e.target.value;f.shn=e.target.value==='__new__';rf();}});sel.appendChild(E('option',{value:''},'- Select -'));Object.entries(scenarios).forEach(([id,s])=>{const o=E('option',{value:id},'S'+id+': '+(s.t||s.title));if(f.sc===id)o.selected=true;sel.appendChild(o);});const no=E('option',{value:'__new__'},'+ New...');if(f.sc==='__new__')no.selected=true;sel.appendChild(no);fg1.appendChild(sel);if(f.shn||f.sc==='__new__'){const ns=E('div',{style:{marginTop:'.5rem'}});const ti=E('input',{type:'text',placeholder:'Title',onInput:e=>f.nst=e.target.value});ti.value=f.nst;ns.appendChild(ti);const ta=E('textarea',{placeholder:'Description',style:{marginTop:'.35rem',minHeight:'50px'},onInput:e=>f.nsd=e.target.value});ta.value=f.nsd;ns.appendChild(ta);fg1.appendChild(ns);}b.appendChild(fg1);
 const row=E('div',{className:'fr'});const fg2=E('div',{className:'fg'});fg2.appendChild(E('label',null,'Domain'));const ds=E('select',{onChange:e=>f.dm=e.target.value});Object.entries(DM).forEach(([id,d])=>{const o=E('option',{value:id},'D'+id);if(f.dm===id)o.selected=true;ds.appendChild(o);});fg2.appendChild(ds);row.appendChild(fg2);const fg3=E('div',{className:'fg'});fg3.appendChild(E('label',null,'Type'));const ts=E('select',{onChange:e=>{f.ty=e.target.value;rf();}});const o1=E('option',{value:'single'},'Single');const o2=E('option',{value:'multi'},'Multi');if(f.ty==='single')o1.selected=true;else o2.selected=true;ts.appendChild(o1);ts.appendChild(o2);fg3.appendChild(ts);if(f.ty==='multi')fg3.appendChild(E('input',{type:'number',value:String(f.se),min:'2',max:'5',style:{marginTop:'.3rem',width:'80px'},onInput:e=>f.se=parseInt(e.target.value)||2}));row.appendChild(fg3);b.appendChild(row);
 b.appendChild(E('div',{className:'fg'},E('label',null,'Question'),Object.assign(E('textarea',{placeholder:'Question text...',rows:'3',onInput:e=>f.q=e.target.value}),{value:f.q})));
 const fg5=E('div',{className:'fg'});fg5.appendChild(E('label',null,'Options (check correct)'));const labs='ABCDEFGH';f.opts.forEach((opt,i)=>{const r=E('div',{className:'oir'});r.appendChild(E('span',{className:'orl'},opt.l));const inp=E('input',{type:'text',placeholder:'Option '+opt.l,onInput:e=>f.opts[i].t=e.target.value});inp.value=opt.t;r.appendChild(inp);const cl=E('label',{className:'oc'});const ck=E('input',{type:'checkbox'});ck.checked=opt.cor;ck.addEventListener('change',()=>{if(f.ty==='single')f.opts.forEach((o,j)=>o.cor=j===i);else f.opts[i].cor=!f.opts[i].cor;rf();});cl.appendChild(ck);cl.appendChild(document.createTextNode(' \u2713'));r.appendChild(cl);if(f.opts.length>2)r.appendChild(E('button',{className:'rb',innerHTML:IC.x,onClick:()=>{f.opts.splice(i,1);f.opts.forEach((o,j)=>o.l=labs[j]);rf();}}));fg5.appendChild(r);});
 if(f.opts.length<8)fg5.appendChild(E('button',{className:'add-opt',onClick:()=>{f.opts.push({l:labs[f.opts.length],t:'',cor:false});rf();}},'+ Add'));b.appendChild(fg5);
 b.appendChild(E('div',{className:'fg'},E('label',null,'Rationale'),Object.assign(E('textarea',{placeholder:'Why correct?',rows:'3',onInput:e=>f.rat=e.target.value}),{value:f.rat})));
 b.appendChild(E('div',{className:'fg'},E('label',null,'Why not others (optional)'),Object.assign(E('textarea',{placeholder:'Why others wrong',rows:'2',onInput:e=>f.wn=e.target.value}),{value:f.wn})));}
 function save(){if(!f.sc&&!f.nst){alert('Select a scenario.');return;}if(f.sc==='__new__'&&!f.nst.trim()){alert('Enter title.');return;}if(!f.q.trim()){alert('Enter question.');return;}if(f.opts.filter(o=>o.t.trim()).length<2){alert('Need 2+ options.');return;}if(!f.opts.filter(o=>o.cor&&o.t.trim()).length){alert('Mark correct answer(s).');return;}if(!f.rat.trim()){alert('Enter rationale.');return;}let sn;if(f.sc==='__new__'){const nums=Object.keys(allS()).map(Number);sn=Math.max(...nums,0)+1;CS[sn]={t:f.nst.trim(),d:f.nsd.trim()||f.nst.trim()};}else sn=parseInt(f.sc);const opts=f.opts.filter(o=>o.t.trim()).map(o=>({l:o.l,t:o.t.trim()}));const ans=f.opts.filter(o=>o.cor&&o.t.trim()).map(o=>o.l);const qo={id:isEd?eq.id:nextId(sn),scenario:sn,domain:parseInt(f.dm),type:f.ty,...(f.ty==='multi'?{select:f.se}:{}),question:f.q.trim(),options:opts,answer:ans,rationale:f.rat.trim(),whynot:f.wn.trim(),custom:true};if(isEd){const idx=CQ.findIndex(q=>q.id===eq.id);if(idx>=0)CQ[idx]=qo;}else CQ.push(qo);saveData();st.modal=null;render();}
 const ov=E('div',{className:'modal-ov',onClick:e=>{if(e.target===e.currentTarget){st.modal=null;render();}}});const m=E('div',{className:'modal'});m.appendChild(E('div',{className:'modal-hd'},E('h2',null,isEd?'Edit Question':'Add Question'),E('button',{className:'modal-x',innerHTML:IC.x,onClick:()=>{st.modal=null;render();}})));m.appendChild(E('div',{className:'modal-bd',id:'mb'}));m.appendChild(E('div',{className:'modal-ft'},E('button',{className:'btn btn-g',onClick:()=>{st.modal=null;render();}},'Cancel'),E('button',{className:'btn btn-p',onClick:save},isEd?'Save':'Add')));ov.appendChild(m);document.getElementById('app').appendChild(ov);rf();}

function sModal(){let ti='',de='';const ov=E('div',{className:'modal-ov',onClick:e=>{if(e.target===e.currentTarget){st.modal=null;render();}}});const m=E('div',{className:'modal'});m.appendChild(E('div',{className:'modal-hd'},E('h2',null,'Add Scenario'),E('button',{className:'modal-x',innerHTML:IC.x,onClick:()=>{st.modal=null;render();}})));m.appendChild(E('div',{className:'modal-bd'},E('div',{className:'fg'},E('label',null,'Title'),E('input',{type:'text',placeholder:'Scenario title',onInput:e=>ti=e.target.value})),E('div',{className:'fg'},E('label',null,'Description'),E('textarea',{placeholder:'Context...',rows:'3',onInput:e=>de=e.target.value}))));m.appendChild(E('div',{className:'modal-ft'},E('button',{className:'btn btn-g',onClick:()=>{st.modal=null;render();}},'Cancel'),E('button',{className:'btn btn-p',onClick:()=>{if(!ti.trim()){alert('Enter title.');return;}const nums=Object.keys(allS()).map(Number);const n=Math.max(...nums,0)+1;CS[n]={t:ti.trim(),d:de.trim()||ti.trim()};saveData();st.modal=null;render();}},'Create')));ov.appendChild(m);document.getElementById('app').appendChild(ov);}

function uModal(){let parsed=null;let fileStatus=null;let importDone=false;
 function rf(){const b=document.getElementById('mb');if(!b)return;b.innerHTML='';b.appendChild(E('div',{className:'ta'},E('button',{className:'btn btn-p',onClick:downloadTemplate},E('span',{innerHTML:IC.download}),'Download Template'),E('span',{style:{fontSize:'.75rem',color:'var(--text-m)'}},'Fill and upload below')));
 const fi=E('input',{type:'file',accept:'.csv'});const dz=E('div',{className:'dz',onClick:()=>fi.click()});dz.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>';dz.appendChild(E('p',null,'Click or drag and drop CSV'));dz.appendChild(fi);dz.addEventListener('dragover',e=>{e.preventDefault();dz.classList.add('dov');});dz.addEventListener('dragleave',()=>dz.classList.remove('dov'));dz.addEventListener('drop',e=>{e.preventDefault();dz.classList.remove('dov');if(e.dataTransfer.files.length)hf(e.dataTransfer.files[0]);});fi.addEventListener('change',()=>{if(fi.files.length)hf(fi.files[0]);});b.appendChild(dz);
 function hf(file){const reader=new FileReader();reader.onload=ev=>{const rows=parseCSV(ev.target.result);parsed=parseUploadRows(rows);fileStatus=parsed.questions.length?{t:'ok',m:parsed.questions.length+' questions parsed'}:{t:'err',m:'No valid questions. '+parsed.errors.slice(0,3).join('; ')};rf();};reader.readAsText(file);}
 if(fileStatus)b.appendChild(E('div',{className:'u-st '+fileStatus.t},fileStatus.m));if(importDone)b.appendChild(E('div',{className:'u-st ok'},'Imported!'));
 if(parsed&&parsed.questions.length){const pw=E('div',{className:'pw'});const tbl=E('table',{className:'ptbl'});tbl.appendChild(E('thead',null,E('tr',null,E('th',null,'S#'),E('th',null,'D'),E('th',null,'Question'),E('th',null,'Ans'))));const tb=E('tbody');parsed.questions.forEach(q=>tb.appendChild(E('tr',null,E('td',null,String(q.sn)),E('td',null,'D'+q.dm),E('td',{title:q.q},q.q.substring(0,50)+(q.q.length>50?'...':'')),E('td',null,q.ans.join(',')))));tbl.appendChild(tb);pw.appendChild(tbl);b.appendChild(pw);}}
 function doImport(){if(!parsed||!parsed.questions.length){alert('Upload a CSV first.');return;}const scenarios=allS();parsed.questions.forEach(pq=>{if(!scenarios[pq.sn]&&!CS[pq.sn]){CS[pq.sn]={t:pq.st||'Scenario '+pq.sn,d:pq.sd||''};scenarios[pq.sn]=CS[pq.sn];}CQ.push({id:nextId(pq.sn),scenario:pq.sn,domain:pq.dm,type:pq.ty,...(pq.ty==='multi'?{select:pq.se}:{}),question:pq.q,options:pq.opts,answer:pq.ans,rationale:pq.rat,whynot:pq.wn,custom:true});});saveData();importDone=true;parsed=null;fileStatus=null;rf();setTimeout(()=>{st.modal=null;render();},1200);}
 const ov=E('div',{className:'modal-ov',onClick:e=>{if(e.target===e.currentTarget){st.modal=null;render();}}});const m=E('div',{className:'modal'});m.appendChild(E('div',{className:'modal-hd'},E('h2',null,'Upload CSV'),E('button',{className:'modal-x',innerHTML:IC.x,onClick:()=>{st.modal=null;render();}})));m.appendChild(E('div',{className:'modal-bd',id:'mb'}));m.appendChild(E('div',{className:'modal-ft'},E('button',{className:'btn btn-g',onClick:()=>{st.modal=null;render();}},'Cancel'),E('button',{className:'btn btn-p',onClick:doImport},E('span',{innerHTML:IC.upload}),'Import')));ov.appendChild(m);document.getElementById('app').appendChild(ov);rf();}

function render(){if(view==='home')renderHome();else if(view==='practice')renderPractice();else if(view==='study')renderStudy();else if(view==='report')renderReport();else if(view==='review')renderReview();else if(view==='drill')renderDrill();else if(SESSION[view])renderSession();}
// Hash routes give every view its own URL, so Back/Forward work and a view
// can be bookmarked. go() is the only way views change from inside the app;
// routeFromHash() handles Back/Forward, typed URLs and #admin. A route that
// needs an exam in memory (practice/report/review) falls back to home after a
// reload. Leaving an unfinished practice exam asks first.
const ROUTES=['home','study','practice','report','review','retry','drill','drilling','flagged'];
// Study carries its test number (#/study/2), so Back, reload and bookmarks
// land on the same test. Plain #/study is the whole bank (admin only).
// Retry carries its domain the same way (#/retry/3); plain #/retry is every mistake.
// #/drill is the drill setup, #/drilling the session (after a reload: back to the setup).
function hashFor(v){return v==='home'?'#/':v==='study'&&st.stest?'#/study/'+st.stest:v==='retry'&&st.rd?'#/retry/'+st.rd:'#/'+v;}
function go(v){if(view==='study'&&v!=='study')saveStudyScroll();view=v;if(location.hash!==hashFor(v))history.pushState(null,'',hashFor(v));render();}
function routeFromHash(force){
 if(location.hash==='#/back'){const r=readBack();if(!(r&&restoreBack(r))){history.replaceState(null,'','#/');view='';routeFromHash(true);}return;}
 if(force){const r=readBack();if(r&&r.h===location.hash&&restoreBack(r))return;}
 if(location.hash==='#admin'){if(view!=='home'||st.modal!=='admin'||force){view='home';st.modal='admin';render();}return;}
 const m=location.hash.match(/^#\/([a-z]*)(?:\/(\d+))?/);let v=m&&m[1]||'home';if(!ROUTES.includes(v))v='home';
 let stest=st.stest;
 if(v==='study'){const n=m&&m[2]?parseInt(m[2],10):0;stest=FIXED[n-1]?n:0;}
 if(v==='practice'&&st.pdone)v='report';
 // Retry rebuilds its list from the missed pool when it is not already in
 // memory for that domain (reload, typed URL). State is set only after the
 // practice-exit guard below, which still needs the exam's st.sel to save it.
 let sessNew=null,sessD=0;
 if(v==='retry'){const n=m&&m[2]?parseInt(m[2],10):0,d=DM[n]?n:0;
  if(!(st.rk==='retry'&&st.rq.length&&st.rd===d)){const qs=retryQs(d);if(qs.length){sessNew=qs;sessD=d;}else v='home';}}
 if(v==='flagged'&&!(st.rk==='flagged'&&st.rq.length)){const qs=qsOf(shuffled(flaggedIds()));if(qs.length)sessNew=qs;else v='home';}
 if(v==='drilling'&&!(st.rk==='drill'&&st.rq.length))v='drill';
 // A reload on #/practice picks the saved unfinished run back up.
 if(v==='practice'&&!st.pq.length&&PROG.cur)restoreCur();
 if((v==='practice'||v==='report'||v==='review')&&!st.pq.length)v='home';
 const studySwitch=v==='study'&&stest!==st.stest;
 if(view==='study'&&(v!=='study'||studySwitch))saveStudyScroll();
 if(v==='study')st.stest=stest;
 const want=v==='retry'&&sessNew?(sessD?'#/retry/'+sessD:'#/retry'):hashFor(v);
 if(location.hash&&want!==location.hash)history.replaceState(null,'',want);
 if(v===view&&!studySwitch&&!sessNew&&!force)return;
 if(view==='practice'&&!st.pdone&&v!=='practice'){if(!confirm(EXIT_MSG)){history.pushState(null,'',hashFor('practice'));return;}pausePractice();}
 if(st.modal==='admin')st.modal=null;
 if(sessNew)initSession(SESSION[v],sessD,sessNew);
 // Entering study (Back/Forward, reload, typed URL) restores that test's saved state.
 let studyY=0;if(v==='study'&&(studySwitch||view!=='study'))studyY=loadStudy(st.stest);
 view=v;render();if(studyY)window.scrollTo(0,studyY);}
// Custom questions come from localStorage (synchronous), so load them before the
// first route: a resumed run may include them.
(async()=>{applyDomainTheme();await loadData();routeFromHash(true);
 window.addEventListener('hashchange',()=>routeFromHash());window.addEventListener('popstate',()=>routeFromHash());
 window.addEventListener('pagehide',()=>{if(view==='practice')saveCur();if(view==='study')saveStudyScroll();});
 trackVisit();})();
