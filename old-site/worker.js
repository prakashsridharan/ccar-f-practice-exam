// The old addresses (certprep. and ccar-f.pratechlabs.com). tools/publish.js fills in the capitals.
// Everything goes straight to its final page on the new site, except /move/ (saved progress),
// robots.txt and the search engines' proof-of-ownership files.
const TO='NEW',MAP={/*MAP*/},PROOF={/*PROOF*/},STATUS=302/*STATUS*/,BUILD='BUILD';
function target(path){
  let p=path.replace(/\/{2,}/g,'/').replace(/\/index\.html$/,'/');
  const s=p.endsWith('/')?p:p+'/';
  if(Object.hasOwn(MAP,s))return MAP[s];
  if(s.startsWith('/claude/ccar-p/')||s.startsWith('/ccar-p/'))return '/claude/ccar-p-v2/';
  if(s.startsWith('/ccar-f/'))return '/claude'+p;
  return /\.[a-z0-9]{2,11}$/i.test(p)?p:s;
}
export default {
  async fetch(req,env){
    const u=new URL(req.url),p=u.pathname;
    // Cloudflare checks this folder before it makes a certificate for an address. A redirect here blocks it.
    if(p.startsWith('/.well-known/'))return env.ASSETS.fetch(req);
    if(p==='/move/')return env.ASSETS.fetch(req);
    if(p==='/robots.txt')return new Response('User-agent: *\nAllow: /\n',{headers:{'Content-Type':'text/plain; charset=utf-8'}});
    if(Object.hasOwn(PROOF,p))return new Response(PROOF[p],{headers:{'Content-Type':p.endsWith('.xml')?'text/xml; charset=utf-8':'text/html; charset=utf-8'}});
    return new Response(null,{status:STATUS,headers:{'X-Build':BUILD,Location:TO+target(p)+u.search,'Cache-Control':STATUS===301?'public, max-age=86400':'no-store'}});
  }
};
