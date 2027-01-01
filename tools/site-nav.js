// Shared site chrome for every page: the TopicReady header with its Certifications menu, the
// per-exam tab bar, the certification list (hub and vendor pages) and the footer.
// Used by tools/build-site.js (static pages) and tools/build-learn.js (guide and resources pages).
//
// The catalogue is /site.json. Counts (lessons, questions, tests, domains) are not stored
// there: they are read from the generated exams/<id>.js bundles, so they never go stale.
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.resolve(__dirname,'..');
const SITE=JSON.parse(fs.readFileSync(path.join(ROOT,'site.json'),'utf8'));
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

// Attach path and counts to every live exam from its bundle.
for(const v of SITE.vendors)for(const x of v.exams){
  x.vendor=v;
  const f=path.join(ROOT,'exams',x.id+'.js');
  if(x.status!=='live'||!fs.existsSync(f))continue;
  const c={};vm.createContext(c);
  vm.runInContext(fs.readFileSync(f,'utf8')+';this.EXAM=EXAM;this.BQ=BQ;this.TESTS=typeof TESTS!=="undefined"?TESTS:[];this.LEARN=typeof LEARN!=="undefined"?LEARN:null;',c);
  x.path=c.EXAM.path;x.learn=c.LEARN?c.LEARN.u:null;
  // A version that shares another exam's guide also shares its Resources page.
  x.resources=x.learn&&!x.learn.startsWith(x.path)?x.learn.replace(/learn\/$/,'resources/'):x.path+'resources/';
  x.cheat=x.learn&&fs.existsSync(path.join(ROOT,x.learn,'cheat-sheet','index.html'))?x.learn+'cheat-sheet/':null;
  x.counts={lessons:c.LEARN?c.LEARN.lessons.length:0,questions:c.BQ.length,tests:c.TESTS.length,domains:Object.keys(c.EXAM.domains).length,dw:(c.EXAM.copy&&c.EXAM.copy.domainWord)||'domain',
    items:c.EXAM.blueprint.questionCount,minutes:Math.round(c.EXAM.blueprint.durationSec/60)};
}
const exams=()=>SITE.vendors.flatMap(v=>v.exams);
const exam=id=>exams().find(x=>x.id===id);
const live=x=>x.status==='live'&&x.counts;
// An exam replaced by a newer version (site.json supersededBy) stays live at its own URL but is
// not listed in menus, rows or the footer (the newer version's row links to it instead), unless
// site.json sets "list": true, as for CCAR-P Version 1 until it is retired.
const listed=x=>live(x)&&!x.preview&&(!x.supersededBy||x.list===true);
// site.json "preview": true keeps an exam out of every menu, row, footer and sitemap, marks its pages
// noindex, and site.js shows them only to a signed-in admin (a client-side gate, not access control).
const previewHead=x=>x&&x.preview?['<meta name="robots" content="noindex, nofollow">','<meta name="cp-preview" content="1">','<style id="cp-pv">body{visibility:hidden}</style>'].join('\n'):'';
// The version label is shown wherever an exam has a sibling version on the site.
const versioned=x=>!!(x.version&&(x.supersededBy||olderOf(x)));
// Every exam that names its exam guide version shows it (CCAR-F Version 1.0, CCAR-P Version 1.1 / 1.0).
const showVer=x=>!!x.version;
// Versions sharing one guide: links into the guide carry data-for="<guide> <exam path>" so site.js
// remembers which version the reader came from, and learn.js points the guide's practice-test links there.
const forA=x=>x.learn&&exams().some(y=>y!==x&&y.learn===x.learn)?' data-for="'+x.learn+' '+x.path+'"':'';
const olderOf=x=>exams().find(y=>y.supersededBy===x.id&&live(y));

