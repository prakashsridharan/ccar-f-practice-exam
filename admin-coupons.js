// The "Users and coupons" tab of /admin/ (admin.js calls CPCouponAdmin(rpc, table) the first time it opens).
// Registered users: site accounts (account_list(), schema.sql section 10). Coupons: one offer per course. Requests: who asked, sent, opened. Send email: emails 2 and 3 go out
// only from here, by hand. Settings: postal address, new course link, daily limit. Everything is
// checked again by the database (schema.sql section 8) and the Edge Function "coupon". Addresses and
// texts are shown with textContent; the email preview runs in a sandboxed frame.
window.CPCouponAdmin=function(rpc,table){
  'use strict';
  var FN='https://vuzdypmlfpeslsfezapd.supabase.co/functions/v1/coupon';
  var $=function(id){return document.getElementById(id);},EX=JSON.parse($('cp-exams').textContent),D=null,urls={};
  function el(tag,attrs,kids){var e=document.createElement(tag);for(var k in attrs||{}){if(k==='text')e.textContent=attrs[k];else if(k==='on')for(var ev in attrs.on)e.addEventListener(ev,attrs.on[ev]);else e.setAttribute(k,attrs[k]);}(kids||[]).forEach(function(c){e.appendChild(typeof c==='string'?document.createTextNode(c):c);});return e;}
  function exam(id){return EX.filter(function(x){return x.id===id;})[0]||{id:id,code:id,name:id};}
  function say(id,msg,bad){var n=$(id);n.textContent=msg;n.className='cpa-st'+(bad?' bad':'');}
  function day(s){return String(s||'').slice(0,10);}
  function fn(body){return window.CPAccount.session().then(function(s){if(!s)throw new Error('Sign in again.');
    return fetch(FN,{method:'POST',headers:{Authorization:'Bearer '+s.token,'Content-Type':'application/json'},body:JSON.stringify(body)});}).then(function(r){return r.json();});}
  function load(){return rpc('coupon_admin').then(function(v){D=v;},function(){D=null;}).then(draw);}
  document.querySelectorAll('.cpa-sub').forEach(function(b){b.addEventListener('click',function(){
    document.querySelectorAll('.cpa-sub').forEach(function(x){x.classList.toggle('on',x===b);});
    document.querySelectorAll('.cpa-p').forEach(function(p){p.hidden=p.getAttribute('data-s')!==b.getAttribute('data-s');});});});
  function draw(){
    if(!D){$('cpa-offers').textContent='Not available. Run section 8 of schema.sql in Supabase if this is new.';return;}
    offers();requests();if(!sub.value&&!bod.value)mailText();people();// a reload keeps text being edited
    $('cpa-postal').value=D.settings.postal||'';$('cpa-curl').value=D.settings.course_url||'';$('cpa-max').value=D.settings.daily_max||'70';}

  // ---- Coupons ----
  // A row with unsaved changes is kept as it is when another row is saved.
  // Save is grey until something differs from what is stored, blue while there is something to save.
  var dirty={},done='';
  function offers(){var box=$('cpa-offers');box.textContent='';
    EX.forEach(function(x){if(dirty[x.id]){box.appendChild(dirty[x.id]);return;}
      var o=D.offers.filter(function(y){return y.course===x.id;})[0];
      var st=!o?'No coupon':!o.active?'Off':o.live?'Live':o.used>=o.cap?'Limit reached':'Ended';
      var link=el('input',{type:'text','aria-label':x.code+' coupon link or code',placeholder:'Coupon link, or just the code',value:o?o.url:''}),
        until=el('input',{type:'date','aria-label':x.code+' last day',value:o?o.until:''}),cap=el('input',{type:'number',min:'1','aria-label':x.code+' limit',value:o?o.cap:100}),
        on=el('input',{type:'checkbox'}),msg=el('span',{'class':'cpa-st',role:'status'}),save=el('button',{type:'submit','class':'adm-fbf',text:'Save',disabled:''});
      on.checked=o?o.active:true;if(done===x.id){msg.textContent='Saved.';done='';}
      var now=function(){return [link.value.trim(),until.value,cap.value,on.checked].join('|');},was=now();
      box.appendChild(el('form',{'class':'cpa-o',on:{input:function(){var ch=now()!==was;save.disabled=!ch;save.classList.toggle('go',ch);msg.textContent='';if(ch)dirty[x.id]=this;else delete dirty[x.id];},submit:function(e){e.preventDefault();
        var u=link.value.trim();
        if(/^[A-Za-z0-9._-]+$/.test(u)&&urls[x.id])u=urls[x.id]+'?couponCode='+u;
        // Keep only the course and the code: Udemy's share links can carry tracking parameters.
        var m=u.match(/^https:\/\/www\.udemy\.com\/course\/([A-Za-z0-9_-]+)\/?\?(?:.*&)?couponCode=([A-Za-z0-9._-]+)/);
        function err(t){msg.textContent=t;msg.className='cpa-st bad';}
        if(!m){err('Paste the full Udemy coupon link.');return;}
        var own=(urls[x.id]||'').match(/\/course\/([^\/]+)/);if(own&&own[1]!==m[1]){err('That link is for a different course.');return;}
        if(!until.value){err('Choose the last day.');return;}
        save.disabled=true;
        rpc('coupon_save',{p_course:x.id,p_code:x.code,p_name:x.name,p_url:'https://www.udemy.com/course/'+m[1]+'/?couponCode='+m[2],p_until:until.value,p_cap:+cap.value||100,p_active:on.checked})
          .then(function(ok){if(!ok)throw 0;delete dirty[x.id];done=x.id;return load();}).catch(function(){save.disabled=false;err('Not saved. Try again.');});}}},
        [el('b',{text:x.code}),el('span',{'class':'cpa-b '+(o&&o.live?'live':''),text:st}),el('span',{'class':'cpa-u',text:o?o.used+' of '+o.cap+' requested':''}),
          el('label',{'class':'cpa-w'},['Link',link]),el('label',{},['Last day',until]),el('label',{},['Limit',cap]),el('label',{'class':'cpa-c'},[on,'Offer it']),save,msg]));});}

  // ---- Requests ----
  function status(r){return r.sent_at?'Sent':r.error==='queued'||r.error==='quota'?'Waiting (daily limit)':r.error?'Failed: '+r.error:'Not sent';}
  var HEAD=['Date','Email','Test','Course','Coupon email','Opened','Tips and news','Email 2','Email 3'];
  function cells(r){return [day(r.created_at),r.email,r.is_test?'Test':'-',r.code,status(r),day(r.opened_at)||'-',r.optin,day(r.tips_at)||'-',day(r.course_at)||'-'];}
  function requests(){var R=D.requests,real=R.filter(function(r){return !r.is_test;}),w=R.filter(function(r){return !r.sent_at;}).length;
    var by={};real.forEach(function(r){var b=by[r.code]=by[r.code]||[r.code,0,0,0,0];b[1]++;if(r.sent_at)b[2]++;if(r.opened_at)b[3]++;if(r.optin==='yes')b[4]++;});
    $('cpa-n').textContent='('+real.length+(real.length<R.length?', '+(R.length-real.length)+' test':'')+')';
    if(R.length){if(!real.length)$('cpa-tot').textContent='Only tests so far.';else table('cpa-tot',Object.keys(by).map(function(k){return by[k];}),['Course','Requests','Sent','Opened','Tips and news'],function(x){return x;});table('cpa-req',R,HEAD,cells);}
    else{$('cpa-tot').textContent='';$('cpa-req').textContent='No requests yet.';}
    $('cpa-wait').hidden=!w;$('cpa-wait').textContent='Send '+w+' waiting coupon'+(w===1?'':'s');$('cpa-left').textContent=D.left+' emails left today (resets at midnight UTC). '+'Site accounts that agreed to tips and news without asking for a coupon: '+(D.members||[]).length+' (listed under Email 3).';}
  $('cpa-wait').addEventListener('click',function(){var b=this;b.disabled=true;say('cpa-rst','Sending...');
    fn({a:'waiting'}).then(function(r){say('cpa-rst',r.error||('Sent '+r.sent+'.'+(r.failed?' Not sent: '+r.failed+' ('+r.reason+').':'')),!!(r.error||r.failed));return load();}).catch(function(){say('cpa-rst','Could not reach the email service.',true);}).then(function(){b.disabled=false;});});
  function csv(name,head,rows){
    // A cell that starts like a formula gets a ' in front, so a spreadsheet shows it as text.
    var q=function(v){v=String(v==null?'':v);if(/^\s*[=+\-@]/.test(v)&&v!=='-')v="'"+v;return '"'+v.replace(/"/g,'""')+'"';};
    var a=el('a',{href:URL.createObjectURL(new Blob([[head].concat(rows).map(function(r){return r.map(q).join(',');}).join('\n')],{type:'text/csv'})),download:name+'-'+new Date().toISOString().slice(0,10)+'.csv'});
    document.body.appendChild(a);a.click();a.remove();}
  $('cpa-csv').addEventListener('click',function(){if(D&&D.requests.length)csv('topicready-coupon-requests',HEAD,D.requests.map(cells));});

  // ---- Registered users ----
  // Loaded apart from the coupons, so this list and the rest of the tab do not depend on each other.
  var U=null,UHEAD=['Joined','Email','Signs in with','Last sign-in','Saved progress','Coupons asked','Tips and news'];
  function user(u){return [day(u.created_at),u.email,u.provider==='google'?'Google':'Email',day(u.last_sign_in_at)||'Never',day(u.progress_at)||'-',u.coupons,u.optin];}
  function users(){var q=$('cpa-uq').value.trim().toLowerCase(),L=(U||[]).filter(function(u){return !q||String(u.email).toLowerCase().indexOf(q)>=0;});
    $('cpa-un').textContent=U?'('+U.length+')':'';
    if(!U)$('cpa-users').textContent='Not available. Run section 10 of schema.sql in Supabase if this is new.';
    else if(!L.length)$('cpa-users').textContent=U.length?'No account matches.':'No accounts yet.';
    else table('cpa-users',L,UHEAD,user);}
  $('cpa-uq').addEventListener('input',function(){if(U)users();});
  $('cpa-ucsv').addEventListener('click',function(){if(U&&U.length)csv('topicready-registered-users',UHEAD,U.map(user));});
  rpc('account_list').then(function(v){U=Array.isArray(v)?v:null;},function(){}).then(users);
  $('cpa-del').addEventListener('submit',function(e){e.preventDefault();var m=$('cpa-dele').value.trim();if(!m||!confirm('Delete '+m+' and all their coupon requests? This cannot be undone.'))return;
    rpc('mail_forget',{p_email:m}).then(function(ok){say('cpa-rst',ok?'Deleted.':'No such address.',!ok);if(ok){$('cpa-dele').value='';return load();}}).catch(function(){say('cpa-rst','Not deleted. Try again.',true);});});

  // ---- Send email ----
  var kind=$('cpa-kind'),course=$('cpa-course'),sub=$('cpa-sub'),bod=$('cpa-body'),days=$('cpa-days');
  EX.forEach(function(x){course.appendChild(el('option',{value:x.id,text:x.code}));});
  function key(){return kind.value==='tips'?course.value:'';}
  function saved(){return (D.templates||[]).filter(function(t){return t.kind===kind.value&&t.course===key();})[0]||{subject:'',body:''};}
  function mailText(){var t=saved();sub.value=t.subject;bod.value=t.body;$('cpa-cw').hidden=kind.value!=='tips';$('cpa-people').hidden=kind.value==='coupon';$('cpa-prev').hidden=true;}
  function change(){if(!D)return;mailText();people();say('cpa-mst','');}
  kind.addEventListener('change',change);course.addEventListener('change',change);days.addEventListener('input',function(){if(D)people();});
  function draft(a){var x=exam(kind.value==='tips'?course.value:'ccar-f');return {a:a,kind:kind.value,course:key(),code:x.code,name:x.name,subject:sub.value,body:bod.value};}
  function store(){if(!sub.value.trim()||!bod.value.trim())return Promise.reject();return rpc('mail_template_save',{p_kind:kind.value,p_course:key(),p_subject:sub.value.trim(),p_body:bod.value.trim()}).then(function(ok){if(!ok)throw 0;
    D.templates=D.templates.filter(function(t){return !(t.kind===kind.value&&t.course===key());}).concat([{kind:kind.value,course:key(),subject:sub.value.trim(),body:bod.value.trim()}]);});}
  $('cpa-save').addEventListener('click',function(){store().then(function(){say('cpa-mst','Saved.');},function(){say('cpa-mst','Not saved. Subject and text are both needed.',true);});});
  $('cpa-pv').addEventListener('click',function(){say('cpa-mst','');fn(draft('preview')).then(function(r){if(r.error){say('cpa-mst',r.error,true);return;}
    $('cpa-ps').textContent=r.subject;$('cpa-pf').srcdoc=r.html;$('cpa-prev').hidden=false;}).catch(function(){say('cpa-mst','Could not reach the email service.',true);});});
  $('cpa-test').addEventListener('click',function(){say('cpa-mst','Sending...');fn(draft('test')).then(function(r){say('cpa-mst',r.error||'Test sent to '+r.to+'.',!!r.error);}).catch(function(){say('cpa-mst','Could not reach the email service.',true);});});
  // Who may get this email: agreed, address confirmed, coupon sent, not had it yet. One row per person for email 3.
  function eligible(){var seen={},min=+days.value||0,all=kind.value==='course'?D.requests.concat((D.members||[]).map(function(m){return {email:m.email,optin:'yes',course_at:m.course_at,created_at:m.optin_at,member:true};})):D.requests;return all.filter(function(r){
    if(r.optin!=='yes'||(kind.value==='tips'?(r.course!==course.value||r.tips_at||!r.sent_at):r.course_at)||seen[r.email])return false;
    if((Date.now()-new Date(r.sent_at||r.created_at))/864e5<min)return false;
    seen[r.email]=1;return true;});}
  function people(){var box=$('cpa-list');box.textContent='';if(kind.value==='coupon')return;var L=eligible();
    if(!L.length)box.textContent='Nobody to send this to yet.';
    L.forEach(function(r){var c=el('input',{type:'checkbox',value:r.email});c.checked=!r.is_test;c.addEventListener('change',count);
      box.appendChild(el('label',{},[c,el('span',{text:r.email}),el('small',{text:r.member?'Site account \u00b7 agreed '+day(r.created_at):(r.is_test?'Test \u00b7 ':'')+r.code+' \u00b7 asked '+Math.floor((Date.now()-new Date(r.created_at))/864e5)+' days ago'+(r.opened_at?' \u00b7 opened the coupon':'')})]));});
    count();}
  function picked(){return [].map.call(document.querySelectorAll('#cpa-list input:checked'),function(c){return c.value;});}
  function count(){var n=picked().length,b=$('cpa-send');b.disabled=!n;b.textContent='Send to '+n+' '+(n===1?'person':'people');}
  $('cpa-none').addEventListener('click',function(){document.querySelectorAll('#cpa-list input').forEach(function(c){c.checked=false;});count();});
  $('cpa-send').addEventListener('click',function(){var L=picked(),b=this;if(!L.length)return;
    if(!D.settings.postal){say('cpa-mst','Add your postal address in Settings first.',true);return;}
    if(kind.value==='course'&&!D.settings.course_url){say('cpa-mst','Add the new course link in Settings first.',true);return;}
    var now=Math.min(L.length,D.left);if(!now){say('cpa-mst','The daily email limit is reached. Try again after midnight UTC.',true);return;}
    if(!confirm('Send "'+sub.value.trim().replace(/\{\{code\}\}/g,exam(course.value).code)+'" to '+now+' '+(now===1?'person':'people')+(now<L.length?' (the daily limit leaves '+(L.length-now)+' for another day)':'')+'? This cannot be undone.'))return;
    b.disabled=true;L=L.slice(0,now);var body={a:'send',kind:kind.value,course:key()},sent=0,failed=0,why='';
    function next(){if(!L.length)return Promise.resolve();say('cpa-mst','Sending... '+sent+' sent');
      return fn(Object.assign({emails:L.splice(0,25)},body)).then(function(r){if(r.error)throw new Error(r.error);sent+=r.sent;failed+=r.failed;if(r.reason)why=r.reason;if(why==='quota')L=[];return next();});}
    // The text on screen is what goes out: save it first.
    store().then(next).then(function(){say('cpa-mst','Sent to '+sent+'.'+(failed?' Not sent: '+failed+' ('+why+'). They stay in the list.':''),!!failed);},
      function(e){say('cpa-mst','Stopped after '+sent+' sent. '+(e&&e.message||'The text could not be saved.'),true);}).then(function(){
        var m=$('cpa-mst').textContent,bad=$('cpa-mst').className;return load().then(function(){$('cpa-mst').textContent=m;$('cpa-mst').className=bad;});});});

  // ---- Settings ----
  $('cpa-set').addEventListener('submit',function(e){e.preventDefault();
    var v=[['postal',$('cpa-postal').value.trim()],['course_url',$('cpa-curl').value.trim()],['daily_max',$('cpa-max').value.trim()]];
    Promise.all(v.map(function(x){return rpc('mail_setting_save',{p_key:x[0],p_value:x[1]});})).then(function(r){var ok=r.every(Boolean);
      say('cpa-sst',ok?'Saved.':'Not all saved. The course link must start with https://www.udemy.com/course/ and the limit must be a number.',!ok);
      if(ok)return load();}).catch(function(){say('cpa-sst','Not saved. Try again.',true);});});

  fetch('/courses.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(c){Object.keys(c).forEach(function(k){if(c[k]&&c[k].udemy)urls[k]=c[k].udemy.url;});},function(){}).then(load);
};
