const {createRequire}=require('module');
const NP=process.argv[2], NE=process.argv[3], OUT=process.argv[4];
const rq=createRequire(NP+'/x.js'); const d3=rq('d3'); const fs=require('fs');
const R=6371.0088;
function fix(g){ // make exteriors clockwise for d3 (area < 2pi)
  const f={type:'Feature',geometry:g,properties:{}};
  if(d3.geoArea(f)>2*Math.PI){ const rev=r=>r.slice().reverse();
    if(g.type==='Polygon') g.coordinates=g.coordinates.map(rev);
    else g.coordinates=g.coordinates.map(p=>p.map(rev)); }
  return g;}
function area(g){return d3.geoArea({type:'Feature',geometry:g})*R*R;}
const c=JSON.parse(fs.readFileSync(NE+'/ne_50m_admin_0_countries.geojson'));
const cf=[]; for(const f of c.features){const p=f.properties; if(!f.geometry) continue; fix(f.geometry);
  cf.push({type:'Feature',id:p.ADM0_A3,properties:{id:p.ADM0_A3,name:p.NAME_LONG||p.NAME,area:Math.round(area(f.geometry)),cont:p.CONTINENT},geometry:f.geometry});}
fs.writeFileSync(OUT+'/countries.raw.json',JSON.stringify({type:'FeatureCollection',features:cf}));
const a=JSON.parse(fs.readFileSync(NE+'/ne_10m_admin_1_states_provinces.geojson'));
const af=[]; for(const f of a.features){const p=f.properties; if(!f.geometry) continue; fix(f.geometry);
  af.push({type:'Feature',properties:{id:p.adm1_code,name:p.name,c:p.adm0_a3,cn:p.admin,type:p.type_en||'',area:Math.round(area(f.geometry))},geometry:f.geometry});}
fs.writeFileSync(OUT+'/admin1.raw.json',JSON.stringify({type:'FeatureCollection',features:af}));
console.log(cf.length,af.length);
