const {createRequire}=require('module');
const [NP,SRC,OUT]=process.argv.slice(2);
const d3=createRequire(NP+'/x.js')('d3'); const fs=require('fs');
function fix(g){const f={type:'Feature',geometry:g};
  if(d3.geoArea(f)>2*Math.PI){const rev=r=>r.slice().reverse();
    if(g.type==='Polygon')g.coordinates=g.coordinates.map(rev);else g.coordinates=g.coordinates.map(p=>p.map(rev));}}
const rd=f=>JSON.parse(fs.readFileSync(SRC+'/'+f));
const w=(f,o)=>fs.writeFileSync(OUT+'/'+f,JSON.stringify(o));
for(const f of ['countries.simp.json','land110.json','land50.json']){
  const j=rd(f); j.features.forEach(x=>x.geometry&&fix(x.geometry));
  w({'countries.simp.json':'countries.json','land110.json':'land110.json','land50.json':'land50.json'}[f],j);}
const a=rd('admin1.simp.json'); const by={}, idx=[];
for(const f of a.features){ if(!f.geometry) continue; fix(f.geometry); const p=f.properties;
  (by[p.c]=by[p.c]||[]).push(f); idx.push([p.id,p.name,p.c,p.cn,Math.round(p.area)]);}
for(const c in by){ w('admin1/'+c+'.json',{type:'FeatureCollection',features:by[c].map(f=>({type:'Feature',id:f.properties.id,properties:{id:f.properties.id,name:f.properties.name,area:f.properties.area,c:f.properties.c,cn:f.properties.cn},geometry:f.geometry}))});}
w('admin1-index.json',idx); console.log(Object.keys(by).length,idx.length);
