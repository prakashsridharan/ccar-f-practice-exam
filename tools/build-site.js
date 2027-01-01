#!/usr/bin/env node
// Fill the shared site chrome into the static pages and write the site-wide Resources page.
//
//   node tools/build-site.js [content-dir]      e.g. node tools/build-site.js ../certprep-content
//
// Run it last: node tools/build.js <content> -> node tools/build-learn.js <content> <exam> (each) -> this.
//
// Static pages carry marked regions, rewritten from tools/site-nav.js on every run:
//   <!--site-icons [exam]-->...<!--/site-icons-->   (in <head>: favicons, manifest, link-preview image; an exam id picks /og-<id>.png)
//   <!--site-header-->...<!--/site-header-->
//   <!--exam-tabs <exam-id> <learn|tests|resources>-->...<!--/exam-tabs-->
//   <!--cert-list [vendor-id]-->...<!--/cert-list-->
//   <!--site-footer-->...<!--/site-footer-->
//   <!--faq-ld-->...<!--/faq-ld-->                FAQPage JSON-LD built from the page's own <section class="faq">
//   <!--exam-faq <exam-id>-->...<!--/exam-faq-->   (exam shells' crawler block: EXAM.copy.faq as
//                                                 static text plus FAQPage JSON-LD; the app renders the same list)
// Pages: index.html, every <vendor>/index.html and every live exam shell. Writes /resources/
// and its sitemap entry. Fails on an em or en dash, on a term from the content repo's
// outline.json bannedTerms (when content-dir is given; the <meta name="author"> line and the
// site's domain are exempt),
// and on a page with no site header.
'use strict';
const fs=require('fs'),path=require('path');
const N=require('./site-nav');
const {ROOT,SITE,esc}=N;
const URL_='https://topicready.com';
const EM=String.fromCharCode(0x2014),EN=String.fromCharCode(0x2013);
const contentDir=process.argv[2];
const errors=[];

const banned=new Set();
if(contentDir)for(const v of fs.readdirSync(contentDir))for(const x of N.exams()){
  const o=path.join(contentDir,v,x.id,'learn','outline.json');
  if(fs.existsSync(o))for(const t of JSON.parse(fs.readFileSync(o,'utf8')).bannedTerms||[])banned.add(t);
}

// ---- site-wide Resources page ----
const V=(fs.readFileSync(path.join(ROOT,'index.html'),'utf8').match(/site\.css\?v=([\w]+)/)||[])[1]||'1';
// The admin page's own files carry a version made from their content, so changing them does not touch every page.
const fileV=f=>require('crypto').createHash('md5').update(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/\r\n/g,'\n')).digest('hex').slice(0,8);
const liveExams=N.exams().filter(N.live);
// Site-wide link lists (site.json official/general) are keyed by vendor id and shown under a
// heading per vendor, in site.json vendor order. A plain array still renders as one list.
function resGroups(m){const li=a=>'  <ul class="res-g">\n'+a.map(g=>'    <li><a href="'+esc(g.url)+'" target="_blank" rel="noopener">'+esc(g.label)+'</a></li>').join('\n')+'\n  </ul>';
  if(!m)return '';if(Array.isArray(m))return li(m);
  return SITE.vendors.filter(v=>m[v.id]&&m[v.id].length).map(v=>'  <h3 class="res-v" style="font-size:.85rem;font-weight:700;color:#1B4F8A;margin:.9rem 0 0">'+esc(v.name)+'</h3>\n'+li(m[v.id])).join('\n');}
const resHtml=`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Certification Study Resources - ${esc(SITE.name)}</title>
<meta name="description" content="Curated official documentation and hands-on notebooks for each certification on ${esc(SITE.name)}, grouped by exam domain.">
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
<meta name="author" content="Prakash Sridharan">
<link rel="canonical" href="${URL_}/resources/">
<meta property="og:type" content="website">
<meta property="og:url" content="${URL_}/resources/">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:title" content="Study Resources - ${esc(SITE.name)}">
<meta property="og:description" content="Curated official documentation and hands-on notebooks for each certification, grouped by exam domain.">
<meta name="twitter:card" content="summary_large_image">
<!--site-icons--><!--/site-icons-->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="/hub.css?v=${V}">
<link rel="stylesheet" href="/site.css?v=${V}">
</head>
<body>
<!--site-header--><!--/site-header-->
<div class="hdr">
  <h1>Study Resources</h1>
  <div class="sub">The official documentation and hands-on notebooks behind every lesson, grouped by exam and domain.</div>
</div>
<div class="container">
  <div class="cl-vh"><h2>Official certification information</h2></div>
${resGroups(SITE.official)}
  <div class="cl-vh"><h2>By certification</h2></div>
${liveExams.filter(x=>!x.preview).map(x=>{const vs=x.version?String(x.version).replace(/^Version */,"v"):"",two=liveExams.filter(y=>!y.preview&&y.code===x.code).length>1;return `  <div class="cert-row"><div class="cr-m"><div class="cr-t"><span class="cr-c">${esc(x.code)}</span><span class="cr-l">${esc(x.level)}</span>${vs?'<span class="cr-l">'+esc(vs)+'</span>':""}</div><h3>${esc(x.name)}${x.version?" ("+esc(x.version)+")":""}</h3><p>Every documentation page the ${esc(x.code)} lessons cite, grouped by the exam's ${x.counts.domains} domains${x.vendor.id==="claude"?", plus runnable notebooks":""}.</p></div><div class="cr-a"><a class="cr-b cr-p" href="${x.resources}">${esc(x.code)}${two?" "+esc(vs):""} resources</a></div></div>`;}).join('\n')}
  <div class="cl-vh"><h2>Official documentation</h2></div>
${resGroups(SITE.general)}
  <div class="notice">
    <strong>Important Note</strong>
    <p>These are links to public documentation from the certification providers, collected as an independent study aid. ${esc(SITE.name)} is not affiliated with or endorsed by Anthropic, AWS, Google or any other certification provider.</p>
  </div>
