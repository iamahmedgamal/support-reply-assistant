function patch3(L){
  const P=JSON.parse(JSON.stringify(L)),AT='2026-12-31T00:00:00Z';let n=0;
  const NA='(?<![\u0600-\u06FF])',NZ='(?![\u0600-\u06FF])';
  const RULES=[[new RegExp(NA+'(اعلى|اخرى|احد|ادنى|اثناء|ام)'+NZ,'g'),m=>({'اعلى':'أعلى','اخرى':'أخرى','احد':'أحد','ادنى':'أدنى','اثناء':'أثناء','ام':'أم'})[m]],
   [new RegExp(NA+'(و?)(الالغاء|اضافة|ارجاع)'+NZ,'g'),(m,w,x)=>w+({'الالغاء':'الإلغاء','اضافة':'إضافة','ارجاع':'إرجاع'})[x]],
   [new RegExp(NA+'(نقد|مسبق)ا'+NZ,'g'),'$1ًا']];
  for(const c of P.cases)for(const r of c.replies){const b=JSON.stringify(r.ready);for(const k of ['m','f'])if(r.ready[k])for(const [a,x] of RULES)r.ready[k]=r.ready[k].replace(a,x);if(JSON.stringify(r.ready)!==b){n++;r.edited={at:AT,by:'owner',note:'PATCH3: همزات وتنوين'};}}
  P.generated_at=AT;return {P,n};
}
if(typeof module!=='undefined')module.exports={patch3};
