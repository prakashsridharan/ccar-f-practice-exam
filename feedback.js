// Feedback form for every page (CertPrep). Loaded by site.js on the first click of the
// Feedback button or the footer's "Send feedback", then CPFeedback.open() shows it.
// Sends one row to the Supabase "feedback" table (schema.sql section 6): insert only, the
// public key cannot read anything back. The page it came from is attached automatically,
// so a comment such as "this is unclear" arrives as "CCAR-P learning guide: Lesson 3.4 ...".
// CPFeedback.open({rating, cat, about, quick}) presets the form; with quick (the "Was this helpful?" prompt
// on a test's results), Send works with a rating alone, no text needed. Nothing is stored unless Send is clicked
// (Cancel, Close and Escape discard the form). With quick and a rating of Okay or Poor, one-click reasons (WHY)
// appear; the row's message is '(Rating only, <test>; reason: <reason>)' or '<test>: [<reason>] <text>'.
// With quick and Good, "What helped most?" choices (HELP) appear instead: '(Rating only, <test>; helped: <x>)'
// or '<test>: [Helped: <x>] <text>'. Each row carries the anonymous browser ID ('cp-vid', as in visits), so the
// admin list can show repeat visitors and flag the admin's own browsers as tests (schema.sql section 6).
// Conversations (schema.sql section 11): the admin can answer from /admin/, and the answer shows only in the
// browser that sent the feedback. site.js turns the button into "You have a reply" and opens CPFeedback.thread(),
// where the sender can write back. No email is needed or sent.
(function(){
  var U='https://vuzdypmlfpeslsfezapd.supabase.co/rest/v1/feedback',
    K='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ1emR5cG1sZnBlc2xzZmV6YXBkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgzNjYyNDcsImV4cCI6MjEwMzk0MjI0N30.UGbcFwFLeKnTITJLQm8QO4YPn1hDhWe8ptz1-QJ19ik',
    WAIT=60*1000,LAST='cp-fb-at';
  var CATS=[['content','A mistake in the content'],['guide','Learning guide or lesson'],['cheat','Cheat sheet'],['tests','Practice tests or questions'],['site','Something not working'],['idea','A suggestion'],['other','Something else']];
  var HELP=['Answer explanations','Documentation links','Realistic questions','Timed exam conditions','Domain scores','Something else'];
  var WHY=['Too hard','A question or answer looks wrong','Unclear wording','Not like the real exam','Too long','Something did not work'];
  // Picking 'Not like the real exam' shows a short prompt for what felt different (free text only).
  var REAL='Not like the real exam';
  var EXAMS={'ccar-f':'CCAR-F','ccar-p':'CCAR-P Version 1.0','ccar-p-v2':'CCAR-P Version 1.1','ccdv-p':'CCDV-P','ccao-f':'CCAO-F','ccdv-f':'CCDV-F','aif-c01':'AIF-C01','gail':'GAIL'};

  // Where the reader is: an area label for the admin list, and the category to preselect.
  function where(){
    var p=location.pathname,m=p.match(/^\/[a-z0-9-]+\/([a-z0-9-]+)\//),ex=m&&(EXAMS[m[1]]||m[1].toUpperCase());
    if(p==='/')return{area:'Home page',cat:'other'};
    if(/^\/(resources|privacy)\/$/.test(p))return{area:p==='/resources/'?'Resources':'Privacy page',cat:'other'};
    if(!m)return{area:'Certification list',cat:'other'};
    if(/\/learn\/cheat-sheet\//.test(p))return{area:ex+' cheat sheet',cat:'cheat'};
    if(/\/learn\//.test(p))return{area:ex+' learning guide',cat:'guide'};
    if(/\/resources\//.test(p))return{area:ex+' resources',cat:'other'};
    return{area:ex+' practice tests',cat:'tests'};
  }
  function el(tag,attrs,kids){var e=document.createElement(tag);for(var k in attrs||{}){if(k==='text')e.textContent=attrs[k];else e.setAttribute(k,attrs[k]);}(kids||[]).forEach(function(c){e.appendChild(c);});return e;}

  var dlg=null;
  // The anonymous browser ID that site.js creates ('cp-vid'); '' if there is none.
  function vid(){try{var v=localStorage.getItem('cp-vid');return v&&/^[0-9a-f]{24}$/.test(v)?v:'';}catch(e){return '';}}
  function post(row){return fetch(U,{method:'POST',keepalive:true,headers:{apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(row)});}
  function call(fn,a){return fetch(U.replace(/feedback$/,'rpc/')+fn,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json'},body:JSON.stringify(a)})
    .then(function(r){if(!r.ok)throw new Error(r.status);return r.json();});}
  // Only a browser that has sent feedback can have conversations, so nobody else makes the request.
  function threads(seen){var s=0;try{s=+localStorage.getItem(LAST)||0;}catch(e){}var v=vid();
    return v&&s?call('feedback_threads',{p_vid:v,p_seen:!!seen}).then(function(l){return Array.isArray(l)?l:[];}):Promise.resolve([]);}
  function when(s){var d=new Date(s);return isNaN(d)?'':d.toLocaleDateString(undefined,{day:'numeric',month:'short'})+', '+d.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'});}
  function shell(title,kid){var box=el('dialog',{'class':'fb-d','aria-labelledby':'fb-t'},[
      el('div',{'class':'fb-hd'},[el('h2',{id:'fb-t',text:title}),el('button',{type:'button','class':'fb-x','aria-label':'Close',text:'×'})]),kid]);
    box.querySelector('.fb-x').addEventListener('click',function(){box.close();});
    box.addEventListener('click',function(e){if(e.target===box)box.close();});
    document.body.appendChild(box);return box;}
  // The conversation view. All text goes in through textContent. While it is open it looks for new messages
  // every 20 seconds and adds them without touching a half-written reply.
  function buildThread(){
    var list=el('div',{'class':'fb-tl'}),st=el('p',{'class':'fb-st',role:'status','aria-live':'polite',text:'Loading...'}),
      more=el('button',{type:'button','class':'fb-cancel',text:'Send new feedback'}),
      box=shell('Your conversations',el('div',{'class':'fb-f'},[list,st,
        el('p',{'class':'fb-pv',text:'These messages are shown only in this browser. Clearing this site’s data removes your access to them.'}),el('div',{'class':'fb-acts'},[more])])),
      cards={},timer=null;
    more.addEventListener('click',function(){api.open();});
    function bubble(m){return el('div',{'class':'fb-b'+(m.admin?' ad':'')},[el('div',{'class':'fb-bw',text:(m.admin?'CertPrep':'You')+' · '+when(m.at)}),el('p',{text:m.body})]);}
    function card(t){
      var log=el('div',{'class':'fb-log'}),ta=el('textarea',{rows:'2',maxlength:'2000','aria-label':'Your reply',placeholder:'Write a reply'}),
        b=el('button',{type:'submit','class':'fb-send',text:'Send'}),s=el('p',{'class':'fb-st',role:'status','aria-live':'polite'}),
        f=el('form',{'class':'fb-say'},[ta,b]),c={n:0,log:log,root:el('section',{'class':'fb-th'},[
          el('p',{'class':'fb-where',text:'Your feedback'+(t.area?' about '+t.area:'')}),log,f,s])};
      log.appendChild(bubble({body:t.message,at:t.at}));
      f.addEventListener('submit',function(e){e.preventDefault();var x=ta.value.trim();if(!x||b.disabled)return;
        b.disabled=true;s.className='fb-st';s.textContent='Sending...';
        call('feedback_say',{p_vid:vid(),p_id:t.id,p_body:x}).then(function(r){b.disabled=false;
          if(r==='ok'){ta.value='';s.textContent='Sent. Any answer will appear here.';return load();}
          s.classList.add('err');s.textContent=r==='wait'?'You have sent several messages. Please wait for our answer before sending more.':'This conversation is no longer available.';
        }).catch(function(){b.disabled=false;s.classList.add('err');s.textContent='Sorry, it could not be sent right now. Please try again.';});});
      return c;}
    function load(){return threads(true).then(function(l){st.textContent=l.length?'':'No replies yet.';st.className='fb-st';
        if(window.cpFbRead)window.cpFbRead();
        l.forEach(function(t){var c=cards[t.id];if(!c){c=cards[t.id]=card(t);list.appendChild(c.root);}
          if(t.msgs.length>c.n){t.msgs.slice(c.n).forEach(function(m){c.log.appendChild(bubble(m));});c.n=t.msgs.length;c.log.scrollTop=c.log.scrollHeight;}});})
      .catch(function(){if(!list.firstChild){st.className='fb-st err';st.textContent='Your messages could not be loaded right now. Please try again later.';}});}
    box.addEventListener('close',function(){clearInterval(timer);});
    timer=setInterval(function(){if(!document.hidden)load();},20000);load();return box;}
  function build(o){
    o=o||{};var w=where(),sent=false;if(o.cat)w.cat=o.cat;
    var rating=el('div',{'class':'fb-rate',role:'radiogroup','aria-label':'How was it?'});
    [['3','Good'],['2','Okay'],['1','Poor']].forEach(function(r){
      var id='fb-r'+r[0],i=el('input',{type:'radio',name:'fb-rating',value:r[0],id:id});if(String(o.rating)===r[0])i.checked=true;
      rating.appendChild(el('label',{'for':id,'class':'fb-ro'},[i,el('span',{text:r[1]})]));});
    // One-click reasons, shown for Okay/Poor on the results prompt only.
    var whyBox=el('div',{'class':'fb-rate fb-why',role:'radiogroup','aria-label':'Main reason'});
    WHY.forEach(function(t,i){var id='fb-w'+i;whyBox.appendChild(el('label',{'for':id,'class':'fb-ro'},[el('input',{type:'radio',name:'fb-why',value:t,id:id}),el('span',{text:t})]));});
    var diffWrap=el('p',{'class':'fb-pv',hidden:'',text:'Tell us in a few words below what felt different, for example the topics, question length or question types. Please do not share actual exam questions.'});
    var whyWrap=el('div',{hidden:''},[el('div',{'class':'fb-l',text:'What was the main reason? (optional)'}),whyBox,diffWrap]);
    // One-click "what helped", shown for Good on the results prompt only.
    var helpBox=el('div',{'class':'fb-rate fb-why',role:'radiogroup','aria-label':'What helped most'});
    HELP.forEach(function(t,i){var id='fb-h'+i;helpBox.appendChild(el('label',{'for':id,'class':'fb-ro'},[el('input',{type:'radio',name:'fb-help',value:t,id:id}),el('span',{text:t})]));});
    var helpWrap=el('div',{hidden:''},[el('div',{'class':'fb-l',text:'What helped most? (optional)'}),helpBox]);
    function why(){var r=rating.querySelector('input:checked'),w=whyBox.querySelector('input:checked');return o.quick&&r&&+r.value<3&&w?w.value:'';}
    function helped(){var r=rating.querySelector('input:checked'),h=helpBox.querySelector('input:checked');return o.quick&&r&&+r.value===3&&h?h.value:'';}
    function showWhy(){var r=rating.querySelector('input:checked'),w=whyBox.querySelector('input:checked'),h=helpBox.querySelector('input:checked');
      whyWrap.hidden=!(o.quick&&r&&+r.value<3);helpWrap.hidden=!(o.quick&&r&&+r.value===3);
      var real=!!(w&&w.value===REAL&&!whyWrap.hidden);diffWrap.hidden=!real;
      msg.placeholder=real?'What felt different from the real exam? Topics, question length, question types...':
        (!helpWrap.hidden&&h?(h.value==='Something else'?'What helped? A few words are enough.':'Anything to add? (optional)'):hint);}
    rating.addEventListener('change',showWhy);whyBox.addEventListener('change',showWhy);helpBox.addEventListener('change',showWhy);
    var cat=el('select',{id:'fb-cat',name:'category'});
    CATS.forEach(function(c){var o=el('option',{value:c[0],text:c[1]});if(c[0]===w.cat)o.selected=true;cat.appendChild(o);});
    var msg=el('textarea',{id:'fb-msg',name:'message',rows:'5',maxlength:'2000',required:'',placeholder:'What should we know? If it is about a question or lesson, mention its number.'});
    var hint=o.placeholder||msg.placeholder;msg.placeholder=hint;showWhy();
    // Consent to quote (2026-12-15): shown only once there is a comment; unticked by default.
    var quote=el('input',{type:'checkbox',id:'fb-quote',name:'quote'});
    var quoteWrap=el('label',{'for':'fb-quote','class':'fb-pv',hidden:'',style:'display:flex;gap:.45rem;align-items:flex-start;color:#1A2E45;font-size:.8rem;cursor:pointer'},[quote,el('span',{text:'OK to show this comment on the site (without your name or email)'})]);
    function showQuote(){var on=msg.value.trim().length>=3;quoteWrap.hidden=!on;if(on)quoteWrap.style.display='flex';else{quoteWrap.style.display='none';quote.checked=false;}}
    msg.addEventListener('input',showQuote);showQuote();
    var mail=el('input',{id:'fb-mail',name:'email',type:'email',maxlength:'200',autocomplete:'email',placeholder:'Only if you would like a reply by email'});
    // Bots fill every field; people never see this one.
    var trap=el('input',{name:'website',type:'text',tabindex:'-1',autocomplete:'off','class':'fb-hp','aria-hidden':'true'});
    var note=el('p',{'class':'fb-st',role:'status','aria-live':'polite'});
    var send=el('button',{type:'submit','class':'fb-send',text:'Send feedback'});
    var past=el('button',{type:'button','class':'fb-past',hidden:''});past.addEventListener('click',function(){api.thread();});
    threads(false).then(function(l){if(l.length){past.textContent='Open your conversations ('+l.length+')';past.hidden=false;}}).catch(function(){});
    var form=el('form',{'class':'fb-f',novalidate:''},[past,
      el('p',{'class':'fb-where',text:'About: '+w.area+(o.about?' · '+o.about:document.title?' · '+document.title.split(' - ')[0]:'')}),
      el('div',{'class':'fb-l',text:'How was it? (optional)'}),rating,whyWrap,helpWrap,
      el('label',{'class':'fb-l','for':'fb-cat',text:'What is it about?'}),cat,
      el('label',{'class':'fb-l','for':'fb-msg',text:'Your feedback'}),msg,quoteWrap,
      el('label',{'class':'fb-l','for':'fb-mail',text:'Email (optional)'}),mail,trap,
      el('p',{'class':'fb-pv',text:'We store your message, this page’s address and, only if you add it, your email. See the privacy page.'}),
      el('div',{'class':'fb-acts'},[el('button',{type:'button','class':'fb-cancel',text:'Cancel'}),send]),note]);
    var box=el('dialog',{'class':'fb-d','aria-labelledby':'fb-t'},[
      el('div',{'class':'fb-hd'},[el('h2',{id:'fb-t',text:'Send feedback'}),el('button',{type:'button','class':'fb-x','aria-label':'Close',text:'×'})]),form]);
    function row(m){var r=rating.querySelector('input:checked');return{path:(location.pathname+location.hash).slice(0,300),page_title:(document.title||'').slice(0,200),area:w.area.slice(0,60),
      rating:r?+r.value:null,category:cat.value,message:m.slice(0,2000),email:mail.value.trim().slice(0,200),ua:navigator.userAgent.slice(0,200),vid:vid(),quote:quote.checked&&m.length>=3&&!/^\(Rating only/.test(m)};}
    // The quote and vid columns (schema.sql section 6) may not exist yet: send quote only when ticked, vid only when
    // known, and on a 400 retry without them.
    function postRow(x){if(!x.quote)delete x.quote;if(!x.vid)delete x.vid;
      return post(x).then(function(res){if(res.status===400&&('quote' in x||'vid' in x)){delete x.quote;delete x.vid;return post(x);}return res;});}
    function close(){box.close();}
    box.querySelector('.fb-x').addEventListener('click',close);
    form.querySelector('.fb-cancel').addEventListener('click',close);
    box.addEventListener('click',function(e){if(e.target===box)close();});
    box.addEventListener('cancel',function(e){e.preventDefault();close();});
    form.addEventListener('submit',function(e){e.preventDefault();
      var text=msg.value.trim();note.className='fb-st';
      var rated=o.quick&&rating.querySelector('input:checked');
      if(text.length<3&&!rated){note.textContent='Please write a few words first.';note.classList.add('err');msg.focus();return;}
      if(mail.value&&!mail.checkValidity()){note.textContent='That email address does not look right.';note.classList.add('err');mail.focus();return;}
      var last=0;try{last=+localStorage.getItem(LAST)||0;}catch(x){}
      if(Date.now()-last<WAIT){note.textContent='Thanks, we have just received feedback from you. Please wait a minute before sending more.';note.classList.add('err');return;}
      if(trap.value){sent=true;done();return;}// quietly drop bot submissions
      send.disabled=true;note.textContent='Sending...';
      postRow(row(text.length<3?'(Rating only'+(o.about?', '+o.about:'')+(why()?'; reason: '+why():'')+(helped()?'; helped: '+helped():'')+')':((o.about?o.about+': ':'')+(why()?'['+why()+'] ':'')+(helped()?'[Helped: '+helped()+'] ':'')+text).trim()))
        .then(function(res){if(!res.ok)throw new Error(res.status);sent=true;try{localStorage.setItem(LAST,String(Date.now()));}catch(x){}done();})
        .catch(function(){send.disabled=false;note.textContent='Sorry, it could not be sent right now. Please try again, or email contact@pratechlabs.com.';note.classList.add('err');});
    });
    function done(){form.hidden=true;
      var thanks=el('div',{'class':'fb-ok'},[el('p',{'class':'fb-okt',text:'Thank you. Your feedback has been sent.'}),
        el('p',{text:mail.value?'We will reply to '+mail.value.trim()+' if there is something to follow up.':'We read every message and use it to improve the guides and tests.'}),
        el('p',{text:vid()?'If we have an answer or a question for you, the Feedback button in this browser will say “You have a reply”.':''}),
        el('button',{type:'button','class':'fb-send',text:'Close'})]);
      thanks.querySelector('button').addEventListener('click',close);box.appendChild(thanks);}
    document.body.appendChild(box);return box;
  }
  // A fresh dialog each time, so the page context and the thank-you state are current.
  function show(make){if(dlg){if(dlg.open&&dlg.close)dlg.close();if(dlg.parentNode)dlg.parentNode.removeChild(dlg);}
    dlg=make();if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');}
  var api=window.CPFeedback={open:function(o){show(function(){return build(o);});var m=dlg.querySelector('#fb-msg');if(m)m.focus();},
    thread:function(){show(buildThread);}};
})();
