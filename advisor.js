(function(root){
  'use strict';
  const E=root.ClockEngine;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const defaults={capacity:1,execution:1,information:1,pressure:1};
  const profiles={investigator:[6,'首夜定位爪牙'],chef:[5,'首夜邪恶相邻数'],grandmother:[7,'确认善良身份，但有连带死亡风险'],dreamer:[8,'持续角色信息'],fortuneteller:[8,'持续恶魔定位，受红鲱鱼影响'],philosopher:[8,'获得能力，可能使原角色醉酒'],snakecharmer:[7,'定位与身份交换风险'],amnesiac:[5,'自定义能力，需人工校准'],widow:[9,'查看魔典并持续投毒'],poisoner:[7,'夜间投毒'],pithag:[9,'改变角色与恶魔数量'],fanggu:[9,'击杀并可转移至外来者'],vigormortis:[9,'死亡爪牙保留能力并毒镇民'],imp:[8,'夜间击杀与自杀传位'],recluse:[3,'可能被认作邪恶'],drunk:[2,'没有认知角色能力'],ravenkeeper:[6,'夜死后获得角色信息']};
  const roleKey=r=>root.ClockEffects?.identity(r)||String(r?.id||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  function profile(r,override){
    if(!r)return {score:0,reason:'未分配角色',confidence:'低'};
    const explicit=profiles[roleKey(r)],text=r.ability||'';
    let score=explicit?.[0]??({townsfolk:5,outsider:3,minion:6,demon:8,traveler:5,fabled:5}[r.team]||5);
    const tags=[];
    if(!explicit){if(/每个夜晚|每晚|each night/i.test(text)){score+=1;tags.push('持续能力');}if(/得知|learn/i.test(text)){score+=1;tags.push('信息');}if(/中毒|醉酒|poison|drunk/i.test(text)){score+=1;tags.push('干扰');}if(/每局游戏限一次|once per game/i.test(text)){score-=1;tags.push('每局一次');}}
    if(Number.isFinite(override))return {score:clamp(override,0,10),reason:'说书人手动校准',confidence:'人工'};
    return {score:clamp(score,1,10),reason:explicit?.[1]||('类别基准'+(tags.length?' + '+tags.join('、'):'')),confidence:explicit?'中':'低'};
  }
  function capture(s,exact=false){
    if(s.phase==='setup'||!s.players.some(p=>p.role))return;
    s.advisor||={};
    if(!s.advisor.original){s.advisor.original=Object.fromEntries(s.players.map(p=>[p.id,{role:p.role,team:p.team}]));s.advisor.originalEstimated=!exact;s.advisor.capturedAt=new Date().toISOString();}
  }
  function usage(s){
    const records=new Map();
    for(const a of s.roleActions||[]){const id=a.source;if(!id)continue;const key=id+'|'+a.phase;const old=records.get(key);records.set(key,{pid:id,phase:a.phase,attempts:1,effective:Math.max(old?.effective||0,a.blocked?0:1),blocked:Math.max(old?.blocked||0,a.blocked?1:0),result:String(a.result||'').slice(0,500),targets:a.targets||[]});}
    for(const a of s.nightRecords||[]){if(!a.pid||records.has(a.pid+'|'+a.phase))continue;records.set(a.pid+'|'+a.phase,{pid:a.pid,phase:a.phase,attempts:1,effective:a.skipped||/失效|模拟/.test(a.result)?0:1,blocked:/失效|模拟/.test(a.result)?1:0,skipped:!!a.skipped,result:String(a.result||'').slice(0,500),targets:a.targets||[]});}
    return [...records.values()];
  }
  function assess(s){
    const a=s.advisor||{},weights={...defaults,...a.weights},facts=usage(s);
    const rows=s.players.map((p,i)=>{
      const orig=a.original?.[p.id]||{role:p.role,team:p.team};const originalRole=E.role(s,orig.role),currentRole=E.role(s,p.shownRole||p.role),actual=E.role(s,p.role);
      const base=profile(originalRole,a.roleScores?.[orig.role]),now=profile(currentRole,a.roleScores?.[currentRole?.id]);
      const impaired=root.ClockEffects?.impaired(s,p)||p.statuses.some(t=>!t.suspended&&/中毒|醉酒/.test(t.text));
      const mine=facts.filter(f=>f.pid===p.id),effective=mine.reduce((n,f)=>n+f.effective,0),blocked=mine.reduce((n,f)=>n+f.blocked,0);
      const oneShot=/每局游戏限一次|once per game/i.test(currentRole?.ability||'');
      const active=p.alive||p.retained;const multiplier=!active?0:impaired?.15:oneShot&&p.used?.25:1;
      return {id:p.id,seat:i+1,originalRole:originalRole?.name||'未分配',originalRoleId:orig.role,originalTeam:orig.team,currentRole:actual?.name||'未分配',abilityRole:currentRole?.name,team:p.team,category:actual?.team,originalScore:base.score,baseReason:base.reason,confidence:base.confidence,score:+(now.score*multiplier).toFixed(1),alive:p.alive,retained:!!p.retained,impaired:!!impaired,used:!!p.used,effective,blocked,ability:currentRole?.ability||'',ghost:!!p.ghost};
    });
    const daily=Array.from({length:Math.min(s.round,1000)},(_,i)=>{
      const round=i+1,hs=s.history.filter(h=>new RegExp('第\\s*'+round+'\\s*天').test(h.phase)),executions=hs.filter(h=>h.type==='处决').map(h=>({pid:h.playerId||s.players.find(p=>h.text.startsWith(p.name+' 被处决'))?.id,killed:!h.text.includes('未死亡'),team:h.team,category:h.category}));
      const deaths=s.history.filter(h=>new RegExp('第\\s*'+round+'\\s*[天夜]').test(h.phase)&&h.type==='死亡');
      const votes=s.nominations.filter(n=>n.round===round);
      const trend=(a.timeline||[]).filter(t=>t.round===round).at(-1);
      return {round,trend,nominations:votes.length,votes:votes.map(v=>({from:v.from,to:v.to,count:v.count,threshold:v.threshold,voters:v.voters,weights:v.weights})),executions,deaths:deaths.length,actions:facts.filter(f=>new RegExp('第\\s*'+round+'\\s*[天夜]').test(f.phase))};
    });
    const good=rows.filter(p=>p.team==='good'&&!['traveler','fabled'].includes(p.category)),evil=rows.filter(p=>p.team==='evil'&&!['traveler','fabled'].includes(p.category));
    const avg=ps=>ps.length?ps.reduce((n,p)=>n+p.score,0)/ps.length:0;
    const capacity=clamp((avg(good)-avg(evil))*2,-18,18);
    let execution=0,goodExec=0,evilExec=0;const limitations=[];
    for(const d of daily)for(const ex of d.executions){const row=rows.find(p=>p.id===ex.pid);if(!row){limitations.push('有处决记录无法关联到玩家');continue;}if(!ex.team&&(row.originalTeam!==row.team||row.originalRole!==row.currentRole)){limitations.push('变化身份的处决无法还原当时阵营，未计分');continue;}if((ex.team||row.team)==='evil'){evilExec++;execution+=(ex.category||row.category)==='demon'?16:8;}else{goodExec++;execution-=7;}}
    execution=clamp(execution,-24,24);
    const infoGood=good.reduce((n,p)=>n+(/得知|learn/i.test(p.ability)?Math.min(p.effective,3):0),0),infoEvil=evil.reduce((n,p)=>n+Math.min(p.effective,3),0);
    const information=clamp((infoGood-infoEvil)*2,-14,14);
    const living=s.players.filter(p=>p.alive&&!['traveler','fabled'].includes(E.role(s,p.role)?.team)).length;
    const pressure=s.phase==='setup'?0:living<=3?-18:living<=5?-10:0;
    const parts={capacity:+capacity.toFixed(1),execution,information,pressure};
    const index=clamp(Math.round(50+Object.entries(parts).reduce((n,[k,v])=>n+v*clamp(Number(weights[k])||0,0,2),0)),0,100);
    const winner=s.winner;const label=winner?(winner==='good'?'善良已获胜':'邪恶已获胜'):index>=60?'善良占优':index<=40?'邪恶占优':'双方接近';
    const suggestions=[];
    if(winner)suggestions.push('本局已结束：按每日投票、处决和能力记录复盘，不再调整局势。');
    else if(index<=40){suggestions.push('优先核对存活好人的信息链与中毒来源，让玩家有足够讨论时间；信息必须符合角色规则，涡流等强制错误信息需按特殊能力处理。');if(rows.some(p=>p.team==='good'&&p.impaired))suggestions.push('对失效的信息能力，只有规则确实允许说书人决定结果时，才考虑少给额外误导；不能取消投毒或提前解除醉酒。');}
    else if(index>=60){suggestions.push('检查邪恶是否获得规则要求的互认和三个不在场的善良伪装；不要遗漏已触发的爪牙能力。');if(rows.some(p=>p.impaired))suggestions.push('只有中毒、醉酒或角色能力明确允许时，才能选择有迷惑性的信息；健康玩家的固定信息不能为平衡而更改。');}
    else suggestions.push('保持已有裁定标准，按正常流程执行；关注关键玩家的讨论机会与下一次处决。');
    if(!winner&&living<=5)suggestions.push('已接近终局：先检查恶魔传位、特殊胜负和死后能力，不能仅按存活人数自动判胜。');
    if(!winner&&s.players.some(p=>p.alive&&roleKey(E.role(s,p.role))==='vortox'&&!root.ClockEffects?.impaired(s,p)))suggestions.push('涡流在场：镇民能力获得的信息必须为假，不能以健康为由给真信息；每日无处决的特殊胜负也需核对。');
    if(!winner&&rows.some(p=>roleKey(E.role(s,s.players.find(x=>x.id===p.id)?.role))==='pithag'))suggestions.push('麻脸巫婆创造恶魔时，死亡由说书人按能力裁定；在规则允许范围内考虑维持可玩的单恶魔局面，记录原因。');
    limitations.push('此分数是可校准的启发式局势指数，不是胜率；不从投票推定玩家阵营或能力真实收益。');
    if(!a.original&&s.phase!=='setup'||a.originalEstimated)limitations.push('旧存档原始身份无法可靠还原，已用首次读取时身份并标注。');
    if(!facts.length)limitations.push('尚无技能使用记录，不能判定技能收益。');
    if(rows.some(p=>p.confidence==='低'))limitations.push('部分角色只按类别和能力关键词估分，特殊胜负与自定义能力需要人工校准。');
    if(rows.some(p=>['traveler','fabled'].includes(p.category)))limitations.push('旅行者与传奇能力未纳入双方强度平均值，请单独核对影响。');
    const blueScore=winner==='good'?100:winner==='evil'?0:index;
    return {version:1,gameId:s.id,round:s.round,phase:s.phase,winner,index,label,blueScore,redScore:100-blueScore,parts,weights,rows,daily,goodExec,evilExec,suggestions,limitations:[...new Set(limitations)]};
  }
  function previewBag(s,ids){
    if(!ids.length)return null;
    const preview=E.copy(s);
    preview.phase='setup';preview.round=0;preview.winner='';preview.history=[];preview.nominations=[];preview.roleActions=[];preview.nightRecords=[];
    preview.advisor={weights:{...s.advisor?.weights},roleScores:{...s.advisor?.roleScores}};
    preview.players=ids.map((id,i)=>{const r=E.role(s,id);if(!r)throw Error('角色袋包含未知角色。');return {...E.copy(s.players[i%s.players.length]),id:'bag-'+i,role:id,shownRole:'',team:['minion','demon'].includes(r.team)?'evil':'good',alive:true,retained:false,used:false,statuses:[]};});
    return {...assess(preview),previewCount:ids.length,expectedCount:s.players.length};
  }
  function snapshot(s){
    const result=assess(s);const anonymize=text=>s.players.reduce((t,p,i)=>t.split(p.name).join((i+1)+'号'),String(text||''));
    result.daily.forEach(d=>d.actions.forEach(a=>a.result=anonymize(a.result)));
    const roleRules=E.getRoles(s).filter(r=>E.inScript(s,r)||s.players.some(p=>p.role===r.id||p.shownRole===r.id)).map(r=>({id:r.id,name:r.name,team:r.team,ability:r.ability,firstNightReminder:r.firstNightReminder,otherNightReminder:r.otherNightReminder}));
    const information=root.ClockInformation?.analyze(s);
    const anonymizeData=v=>Array.isArray(v)?v.map(anonymizeData):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,anonymizeData(x)])):typeof v==='string'?anonymize(v):v;
    return {gameId:s.id,chatSession:s.advisor?.chatSession,scriptTitle:s.scriptTitle||s.script,round:s.round,phase:s.phase,roleRules,assessment:result,information:information?anonymizeData(information):undefined,players:result.rows.map(p=>({...p,statuses:s.players.find(x=>x.id===p.id).statuses.filter(t=>!t.suspended).map(t=>({text:anonymize(t.text),source:t.source}))})),actions:usage(s).map(a=>({...a,result:anonymize(a.result)})),bluffs:s.bluffs.map(id=>E.role(s,id)?.name),rules:(s.globalReminders||[]).map(r=>({name:r.name,detail:anonymize(r.detail)}))};
  }
  function checkpoint(s){if(s.phase==='setup')return;s.advisor||={};s.advisor.timeline||=[];const r=assess(s),entry={round:s.round,phase:s.phase,index:r.index,label:r.label};s.advisor.timeline=s.advisor.timeline.filter(t=>!(t.round===s.round&&t.phase===s.phase));s.advisor.timeline.push(entry);}
  root.ClockAdvisor={profile,capture,assess,previewBag,snapshot,usage,checkpoint,defaults};
  if(typeof module!=='undefined')module.exports=root.ClockAdvisor;
})(typeof window!=='undefined'?window:globalThis);
