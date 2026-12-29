#!/usr/bin/env node
// Resources checklists for Udemy practice tests. A link inside a question's explanation opens in
// the same tab on Udemy (its importer drops target="_blank"), which throws the learner out of the
// test; a link in the question's separate Resources field opens in a new tab (Prakash checked
// 2026-11-29). The bulk-upload CSV has no Resources column, so those links are added by hand in
// Udemy's editor. This writes, per CSV, a plain-text list in upload order (the order Udemy shows):
// question number, the start of the question to find it, and the title and URL to paste.
//
//   node tools/udemy-resources.js [--out <dir>] <file.csv>...
//
// Reads the "Resources: <a href=...>title</a>" link at the end of each Overall Explanation.
// tools/udemy-csv.js calls writeList() directly for new CSVs, which no longer carry that link.
'use strict';
const fs=require('fs'),path=require('path');

function parseCsv(text){const rows=[];let row=[],f='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;}
    else if(c==='"')q=true;else if(c===','){row.push(f);f='';}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f);f='';if(row.length>1||row[0])rows.push(row);row=[];}
    else f+=c;}
  if(f||row.length){row.push(f);rows.push(row);}return rows;}
const unhtml=s=>String(s).replace(/<br\s*\/?>|<\/p>|<\/pre>/gi,' ').replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const snip=(s,n)=>{s=unhtml(s);return s.length<=n?s:s.slice(0,s.lastIndexOf(' ',n))+' ...';};

// items: [{q: question HTML or text, title, url}] in upload order. Writes <out>/<name>_Resources.txt.
function writeList(name,items,outDir){
  const lines=[name+': links for the Udemy Resources field ('+items.length+' questions, in upload order)',
    'In Udemy: open the practice test, edit each question, and under Resources add the Title and URL below.',
    'A link there opens in a new tab, so the learner stays in the test.',''];
  items.forEach((it,i)=>{lines.push('Q'+(i+1)+'  '+snip(it.q,110));
    lines.push(it.url?'    Title: '+it.title+'\n    URL:   '+it.url:'    (no link for this question)');lines.push('');});
  const f=path.join(outDir,name+'_Resources.txt');fs.writeFileSync(f,lines.join('\n'));return f;}

module.exports={writeList,parseCsv};

if(require.main===module){
  const args=process.argv.slice(2);let out=null;const files=[];
  for(let i=0;i<args.length;i++){if(args[i]==='--out')out=args[++i];else files.push(args[i]);}
  if(!files.length){console.error('usage: node tools/udemy-resources.js [--out <dir>] <file.csv>...');process.exit(2);}
  let bad=0;
  for(const file of files){
    const rows=parseCsv(fs.readFileSync(file,'utf8')),head=rows[0],qi=head.indexOf('Question'),oi=head.indexOf('Overall Explanation');
    if(qi<0||oi<0){console.error(file+': not a Udemy practice test CSV');bad++;continue;}
    const items=rows.slice(1).map(r=>{const m=(r[oi]||'').match(/Resources:\s*<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
      return{q:r[qi],url:m?m[1]:'',title:m?unhtml(m[2]):''};});
    const missing=items.filter(x=>!x.url).length;if(missing)bad++;
    const dir=out||path.dirname(file);fs.mkdirSync(dir,{recursive:true});
    const f=writeList(path.basename(file,'.csv'),items,dir);
    console.log(path.relative(process.cwd(),f)+': '+items.length+' questions'+(missing?', '+missing+' WITHOUT a link':''));}
  process.exit(bad?1:0);
}
