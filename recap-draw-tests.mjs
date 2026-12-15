import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
globalThis.window=globalThis;
for(const f of ['roles.js','translations.js','source-data.js','engine.js','allocation.js','recap.js'])runInThisContext(readFileSync(new URL(f,import.meta.url),'utf8'));
const E=ClockEngine,A=ClockAllocation,R=ClockRecap;
let total=0;const test=(name,fn)=>{fn();total++;console.log('PASS '+name);};
function game(){const s=E.create(5);s.draw=A.initial();s.draw.fixed={p5:'imp'};s.draw.newbies=['p1','p2'];A.prepare(s,['chef','soldier','empath','poisoner','imp']);return s;}
test('随机整数使用拒绝采样，消除取余偏差',()=>{
 const desc=Object.getOwnPropertyDescriptor(globalThis,'crypto');let calls=0;
 try{Object.defineProperty(globalThis,'crypto',{configurable:true,value:{getRandomValues(a){a[0]=calls++===0?0xffffffff:5;return a;}}});assert.equal(E.randomInt(3),2);assert.equal(calls,2);assert.equal(E.randomInt(1),0);assert.throws(()=>E.randomInt(0));}
 finally{if(desc)Object.defineProperty(globalThis,'crypto',desc);else delete globalThis.crypto;}
});
test('三张牌洗牌的六条等概率路径产生六种不同排列',()=>{
 const desc=Object.getOwnPropertyDescriptor(globalThis,'crypto'),orders=new Set();
 try{for(let first=0;first<3;first++)for(let second=0;second<2;second++){const words=[first,second];Object.defineProperty(globalThis,'crypto',{configurable:true,value:{getRandomValues(a){a[0]=words.shift();return a;}}});const input=[1,2,3];orders.add(E.shuffle(input).join(''));assert.deepEqual(input,[1,2,3]);}assert.equal(orders.size,6);}
 finally{if(desc)Object.defineProperty(globalThis,'crypto',desc);else delete globalThis.crypto;}
});
test('普通座位每个可用角色都能抽到，固定恶魔不会流入其他座位',()=>{
 const initial=game(),pickInt=E.randomInt,chosen=new Set();
 try{for(let index=0;index<4;index++){E.randomInt=max=>{assert.equal(max,4);return index;};const s=E.copy(initial);chosen.add(A.pick(s,'p3',0).id);A.validate(s);assert.equal(s.draw.assignments.p5,'imp');assert(A.safe(s,s.draw.assignments.p1));assert(A.safe(s,s.draw.assignments.p2));}assert.deepEqual([...chosen].sort(),['chef','empath','poisoner','soldier']);}
 finally{E.randomInt=pickInt;}
});
test('整局任意座位顺序抽牌，确认一次减少一张，角色袋守恒',()=>{
 for(const order of [['p3','p1','p5','p4','p2'],['p5','p2','p4','p1','p3']]){const s=game();s.draw.active=true;for(const [i,pid] of order.entries()){const card=A.availableCards(s).at(-1);A.pick(s,pid,card);assert.equal(A.availableCards(s).length,5-i);A.confirm(s,pid,card);assert.equal(A.availableCards(s).length,4-i);A.validate(s);E.validate(s);}assert.deepEqual(s.players.map(p=>p.role).sort(),[...s.draw.bag].sort());}
});
test('重新选牌不消费牌，刷新保留待确认角色和卡号',()=>{
 let s=game();A.pick(s,'p3',2);const pending=E.copy(s.draw.pending);s=E.validate(E.copy(s));assert.deepEqual(s.draw.pending,pending);assert.equal(A.reveal(s,'p3',2).id,pending.role);s.draw.pending=null;assert.equal(A.availableCards(s).length,5);A.pick(s,'p3',4);A.confirm(s,'p3',4);assert.equal(A.availableCards(s).length,4);assert.throws(()=>A.pick(s,'p4',4),/已经被抽走/);
});
test('旧存档没有牌池字段仍扣除已确认牌，篡改重复牌被拒绝',()=>{
 const s=game();A.confirm(s,'p5',3);delete s.draw.usedCards;assert.equal(A.availableCards(E.validate(E.copy(s))).length,4);s.draw.usedCards=[0,0];assert.throws(()=>A.validate(s),/剩余牌数/);
});
test('已确认身份不参与重新抽取，新手无法拿到邪恶角色',()=>{
 const s=game();A.pick(s,'p1',0);A.confirm(s,'p1',0);const confirmed=s.players[0].role;A.pick(s,'p3',1);s.draw.pending=null;A.pick(s,'p2',2);assert(A.safe(s,s.draw.pending.role));assert.equal(s.draw.assignments.p1,confirmed);assert.equal(s.players[0].role,confirmed);
});
test('酒鬼认知身份与刷新和确认一致',()=>{
 const s=E.create(6);s.draw=A.initial();s.draw.fixed={p1:'drunk'};A.prepare(s,['drunk','chef','soldier','empath','poisoner','imp']);A.pick(s,'p1',0);const shown=s.draw.pending.shownRole;assert(shown);assert(!s.draw.bag.includes(shown));const loaded=E.validate(E.copy(s));A.confirm(loaded,'p1',0);assert.equal(loaded.players[0].shownRole,shown);
});
test('复盘包含一段事实概要、身份、技能、投票和完整事件',()=>{
 const s=game();for(const p of s.players)A.confirm(s,p.id,A.availableCards(s)[0]);s.phase='day';s.round=2;E.death(s,'p5','恶魔被处决');s.winner='good';s.endReason='恶魔死亡';E.log(s,'善良阵营获胜','结束',s.endReason);s.nightRecords.push({phase:'第 2 夜',key:'chef',pid:'p1',targets:['p2'],result:'1',skipped:false});s.roleActions=[{source:'p1',role:'chef',phase:'第 2 夜',targets:['p2'],result:'1'}];s.nominations=[{from:'p1',to:'p5',round:2,count:3,threshold:3,voters:['p1','p2','p3'],weights:{}}];const text=R.text(s);for(const word of ['善良阵营获胜','恶魔死亡','身份与最终状态','夜间流程与技能记录','3 票','完整事件时间线'])assert(text.includes(word));assert(!R.summary(s).includes('\n'));assert.equal(s.recap.source,'local');
});
test('自包含 HTML 转义用户内容，手工总结可持续导出',()=>{
 const s=game();s.winner='evil';s.title='<script>alert(1)</script>';s.note='<img src=x onerror=alert(1)>';s.recap={text:'玩家自行修改的总结',source:'manual',at:'2026-12-15'};const html=R.html(s);assert(html.includes('&lt;script&gt;'));assert(!html.includes('<script>'));assert(!html.includes('<img'));assert(html.includes('玩家自行修改的总结'));assert(R.text(s).includes(s.note));assert(!/src=|href=/.test(html.replace(/&lt;.*?&gt;/g,'')));
});
test('AI 提示约束事实与长度，对局变化可以被检测',()=>{const s=game();s.winner='good';s.endReason='恶魔死亡';const before=R.fingerprint(s);assert(R.prompt(s).includes('恶魔死亡'));assert(R.prompt(s).length<4000);E.death(s,'p1');assert.notEqual(R.fingerprint(s),before);});
console.log(`${total} recap and draw tests passed.`);
