#!/usr/bin/env node
// Tests of /progress.js, the merge rules for account sync and backup files.   node tools/test-progress.js
const fs=require('fs'),path=require('path'),vm=require('vm');const c={};c.window=c;vm.createContext(c);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','progress.js'),'utf8'),c);
const J=x=>JSON.stringify(x),C=x=>JSON.parse(J(x)),P=o=>Object.assign({v:1,attempts:[],cur:null,ql:{}},o);
const m=(l,r)=>C(c.CPProgress.merge('x-progress',l,r)),res=(l,f)=>C(c.CPProgress.restore(l,f,'2026-06-01'));
let bad=0;const t=(n,a,b)=>{const ok=J(a)===J(b===undefined?true:b);if(!ok)bad++;console.log(ok?'PASS':'FAIL',n,ok?'':J(a)+' != '+J(b));};
const D=n=>'2026-01-'+String(n).padStart(2,'0'),A=(t_,d,o)=>Object.assign({t:t_,d,c:1,n:2},o);
// n answered questions, dated d (null = saved before dates existed)
const S=(from,n,d,o)=>{const s={sel:{},sub:[],rev:[],as:0,y:0};for(let i=from;i<from+n;i++){s.sel['Q'+i]=['A'];s.sub.push('Q'+i);if(d)(s.at=s.at||{})['Q'+i]=D(d);}return Object.assign(s,o);};
const st=(l,r)=>m(P({study:{1:l}}),P({study:{1:r}})).study[1];
// Study
for(const [n,d] of [['dated',5],['undated',null]]){t('5 on a laptop, 40 on a phone: 45, '+n,st(S(41,5,d),S(1,40,d)).sub.length,45);t('and the other way, '+n,st(S(1,40,d),S(41,5,d)).sub.length,45);t('same questions: 40, '+n,st(S(1,5,d),S(1,40,d)).sub.length,40);}
const one=(a,sub,d,rev)=>({sel:a?{Q1:[a]}:{},sub:sub?['Q1']:[],rev:rev?['Q1']:[],as:0,y:0,at:{Q1:D(d)}});
for(const [n,f] of [['l,r',(a,b)=>st(a,b)],['r,l',(a,b)=>st(b,a)]]){
 t('newer choice wins '+n,f(one('A',0,1),one('B',0,2)).sel.Q1,['B']);t('newer deselect wins '+n,f(one('A',0,1),one('',0,2)).sel,{});
 t('submitted beats a newer choice '+n,f(one('A',1,1),one('B',0,2)).sel.Q1,['A']);t('newer Hide wins '+n,f(one('A',1,1,1),one('A',1,2,0)).rev,[]);
 t('test Reset drops older answers '+n,f(S(1,40,3),{rs:D(4),sel:{},sub:[],rev:[]}).sub.length,0);t('test Reset drops undated answers '+n,f(S(1,40,null),{rs:D(4),sel:{},sub:[],rev:[]}).sub.length,0);
 t('test Reset keeps later answers '+n,f(S(1,3,5),S(9,1,6,{rs:D(4)})).sub.length,4);}
