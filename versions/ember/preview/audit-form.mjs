// node --import tsx preview/audit-form.mjs
import assert from "node:assert/strict";
import {base} from "../src/equipment.ts";
import {models,preset,compatible,themes,parseForge} from "../src/forge.ts";
import {rarities} from "../src/rarity.ts";
import {drawIcon} from "../src/forgeArt.ts";
const weapon=base.find(i=>i.kind==="weapon");
let count=0;
for(const model in models){
  if(!compatible(weapon,model)) continue;
  for(const rarity in rarities){
    const pictures=new Set();
    for(const theme in themes){
      const forge=preset(model,rarity,0,theme,"phallic");
      const item={...weapon,rarity,forge};
      assert.deepEqual(parseForge(forge,item),forge);
      function render(value){
        let data="";
        drawIcon({save(){},restore(){},fillRect(x,y,w,h){
          assert.ok(Number.isInteger(x)&&Number.isInteger(y)&&Number.isInteger(w)&&x>=0&&y>=0&&w>0&&x+w<=48&&y<48&&h===1);
          data+=String.fromCharCode(x,y,w)+this.fillStyle;
        }},value,48);
        return data;
      }
      const pic=render(item);
      assert.ok(pic && pic!==render({...item,forge:preset(model,rarity,0,theme)}),model+" "+theme+" "+rarity);
      pictures.add(pic);
      count++;
    }
    assert.equal(pictures.size,11,model+" "+rarity);
  }
}
assert.equal(count,2706);
console.log(count,"forms, 48px OK");
