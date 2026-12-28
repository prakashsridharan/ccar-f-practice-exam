// Free Udemy coupon by email. Loaded by site.js on the first click of a coupon link
// (a[data-coupon] with a live offer) and by the /coupon/ page.
//   CPCoupon.open(id): the popup. Signed in: shows the account's address and one Send button.
//   Otherwise, or for a different address: an email field. The link is never shown here; the Edge
//   Function "coupon" emails it (supabase/functions/coupon, schema.sql section 8).
//   "This is a test" shows only for a signed-in admin (the server checks again): the request takes no
//   place and is left out of the totals.
//   /coupon/?t=<token> opens the emailed coupon on Udemy; /coupon/?u=<token> unsubscribes.
(function(){
  'use strict';
  var U='https://vuzdypmlfpeslsfezapd.supabase.co',
    K='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ1emR5cG1sZnBlc2xzZmV6YXBkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgzNjYyNDcsImV4cCI6MjEwMzk0MjI0N30.UGbcFwFLeKnTITJLQm8QO4YPn1hDhWe8ptz1-QJ19ik';
  function el(tag,attrs,kids){var e=document.createElement(tag);for(var k in attrs||{}){if(k==='text')e.textContent=attrs[k];else e.setAttribute(k,attrs[k]);}(kids||[]).forEach(function(c){e.appendChild(c);});return e;}
  function post(path,body,jwt){return fetch(U+path,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+(jwt||K),'Content-Type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json();});}
  function vid(){try{var v=localStorage.getItem('cp-vid');return v&&/^[0-9a-f]{24}$/.test(v)?v:'';}catch(e){return '';}}
  var MSG={gone:'Sorry, this free coupon has just run out or ended. The practice tests on this site are still free.',email:'That email address does not look right. Please check it.',
    busy:'Too many requests from here today. Please try again tomorrow.',signin:'Your sign-in has expired. Enter your email below instead.',error:'It could not be sent right now. Please try again in a few minutes.'};

  var dlg=null;
  function open(o){// o: {id, code, until (text)}
    if(dlg)dlg.remove();
    var acct=null,own=false;
    var who=el('p',{'class':'cpn-who'},[document.createTextNode('We will send the link to '),el('b')]),other=el('button',{type:'button','class':'ac-l',text:'Use a different email'});
    var mail=el('input',{id:'cpn-e',type:'email',maxlength:'200',autocomplete:'email',placeholder:'you@example.com'}),lab=el('label',{'for':'cpn-e',text:'Email'});
    var opt=el('input',{type:'checkbox',id:'cpn-o'}),tst=el('input',{type:'checkbox',id:'cpn-x'}),tstL=el('label',{'for':'cpn-x','class':'cpn-opt',hidden:''},[tst,el('span',{text:'This is a test. It takes no free place and is left out of the totals. Only admins see this box.'})]),trap=el('input',{name:'website',type:'text',tabindex:'-1',autocomplete:'off','class':'fb-hp','aria-hidden':'true'});
    var send=el('button',{type:'submit','class':'ac-p',text:'Email me the coupon'}),err=el('p',{'class':'ac-err',role:'alert',hidden:''});
    var priv=el('p',{'class':'ac-fine'});priv.innerHTML='We use your email to send this coupon, and for tips and news only if you tick the box. See the <a href="/privacy/">privacy policy</a>.';
    var form=el('form',{'class':'ac-f',novalidate:''},[who,other,lab,mail,trap,el('label',{'for':'cpn-o','class':'cpn-opt'},[opt,el('span',{text:'Also send me study tips for this exam and news of new courses. Unsubscribe any time.'})]),tstL,send,err,priv]);
    var step=el('div',{'class':'ac-step'},[el('h2',{id:'cpn-t',text:'Get your free '+o.code+' coupon'}),
      el('p',{'class':'ac-sub',text:'We will email you a link to the full practice test course on Udemy, free for the first 100 people'+(o.until?', until '+o.until:'')+'.'}),form]);
    var x=el('button',{type:'button','class':'ac-x','aria-label':'Close',text:'\u00d7'});
    dlg=el('dialog',{'class':'ac-d','aria-labelledby':'cpn-t'},[x,step]);
    function mode(on){own=on;who.hidden=other.hidden=!on;lab.hidden=mail.hidden=on;}
    function fail(m){err.textContent=m;err.hidden=!m;}
    mode(false);
    x.addEventListener('click',function(){dlg.close();});dlg.addEventListener('click',function(e){if(e.target===dlg)dlg.close();});
    other.addEventListener('click',function(){mode(false);mail.focus();});
    form.addEventListener('submit',function(e){e.preventDefault();fail('');
      var addr=own?acct.email:mail.value.trim();
      if(!own&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)){fail(MSG.email);mail.focus();return;}
      send.disabled=true;send.textContent='Sending...';
      // A fresh token each time: the popup may have been open for a while.
      (own||tst.checked?window.CPAccount.session():Promise.resolve(null)).then(function(s){
        return post('/functions/v1/coupon',{a:'request',course:o.id,own:own,test:tst.checked,email:own?'':addr,optin:opt.checked,website:trap.value,vid:vid(),path:location.pathname},s&&s.token);
      }).then(function(r){
        if(r.state==='send'||r.state==='queued'){done(addr,r.state);return;}
        send.disabled=false;send.textContent='Email me the coupon';fail(MSG[r.state]||MSG.error);if(r.state==='signin')mode(false);
      }).catch(function(){send.disabled=false;send.textContent='Email me the coupon';fail(MSG.error);});});
    function done(addr,state){step.textContent='';
      var b=el('button',{type:'button','class':'ac-p',text:'Close'});b.addEventListener('click',function(){dlg.close();});
      step.appendChild(el('h2',{id:'cpn-t',text:state==='send'?'Check your email':'Your request is saved'}));
      var p=el('p',{'class':'ac-sub',role:'status'});step.appendChild(p);
      if(state==='send'){p.appendChild(document.createTextNode('Your '+o.code+' coupon is on its way to '));p.appendChild(el('b',{text:addr}));p.appendChild(document.createTextNode('. Open it soon, since the free places are limited.'));
        step.appendChild(el('p',{'class':'ac-fine',text:'Not there in a few minutes? Check spam or promotions. It comes from no-reply@certprep.pratechlabs.com.'}));}
      else{p.appendChild(document.createTextNode('A lot of people asked for coupons today, so yours will be emailed later to '));p.appendChild(el('b',{text:addr}));p.appendChild(document.createTextNode('.'));}
      step.appendChild(b);b.focus();}
    document.body.appendChild(dlg);if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');
    var saved=false;try{saved=!!localStorage.getItem('sb-vuzdypmlfpeslsfezapd-auth-token');}catch(e){}
    if(!saved||!window.cpSession){mail.focus();return;}
    send.disabled=true;
    window.cpSession().then(function(s){if(s&&s.email){acct=s;who.querySelector('b').textContent=s.email;mode(true);if(window.cpAdmin)window.cpAdmin().then(function(r){tstL.hidden=r.state!=='admin';}).catch(function(){});}},function(){}).then(function(){send.disabled=false;(own?send:mail).focus();});
  }
  window.CPCoupon={open:open};

  // ---- /coupon/ page ----
  var pg=document.getElementById('cpn-pg');if(!pg)return;
  var q=new URLSearchParams(location.search),t=q.get('t'),u=q.get('u'),re=/^[0-9a-f-]{36}$/i,h=pg.querySelector('h2'),p=pg.querySelector('p'),a=pg.querySelector('a'),b=pg.querySelector('button');
  function show(title,text){h.textContent=title;p.textContent=text;a.hidden=true;b.hidden=true;}
  function sorry(){show('This could not be opened','Please try again in a few minutes, or reply to the email and we will help.');}
  if(re.test(t||''))post('/rest/v1/rpc/coupon_open',{p_token:t}).then(function(r){
      if(!r||!/^https:\/\/www\.udemy\.com\/course\//.test(r.url||'')){show('This link is not valid','Open the link from your latest coupon email, or ask for a new coupon on the home page.');return;}
      if(!r.live){show('This coupon has ended','The free coupon for '+r.code+' has passed its last day. You can still see the course on Udemy.');a.href=r.url.split('?')[0];a.textContent='See the course';a.hidden=false;return;}
      show('Opening Udemy...','If nothing happens, use the button below.');a.href=r.url;a.textContent='Enroll free on Udemy';a.hidden=false;location.replace(r.url);
    }).catch(sorry);
  else if(re.test(u||'')){show('Unsubscribe','Stop study tips and course news from CertPrep?');b.hidden=false;
    b.addEventListener('click',function(){b.disabled=true;post('/rest/v1/rpc/mail_unsub',{p_token:u}).then(function(ok){
      if(ok===true)show('You are unsubscribed','You will not get study tips or course news from us again.');else show('This link is not valid','Reply to the email and we will remove you.');}).catch(function(){b.disabled=false;sorry();});});}
  else show('Nothing to open here','Free Udemy coupons can be requested on the home page.');
})();
