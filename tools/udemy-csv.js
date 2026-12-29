#!/usr/bin/env node
// Udemy bulk-upload CSVs for a Version 2 bank, one per practice test, in the same format as the
// earlier Udemy files (CCAR-P_BalancedTest<N>_63Q.csv): HTML text (<b>, <code>), up to six options
// each with its explanation, Correct Answers as option numbers ("3,4"), and an Overall Explanation
// ending with "Resources: <link>". Udemy opens explanation links in the same tab (ending the test),
// so after uploading, run tools/udemy-move-resources.browser.js on the course: it moves each link
// into the question's Resources field, which opens a new tab. <csv name>_Resources.txt lists the
// links too, as a manual fallback. Yes/No and Match items cannot go in a bulk upload; they are
// written as Udemy "Fill in the blanks" text by tools/udemy-fitb.js.
//
//   node tools/udemy-csv.js <v2-exam-dir>      e.g. node tools/udemy-csv.js ../certprep-content/claude/ccar-p-v2
//
// Writes <dir>/udemy/<CODE>-v<guide>_Test<N>_<count>Q.csv (private content repo) and checks every row.
'use strict';
const fs=require('fs'),path=require('path');
const {parseQuestions}=require('./build.js');
const {writeList}=require('./udemy-resources.js');
const dir=process.argv[2];if(!dir){console.error('usage: node tools/udemy-csv.js <v2-exam-dir>');process.exit(2);}
const EXAM=new Function(fs.readFileSync(path.join(dir,'config.js'),'utf8')+';return EXAM;')();
const shared=EXAM.shares?path.join(dir,'..',EXAM.shares):dir;
const src=f=>fs.existsSync(path.join(dir,f))?path.join(dir,f):path.join(shared,f);
const {qs,keys}=parseQuestions(fs.readFileSync(path.join(dir,'questions.md'),'utf8'),'questions.md');
const refs=JSON.parse(fs.readFileSync(src('refs.json'),'utf8'));
const notes=JSON.parse(fs.readFileSync(src('option-notes.json'),'utf8'));
const tests=JSON.parse(fs.readFileSync(src('tests.json'),'utf8'));
// Questions of one scenario follow each other, in the order of the scenarios.
const SC=fs.existsSync(src('scenarios.json'))?JSON.parse(fs.readFileSync(src('scenarios.json'),'utf8')):{};
const scOf=id=>{const q=qs.find(x=>EXAM.idPrefix+x.n===id);return q&&SC[q.s]&&SC[q.s].set?q.s:0;};
const order=ids=>ids.map((id,i)=>[scOf(id),i,id]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
const EM=String.fromCharCode(0x2014),EN=String.fromCharCode(0x2013);
// Markdown in the bank to the HTML the earlier Udemy files use. Text is escaped first.
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const html=s=>esc(s).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/`([^`]+)`/g,'<code>$1</code>');
// Exhibits (``` lines in a stem) become <pre>, which Udemy keeps; it strips tables.
const stem=s=>s.map(p=>{const m=p.match(/^```\n([\s\S]*)\n```$/);return m?'<pre>'+esc(m[1])+'</pre>':'<p>'+html(p)+'</p>';});
const stemHtml=s=>s.some(p=>p.startsWith('```'))?stem(s).join(''):s.map(html).join('<br><br>');
const scHead=(at,s,sc,no)=>{if(at[s])return '<p><b>Scenario '+at[s].n+': '+esc(sc.t)+'</b> (full text in question '+at[s].no+')</p>';
  at[s]={n:Object.keys(at).length+1,no};return '<p><b>Scenario '+at[s].n+': '+esc(sc.t)+'</b></p>'+stem(sc.d.split('\n\n')).join('')+'<p><b>Question</b></p>';};
const cell=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
const HEAD=['Question','Question Type'];for(let i=1;i<=6;i++)HEAD.push('Answer Option '+i,'Explanation '+i);HEAD.push('Correct Answers','Overall Explanation','Domain');
const prefix=EXAM.code+((EXAM.blueprint&&EXAM.blueprint.guide)?'-v'+EXAM.blueprint.guide:'');
const outDir=path.join(dir,'udemy');fs.mkdirSync(outDir,{recursive:true});
const errs=[];let total=0;const summary=[];
for(const t of tests){
  const rows=[HEAD.map(cell).join(',')],res=[];let multi=0,single=0,skipped=0;
  // The full scenario stands above the first question of its group; the others point back to it, which
  // saves about 5,000 words of rereading per test. Udemy must keep the questions in this order.
  const at={};
  for(const id of order(t.ids)){
    const q=qs.find(x=>EXAM.idPrefix+x.n===id),k=keys[q.n];
    if(q.ty==='yn'||q.ty==='match'){skipped++;continue;}
    if(q.o.length>6){errs.push(id+': more than 6 options');continue;}
    const nx=k.on?k.on.map(x=>x.t):notes[id];
    if(!nx||nx.length!==q.o.length){errs.push(id+': no option explanations');continue;}
    const correct=q.o.map((o,i)=>k.a.includes(o.l)?i+1:0).filter(Boolean);
    if(correct.length!==q.se)errs.push(id+': '+correct.length+' correct options for Select '+q.se);
    const sc=scOf(id)?SC[scOf(id)]:null;
    const r=[sc?scHead(at,scOf(id),sc,rows.length)+stem(q.stem).join(''):stemHtml(q.stem),q.se>1?'multi-select':'multiple-choice'];
    for(let i=0;i<6;i++){r.push(q.o[i]?html(q.o[i].t):'',q.o[i]?html(nx[i]):'');}
    const ref=(refs[id]||'').split('|');
    // The link stays in the explanation for upload; tools/udemy-move-resources.browser.js then
    // moves it into the question's Resources field (new tab) in one run after the upload.
    const overall=html(k.r.join(' '))+(ref[0]?'<br><br>Resources: <a target="_blank" rel="noopener noreferrer" href="'+ref[0]+'">'+esc(ref[1]||ref[0])+'</a>':'');
    if(!ref[0])errs.push(id+': no documentation link');
    res.push({q:(sc?'['+esc(sc.t)+'] ':'')+stemHtml(q.stem),url:ref[0]||'',title:ref[1]||ref[0]||''});
    r.push(correct.join(','),overall,EXAM.domains[q.d].n);
    const line=r.map(cell).join(',');
    if(line.includes(EM)||line.includes(EN))errs.push(id+': em or en dash');
    if(/Course \d ·|\*Source:\*/.test(line))errs.push(id+': internal source note in the text');
    rows.push(line);q.se>1?multi++:single++;}
  const f=path.join(outDir,prefix+'_Test'+t.n+'_'+(rows.length-1)+'Q.csv');
  fs.writeFileSync(f,rows.join('\n')+'\n');writeList(path.basename(f,'.csv'),res,outDir);total+=rows.length-1;
  summary.push(path.basename(f)+': '+(rows.length-1)+' rows ('+single+' multiple-choice, '+multi+' multi-select); '+skipped+' Yes/No or Match items go in fill-in-blanks.txt');}
summary.forEach(s=>console.log(s));
if(errs.length){console.log(errs.length+' problem(s):\n  '+errs.join('\n  '));process.exit(1);}
console.log('OK, '+total+' rows');
