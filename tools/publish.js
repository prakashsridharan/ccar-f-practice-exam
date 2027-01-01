// Builds what Cloudflare Pages serves. No packages needed.
//   node tools/publish.js
//   dist/      the site: tracked files only, without tools, SQL, notes and the forwarding pages,
//              plus _redirects (addresses that moved within the site) and _headers
//   dist-old/  the old addresses (certprep. and ccar-f.pratechlabs.com): _worker.js sends every
//              address to the same page on the new site; /move/ hands over saved progress
// Two Pages projects use the same build command and a different output folder.
// NEW_ORIGIN and OLD_ORIGIN (environment) replace the real addresses for a test on *.pages.dev.
// Both answer with an X-Build header (branch and commit), to see after a push which version is live.
// PERMANENT below: false = 302 (the switch can be undone), true = 301 (search engines move the ranking).
const fs=require('fs'),path=require('path'),{execSync}=require('child_process');
const PERMANENT=true;
const ROOT=path.resolve(__dirname,'..'),NEW='https://topicready.com',OLD='https://certprep.pratechlabs.com';
const org=(k,d)=>{const v=(process.env[k]||d).replace(/\/$/,'');if(!/^https?:\/\/[a-z0-9.-]+(:\d+)?$/.test(v)){console.error('publish: '+k+' is not an address: '+v);process.exit(1);}return v;};
const newO=org('NEW_ORIGIN',NEW),oldO=org('OLD_ORIGIN',OLD);
const BUILD=((process.env.CF_PAGES_BRANCH||'local')+' '+(process.env.CF_PAGES_COMMIT_SHA||'').slice(0,8)).replace(/[^\w .\/-]/g,'').trim();
const files=execSync('git ls-files -z',{cwd:ROOT,encoding:'utf8',maxBuffer:1e8}).split('\0').filter(Boolean);
const MOVED=/^(ccar-f|ccar-p|claude\/ccar-p)\//;// forwarding pages: real redirects here
const SKIP=/^(tools|supabase|old-site|\.github|\.claude)\/|^(schema\.sql|CNAME|\.gitignore|[^/]+\.md)$/;

// The forwarding pages' own targets, so the list cannot drift from them.
const map={'/ccar-f/':'/claude/ccar-f/','/ccar-p/':'/claude/ccar-p-v2/'};
for(const f of files)if(/^claude\/ccar-p\/.*index\.html$/.test(f)){
  const m=fs.readFileSync(path.join(ROOT,f),'utf8').match(/http-equiv="refresh" content="0; url=(\/[^"]+)"/);
  if(!m){console.error('publish: no target in '+f);process.exit(1);}
  map['/'+f.replace(/index\.html$/,'')]=m[1];}
for(const t of Object.values(map))if(!fs.existsSync(path.join(ROOT,t.split('#')[0],'index.html'))){console.error('publish: target page missing: '+t);process.exit(1);}

function fresh(d){fs.rmSync(path.join(ROOT,d),{recursive:true,force:true});fs.mkdirSync(path.join(ROOT,d),{recursive:true});}
fresh('dist');fresh('dist-old');
let n=0;
for(const f of files){if(SKIP.test(f)||MOVED.test(f))continue;
  const to=path.join(ROOT,'dist',f);fs.mkdirSync(path.dirname(to),{recursive:true});
  if(f==='site.js')fs.writeFileSync(to,fs.readFileSync(path.join(ROOT,f),'utf8').split(OLD).join(oldO));
  else fs.copyFileSync(path.join(ROOT,f),to);n++;}
const rows=[];for(const [a,b] of Object.entries(map))rows.push(a+' '+b+' 301',a.slice(0,-1)+' '+b+' 301');
rows.push('/claude/ccar-p/* /claude/ccar-p-v2/ 301','/ccar-f/* /claude/ccar-f/:splat 301','/ccar-p/* /claude/ccar-p-v2/ 301');
// Google asks for its proof files at the exact .html address; Pages would redirect that to the short one.
for(const f of files)if(/^google[0-9a-f]+\.html$/.test(f))rows.unshift('/'+f+' /'+f.slice(0,-5)+' 200');
fs.writeFileSync(path.join(ROOT,'dist/_redirects'),rows.join('\n')+'\n');
fs.writeFileSync(path.join(ROOT,'dist/_headers'),'/*\n  X-Content-Type-Options: nosniff\n  X-Build: '+BUILD+'\n\nhttps://:project.pages.dev/*\n  X-Robots-Tag: noindex\n\nhttps://:version.:project.pages.dev/*\n  X-Robots-Tag: noindex\n');

// The proof-of-ownership files stay on the old address: Change of Address needs it verified.
const proof={};for(const f of files)if(/^(google[0-9a-f]+\.html|BingSiteAuth\.xml)$/.test(f))proof['/'+f]=fs.readFileSync(path.join(ROOT,f),'utf8');
const worker=fs.readFileSync(path.join(ROOT,'old-site/worker.js'),'utf8').replace('{/*MAP*/}',()=>JSON.stringify(map)).replace('{/*PROOF*/}',()=>JSON.stringify(proof)).replace("'NEW'",()=>JSON.stringify(newO)).replace("'BUILD'",()=>JSON.stringify(BUILD)).replace('302/*STATUS*/',()=>PERMANENT?'301':'302');
fs.writeFileSync(path.join(ROOT,'dist-old/_worker.js'),worker);
fs.mkdirSync(path.join(ROOT,'dist-old/move'));
fs.writeFileSync(path.join(ROOT,'dist-old/move/index.html'),fs.readFileSync(path.join(ROOT,'old-site/move.html'),'utf8').split(NEW).join(newO));
console.log('publish: '+n+' files in dist, '+Object.keys(map).length+' moved addresses, old addresses answer '+(PERMANENT?301:302)+' to '+newO);
