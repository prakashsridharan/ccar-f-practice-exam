#!/usr/bin/env node
// Build the public exam files from the private content repo.
//
//   node tools/build.js <content-dir>        e.g. node tools/build.js ../certprep-content
//
// For every <vendor>/<exam>/ folder in the content repo that has a config.js,
// writes exams/<EXAM.id>.js in this repo. Sources per exam:
//   config.js       const EXAM={...}   (copied verbatim; must set idPrefix)
//   questions.md    question bank in the format below
//   refs.json       {"<id>":"<url>|<label>"}  one documentation link per question
//   scenarios.json  optional {"1":{"t":"title","d":"description"}}
//   tests.json      optional fixed practice tests [{"n":1,"title":"...","ids":[...],"secs"?:N}],
//                   made once by tools/make-tests.js; compiled to TESTS
//   publish.json    optional {"tests":[1,2]}: only these tests (and their questions)
//                   go into the public file; the rest stay private
//
// questions.md format (the format the CCAR-P bank was written in):
//   ## Domain 3: Integration                         sets the domain for what follows
//   **Q12.** `CODE` · Select TWO · hard · Scenario 2  code, difficulty, scenario optional
//   Question stem paragraph(s)
//   - **A.** option text   (A-F)
//   ...
//   # Answer key and rationale
//   **Q12** (CODE) - **A, C**   (an em dash before the answers is also accepted)
//   Rationale paragraph(s)
//   *Why not:* optional "why not the others" line
//   *Objective:* blueprint objective · *Source:* internal note (Source is never published)
//
// Validation fails the build on: unknown answer letters, answer count not equal
// to "Select N", missing keys or refs, duplicate ids, fewer than 2 options.
// Em/en dashes are converted to hyphens (house style: no em dashes anywhere).
'use strict';
const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..');
const NUM={ONE:1,TWO:2,THREE:3,FOUR:4,FIVE:5};
// Em and en dash, built from char codes so this file itself contains no em dashes.
const EM=String.fromCharCode(0x2014),EN=String.fromCharCode(0x2013);
const clean=s=>s.replace(new RegExp('\\s*'+EM+'\\s*','g'),' - ').split(EN).join('-').trim();

