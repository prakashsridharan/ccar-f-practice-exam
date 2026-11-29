// Moves each Udemy practice-test question's "Resources: <a href=...>title</a>" line out of the
// Overall Explanation into the question's Resources field, where links open in a new tab (an
// explanation link opens in the same tab and ends the learner's test).
//
// Run in the browser console on any udemy.com instructor page while signed in as the instructor
// (it uses the same api-2.0 requests as Udemy's own editor). Course ids are in the "Edit / manage
// course" links on https://www.udemy.com/instructor/courses/ (2026-11-29: CCAO-F 7466521,
// CCDV-F 7466237, CCDV-P 7442073, CCAR-F 7370837, CCAR-P 7364963).
//
//   await cpMoveResources(7466521)                 // dry run: counts only, saves nothing
//   await cpMoveResources(7466521, {apply: true})  // saves, about one question per second
//   window.__cpState                               // progress while it runs
//
// Resources are stored as prompt.links = ["[Title](URL)"]. A PATCH must also send
// assessment_type, correct_response and section, or Udemy answers 400. Udemy's sanitizer turns
// <b> into <strong> on save (looks the same). Questions with no inline link, or that already have a
// Resources link, are skipped (an inline line next to an existing link is just removed).
// Udemy refuses edits to a PUBLISHED practice test (400 "You can only edit assessments for drafts of
// practice tests"): unpublish the tests first (Prakash does this in the course), run, then publish
// them again. A draft course's tests can be edited directly.
// Used 2026-11-29: CCAO-F (draft) 350/350, CCDV-F (tests unpublished) 350/350, no errors.
async function cpMoveResources(courseId,{apply=false,delay=800}={}){
  const g=async u=>{const r=await fetch(u,{credentials:'include'});if(!r.ok)throw new Error(u+' '+r.status);return r.json();};
  const RE=/(?:<br\s*\/?>\s*)*Resources:\s*<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*$/;
  const st=window.__cpState={course:courseId,apply,done:0,changed:0,stripOnly:0,skipNoLink:0,skipHasLink:0,errors:[],finished:false,quizzes:[]};
  const csrf=(document.cookie.match(/csrftoken=([^;]+)/)||[])[1];
  const quizzes=(await g('/api-2.0/courses/'+courseId+'/instructor-curriculum-items/?page_size=100&fields[quiz]=id,title,type,num_assessments')).results.filter(x=>x._class==='quiz'&&x.type==='practice-test');
  for(const q of quizzes){const qs={id:q.id,n:0,changed:0};st.quizzes.push(qs);
    const list=(await g('/api-2.0/quizzes/'+q.id+'/assessments/?page_size=250&fields[assessment]=@all')).results;
    for(const a of list){qs.n++;st.done++;const p=a.prompt||{},m=(p.explanation||'').match(RE),has=(p.links||[]).length>0;
      if(!m){has?st.skipHasLink++:st.skipNoLink++;continue;}
      const prompt=Object.assign({},p,{explanation:p.explanation.slice(0,m.index)});
      if(has)st.stripOnly++;
      else{prompt.links=['['+m[2].replace(/<[^>]+>/g,'').replace(/&amp;/g,'&')+']('+m[1]+')'];prompt.relatedLectureIds=p.relatedLectureIds||[];st.changed++;}
      qs.changed++;
      if(!apply)continue;
      try{const r=await fetch('/api-2.0/quizzes/'+q.id+'/assessments/'+a.id+'/',{method:'PATCH',credentials:'include',
          headers:{'Content-Type':'application/json','X-CSRFToken':csrf,'X-Requested-With':'XMLHttpRequest'},
          body:JSON.stringify({assessment_type:a.assessment_type,prompt,correct_response:a.correct_response,section:a.section})});
        if(!r.ok)st.errors.push(a.id+': '+r.status+' '+(await r.text()).slice(0,120));}catch(e){st.errors.push(a.id+': '+e.message);}
      await new Promise(r=>setTimeout(r,delay));}}
  st.finished=true;return st;
}