// Logo: a progress ring closing into a check (concept A, chosen 2026-11-04). This is the
// light-on-dark version for the navy header and footer; /favicon.svg is the same mark on a tile.
const LOGO='<svg class="sh-mark" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="25" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="7"/><path d="M32 7a25 25 0 1 1-23.5 16.4" fill="none" stroke="#5fd3e0" stroke-width="7" stroke-linecap="round"/><path d="M21 33l8 8 15-17" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const brand=()=>'<a class="sh-brand" href="/" aria-label="'+esc(SITE.name)+' home">'+LOGO+'<span>'+esc(SITE.name).replace(/Ready$/,'<b>Ready</b>')+'</span></a>';
const ORIGIN='https://topicready.com';
// <head> tags shared by every page: icons, theme colour, manifest and the link-preview image.
// With an exam id, pages of that exam (its practice tests and guide) use /og-<id>.png when it
// exists, so a shared link previews that exam instead of the generic TopicReady card.
// LinkedIn and others read article:published_time / modified_time: the exam's site.json
// "published" date (or opts.published, e.g. an article's own date) and the build date.
function headIcons(id,opts){
  const x=id&&exam(id),own=x&&fs.existsSync(path.join(__dirname,'..','og-'+id+'.png'));
  const pub=(opts&&opts.published)||(x&&x.published)||'';
  const img=ORIGIN+(own?'/og-'+id+'.png':'/og-image.png')+'?v=5';
  const alt=own?SITE.name+': '+x.code+(x.version?' '+x.version:'')+' '+x.name+' practice tests and learning guide':SITE.name+': '+SITE.tagline;
  return ['<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    '<link rel="icon" href="/favicon-48.png" sizes="48x48" type="image/png">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    '<meta name="theme-color" content="#1B4F8A">',
    '<meta property="og:image" content="'+img+'">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:image:alt" content="'+esc(alt)+'">',
    '<meta name="twitter:image" content="'+img+'">'].concat(pub?['<meta property="article:published_time" content="'+pub+'">',
      '<meta property="article:modified_time" content="'+new Date().toISOString().slice(0,10)+'">']:[]).join('\n');
}

// Header: brand, Certifications menu (a <details>, so it opens without JavaScript; /site.js
// closes it on Escape or an outside click), Resources.
// Search-engine limits (Bing Webmaster flags a title over 70 characters and a meta description
// outside 25-160). fitTitle shortens the trailing ' - <site/guide>' part first, then the head at a
// word; fitDesc keeps whole sentences if they fill 120-160, else it cuts the text at a word with '...'
// (Bing also flags short ones: it listed pages with 61-95 characters in January 2027).
const TITLE_MAX=70,DESC_MAX=160;
function fitTitle(t){t=String(t);if(t.length<=TITLE_MAX)return t;
  const i=t.lastIndexOf(' - ');let head=i>0?t.slice(0,i):t,tail=i>0?t.slice(i+3):'';
  const tails=tail?[tail,tail.replace(/ \((Version|v)[^)]*\)/,''),tail.replace(/ Learning Guide$/,' Guide'),tail.split(' ')[0]]:[];
  for(const x of tails){const c=head+' - '+x;if(c.length<=TITLE_MAX)return c;}
  const keep=tail?' - '+tails[tails.length-1]:'',room=TITLE_MAX-keep.length;
  if(head.length>room){head=head.slice(0,room+1);head=head.slice(0,head.lastIndexOf(' ')).replace(/[,:;(-]+$/,'').trim();}
  return head+keep;}
