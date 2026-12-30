// The Messages tab of /admin/ (admin.js calls CPMessages(rpc) the first time it opens): write the message
// bar that every page shows under its header (site.js; schema.sql section 14). The database checks that
// the caller is an admin and that the link is safe; all text is shown with textContent.
window.CPMessages=function(rpc){
  'use strict';
  var $=function(id){return document.getElementById(id);},EX=JSON.parse($('cp-exams').textContent),L=null,cur=null,ask=0;
  var F={body:$('ms-body'),url:$('ms-url'),link:$('ms-link'),kind:$('ms-kind'),aud:$('ms-aud'),from:$('ms-from'),to:$('ms-to')};
  EX.forEach(function(x){var o=document.createElement('option');o.value=x.id;o.textContent='Visitors to '+x.code+' pages';F.aud.appendChild(o);});
  function ist(add){return new Date(Date.now()+(add||0)*864e5).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});}
  function say(t,bad){var s=$('ms-st');s.textContent=t;s.className='cpa-st'+(bad?' bad':'');}
  function val(){return{body:F.body.value.trim(),url:F.url.value.trim(),link:F.link.value.trim(),kind:F.kind.value};}
  function draw(){var v=val();$('ms-c').textContent=F.body.value.length+' of 240';
    var p=$('ms-pv');p.textContent='';if(window.cpMsgBar)p.appendChild(window.cpMsgBar({body:v.body||'Your message appears here.',url:v.url,link:v.link,kind:v.kind}));}
  function fill(m){cur=m||null;m=m||{body:'',url:'',link:'',kind:'info',aud:'all',starts_on:ist(),ends_on:ist(7)};
    F.body.value=m.body;F.url.value=m.url;F.link.value=m.link;F.kind.value=m.kind;F.aud.value=m.aud;F.from.value=m.starts_on;F.to.value=m.ends_on;
    $('ms-again').checked=false;$('ms-agw').hidden=!cur;$('ms-cancel').hidden=!cur;$('ms-h').textContent=cur?'Change message':'New message';$('ms-go').textContent=cur?'Save changes':'Publish';say('');draw();}
  function aud(a){return a==='all'?'Everyone':a==='account'?'Signed-in users':(EX.filter(function(x){return x.id===a;})[0]||{code:a}).code+' pages';}
  function btn(t,f){var b=document.createElement('button');b.type='button';b.className='adm-fbf';b.textContent=t;b.addEventListener('click',f);return b;}
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
  // Forget this browser's copy, so the admin sees a change on the next page at once.
  function fresh(){try{localStorage.removeItem('cp-msg');}catch(e){}return load();}
  function act(fn,id,b){b.disabled=true;rpc(fn,{p_id:id}).then(function(ok){if(!ok)throw 0;ask=0;if(cur&&cur.id===id)fill();return fresh();}).catch(function(){b.disabled=false;say('That did not work. Reload the page and try again.',true);});}
  function list(){var box=$('ms-list');box.textContent='';
    if(!L){box.textContent='Not available. Run section 14 of schema.sql in Supabase if this is new.';$('ms-go').disabled=true;return;}
    $('ms-go').disabled=false;if(!L.length){box.textContent='No messages yet.';return;}
    L.forEach(function(m){var d=el('div','ms-i'),h=el('div','ms-m');
      h.appendChild(el('span','cpa-b'+(m.state==='live'?' live':''),{live:'Live',planned:'Planned',ended:'Ended'}[m.state]));
      h.appendChild(document.createTextNode((m.kind==='important'?'Important':'News')+' · '+aud(m.aud)+' · '+m.starts_on+' to '+m.ends_on));
      d.appendChild(h);d.appendChild(el('p','',m.body+(m.url?' ('+(m.link||'Read more')+': '+m.url+')':'')));
      var f=el('div','adm-ff');
      if(ask===m.id){f.appendChild(el('span','','Delete it everywhere, the past messages page included?'));f.appendChild(btn('Yes, delete',function(){act('site_message_delete',m.id,this);}));f.appendChild(btn('Cancel',function(){ask=0;list();}));}
      else{f.appendChild(btn(m.state==='ended'?'Use again':'Edit',function(){fill(m.state==='ended'?Object.assign({},m,{starts_on:ist(),ends_on:ist(7)}):m);F.body.focus();}));
        if(m.state!=='ended')f.appendChild(btn('End now',function(){act('site_message_end',m.id,this);}));
        f.appendChild(btn('Delete',function(){ask=m.id;list();}));}
      d.appendChild(f);box.appendChild(d);});}
  function load(){return rpc('site_message_admin').then(function(v){L=Array.isArray(v)?v:null;},function(){L=null;}).then(list);}
  Object.keys(F).forEach(function(k){F[k].addEventListener('input',draw);});
  $('ms-cancel').addEventListener('click',function(){fill();});
  $('ms-f').addEventListener('submit',function(e){e.preventDefault();var v=val();
    if(v.body.length<3){say('Write the message first.',true);return;}
    if(v.url&&!/^(\/(?![\/\\])|https:\/\/)\S*$/.test(v.url)){say('The link must start with / (a page on this site) or https://',true);return;}
    if(!F.from.value||!F.to.value||F.to.value<F.from.value){say('The last day must be on or after the first day.',true);return;}
    if(F.to.value<ist()){say('The last day has already passed.',true);return;}
    var was=!!cur;$('ms-go').disabled=true;say('Saving...');
    rpc('site_message_save',{p_id:cur?cur.id:null,p_body:v.body,p_url:v.url,p_link:v.link,p_kind:v.kind,p_aud:F.aud.value,p_from:F.from.value,p_to:F.to.value,p_again:$('ms-again').checked})
      .then(function(id){if(!id)throw 0;var later=F.from.value>ist();fill();return fresh().then(function(){say(was?'Saved.':later?'Saved. It appears on its first day.':'Published. Open pages show it within about 10 minutes.');});})
      .catch(function(){$('ms-go').disabled=false;say('It could not be saved. Your text is still here; try again.',true);});});
  fill();load();
};
