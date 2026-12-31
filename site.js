// Site chrome behaviour on every page. The header menu is a <details>, so it works without
// this file; here it closes on Escape, on an outside click and when another menu opens.
// Also: the certification search box, shown only once the list is long (tools/site-nav.js).
(function(){
  'use strict';
  document.documentElement.classList.add('js');
  var menus=[].slice.call(document.querySelectorAll('.sh-m'));
  function closeAll(except){menus.forEach(function(m){if(m!==except)m.removeAttribute('open');});}
  menus.forEach(function(m){m.addEventListener('toggle',function(){if(m.open)closeAll(m);});});
  document.addEventListener('click',function(e){if(!e.target.closest||!e.target.closest('.sh-m'))closeAll();});
  document.addEventListener('keydown',function(e){
    if(e.key!=='Escape')return;
    var open=menus.filter(function(m){return m.open;})[0];
    if(open){closeAll();var s=open.querySelector('summary');if(s)s.focus();}
  });
  // Slim title bar: once the page's blue banner (.hdr with an h1) has scrolled up under the
  // sticky header, a one-line copy of its title stays pinned below the header (and the exam
  // tabs). The banner itself never changes size, so the page cannot jump. The exam app
  // re-renders its banner, so the current one is looked up on every check.
  var mini=document.createElement('div');mini.className='hdr-mini';mini.setAttribute('aria-hidden','true');
  var inner=document.createElement('div');inner.className='hm-in';mini.appendChild(inner);document.body.appendChild(mini);
  var ticking=false;
  function check(){
    ticking=false;
    var h=document.querySelector('.hdr'),t=h&&h.querySelector('h1'),bar=document.querySelector('.xt')||document.querySelector('.sh');
    var show=!!(t&&bar&&h.getBoundingClientRect().bottom<=bar.getBoundingClientRect().bottom+1);
    if(show){var txt=t.textContent;if(inner.textContent!==txt)inner.textContent=txt;mini.style.top=bar.getBoundingClientRect().bottom+'px';}
    mini.classList.toggle('on',show);
  }
  function req(){if(!ticking){ticking=true;requestAnimationFrame(check);}}
  window.addEventListener('scroll',req,{passive:true});window.addEventListener('resize',req);
  // The exam app swaps views without scrolling events (Back/Forward, tab clicks).
  window.addEventListener('hashchange',function(){setTimeout(check,0);});
  check();

  // Visit counting for the pages that have no tracker of their own (home, vendor, Resources).
  // Exam pages (app.js, #app) and guide pages (learn.js, body[data-prefix]) count their own
  // visits, so they are skipped here. Same table, fields and utm handling as learn.js.
  if(!document.getElementById('app')&&!(document.body.hasAttribute&&document.body.hasAttribute('data-prefix'))&&window.fetch&&window.URLSearchParams)(function(){
    var U='https://vuzdypmlfpeslsfezapd.supabase.co/rest/v1/visits',
      K='sb_publishable_UdSJ0RAh3HuEkERO1b-GZg_JnLjhx31';
    if(location.hash==='#admin'||/^(localhost|127\.0\.0\.1)$/.test(location.hostname))return;// the owner checking stats, or a local preview, is not a visit
    var p=new URLSearchParams(location.search),ref='';
    try{var h=document.referrer&&new URL(document.referrer).hostname;if(h&&h!==location.hostname)ref=h.slice(0,80);}catch(e){}
    var page=location.pathname==='/'?'hub':location.pathname.replace(/^\/|\/$/g,'').slice(0,40);
    var full={page:page,ua:navigator.userAgent.substring(0,200),path:location.pathname.slice(0,200),
      src:(p.get('utm_source')||'').slice(0,40),campaign:(p.get('utm_campaign')||'').slice(0,60),ref:ref,vid:cpVid()};
    var tags=[];p.forEach(function(v,k){if(k.indexOf('utm_')===0)tags.push(k);});
    if(tags.length){tags.forEach(function(k){p.delete(k);});var s=p.toString();
      try{history.replaceState(history.state,'',location.pathname+(s?'?'+s:'')+location.hash);}catch(e){}}
    fetch(U,{method:'POST',headers:{apikey:K,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(full)}).catch(function(){});
    // Anonymous visitor ID, same as app.js and learn.js ('cp-vid'): random, this browser only.
    function cpVid(){try{var v=localStorage.getItem('cp-vid');if(!v||!/^[0-9a-f]{24}$/.test(v)){var a=new Uint8Array(12),i;if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(a);else for(i=0;i<12;i++)a[i]=Math.random()*256|0;v='';for(i=0;i<12;i++)v+=(a[i]<16?'0':'')+a[i].toString(16);localStorage.setItem('cp-vid',v);}return v;}catch(e){return '';}}
  })();

  // Udemy and Gumroad clicks (schema.sql section 7, table outbound_clicks): one row per click on any
  // link to udemy.com or gumroad.com, on any page, and on /articles/ links (data-art). Stores the course (the link's <b> label, else the course slug
  // from the URL), the coupon code, the page it was clicked on and the same anonymous visitor ID
  // as visits. Fire-and-forget with keepalive, so the link opens without waiting.
  if(window.fetch&&!/^(localhost|127\.0\.0\.1)$/.test(location.hostname))(function(){
    var U='https://vuzdypmlfpeslsfezapd.supabase.co/rest/v1/outbound_clicks',
      K='sb_publishable_UdSJ0RAh3HuEkERO1b-GZg_JnLjhx31';
    function vid(){try{var v=localStorage.getItem('cp-vid');return v&&/^[0-9a-f]{24}$/.test(v)?v:'';}catch(e){return '';}}
    function hit(e){
      if(e.type==='auxclick'&&e.button!==1)return;// middle-click opens a tab; right-click does not count
      var a=e.target&&e.target.closest&&e.target.closest('a[href*="udemy.com"],a[href*="gumroad.com"],a[data-art]');if(!a)return;
      if(a.hasAttribute('data-cpn'))return;// opens the coupon popup, not Udemy
      var u;try{u=new URL(a.href);}catch(x){return;}
      var b=a.querySelector('b'),slug=(u.pathname.match(/\/(?:course|l)\/([^\/]+)/)||[])[1]||u.pathname;
      var body={target:((a.getAttribute('data-course')||(b&&b.textContent)||slug)+'').trim().slice(0,60),
        coupon:(u.searchParams.get('couponCode')||'').slice(0,60),url:(u.hostname+u.pathname).slice(0,300),
        path:location.pathname.slice(0,200),vid:vid(),ua:navigator.userAgent.substring(0,200)};
      try{fetch(U,{method:'POST',keepalive:true,headers:{apikey:K,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(body)}).catch(function(){});}catch(x){}
    }
    document.addEventListener('click',hit,true);document.addEventListener('auxclick',hit,true);
  })();

  // Free Udemy coupons by email (schema.sql section 8). window.cpOffers() resolves to {examId: 'YYYY-MM-DD'},
  // the courses with a live offer and its last day (never the link). An a[data-coupon="<examId>"] links
  // to the plain course page; with a live offer it opens the popup (/coupon.js) instead.
  (function(){
    var K='sb_publishable_UdSJ0RAh3HuEkERO1b-GZg_JnLjhx31',
      me=document.querySelector('script[src*="/site.js"]'),v=(String(me&&me.getAttribute('src')||'').split('?v=')[1]||''),p=null,loading=false;
    window.cpOffers=function(){return p||(p=window.fetch?fetch('https://vuzdypmlfpeslsfezapd.supabase.co/rest/v1/rpc/coupon_live',{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:'{}'})
      .then(function(r){return r.ok?r.json():[];}).then(function(l){var m={};(Array.isArray(l)?l:[]).forEach(function(o){m[o.course]=o.until;});return m;}).catch(function(){return {};}):Promise.resolve({}));};
    window.cpDay=function(d){return new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});};
    // Marks a link as live: the popup opens and the click is not counted as a visit to Udemy.
    window.cpCoupon=function(a,until,code){a.setAttribute('data-cpn',until);a.setAttribute('data-code',code);a.setAttribute('aria-haspopup','dialog');};
    document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[data-cpn]');if(!a)return;
      e.preventDefault();if(loading)return;
      var o={id:a.getAttribute('data-coupon'),code:a.getAttribute('data-code'),until:window.cpDay(a.getAttribute('data-cpn'))};
      if(window.CPCoupon){window.CPCoupon.open(o);return;}
      loading=true;var s=document.createElement('script');s.src='/coupon.js?v='+v;
      s.onload=function(){loading=false;if(window.CPCoupon)window.CPCoupon.open(o);};s.onerror=function(){loading=false;location.href=a.href;};document.head.appendChild(s);});
    var rows=document.querySelectorAll('.promo-b[data-coupon]');
    if(rows.length)window.cpOffers().then(function(m){var n=0;
      rows.forEach(function(a){var u=m[a.getAttribute('data-coupon')];if(!u)return;n++;var b=a.querySelector('b');
        window.cpCoupon(a,u,b.textContent);b.nextSibling.nodeValue=' until '+window.cpDay(u);a.querySelector('i').textContent='Free \u2192';});
      if(n)document.querySelectorAll('[data-cpn-t]').forEach(function(x){x.textContent=x.getAttribute('data-cpn-t');});});
  })();

  // Account (header "Sign in"): account.js and the sign-in library load only when they are
  // needed: a saved session, a return from Google or an email link (?code=, error=), or a click.
  // window.cpSync(key) is how app.js and learn.js report a saved change; it is a no-op until an
  // account is signed in, and account.js reads the browser's copy at its first sync anyway.
  (function(){
    var box=document.querySelector('.sh-acct'),btn=box&&box.querySelector('.sh-in-btn');
    window.cpSync=function(k){if(window.CPAccount)window.CPAccount.changed(k);};
    var me=document.querySelector('script[src*="/site.js"]'),v=(String(me&&me.getAttribute('src')||'').split('?v=')[1]||''),loading=null;
    function load(){
      if(window.CPAccount)return Promise.resolve();
      return loading||(loading=new Promise(function(res,rej){var s=document.createElement('script');s.src='/account.js?v='+v;
        s.onload=res;s.onerror=function(){loading=null;rej();};document.head.appendChild(s);}));
    }
    // For the admin panels: is the signed-in account an admin (see CPAccount.admin), and open sign-in.
    window.cpAdmin=function(){return load().then(function(){return window.CPAccount.admin();});};
    window.cpSession=function(){return load().then(function(){return window.CPAccount.session();});};
    window.cpSignIn=function(){load().then(function(){window.CPAccount.click();}).catch(function(){});};
    // Private preview (site.json "preview", see tools/site-nav.js previewHead): the page starts hidden
    // and is shown only to a signed-in admin; anyone else sees a cover with a Sign in button.
    // This is a client-side gate for unlisted pages, not access control: the files are public.
    if(document.querySelector('meta[name="cp-preview"]')){
      var cover=function(msg,signin){
        var d=document.getElementById('cp-pvg');
        if(!d){d=document.createElement('div');d.id='cp-pvg';
          d.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#f4f7fb;display:flex;align-items:center;justify-content:center;padding:24px;font:16px Inter,system-ui,sans-serif;color:#1A2E45;text-align:center';
          document.body.appendChild(d);}
        d.innerHTML='<div style="max-width:440px"><h1 style="font-size:1.4rem;margin:0 0 .6rem">Private preview</h1><p style="margin:0 0 1.1rem;line-height:1.5">'+msg+'</p>'+
          (signin?'<p><button type="button" id="cp-pvb" style="font:600 15px Inter,system-ui,sans-serif;background:#1B4F8A;color:#fff;border:0;border-radius:8px;padding:10px 22px;cursor:pointer">Sign in</button></p>':'')+
          '<p style="margin-top:1rem"><a href="/" style="color:#1B4F8A">Back to TopicReady</a></p></div>';
        var b=document.getElementById('cp-pvb');if(b)b.onclick=function(){window.cpSignIn();};
        var st=document.getElementById('cp-pv');if(st)st.remove();};
      var gate=function(){window.cpAdmin().then(function(a){
          if(a.state==='admin'){var g=document.getElementById('cp-pvg');if(g)g.remove();var st=document.getElementById('cp-pv');if(st)st.remove();}
          else cover(a.state==='signin'?'This page is not published yet. Sign in with an admin account to view it.':'This page is not published yet.',a.state==='signin');
        }).catch(function(){cover('This page is not published yet.',false);});};
      gate();window.addEventListener('cp-auth',gate);
    }
    if(!btn)return;
    btn.hidden=false;
    btn.addEventListener('click',function(){load().then(function(){window.CPAccount.click();}).catch(function(){});});
    var has=false;try{has=!!localStorage.getItem('sb-vuzdypmlfpeslsfezapd-auth-token');}catch(e){}
    if(has||/[?&](code|error_description)=/.test(location.search)||/error_description=/.test(location.hash))
      load().then(function(){window.CPAccount.init();}).catch(function(){});
    // The More menu's Admin link (/admin/) shows only for a signed-in admin. Checked once per tab
    // (sessionStorage) and again on sign-in or sign-out. Hiding it is convenience, not protection.
    var links=document.querySelectorAll('[data-adm]');
    function admLink(){if(!links.length)return;var c=null;try{c=sessionStorage.getItem('cp-adm');}catch(e){}
      var show=function(on){links.forEach(function(l){l.hidden=!on;});};
      if(c!==null){show(c==='1');return;}
      window.cpAdmin().then(function(a){var on=a.state==='admin';show(on);if(a.state!=='error')try{sessionStorage.setItem('cp-adm',on?'1':'0');}catch(e){}}).catch(function(){});}
    if(has)admLink();
    // cp-auth also fires when a saved session is restored, so the cache is dropped only on sign-out.
    window.addEventListener('cp-auth',function(){if(document.documentElement.hasAttribute('data-cp-in')){admLink();return;}
      try{sessionStorage.removeItem('cp-adm');}catch(e){}links.forEach(function(l){l.hidden=true;});});
  })();

  // Feedback (every page): a small fixed button, plus any [data-fb] element such as the footer's
  // "Send feedback". /feedback.js (the form) loads on the first click only. Optional data-fb-rating,
  // data-fb-cat, data-fb-about and data-fb-hint preset the form (the results screen's "Was this helpful?").
  (function(){
    var me=document.querySelector('script[src*="/site.js"]'),v=(String(me&&me.getAttribute('src')||'').split('?v=')[1]||''),loading=null;
    var unread=false;
    // o presets the form; 'thread' opens the conversations instead.
    function run(o){if(o==='thread')window.CPFeedback.thread();else window.CPFeedback.open(o);}
    function open(o){
      if(window.CPFeedback){run(o);return;}
      if(loading)return;
      loading=true;var s=document.createElement('script');s.src='/feedback.js?v='+v;
      s.onload=function(){loading=null;if(window.CPFeedback)run(o);};
      s.onerror=function(){loading=null;location.href='mailto:contact@topicready.com?subject='+encodeURIComponent('TopicReady feedback: '+location.pathname);};
      document.head.appendChild(s);
    }
    var b=document.createElement('button');b.type='button';b.className='fb-tab';b.setAttribute('aria-label','Send feedback');
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z"/></svg><span>Feedback</span>';
    b.addEventListener('click',function(){open(unread?'thread':undefined);});document.body.appendChild(b);
    // An answer to feedback sent from this browser (schema.sql section 11) turns the button into
    // "You have a reply". Only browsers that have sent feedback ('cp-fb-at') ask.
    function mark(n){unread=n>0;b.classList.toggle('on',unread);b.querySelector('span').textContent=unread?'You have a reply':'Feedback';b.setAttribute('aria-label',unread?'You have a reply to your feedback':'Send feedback');}
    window.cpFbRead=function(){mark(0);};
    (function(){var id='',sent=0;try{id=localStorage.getItem('cp-vid')||'';sent=+localStorage.getItem('cp-fb-at')||0;}catch(e){}
      if(!sent||!/^[0-9a-f]{24}$/.test(id)||!window.fetch)return;
      var K='sb_publishable_UdSJ0RAh3HuEkERO1b-GZg_JnLjhx31';
      fetch('https://vuzdypmlfpeslsfezapd.supabase.co/rest/v1/rpc/feedback_unread',{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({p_vid:id})})
        .then(function(r){return r.ok?r.json():0;}).then(function(n){if(+n>0)mark(+n);}).catch(function(){});})();
    document.addEventListener('click',function(e){var t=e.target&&e.target.closest&&e.target.closest('[data-fb]');if(t){e.preventDefault();closeAll();var d=t.dataset||{};open({rating:d.fbRating,cat:d.fbCat,about:d.fbAbout,quick:!!d.fbRating,placeholder:d.fbHint});}});
  })();

  // Site messages (schema.sql section 14, written in /admin/ > Messages): one bar under the header,
  // Important before Info, then the newest. Closing it is remembered here ('cp-msg-x'); the list is kept
  // for 10 minutes ('cp-msg') and asked for again while a page stays open. The exam app sets
  // html[data-view], and site.css hides the bar while a timed exam is on screen. Without an answer from
  // the database nothing is shown. /messages/ (#sm-list) and the footer link show the last 90 days.
  (function(){
    var KEEP=6e5,list=[],shut=false,bar=null,head=document.querySelector('.sh');
    function get(k){try{return JSON.parse(localStorage.getItem(k))||{};}catch(e){return {};}}
    function put(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
    function link(m){var u;if(!m.url||!/^(\/|https:\/\/)/.test(m.url))return null;
      try{u=new URL(m.url,location.origin);}catch(e){return null;}
      if(m.url.charAt(0)==='/'&&u.origin!==location.origin)return null;
      var a=document.createElement('a');a.href=u.href;a.textContent=m.link||'Read more';if(u.origin!==location.origin){a.target='_blank';a.rel='noopener';}return a;}
    // Also used for the preview in /admin/. All text goes in through textContent.
    window.cpMsgBar=function(m,close){var d=document.createElement('div'),i=document.createElement('div'),p=document.createElement('p'),b=document.createElement('b'),a=link(m);
      d.className='sm-bar'+(m.kind==='important'?' sm-imp':'');i.className='sm-in';b.textContent=m.kind==='important'?'Important':'News';
      p.appendChild(b);p.appendChild(document.createTextNode(' '+m.body+' '));if(a)p.appendChild(a);i.appendChild(p);
      if(close){var x=document.createElement('button');x.type='button';x.className='sm-x';x.setAttribute('aria-label','Close this message');x.textContent='\u00d7';x.addEventListener('click',close);i.appendChild(x);}
      d.appendChild(i);return d;};
    function forMe(m){return m.aud==='all'||(m.aud==='account'?document.documentElement.hasAttribute('data-cp-in'):location.pathname.split('/').indexOf(m.aud)>0);}
    function draw(){
      var x=get('cp-msg-x'),m=shut?null:list.filter(function(m){return m.live&&forMe(m)&&!(x[m.id]>=m.rev);}).sort(function(a,b){return (b.kind==='important')-(a.kind==='important')||b.id-a.id;})[0];
      var k=m?m.id+'.'+m.rev:'';if(bar&&bar._k===k)return;
      if(bar){bar.remove();bar=null;}
      if(m&&head){bar=window.cpMsgBar(m,function(){var s=get('cp-msg-x'),n={};list.forEach(function(o){if(s[o.id])n[o.id]=s[o.id];});n[m.id]=m.rev;put('cp-msg-x',n);shut=true;draw();});
        bar._k=k;bar.setAttribute('role','region');bar.setAttribute('aria-label','Site message');head.insertAdjacentElement('afterend',bar);}
    }
    function day(s){return new Date(s+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});}
    function page(ok){
      var c=document.querySelectorAll('.sf-c')[1],box=document.getElementById('sm-list');
      if(list.length&&c&&!c.querySelector('[href="/messages/"]')){var f=document.createElement('a');f.href='/messages/';f.textContent='Site messages';c.insertBefore(f,c.querySelector('.sf-fb'));}
      if(!box)return;box.textContent=list.length?'':ok?'No messages in the last 90 days.':'The messages could not be loaded right now. Please try again later.';
      var ex=JSON.parse(document.getElementById('cp-exams').textContent);
      list.forEach(function(m){var d=document.createElement('article'),h=document.createElement('p'),p=document.createElement('p'),a=link(m),e=ex.filter(function(x){return x.id===m.aud;})[0];
        d.className='sm-i'+(m.kind==='important'?' sm-imp':'');h.className='sm-d';
        h.textContent=day(m.from)+(m.live?' · Current':m.to!==m.from?' to '+day(m.to):'')+' · '+(m.kind==='important'?'Important':'News')+(e?' · '+e.code:m.aud==='account'?' · For signed-in users':'');
        p.textContent=m.body+' ';if(a)p.appendChild(a);d.appendChild(h);d.appendChild(p);box.appendChild(d);});}
    function load(){var c=get('cp-msg'),age=Date.now()-c.t;
      if(Array.isArray(c.l)&&age>=0&&age<KEEP-5000){list=c.l;draw();page(true);return;}
      if(!window.fetch)return;
      fetch('https://vuzdypmlfpeslsfezapd.supabase.co/rest/v1/rpc/site_messages_list',{method:'POST',headers:{apikey:'sb_publishable_UdSJ0RAh3HuEkERO1b-GZg_JnLjhx31','Content-Type':'application/json'},body:'{}'})
        .then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(l){if(!Array.isArray(l))throw 0;list=l;put('cp-msg',{t:Date.now(),l:l});draw();page(true);}).catch(function(){page(false);});}
    load();window.addEventListener('cp-auth',draw);
    setInterval(function(){if(document.visibilityState==='visible')load();},KEEP);
    document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')load();});
  })();

  // CertPrep became TopicReady (January 2027). Browsers keep saved progress per address, so this bar offers
  // to fetch it: the click opens /move/ on the old address, which posts the saved keys back to this window.
  // Merged by the same rules as account sync (/progress.js). Shown to signed-out readers until used or closed,
  // and until UNTIL. 'cp-moved' remembers it.
  (function(){
    var OLD='https://certprep.pratechlabs.com',UNTIL='2027-07-01',KEY=/^[a-z0-9-]{2,40}-(progress|learn)$/,head=document.querySelector('.sh'),bar=null,win=null,timer=0;
    function get(k){try{return localStorage.getItem(k);}catch(e){return null;}}
    function off(){try{localStorage.setItem('cp-moved','1');}catch(e){}if(bar)bar.remove();bar=null;}
    if(!head||get('cp-moved')||new Date().toISOString()>=UNTIL||location.origin===OLD)return;
    bar=document.createElement('div');bar.className='sm-bar mv-bar';bar.setAttribute('role','region');bar.setAttribute('aria-label','Move your progress');
    bar.innerHTML='<div class="sm-in"><p><b>CertPrep is now TopicReady.</b> <span role="status">Studied here before?</span> <button type="button" class="mv-go">Bring my progress</button></p><button type="button" class="sm-x" aria-label="Close this message">\u00d7</button></div>';
    var say=bar.querySelector('span'),go=bar.querySelector('.mv-go');
    function done(t){clearTimeout(timer);go.disabled=false;say.textContent=t;}
    function take(keys){
      // Progress that belongs to another account stays out; the account's own copy comes with sign-in.
      var mine=get('cp-owner'),theirs=keys['cp-owner'],n=0,bad=0,skip=mine&&theirs&&mine!==theirs;
      if(!skip)Object.keys(keys).forEach(function(k){if(!KEY.test(k)||typeof keys[k]!=='string')return;
        try{var r=JSON.parse(keys[k]),l=JSON.parse(get(k)||'null');if(!r||r.v!==1)return;
          localStorage.setItem(k,JSON.stringify(window.CPProgress.merge(k,l,r)));n++;}catch(e){bad++;}});
      try{if(n&&!mine&&/^[0-9a-f-]{36}$/i.test(theirs||''))localStorage.setItem('cp-owner',theirs);
        if(/^[0-9a-f]{24}$/.test(keys['cp-vid']||''))localStorage.setItem('cp-vid',keys['cp-vid']);
        if(/^[\w:.-]{1,40}$/.test(keys['cp-fb-at']||''))localStorage.setItem('cp-fb-at',keys['cp-fb-at']);}catch(e){}
      if(bad){done('Some of your progress could not be saved in this browser.');return;}
      if(!n){done('No saved progress was found in this browser. If you had an account, sign in to get it back.');return;}
      done('Your progress is here.');go.remove();try{localStorage.setItem('cp-moved','1');}catch(e){}
      setTimeout(function(){location.reload();},1200);}
    window.addEventListener('message',function(e){
      if(e.origin!==OLD||!win||e.source!==win||!e.data||e.data.cpMove!==1||!e.data.keys)return;
      var keys=e.data.keys;try{win.close();}catch(x){}win=null;
      if(window.CPProgress){take(keys);return;}
      var s=document.createElement('script');s.src='/progress.js';s.onload=function(){take(keys);};s.onerror=function(){done('That did not work. Please try again.');};document.head.appendChild(s);});
    go.addEventListener('click',function(){
      win=window.open(OLD+'/move/','cp-move','width=480,height=360');
      if(!win){done('Your browser blocked the window. Allow pop-ups for this site, or open it in Chrome or Safari, then try again.');return;}
      go.disabled=true;say.textContent='Moving your progress...';
      timer=setTimeout(function(){win=null;done('That took too long. Please try again.');},15000);});
    bar.querySelector('.sm-x').addEventListener('click',off);
    function show(){var hide=document.documentElement.hasAttribute('data-cp-in');if(bar)bar.hidden=hide;}
    show();window.addEventListener('cp-auth',show);head.insertAdjacentElement('afterend',bar);
  })();

  // A guide shared by two versions (CCAR-P v1 and v2): remember which version the reader is
  // using, so the guide's practice-test links go back to it (learn.js reads 'cp-for:<guide>').
  // Saved when a version's exam page opens (its tab bar carries data-for) and when a link with
  // data-for is followed from a menu or a certification card.
  function setFor(a){var v=(a&&a.getAttribute('data-for')||'').split(' ');if(v[1])try{localStorage.setItem('cp-for:'+v[0],v[1]);}catch(e){}}
  setFor(document.querySelector('.xt a[data-for]'));
  ['click','auxclick'].forEach(function(t){document.addEventListener(t,function(e){setFor(e.target&&e.target.closest&&e.target.closest('a[data-for]'));});});

  var q=document.querySelector('.cl-q');
  if(q)q.addEventListener('input',function(){
    var t=q.value.trim().toLowerCase();
    document.querySelectorAll('.cert-row[data-q]').forEach(function(r){r.hidden=!!t&&r.getAttribute('data-q').indexOf(t)<0;});
  });
})();