function fitDesc(d){d=String(d).replace(/\s+/g,' ').trim();if(d.length<=DESC_MAX)return d;
  // A sentence ends at . ! or ? followed by a space, so "1.1" and "e.g." mid-sentence do not split.
  const parts=d.split(/(?<=[.!?])\s+/);let out='';
  for(const p of parts){const n=out?out+' '+p:p;if(n.length>DESC_MAX)break;out=n;}
  out=out.trim();if(out.length>=120)return out;
  let c=d.slice(0,DESC_MAX-2);c=c.slice(0,c.lastIndexOf(' ')).replace(/[,:;(]+$/,'');return c+'...';}

function siteHeader(){
  const groups=SITE.vendors.map(v=>'<div class="sh-g"><div class="sh-gt">'+esc(v.name)+'</div>'+
    (v.exams.some(x=>!x.preview)?v.exams.filter(x=>!x.preview&&(!x.supersededBy||x.list===true)).map(x=>live(x)?
      '<div class="sh-x"><a class="sh-xn" href="'+(x.learn||x.path)+'"'+forA(x)+'><b>'+esc(x.code)+'</b><span>'+esc(x.name)+(showVer(x)?' ('+esc(x.version)+')':'')+'</span></a>'+
      '<span class="sh-xl">'+(x.learn?'<a href="'+x.learn+'"'+forA(x)+'>Guide</a>':'')+'<a href="'+x.path+'">Tests</a></span></div>':
      '<div class="sh-x sh-soon"><b>'+esc(x.code)+'</b><span>'+esc(x.name)+'</span><i>Coming soon</i></div>').join(''):
      '<div class="sh-x sh-soon"><span>'+esc(v.note||'Coming soon')+'</span><i>Coming soon</i></div>')+
    (v.url&&v.exams.filter(listed).length>1?'<a class="sh-all" href="'+v.url+'">All '+esc(v.name.split(' (')[0])+' certifications &rarr;</a>':'')+'</div>').join('');
  return '<header class="sh"><div class="sh-in">'+
    brand()+
    '<nav class="sh-nav" aria-label="Site"><a class="sh-a sh-w" href="/">Home</a><details class="sh-m"><summary>Certifications</summary><div class="sh-p"><a class="sh-all sh-top" href="/">All certifications &rarr;</a>'+groups+'</div></details>'+
    '<a class="sh-a sh-rs" href="/resources/">Resources</a>'+(hasArticles()?'<a class="sh-a sh-rs" href="/articles/">Blog / Articles</a>':'')+
    // About, Privacy and Feedback live in one More menu at every width; Home joins it under 900px, Resources on phones.
    '<details class="sh-m sh-more"><summary>More</summary><div class="sh-p sh-pm"><a class="sh-mh" href="/">Home</a><a class="sh-mr" href="/resources/">Resources</a>'+(hasArticles()?'<a class="sh-mr" href="/articles/">Blog / Articles</a>':'')+'<a href="/claude/which-certification/">Compare Claude certifications</a>'+(SITE.author?'<a href="/about/">About</a>':'')+'<a href="/privacy/">Privacy</a><button type="button" data-fb>Send feedback</button><a href="/admin/" data-adm hidden>Admin</a></div></details></nav>'+
    // Filled by site.js / account.js ("Sign in", or the account menu); hidden without JavaScript.
    '<div class="sh-acct"><button type="button" class="sh-in-btn" aria-label="Sign in" hidden><svg class="sh-in-i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg><span class="sh-in-t">Sign in</span></button></div></div></header>';
}

// Tab bar for every page of one exam. active: 'learn' | 'tests' | 'resources'.
// The Practice tests tab keeps class "hp": learn.js turns it into "Back to ..." after a "Read lesson" jump.
function examTabs(id,active){
  const x=exam(id),newer=x.supersededBy&&active!=='tests'?exam(x.supersededBy):null;
  // The bar names the version wherever two versions of the exam are live (each has its own guide).
  const label=showVer(x)?x.name+' ('+x.version+')':x.name;
  // On an exam's own page, the guide and Resources tabs remember this version (forA).
  const fa=active==='tests'?forA(x):'';
  const tab=(k,href,label,cls,attr)=>'<a class="xt-t'+(cls?' '+cls:'')+(k===active?' on':'')+'" href="'+href+'"'+(attr||'')+(k===active?' aria-current="page"':'')+'>'+label+'</a>';
  return '<nav class="xt" aria-label="'+esc(x.code)+'"><div class="xt-in"><div class="xt-h"><b>'+esc(x.code)+'</b><span>'+esc(label)+'</span></div><div class="xt-ts">'+
    (x.learn?tab('learn',x.learn,'Learning guide','',fa):'')+tab('tests',(newer||x).path,'Practice tests','hp')+tab('resources',x.resources,'Resources','',fa)+'</div></div></nav>';
}

// One row per exam, grouped by vendor. vendorId limits it to one vendor (the vendor pages).
function certList(vendorId){
  const vs=SITE.vendors.filter(v=>!vendorId||v.id===vendorId);
  const all=vs.flatMap(v=>v.exams);
  const filters=all.filter(x=>!x.preview).length>6?'<div class="cl-f js-only"><input type="search" class="cl-q" placeholder="Search certifications" aria-label="Search certifications"></div>':'';
  const secs=vs.map(v=>'<section class="cl-v" data-vendor="'+v.id+'">'+(vendorId?'':'<div class="cl-vh"><h2>'+esc(v.name)+'</h2>'+
      (v.url&&v.exams.filter(listed).length>1?'<a href="'+v.url+'">All '+esc(v.name.split(' (')[0])+' certifications &rarr;</a>':'')+'</div>')+
    (v.tracks?trackCards(v):'<div class="cl-g">'+(v.exams.some(x=>!x.preview)?v.exams.filter(x=>!x.preview&&(!x.supersededBy||x.list===true)).map(x=>live(x)?
      '<div class="cert-row" data-q="'+esc((x.code+' '+x.name+' '+v.name).toLowerCase())+'">'+
       '<div class="cr-m"><div class="cr-t"><span class="cr-c">'+esc(x.code)+'</span><span class="cr-l">'+esc(x.level)+'</span>'+(showVer(x)?'<span class="cr-l">'+esc(x.version)+'</span>':'')+(x.tag?'<span class="cr-new">'+esc(x.tag)+'</span>':'')+'</div>'+
       '<h3>'+esc(x.name)+'</h3><p>'+esc(x.blurb)+'</p>'+
       '<div class="cr-f">'+(x.counts.lessons?'<span>'+x.counts.lessons+' lessons</span>':'')+'<span>'+x.counts.questions+' questions</span><span>'+x.counts.tests+' practice tests</span><span>'+x.counts.domains+' '+x.counts.dw+'s</span>'+'</div>'+(olderOf(x)&&!listed(olderOf(x))?'<p class="cr-o">Older format: <a href="'+olderOf(x).path+'">'+esc(olderOf(x).version||'previous version')+'</a></p>':'')+'</div>'+
       '<div class="cr-a">'+(x.learn?'<a class="cr-b cr-p" href="'+x.learn+'"'+forA(x)+'>Learning guide</a>':'')+'<a class="cr-b" href="'+x.path+'">Practice tests</a>'+(x.cheat?'<a class="cr-b cr-p" href="'+x.cheat+'"'+forA(x)+'>Cheat sheet</a>':'')+'</div></div>':
      '<div class="cert-row cr-soon"><div class="cr-m"><div class="cr-t"><span class="cr-c">'+esc(x.code)+'</span><span class="cr-s">Coming soon</span></div><h3>'+esc(x.name)+'</h3></div></div>').join(''):
      '<div class="cert-row cr-soon"><div class="cr-m"><div class="cr-t"><span class="cr-s">Coming soon</span></div><p>'+esc(v.note||'')+'</p></div></div>')+'</div>')+
    '</section>');
  // On the home page, vendors shown as plain grids (no track cards) sit side by side.
  let out='',run=[];
  const flush=()=>{out+=run.length>1?'<div class="cl-pair">'+run.join('')+'</div>':run.join('');run=[];};
  vs.forEach((v,i)=>{if(!vendorId&&!v.tracks)run.push(secs[i]);else{flush();out+=secs[i];}});
  flush();
  return filters+out;
}

// Track cards (site.json vendor "tracks"): one card per role (Associate, Developer, Architect),
// each listing its exams by level, with links to the guide, tests and cheat sheet.
const TRACK_ICONS={
  associate:'<path d="M10 14h28a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H24l-8 6v-6h-6a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z" class="ti-f"/><path d="M17 25l5 5 9-10"/>',
  developer:'<rect x="5" y="9" width="38" height="30" rx="4" class="ti-f"/><path d="M5 16h38"/><path d="M19 23l-5 5 5 5M29 23l5 5-5 5M26 22l-4 12"/>',
  architect:'<rect x="5" y="19" width="10" height="10" rx="2" class="ti-f"/><circle cx="37" cy="10" r="5"/><circle cx="37" cy="24" r="5" class="ti-f"/><rect x="32" y="33" width="10" height="10" rx="2"/><path d="M15 24h8M23 10v28M23 10h9M23 24h9M23 38h9"/>'
};
function trackCards(v){
  const ex=id=>v.exams.find(x=>x.id===id);
  const item=(t,x)=>{
    const title=esc(x.level);
    if(!live(x)||x.preview)return '<div class="tk-x tk-soon"><div class="tk-h"><b>'+title+'</b><span class="cr-s">Coming soon</span></div></div>';
    return '<div class="cert-row tk-x" data-q="'+esc((x.code+' '+x.name+' '+v.name+' '+t.name).toLowerCase())+'">'+
      '<div class="tk-h"><b>'+title+'</b><span class="cr-c">'+esc(x.code)+'</span>'+(x.version?'<span class="cr-l">'+esc(x.version.replace('Version ','v'))+'</span>':'')+(x.tag?'<span class="cr-new">'+esc(x.tag)+'</span>':'')+'</div>'+
      '<div class="tk-f">'+[x.counts.lessons?x.counts.lessons+' lessons':'',x.counts.questions+' questions',x.counts.tests+' tests',x.note||''].filter(Boolean).join(' &middot; ')+'</div>'+
      '<div class="tk-a">'+(x.learn?'<a class="cr-b cr-p" href="'+x.learn+'"'+forA(x)+'>Guide</a>':'')+'<a class="cr-b" href="'+x.path+'">Tests</a>'+(x.cheat?'<a class="cr-b cr-p" href="'+x.cheat+'"'+forA(x)+'>Cheat sheet</a>':'')+'</div>'+
      older(t,x)+'</div>';
  };
  // An older version still listed (CCAR-P Version 1.0 until 7 Dec) is a small line under its newer version's row.
  const older=(t,x)=>{
    const o=t.exams.map(ex).find(y=>y&&y.supersededBy===x.id&&listed(y));
    if(!o)return '';
    return '<p class="tk-o">'+esc((o.version||'Older version').replace('Version ','v'))+(o.note?' '+esc(o.note.replace(/^Until/,'until')):'')+': '+
      [o.learn?'<a href="'+o.learn+'"'+forA(o)+'>Guide</a>':'','<a href="'+o.path+'">Tests</a>'].filter(Boolean).join(' &middot; ')+'</p>';
  };
  // One slot per level (Foundations, Professional) in every card, so each level lines up across
  // the cards (CSS subgrid); a track without that level gets an empty slot.
  const levels=[...new Set(v.tracks.flatMap(t=>t.exams.map(ex).filter(Boolean).map(x=>x.level)))];
  return '<div class="tk-g" style="--tk-rows:'+(2+levels.length)+'">'+v.tracks.map(t=>'<div class="tk" id="track-'+esc(t.id)+'">'+
    '<div class="tk-t"><svg class="tk-i" viewBox="0 0 48 48" aria-hidden="true">'+(TRACK_ICONS[t.icon]||'')+'</svg>'+
    '<h3>'+esc(t.name)+'</h3></div><p class="tk-d">'+esc(t.desc)+'</p>'+
    levels.map(L=>'<div class="tk-s">'+t.exams.map(ex).filter(x=>x&&!x.supersededBy&&x.level===L).map(x=>item(t,x)).join('')+'</div>').join('')+
    '</div>').join('')+'</div>';
}

function siteFooter(){
  const certs=exams().filter(listed);
  return '<footer class="sf"><div class="sf-in">'+
    '<div class="sf-b">'+brand()+
    '<p>'+esc(SITE.tagline)+'. An independent study aid, not affiliated with or endorsed by Anthropic, AWS, Google or any other certification provider.</p></div>'+
    '<div class="sf-c"><div class="sf-h">Certifications</div>'+certs.map(x=>'<a href="'+(versioned(x)?x.path:(x.learn||x.path))+'">'+esc(x.code)+' '+esc(x.level)+(showVer(x)?' '+esc(x.version.replace('Version ','v')):'')+'</a>').join('')+'</div>'+
    '<div class="sf-c"><div class="sf-h">Site</div><a href="/">All certifications</a><a href="/resources/">Resources</a>'+(hasArticles()?'<a href="/articles/">Blog / Articles</a>':'')+(SITE.author?'<a href="/about/">About</a>':'')+(SITE.author&&SITE.author.udemy?'<a href="'+esc(SITE.author.udemy)+'" target="_blank" rel="noopener me" data-course="Udemy profile">Udemy courses</a>':'')+'<a href="/privacy/">Privacy</a><button type="button" class="sf-fb" data-fb>Send feedback</button></div>'+
    '</div></footer>';
}

// site.json articles: [{title, url, platform, date (YYYY-MM-DD), summary}], the author's own posts elsewhere.
function hasArticles(){return Array.isArray(SITE.articles)&&SITE.articles.length>0;}

// The author (site.json author): the About page and the byline on every guide page. Empty fields are left out.
// The title shown can differ per vendor: site.json author.vendorTitles {"aws": "..."} (a guide passes its exam id).
const titleFor=id=>{const a=SITE.author,x=id&&exam(id);return (x&&a.vendorTitles&&a.vendorTitles[x.vendor.id])||a.title;};
function byline(id){const a=SITE.author;if(!a)return '';
  return '<p class="byline">'+(a.photo?'<img src="'+esc(a.photo)+'" alt="" width="28" height="28">':'')+'<span>By <a href="/about/">'+esc(a.name)+'</a>'+(titleFor(id)?', '+esc(titleFor(id)):'')+'</span></p>';}
function authorLd(id){const a=SITE.author;return a?{'@type':'Person',name:a.name,url:'https://topicready.com/about/',...(titleFor(id)?{jobTitle:titleFor(id)}:{}),...((a.linkedin||a.udemy)?{sameAs:[a.linkedin,a.udemy].filter(Boolean)}:{})}:undefined;}
module.exports={fitTitle,fitDesc,previewHead,SITE,byline,authorLd,ROOT,esc,exams,exam,live,listed,siteHeader,examTabs,certList,siteFooter,headIcons,hasArticles};