function parseQuestions(src,file){
  src=src.replace(/\r\n/g,'\n');
  const cut=src.search(/^# Answer key/m);
  if(cut<0)throw new Error(file+': no "# Answer key" section');
  const qpart=src.slice(0,cut),kpart=src.slice(cut);
  const qs=[];let domain=null,cur=null,fence=null;
  const flush=()=>{if(cur){qs.push(cur);cur=null;}};
  for(const raw of qpart.split('\n')){
    const l=raw.trim();
    // Exhibit in a stem: the lines between ``` lines, kept as they are, as one stem item.
    if(cur&&l==='```'){if(fence){cur.stem.push('```\n'+fence.join('\n')+'\n```');fence=null;}else fence=[];continue;}
    if(fence){fence.push(raw.trimEnd());continue;}
    const dm=l.match(/^##\s+Domain\s+(\d+)/i);
    if(dm){flush();domain=+dm[1];continue;}
    const hm=l.match(/^\*\*Q(\d+)\.\*\*\s*(.*)$/);
    if(hm){flush();cur={n:+hm[1],stem:[],o:[],st:[],d:domain};
      for(const tok of hm[2].split('·').map(t=>t.trim()).filter(Boolean)){
        let m;
        if((m=tok.match(/^`([^`]+)`$/))){cur.code=m[1];const d=m[1].match(/D(\d+)-/);if(d)cur.d=+d[1];}
        else if((m=tok.match(/^Select\s+(\w+)$/i))){cur.se=NUM[m[1].toUpperCase()]||parseInt(m[1],10);}
        else if(/^Yes\/No$/i.test(tok))cur.ty='yn';
        else if(/^Match$/i.test(tok))cur.ty='match';
        else if(/^(easy|medium|hard)$/i.test(tok))cur.df=tok.toLowerCase();
        else if((m=tok.match(/^Scenario\s+(\d+)$/i)))cur.s=+m[1];
        else throw new Error(file+' Q'+cur.n+': unknown header token "'+tok+'"');}
      continue;}
    if(!cur||!l||l==='---'||l.startsWith('#'))continue;
    const om=l.match(/^- \*\*([A-F])\.\*\*\s+(.*)$/),sm=l.match(/^- \*\*(\d)\.\*\*\s+(.*)$/);
    if(om)cur.o.push({l:om[1],t:clean(om[2])});
    // Numbered statements: the rows of a Yes/No grid, or the items a Match maps onto options A-D.
    else if(sm)cur.st.push({n:+sm[1],t:clean(sm[2])});
    else if(cur.o.length||cur.st.length)throw new Error(file+' Q'+cur.n+': text after options: '+l);
    else cur.stem.push(clean(l));
  }
  flush();
  const keys={};let k=null;
  for(const raw of kpart.split('\n')){
    const l=raw.trim();
    const km=l.replace(EM,'-').match(/^\*\*Q(\d+)\*\*\s*(?:\(([^)]*)\))?\s*-\s*\*\*([A-F ,]+)\*\*/);
    if(km){k={code:km[2],a:km[3].split(',').map(s=>s.trim()).filter(Boolean),r:[],w:'',ob:'',sn:[]};keys[+km[1]]=k;continue;}
    // Yes/No and Match keys: **1 Yes, 2 No, ...** or **1 B, 2 A, ...** (statement number, answer).
    const ks=l.replace(EM,'-').match(/^\*\*Q(\d+)\*\*\s*(?:\(([^)]*)\))?\s*-\s*\*\*((?:\d\s+(?:Yes|No|[A-F])\s*,?\s*)+)\*\*/);
    if(ks){k={code:ks[2],sa:ks[3].split(',').map(s=>s.trim()).filter(Boolean).map(p=>{const [n,v]=p.split(/\s+/);return{n:+n,v};}),a:[],r:[],w:'',ob:'',sn:[]};keys[+ks[1]]=k;continue;}
    if(!k||!l||l==='---')continue;
    let m;
    // One explanation per statement: - **1.** text
    if((m=l.match(/^- \*\*(\d)\.\*\*\s+(.*)$/))){k.sn.push({n:+m[1],t:clean(m[2])});continue;}
    // Inline option notes (used instead of option-notes.json where present): - **A.** Correct. ...
    if((m=l.match(/^- \*\*([A-F])\.\*\*\s+(.*)$/))){(k.on=k.on||[]).push({l:m[1],t:clean(m[2])});continue;}
    if((m=l.match(/^\*Why not:\*\s*(.*)$/)))k.w=clean(m[1]);
    else if((m=l.match(/^\*Objective:\*\s*(.*?)(?:\s+·\s+\*Source:\*.*)?$/)))k.ob=clean(m[1]);
    else k.r.push(clean(l));
  }
  return {qs,keys};
}

function buildExam(dir){
  const cfgSrc=fs.readFileSync(path.join(dir,'config.js'),'utf8').trim();
  const EXAM=new Function(cfgSrc+';return EXAM;')();
  if(!EXAM.id||!EXAM.idPrefix)throw new Error(dir+': config.js needs id and idPrefix');
  // EXAM.shares names a sibling exam folder (e.g. a newer version of the same exam): its refs,
  // option notes, scenarios, tests, publish rule and learning guide are used for any of those
  // files this folder does not have itself.
  const shared=EXAM.shares?path.join(dir,'..',EXAM.shares):null;
  if(shared&&!fs.existsSync(path.join(shared,'config.js')))throw new Error(dir+': shares "'+EXAM.shares+'" is not an exam folder');
  const src=f=>{const p=path.join(dir,f);return fs.existsSync(p)||!shared?p:path.join(shared,f);};
  const qfile=path.join(dir,'questions.md');
  const {qs,keys}=parseQuestions(fs.readFileSync(qfile,'utf8'),qfile);
  const refs=JSON.parse(fs.readFileSync(src('refs.json'),'utf8'));
  const notesPath=src('option-notes.json');
  const notes=fs.existsSync(notesPath)?JSON.parse(fs.readFileSync(notesPath,'utf8')):null;
  const scPath=src('scenarios.json');
  const BS=fs.existsSync(scPath)?JSON.parse(fs.readFileSync(scPath,'utf8')):{1:{t:EXAM.code+' Question Bank',d:'Scenario-based questions across the '+EXAM.code+' domains.'}};
  const errs=[],seen=new Set(),BQ=[],REFS={};
  for(const q of qs){
    const id=EXAM.idPrefix+q.n,key=keys[q.n],at='Q'+q.n+' ('+id+')';
    if(seen.has(id)){errs.push(at+': duplicate id');continue;}seen.add(id);
    if(!key){errs.push(at+': no answer key');continue;}
    if(key.code&&q.code&&key.code!==q.code)errs.push(at+': key code '+key.code+' != '+q.code);
    if(!q.d||!EXAM.domains[q.d])errs.push(at+': unknown domain '+q.d);
    // Yes/No and Match items: numbered statements with one answer each (format in the content repo, claude/ccar-p-v2/src/README.md).
    const grid=q.ty==='yn'||q.ty==='match';
    if(grid){const S=q.st,ans=key.sa||[];
      if(q.se)errs.push(at+': '+q.ty+' item must not say "Select N"');
      if(S.map(x=>x.n).join()!==S.map((_,i)=>i+1).join())errs.push(at+': statements must be numbered 1..'+S.length);
      if(ans.map(x=>x.n).join()!==S.map(x=>x.n).join())errs.push(at+': key must answer statements 1..'+S.length+' in order');
      if(q.ty==='yn'){if(S.length<5||S.length>6||q.o.length)errs.push(at+': Yes/No needs 5-6 statements and no options');if(ans.some(x=>x.v!=='Yes'&&x.v!=='No'))errs.push(at+': Yes/No answers must be Yes or No');}
      else{if(S.length!==6||q.o.length<3||q.o.length>4)errs.push(at+': Match needs 6 statements and 3-4 options');if(ans.some(x=>!q.o.some(o=>o.l===x.v)))errs.push(at+': Match answer is not an option');}
      if(key.sn.length!==S.length)errs.push(at+': needs one explanation per statement');
    }else{
    if(!q.se)errs.push(at+': no "Select N"');
    if(q.o.length<2)errs.push(at+': fewer than 2 options');
    if(key.a.length!==q.se)errs.push(at+': Select '+q.se+' but '+key.a.length+' answers');
    key.a.forEach(a=>{if(!q.o.some(o=>o.l===a))errs.push(at+': answer '+a+' is not an option');});}
    if(!q.stem.length)errs.push(at+': empty stem');
    if(!key.r.length)errs.push(at+': empty rationale');
    if(!refs[id])errs.push(at+': no entry in refs.json');
    else if(!/^https:\/\/\S+\|.+/.test(refs[id]))errs.push(at+': refs.json entry must be "https://...|Label"');
    const o={id,s:q.s||1,d:q.d,ty:grid?q.ty:q.se>1?'multi':'single'};
    if(q.se>1)o.se=q.se;
    if(grid)Object.assign(o,{q:q.stem.join('\n\n'),o:q.o,st:q.st.map(x=>x.t),a:(key.sa||[]).map(x=>x.v),r:key.r.join(' '),x:key.sn.map(x=>x.t)});
    else Object.assign(o,{q:q.stem.join('\n\n'),o:q.o,a:key.a,r:key.r.join(' ')});
    if(key.w)o.w=key.w;
    // Inline option notes in the key (- **A.** Correct. ...) win over option-notes.json.
    if(!grid&&key.on){if(key.on.map(x=>x.l).join()!==q.o.map(x=>x.l).join())errs.push(at+': inline notes must cover options '+q.o.map(x=>x.l).join(''));
      else{key.on.forEach(x=>{const want=key.a.includes(x.l)?'Correct.':'Incorrect.';if(!x.t.startsWith(want))errs.push(at+': note for option '+x.l+' must start with "'+want+'"');});o.x=key.on.map(x=>x.t);}}
    else if(!grid&&notes&&notes[id]){const nx=notes[id];
      if(!Array.isArray(nx)||nx.length!==q.o.length)errs.push(at+': option-notes.json needs '+q.o.length+' notes');
      else{q.o.forEach((op,i)=>{const want=key.a.includes(op.l)?'Correct.':'Incorrect.';if(!String(nx[i]).startsWith(want))errs.push(at+': note for option '+op.l+' must start with "'+want+'"');});o.x=nx;}}
    if(q.df)o.df=q.df;
    if(key.ob)o.ob=key.ob;
    if(!BS[o.s])errs.push(at+': unknown scenario '+o.s);
    BQ.push(o);REFS[id]=refs[id];
  }
  Object.keys(keys).forEach(n=>{if(!qs.some(q=>q.n===+n))errs.push('answer key Q'+n+' has no question');});
  if(notes)Object.keys(notes).forEach(id=>{if(!seen.has(id))errs.push('option-notes.json '+id+' has no question');});
  Object.keys(refs).forEach(id=>{if(!seen.has(id))errs.push('refs.json '+id+' has no question');});
  // Fixed practice tests (tools/make-tests.js). Optional; Random mix always exists.
  const tPath=src('tests.json');
  const TESTS=fs.existsSync(tPath)?JSON.parse(fs.readFileSync(tPath,'utf8')):[];
  const inTest=new Set();
  TESTS.forEach((t,i)=>{const at='tests.json test '+(t.n||'?');
    if(t.n!==i+1)errs.push(at+': tests must be numbered 1..N in order');
    if(!t.title)errs.push(at+': no title');
    // A test may be shorter than the real exam (e.g. the leftover questions while
    // a bank grows); its timer then scales, or is set explicitly with "secs".
    if(!Array.isArray(t.ids)||!t.ids.length||t.ids.length>EXAM.blueprint.questionCount)errs.push(at+': needs 1 to '+EXAM.blueprint.questionCount+' ids');
    if(t.v!==undefined&&!(Number.isInteger(t.v)&&t.v>1))errs.push(at+': v (version of a rewritten test) must be 2 or more');
    if(t.secs!==undefined&&!(Number.isInteger(t.secs)&&t.secs>0))errs.push(at+': secs must be a positive whole number');
    (t.ids||[]).forEach(id=>{if(!seen.has(id))errs.push(at+': unknown id '+id);if(inTest.has(id))errs.push(at+': '+id+' is already in another test');inTest.add(id);});});
  if(errs.length)throw new Error(dir+': '+errs.length+' problem(s)\n  '+errs.join('\n  '));
  // publish.json {"tests":[1,2]} limits the PUBLIC file to those tests' questions;
  // the rest stay only in the private content repo (e.g. reserved for a paid course).
  // The whole bank is still validated above. Published tests are renumbered 1..N.
  const pubPath=src('publish.json');
  let outBQ=BQ,outREFS=REFS,outTESTS=TESTS,outBS=BS,held=0;
  if(fs.existsSync(pubPath)){
    const pub=JSON.parse(fs.readFileSync(pubPath,'utf8'));
    if(!Array.isArray(pub.tests)||!pub.tests.length||pub.tests.some(n=>!TESTS[n-1]))throw new Error(dir+': publish.json "tests" must list existing test numbers');
    outTESTS=pub.tests.map((n,i)=>({...TESTS[n-1],n:i+1}));
    const keep=new Set(outTESTS.flatMap(t=>t.ids));
    outBQ=BQ.filter(q=>keep.has(q.id));outREFS={};outBQ.forEach(q=>outREFS[q.id]=REFS[q.id]);held=BQ.length-outBQ.length;
    // Scenarios of held-back questions stay private too. Entry 1 is the default for custom questions.
    const used=new Set(outBQ.map(q=>q.s));outBS={};Object.keys(BS).forEach(k=>{if(!BS[k].set||used.has(+k))outBS[k]=BS[k];});
  }
  const out=[
    '// '+EXAM.code+' exam definition: config (EXAM), question bank (BQ), scenarios (BS),',
    '// documentation links (REFS) and fixed practice tests (TESTS). Loaded before',
    '// /app.js, which reads these globals.',
    '// GENERATED by tools/build.js from the private content repo. Do not edit by hand:',
    '// change the source there and rebuild.',
    cfgSrc,
    'const BQ=[\n'+outBQ.map(q=>JSON.stringify(q)).join(',\n')+'\n];',
    'const BS='+JSON.stringify(outBS)+';',
    'const REFS='+JSON.stringify(outREFS,null,0)+';',
    'const TESTS='+JSON.stringify(outTESTS)+';',
    ...learnIndex(shared&&!fs.existsSync(path.join(dir,'learn'))?shared:dir,EXAM,outBQ),
    ''].join('\n');
  if(out.includes(EM)||out.includes(EN))throw new Error(dir+': em/en dash in output (check config.js)');
  const target=path.join(ROOT,'exams',EXAM.id+'.js');
  fs.writeFileSync(target,out);
  const byD={};outBQ.forEach(q=>{byD[q.d]=(byD[q.d]||0)+1;});
  console.log('built exams/'+EXAM.id+'.js  '+outBQ.length+' questions  per domain '+JSON.stringify(byD)+'  '+outTESTS.length+' fixed test(s)'+(held?'  ('+held+' held back by publish.json)':''));
}

module.exports={parseQuestions};
if(require.main===module){
const content=process.argv[2];
if(!content){console.error('usage: node tools/build.js <content-dir>');process.exit(2);}
const dirs=[];
for(const v of fs.readdirSync(content,{withFileTypes:true}))if(v.isDirectory()&&!v.name.startsWith('.'))
  for(const e of fs.readdirSync(path.join(content,v.name),{withFileTypes:true}))
    if(e.isDirectory()&&fs.existsSync(path.join(content,v.name,e.name,'config.js')))dirs.push(path.join(content,v.name,e.name));
if(!dirs.length){console.error('no <vendor>/<exam>/config.js found under '+content);process.exit(2);}
let failed=0;
for(const d of dirs){
  // A retired exam (config retired:true) stays in the content repo as a source but is no longer built.
  if(/\bretired:\s*true\b/.test(fs.readFileSync(path.join(d,'config.js'),'utf8'))){console.log('skipped '+path.basename(d)+' (retired: no exams/<id>.js is written)');continue;}
  try{buildExam(d);}catch(e){failed++;console.error('FAILED '+e.message);}}
process.exit(failed?1:0);
}

// Learning guide index (learn/outline.json, see tools/build-learn.js): the lessons that
// are written, so answer panels can link each question's objective to the lesson that
// teaches it. Emitted only when the exam has a guide.
function learnIndex(dir,EXAM,outBQ){
  const oPath=path.join(dir,'learn','outline.json');
  if(!fs.existsSync(oPath))return [];
  // Lesson URLs live under the exam that owns the guide (a version sharing it links there).
  const owner=new Function(fs.readFileSync(path.join(dir,'config.js'),'utf8')+';return EXAM;')();
  const O=JSON.parse(fs.readFileSync(oPath,'utf8')),base=owner.path+'learn/',lessons=[];
  for(const d of O.domains)for(const l of d.lessons){
    if(!fs.existsSync(path.join(dir,'learn',l.slug+'.md')))continue;
    if(!outBQ.some(q=>q.ob===l.task))throw new Error(dir+': lesson '+l.id+' task matches no published question');
    lessons.push({id:l.id,n:l.title,t:l.task,u:base+d.slug+'/'+l.slug+'/'});
  }
  return ['const LEARN='+JSON.stringify({u:base,lessons})+';'];
}
