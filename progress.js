// How two copies of a learner's progress become one. The only merge code on the site: account.js uses it
// to sync a signed-in learner's devices, app.js to restore a backup file. Pure functions, no page access;
// tested by tools/test-progress.js. Every list keeps the newer side per item:
//   attempts  by test and date, all kept          cur    the unfinished run, dated by curU
//   ql, fl    per question, by date                plan   by plan.u         fp  newest date
//   study     per test and question, by at[id]; a submitted answer beats one not submitted;
//             study[k].rs is the test's own Reset and drops what the other side saved before it
//   rs        the home page's Reset: drops everything the other side saved before it
// A result keeps the first copy's order, so merging a copy that adds nothing gives back the same text
// (account.js compares texts to see whether anything changed).
(function(root){
  'use strict';
  function copy(o){return JSON.parse(JSON.stringify(o));}
  function obj(o){return !!o&&typeof o==='object'&&!Array.isArray(o);}
  function newer(a,b){return String(a||'')>String(b||'');}
  function validProg(p){return !!p&&p.v===1&&Array.isArray(p.attempts);}
  function validLearn(p){return !!p&&p.v===1&&obj(p.done);}
  function entry(v){return Array.isArray(v)&&(v[0]===0||v[0]===1);}

  // ---- Study mode, one test: {sel:{id:[...]}, sub:[ids], rev:[ids], at:{id:date}, rs, as, y} ----
  function dropOld(s,t){s=copy(s);var at=s.at||{},keep=function(id){return newer(at[id],t);};
    Object.keys(s.sel||{}).forEach(function(id){if(!keep(id))delete s.sel[id];});
    s.sub=(s.sub||[]).filter(keep);s.rev=(s.rev||[]).filter(keep);
    Object.keys(at).forEach(function(id){if(!keep(id))delete at[id];});return s;}
  function put(list,id,on){var i=list.indexOf(id);if(on&&i<0)list.push(id);if(!on&&i>=0)list.splice(i,1);}
  function mergeStudy(l,r){
    if(!obj(r))return l;if(!obj(l))return r;
    var rs=newer(r.rs,l.rs)?r.rs:l.rs;
    if(rs){if(l.rs!==rs)l=dropOld(l,rs);if(r.rs!==rs)r=dropOld(r,rs);}
    var o=copy(l),R={sel:r.sel||{},sub:r.sub||[],rev:r.rev||[],at:r.at||{}},ids={};
    if(rs)o.rs=rs;o.sel=o.sel||{};o.sub=o.sub||[];o.rev=o.rev||[];
    [Object.keys(R.sel),R.sub,R.rev,Object.keys(R.at)].forEach(function(a){a.forEach(function(id){ids[id]=1;});});
    Object.keys(ids).forEach(function(id){var at=o.at||{},has=at[id]||o.sel[id]||o.sub.indexOf(id)>=0||o.rev.indexOf(id)>=0,
        ls=o.sub.indexOf(id)>=0,rs_=R.sub.indexOf(id)>=0;
      if(has&&(ls!==rs_?ls:!newer(R.at[id],at[id])))return;// this side's answer stays
      if(R.sel[id])o.sel[id]=R.sel[id];else delete o.sel[id];
      put(o.sub,id,rs_);put(o.rev,id,R.rev.indexOf(id)>=0);
      if(R.at[id]){o.at=at;at[id]=R.at[id];}else if(at[id])delete at[id];});
    return o;}

  // Only what a side recorded after time t (the home page's Reset on the other side).
  function since(p,t){var o=copy(p);o.attempts=o.attempts.filter(function(a){return newer(a&&a.d,t);});
    ['ql','fl'].forEach(function(k){if(o[k])Object.keys(o[k]).forEach(function(id){if(!entry(o[k][id])||!newer(o[k][id][1],t))delete o[k][id];});});
    if(!newer(o.fp,t))delete o.fp;
    if(o.study)Object.keys(o.study).forEach(function(k){var s=dropOld(o.study[k]||{},t);if(Object.keys(s.at||{}).length||newer(s.rs,t))o.study[k]=s;else delete o.study[k];});
    if(!newer(o.curU,t)){o.cur=null;delete o.curU;}
    return o;}
  function mergeProg(l,r){
    if(!validProg(r))return l;if(!validProg(l))return r;
    var rs=newer(r.rs,l.rs)?r.rs:l.rs;
    if(rs){if(l.rs!==rs)l=since(l,rs);if(r.rs!==rs)r=since(r,rs);}
    var o=copy(l),have={},n=o.attempts.length;if(rs)o.rs=rs;
    o.attempts.forEach(function(a){have[a.t+'|'+a.d]=1;});
    r.attempts.forEach(function(a){if(a&&typeof a.t==='number'&&a.d&&!have[a.t+'|'+a.d]){o.attempts.push(a);have[a.t+'|'+a.d]=1;}});
    if(o.attempts.length>n)o.attempts.sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:0;});
    // The unfinished run: the side that changed it last wins, a discard included (cur null, curU set).
    // Rows from before curU existed keep any run.
    if(l.curU||r.curU){if(newer(r.curU,l.curU)){o.cur=r.cur||null;o.curU=r.curU;}}
    else if(!o.cur&&r.cur)o.cur=r.cur;
    if(obj(r.plan)&&newer(r.plan.u,o.plan&&o.plan.u))o.plan=r.plan;// a removal keeps its date
    if(obj(r.study)){o.study=o.study||{};Object.keys(r.study).forEach(function(k){if(obj(r.study[k]))o.study[k]=mergeStudy(o.study[k],r.study[k]);});}
    // [2] is the version of a rewritten test: the higher one wins, then the newer answer.
    if(obj(r.ql)){o.ql=o.ql||{};Object.keys(r.ql).forEach(function(id){var v=r.ql[id],w=o.ql[id];
      if(entry(v)&&(!w||(v[2]||1)>(w[2]||1)||((v[2]||1)===(w[2]||1)&&newer(v[1],w[1]))))o.ql[id]=v;});}
    if(typeof r.fp==='string'&&newer(r.fp,o.fp))o.fp=r.fp;
    if(obj(r.fl)){o.fl=o.fl||{};Object.keys(r.fl).forEach(function(id){var v=r.fl[id];if(entry(v)&&(!o.fl[id]||newer(v[1],o.fl[id][1])))o.fl[id]=v;});}
    return o;}
  function mergeLearn(l,r){
    if(!validLearn(r))return l;if(!validLearn(l))return r;
    var o=copy(l);o.ck=o.ck||{};
    Object.keys(r.done).forEach(function(id){var d=r.done[id];if(!o.done[id]||(d&&String(d)<String(o.done[id])))o.done[id]=d;});
    if(r.ck)Object.keys(r.ck).forEach(function(k){if(r.ck[k])o.ck[k]=r.ck[k];});
    return o;}
  function merge(k,l,r){if(r==null)return l;if(l==null)return r;return /-learn$/.test(k)?mergeLearn(l,r):mergeProg(l,r);}

  // A backup file f into the progress l of this browser. Someone restores a backup to get things back, so
  // a Reset here does not drop what the file holds, and an unfinished run or a test's study answers
  // from the file are used when there are none here, dated now so account sync keeps them.
  function restore(l,f,now){f=copy(f);
    f.attempts=(f.attempts||[]).filter(function(a){return a&&typeof a.t==='number'&&typeof a.c==='number'&&typeof a.n==='number'&&a.d;});
    f.v=1;if(l.rs)f.rs=l.rs;else delete f.rs;
    if(!l.cur&&f.cur&&Array.isArray(f.cur.ids))f.curU=now;else{f.cur=null;delete f.curU;}
    if(obj(f.study))Object.keys(f.study).forEach(function(k){var s=f.study[k],h=(l.study||{})[k];if(!obj(s)){delete f.study[k];return;}
      delete s.rs;if(h&&h.rs)s.rs=h.rs;
      if(!h||!(Object.keys(h.sel||{}).length||(h.sub||[]).length)){s.at={};[Object.keys(s.sel||{}),s.sub||[],s.rev||[]].forEach(function(a){a.forEach(function(id){s.at[id]=now;});});}});
    else delete f.study;
    return mergeProg(l,f);}
  root.CPProgress={merge:merge,restore:restore};
})(typeof window!=='undefined'?window:globalThis);
