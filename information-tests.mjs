import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const c=vm.createContext({console});c.window=c;
for(const f of ['roles.js','translations.js','engine.js','effects.js','advisor.js','information.js','recap.js'])vm.runInContext(fs.readFileSync(new URL(f,import.meta.url),'utf8'),c);
const E=c.ClockEngine,I=c.ClockInformation;let count=0;const check=(v,m)=>{assert.ok(v,m);count++;};
const make=()=>{const s=E.create(5,'tb');['washerwoman','chef','recluse','poisoner','imp'].forEach((r,i)=>E.assign(s,'p'+(i+1),r));E.next(s);return s;};
const claim=(s,actor,type,targets,reliability='uncertain',text='公开信息')=>I.addClaim(s,{actor,type,targets,reliability,text});
let s=make();check(I.analyze(s).awards.mvp.ids.length===0,'unfinished awards empty');check(I.analyze(s).reliable.candidates.length===5,'no truth leakage');
claim(s,'p1','demon',['p2']);let a=I.analyze(s);check(a.assumed.candidates.join()==='p2','public hypothesis follows claim not actual demon');check(a.reliable.candidates.length===5,'uncertain claim never a verified fact');
claim(s,'p2','notdemon',['p2']);check(I.analyze(s).assumed.candidates.length===0,'contradictory public information');
s=make();claim(s,'p1','demon',['p5'],'reliable');claim(s,'p2','notdemon',['p5'],'reliable');check(I.analyze(s).conflicts.length===2,'minimal conflicting claims exposed');
s=make();claim(s,'p1','demon',['p5'],'false');check(!I.analyze(s).reliable.candidates.includes('p5'),'false relationship negated');
s=make();claim(s,'p1','same',['p1','p2'],'reliable');claim(s,'p3','different',['p1','p2'],'reliable');check(I.analyze(s).reliable.candidates.length===0,'same/different relationships enforced');
s=make();s.roleActions=[{source:'p1',role:'washerwoman',phase:'第 1 夜',targets:['p2'],result:'得知2号镇民'}];check(I.analyze(s).chains.length===0&&I.analyze(s).events.length>0,'private ability is not auto public');
claim(s,'p1','demon',['p5'],'reliable','5号是恶魔');const ref=s.information.claims[0].id;
const decision=(actor,impact,extra={})=>I.addDecision(s,{actor,impact,beneficiary:'good',text:'关键选择',reason:'处决恶魔',knowledge:'此前公开信息',references:[ref],confirmed:true,...extra});
decision('p1',3);decision('p2',-3);s.winner='good';check(I.awards(s).mvp.ids.join()==='p1','winning good MVP');check(I.awards(s).maqui.ids.length===0,'losing side only, no unjust blame');
decision('p4',2);check(I.awards(s).maqui.ids.join()==='p4','evil action benefiting good is losing-side error');
decision('p3',-3,{excused:true});check(I.awards(s).rows[2].score===0,'sacrifice/poison excluded from blame');
decision('p3',3,{confirmed:false});check(I.awards(s).rows[2].score===0,'unconfirmed outcomes excluded');
s.winner='evil';decision('p5',3,{beneficiary:'evil'});check(I.awards(s).mvp.ids.join()==='p5','evil MVP supported');check(I.awards(s).maqui.ids.join()==='p2','losing good error supported');
s.players[0].team='evil';check(I.awards(s).rows[0].score===0&&I.awards(s).rows[0].evidence.length===1,'alignment change not retrospective reattribution');
s.information.awards.maqui={none:true,reason:'未发现可归责选择'};check(I.awards(s).maqui.ids.length===0,'manual no award');
const restored=E.validate(JSON.parse(JSON.stringify(s)));check(restored.information.decisions.length===s.information.decisions.length,'save reload');
check(c.ClockRecap.text(s).includes('完整信息链')&&c.ClockRecap.html(s).includes('MVP 与马奎'),'exports carry evidence');
const fp=c.ClockRecap.fingerprint(s);s.information.awards.mvp={id:'p4',reason:'组织关键误导'};check(fp!==c.ClockRecap.fingerprint(s),'recap invalidated after evidence edits');
s.players[0].name='秘密名字';s.information.claims[0].text='秘密名字说5号';check(!JSON.stringify(c.ClockAdvisor.snapshot(s)).includes('秘密名字'),'manual evidence anonymized for model');
s.round=2;check(I.analyze(s).reliable.candidates.length===5,'old night identity constraints not silently current');
assert.throws(()=>claim(s,'p1','different',['p2']),/两人/);count++;
assert.throws(()=>I.addDecision(s,{actor:'p1',impact:3,beneficiary:'good',text:'选择',reason:'后果',knowledge:'已知',references:['missing']}),/证据/);count++;
const corrupt=JSON.parse(JSON.stringify(s));corrupt.information.claims[0].targets=['absent'];assert.throws(()=>E.validate(corrupt),/公开信息/);count++;
const big=E.create(30,'tb');check(I.analyze(big).reliable.candidates.length===30,'30 seats bounded search');
// Jiangcheng custom ids must resolve through canonical names, never raw-id assumptions.
vm.runInContext(fs.readFileSync(new URL('source-data.js',import.meta.url),'utf8'),c);
const script=c.CLOCK_DATA.scripts['nbr-76393e802797b7ec'];check(!!script,'Jiangcheng source exists');
for(const demon of ['涡流','方古','小恶魔']){const game=E.create(5,'custom');game.customRoles=c.CLOCK_DATA.roles.filter(r=>[demon,'厨师','陌客','投毒者','占卜师'].includes(r.name));const role=game.customRoles.find(r=>r.name===demon);if(!role)continue;game.scriptTitle='江城★决';E.assign(game,'p5',role.id);game.phase='night';game.round=1;claim(game,'p1','demon',['p2']);check(I.analyze(game).assumed.candidates.join()==='p2',demon+' hypothesis independent of truth');if(demon==='涡流')check(I.analyze(game).suggestions.some(t=>t.includes('必须为假')),'Vortox legal warning');}
console.log('Information chain / contribution checks:',count);
// Three full Jiangcheng games, first night through third day, with different demons.
c.document={addEventListener(){},querySelector(){return null}};
vm.runInContext(fs.readFileSync(new URL('allocation.js',import.meta.url),'utf8'),c);
vm.runInContext(fs.readFileSync(new URL('drawing.js',import.meta.url),'utf8'),c);
for(const demon of ['小恶魔','亡骨魔','涡流']){
  const game=E.create(10,'custom');game.customRoles=c.ClockDraw.scriptRoles(script,game);game.scriptTitle='江城★决';
  const names=['厨师','占卜师','筑梦师','僧侣','女裁缝','神谕者','陌客','教父','红唇女郎',demon];
  names.forEach((name,i)=>E.assign(game,'p'+(i+1),game.customRoles.find(r=>r.name===name).id));E.next(game);
  for(let round=1;round<=3;round++){
    for(const item of E.night(game))E.complete(game,item.key,item.pid?['p2']:[],'模拟对局：记录线下处理');
    E.next(game);claim(game,'p1','note',[],'uncertain','第 '+round+' 天公开讨论');
    E.nominate(game,'p1',round===1?'p8':round===2?'p7':'p9');game.players.filter(p=>p.alive).slice(0,game.vote.threshold).forEach(p=>E.toggleVote(game,p.id));E.finalize(game);E.execute(game);
    const source=game.information.claims.at(-1);I.addDecision(game,{actor:'p1',impact:round===2?-1:2,beneficiary:'good',text:'本日提名选择',reason:'关联本日提名与公开讨论，模拟已确认影响',knowledge:source.text,references:[source.id,'V'+(round-1)],confirmed:true});
    if(round<3)E.next(game);
  }
  game.winner='good';const analysis=I.analyze(E.validate(JSON.parse(JSON.stringify(game))));
  check(analysis.chains.length===3&&analysis.decisions.length===3,demon+' full information chain through third day');
  check(analysis.awards.mvp.ids.join()==='p1',demon+' contribution-based MVP');
  check(analysis.awards.maqui.ids.length===0,demon+' no forced losing-side blame');
  console.log('PASS Jiangcheng full game:',demon,'3 nights / days; chains',analysis.chains.length);
}
// Backfilled choices explicitly preserve historical alignment and reject future evidence.
s=make();s.round=3;claim(s,'p1','note',[]);const future=s.information.claims[0].id;
assert.throws(()=>I.addDecision(s,{actor:'p1',round:1,period:'day',team:'good',impact:1,beneficiary:'good',text:'旧选择',reason:'后果',knowledge:'当时',references:[future],confirmed:true}),/之后/);count++;
check(I.analyze(s).awards.mvp.ids.length===0,'unended backfill remains unranked');
console.log('Total information / contribution checks:',count);
