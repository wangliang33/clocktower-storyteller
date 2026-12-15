import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
globalThis.window=globalThis;
for(const file of ['source-data.js','engine.js','effects.js'])runInThisContext(readFileSync(new URL(file,import.meta.url),'utf8'));
const E=ClockEngine,F=ClockEffects;let total=0;
const test=(name,fn)=>{fn();total++;console.log('PASS '+name);};
const roles=['washerwoman','chef','empath','fortuneteller','drunk','poisoner','imp'];
function game(n=7){const s=E.create(n,'tb');roles.slice(0,n).forEach((r,i)=>E.assign(s,s.players[i].id,r));return s;}
test('全部发牌后自动选三个本剧本未在场善良伪装，刷新保留',()=>{for(let i=0;i<100;i++){const s=game();F.sync(s);assert.equal(s.bluffs.length,3);assert.equal(new Set(s.bluffs).size,3);assert.ok(s.bluffs.every(id=>F.bluffCandidates(s).some(r=>r.id===id)));const before=JSON.stringify(s.bluffs);F.sync(s);const restored=E.validate(JSON.parse(JSON.stringify(s)));F.sync(restored);assert.equal(JSON.stringify(restored.bluffs),before);}});
test('未发完不生成，5–6 人不默认提供恶魔信息',()=>{const s=game();s.players[6].role='';F.sync(s);assert.deepEqual(s.bluffs,[]);for(const n of [5,6]){const small=game(n);F.sync(small);assert.deepEqual(small.bluffs,[]);}});
test('排除玩家认知角色与不同编号的同一角色',()=>{const s=game();E.assign(s,'p5','monk','酒鬼认知',true);s.customRoles=[{...E.role(s,'chef'),id:'custom-chef',edition:'custom'}];assert.ok(!F.bluffCandidates(s,true).some(r=>['chef','custom-chef','monk'].includes(r.id)));F.sync(s);assert.ok(!s.bluffs.includes('monk'));});
test('手动取消后不补选；重新生成才补齐',()=>{const s=game();F.sync(s);s.bluffs.pop();s.bluffPreparation={manual:true};F.sync(s);assert.equal(s.bluffs.length,2);const restored=E.validate(JSON.parse(JSON.stringify(s)));F.sync(restored);assert.deepEqual(restored.bluffs,s.bluffs);F.prepareBluffs(s,true);assert.equal(s.bluffs.length,3);});
test('准备中身份变化剔除失效手选；入夜后的历史伪装不变',()=>{const s=game();F.sync(s);const id=s.bluffs[0];s.bluffPreparation={manual:true};E.assign(s,'p1',id);F.sync(s);assert.ok(!s.bluffs.includes(id));const prior=[...s.bluffs];E.next(s);E.assign(s,'p2',prior[0]);F.sync(s);assert.deepEqual(s.bluffs,prior);});
test('旧存档手选保留；可用角色不足时不拿剧本外角色凑数',()=>{const s=game();s.bluffs=['monk'];F.sync(s);assert.deepEqual(s.bluffs,['monk']);const limited=game();limited.script='custom';limited.customRoles=roles.map(id=>({...E.role(limited,id),edition:'custom'}));F.sync(limited);assert.deepEqual(limited.bluffs,[]);});
console.log(`${total} demon preparation checks passed`);