</div>
<!--site-footer--><!--/site-footer-->
<script src="/site.js?v=${V}"></script>
</body>
</html>
`;
fs.mkdirSync(path.join(ROOT,'resources'),{recursive:true});
fs.writeFileSync(path.join(ROOT,'resources','index.html'),resHtml);

// ---- Articles (/articles/): the author's own posts on LinkedIn, Medium and elsewhere, from site.json articles ----
// Each entry: {title, url, platform, date: 'YYYY-MM-DD', summary, topic, mins, kind?, series?, part?}; a series is also a filter. Newest first. The page, its menu item,
// footer link, sitemap entry and llms.txt line exist only while the list has entries.
const ARTS=N.hasArticles()?SITE.articles.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))):[];
for(const [i,a] of ARTS.entries()){
  if(!a.title||!/^(https:\/\/|\/)/.test(a.url||''))errors.push('site.json articles['+i+']: needs a title and an https or site (/...) url');
  else if(a.url[0]==='/'&&!fs.existsSync(path.join(ROOT,a.url,'index.html')))errors.push('site.json articles['+i+']: no page at '+a.url);
  if(a.date&&!/^\d{4}-\d{2}-\d{2}$/.test(a.date))errors.push('site.json articles['+i+']: date must be YYYY-MM-DD');
}
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const isLocal=a=>a.url[0]==='/';
const platOf=a=>isLocal(a)?SITE.name:a.platform||(/linkedin\.com/.test(a.url)?'LinkedIn':/medium\.com/.test(a.url)?'Medium':'Article');
// kind: 'Article' or 'Post'; set it in site.json, or it comes from the URL (LinkedIn /pulse/ and Medium are articles).
const kindOf=a=>a.kind||(/linkedin\.com\/(posts|feed)\//.test(a.url)?'Post':'Article');
const PL=[...new Set(ARTS.map(platOf))].sort((x,y)=>(y===SITE.name)-(x===SITE.name)),PLATS=PL.length>1?PL.slice(0,-1).join(', ')+' and '+PL[PL.length-1]:PL.join('');
const EXT=[...new Set(ARTS.filter(a=>!isLocal(a)).map(platOf))].join(' and ');
const AU=SITE.author&&SITE.author.name||'Prakash Sridharan';
// Layout: every piece as a list row
// (date | title and summary | type, platform, read time), filtered by topic chips (site.json topic).
// Without JavaScript the chips stay hidden and every row shows. Styles are inline: only this page uses them.
const AR_CSS=`<style>
.ar{max-width:1080px;margin:0 auto;padding:1.5rem 1.25rem 2.5rem}
.ar-m{font:500 .7rem 'JetBrains Mono',monospace;letter-spacing:.06em;text-transform:uppercase;color:#5b6b80}
.ar-h{margin:0 0 1rem}
.ar-h h2{font-size:1.3rem;color:#1A2E45;margin:0}
.ar-t{display:flex;flex-wrap:wrap;gap:.4rem}
.ar-t button{font:600 .8rem Inter,sans-serif;color:#1A2E45;background:#fff;border:1px solid #cfd7e2;border-radius:999px;padding:.4rem .85rem;cursor:pointer}
.ar-t button:hover{border-color:#1B4F8A}
.ar-t button[aria-pressed="true"]{background:#1B4F8A;border-color:#1B4F8A;color:#fff}
.ar-l{list-style:none;margin:0;padding:0;border-top:1px solid #dce1e8}
.ar-r{position:relative;display:grid;grid-template-columns:7.5rem minmax(0,1fr) auto;gap:1.25rem;padding:1.05rem .6rem;border-bottom:1px solid #dce1e8;transition:background .15s}
.ar-r:hover{background:rgba(27,79,138,.04)}
.ar-r time{font:500 .78rem 'JetBrains Mono',monospace;color:#5b6b80;padding-top:.15rem}
.ar-r h3{font-size:1rem;line-height:1.4;margin:0 0 .3rem}
.ar-r h3 a{color:#1A2E45;text-decoration:none}.ar-r h3 a::after{content:"";position:absolute;inset:0}
.ar-r:hover h3 a{color:#1B4F8A;text-decoration:underline}
.ar-r p{font-size:.87rem;line-height:1.55;color:#4a5a6e;margin:0}
.ar-r .ar-m{text-align:right;white-space:nowrap;padding-top:.2rem}
.ar-r .ar-m span{display:block}
.ar [hidden]{display:none!important}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.ar-none{padding:1.5rem .6rem;color:#5b6b80;font-size:.9rem}
@media(max-width:620px){.ar-r{grid-template-columns:1fr;gap:.35rem}.ar-r .ar-m{text-align:left;white-space:normal;order:-1}.ar-r .ar-m span{display:inline}.ar-r .ar-m span+span::before{content:"\\00a0\\00b7\\00a0"}.ar-r time{order:-2}}
@media (prefers-reduced-motion:reduce){.ar-r{transition:none}}
</style>`;
function arBody(){
  const meta=a=>(a.series?[a.series+(a.part?' #'+a.part:'')]:[]).concat([kindOf(a),platOf(a)]).concat(a.mins?[a.mins+' min read']:[]);
  const link=(a,cls,text)=>'<a'+(cls?' class="'+cls+'"':'')+' href="'+esc(a.url)+'"'+(isLocal(a)?'':' target="_blank" rel="noopener me" data-art data-course="'+esc(platOf(a)+': '+a.title)+'"')+'>'+text+'</a>';
  const short=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d||'');return m?(+m[3])+' '+MON[m[2]-1].slice(0,3)+' '+m[1]:'';};
  // Filter order: site.json articleTopics first, then any other topic in the order it first appears.
  const used=new Set(ARTS.flatMap(a=>[a.topic,a.series]).filter(Boolean)),topics=[...new Set([...(SITE.articleTopics||[]).filter(t=>used.has(t)),...used])];
  return ''+
    '<div class="ar-h">'+(topics.length>1?'<div class="ar-t" role="group" aria-label="Filter by topic" hidden><button type="button" aria-pressed="true" data-t="">All</button>'+topics.map(t=>'<button type="button" aria-pressed="false" data-t="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div>':'')+'</div>\n'+
    '<ul class="ar-l">\n'+ARTS.map(a=>'  <li class="ar-r" data-t="'+esc(a.topic||'')+'" data-s="'+esc(a.series||'')+'"><time datetime="'+esc(a.date||'')+'">'+esc(short(a.date))+'</time>'+
      '<div><h3>'+link(a,'',esc(a.title))+'</h3>'+(a.summary?'<p>'+esc(a.summary)+'</p>':'')+'</div>'+
      '<div class="ar-m">'+meta(a).map(x=>'<span>'+esc(x)+'</span>').join('')+'</div></li>').join('\n')+'\n</ul>\n'+
    '<p class="ar-none" hidden>Nothing under this topic yet.</p>\n'+
    '<script>(function(){var g=document.querySelector(".ar-t");if(!g)return;g.hidden=false;var rows=[].slice.call(document.querySelectorAll(".ar-r")),none=document.querySelector(".ar-none");'+
    'g.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;var t=b.getAttribute("data-t"),n=0;'+
    '[].forEach.call(g.querySelectorAll("button"),function(x){x.setAttribute("aria-pressed",x===b?"true":"false");});'+
    'rows.forEach(function(r){var on=!t||r.getAttribute("data-t")===t||r.getAttribute("data-s")===t;r.hidden=!on;if(on)n++;});none.hidden=n>0;});})();</script>';
}
if(ARTS.length){
  const arLd={'@context':'https://schema.org','@type':'CollectionPage',name:'Blog / Articles',url:URL_+'/articles/',
    author:{'@type':'Person',name:AU,url:URL_+'/about/'},
    // A list of links only (2026-12-21): the posts live on LinkedIn and Medium, so typing them as
    // SocialMediaPosting/Article made Google treat this page as a discussion forum and ask for
    // forum fields (author url, full datetimes). Summary pages use ListItem with url and name.
    mainEntity:{'@type':'ItemList',itemListElement:ARTS.map((a,i)=>({'@type':'ListItem',position:i+1,
      url:isLocal(a)?URL_+a.url:a.url,name:a.title}))}};
  const arDesc='Articles by '+AU+' on AI, certifications, enterprise architecture and more, published on '+PLATS+'.';
  const arHtml=`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Blog / Articles - ${esc(SITE.name)}</title>
<meta name="description" content="${esc(arDesc)}">
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
<meta name="author" content="${esc(AU)}">
<link rel="canonical" href="${URL_}/articles/">
<meta property="og:type" content="website">
<meta property="og:url" content="${URL_}/articles/">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:title" content="Blog / Articles - ${esc(SITE.name)}">
<meta property="og:description" content="${esc(arDesc)}">
<meta name="twitter:card" content="summary_large_image">
<!--site-icons--><!--/site-icons-->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="/hub.css?v=${V}">
<link rel="stylesheet" href="/site.css?v=${V}">
${AR_CSS}
<script type="application/ld+json">${JSON.stringify(arLd)}</script>
</head>
<body>
<!--site-header--><!--/site-header-->
<div class="hdr">
  <h1>Blog / Articles</h1>
  <div class="sub">Articles and posts on AI, certifications, enterprise architecture and more, published on ${esc(PLATS)}.${EXT?' Links to '+esc(EXT)+' open in a new tab.':''}</div>
</div>
<main class="ar">
${arBody()}
</main>
<!--site-footer--><!--/site-footer-->
<script src="/site.js?v=${V}"></script>
</body>
</html>
`;
  if(arHtml.includes(EM))errors.push('articles: contains an em dash');
  fs.mkdirSync(path.join(ROOT,'articles'),{recursive:true});
  fs.writeFileSync(path.join(ROOT,'articles','index.html'),arHtml);
}

// ---- privacy policy (/privacy/): linked from the footer, the sign-in dialog, the profile page and the account menu ----
const PRIV_DATE='31 December 2026',CONTACT='contact@topicready.com';// forwarded by Cloudflare Email Routing
const privHtml=`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Privacy Policy - ${esc(SITE.name)}</title>
<meta name="description" content="What ${esc(SITE.name)} collects when you use the practice tests, guides and optional sign-in, why, where it is stored, and how to delete your account.">
<meta name="robots" content="index, follow">
<meta name="author" content="Prakash Sridharan">
<link rel="canonical" href="${URL_}/privacy/">
<!--site-icons--><!--/site-icons-->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="/hub.css?v=${V}">
<link rel="stylesheet" href="/site.css?v=${V}">
</head>
<body>
<!--site-header--><!--/site-header-->
<div class="hdr">
  <h1>Privacy Policy</h1>
  <div class="sub">Last updated ${PRIV_DATE}</div>
</div>
<div class="container legal">
  <p>${esc(SITE.name)} is a free study site for certification exams. You can use all of it without an account. This page explains what we collect, why, where it is kept, and how to remove it. Questions: <a href="mailto:${CONTACT}">${CONTACT}</a>.</p>

  <h2>Without an account</h2>
  <ul>
    <li><b>Your progress stays in your browser.</b> Practice test scores, study answers, flagged questions, your study plan and completed lessons are saved in your browser's local storage. They never leave your device unless you sign in. The site messages you have closed are remembered there too. Clearing your browser data removes them.</li>
    <li><b>Visit counts.</b> When a page opens we record the page, your browser type (user agent), the site that linked to us, any campaign tags in the link (such as utm_source) and an anonymous visitor ID. The ID is a random code made in your browser and kept in its local storage, so that one person reading ten pages counts as one visitor, not ten. A visit record holds no name, email or account, and we do not use it to identify you. If you ask for a coupon or send feedback, the same ID is stored with that request, beside your email address if you gave one. Clearing this site's data in your browser removes the ID from it. It tells us which pages and which shared posts are useful.</li>
    <li><b>Link clicks.</b> When you click a link to one of our courses on Udemy, a product on Gumroad or a post on the Blog / Articles page, we record which link it was (with any coupon in it), the page you clicked it on, your browser type and the same anonymous visitor ID. It tells us how many people use those links. If you ask for a coupon by email, see the next section. What happens on those sites is covered by their own privacy policies.</li>
    <li><b>Feedback.</b> If you send feedback with the Feedback button, we store your message, the rating and topic you choose, the address and title of the page you sent it from, your browser type and the anonymous visitor ID described above (so we can tell when two messages come from the same browser). Your email is stored only if you add it, and is used only to reply to you. We may also answer inside the site: the answer, and anything you write back, is stored with your feedback and shown only in the browser you sent it from (found by its anonymous visitor ID). Anyone else who uses that browser could read it. Only the site owner can read feedback, unless you tick &ldquo;OK to show this comment on the site&rdquo;: then the comment may be shown on the site, without your name or email.</li>
    <li><b>No advertising or tracking cookies.</b> We do not set cookies.</li>
  </ul>

  <h2>Coupons by email</h2>
  <p>Free Udemy coupons are sent by email. You do not need an account to ask for one.</p>
  <ul>
    <li><b>What we store:</b> your email address, the course you asked for, when we sent the coupon and whether you opened its link, whether you ticked the box for tips and news, the page you asked from and the anonymous visitor ID. To stop abuse we also keep a scrambled code made from your internet address for about two days.</li>
    <li><b>How it is used:</b> to send the coupon you asked for. Only if you tick the box do we also send study tips for that exam and news of our new courses. Every one of those emails has an unsubscribe link.</li>
    <li><b>Who sees it:</b> only the site owner. We do not sell your email or share it for advertising. The coupon link opens Udemy, but we do not pass your email to Udemy.</li>
  </ul>

  <h2>With an account</h2>
  <p>Signing in is optional. It keeps your progress in step across your devices.</p>
  <ul>
    <li><b>What we store:</b> your email address; if you sign in with Google, the name and profile picture address Google shares; the dates you signed up and last signed in; and your study progress (practice test attempts and scores, any unfinished test, your latest answer to each question, study mode answers, flagged questions, your exam date and study plan, completed lessons and exercise ticks).</li>
    <li><b>Who sees it:</b> only you and the site owner. The owner's list of accounts shows your email address, how you sign in, when you joined and last signed in, when your progress was last saved, how many coupons you asked for and your answer on tips and news.</li>
    <li><b>What we do not store:</b> passwords (there are none), payment details, or your Google contacts, files or any other Google data.</li>
    <li><b>How it is used:</b> to sign you in and to show your progress on any device. In future it may power features for you, such as a progress dashboard or study suggestions. We will not sell it, share it for advertising, or send you marketing email without asking first.</li>
    <li><b>Study tips and course news:</b> only if you say yes. New accounts are asked once after signing in, and anyone can turn it on or off on their profile page. We store your answer and when you gave it. Every one of those emails has an unsubscribe link.</li>
    <li><b>Signing out</b> removes your progress from that browser. It stays in your account and comes back when you sign in again.</li>
    <li><b>Sign-in emails:</b> when you ask for a sign-in link, we send one email with a link and a 6-digit code.</li>
  </ul>

  <h2>Services we use</h2>
  <ul>
    <li><b>Supabase</b> stores accounts, saved progress, visit records, link clicks, coupon requests and feedback, and runs sign-in.</li>
    <li><b>Resend</b> sends the sign-in, coupon and course emails.</li>
    <li><b>Google</b> handles "Continue with Google" if you choose it, and serves the fonts on these pages.</li>
    <li><b>Cloudflare</b> hosts the site and forwards our email. Like any web host, it keeps standard server logs.</li>
    <li><b>GitHub</b> stores our encrypted weekly backups.</li>
  </ul>
  <p>These providers may process data in countries other than yours. Each acts under its own privacy terms.</p>

  <h2>How long we keep it</h2>
  <p>Account data and saved progress are kept until you delete your account. Each visit and link click is kept as its own record, with the details listed above and no fixed end date, and is used to count visits over time. Feedback is kept while it is useful for improving the site, and you can ask for yours to be deleted. Coupon requests are kept until you ask us to delete them, so that we do not send the same email twice and can respect an unsubscribe.</p>
  <p>Once a week we make an encrypted backup of the database, so that we can bring it back after a failure. Each backup is deleted after 35 days, so data you delete can stay in a backup for up to 35 days.</p>

  <h2>Your choices</h2>
  <ul>
    <li><b>Delete your account</b> at any time: sign in, open <a href="/profile/">your profile</a> from the account menu and choose "Delete my account". This deletes your account, the progress saved to it and any coupon requests made with its email address straight away. Progress stored in your browser stays there until you clear it.</li>
    <li><b>Stop tips and news emails</b> with the unsubscribe link in any of them.</li>
    <li><b>See, correct or delete your data, or ask any question:</b> email <a href="mailto:${CONTACT}">${CONTACT}</a>.</li>
  </ul>

  <h2>Children</h2>
  <p>${esc(SITE.name)} is meant for adults preparing for professional certifications. It is not directed at children under 16, and we do not knowingly create accounts for them.</p>

  <h2>Changes</h2>
  <p>If this policy changes, we will update this page and the date at the top.</p>

  <div class="notice">
    <strong>Important Note</strong>
    <p>${esc(SITE.name)} is an independent study aid, not affiliated with or endorsed by Anthropic, AWS, Google or any other certification provider.</p>
  </div>
</div>
<!--site-footer--><!--/site-footer-->
<script src="/site.js?v=${V}"></script>
</body>
</html>
`;
fs.mkdirSync(path.join(ROOT,'privacy'),{recursive:true});
fs.writeFileSync(path.join(ROOT,'privacy','index.html'),privHtml);

// ---- Site admin (/admin/): tabs, script in /admin.js. Not in the sitemap or llms.txt, noindex.
// The More menu shows its link only to a signed-in admin (site.js); the data is protected by the
// database's is_admin() checks, not by hiding the page. Each exam also has a small #admin popup
// (every published question on one page, and the visit numbers).
const stat=(id,label,go)=>'<div class="adm-stat'+(go?' ap-go" data-go="'+go+'" role="button" tabindex="0':'')+'"><b id="'+id+'">-</b><span>'+label+'</span></div>';
const admTabs=[['overview','Overview'],['feedback','Feedback'],['messages','Messages'],['traffic','Traffic'],['coupons','Users and coupons'],['courses','Courses'],['accounts','Accounts'],['exams','Exams'],['backups','Backups'],['updates','Updates']];
const admHtml=`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Admin - ${esc(SITE.name)}</title>
<meta name="description" content="${esc(SITE.name)} site administration.">
<meta name="robots" content="noindex, nofollow">
<!--site-icons--><!--/site-icons-->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="/hub.css?v=${fileV('hub.css')}">
<link rel="stylesheet" href="/site.css?v=${V}">
</head>
<body>
<!--site-header--><!--/site-header-->
<div class="container ap">
  <h1 class="ap-h">Admin</h1>
  <div class="adm-gate" id="ap-gate"><p id="ap-gm">Checking access...</p><button type="button" class="adm-in" id="ap-in" hidden>Sign in</button></div>
  <div id="ap-body" hidden>
    <div class="ap-tabs" role="tablist">${admTabs.map(([k,l])=>'<button type="button" class="ap-tab" role="tab" data-t="'+k+'">'+l+(k==='feedback'?' <span class="ap-n" id="ap-fbn" hidden></span>':'')+'</button>').join('')}</div>
    <section class="ap-pane" data-t="overview">
      <div class="adm-stats ap-s4">${stat('ov-v_today','Visitors today (IST)','traffic')}${stat('ov-v_7d','Visitors, 7 days','traffic')}${stat('ov-v_30d','Visitors, 30 days','traffic')}${stat('ov-today','Visits today (IST)','traffic')}${stat('ov-fb','New feedback','feedback')}${stat('ov-uc_today','Course clicks today','courses')}${stat('ov-uc_clicks','Course clicks, 90 days','courses')}${stat('ov-accounts','Accounts','accounts')}${stat('ov-new_7d','New accounts, 7 days','accounts')}${stat('ov-bk','Last good backup','backups')}</div>
      <p class="adm-note">Select a number to open its tab. Visits and clicks leave out crawlers and admins.</p>
      <div id="vd" hidden><h2>Is today normal?</h2>
      <p class="vd-now" id="vd-now"></p>
      <p class="adm-note" id="vd-note"></p>
      <details class="vd-t"><summary>Show by day (last 30 days)</summary><div id="vd-tbl"></div></details></div>
    </section>
    <section class="ap-pane" data-t="feedback" hidden>
      <h2>Feedback <span class="adm-fbn" id="fb-n"></span></h2>
      <div class="adm-fbt"><button type="button" class="adm-fbf on" data-f="new">New</button><button type="button" class="adm-fbf" data-f="talk">Conversations</button><button type="button" class="adm-fbf" data-f="all">All</button><button type="button" class="adm-fbf" id="fb-csv">Download CSV</button></div>
      <div id="fb-list">Loading...</div>
    </section>
    <section class="ap-pane" data-t="messages" hidden>
      <div class="cpa-p"><h2 id="ms-h">New message</h2>
      <form id="ms-f" novalidate>
        <label class="cpa-l">Message (plain text, <span id="ms-c">0 of 240</span>) <textarea id="ms-body" rows="3" maxlength="240"></textarea></label>
        <div class="ms-g"><label class="cpa-l">Style <select id="ms-kind"><option value="info">News (blue)</option><option value="important">Important (rust)</option></select></label>
        <label class="cpa-l">Who sees it <select id="ms-aud"><option value="all">Everyone</option><option value="account">Signed-in users only</option></select></label>
        <label class="cpa-l">First day (IST) <input type="date" id="ms-from"></label>
        <label class="cpa-l">Last day (IST) <input type="date" id="ms-to"></label></div>
        <div class="ms-g"><label class="cpa-l">Link (optional) <input type="text" id="ms-url" maxlength="300" placeholder="/page/ or https://..."></label>
        <label class="cpa-l">Link text <input type="text" id="ms-link" maxlength="40" placeholder="Read more"></label></div>
        <span class="cpa-l">Preview</span><div id="ms-pv"></div>
        <div class="cpa-row" id="ms-agw" hidden><label><input type="checkbox" id="ms-again"> Show it again to people who closed it</label></div>
        <button type="submit" class="adm-in" id="ms-go">Publish</button> <button type="button" class="adm-fbf" id="ms-cancel" hidden>Cancel</button> <span class="cpa-st" id="ms-st" role="status"></span>
      </form>
      <h2>All messages</h2><div id="ms-list">Loading...</div></div>
      <p class="adm-note">The message shows in a bar under the header of every page it applies to, and waits while someone is taking a timed exam. People can close it. Messages stay on the <a href="/messages/">Site messages</a> page for 90 days after they end. The text of every message is public, including those for signed-in users.</p>
    </section>
    <section class="ap-pane" data-t="traffic" hidden>
      <h2>Visitors (people, all pages)</h2>
      <div class="adm-stats">${stat('tr-total','Total visits')}${stat('tr-today','Visits today (IST)')}${stat('tr-v_all','Unique visitors')}${stat('tr-v_today','Visitors today (IST)')}${stat('tr-v_7d','Visitors, 7 days')}${stat('tr-v_30d','Visitors, 30 days')}</div>
      <p class="adm-note" id="tr-vnote"></p>
      <h2>Crawlers (search engines and bots, not counted above)</h2>
      <div class="adm-stats">${stat('tr-crawl_total','Crawler visits')}${stat('tr-crawl_today','Today (IST)')}${stat('tr-crawl_7d','Last 7 days')}</div>
      <h2>Admin visits (your own browsers, not counted above)</h2>
      <div class="adm-stats">${stat('tr-adm_total','Admin visits')}${stat('tr-adm_today','Today (IST)')}${stat('tr-adm_7d','Last 7 days')}</div>
      <p class="adm-note">A browser counts as yours once you have signed in to the site there with an admin account. Its earlier and later visits are then left out of every number and table on this page, signed in or not. Visits from before 20 Nov 2026 carry no browser ID and cannot be separated.</p>
      <h2>Traffic sources (last 90 days)</h2>
      <div class="adm-tw" id="tr-src">Loading...</div>
      <h2>Site pages (last 90 days)</h2>
      <div class="adm-tw" id="tr-site">Loading...</div>
      <h2>Top guide pages (last 90 days)</h2>
      <div class="adm-tw" id="tr-pages">Loading...</div>
    </section>
    <section class="ap-pane" data-t="coupons" hidden>
      <script type="application/json" id="cp-exams">${JSON.stringify(liveExams.map(x=>({id:x.id,code:x.code,name:x.name})))}</script>
      <div class="adm-fbt"><button type="button" class="adm-fbf cpa-sub on" data-s="users">Registered users <span id="cpa-un"></span></button><button type="button" class="adm-fbf cpa-sub" data-s="req">Coupon requests <span id="cpa-n"></span></button><button type="button" class="adm-fbf cpa-sub" data-s="offers">Coupons</button><button type="button" class="adm-fbf cpa-sub" data-s="mail">Send email</button><button type="button" class="adm-fbf cpa-sub" data-s="set">Settings</button></div>
      <div class="cpa-p" data-s="users">
        <div class="cpa-row"><label>Find <input type="search" id="cpa-uq" placeholder="email" autocomplete="off"></label><button type="button" class="adm-fbf" id="cpa-ucsv">Download CSV</button></div>
        <div class="adm-tw" id="cpa-users">Loading...</div>
        <p class="adm-note">Everyone with an account on the site. "Never" under Last sign-in means they asked for a sign-in email but did not use it. Saved progress is the last time their progress was saved to the account. Only people with "yes" under Tips and news can be sent Email 2 or 3; "not asked" accounts are older than that question and count as no.</p>
      </div>
      <div class="cpa-p" data-s="offers" hidden>
        <div id="cpa-offers">Loading...</div>
        <p class="adm-note">The link is stored privately and only goes out by email. Last day is in US Pacific time, like Udemy. The offer leaves the site after the last day, when the limit is reached or when you turn it off. Udemy does not report how many people enrolled, so the count here is requests.</p>
      </div>
      <div class="cpa-p" data-s="req" hidden>
        <div class="adm-fbt"><button type="button" class="adm-fbf" id="cpa-csv">Download CSV</button><button type="button" class="adm-fbf" id="cpa-wait" hidden></button><span class="cpa-st" id="cpa-rst" role="status"></span></div>
        <div class="adm-tw" id="cpa-tot"></div>
        <div class="adm-tw" id="cpa-req"></div>
        <p class="adm-note"><span id="cpa-left"></span> Tips and news: "yes" means they ticked the box and the address is confirmed (they opened the emailed link, or were signed in). "unconfirmed" people have not opened the coupon yet and cannot be sent Email 2 or 3.</p>
        <form class="cpa-row" id="cpa-del"><label>Delete a person's data <input type="email" id="cpa-dele" placeholder="email"></label><button type="submit" class="adm-fbf">Delete</button></form>
      </div>
      <div class="cpa-p" data-s="mail" hidden>
        <div class="cpa-row"><label>Email <select id="cpa-kind"><option value="tips">Email 2: study tips</option><option value="course">Email 3: new course</option><option value="coupon">Email 1: coupon (sent automatically)</option></select></label><label id="cpa-cw">Course <select id="cpa-course"></select></label></div>
        <label class="cpa-l">Subject <input type="text" id="cpa-sub" maxlength="200"></label>
        <label class="cpa-l">Text <textarea id="cpa-body" rows="16" maxlength="8000"></textarea></label>
        <p class="adm-note">Blank lines make paragraphs, "- " a list, **bold**. {{code}}, {{name}} and {{until}} (Email 1) are filled in. {{button:Label}} is the link. The unsubscribe link and postal address are added automatically.</p>
        <div class="adm-fbt"><button type="button" class="adm-fbf" id="cpa-save">Save text</button><button type="button" class="adm-fbf" id="cpa-pv">Preview</button><button type="button" class="adm-fbf" id="cpa-test">Send me a test</button><span class="cpa-st" id="cpa-mst" role="status"></span></div>
        <div id="cpa-prev" hidden><p class="cpa-ps">Subject: <b id="cpa-ps"></b></p><iframe id="cpa-pf" title="Email preview" sandbox></iframe></div>
        <div id="cpa-people">
          <h2>Who gets it</h2>
          <div class="cpa-row"><label>At least <input type="number" id="cpa-days" min="0" value="3"> days since their coupon (or since they agreed)</label><button type="button" class="adm-fbf" id="cpa-none">Clear all</button></div>
          <div id="cpa-list"></div>
          <button type="button" class="adm-in" id="cpa-send" disabled>Send</button>
        </div>
      </div>
      <div class="cpa-p" data-s="set" hidden>
        <form id="cpa-set"><label class="cpa-l">Postal address (printed in Emails 2 and 3, seen by everyone who gets them) <input type="text" id="cpa-postal" maxlength="300" placeholder="PO Box ..."></label>
        <label class="cpa-l">New course link for Email 3 (with its coupon) <input type="text" id="cpa-curl" maxlength="300" placeholder="https://www.udemy.com/course/..."></label>
        <label class="cpa-l">Most emails to send per day <input type="number" id="cpa-max" min="0"></label>
        <p class="adm-note">Resend's free plan allows 100 emails a day, shared with sign-in codes. 70 leaves room for people signing in.</p>
        <button type="submit" class="adm-fbf">Save settings</button> <span class="cpa-st" id="cpa-sst" role="status"></span></form>
      </div>
    </section>
    <section class="ap-pane" data-t="courses" hidden>
      <h2>Udemy and Gumroad clicks (last 90 days)</h2>
      <div class="adm-stats">${stat('co-clicks','Clicks')}${stat('co-people','People')}${stat('co-today','Clicks today')}${stat('co-adm','Your own clicks (not counted)')}</div>
      <div class="adm-tw" id="co-tbl">Loading...</div>
      <p class="adm-note">A click is counted when it is made, not when someone enrolls. Enrollments are in Udemy's and Gumroad's own dashboards. Clicks from browsers where an admin has signed in are counted apart.</p>
    </section>
    <section class="ap-pane" data-t="accounts" hidden>
      <h2>Accounts</h2>
      <div class="adm-stats ap-s4">${stat('ac-accounts','Accounts')}${stat('ac-new_7d','New, 7 days')}${stat('ac-active_7d','Signed in, 7 days')}${stat('ac-synced','With saved progress')}</div>
    </section>
    <section class="ap-pane" data-t="exams" hidden>
      <h2>Exam admin</h2>
      ${liveExams.map(x=>'<a class="adm-ex" href="'+esc(x.path)+'#admin"><b>'+esc(x.code)+'</b><span>'+esc(x.name)+(x.version?' ('+esc(x.version)+')':'')+' admin &rarr;</span></a>').join('\n      ')}
      <p class="adm-note">Each exam has its own admin panel: browse every published question on one page, and see the visit numbers. Questions are changed in the content repo. It opens only for an admin account.</p>
    </section>
    <section class="ap-pane" data-t="backups" hidden>
      <h2>Database backups</h2>
      <p class="cpa-st" id="bk-st" role="status">Loading...</p>
      <div class="ap-scroll" id="bk-tbl"></div>
      <p class="adm-note">The database is copied and encrypted every week, early on Sunday in India. GitHub keeps each file for 35 days. <a id="bk-run" target="_blank" rel="noopener" hidden>Open the latest run on GitHub</a></p>
    </section>
    <section class="ap-pane" data-t="updates" hidden>
      <h2>Site updates</h2>
      <div class="cpa-row"><label>Find <input type="search" id="up-q" placeholder="word in the description" autocomplete="off"></label><span class="adm-fm" id="up-n" role="status"></span></div>
      <p class="cpa-st bad" id="up-err" hidden></p>
      <div class="up-list" id="up-list"></div>
      <button type="button" class="adm-fbf" id="up-more" hidden>Show more</button>
      <p class="adm-note">Every change pushed to the site, from its public GitHub history, in your local time. Select one to see it on GitHub. Changes made directly in Supabase (SQL, coupons, settings) and in the private content repo are not listed.</p>
    </section>
  </div>
</div>
<!--site-footer--><!--/site-footer-->
<script src="/site.js?v=${V}"></script>
<script src="/admin-coupons.js?v=${fileV('admin-coupons.js')}"></script>
<script src="/admin-messages.js?v=${fileV('admin-messages.js')}"></script>
<script src="/admin.js?v=${fileV('admin.js')}"></script>
</body>
</html>
`;
fs.mkdirSync(path.join(ROOT,'admin'),{recursive:true});
fs.writeFileSync(path.join(ROOT,'admin','index.html'),admHtml);

// ---- /coupon/: where the emailed coupon and unsubscribe links land (script in /coupon.js). noindex. ----
const cpnHtml=admHtml.slice(0,admHtml.indexOf('<div class="container ap">')).replace('<title>Admin - ','<title>Your coupon - ').replace(' site administration.">',' coupon and email preferences.">')+`<div class="container">
  <div class="cpn-pg" id="cpn-pg"><h2>One moment...</h2><p role="status">Checking your link.</p><a class="adm-in" hidden rel="noopener">Open</a><button type="button" class="adm-in" hidden>Unsubscribe</button><noscript><p>Please turn on JavaScript to open this link, or reply to the email and we will help.</p></noscript></div>
</div>
<!--site-footer--><!--/site-footer-->
<script src="/site.js?v=${V}"></script>
<script src="/coupon.js?v=${V}"></script>
</body>
</html>
`;
fs.mkdirSync(path.join(ROOT,'coupon'),{recursive:true});
fs.writeFileSync(path.join(ROOT,'coupon','index.html'),cpnHtml);

// ---- /messages/: site messages of the last 90 days (list in /site.js, written in /admin/). noindex. ----
const msHtml=admHtml.slice(0,admHtml.indexOf('<div class="container ap">')).replace('<title>Admin - ','<title>Site messages - ').replace(' site administration.">',' messages about changes and known problems.">')+`<div class="container ap">
  <h1 class="ap-h">Site messages</h1>
  <p class="adm-note">Changes and known problems from the last 90 days, newest first.</p>
  <div id="sm-list" role="status">Loading...</div>
  <noscript><p>Please turn on JavaScript to see the messages.</p></noscript>
</div>
<!--site-footer--><!--/site-footer-->
<script type="application/json" id="cp-exams">${JSON.stringify(liveExams.map(x=>({id:x.id,code:x.code})))}</script>
<script src="/site.js?v=${V}"></script>
</body>
</html>
`;
fs.mkdirSync(path.join(ROOT,'messages'),{recursive:true});
fs.writeFileSync(path.join(ROOT,'messages','index.html'),msHtml);

// ---- /profile/: the signed-in user's account page (logic in /account.js). noindex. ----
const pfHtml=admHtml.slice(0,admHtml.indexOf('<div class="container ap">')).replace('<title>Admin - ','<title>Your profile - ').replace(' site administration.">',' account details and email preferences.">')+`<div class="container pf" id="cp-profile">
  <h1>Your profile</h1>
  <p class="pf-wait" role="status">Loading...</p>
  <div class="pf-c pf-out" hidden><p>Sign in to see your account and email preferences. The guides and practice tests work without an account.</p><button type="button" class="adm-in pf-signin">Sign in</button></div>
  <div class="pf-in" hidden>
    <section class="pf-c"><h2>Account</h2>
      <dl><dt>Email</dt><dd data-p="email"></dd><dt>Sign-in method</dt><dd data-p="via"></dd><dt>Member since</dt><dd data-p="since"></dd></dl>
      <p class="ac-st" role="status"></p>
      <p style="margin-top:.8rem"><button type="button" class="pf-b pf-so">Sign out</button></p></section>
    <section class="pf-c"><h2>Email preferences</h2>
      <label class="pf-sw" for="pf-news"><span><b>Study tips and course news</b>Study tips and news of new courses, sent now and then. Sign-in emails and coupons you ask for are sent either way.</span><input type="checkbox" role="switch" id="pf-news" disabled></label>
      <p class="pf-st" role="status"></p></section>
    <section class="pf-c"><h2>Delete my account</h2>
      <p>This deletes your account, the progress saved to it and any coupon requests made with your email address. The progress kept in this browser stays here. It cannot be undone. See the <a href="/privacy/">privacy policy</a>.</p>
      <button type="button" class="pf-b pf-del">Delete my account</button></section>
  </div>
  <noscript><p>Please turn on JavaScript to see your profile.</p></noscript>
</div>
<!--site-footer--><!--/site-footer-->
<script src="/site.js?v=${V}"></script>
<script>(window.cpSession?window.cpSession():Promise.reject()).catch(function(){document.querySelector('.pf-wait').textContent='Your profile could not be loaded. Please try again in a few minutes.';});</script>
</body>
</html>
`;
fs.mkdirSync(path.join(ROOT,'profile'),{recursive:true});
fs.writeFileSync(path.join(ROOT,'profile','index.html'),pfHtml);

// ---- About (/about/): who writes the guides and tests (site.json author; empty fields are left out) ----
const A=SITE.author;
if(A){
  const SUM=[].concat(A&&A.summary||[]);const EDU=A.education||[];
  const ld={'@context':'https://schema.org','@type':'AboutPage',url:URL_+'/about/',name:'About '+SITE.name,
    mainEntity:Object.assign(N.authorLd(),SUM.length?{description:SUM.join(' ')}:{},EDU.length?{alumniOf:EDU.map(e=>({'@type':'EducationalOrganization',name:e.slice(e.indexOf(', ')+2)}))}:{},A.photo?{image:URL_+A.photo}:{},
      A.credentials.length?{hasCredential:A.credentials.map(c=>({'@type':'EducationalOccupationalCredential',name:c.name||c}))}:{})};
  const li=(c)=>typeof c==='string'?esc(c):(c.url?'<a href="'+esc(c.url)+'" target="_blank" rel="noopener">'+esc(c.name)+'</a>':esc(c.name))+(c.note?' <span class="ab-n">'+esc(c.note)+'</span>':'');
  // Credential badges: site.json {name, issuer, badge?, url?}. With `badge` (an image path, e.g. the issued
  // badge PNG) the image is shown; otherwise a drawn badge in the issuer's colour. `url` links a verification page.
  const BCOL={'Anthropic':'#C0522A','Amazon Web Services':'#D97706','Google Cloud':'#2E86C1'};
  const badge=(c)=>{c=typeof c==='string'?{name:c}:c;const col=BCOL[c.issuer]||'#1B4F8A';
    const art=c.badge?'<img src="'+esc(c.badge)+'" alt="'+esc(c.name)+' badge" width="112" height="112" loading="lazy">'
      :'<svg viewBox="0 0 96 96" width="96" height="96" aria-hidden="true"><path d="M48 4 86 26v44L48 92 10 70V26z" fill="'+col+'"/><path d="M48 13 78 30.5v35L48 83 18 65.5v-35z" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/><path d="m34 49 10 10 19-21" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const body=art+'<span class="ab-bi">'+esc(c.issuer||'')+'</span><span class="ab-bn">'+esc(c.name)+'</span>'+(c.url?'<span class="ab-bv">Verify</span>':'');
    return c.url?'<a class="ab-b" href="'+esc(c.url)+'" target="_blank" rel="noopener">'+body+'</a>':'<div class="ab-b">'+body+'</div>';};
  const aboutHtml=`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>About - ${esc(SITE.name)}</title>
<meta name="description" content="${esc(N.fitDesc(`${esc(SITE.name)} is written and maintained by ${esc(A.name)}${A.title?', '+esc(A.title):''}. Free guides, cheat sheets and practice tests for certification exams.`))}">
<meta name="robots" content="index, follow">
<meta name="author" content="Prakash Sridharan">
<link rel="canonical" href="${URL_}/about/">
<!--site-icons--><!--/site-icons-->
<script type="application/ld+json">${JSON.stringify(ld).split('<').join('\u003c')}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="/hub.css?v=${V}">
<link rel="stylesheet" href="/site.css?v=${V}">
</head>
<body>
<!--site-header--><!--/site-header-->
<div class="hdr">
  <h1>About ${esc(SITE.name)}</h1>
  <div class="sub">Who writes the guides and tests, and why</div>
</div>
<div class="container legal about">
  <section class="ab-card">
    ${A.photo?'<img class="ab-ph" src="'+esc(A.photo)+'" alt="'+esc(A.name)+'" width="140" height="140">':''}
    <div>
      <h2>Built by ${esc(A.name)}</h2>
      ${(A.headline||A.title)?'<p class="ab-t">'+esc(A.headline||A.title)+(A.role?' &middot; '+esc(A.role):'')+(A.experience?' &middot; '+esc(A.experience):'')+'</p>':''}
      ${SUM.map(p=>'<p>'+esc(p)+'</p>').join('')}
      ${(A.linkedin||A.udemy)?'<p class="ab-ls">'+(A.linkedin?'<a class="ab-li" href="'+esc(A.linkedin)+'" target="_blank" rel="noopener me">Connect on LinkedIn</a>':'')+(A.udemy?'<a class="ab-li ab-ud" href="'+esc(A.udemy)+'" target="_blank" rel="noopener me" data-course="Udemy profile">My courses on Udemy</a>':'')+'</p>':''}
    </div>
  </section>
  ${EDU.length?'<h2>Education</h2>\n  <p>'+EDU.map(li).join(' &middot; ')+'</p>':''}
  ${A.credentials.length?'<h2>Credentials</h2>\n  <div class="ab-bd">'+A.credentials.map(badge).join('')+'</div>':''}
  ${A.patents.length?'<h2>Patents</h2>\n  <p>Two U.S. patents granted and one application pending.</p>\n  <ul>'+A.patents.map(c=>'<li>'+li(c)+'</li>').join('')+'</ul>':''}
  <h2>Why ${esc(SITE.name)}</h2>
  <p>Good preparation for a new certification is hard to find, and much of it is paid. ${esc(SITE.name)} puts everything you need for each exam in one place, free:</p>
  <ul class="ab-why">
    <li><b>Learning guides</b>: one short lesson per exam topic, with check questions and exercises set in realistic case study companies, and search on every page.</li>
    <li><b>Glossary</b>: the key terms of each exam, checked against official documentation on a stated date.</li>
    <li><b>Cheat sheets</b>: the decision rules and key facts in a few printed pages.</li>
    <li><b>Practice tests</b>: timed, in the exam's domain proportions, with an explanation and a documentation link for every answer.</li>
    <li><b>Readiness</b>: scores by domain and a readiness estimate.</li>
    <li><b>Focused practice</b>: drill the domains you choose, retry the questions you missed or go through the ones you flagged.</li>
    <li><b>Study plan</b>: enter your exam date for a week-by-week plan of lessons and tests that ticks itself off.</li>
    <li><b>Progress on every device</b>: saved in your browser, and synced if you choose to sign in.</li>
  </ul>
  <p>Every lesson, glossary entry, cheat sheet and practice question is written and maintained by ${esc(A.name)}. The questions are original, written from the public exam guides and the providers' public documentation. They contain no real exam content.</p>
  <h2>Found a mistake?</h2>
  <p>Use the Feedback button on any page, or email <a href="mailto:${CONTACT}">${CONTACT}</a>. Corrections are made as soon as they are checked.</p>
  <div class="notice">
    <strong>Important Note</strong>
    <p>${esc(SITE.name)} is an independent study aid, not affiliated with or endorsed by Anthropic, AWS, Google or any other certification provider.</p>
  </div>
</div>
<!--site-footer--><!--/site-footer-->
<script src="/site.js?v=${V}"></script>
</body>
</html>
`;
  fs.mkdirSync(path.join(ROOT,'about'),{recursive:true});
  fs.writeFileSync(path.join(ROOT,'about','index.html'),aboutHtml);
}

// ---- Compare (/claude/which-certification/): every current Claude exam side by side ----
// Facts (items, time, pass mark, fee, format, domains and weights, our lesson/question counts) come
// from site.json and the generated exams/<id>.js, so they cannot drift from the exam pages. Only
// the "best for" and "you will be tested on" lines below are written here by hand.
const CMP_PATH='/claude/which-certification/';
const claudeV=SITE.vendors.find(v=>v.id==='claude');
const CMP_FOR={
  'ccao-f':['You use Claude at work and do not build on it: consultants, analysts, sellers, marketers, team leads and operations staff.','Prompting and checking output, choosing between chat, Projects, Artifacts, Research, connectors and Skills, designing everyday workflows, and handling data responsibly.'],
  'ccdv-f':['You build with Claude: application developers and engineers using the Messages API, the Agent SDK, Claude Code, tools and MCP.','Agents and workflows, API integration, Claude Code, prompts and context, tools and MCP, model choice and cost, evaluation and debugging, and security.'],
  'ccdv-p':['You run Claude systems in production: senior engineers, platform and reliability teams, and people who operate fleets of coding agents.','Agent orchestration, production reliability and grounding, observability, incident response, evaluation engineering, cost and latency at scale, runtime guardrails and agent fleets.'],
  'ccar-f':['You design Claude solutions: solution architects and senior engineers who make the technical design calls on agentic systems.','Agentic architecture, tool design and MCP, Claude Code configuration, prompt engineering and structured output, and context management.'],
  'ccar-p-v2':['You lead Claude projects end to end: architects who own the design, the trade-offs and the conversation with stakeholders.','Solution design, models and context engineering, integration, evaluation and optimization, governance and risk, stakeholder communication and developer enablement.']
};
function cmpBundle(id){return new Function(fs.readFileSync(path.join(ROOT,'exams',id+'.js'),'utf8')+';return EXAM;')();}
const cmpEx=(claudeV&&claudeV.tracks||[]).flatMap(t=>t.exams.map(id=>({t,x:N.exam(id)}))).filter(o=>o.x&&N.listed(o.x)&&!o.x.supersededBy&&CMP_FOR[o.x.id]).map(o=>{
  const E=cmpBundle(o.x.id),b=E.blueprint;
  return {x:o.x,t:o.t,E,b,fee:String(b.fee||'').replace(/ USD$/,''),pass:b.passScaled?b.passScaled+' of '+(b.scaledMax||1000):'',
    doms:Object.values(E.domains).map(d=>({name:d.n||d.name,w:d.weightPct,c:d.color||'#1B4F8A'}))};
});
const cmpOld=N.exams().filter(x=>x.vendor===claudeV&&x.supersededBy&&N.listed(x));
if(cmpEx.length){
  const faqAnswer=(id,q)=>{const f=(cmpBundle(id).copy.faq||[]).find(z=>z.q===q);return f?f.a:'';};
  const nm=x=>x.name.replace(/^Claude Certified /,'');
  const FAQ=[
    ['Which Claude certification should I take first?','Start from what you do with Claude. If you use it at work without building on it, take Associate - Foundations (CCAO-F). If you build with the API, the Agent SDK or Claude Code, take Developer - Foundations (CCDV-F), then Developer - Professional (CCDV-P) once you run Claude systems in production. If you design solutions and make architecture decisions, take Architect - Foundations (CCAR-F), then Architect - Professional (CCAR-P).'],
    ['What is the difference between the Developer and Architect certifications?','Developer exams test how you build and operate: writing the API calls, agents, tools and prompts, then running them reliably, cheaply and safely in production. Architect exams test design decisions: which architecture fits the problem, the trade-offs between options, and, at Professional level, evaluation, governance, risk and communication with stakeholders. Many topics overlap, so the two tracks share ground such as agents, tools, MCP and Claude Code.'],
    ['Do I need a Foundations certification before a Professional exam?','No. None of the exams has a prerequisite. The CCAR-P exam guide treats the Architect Foundations scope as assumed knowledge, and the CCDV-P guide recommends Developer Foundations (CCDV-F) as preparation, so Foundations first is the usual order.'],
    ['Who can take the exams?',faqAnswer('ccao-f','Who can take the exam?')],
    ['What changed on 7 December 2026?','Anthropic\'s exam guide 1.1 took effect for Associate Foundations, Developer Foundations and Architect Professional. This site follows guide 1.1 for all three. CCAR-P Version 1.0, which followed guide 1.0, was retired when the change took effect.'],
    ['Are the guides and practice tests free?','Yes. Every learning guide, cheat sheet and the two practice tests for each exam are free, with no sign-in needed. Signing in only saves your progress across devices.']
  ].filter(f=>f[1]);
  const ld={'@context':'https://schema.org','@type':'FAQPage',mainEntity:FAQ.map(f=>({'@type':'Question',name:f[0],acceptedAnswer:{'@type':'Answer',text:f[1]}}))};
  const ROLE=[['I use Claude at work','ccao-f'],['I build with Claude','ccdv-f'],['I design Claude solutions','ccar-f']];
  const byId=id=>cmpEx.find(o=>o.x.id===id);
  const row=(label,f)=>'<tr><th scope="row">'+label+'</th>'+cmpEx.map(o=>'<td>'+f(o)+'</td>').join('')+'</tr>';
  const cmpHtml=`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Which Claude Certification Should I Take? - ${esc(SITE.name)}</title>
<meta name="description" content="Compare all ${cmpEx.length} Claude certifications (${cmpEx.map(o=>o.x.code).join(', ')}): who each is for, items, time, pass mark, fee, domains and where to start.">
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
<meta name="author" content="Prakash Sridharan">
<link rel="canonical" href="${URL_}${CMP_PATH}">
<meta property="og:type" content="article">
<meta property="og:url" content="${URL_}${CMP_PATH}">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:title" content="Which Claude certification should I take?">
<meta property="og:description" content="Every Claude certification compared: audience, format, fee, domains and where to start.">
<meta name="twitter:card" content="summary_large_image">
<!--site-icons--><!--/site-icons-->
<script type="application/ld+json">${JSON.stringify(ld).split('<').join('\\u003c')}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="/hub.css?v=${V}">
<link rel="stylesheet" href="/site.css?v=${V}">
<style>
.cmp h2{font-size:1.25rem;margin:2rem 0 .6rem;color:var(--ac-h)}
.cmp-lead{color:var(--text-2);max-width:760px;margin-top:1.4rem}
.cmp-roles{display:grid;grid-template-columns:repeat(3,1fr);gap:.9rem;margin:1rem 0 .4rem}
.cmp-role{background:var(--surface);border:1px solid var(--border);border-radius:var(--rl);padding:1rem 1.1rem;box-shadow:var(--sh);display:flex;flex-direction:column;gap:.35rem}
.cmp-role h3{font-size:1rem;margin:0;color:var(--ac-h)}
.cmp-role p{margin:0;font-size:.9rem;color:var(--text-2)}
.cmp-path{font-family:'JetBrains Mono',monospace;font-size:.82rem;color:var(--ac);font-weight:500;margin-top:auto!important;padding-top:.3rem}
.cmp-path a{color:inherit}
.cmp-tw{overflow-x:auto;border:1px solid var(--border);border-radius:var(--rl);background:var(--surface);box-shadow:var(--sh)}
.cmp-t{border-collapse:collapse;width:100%;min-width:820px;font-size:.88rem}
.cmp-t th,.cmp-t td{padding:.6rem .7rem;border-bottom:1px solid var(--border);text-align:left;vertical-align:top}
.cmp-t thead th{background:#eef2f7;color:var(--ac-h);font-size:.85rem}
.cmp-t thead th small{display:block;font-weight:500;color:var(--text-m)}
.cmp-t tbody th{color:var(--text-2);font-weight:600;white-space:nowrap;width:120px}
.cmp-t tr:last-child th,.cmp-t tr:last-child td{border-bottom:0}
.cmp-t a{white-space:nowrap}
.cmp-doms{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:.9rem}
.cmp-d{background:var(--surface);border:1px solid var(--border);border-radius:var(--rl);padding:.9rem 1rem;box-shadow:var(--sh)}
.cmp-d h3{font-size:.95rem;margin:0 0 .5rem;color:var(--ac-h)}
.cmp-d h3 span{font-family:'JetBrains Mono',monospace;font-size:.8rem;color:var(--text-m);font-weight:500;margin-left:.3rem}
.cmp-b{display:grid;grid-template-columns:1fr 2.6rem;gap:.15rem .5rem;font-size:.8rem;color:var(--text-2);margin:.28rem 0}
.cmp-b i{grid-column:1/-1;height:6px;border-radius:3px;background:#e8ecf2;overflow:hidden;display:block}
.cmp-b i b{display:block;height:100%;border-radius:3px}
.cmp-b em{font-style:normal;text-align:right;font-family:'JetBrains Mono',monospace}
.cmp-note{font-size:.85rem;color:var(--text-m);margin:.5rem 0 0}
@media (max-width:760px){.cmp-roles{grid-template-columns:1fr}}
</style>
</head>
<body>
<!--site-header--><!--/site-header-->
<div class="hdr">
  <h1>Which Claude certification should I take?</h1>
  <div class="sub">All ${cmpEx.length} current Claude certifications side by side: who each one is for, what it tests, and where to start.</div>
</div>
<div class="container cmp">
  <p class="cmp-lead">Anthropic's certifications follow three tracks: Associate for people who use Claude at work, Developer for people who build with it, and Architect for people who design Claude solutions. Pick the track that matches your work, then start at Foundations.</p>
  <div class="cmp-roles">
${ROLE.map(([h,id])=>{const o=byId(id);if(!o)return '';const t=o.t,chain=t.exams.map(N.exam).filter(x=>x&&N.listed(x)&&!x.supersededBy);
  return '    <div class="cmp-role"><h3>'+esc(h)+'</h3><p>'+esc(t.desc)+'</p><p class="cmp-path">'+chain.map(x=>'<a href="'+x.learn+'">'+esc(x.code)+'</a>').join(' &rarr; ')+'</p></div>';}).join('\n')}
  </div>
  <p class="cmp-note">None of the exams has a prerequisite; Foundations first is the usual order.</p>

  <h2>Side by side</h2>
  <div class="cmp-tw"><table class="cmp-t">
    <thead><tr><th scope="col"></th>${cmpEx.map(o=>'<th scope="col">'+esc(o.x.code)+'<small>'+esc(nm(o.x))+'</small></th>').join('')}</tr></thead>
    <tbody>
    ${row('Best for',o=>esc(CMP_FOR[o.x.id][0]))}
    ${row('Tests you on',o=>esc(CMP_FOR[o.x.id][1]))}
    ${row('Exam guide',o=>esc((o.x.version||'').replace('Version ','')||'-'))}
    ${row('Items',o=>o.b.questionCount+' items')}
    ${row('Time',o=>Math.round(o.b.durationSec/60)+' minutes')}
    ${row('Pass mark',o=>esc(o.pass))}
    ${row('Fee',o=>esc(o.fee))}
    ${row('Format',o=>esc(o.b.format||''))}
    ${row('Domains',o=>o.doms.length+' domains')}
    ${row('Free prep here',o=>(o.x.counts.lessons?o.x.counts.lessons+' lessons, ':'')+o.x.counts.questions+' questions, '+o.x.counts.tests+' tests')}
    ${row('Start',o=>(o.x.learn?'<a href="'+o.x.learn+'">Guide</a> &middot; ':'')+'<a href="'+o.x.path+'">Tests</a>'+(o.x.cheat?' &middot; <a href="'+o.x.cheat+'">Cheat sheet</a>':''))}
    </tbody>
  </table></div>
  <p class="cmp-note">Fees and formats are from Anthropic's public exam guides and certification pages; check them there before you book.${cmpOld.length?' '+cmpOld.map(x=>esc(x.code)+' '+esc(x.version)+' stays on this site '+esc((x.note||'').replace(/^Until/,'until'))+' (<a href="'+x.path+'">tests</a>'+(x.learn?', <a href="'+x.learn+'">guide</a>':'')+').').join(' '):''}</p>

  <h2>Domains and weights</h2>
  <p class="cmp-lead">The share of exam items each domain carries, from each exam guide. The heavier the domain, the more questions you will see on it.</p>
  <div class="cmp-doms">
${cmpEx.map(o=>'    <div class="cmp-d"><h3>'+esc(o.x.code)+'<span>'+esc(nm(o.x))+'</span></h3>'+o.doms.map(d=>'<div class="cmp-b"><span>'+esc(d.name)+'</span><em>'+d.w+'%</em><i><b style="width:'+Math.min(100,d.w*3)+'%;background:'+esc(d.c)+'"></b></i></div>').join('')+'</div>').join('\n')}
  </div>

  <section class="faq">
    <h2>Questions</h2>
${FAQ.map((f,i)=>'    <details'+(i?'':' open')+'><summary>'+esc(f[0])+'</summary><p>'+esc(f[1])+'</p></details>').join('\n')}
  </section>
  <div class="notice">
    <strong>Important Note</strong>
    <p>${esc(SITE.name)} is an independent study aid, not affiliated with or endorsed by Anthropic. The practice questions are original, written from Anthropic's public exam guides; they contain no real exam content and do not guarantee a pass.</p>
  </div>
</div>
<!--site-footer--><!--/site-footer-->
<script src="/site.js?v=${V}"></script>
</body>
</html>
`;
  fs.mkdirSync(path.join(ROOT,CMP_PATH),{recursive:true});
  fs.writeFileSync(path.join(ROOT,CMP_PATH,'index.html'),cmpHtml);
}

// ---- /llms.txt (llmstxt.org format): a plain-text map of the site for AI tools ----
// Lists every listed exam with its guide, tests, cheat sheet and Resources, from site.json and the
// exam bundles, so it stays current. Written on every run; not in the sitemap (it is not a page).
{
  const L=[],abs=p=>URL_+p;
  L.push('# '+SITE.name,'');
  L.push('> Free learning guides, printable cheat sheets and timed practice tests for certification exams, covering Anthropic\'s Claude certifications (Associate, Developer and Architect), the AWS Certified AI Practitioner and the Google Cloud Certified Generative AI Leader. Written and maintained by '+(A?A.name:SITE.name)+'. An independent study aid, not affiliated with or endorsed by Anthropic, AWS, Google or any other certification provider.','');
  L.push('Each exam has a learning guide (one lesson per exam skill or task, with check questions, and exercises in most guides), a printable cheat sheet, a Resources page of official documentation, and practice tests that follow the official exam blueprint (domain weights, item count, time limit), with a rationale and a documentation link for every answer. Everything is free and works without signing in. The practice questions are original and contain no real exam content.','');
  L.push('## Start here','');
  if(cmpEx.length)L.push('- ['+'Which Claude certification should I take?]('+abs(CMP_PATH)+'): all current Claude certifications compared side by side: who each is for, items, time, pass mark, fee, format, domains and weights');
  L.push('- [All certifications]('+abs('/')+'): the home page, with every exam grouped by track');
  for(const v of SITE.vendors.filter(v=>v.url&&v.exams.some(N.listed)))L.push('- ['+v.name+' certifications]('+abs(v.url)+'): overview of the '+v.name.split(' (')[0]+' exams and where to start');
  L.push('');
  for(const v of SITE.vendors){
    const xs=v.exams.filter(N.listed);if(!xs.length)continue;
    L.push('## '+v.name+' exams','');
    for(const x of xs){
      const E=cmpBundle(x.id),b=E.blueprint,c=x.counts;
      L.push('### '+x.code+': '+x.name+(x.version?' ('+x.version+')':''),'');
      L.push(x.blurb+' Exam: '+b.questionCount+' items, '+Math.round(b.durationSec/60)+' minutes'+(b.passScaled?', pass mark '+b.passScaled+' of '+(b.scaledMax||1000):'')+(b.fee?', fee '+b.fee:'')+'.'+(x.supersededBy?' Superseded by '+N.exam(x.supersededBy).code+' '+(N.exam(x.supersededBy).version||'')+(x.note?'; listed '+x.note.replace(/^Until/,'until'):'')+'.':''),'');
      if(x.learn)L.push('- [Learning guide]('+abs(x.learn)+'): '+c.lessons+' lessons, one per exam '+(x.vendor.id==='aws'?'task statement':x.vendor.id==='google'?'subsection':E.guide||b.guide?'skill':'task')+', across '+c.domains+' '+x.counts.dw+'s');
      L.push('- [Practice tests]('+abs(x.path)+'): '+c.questions+' questions in '+c.tests+' fixed tests of '+b.questionCount+', timed exam mode and self-paced study mode');
      if(x.cheat)L.push('- [Cheat sheet]('+abs(x.cheat)+'): a printable summary of every '+x.counts.dw);
      if(x.learn&&fs.existsSync(path.join(ROOT,x.learn,'glossary','index.html'))){const gn=(fs.readFileSync(path.join(ROOT,x.learn,'glossary','index.html'),'utf8').match(/class="gl-e"/g)||[]).length;
        L.push('- [Glossary]('+abs(x.learn+'glossary/')+'): '+gn+' key terms defined in plain English, each linked to its lessons');}
      L.push('- [Resources]('+abs(x.resources)+'): official documentation for each '+x.counts.dw);
      L.push('');
    }
  }
  L.push('## Optional','');
  L.push('- [Study resources]('+abs('/resources/')+'): official certification pages and general study links');
  if(ARTS.length)L.push('- [Blog / Articles]('+abs('/articles/')+'): the author\'s posts on '+PLATS+'');
  if(A)L.push('- [About]('+abs('/about/')+'): who writes the guides and tests');
  L.push('- [Privacy]('+abs('/privacy/')+'): what the site records and why');
  const txt=L.join('\n').replace(/\n{3,}/g,'\n\n')+'\n';
  if(txt.includes(EM)||txt.includes(EN))errors.push('llms.txt: contains an em or en dash');
  fs.writeFileSync(path.join(ROOT,'llms.txt'),txt);
}

// ---- fill the marked regions ----
const pages=['index.html','404.html','resources/index.html',...(ARTS.length?['articles/index.html']:[]),'privacy/index.html','admin/index.html','coupon/index.html','messages/index.html','profile/index.html',...(SITE.author?['about/index.html']:[]),...(cmpEx.length?[CMP_PATH.slice(1)+'index.html']:[]),
  ...SITE.vendors.filter(v=>v.url).map(v=>v.url.replace(/^\//,'')+'index.html'),
  ...liveExams.map(x=>x.path.replace(/^\//,'')+'index.html')];
// The exam FAQ comes from the generated exams/<id>.js, so the crawler copy can never drift
// from what the app shows.
function examFaq(id){const f=path.join(ROOT,'exams',id+'.js');if(!fs.existsSync(f))return null;
  const EX=new Function(fs.readFileSync(f,'utf8')+';return EXAM;')(),F=EX.copy&&EX.copy.faq;if(!F||!F.length)return '';
  const ld={'@context':'https://schema.org','@type':'FAQPage',mainEntity:F.map(x=>({'@type':'Question',name:x.q,acceptedAnswer:{'@type':'Answer',text:x.a}}))};
  return '\n  <h2>'+esc(EX.code)+' exam FAQ</h2>\n'+F.map(x=>'  <h3>'+esc(x.q)+'</h3>\n  <p>'+esc(x.a)+'</p>\n').join('')+
    '  <script type="application/ld+json">'+JSON.stringify(ld).split('<').join('\\u003c')+'</script>\n  ';}
// FAQPage JSON-LD for a hand-written page (hub, vendor pages), read from the page's own
// <section class="faq"> so the structured data always matches the visible questions.
function pageFaqLd(src){const sec=(src.match(/<section class="faq">([\s\S]*?)<\/section>/)||[])[1];if(!sec)return null;
  const txt=h=>h.replace(/<[^>]+>/g,'').replace(/&rarr;/g,'\u2192').replace(/&middot;/g,'\u00b7').replace(/&nbsp;/g,' ').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
  const Q=[...sec.matchAll(/<details[^>]*>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)].map(m=>({q:txt(m[1]),a:txt(m[2])}));if(!Q.length)return null;
  const ld={'@context':'https://schema.org','@type':'FAQPage',mainEntity:Q.map(x=>({'@type':'Question',name:x.q,acceptedAnswer:{'@type':'Answer',text:x.a}}))};
  return '<script type="application/ld+json">'+JSON.stringify(ld).split('<').join('\\u003c')+'</script>';}
const RE=/<!--(site-icons|site-header|site-footer|exam-tabs|exam-faq|cert-list|faq-ld)([^>]*?)-->[\s\S]*?<!--\/\1-->/g;
for(const p of pages){
  const f=path.join(ROOT,p);
  if(!fs.existsSync(f)){errors.push(p+': missing');continue;}
  const src=fs.readFileSync(f,'utf8');
  const out=src.replace(RE,(_,kind,args)=>{
    const a=args.trim().split(/\s+/).filter(Boolean);let body='';
    if(kind==='site-icons')body='\n'+N.headIcons(a[0])+'\n';
    else if(kind==='site-header')body=N.siteHeader();
    else if(kind==='site-footer')body=N.siteFooter();
    else if(kind==='cert-list')body=N.certList(a[0]);
    else if(kind==='faq-ld'){const b=pageFaqLd(src);if(b===null){errors.push(p+': faq-ld marker but no FAQ section');return _;}body=b;}
    else if(kind==='exam-faq'){const b=examFaq(a[0]);if(b===null){errors.push(p+': exam-faq for unknown exam '+a[0]);return _;}body=b;}
    else{if(!N.exam(a[0])){errors.push(p+': exam-tabs for unknown exam '+a[0]);return _;}body=N.examTabs(a[0],a[1]);}
    return '<!--'+kind+args+'-->'+body+'<!--/'+kind+'-->';});
  if(!out.includes('<!--site-header-->'))errors.push(p+': no <!--site-header--> marker');
  // The author meta, the site's own domain, the privacy contact address and the named author
  // (site.json author: About page, footer, bylines) are the allowed mentions.
  let scan=out.replace(/<meta name="author"[^>]*>/,'').split(A?A.name:SITE.name).join('').split(A&&A.linkedin||SITE.name).join('').split(A&&A.udemy||SITE.name).join('').split('topicready.com').join('').split(CONTACT).join('');
  // The Gumroad store address and the author's own article URLs (site.json articles) carry the name too.
  for(const ok of ['prakashsridharan.gumroad.com',...ARTS.map(x=>esc(x.url))])scan=scan.split(ok).join('');
  if(scan.includes(EM)||scan.includes(EN))errors.push(p+': contains an em or en dash');
  for(const t of banned)if(new RegExp(t,'i').test(scan))errors.push(p+': contains a banned term');
  if(out!==src)fs.writeFileSync(f,out);
}

// ---- sitemap: /resources/ ----
const smf=path.join(ROOT,'sitemap.xml');
let sm=fs.readFileSync(smf,'utf8').replace(/\r\n/g,'\n');
for(const [p,pr] of [['/resources/','0.6'],...(ARTS.length?[['/articles/','0.5']]:[]),['/privacy/','0.2'],...(A?[['/about/','0.3']]:[]),...(cmpEx.length?[[CMP_PATH,'0.8']]:[])])
  if(!sm.includes('<loc>'+URL_+p+'</loc>'))
    sm=sm.replace('</urlset>','  <url>\n    <loc>'+URL_+p+'</loc>\n    <lastmod>'+new Date().toISOString().slice(0,10)+'</lastmod>\n    <changefreq>'+(pr==='0.2'?'yearly':'monthly')+'</changefreq>\n    <priority>'+pr+'</priority>\n  </url>\n</urlset>');
fs.writeFileSync(smf,sm);

if(errors.length){console.error('build-site: '+errors.length+' error(s)\n  '+errors.join('\n  '));process.exit(1);}
console.log('build-site: '+pages.length+' pages, '+liveExams.length+' live exams'+(contentDir?'':' (no content dir: banned-term check skipped)'));
