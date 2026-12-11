
import atlas from "../data/atlas.mjs";
import {books} from "../data/sources.mjs";
import {regions,terrains} from "../data/geography.mjs";

export const normalize = value => String(value??"").normalize("NFKC").toLowerCase().replaceAll("ё","е").trim();
const rows = type => atlas.filter(g=>g.id.startsWith(type+"-")).flatMap(g=>g.items.map((name,i)=>({
  id:g.id+"-"+i, name, section:g.section, category:g.name,
  family:g.id.split("-").slice(0,2).join("-")
})));
const addSearch = r => ({...r, query:normalize([r.name,r.section,r.category].join(" "))});
export const jobs=rows("jobs").map(addSearch);
export const params=rows("params").map(addSearch);
const raceRows=rows("races");
const aliases = new Map(raceRows.filter(r=>r.name.includes(" / ")).map(r=>[normalize(r.name.split(" / ")[0]),normalize(r.name.split(" / ").at(-1))]));
for(const [ru,en] of Object.entries({"Иллитиды":"mind flayer","Бехолдеры":"beholder","Аболеты":"aboleth","Нотики":"nothic"}))aliases.set(normalize(ru),en);
const keyOf=name=>name.includes(" / ")?normalize(name.split(" / ").at(-1)):(aliases.get(normalize(name))??normalize(name));
const keys = Object.fromEntries(Object.entries(books).map(([id,[,,list]])=>[id,new Set(list.split("|").map(normalize))]));
export const origins=raceRows.map(r=>{
  const key=keyOf(r.name);
  const booksFor=Object.keys(keys).filter(id=>keys[id].has(key));
  const sets=[...new Set(booksFor.map(id=>books[id][1]))];
  return addSearch({...r,key,books:booksFor,settings:sets});
});
export const bookLabel=id=>books[id]?.[0]??"Источник не размечен";
export const sourceCount=origins.filter(r=>r.books.length).length;
export const bookOptions=Object.entries(books).map(([id,[title]])=>[id,title]).sort((a,b)=>a[1].localeCompare(b[1]));
export const settingOptions=[...new Set(Object.values(books).map(b=>b[1]))].sort();
export const jobOptions=[...new Map(jobs.map(j=>[j.family,j.section])).entries()];
const regionTables=Object.fromEntries(Object.entries(regions).map(([id,[,,table]])=>[id,Object.fromEntries(Object.entries(table).map(([name,value])=>[normalize(name),value]))]));
const terrainTables=Object.fromEntries(Object.entries(terrains).map(([id,[,entries]])=>[id,Object.fromEntries(entries.split("|").map(e=>{const [key,value]=e.split(":");return [normalize(key),Number(value)];}))]));
export const regionOptions=Object.entries(regions).map(([id,[name,setting]])=>[id,name+" ("+setting+")"]);
export const terrainOptions=Object.entries(terrains).map(([id,[name]])=>[id,name]);
export const matches=(search,text)=>search.every(term=>text.includes(term));
export const splitQuery=q=>normalize(q).split(/\s+/).filter(Boolean);
export const uniqueOrigins=[...new Map([...origins].reverse().map(r=>[r.key,r])).values()]
  .sort((a,b)=>a.name.localeCompare(b.name,"ru"));
export const professionOptions=[
 ...jobOptions.map(([id,label])=>({id,label:"Раздел: "+label})),
 ...[...jobs].sort((a,b)=>a.name.localeCompare(b.name,"ru")).map(j=>({id:j.id,label:j.name+" · "+j.category}))
];
export const originOptions=uniqueOrigins.map(r=>({id:r.key,label:r.name}));
export function geography({q="",region="",terrain=""}={}) {
  const tokens=splitQuery(q);
  const rt=regionTables[region],tt=terrainTables[terrain];
  return uniqueOrigins.flatMap(r=>{
    if((rt&&!rt[r.key])||(tt&&!tt[r.key]))return [];
    const places=regionOptions.filter(([id])=>regionTables[id][r.key]>0).map(([,label])=>label);
    const environments=terrainOptions.filter(([id])=>terrainTables[id][r.key]>0).map(([,label])=>label);
    if(!matches(tokens,normalize([r.query,...places,...environments].join(" "))))return [];
    return [{...r,places,environments,regionWeight:rt?.[r.key],terrainWeight:tt?.[r.key]}];
  });
}
export function pools({q="",book="",setting="",region="",terrain="",job="",jobInclude=[],jobExclude=[],originExclude=[],kind="playable",weighted=true}={}) {
  const tokens=splitQuery(q);
  const rt=regionTables[region]; const tt=terrainTables[terrain];
  const wantedBook=r=>!book||(book==="unknown"?!r.books.length:r.books.includes(book));
  const excludes=new Set(originExclude); const allowJobs=new Set(jobInclude); const blockJobs=new Set(jobExclude);
  const rr=origins.filter(r=>!excludes.has(r.key)&&(kind!=="playable"||r.family==="races-1"||r.books.some(id=>id!=="mm25"))
    && wantedBook(r) && (!setting||r.settings.includes(setting))
    && (!rt||rt[r.key]>0) && (!tt||tt[r.key]>0));
  const jj=jobs.filter(j=>(!job||j.family===job)&&(!allowJobs.size||allowJobs.has(j.family)||allowJobs.has(j.id))&&!blockJobs.has(j.family)&&!blockJobs.has(j.id));
  const rm=rr.filter(r=>matches(tokens,r.query));
  const jm=jj.filter(j=>matches(tokens,j.query));
  // Поиск по одной колонке не опустошает другую; при отсутствии совпадений покажи пустой результат.
  const selectedOrigins=tokens.length&&(!jm.length||rm.length)?rm:rr;
  const selectedJobs=tokens.length&&(!rm.length||jm.length)?jm:jj;
  const weightedOrigins=[...new Map(selectedOrigins.map(r=>[r.key,r])).values()].map(r=>({...r,weight:weighted?(rt?.[r.key]??1)*(tt?.[r.key]??1):1}));
  const total=weightedOrigins.reduce((n,r)=>n+r.weight,0);
  return {origins:weightedOrigins.map(r=>({...r,chance:100*r.weight/total})),
    jobs:selectedJobs, matchesOrigins:rm, matchesJobs:jm, total, issue:!rr.length?"origins":(!jj.length?"jobs":(!selectedOrigins.length||!selectedJobs.length?"query":null))};
}
export function pick(list,random=Math.random,skip="") {
  const filtered=list.filter(x=>x.id!==skip);
  const items=filtered.length?filtered:list;
  if(!items.length)return null;
  let roll=random()*items.reduce((sum,row)=>sum+(row.weight??1),0);
  for(const item of items){roll-=item.weight??1;if(roll<0)return item;}
  return items.at(-1);
}
export function generate(pool,count=3,random=Math.random){
  if(!pool.origins.length||!pool.jobs.length)return [];
  const available=[...pool.jobs];
  return Array.from({length:count},()=>{
    const profession=pick(available.length?available:pool.jobs,random);
    const i=available.indexOf(profession);
    if(i>=0)available.splice(i,1);
    return {origin:pick(pool.origins,random),profession};
  });
}
