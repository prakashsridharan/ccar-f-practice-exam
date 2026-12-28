// Learning-guide pages: Mark complete, progress counts and ticks, mobile sidebar.
// Progress lives in localStorage['<prefix>-learn'] = {v:1, done:{'1.3':isoDate}}, separate
// from the exam engine's '<prefix>-progress'. Every storage access is guarded: pages must
// work (just without progress) when storage is blocked.
(function(){
  'use strict';
  var root=document.documentElement;root.classList.add('js');
  var body=document.body,key=(body.getAttribute('data-prefix')||'learn')+'-learn';
  function load(){try{var p=JSON.parse(localStorage.getItem(key)||'null');if(p&&p.v===1&&p.done)return p;}catch(e){}return{v:1,done:{}};}
  function save(p){try{localStorage.setItem(key,JSON.stringify(p));}catch(e){}if(window.cpSync)window.cpSync(key);}
  var P=load();

  // Diagrams: an "Enlarge" button (and a tap on the picture) opens a full-screen copy at a readable
  // size; it scrolls sideways on phones. Close with the button, Escape or Back.
  document.querySelectorAll('.fig').forEach(function(fig){
    var svg=fig.querySelector('svg');if(!svg)return;
    var b=document.createElement('button');b.type='button';b.className='fz-b';b.textContent='\u2922 Enlarge diagram';
    (fig.querySelector('figcaption')||svg).insertAdjacentElement('afterend',b);
    function open(){
      var ov=document.createElement('div'),x=document.createElement('button'),h=document.createElement('span'),c=svg.cloneNode(true);
      var vb=(svg.getAttribute('viewBox')||'').split(/[ ,]+/),w=+vb[2]||svg.getBoundingClientRect().width;
      c.style.width=Math.max(w*1.5,Math.min(window.innerWidth-32,w*2.2))+'px';
      ov.className='fz';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label',svg.getAttribute('aria-label')||'Diagram');
      x.type='button';x.className='fz-x';x.textContent='Close \u00d7';h.className='fz-h';h.textContent=window.innerWidth<700?'Scroll or pinch to see it all':'';
      ov.appendChild(h);ov.appendChild(x);ov.appendChild(c);document.body.appendChild(ov);document.body.classList.add('fz-on');
      try{history.pushState({fz:1},'');}catch(e){}
      function close(back){if(!ov.parentNode)return;ov.remove();document.body.classList.remove('fz-on');document.removeEventListener('keydown',key);window.removeEventListener('popstate',pop);if(back)try{history.back();}catch(e){}b.focus();}
      function key(e){if(e.key==='Escape')close(true);}function pop(){close(false);}
      x.onclick=function(){close(true);};document.addEventListener('keydown',key);window.addEventListener('popstate',pop);x.focus();
    }
    b.addEventListener('click',open);svg.addEventListener('click',open);
  });

  function paint(){
    var done=P.done,all=0;
    document.querySelectorAll('[data-l]').forEach(function(el){el.classList.toggle('done',!!done[el.getAttribute('data-l')]);});
    var counts={};
    Object.keys(done).forEach(function(id){var d='d'+id.split('.')[0];counts[d]=(counts[d]||0)+1;all++;});
    counts.all=all;
    document.querySelectorAll('[data-prog]').forEach(function(el){
      var k=el.getAttribute('data-prog'),n=Math.min(counts[k]||0,+el.getAttribute('data-total'));
      el.textContent=n+' of '+el.getAttribute('data-total')+(k==='all'?'':' complete');
    });
    document.querySelectorAll('[data-bar]').forEach(function(el){
      var t=document.querySelector('[data-prog="'+el.getAttribute('data-bar')+'"]');
      var tot=t?+t.getAttribute('data-total'):1;el.style.width=Math.round(100*(counts[el.getAttribute('data-bar')]||0)/tot)+'%';
    });
    // Guide overview: "Start with lesson 1.1" becomes "Continue with" the first lesson not yet done.
    var sb=document.querySelector('[data-start]');
    if(sb&&all){var nx=null;document.querySelectorAll('li[data-l]').forEach(function(li){if(!nx&&!done[li.getAttribute('data-l')]&&li.querySelector('a'))nx=li;});
      if(nx){var a=nx.querySelector('a'),id=nx.getAttribute('data-l'),lid=a.querySelector('.lid');sb.href=a.getAttribute('href');sb.textContent='Continue with lesson '+id+': '+(a.textContent.slice(lid?lid.textContent.length:0)).trim()+' \u2192';}
      else sb.parentNode.hidden=true;}
    document.querySelectorAll('[data-done]').forEach(function(b){
      var on=!!done[b.getAttribute('data-done')];
      b.classList.toggle('is-done',on);b.textContent=on?'Completed':'Mark complete';
      b.setAttribute('aria-pressed',on?'true':'false');
    });
  }
  document.addEventListener('click',function(e){
    if(e.target.closest('[data-print]')){window.print();return;}// cheat sheet
    var b=e.target.closest('[data-done]');if(!b)return;
    var id=b.getAttribute('data-done');
    P=load();
    if(P.done[id])delete P.done[id];else P.done[id]=new Date().toISOString();
    save(P);paint();
  });
  // Another tab marked something complete: repaint.
  window.addEventListener('storage',function(e){if(e.key===key){P=load();paint();}});
  // Signed-in sync (account.js) merged in lessons completed on another device.
  window.addEventListener('cp-sync',function(e){if(((e.detail&&e.detail.keys)||[]).indexOf(key)>=0){P=load();paint();
    document.querySelectorAll('.ex [data-ck]').forEach(function(cb){cb.checked=!!(P.ck&&P.ck[cb.getAttribute('data-ck')]);});}});

  // Came here from the practice tests ("Read lesson")? The exam app saved where the reader
  // was in '<prefix>-back'; the Practice tests tab then goes back to it (#/back restores it).
  var hp=document.querySelector('.xt a.hp');
  // A guide shared by several versions links to the newest one's practice tests. If the reader
  // came from another version (site.js saves 'cp-for:<guide path>' when a link with data-for is
  // followed), every practice-test link on the page goes to that version instead.
  try{var users=(body.getAttribute('data-back')||'').split(',').map(function(e){return e.split(' ')[1];}).filter(Boolean),
      pick=localStorage.getItem('cp-for:'+body.getAttribute('data-learn'));
    if(users.length>1&&users.indexOf(pick)>=0)document.querySelectorAll('a[href]').forEach(function(a){
      if(a.closest('.sh,.sf'))return;// the menu and footer list each version on purpose
      var h=a.getAttribute('href').split('#');if(h[0]!==pick&&users.indexOf(h[0])>=0)a.setAttribute('href',pick+(h[1]?'#'+h[1]:''));});
  }catch(e){}
  // Several exams can share one guide (data-back: "<prefix> <path>,..."), so take the newest
  // return point among them and send the tab back to that exam.
  try{var back=null,bpath=null;(body.getAttribute('data-back')||((body.getAttribute('data-prefix')||'')+' ')).split(',').forEach(function(e){
      var p=e.split(' '),r=JSON.parse(localStorage.getItem(p[0]+'-back')||'null');if(r&&(!back||r.at>back.at)){back=r;bpath=p[1]||null;}});
    if(hp&&back&&Date.now()-back.at<24*3600*1000){
      hp.href=(bpath||hp.getAttribute('href').split('#')[0])+'#/back';
      hp.textContent='Back to '+(back.label||'the practice tests');hp.classList.add('is-back');
    }}catch(e){}

  // Check questions: pick, Check answer, see right/wrong and the explanation; Try again resets.
  // Not saved and not scored: they are for the reader, separate from the practice tests.
  document.querySelectorAll('[data-kc]').forEach(function(kc){
    var btn=kc.querySelector('.kc-b'),det=kc.querySelector('.kc-d'),need=+kc.getAttribute('data-right')||1;
    var inputs=[].slice.call(kc.querySelectorAll('input'));
    var picked=function(){return inputs.filter(function(i){return i.checked;});};
    kc.addEventListener('change',function(e){
      if(need>1&&picked().length>need)e.target.checked=false;// "select 2" allows only two ticks
      btn.disabled=picked().length!==need;
    });
    btn.addEventListener('click',function(){
      var good=picked().every(function(i){return i.hasAttribute('data-ok');});
      inputs.forEach(function(i){var lab=i.closest('label');i.disabled=true;
        if(i.hasAttribute('data-ok'))lab.classList.add('ok');else if(i.checked)lab.classList.add('bad');});
      kc.classList.add('is-done');btn.hidden=true;
      var v=document.createElement('div');v.className='kc-v '+(good?'ok':'bad');v.textContent=good?'Correct.':'Not quite.';
      var again=document.createElement('button');again.type='button';again.className='kc-again';again.textContent='Try again';
      again.addEventListener('click',function(){
        inputs.forEach(function(i){i.disabled=false;i.checked=false;i.closest('label').classList.remove('ok','bad');});
        kc.classList.remove('is-done');v.remove();det.open=false;btn.hidden=false;btn.disabled=true;
      });
      v.appendChild(again);det.insertBefore(v,det.querySelector('.kc-r'));det.open=true;
    });
  });

  // Exercises: self-check ticks are remembered per item in P.ck ('<lesson>:<n>'); "Copy the
  // steps as a template" puts the exercise title, case and step headings on the clipboard.
  document.querySelectorAll('.ex [data-ck]').forEach(function(cb){
    var k=cb.getAttribute('data-ck');cb.checked=!!(P.ck&&P.ck[k]);
    cb.addEventListener('change',function(){P=load();P.ck=P.ck||{};if(cb.checked)P.ck[k]=1;else delete P.ck[k];save(P);});
  });
  document.querySelectorAll('.ex-copy').forEach(function(btn){
    btn.addEventListener('click',function(){
      var ex=btn.closest('.ex'),h=ex.previousElementSibling,lines=[];
      var cs=ex.querySelector('.ex-case'),br=ex.querySelector(':scope>p');lines.push('# '+(h&&/^H/.test(h.tagName)?h.textContent:'Exercise'),'');if(cs)lines.push(cs.textContent,'');if(br)lines.push(br.textContent,'');
      ex.querySelectorAll(':scope>ol>li').forEach(function(li,i){var s=li.querySelector('strong');lines.push('## '+(i+1)+'. '+(s?s.textContent:li.textContent.split('\n')[0]),'','');});
      var text=lines.join('\n'),done=function(){btn.textContent='Copied';setTimeout(function(){btn.textContent='Copy the steps as a template';},1800);};
      if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done,function(){fallback(text);done();});else{fallback(text);done();}
    });
  });
  function fallback(text){var t=document.createElement('textarea');t.value=text;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();try{document.execCommand('copy');}catch(e){}t.remove();}

  // Search, per exam: the box (sidebar, cheat sheet) searches <learn>/search.json, written by
  // tools/build-learn.js, with MiniSearch (/vendor, MIT). Both load on first focus. A result opens
  // its page at the matching section with ?q=<query>&hl=<matched words>, highlighted below.
  var LP=body.getAttribute('data-learn'),SV=body.getAttribute('data-v')||'1',idx=null,meta=null,loading=null;
  function escRe(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
  function escH(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function loadIndex(){
    if(loading)return loading;
    loading=new Promise(function(res,rej){var s=document.createElement('script');s.src='/vendor/minisearch-7.1.2.min.js';s.onload=res;s.onerror=rej;document.head.appendChild(s);})
      .then(function(){return fetch(LP+'search.json?v='+SV);}).then(function(r){return r.json();})
      .then(function(j){meta=j;idx=new MiniSearch({fields:['t','h','c','x'],storeFields:['u','k','l','t','h','d','x'],
        searchOptions:{boost:{t:4,h:3,c:2},prefix:true,fuzzy:function(term){return term.length>4?0.2:false;},combineWith:'AND'}});
        idx.addAll(j.docs);return idx;})
      .catch(function(e){loading=null;throw e;});
    return loading;
  }
  // On the cheat sheet the sheet's own sections come first ("On this cheat sheet"), then the
  // lessons. Elsewhere one list, at most two sections per page. Cheat-sheet sections share one
  // page, so each counts on its own.
  var onSheet=!!document.querySelector('.ls-wide');
  function find(q){
    var syn=meta.synonyms||{},q2=q.toLowerCase();
    Object.keys(syn).forEach(function(k){q2=q2.replace(new RegExp('\\b'+escRe(k)+'\\b','g'),syn[k]);});
    var run=function(s){var r=idx.search(s);return r.length?r:idx.search(s,{combineWith:'OR'});};
    var all={};[q].concat(q2!==q.toLowerCase()?[q2]:[]).forEach(function(s){run(s).forEach(function(r){if(!all[r.id]||all[r.id].score<r.score)all[r.id]=r;});});
    var list=Object.keys(all).map(function(k){return all[k];}).sort(function(a,b){return b.score-a.score;});
    function pick(rs,max){var per={},out=[];rs.forEach(function(r){var p=r.k==='cheat'||r.k==='glossary'?r.u:r.u.split('#')[0];per[p]=(per[p]||0)+1;if(per[p]<=2&&out.length<max)out.push(r);});return out;}
    if(!onSheet)return [{items:pick(list,8)}];
    return [{label:'On this cheat sheet',items:pick(list.filter(function(r){return r.k==='cheat';}),6)},
      {label:'In the lessons',items:pick(list.filter(function(r){return r.k!=='cheat';}),5)}].filter(function(g){return g.items.length;});
  }
  function snippet(x,terms){
    var re=new RegExp('\\b('+terms.map(escRe).join('|')+')[\\w-]*','i'),m=re.exec(x),at=m?m.index:0;
    var s=Math.max(0,at-50),sp=s?x.indexOf(' ',s):-1;if(sp>-1&&sp<at)s=sp+1;var t=(s?'... ':'')+x.slice(s,s+150)+(x.length>s+150?' ...':'');
    return escH(t).replace(new RegExp('\\b('+terms.map(escRe).join('|')+')[\\w-]*','gi'),'<mark>$&</mark>');
  }

  // Highlight the searched words in the page: yellow marks (not inside check questions), and a
  // sticky bar with the count and "Clear highlights" (which also empties the search boxes).
  var boxes=[];
  function clearMarks(main){main.querySelectorAll('mark.hl').forEach(function(m){m.parentNode.replaceChild(document.createTextNode(m.textContent),m);});main.normalize();
    var b=main.querySelector('.hl-bar');if(b)b.remove();}
  function highlight(terms,label){
    var main=document.querySelector('.main');terms=terms.filter(function(t){return t.length>1;}).slice(0,8);
    if(!main||!terms.length)return;clearMarks(main);
    var re=new RegExp('\\b('+terms.map(escRe).join('|')+')[\\w-]*','gi'),nodes=[],n,count=0;
    var w=document.createTreeWalker(main,NodeFilter.SHOW_TEXT,{acceptNode:function(t){
      return t.nodeValue.trim()&&!t.parentNode.closest('script,style,mark,.crumbs,.ls,.kc,button,.notice,.hl-bar')?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});
    while((n=w.nextNode()))nodes.push(n);
    nodes.forEach(function(t){
      var s=t.nodeValue,m,last=0,f=document.createDocumentFragment();re.lastIndex=0;
      while((m=re.exec(s))){f.appendChild(document.createTextNode(s.slice(last,m.index)));
        var k=document.createElement('mark');k.className='hl';k.textContent=m[0];f.appendChild(k);last=m.index+m[0].length;count++;}
      if(!last)return;f.appendChild(document.createTextNode(s.slice(last)));t.parentNode.replaceChild(f,t);
    });
    var bar=document.createElement('div');bar.className='hl-bar';
    // "All results" reopens the same search from any page (the cheat sheet has no sidebar, and on
    // phones the sidebar is collapsed), so the reader can step from match to match.
    bar.innerHTML='<span>'+count+' match'+(count===1?'':'es')+' for <b></b></span><span class="hl-act">'+
      (label?'<span class="ls ls-pop"><input type="hidden" class="ls-q"><button type="button" class="hl-res" aria-expanded="false">All results</button><ul class="ls-r" role="listbox" hidden></ul></span>':'')+
      '<button type="button" class="hl-clear">Clear highlights</button></span>';
    bar.querySelector('b').textContent='"'+label+'"';
    bar.querySelector('.hl-clear').addEventListener('click',function(){clearMarks(main);boxes.forEach(function(b){b.set('',false);});});
    var pop=bar.querySelector('.ls-pop');
    if(pop){var ctl=initBox(pop),btn=pop.querySelector('.hl-res');pop.querySelector('.ls-q').value=label;
      btn.addEventListener('click',function(){if(ctl.open())ctl.set(label,false);else ctl.set(label,true);});
      ctl.onToggle=function(open){btn.setAttribute('aria-expanded',open?'true':'false');btn.classList.toggle('on',open);};}
    var cr=main.querySelector('.crumbs');if(cr)cr.parentNode.insertBefore(bar,cr.nextSibling);else main.insertBefore(bar,main.firstChild);
  }
  function scrollToHash(){var t=location.hash&&document.getElementById(decodeURIComponent(location.hash.slice(1))),first=document.querySelector('.main mark.hl');
    if(t)t.scrollIntoView();else if(first)first.scrollIntoView({block:'center'});}

  // One search box: the sidebar box, the cheat-sheet box (.ls-wide) and the "All results" list in
  // the highlight bar (.ls-pop, which has a hidden input holding the query) all work this way.
  function initBox(box){
    var q=box.querySelector('.ls-q'),ul=box.querySelector('.ls-r'),items=[],on=-1,timer,ctl={},
      wide=box.classList.contains('ls-wide')||box.classList.contains('ls-pop');
    function show(html){ul.innerHTML=html;ul.hidden=!html;items=[].slice.call(ul.querySelectorAll('a'));on=-1;if(ctl.onToggle)ctl.onToggle(!!html);}
    function inView(li){var t=li.offsetTop-ul.offsetTop;if(t<ul.scrollTop)ul.scrollTop=t;else if(t+li.offsetHeight>ul.scrollTop+ul.clientHeight)ul.scrollTop=t+li.offsetHeight-ul.clientHeight;}
    function mark(i){items.forEach(function(a,k){a.parentNode.classList.toggle('on',k===i);});on=i;if(items[i])inView(items[i].parentNode);}
    // The result for the page being read (same path and section) is marked "Viewing".
    function markCurrent(){var here=location.pathname+location.hash;items.forEach(function(a){
      var u=new URL(a.href,location.href),is=u.pathname+u.hash===here||(!u.hash&&u.pathname===location.pathname&&!location.hash);
      a.parentNode.classList.toggle('cur',is);if(is){a.setAttribute('aria-current','page');inView(a.parentNode);}else a.removeAttribute('aria-current');});}
    function row(r,v){
      var parts=r.u.split('#'),dom=meta.domains[r.d],terms=r.terms.length?r.terms:v.toLowerCase().split(/\s+/);
      var href=parts[0]+'?q='+encodeURIComponent(v)+'&hl='+encodeURIComponent(terms.join(' '))+(parts[1]?'#'+parts[1]:'');
      var tag=r.k==='lesson'?r.l:r.k==='cheat'?'Sheet':r.k==='article'?'Page':r.k==='glossary'?'Term':'Case';
      return '<li role="option"><a href="'+escH(href)+'"><span class="ls-id"'+(dom?' style="--dc:'+dom.color+'"':'')+'>'+escH(tag)+'</span><span class="ls-m"><b>'+escH((r.k==='cheat'||r.k==='glossary')&&r.h?r.h:r.t)+'</b>'+
        (r.k==='cheat'||r.k==='glossary'?'':(r.h?'<i>'+escH(r.h)+'</i>':''))+'<small>'+snippet(r.x||'',terms)+'</small></span></a></li>';
    }
    function go(done){
      var v=q.value.trim();if(v.length<2){show('');return;}
      loadIndex().then(function(){
        if(q.value.trim()!==v)return;
        var gs=find(v);
        if(!gs.length){show('<li class="ls-none">No matches. Try another word.</li>');return;}
        show(gs.map(function(g){return (g.label?'<li class="ls-g">'+escH(g.label)+'</li>':'')+g.items.map(function(r){return row(r,v);}).join('');}).join(''));
        markCurrent();if(done)done();
      }).catch(function(){show('<li class="ls-none">Search is unavailable right now.</li>');});
    }
    // A result on the page already open (a cheat-sheet section, another section of this lesson)
    // is highlighted in place instead of reloading the page.
    ul.addEventListener('click',function(e){
      var a=e.target.closest('a');if(!a)return;var u=new URL(a.href,location.href);
      if(u.pathname!==location.pathname)return;
      e.preventDefault();
      try{history.replaceState(history.state,'',location.pathname+u.hash);}catch(x){}
      highlight((u.searchParams.get('hl')||'').split(/\s+/),u.searchParams.get('q')||'');
      if(wide)show('');else markCurrent();
      scrollToHash();
    });
    q.addEventListener('focus',function(){loadIndex().catch(function(){});if(q.value.trim().length>1&&ul.hidden)go();});
    // Clearing the box with its x button empties the results too.
    q.addEventListener('search',function(){if(!q.value)show('');});
    q.addEventListener('input',function(){clearTimeout(timer);timer=setTimeout(go,90);});
    q.addEventListener('keydown',function(e){
      if(e.key==='ArrowDown'&&items.length){e.preventDefault();mark(Math.min(on+1,items.length-1));}
      else if(e.key==='ArrowUp'&&items.length){e.preventDefault();mark(Math.max(on-1,0));}
      else if(e.key==='Enter'&&items.length){e.preventDefault();items[on<0?0:on].click();}
      else if(e.key==='Escape'){q.value='';show('');q.blur();}
    });
    // The cheat-sheet box and the bar's list float over the page, so they close on an outside
    // click (and on Esc); the sidebar list stays open while the reader moves between matches.
    if(wide){document.addEventListener('click',function(e){if(box.isConnected&&!box.contains(e.target))show('');});
      box.addEventListener('keydown',function(e){if(e.key==='Escape')show('');});}
    ctl.set=function(v,open,done){q.value=v;if(open)go(done);else show('');};
    ctl.open=function(){return !ul.hidden;};
    return ctl;
  }
  document.querySelectorAll('.ls').forEach(function(box){boxes.push(initBox(box));});
  // "/" jumps to the search box (unless the reader is typing somewhere).
  document.addEventListener('keydown',function(e){
    if(e.key!=='/'||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName||''))||e.target.isContentEditable)return;
    var q=document.querySelector('.ls-q');if(q&&q.offsetParent!==null){e.preventDefault();q.focus();}
  });

  // Sidebar position (wide screens, where it scrolls on its own): kept between pages for this
  // tab, then nudged so the current lesson is visible below the sticky search box. The Overview,
  // Cheat sheet and Case studies links are marked when they are the page being read.
  var sideNav=document.querySelector('.side'),sideKey='side-y:'+LP;
  document.querySelectorAll('.side-home').forEach(function(a){var p=a.pathname;
    if(location.pathname===p||(p!==LP&&location.pathname.indexOf(p)===0)){a.classList.add('cur');a.setAttribute('aria-current','page');}});
  function revealCur(){
    if(!sideNav||!window.matchMedia('(min-width:901px)').matches)return;
    var c=sideNav.querySelector('li.cur, .side-home.cur');if(!c)return;
    var ls=sideNav.querySelector('.ls'),lsH=ls?ls.offsetHeight:0,y=c.getBoundingClientRect().top-sideNav.getBoundingClientRect().top+sideNav.scrollTop;
    if(y<sideNav.scrollTop+lsH||y+c.offsetHeight>sideNav.scrollTop+sideNav.clientHeight)
      sideNav.scrollTop=Math.max(0,y-lsH-Math.round((sideNav.clientHeight-lsH)/3));
  }
  if(sideNav){
    try{var sy=+sessionStorage.getItem(sideKey);if(sy)sideNav.scrollTop=sy;}catch(e){}
    window.addEventListener('pagehide',function(){try{sessionStorage.setItem(sideKey,String(sideNav.scrollTop));}catch(e){}});
  }

  // Arrived from a search result (?q=query&hl=words): highlight, carry the search over (the box
  // keeps the query and, on wide screens, the results reopen with this page marked "Viewing"; on
  // phones they stay closed so the lesson is not pushed down), then drop q/hl from the address bar.
  (function(){
    var p=window.URLSearchParams&&new URLSearchParams(location.search),hl=p&&(p.get('hl')||'').trim();
    if(!hl){revealCur();return;}
    var qv=(p.get('q')||'').trim();
    highlight(hl.toLowerCase().split(/\s+/),qv||hl);
    p.delete('hl');p.delete('q');var rest=p.toString();
    try{history.replaceState(history.state,'',location.pathname+(rest?'?'+rest:'')+location.hash);}catch(e){}
    var wideScreen=window.matchMedia('(min-width:901px)').matches;
    if(qv)boxes.forEach(function(b){b.set(qv,wideScreen&&!onSheet,revealCur);});
    revealCur();
    scrollToHash();
  })();

  // On narrow screens the lesson list starts collapsed so the lesson comes first.
  var side=document.querySelector('.side-d');
  if(side&&window.matchMedia('(max-width:900px)').matches)side.removeAttribute('open');
  paint();
  trackVisit();

  // Count the visit in the same Supabase 'visits' table as the exam pages (public role=anon key,
  // insert-only), with where it came from: utm_source/utm_campaign from a shared link, else the
  // referring site. The utm_ tags are then removed from the address bar so a bookmark or a
  // re-shared link does not credit the same post again. Mirrors visitMeta() in app.js.
  function trackVisit(){
    if(!window.fetch||!window.URLSearchParams||/^(localhost|127\.0\.0\.1)$/.test(location.hostname))return;// local previews are not visits
    var U='https://vuzdypmlfpeslsfezapd.supabase.co/rest/v1/visits',
      K='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ1emR5cG1sZnBlc2xzZmV6YXBkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgzNjYyNDcsImV4cCI6MjEwMzk0MjI0N30.UGbcFwFLeKnTITJLQm8QO4YPn1hDhWe8ptz1-QJ19ik';
    var q=new URLSearchParams(location.search),ref='';
    try{var h=document.referrer&&new URL(document.referrer).hostname;if(h&&h!==location.hostname)ref=h.slice(0,80);}catch(e){}
    var base={page:'learn-'+(body.getAttribute('data-prefix')||''),ua:navigator.userAgent.substring(0,200)};
    var full={page:base.page,ua:base.ua,path:location.pathname.slice(0,200),
      src:(q.get('utm_source')||'').slice(0,40),campaign:(q.get('utm_campaign')||'').slice(0,60),ref:ref,vid:cpVid()};
    var tags=[];q.forEach(function(v,k){if(k.indexOf('utm_')===0)tags.push(k);});
    if(tags.length){tags.forEach(function(k){q.delete(k);});var s=q.toString();
      try{history.replaceState(history.state,'',location.pathname+(s?'?'+s:'')+location.hash);}catch(e){}}
    function post(b){return fetch(U,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(b)});}
    // 400 = a column is not migrated yet (vid, then the source columns): still count the visit.
    post(full).then(function(r){if(r.status!==400)return;delete full.vid;return post(full).then(function(r2){if(r2.status===400)return post(base);});}).catch(function(){});
    // Anonymous visitor ID, same as app.js and site.js ('cp-vid'): random, this browser only.
    function cpVid(){try{var v=localStorage.getItem('cp-vid');if(!v||!/^[0-9a-f]{24}$/.test(v)){var a=new Uint8Array(12),i;if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(a);else for(i=0;i<12;i++)a[i]=Math.random()*256|0;v='';for(i=0;i<12;i++)v+=(a[i]<16?'0':'')+a[i].toString(16);localStorage.setItem('cp-vid',v);}return v;}catch(e){return '';}}
  }
})();
