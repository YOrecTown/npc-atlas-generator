
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
test("главная кнопка v14 ставится в инструменты токенов и открывает одно окно для ГМа",async()=>{
 const handlers={};
 globalThis.Hooks={on:(name,fn)=>handlers[name]=fn};
 globalThis.game={user:{isGM:false}};
 const renders=[];let fronts=0;
 globalThis.foundry={applications:{api:{ApplicationV2:class{render(opts){this.rendered=true;renders.push(opts);}bringToFront(){fronts++;}},HandlebarsApplicationMixin:x=>x}}};
 await import("../scripts/main.mjs");
 const controls={tokens:{tools:{}}};
 handlers.getSceneControlButtons(controls);
 assert.deepEqual(Object.keys(controls.tokens.tools),[]);
 game.user.isGM=true;
 handlers.getSceneControlButtons(controls);
 const tool=controls.tokens.tools.npcAtlasGenerator;
 assert.equal(tool.button,true);
 tool.onChange();tool.onChange();
 assert.deepEqual(renders,[{force:true}]);
 assert.equal(fronts,1);
 game.user.isGM=false;
 tool.onChange();
 assert.equal(fronts,1);
});
test("манифест и пути на диске действительны",async()=>{
 const manifest=JSON.parse(await readFile(new URL("../module.json",import.meta.url),"utf8"));
 assert.equal(manifest.id,"npc-atlas-generator");
 assert.equal(manifest.compatibility.minimum,"14");
 for(const p of [...manifest.esmodules,...manifest.styles,"templates/generator.hbs"])assert.ok((await readFile(new URL("../"+p,import.meta.url))).length);
});
