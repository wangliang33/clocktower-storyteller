import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
globalThis.window=globalThis;
for(const f of ['roles.js','translations.js','source-data.js','christmas-data.js','engine.js','effects.js','flows.js','allocation.js','christmas.js'])runInThisContext(readFileSync(new URL(f,import.meta.url),'utf8'));
const E=ClockEngine,F=ClockEffects,Q=ClockFlow;
const roles=E.getRoles(E.create(5,'custom'));
function game(names){const s=E.create(names.length,'custom');names.forEach((name,i)=>{const r=roles.find(r=>r.id===name)||roles.find(r=>r.name===name);assert(r,name);E.assign(s,'p'+(i+1),r.id);});s.phase='night';s.round=2;return s;}
function flow(s,id,input={}){let c=Q.get(s,id);for(let i=0;i<30&&!c.done;i++)c=Q.confirm(s,id,input);assert(c.done);return c;}
function select(s,target){Q.confirm(s,'p1');return Q.confirm(s,'p1',{targets:[target],outcome:'存活'});}
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name);}
const lycan=()=>game(['半兽人','chef','washerwoman','poisoner','imp']);
test('半兽人确认善良目标立即死亡，不受旧存活选项影响；后续不重复杀死',()=>{const s=lycan(),c=select(s,'p2');assert(!s.players[1].alive);assert(c.lycanResolved);assert.equal(s.lycanBlockRound,2);const deaths=s.history.filter(x=>x.type==='死亡').length;flow(s,'p1');assert.equal(s.history.filter(x=>x.type==='死亡').length,deaths);assert.throws(()=>flow(s,'p5',{targets:['p3'],outcome:'死亡'}),/半兽人/);});
test('上一步恢复半兽人死亡与恶魔禁杀，存档保持结果',()=>{let s=lycan();select(s,'p2');s=E.validate(JSON.parse(JSON.stringify(s)));assert(Q.get(s,'p1').lycanResolved);Q.back(s,'p1');assert(s.players[1].alive);assert.notEqual(s.lycanBlockRound,2);});
test('半兽人选择邪恶、被当作邪恶、醉毒均不杀人',()=>{for(const mode of ['evil','marker','poison']){const s=lycan();if(mode==='marker')F.mark(s,'p2','半兽人 · 被当作邪恶','p1','reminder','permanent','lycan-evil');if(mode==='poison')F.mark(s,'p1','中毒','p4','poison','permanent');select(s,mode==='evil'?'p4':'p2');assert(s.players.every(p=>p.alive));assert.notEqual(s.lycanBlockRound,2);}});
test('半兽人保护互动留给明确裁定',()=>{const s=lycan();F.mark(s,'p2','保护','p3','protect','next-day');const c=select(s,'p2');assert(s.players[1].alive);assert(!c.lycanResolved);flow(s,'p1',{outcome:'存活'});assert.notEqual(s.lycanBlockRound,2);});
test('麻脸巫婆创造恶魔当晚提醒，保存后仍在，天亮消失，非恶魔不触发',()=>{for(const role of ['fanggu','empath']){let s=game(['pithag','chef','washerwoman','poisoner','imp']);flow(s,'p1',{targets:['p2'],role1:role});assert.equal(Q.pithagNight(s),role==='fanggu');s=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(Q.pithagNight(s),role==='fanggu');assert.equal(s.players[1].team,'good');s.phase='day';assert(!Q.pithagNight(s));s.phase='night';s.round=3;assert(!Q.pithagNight(s));}});
test('醉毒麻脸巫婆不创造恶魔',()=>{const s=game(['pithag','chef','washerwoman','poisoner','imp']);F.mark(s,'p1','中毒','p4','poison','permanent');flow(s,'p1',{targets:['p2'],role1:'fanggu'});assert(!Q.pithagNight(s));assert.equal(s.players[1].role,'chef');});
const flower=()=>{const s=game(['flowergirl','chef','washerwoman','poisoner','imp']);s.phase='day';s.round=1;return s;};
function vote(s,from,to,ids,weight){E.nominate(s,from,to);ids.forEach(id=>E.toggleVote(s,id));if(weight!==undefined)s.vote.weights.p5=weight;E.finalize(s);}
test('卖花女孩无提名/无恶魔票自动否；恶魔零票权举手也为是',()=>{for(const ids of [[],['p4'],['p5']]){const s=flower();if(ids.length)vote(s,'p2','p3',ids,0);s.phase='night';s.round=2;const c=flow(s,'p1');assert.equal(c.result,ids.includes('p5')?'是':'否');assert(!Q.infoPolicy(s,c).review);assert(!Q.definition(s,s.players[0]).steps.some(x=>x.type==='judge'));}});
test('卖花女孩覆盖多次投票、亡者票、仅上一白天，身份变更后保留投票时身份',()=>{const s=flower();s.players[4].alive=false;vote(s,'p2','p3',['p5']);vote(s,'p4','p2',['p1']);E.assign(s,'p5','empath');s.phase='night';s.round=2;assert.equal(F.flowergirl(s).result,'是');s.round=3;assert.equal(F.flowergirl(s).result,'否');});
test('恶魔撤票不会误判、善良投票后变恶魔不会倒推、旧记录需复核',()=>{const s=flower();E.nominate(s,'p2','p3');E.toggleVote(s,'p5');E.toggleVote(s,'p5');E.toggleVote(s,'p2');E.finalize(s);E.assign(s,'p2','fanggu');s.phase='night';s.round=2;assert.equal(F.flowergirl(s).result,'否');delete s.nominations[0].demonVoters;assert(!F.flowergirl(s).known);assert(Q.infoPolicy(s,Q.get(s,'p1')).review);});
test('卖花女孩醉毒展示相反结果，真实投票依据保留',()=>{const s=flower();vote(s,'p2','p3',['p5']);s.phase='night';s.round=2;F.mark(s,'p1','中毒','p4','poison','permanent');const c=flow(s,'p1');assert.equal(c.result,'否');assert.equal(F.flowergirl(s).result,'是');assert(Q.infoPolicy(s,c).review);});
console.log(`${n} role linkage scenarios passed`);
