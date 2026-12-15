import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
globalThis.window=globalThis;
for(const f of ['roles.js','translations.js','source-data.js','engine.js','allocation.js'])runInThisContext(readFileSync(new URL(f,import.meta.url),'utf8'));
const E=ClockEngine,A=ClockAllocation;
let total=0;function test(name,fn){fn();total++;console.log('PASS '+name);}
function game(){const s=E.create(10);s.draw=A.initial();s.draw.scope='all';s.draw.fixed={p5:'noble'};s.draw.newbies=['p1','p5','p7'];return s;}
test('参考站当前 API 的所有官方角色、扩展、剧本详情与图标完整归档',()=>{
 assert.equal(CLOCK_DATA.manifest.errors.length,0);assert.equal(CLOCK_DATA.manifest.officialRoles,242);assert.equal(CLOCK_DATA.manifest.extensionRoles,241);
 assert.equal(CLOCK_DATA.catalog.filter(x=>x.kind!=='roleset').length,CLOCK_DATA.manifest.catalogTotal);
 assert.equal(Object.keys(CLOCK_DATA.scripts).length,CLOCK_DATA.catalog.length);assert(Object.keys(CLOCK_DATA.icons).length>=478);assert.equal(CLOCK_DATA.roles.length,483);
 assert.equal(new Set(CLOCK_DATA.roles.map(r=>r.id)).size,CLOCK_DATA.roles.length);
});
test('旧角色 ID 和标准下划线 ID 都能读取当前中文角色',()=>{const s=game();assert.equal(E.role(s,'scarlet_woman').id,'scarletwoman');assert.equal(E.role(s,'fortune_teller').name,'占卜师');});
test('固定 5 号任意选择十张牌都为贵族',()=>{const s=game();A.prepare(s);for(let i=0;i<10;i++)assert.equal(A.reveal(s,'p5',i).id,'noble');});
test('连续 100 局新手只分配简单善良镇民、角色袋守恒且无重复',()=>{
 const variants=new Set();for(let i=0;i<100;i++){const s=game();A.prepare(s);for(const pid of s.draw.newbies)assert(A.safe(s,s.draw.assignments[pid]));const ids=Object.values(s.draw.assignments);assert.equal(new Set(ids).size,10);assert.deepEqual([...ids].sort(),[...s.draw.bag].sort());assert.equal(s.draw.assignments.p5,'noble');variants.add(s.draw.assignments.p2);}
 assert(variants.size>2);
});
test('新手固定恶魔和复杂角色会阻止发牌',()=>{for(const role of ['imp','amnesiac','drunk']){const s=game();s.draw.fixed.p1=role;assert.throws(()=>A.prepare(s),/新手/);}});
test('固定角色不在当前剧本、重复固定和手动袋不足被拒绝',()=>{let s=game();s.draw.scope='script';assert.throws(()=>A.prepare(s),/不在当前剧本/);s=game();s.draw.fixed.p2='noble';assert.throws(()=>A.prepare(s),/同一个角色/);s=game();assert.throws(()=>A.prepare(s,['noble']),/每人/);});
test('新手简单池为空会阻止发牌，不会随机降级到恶魔',()=>{const s=game();s.draw.simplePool=[];s.draw.fixed={};assert.throws(()=>A.prepare(s),/简单/);assert.equal(s.draw.prepared,false);});
test('人工角色袋保证配比、固定角色和新手约束',()=>{const s=game(),bag=['noble','chef','empath','soldier','slayer','washerwoman','librarian','poisoner','scarletwoman','imp'];A.prepare(s,bag);assert.deepEqual([...s.draw.bag].sort(),[...bag].sort());assert.equal(s.draw.assignments.p5,'noble');});
test('确认抽牌不可重复，刷新 / 导入保留固定结果与完成记录',()=>{const s=game();A.prepare(s);A.confirm(s,'p5',7);s.draw.active=true;const loaded=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(loaded.draw.assignments.p5,'noble');assert(loaded.draw.revealed.includes('p5'));assert.equal(loaded.players[4].role,'noble');assert.throws(()=>A.confirm(loaded,'p5',2),/已确认/);});
test('被篡改的抽牌存档在导入时被拒绝',()=>{const s=game();A.prepare(s);s.draw.assignments.p5='imp';assert.throws(()=>E.validate(s));});
test('官方夜序使用源数据，罂粟种植者在邪恶信息之前、其他夜提示独立',()=>{const s=E.create(7);E.assign(s,'p1','poppy_grower');s.phase='night';s.round=1;const n=E.night(s);assert(n.findIndex(x=>x.role==='poppygrower')<n.findIndex(x=>x.key==='minion-info')||n.findIndex(x=>x.role==='poppy_grower')<n.findIndex(x=>x.key==='minion-info'));assert.equal(n[0].key,'dusk');assert.equal(n.at(-1).key,'dawn');s.round=2;assert.equal(E.night(s).find(x=>x.pid==='p1').guide,E.role(s,'poppy_grower').otherNightReminder);});
test('五六人局只有黄昏黎明，不提供邪恶互认',()=>{const s=E.create(6);s.phase='night';s.round=1;assert.deepEqual(E.night(s).map(x=>x.key),['dusk','dawn']);});
test('30座位可手动抽牌，超过30拒绝存档',()=>{const s=E.create(30);s.draw=A.initial();s.draw.scope='all';const bag=E.getRoles(s).filter(r=>r.team==='townsfolk').slice(0,30).map(r=>r.id);A.prepare(s,bag);assert.equal(Object.keys(s.draw.assignments).length,30);assert.equal(E.validate(s).players.length,30);assert.throws(()=>E.validate(E.create(31)));});
test('已开局禁止重发，避免覆盖夜间身份变化',()=>{const s=game();s.phase='night';s.round=1;assert.throws(()=>A.prepare(s),/布置阶段/);});
test('已抽牌玩家后续身份变化不影响存档恢复',()=>{const s=game();A.prepare(s);A.confirm(s,'p5',0);s.phase='night';s.round=1;E.assign(s,'p5','monk','麻脸巫婆');const saved=E.validate(s);assert.equal(saved.players[4].role,'monk');assert.equal(saved.draw.assignments.p5,'noble');});
test('手动最终配比随机生成，固定男爵与方古不重复追加外来者',()=>{
 const s=E.create(10);s.draw=A.initial();s.draw.scope='all';s.draw.counts=[6,1,2,1];s.draw.fixed={p1:'baron',p2:'fanggu'};
 for(let i=0;i<20;i++){A.prepare(s);assert.deepEqual(['townsfolk','outsider','minion','demon'].map(team=>s.draw.bag.filter(id=>E.role(s,id).team===team).length),[6,1,2,1]);assert.equal(s.draw.assignments.p1,'baron');assert.equal(s.draw.assignments.p2,'fanggu');}
 s.players.forEach(p=>A.confirm(s,p.id,A.availableCards(s)[0]));assert.deepEqual(E.expected(s),[6,1,2,1]);assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))).draw.counts,[6,1,2,1]);
});
test('默认配比仍自动处理男爵和方古，旧存档没有counts也能准备',()=>{const s=E.create(10);s.draw=A.initial();delete s.draw.counts;s.draw.scope='all';s.draw.fixed={p1:'baron',p2:'fanggu'};A.prepare(s);assert.deepEqual(['townsfolk','outsider','minion','demon'].map(team=>s.draw.bag.filter(id=>E.role(s,id).team===team).length),[4,3,2,1]);});
test('手动配比阻止合计不符、小数、负数、空数组和零恶魔',()=>{for(const counts of [[6,1,1,1],[6.5,0.5,2,1],[-1,8,2,1],[],[7,1,2,0]]){const s=E.create(10);s.draw=A.initial();s.draw.counts=counts;assert.throws(()=>A.prepare(s),/手动配比/);assert(!s.draw.prepared);}});
test('角色不足或固定人数超配比时拒绝，不修改当前对局',()=>{const s=E.create(10);s.draw=A.initial();s.draw.counts=[7,0,2,1];s.draw.fixed={p1:'butler'};const before=JSON.stringify(s);assert.throws(()=>A.prepare(s),/固定外来者/);assert.equal(JSON.stringify(s),before);s.draw.fixed={};s.customRoles=E.getRoles(s).filter(r=>['monk','butler','poisoner','imp'].includes(r.id)).map(r=>({...r,edition:'custom'}));s.script='custom';assert.throws(()=>A.prepare(s),/本剧本爪牙不足/);});
test('16人填写手动配比可以随机生成，默认仍要求明确配置',()=>{const s=E.create(16);s.draw=A.initial();s.draw.scope='all';assert.throws(()=>A.prepare(s),/默认配比/);s.draw.counts=[10,2,3,1];A.prepare(s);assert.equal(s.draw.bag.length,16);assert.equal(new Set(s.draw.bag).size,16);});
test('手动选袋必须符合填写的最终配比，新手约束仍生效',()=>{const s=E.create(10);s.draw=A.initial();s.draw.scope='all';s.draw.counts=[6,1,2,1];A.prepare(s);const bag=[...s.draw.bag];s.draw.counts=[7,0,2,1];assert.throws(()=>A.prepare(s,bag),/角色袋与手动配比/);s.draw.counts=[6,1,2,1];s.draw.newbies=['p1','p2','p3','p4','p5','p6','p7'];assert.throws(()=>A.prepare(s),/简单镇民/);});
console.log(`${total} allocation and source-data tests passed.`);
