
import {bookOptions,settingOptions,jobOptions,regionOptions,terrainOptions,pools,generate,pick,bookLabel,jobs,origins,sourceCount} from "./core.mjs";

const ID="npc-atlas-generator";
const defaults={q:"",book:"",setting:"",region:"",terrain:"",job:"",kind:"playable",weighted:true};
const opts={
 book:[["","Все книги"],["unknown","Источник не размечен"],...bookOptions],
 setting:[["","Любой"],...settingOptions.map(x=>[x,x])],
 region:[["","Любой"],...regionOptions], terrain:[["","Любая"],...terrainOptions],
 job:[["","Все профессии"],...jobOptions],
 kind:[["playable","Основные и книжные играбельные"],["all","Весь атлас, включая чудовищ"]]
};
const el=(tag,val="",cls="")=>{const n=document.createElement(tag);n.textContent=val;if(cls)n.className=cls;return n;};
const button=(text,action,index)=>{const b=el("button",text);b.type="button";b.dataset.nag=action;if(index!==undefined)b.dataset.index=index;return b;};
const number=new Intl.NumberFormat("ru",{maximumFractionDigits:2});
const percent=n=>n>0&&n<0.01?"<0,01 %":number.format(n)+" %";
const describe=o=>o.books.length?o.books.map(bookLabel).join("; "):"Источник не размечен";
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
let app;

export class NPCAtlasGenerator extends HandlebarsApplicationMixin(ApplicationV2) {
 static DEFAULT_OPTIONS={id:ID,classes:[ID],window:{title:"Генератор NPC",resizable:true},position:{width:670,height:680}};
 static PARTS={main:{template:"modules/"+ID+"/templates/generator.hbs"}};
 filters={...defaults};
 results=[];
 limits={origins:35,jobs:35};
 _onRender(context,options) {
   super._onRender(context,options);
   const root=this.element.querySelector(".nag");
   if(!root)return;
   for(const [key,values] of Object.entries(opts)){
     const select=root.querySelector('[data-filter="'+key+'"]');
     select.replaceChildren(...values.map(([value,label])=>new Option(label,value)));
   }
   this.syncControls(root);
   root.oninput=e=>{
     const key=e.target.dataset.filter;
     if(!key)return;
     this.filters[key]=e.target.value;
     if(key==="book"&&(e.target.value==="mm25"||e.target.value==="unknown")){
       this.filters.kind="all";this.syncControls(root);
     }
     this.results=[];this.limits={origins:35,jobs:35};this.refresh(root);
   };
   root.onclick=e=>{
     const b=e.target.closest("[data-nag]");
     if(!b||!root.contains(b))return;
     const action=b.dataset.nag;
     const pool=pools(this.filters);
     if(action==="copy"){void this.copy(root,this.results[Number(b.dataset.index)]);return;}
     switch(action){
       case "reset":this.filters={...defaults};this.results=[];this.limits={origins:35,jobs:35};this.syncControls(root);break;
       case "weighted":this.filters.weighted=!this.filters.weighted;this.results=[];break;
       case "roll":this.results=generate(pool);break;
       case "more-origins":this.limits.origins+=35;break;
       case "more-jobs":this.limits.jobs+=35;break;
       case "origin":
       case "profession":{
         const row=this.results[Number(b.dataset.index)];if(!row)break;
         row[action]=pick(action==="origin"?pool.origins:pool.jobs,Math.random,row[action].id);
         break;
       }
       default:return;
     }
     this.refresh(root);
   };
   this.refresh(root);
 }
 syncControls(root){for(const input of root.querySelectorAll("[data-filter]"))input.value=this.filters[input.dataset.filter];}
 refresh(root){
   const pool=pools(this.filters);
   const status=root.querySelector(".nag-status");
   root.querySelector("[data-nag=roll]").disabled=!pool.origins.length||!pool.jobs.length;
   const mode=root.querySelector("[data-nag=weighted]");
   mode.textContent=this.filters.weighted?"Местные шансы: вкл.":"Местные шансы: выкл.";
   mode.setAttribute("aria-pressed",String(this.filters.weighted));
   mode.title="Когда выключено, все подходящие народы имеют равный шанс";
   status.textContent=(!pool.origins.length||!pool.jobs.length)
     ?"Нет совместимых записей. Измени поиск или ослабь один из фильтров."
     :"Подходит: "+pool.origins.length+" народов и существ · "+pool.jobs.length+" профессий. В атласе "+origins.length+" записей о народах и "+jobs.length+" профессий; источники указаны у "+sourceCount+" записей.";
   const zone=root.querySelector(".nag-results");
   root.querySelector(".nag-copy").replaceChildren();
   zone.replaceChildren(...this.results.map(({origin,profession},i)=>{
     const card=el("article","","nag-card");
     const label=el("h3",profession.name);
     const desc=el("p",origin.name+" · "+percent(origin.chance));
     const source=el("p",describe(origin),"nag-help");
     const actions=el("div","","nag-actions");
     actions.append(button("Другой народ","origin",i),button("Другая профессия","profession",i),button("Копировать","copy",i));
     card.append(label,desc,source,actions);return card;
   }));
   const display=root.querySelector(".nag-list-body");
   const tbl=el("div","","nag-eligible");
   const names=el("section");
   names.append(el("h3","Народы и существа"));
   const rl=el("ul");
   for(const row of [...pool.origins].sort((a,b)=>b.chance-a.chance||a.name.localeCompare(b.name,"ru")).slice(0,this.limits.origins)){
     const item=el("li",row.name+" · "+percent(row.chance));
     item.append(el("small",describe(row),"nag-help"));rl.append(item);
   }
   names.append(rl);
   if(pool.origins.length>this.limits.origins)names.append(button("Показать ещё","more-origins"));
   const professions=el("section");
   professions.append(el("h3","Профессии"));
   const jl=el("ul");
   for(const row of pool.jobs.slice(0,this.limits.jobs))jl.append(el("li",row.name));
   professions.append(jl);
   if(pool.jobs.length>this.limits.jobs)professions.append(button("Показать ещё","more-jobs"));
   tbl.append(names,professions);display.replaceChildren(tbl);
 }
 async copy(root,row){
   if(!row)return;
   const text=row.profession.name+"\n"+row.origin.name+"\n"+describe(row.origin);
   try{await navigator.clipboard.writeText(text);ui.notifications.info("Карточка NPC скопирована.");}
   catch{
     const box=el("textarea");box.value=text;box.readOnly=true;
     box.setAttribute("aria-label","Текст карточки для ручного копирования");
     root.querySelector(".nag-copy").replaceChildren(box);
     box.focus();box.select();
   }
 }
}
export function openNPCGenerator(){
 if(!game.user?.isGM)return;
 app??=new NPCAtlasGenerator();
 if(app.rendered)return app.bringToFront();
 return app.render({force:true});
}
Hooks.on("getSceneControlButtons",controls=>{
 if(!game.user?.isGM||!controls.tokens?.tools)return;
 controls.tokens.tools.npcAtlasGenerator={
   name:"npcAtlasGenerator",title:"Генератор NPC",icon:"fa-solid fa-address-card",
   order:Object.keys(controls.tokens.tools).length,button:true,visible:true,onChange:openNPCGenerator
 };
});
