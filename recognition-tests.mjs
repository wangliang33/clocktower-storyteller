import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
globalThis.window=globalThis;
for(const f of ['source-data.js','engine.js','effects.js','flows.js','allocation.js'])runInThisContext(readFileSync(new URL(f,import.meta.url),'utf8'));
const E=ClockEngine,A=ClockAllocation,F=ClockEffects,Q=ClockFlow;
let total=0;const test=(name,fn)=>{fn();total++;console.log('PASS '+name);};
function game(role,extra=[]){const s=E.create(5);s.draw=A.initial();s.draw.scope='all';s.draw.fixed.p1=role;s.customRoles=extra;return s;}
const custom=(ability,team='outsider')=>({id:'cover_test',name:'测试认知',team,ability,edition:'custom',firstNight:10,otherNight:10});
test('官方和扩展全部认知角色按原规则分类，能力获得角色不误判',()=>{
 const s=E.create(5);for(const [id,teams] of [['drunk',['townsfolk']],['lunatic',['demon']],['marionette',['townsfolk','outsider']],['wudaozhe',['outsider']],['daocaoren_taiyi',['townsfolk']],['wanou_taiyi',['townsfolk','outsider']],['shuangshenghua_taiyi',['townsfolk']]])assert.deepEqual(A.recognition(s,E.role(s,id)).teams,teams);
 for(const id of ['philosopher','amnesiac','magician','apprentice'])assert.equal(A.recognition(s,E.role(s,id)),null);
});
test('在场、不在场、固定名称、英文与剧本外覆盖范围',()=>{
 for(const [ability,check] of [['你以为你是一个在场的镇民角色。',r=>['chef','empath'].includes(r.id)],['你以为你是一个不在场的镇民角色。',r=>!['chef','empath'].includes(r.id)],['你以为你是僧侣。',r=>r.id==='monk'],['You think you are a Demon, but you are not.',r=>r.team==='demon']]){
  const r=custom(ability),s=game(r.id,[r]);A.prepare(s,[r.id,'chef','empath','poisoner','imp']);const list=A.coverCandidates(s,r.id);assert(list.length);assert(list.every(check));assert(check(E.role(s,s.draw.covers[r.id])));
 }
 const r=custom('你以为你是一个剧本外的镇民角色。'),s=game(r.id,[r]);s.script='custom';s.customRoles.push(...['chef','empath','poisoner','imp'].map(id=>({...E.role(s,id),edition:'custom'})));s.draw.scope='script';A.prepare(s,[r.id,'chef','empath','poisoner','imp']);assert(A.coverCandidates(s,r.id).every(x=>!E.inScript(s,x)));
});
test('覆盖在抽牌前完成，可编辑、重选和刷新保持同一身份',()=>{
 const s=game('drunk');A.prepare(s,['drunk','chef','empath','poisoner','imp']);const list=A.coverCandidates(s,'drunk');A.setCover(s,'drunk',list[0].id);const shown=s.draw.covers.drunk;
 for(let i=0;i<3;i++){A.pick(s,'p1',i);assert.equal(s.draw.pending.shownRole,shown);s.draw.pending=null;}
 A.pick(s,'p1',0);const restored=E.validate(E.copy(s));A.confirm(restored,'p1',0);assert.equal(restored.players[0].role,'drunk');assert.equal(restored.players[0].shownRole,shown);assert.throws(()=>A.setCover(restored,'drunk',list[1].id),/开始抽牌/);
});
test('旧存档补齐覆盖，保留已确认玩家的原认知身份',()=>{
 const s=game('drunk');A.prepare(s,['drunk','chef','empath','poisoner','imp']);A.confirm(s,'p1',0);const shown=s.players[0].shownRole;delete s.draw.covers;A.ready(s);assert.equal(s.draw.covers.drunk,shown);
});
test('未知覆盖范围要求人工指定，无候选时阻止准备',()=>{
 const r=custom('你以为你是某个角色。'),s=game(r.id,[r]);A.prepare(s,[r.id,'chef','empath','poisoner','imp']);assert.equal(s.draw.covers[r.id],'');assert.throws(()=>A.ready(s),/抽牌前/);A.setCover(s,r.id,'monk');assert(A.ready(s));
 const t=game('drunk');t.script='custom';t.customRoles=['drunk','chef','empath','poisoner','imp'].map(id=>({...E.role(t,id),edition:'custom'}));t.draw.scope='script';assert.throws(()=>A.prepare(t,['drunk','chef','empath','poisoner','imp']),/没有符合规则/);
});
const source=JSON.parse(readFileSync(new URL('data/scripts/nbr-61c2dbfac845b22b.json',import.meta.url),'utf8'));
const hosts=source.payload.filter(r=>r.name==='人质先生');
test('圣诞夜惊魂人质抽牌先真正分配镇民，首夜可选择其他善良座位',()=>{
 assert(hosts.length);const r=hosts[0],s=game(r.id,[r]);s.draw.fixed.p2='chef';s.draw.fixed.p5='poisoner';A.prepare(s,[r.id,'chef','empath','soldier','poisoner']);s.players.forEach(p=>A.confirm(s,p.id,A.availableCards(s)[0]));assert.equal(E.role(s,s.players[0].role).team,'townsfolk');assert.equal(s.players[0].team,'good');assert.deepEqual(E.expected(s),[4,0,1,0]);
 E.next(s);assert(E.night(s).some(x=>x.key==='hostage-setup'));assert.throws(()=>E.next(s),/首夜人质/);assert.throws(()=>E.complete(s,'hostage-setup',['p5']),/善良/);assert.throws(()=>E.complete(s,'hostage-setup',[], '',true),/必须/);
 const t=E.validate(E.copy(s));E.complete(t,'hostage-setup',['p2']);assert.equal(t.players[1].role,'chef');assert.equal(t.players[1].demonRole,r.id);assert.equal(t.players[1].team,'evil');assert.equal(t.players[0].team,'good');E.next(t);E.next(t);assert.equal(Q.definition(t,t.players[1]).role,'chef');assert(Q.definition(t,{...t.players[1],role:r.id}).steps.some(x=>x.outcome==='kill'));
});
test('人质的不同自定义ID均按名称识别',()=>{
 for(const id of ['hostagebut1ton','renzhixiansheng','lil_monsta_ccb']){const r={...hosts[0],id},s=game(id,[r]);assert(A.recognition(s,r).replacement);A.prepare(s,[id,'chef','empath','soldier','poisoner']);A.confirm(s,'p1',0);assert.equal(E.role(s,s.players[0].role).team,'townsfolk');assert.equal(s.hostageSetup.role,id);}
});
test('提线木偶模拟僧侣不会添加真实保护，明确获得能力的自定义角色仍生效',()=>{
 const s=game('marionette');A.prepare(s,['marionette','chef','empath','soldier','imp']);A.setCover(s,'marionette','monk');s.players.forEach(p=>A.confirm(s,p.id,A.availableCards(s)[0]));E.next(s);E.next(s);E.next(s);assert(F.simulated(s,s.players[0]));F.apply(s,'p1',{targets:['p2'],result:''});assert.equal(s.players[1].statuses.length,0);
 const r=custom('你以为你是一个镇民角色。你拥有该角色的能力。'),t=game(r.id,[r]);A.prepare(t,[r.id,'chef','empath','poisoner','imp']);A.setCover(t,r.id,'monk');t.players.forEach(p=>A.confirm(t,p.id,A.availableCards(t)[0]));E.next(t);E.next(t);E.next(t);assert(!F.simulated(t,t.players[0]));F.apply(t,'p1',{targets:['p2'],result:''});assert(t.players[1].statuses.some(x=>F.statusKind(x)==='protect'));
});
test('认知中的罂粟不会抑制互认或在死亡时触发补认',()=>{
 const s=E.create(7);['marionette','chef','empath','soldier','monk','poisoner','imp'].forEach((id,i)=>E.assign(s,'p'+(i+1),id));E.assign(s,'p1','poppygrower','',true);E.next(s);assert(E.night(s).some(x=>x.key==='minion-info'));E.death(s,'p1');assert(!s.poppyRecognitionPending);assert(!E.night(s).some(x=>x.key==='poppy-recognition'));
});
console.log(`Recognition tests: ${total} passed`);