t('other tests are untouched',Object.keys(m(P({study:{1:S(1,2,1)}}),P({study:{2:S(5,1,1)}})).study),['1','2']);
t('scroll and filter stay local',[st(S(1,1,1,{y:50,as:2}),S(2,1,2,{y:9,as:1})).y,st(S(1,1,1,{as:2}),S(2,1,2,{as:1})).as],[50,2]);
// Same text when nothing is new, or every sync would report a change
const big=P({attempts:[A(1,D(1))],ql:{Q1:[1,D(1)]},fl:{Q2:[1,D(1)]},study:{1:S(1,10,2)},plan:{u:D(1)},curU:D(1),fp:D(1)});
t('merging the same copy changes nothing',J(m(big,C(big))),J(big));const a=m(P({study:{1:S(1,5,1)}}),big),b=m(big,a);t('settles after one round',J(m(b,a)),J(b));
t('both devices end with the same answers',st(S(1,5,1),S(4,9,2)).sub.slice().sort(),st(S(4,9,2),S(1,5,1)).sub.slice().sort());
// The rest
t('attempts are joined in date order',m(P({attempts:[A(1,D(3)),A(1,D(5))]}),P({attempts:[A(1,D(3)),A(2,D(4))]})).attempts.map(x=>x.d),[D(3),D(4),D(5)]);
t('newer answer wins',m(P({ql:{Q1:[1,D(1)]}}),P({ql:{Q1:[0,D(2)]}})).ql.Q1,[0,D(2)]);t('higher test version wins',m(P({ql:{Q1:[1,D(9)]}}),P({ql:{Q1:[0,D(2),2]}})).ql.Q1,[0,D(2),2]);
t('newer flag wins, a removal too',m(P({fl:{a:[1,D(1)]}}),P({fl:{a:[0,D(2)],c:[1,D(1)]}})).fl,{a:[0,D(2)],c:[1,D(1)]});
t('a discarded run stays discarded',m(P({curU:D(2)}),P({cur:{ids:[1]},curU:D(1)})).cur,null);t('newer run wins',m(P({curU:D(1)}),P({cur:{ids:[1]},curU:D(2)})).cur,{ids:[1]});
t('newer plan wins, a removal too',m(P({plan:{date:'x',u:D(1)}}),P({plan:{u:D(2)}})).plan,{u:D(2)});t('newest fp',m(P({}),P({fp:D(2)})).fp,D(2));
const old=P({attempts:[A(1,D(1)),A(1,D(8))],ql:{a:[1,D(1)],b:[1,D(8)]},fl:{a:[1,D(1)]},fp:D(1),cur:{ids:[1]},curU:D(1),study:{1:S(1,5,1),2:S(1,2,8),3:S(1,2,null)}});
for(const [n,x] of [['l,r',m(P({rs:D(5),curU:D(5)}),old)],['r,l',m(old,P({rs:D(5),curU:D(5)}))]])t('Reset drops everything older '+n,[x.attempts.length,Object.keys(x.ql),Object.keys(x.fl||{}),x.fp||'',x.cur,Object.keys(x.study||{})],[1,['b'],[],'',null,['2']]);
t('bad data is ignored',J(m(big,null))+J(m(big,{v:2})),J(big)+J(big));
const L=(l,r)=>C(c.CPProgress.merge('x-learn',l,r));t('lessons done anywhere stay done',L({v:1,done:{'1.1':D(2)}},{v:1,done:{'1.1':D(1),'1.2':D(3)}}).done,{'1.1':D(1),'1.2':D(3)});
// Backup files
const f=P({attempts:[A(1,D(1)),{t:1,d:D(2)}],ql:{a:[1,D(1)]},cur:{ids:[1]},curU:D(1),study:{1:S(1,5,null,{rs:D(1)})},plan:{date:'x',u:D(1)}});
const back=res(P({rs:D(9),curU:D(9),study:{1:{rs:D(9)}}}),f);t('restore after a Reset brings everything back',[back.attempts.length,back.ql.a,back.cur,back.study[1].sub.length,back.plan.date],[1,[1,D(1)],{ids:[1]},5,'x']);
t('and sync does not drop it again',[m(P({rs:D(9),curU:D(9),study:{1:{rs:D(9)}}}),back).study[1].sub.length,m(back,P({rs:D(9),curU:D(9),study:{1:{rs:D(9)}}})).cur],[5,{ids:[1]}]);
t('restore keeps the run here',res(P({cur:{ids:[2]},curU:D(1)}),Object.assign(C(f),{curU:D(9)})).cur,{ids:[2]});t('restore adds study answers',res(P({study:{1:S(6,2,3)}}),f).study[1].sub.length,7);
t('a reset in the file does not delete anything here',res(P({attempts:[A(1,D(3))]}),Object.assign(C(f),{rs:D(8)})).attempts.length,2);
console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
