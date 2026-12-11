
import test from "node:test";
import assert from "node:assert/strict";
import {jobs,origins,params,pools,pick,generate,sourceCount} from "../scripts/core.mjs";
const keys=p=>p.origins.map(r=>r.key);
test("исходный атлас перенесён целиком",()=>{
 assert.deepEqual([jobs.length,origins.length,params.length],[976,654,81]);
 assert.ok(sourceCount>120&&sourceCount<654);
});
test("поиск на русском, английском и с е вместо ё",()=>{
 assert.equal(keys(pools({q:"калаштар"})).join(),"kalashtar");
 assert.equal(keys(pools({q:"KALASHTAR"})).join(),"kalashtar");
 assert.ok(pools({q:"ещё не существующий xyz"}).origins.length===0);
 assert.ok(pools({q:"кузнец"}).jobs.every(j=>j.query.includes("кузнец")));
 assert.equal(keys(pools({q:"Драконорожденные"})).join(),"dragonborn");
});
test("книга и сеттинг публикации не смешиваются с местом встречи",()=>{
 const p=pools({book:"rising",setting:"Эберрон"});
 assert.deepEqual(keys(p).sort(),["changeling","kalashtar","shifter","warforged"]);
 assert.equal(pools({book:"rising",setting:"Кринн"}).origins.length,0);
 assert.ok(keys(pools({book:"mm25",kind:"all"})).includes("mind flayer"));
 assert.ok(pools({book:"unknown",kind:"all"}).origins.every(r=>!r.books.length));
 assert.equal(pools({book:"dragonlance",region:"bar"}).origins.length,0);
});
test("регион и местность работают вместе, локальные шансы можно выключить",()=>{
 const p=pools({region:"khor",terrain:"city"});
 const even=pools({region:"khor",terrain:"city",weighted:false});
 assert.ok(keys(p).includes("warforged"));
 assert.ok(!keys(p).includes("kender"));
 assert.equal(even.total,even.origins.length);
 assert.deepEqual(keys(even),keys(p));
 assert.equal(p.origins.find(o=>o.key==="warforged").weight,20);
 assert.ok(Math.abs(p.origins.reduce((a,b)=>a+b.chance,0)-100)<1e-10);
 assert.equal(pools({region:"bar",terrain:"sea"}).origins.length,0);
});
test("поиск по профессии не убирает народы, а по народу не убирает профессии",()=>{
 const a=pools({q:"кузнец"}),b=pools({q:"kalashtar"});
 assert.ok(a.origins.length>1&&a.jobs.length>0&&a.jobs.length<jobs.length);
 assert.equal(b.jobs.length,jobs.length);
});
test("бросок учитывает веса, новый выбор может исключить старый",()=>{
 const options=[{id:"A",weight:1},{id:"B",weight:9}];
 assert.equal(pick(options,()=>.05).id,"A");
 assert.equal(pick(options,()=>.15).id,"B");
 assert.equal(pick(options,()=>0,"A").id,"B");
 assert.equal(pick([],()=>0),null);
});
test("генерация трёх NPC, профессии без повторов если возможны",()=>{
 const r=generate(pools({book:"rising",job:"jobs-3"}),3,()=>0);
 assert.equal(r.length,3);
 assert.equal(new Set(r.map(x=>x.profession.id)).size,3);
 assert.ok(r.every(x=>x.origin.books.includes("rising")&&x.profession.family==="jobs-3"));
 assert.deepEqual(generate(pools({book:"rising",region:"bar"})),[]);
});
