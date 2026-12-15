(function(root){
  'use strict';
  const E=root.ClockEngine, key=r=>root.ClockEffects?.identity(r)||r?.id;
  const types={note:'公开发言',evil:'至少一人邪恶',good:'全部善良',demon:'至少一人恶魔',notdemon:'都不是恶魔',same:'两人同阵营',different:'两人不同阵营'};
  const label=(s,id)=>(s.players.findIndex(p=>p.id===id)+1)+'号';
  function context(s,c){const round=c.round===undefined?s.round:Number(c.round),phase=c.period||s.phase;if(!Number.isInteger(round)||round<0||round>s.round||!['day','night','setup'].includes(phase))throw Error('记录时间不正确，不能选择尚未发生的轮次。');return {round,phase:phase==='setup'?'布置':'第 '+round+' '+(phase==='night'?'夜':'天')};}
  const order=x=>{const m=String(x.phase||'').match(/第\s*(\d+)\s*([天夜])/);return m?Number(m[1])*2+(m[2]==='天'?1:0):0;};
  function store(s){s.information||={claims:[],decisions:[],awards:{}};return s.information;}
  function addClaim(s,c){
    if(!E.player(s,c.actor))throw Error('请选择发言玩家。');
    if(!types[c.type]||!['uncertain','reliable','false'].includes(c.reliability))throw Error('请选择信息类型与可靠性。');
    if(typeof c.text!=='string'||!c.text.trim()||c.text.length>2000)throw Error('请记录实际发言，最多 2000 字。');
    const targets=[...new Set(c.targets||[])];if(targets.some(id=>!E.player(s,id)))throw Error('信息目标不存在。');
    if(c.type!=='note'&&!targets.length||['same','different'].includes(c.type)&&targets.length!==2)throw Error('请选择对应目标；同阵营或不同阵营需要两人。');
    const data=store(s);if(data.claims.length>=500)throw Error('本局最多保存 500 条公开信息。');
    const references=events(s).map(e=>e.id);if(c.source&&!references.includes(c.source))throw Error('关联记录已变化，请重新选择。');
    const p=E.player(s,c.actor),r=E.role(s,p.role);
    const time=context(s,c);data.claims.push({id:'C'+(Date.now().toString(36))+Math.random().toString(36).slice(2,6),actor:c.actor,targets,type:c.type,text:c.text.trim(),reliability:c.reliability,reason:String(c.reason||'').slice(0,2000),source:c.source||'',...time,at:new Date().toISOString(),role:r?.name||'',team:p.team,impaired:time.round===s.round?!!root.ClockEffects?.impaired(s,p):false});
  }
  function events(s){
    const actions=(s.roleActions||[]).map((a,i)=>({...a,id:'A'+i,actor:a.source,text:a.result||'能力记录',kind:'技能'}));
    const nights=(s.nightRecords||[]).filter(a=>!actions.some(b=>b.actor===a.pid&&b.phase===a.phase&&b.text===a.result)).map((a,i)=>({...a,id:'N'+i,actor:a.pid,text:a.result||'夜间记录',kind:'夜间'}));
    return [...actions,...nights,...s.nominations.map((v,i)=>({id:'V'+i,actor:v.from,targets:[v.to],phase:'第 '+v.round+' 天',kind:'投票',text:label(s,v.from)+'提名'+label(s,v.to)+'，'+v.count+'票；投票者 '+v.voters.map(id=>label(s,id)).join('、')})),...s.history.filter(h=>['处决','死亡','角色变化','特殊行动'].includes(h.type)).map(h=>({id:'H'+h.id,actor:h.playerId,targets:[],phase:h.phase,kind:h.type,text:h.text}))];
  }
  function addDecision(s,d){
    const p=E.player(s,d.actor),claims=store(s).claims;
    if(!p||!['good','evil'].includes(d.beneficiary)||![-3,-2,-1,1,2,3].includes(Number(d.impact)))throw Error('请选择玩家、受益阵营和影响程度。');
    if(!d.text?.trim()||!d.reason?.trim()||!d.knowledge?.trim())throw Error('请补齐选择、实际后果和当时已知信息。');
    const refs=[...new Set(d.references||[])],valid=new Set([...claims,...events(s)].map(x=>x.id));
    if(!refs.length||refs.some(id=>!valid.has(id)))throw Error('至少关联一条本局证据。');
    const decisionTime=context(s,d),sourceRecords=[...claims,...events(s)].filter(x=>refs.includes(x.id));if(sourceRecords.some(x=>order(x)>order(decisionTime)))throw Error('所选证据发生在选择之后，请核对实际发生时间，避免赛后倒推。');
    if(store(s).decisions.length>=500)throw Error('本局最多保存 500 项选择。');
    const time=context(s,d),team=!d.team||d.team==='current'?p.team:d.team;if(!['good','evil'].includes(team))throw Error('当时阵营不正确。');if(time.round!==s.round&&(!d.team||d.team==='current'))throw Error('补记之前轮次时，请明确选择当时阵营。');store(s).decisions.push({id:'D'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),actor:p.id,team,role:String(d.historicalRole||E.role(s,p.role)?.name||'').slice(0,100),...time,at:new Date().toISOString(),text:String(d.text).slice(0,2000),reason:String(d.reason).slice(0,2000),knowledge:String(d.knowledge).slice(0,2000),references:refs,beneficiary:d.beneficiary,impact:Number(d.impact),confirmed:!!d.confirmed,excused:!!d.excused});
  }
  function fits(c,evil,demon){
    const n=c.targets.filter(id=>evil.has(id)).length;
    const truth={evil:n>0,good:n===0,demon:c.targets.includes(demon),notdemon:!c.targets.includes(demon),same:n===0||n===2,different:n===1}[c.type];
    return c.reliability==='false'?!truth:truth;
  }
  function solve(s,claims){
    // A public single-demon alignment model, never read the actual role/team here.
    const ids=s.players.map(p=>p.id),structured=claims.filter(c=>c.type!=='note'),candidates=[];let visited=0,truncated=false;
    for(const demon of ids){let found=false;const evil=new Set([demon]);
      function walk(i){if(found||truncated)return;if(++visited>60000){truncated=true;return;}if(i===ids.length){if(structured.every(c=>fits(c,evil,demon)))found=true;return;}if(ids[i]===demon){walk(i+1);return;}walk(i+1);if(!found&&!truncated){evil.add(ids[i]);walk(i+1);evil.delete(ids[i]);}}
      walk(0);if(found)candidates.push(demon);if(truncated)break;
    }
    return {candidates,truncated,visited};
  }
  function awards(s){
    const data=s.information||{decisions:[],awards:{}},winner=s.winner,valid=new Set([...data.claims||[],...events(s)].map(x=>x.id));
    const rows=s.players.map(p=>({id:p.id,team:p.team,score:0,evidence:[]}));
    for(const d of data.decisions){if(!d.confirmed||d.excused||d.references.some(id=>!valid.has(id)))continue;
      const row=rows.find(p=>p.id===d.actor);if(!row)continue;
      // Contribution belongs to the alignment at the decision, not retrospective identity.
      const value=d.beneficiary===d.team?d.impact:-d.impact;
      row.evidence.push({...d,value});if(d.team===row.team)row.score+=value;
    }
    function select(kind){const side=kind==='mvp'?winner:winner==='good'?'evil':'good',negative=kind==='maqui';
      if(!winner)return {ids:[],status:'本局未结束，暂不评选'};
      const eligible=rows.filter(r=>r.team===side&&(negative?r.score<0:r.score>0)),best=eligible.length?(negative?Math.min(...eligible.map(r=>r.score)):Math.max(...eligible.map(r=>r.score))):0;
      const auto=eligible.filter(r=>r.score===best).map(r=>r.id),override=data.awards?.[kind];
      if(override?.none)return {ids:[],status:'说书人裁定不评选',reason:override.reason};
      if(override?.id&&rows.some(r=>r.id===override.id&&r.team===side)&&override.reason)return {ids:[override.id],status:'说书人裁定',reason:override.reason};
      return {ids:auto,status:!auto.length?'证据不足，不评选':auto.length>1?'同分候选，请核对贡献':'有记录支持的候选'};
    }
    return {rows,mvp:select('mvp'),maqui:select('maqui'),note:'影响程度由说书人确认，分数不是客观能力排名；技能次数与错误投票不会自动计为贡献或败笔。转阵营前的行动单独展示，不混入最终阵营评分。'};
  }
  function analyze(s){
    const data=s.information||{claims:[],decisions:[],awards:{}},claims=data.claims,current=claims.filter(c=>c.round===s.round),known=current.filter(c=>c.reliability!=='uncertain'&&c.type!=='note'),reliable=solve(s,known),assumed=solve(s,current.filter(c=>c.type!=='note').map(c=>({...c,reliability:c.reliability==='uncertain'?'reliable':c.reliability}))),conflicts=[],suggestions=[];
    if(known.length&&!reliable.candidates.length&&!reliable.truncated){for(const c of known.slice(0,40)){const without=solve(s,known.filter(x=>x.id!==c.id));if(without.candidates.length&&!without.truncated)conflicts.push(c.id);}suggestions.push('已确认信息之间无一致解释：核对信息原文、时间、醉毒、特殊认定与身份变化，不要为了平衡改真实信息。');if(known.length>40)suggestions.push('冲突定位只检查前 40 条，未标记的信息也可能参与矛盾。');}
    if(!claims.length)suggestions.push('先补录玩家实际公开的信息；夜间获得信息并不代表已在白天公开。');
    else if(assumed.truncated||reliable.truncated)suggestions.push('搜索达到上限，当前候选不完整，不能据此排除其他座位。');
    else if(assumed.candidates.length===1)suggestions.push('公开陈述在当前模型下只指向一个座位；先检查是否依赖未证实发言，留出质疑和反证的讨论机会。');
    else if(!assumed.candidates.length)suggestions.push('把公开陈述全部当真会产生矛盾：鼓励玩家找出依赖的假设和最早冲突的信息。');
    else suggestions.push('仍有 '+assumed.candidates.length+' 个条件候选；下一次合法信息可优先区分这些候选，但玩家自行选择目标。');
    const vortex=s.players.some(p=>p.alive&&key(E.role(s,p.role))==='vortox'&&!root.ClockEffects?.impaired(s,p));
    if(vortex)suggestions.push('涡流在场：镇民能力获得的信息必须为假；不能按“健康信息必真”裁定。公开陈述是否转述能力信息，需要逐条核对。');
    if(s.players.some(p=>['fanggu','snakecharmer','pithag','scarletwoman','imp'].includes(key(E.role(s,p.role)))))suggestions.push('本剧本可能有恶魔转移或身份变化。按各条信息记录时点分段讨论；本页单恶魔静态候选不能自动还原跨夜身份。');
    const chains=claims.map(c=>({...c,targets:c.targets.map(id=>label(s,id)),actorLabel:label(s,c.actor),actions:data.decisions.filter(d=>d.references.includes(c.id)).map(d=>({id:d.id,text:d.text,reason:d.reason,confirmed:d.confirmed})),warning:c.impaired?'记录时处于醉毒，需核对获得信息时状态':c.reliability==='uncertain'?'公开说法尚未证实':''}));
    return {chains,events:events(s),decisions:data.decisions,reliable,assumed,conflicts,suggestions,awards:awards(s),scope:'候选仅检验已录入的阵营、恶魔与两人关系约束；不假定真实身份、初始人数配比或所有发言为真。不解析自由文本、不模拟全部角色规则、特殊认定、多个恶魔和跨夜传位，因此不等于完整角色世界证明。完整信息链展示来源→公开陈述→选择→后果，缺环节明确留空。'};
  }
  function validate(s){if(!s.information)return;const d=s.information;if(!Array.isArray(d.claims)||!Array.isArray(d.decisions)||d.claims.length>500||d.decisions.length>500||!d.awards||typeof d.awards!=='object')throw Error('信息链存档格式不正确。');for(const c of d.claims)if(!c||!E.player(s,c.actor)||!types[c.type]||!Array.isArray(c.targets)||c.targets.some(id=>!E.player(s,id))||typeof c.text!=='string'||!['uncertain','reliable','false'].includes(c.reliability))throw Error('公开信息存档不完整。');for(const x of d.decisions)if(!x||!E.player(s,x.actor)||!Array.isArray(x.references)||typeof x.text!=='string'||typeof x.reason!=='string'||typeof x.knowledge!=='string'||!['good','evil'].includes(x.team)||!['good','evil'].includes(x.beneficiary)||![-3,-2,-1,1,2,3].includes(x.impact))throw Error('贡献证据存档不完整。');}
  root.ClockInformation={types,store,addClaim,addDecision,events,analyze,awards,validate};
})(typeof window!=='undefined'?window:globalThis);
