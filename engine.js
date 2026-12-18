(function(root) {
  'use strict';
  const copy = x => JSON.parse(JSON.stringify(x));
  function randomInt(max){
    if(!Number.isInteger(max)||max<1||max>0x100000000)throw Error('随机范围不正确。');
    if(root.crypto?.getRandomValues){const limit=Math.floor(0x100000000/max)*max,word=new Uint32Array(1);do{root.crypto.getRandomValues(word);}while(word[0]>=limit);return word[0]%max;}
    return Math.floor(Math.random()*max);
  }
  function shuffle(values){const a=[...values];for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
  const counts = {5:[3,0,1,1],6:[3,1,1,1],7:[5,0,1,1],8:[5,1,1,1],9:[5,2,1,1],10:[7,0,2,1],11:[7,1,2,1],12:[7,2,2,1],13:[9,0,3,1],14:[9,1,3,1],15:[9,2,3,1]};
  const label = s => s.phase === 'setup' ? '布置' : `第 ${s.round} ${s.phase === 'night' ? '夜' : '天'}`;
  const create = (n=10, script='tb', names=[]) => ({version:1,id:Date.now().toString(36),title:'未命名的钟楼',script,customRoles:[],players:Array.from({length:n},(_,i)=>({id:'p'+(i+1),name:names[i]||`${i+1}号玩家`,role:'',shownRole:'',team:'good',alive:true,ghost:true,statuses:[],note:'',used:false,retained:false})),phase:'setup',round:0,completed:[],nightRecords:[],history:[],note:'',bluffs:[],nominations:[],vote:null,block:null,executed:'',demo:false,layout:'circle',winner:null});
  const getRoles = s => {
    const byId=new Map((root.CLOCK_DATA?.roles||root.BASE_ROLES||[]).map(r=>[r.id,r]));
    for(const r of s.customRoles||[])if(!byId.has(r.id)||s.script==='custom')byId.set(r.id,r);
    return [...byId.values()].map(r=>({ ...r, ...(!root.CLOCK_DATA&&(root.CN_ROLES||{})[r.id] ? {name:root.CN_ROLES[r.id][0],ability:root.CN_ROLES[r.id][1],guide:root.CN_ROLES[r.id][2]||''}: {}), ...(s.orderOverrides?.[r.id]||{}) }));
  };
  const role = (s,id) => {const all=getRoles(s),key=root.CLOCK_DATA?.aliases[id]||id,direct=all.find(r=>r.id===key);if(direct||typeof key!=='string')return direct;const norm=x=>String(x).toLowerCase().replace(/[^a-z0-9]/g,'');return all.find(r=>norm(r.id)===norm(key));};
  const player = (s,id) => s.players.find(p=>p.id===id);
  const playerName = (s,p) => {if(!p)return '未知玩家';const seat=s.players.indexOf(p)+1,name=String(p.name||'').trim();return `${seat}号玩家`+(!name||/^\d+\s*号(?:玩家)?$/.test(name)?'':`（${name}）`);};
  const inScript = (s,r) => r.edition===s.script||(root.CLOCK_DATA?.editions.find(e=>e.id===s.script)?.roles||[]).some(id=>(root.CLOCK_DATA?.aliases[id]||id)===r.id);
  const alive = s => s.players.filter(p=>p.alive && role(s,p.role)?.team!=='traveler').length;
  const expected = s => {
    const n=s.players.filter(p=>role(s,p.role)?.team!=='traveler').length;
    const manual=s.draw?.prepared&&Array.isArray(s.draw.counts)&&s.draw.counts.length===4&&s.draw.counts.every(x=>Number.isInteger(x)&&x>=0)&&s.draw.counts.reduce((a,b)=>a+b,0)===n;
    const c=[...(manual?s.draw.counts:counts[n]||[])];
    if(!c.length)return null;
    if(s.hostageSetup&&!s.hostageSetup.resolved){c[0]++;c[3]--;}
    if(s.kazaliSetup&&!s.kazaliSetup.resolved){c[0]+=c[2];c[2]=0;}
    if(manual)return c;
    const hasRole=id=>s.players.some(p=>(root.ClockEffects?.rid(s,p)||p.role)===id);
    if(hasRole('baron')){c[0]-=2;c[1]+=2;}
    if(hasRole('fanggu')){c[0]--;c[1]++;}
    if(hasRole('vigormortis')&&c[1]>0){c[0]++;c[1]--;}
    if(s.players.some(p=>(root.ClockEffects?.rid(s,p)||p.role)==='balloonist'&&/直到/.test(role(s,p.role)?.ability))){c[0]--;c[1]++;}
    return c;
  };
  function log(s,text,type='操作',detail='') {
    s.history.unshift({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),at:new Date().toISOString(),phase:label(s),text,type,detail});
    if(s.history.length>1000)s.history.length=1000;
  }
  function assign(s,id,newRole,reason='',shown=false) {
    const p=player(s,id),r=role(s,newRole);if(!p||!r)throw Error('请选择有效角色。');
    const old=shown?p.shownRole:p.role;
    if(shown){p.shownRole=newRole;}else{p.role=newRole;p.team=['minion','demon'].includes(r.team)?'evil':'good';p.used=false;p.shownRole='';}
    log(s,`${p.name}：${role(s,old)?.name||'未分配'} → ${r.name}${shown?'（认知角色）':''}`,'角色变化',reason||'说书人手动调整');
    s.history[0].playerId=p.id;
  }
  function status(s,id,text,source='',expiry='manual') {
    const p=player(s,id);if(!p)throw Error('玩家不存在。');
    if(p.statuses.length>=20)throw Error('该玩家标记已达 20 个，请先清理。');
    p.statuses.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),text:text.slice(0,80),source,expiry,createdRound:s.round,createdPhase:s.phase});
    log(s,`${p.name}：添加「${text}」`,'状态',source?`来源：${player(s,source)?.name||source}`:'');
  }
  function death(s,id,reason='说书人裁定') {
    const p=player(s,id);if(!p||!p.alive)throw Error('该玩家已经死亡。');
    root.ClockEffects?.sync(s);
    if(root.ClockEffects?.abilityRid(s,p)==='poppygrower'&&root.ClockEffects.active(s,p)&&!root.ClockEffects.simulated(s,p))s.poppyRecognitionPending=true;
    p.alive=false;p.ghost=true;log(s,`${p.name} 死亡`,'死亡',reason);
  }
  function next(s) {
    if(s.winner)throw Error('本局已结束。');
    if(s.vote)throw Error('请先结算或取消当前提名。');
    if(s.phase==='night'&&s.round===1&&s.hostageSetup&&!s.hostageSetup.resolved)throw Error('请先完成首夜人质选定，再结束首夜。');
    root.ClockAdvisor?.checkpoint(s);
    if(s.phase==='setup'){s.phase='night';s.round=1;root.ClockAdvisor?.capture(s,true);}
    else if(s.phase==='night'){s.phase='day';s.executed='';s.block=null;}
    else{s.phase='night';s.round++;s.completed=[];}
    s.players.forEach(p=>{p.statuses=p.statuses.filter(t=>!(t.expiry==='next-night'&&s.phase==='night')&&!(t.expiry==='next-day'&&s.phase==='day'));});
    s.completed=[];log(s,`进入${label(s)}`,'流程');
  }
  function night(s) {
    if(s.phase!=='night')return [];
    const list=[];
    const poppy=s.players.some(p=>root.ClockEffects?.abilityRid(s,p)==='poppygrower'&&root.ClockEffects.active(s,p)&&!root.ClockEffects.simulated(s,p));
    if(poppy&&s.round===1&&!s.completed.includes('minion-info')&&!s.nightRecords.some(x=>x.key==='minion-info'))s.poppyBlocked=true;
    const hideRecognition=s.poppyBlocked&&!s.poppyRecognitionDone;
    if(root.CLOCK_DATA?.nightFlow){
      const n=s.players.filter(p=>role(s,p.role)?.team!=='traveler').length;
      root.CLOCK_DATA.nightFlow.forEach(x=>{const order=s.round===1?x.firstNight:x.otherNight;if(order>0&&n>=x.minPlayers)list.push({key:x.id==='minioninfo'?'minion-info':x.id==='demoninfo'?'demon-info':x.id,name:x.id==='demoninfo'?'恶魔信息':x.name,order,pid:'',guide:x.description,condition:'通用流程',ability:x.description});});
    }else if(s.round===1&&s.players.filter(p=>role(s,p.role)?.team!=='traveler').length>=7){
      list.push({key:'minion-info',name:'爪牙互认',order:-2,pid:'',guide:'叫醒所有爪牙，让他们互相认识，并指出恶魔。不要叫醒恶魔。',condition:'首夜 · 至少 7 名非旅行者玩家',ability:'爪牙知道恶魔与其他爪牙。'});
      list.push({key:'demon-info',name:'恶魔信息',order:-1,pid:'',guide:'叫醒恶魔，指出爪牙，并展示三个不在场的善良角色作为伪装。',condition:'首夜 · 至少 7 名非旅行者玩家',ability:'检查三个伪装角色没有实际在场。'});
    }
    if(hideRecognition){for(let i=list.length-1;i>=0;i--){if(list[i].key==='minion-info')list.splice(i,1);else if(list[i].key==='demon-info'){list[i].guide=list[i].ability='罂粟生效：只展示三个不在场的善良伪装角色，不告知爪牙或恶魔名单；没有邪恶互认环节。';list[i].condition='罂粟 · 只给恶魔伪装';}}}
    if(s.poppyRecognitionPending&&!s.poppyRecognitionDone)list.push({key:'poppy-recognition',pid:'',name:'罂粟死亡 · 邪恶互认',order:15,guide:'健康罂粟死亡：今晚让恶魔与爪牙互相认识，指出恶魔及所有爪牙。',ability:'恢复邪恶互认，仅处理一次。',condition:'健康罂粟死亡触发'});
    if(s.round===1&&s.hostageSetup&&!s.hostageSetup.resolved){const r=role(s,s.hostageSetup.role);list.push({key:'hostage-setup',pid:'',name:'人质先生 · 首夜选定人质',order:r?.firstNight||8,guide:'初始抽牌全部保留镇民身份。叫醒所有爪牙，让他们秘密选择一名存活的善良玩家；选中座位后确认，此时该玩家才转为邪恶并成为人质先生。罂粟种植者生效时由说书人决定，不进行爪牙互认。',ability:r?.ability||'',condition:'首夜 · 必须选择一名善良玩家'});}
    s.players.forEach(p=>{
      const actual=role(s,p.role),r=role(s,p.shownRole||p.role);if(!r)return;
      if(s.round===1&&s.hostageSetup?.resolved&&actual?.name==='人质先生')return;
      const roleKey=root.ClockEffects?.identity(r)||r.id;
      const first=s.round===1||root.ClockEffects?.needsFirst(s,p,r);
      const order=first?r.firstNight:r.otherNight;
      const conditional=['ravenkeeper','sage','grandmother','scarletwoman','moonchild','gossip','godfather','juggler','barber'].includes(roleKey);
      const diedTonight=!p.alive&&s.history.some(h=>h.type==='死亡'&&h.phase===label(s)&&h.text===`${p.name} 死亡`);
      if(!p.alive&&!p.retained&&!((['ravenkeeper','sage'].includes(roleKey))&&diedTonight))return;
      if(order>0)list.push({key:`${p.id}:${r.id}`,pid:p.id,role:r.id,name:r.name,order,ability:r.ability,guide:(first?r.firstNightReminder:r.otherNightReminder)||r.guide||'依照角色能力处理，记录选择和结果。',english:first?r.firstNightReminder:r.otherNightReminder,condition:conditional?'条件行动 · 先核对触发条件':p.used?'每局能力已标记使用 · 核对后跳过':'按角色能力执行',drunk:actual?.id==='drunk'||p.statuses.some(t=>!t.suspended&&/醉酒|中毒/.test(t.text))});
    });
    return list.sort((a,b)=>a.order-b.order);
  }
  function complete(s,key,targets=[],result='',skipped=false) {
    const item=root.ClockEngine.night(s).find(x=>x.key===key);if(!item)throw Error('该行动已不在当前夜序中。');
    if(s.completed.includes(key))throw Error('该行动已完成。');
    if(key==='hostage-setup'){
      const target=player(s,targets[0]);if(skipped||targets.length!==1||!target?.alive||target.team!=='good')throw Error('人质首夜必须选择一名存活的善良玩家。');
      const originalRole=target.role;target.demonRole=s.hostageSetup.role;target.team='evil';Object.assign(s.hostageSetup,{resolved:true,target:target.id,originalRole});log(s,`${target.name}成为邪恶人质先生；保留${role(s,originalRole)?.name}角色与能力`,'角色变化');
    }
    s.completed.push(key);
    if(key==='poppy-recognition'){s.poppyRecognitionPending=false;s.poppyRecognitionDone=true;}
    s.nightRecords.push({phase:label(s),key,pid:item.pid,targets,result,skipped});
    log(s,`${item.name}${item.pid?' · '+player(s,item.pid)?.name:''}：${skipped?'已跳过':'已完成'}`,'夜间行动',`${targets.length?'选择：'+targets.map(id=>player(s,id)?.name).join('、')+'\n':''}${result||'未记录额外信息'}`);
  }
  function nominate(s,from,to) {
    if(s.phase!=='day')throw Error('请先进入白天。');
    if(s.executed)throw Error('今天已处决；额外处决请使用手动裁定并记录原因。');
    if(s.vote)throw Error('请先结算当前提名。');
    const p=player(s,from),t=player(s,to);if(!p?.alive||!t)throw Error('提名者必须存活，且被提名者必须存在。');
    if(s.nominations.some(n=>n.round===s.round&&n.from===from))throw Error('该玩家今天已提名。');
    if(s.nominations.some(n=>n.round===s.round&&n.to===to))throw Error('该玩家今天已被提名。');
    s.vote={from,to,voters:[],weights:{},threshold:Math.ceil(alive(s)/2),round:s.round};
    log(s,`${p.name} 提名 ${t.name}`,'提名');
  }
  function toggleVote(s,id) {
    if(!s.vote)throw Error('没有进行中的提名。');
    const p=player(s,id);if(!p||( !p.alive&&!p.ghost))throw Error('该死亡玩家已用完投票标记。');
    s.vote.voterDemons||={};const i=s.vote.voters.indexOf(id);if(i>=0){s.vote.voters.splice(i,1);delete s.vote.voterDemons[id];}else{s.vote.voters.push(id);s.vote.voterDemons[id]=!!p.demonRole||role(s,p.role)?.team==='demon';}
  }
  function finalize(s) {
    if(!s.vote)throw Error('没有进行中的提名。');
    const v=s.vote;v.count=v.voters.reduce((sum,id)=>sum+Number(v.weights[id]??1),0);
    v.voters.forEach(id=>{const p=player(s,id);if(!p.alive)p.ghost=false;});
    v.demonVoters=v.voters.filter(id=>v.voterDemons?.[id]??(!!player(s,id)?.demonRole||role(s,player(s,id)?.role)?.team==='demon'));
    s.nominations.push(copy(v));
    if(v.count>=v.threshold){
      if(!s.block||v.count>s.block.count)s.block={id:v.to,from:v.from,count:v.count,tied:false};
      else if(v.count===s.block.count)s.block={id:'',count:v.count,tied:true};
    }
    log(s,`${player(s,v.to).name} 获得 ${v.count} 票`,'投票',`通过门槛：${v.threshold}；投票者：${v.voters.map(id=>player(s,id).name).join('、')||'无'}`);
    s.vote=null;
  }
  function execute(s,killed=true) {
    if(s.phase!=='day'||s.vote||!s.block?.id||s.block.tied||s.executed)throw Error('当前没有可处决的玩家。');
    const p=player(s,s.block.id),died=killed&&p.alive;s.executed=p.id;
    log(s,`${p.name} 被处决${killed?'':'但未死亡'}`,'处决',killed?'处决并死亡':'说书人裁定能力阻止死亡');
    s.history[0].playerId=p.id;
    s.history[0].died=died;
    s.history[0].team=p.team;s.history[0].role=p.role;s.history[0].category=root.ClockEngine.characterType?.(s,p)||role(s,p.role)?.team;
    if(killed&&p.alive)root.ClockEngine.death(s,p.id,'处决');
    s.block=null;
  }
  function validate(s) {
    if(!s||s.version!==1||!Array.isArray(s.players)||s.players.length<5||s.players.length>30)throw Error('存档格式不正确：需为本工具版本 1、5–30 名玩家。');
    if(!['setup','day','night'].includes(s.phase)||!Number.isInteger(s.round)||s.round<0||s.round>1000)throw Error('存档阶段或轮次不正确。');
    const ids=new Set();for(const p of s.players){if(!p||typeof p.id!=='string'||ids.has(p.id)||typeof p.name!=='string'||typeof p.role!=='string'||!Array.isArray(p.statuses)||typeof p.alive!=='boolean')throw Error('玩家数据不完整或编号重复。');ids.add(p.id);if(p.statuses.length>20)throw Error('玩家标记过多。');}
    for(const field of ['history','nominations','completed','nightRecords','bluffs','customRoles'])if(!Array.isArray(s[field]))throw Error('存档缺少字段：'+field);
    if(typeof s.note!=='string'||typeof s.title!=='string')throw Error('存档笔记或标题不正确。');
    for(const p of s.players){
      if(typeof p.ghost!=='boolean'||!['good','evil'].includes(p.team)||typeof p.note!=='string'||typeof p.shownRole!=='string')throw Error('玩家阵营、投票标记或笔记格式不正确。');
      for(const t of p.statuses)if(!t||typeof t.id!=='string'||typeof t.text!=='string'||!['manual','next-night','next-day'].includes(t.expiry))throw Error('状态标记格式不正确。');
    }
    for(const h of s.history)if(!h||typeof h.text!=='string'||typeof h.type!=='string'||typeof h.phase!=='string'||typeof h.at!=='string')throw Error('历史记录格式不正确。');
    for(const r of s.customRoles)if(!r||typeof r.id!=='string'||typeof r.name!=='string'||typeof r.ability!=='string'||!['townsfolk','outsider','minion','demon','traveler','fabled'].includes(r.team))throw Error('自定义角色格式不正确。');
    if(s.globalReminders&&!Array.isArray(s.globalReminders))throw Error('全局提醒格式不正确。');
    for(const g of s.globalReminders||[])if(!g||typeof g.name!=='string'||typeof g.detail!=='string')throw Error('全局提醒内容不正确。');
    if(s.vote&&(!ids.has(s.vote.from)||!ids.has(s.vote.to)||!Array.isArray(s.vote.voters)||s.vote.voters.some(id=>!ids.has(id))))throw Error('投票引用了不存在的玩家。');
    if(s.block?.id&&!ids.has(s.block.id))throw Error('处决台引用了不存在的玩家。');
    if(s.draw&&root.ClockAllocation)root.ClockAllocation.validate(s);
    root.ClockEffects?.validate(s);
    root.ClockFlow?.validate(s);
    root.ClockInformation?.validate(s);
    return copy(s);
  }
  root.ClockEngine={copy,randomInt,shuffle,create,label,getRoles,role,player,playerName,alive,expected,inScript,log,assign,status,death,next,night,complete,nominate,toggleVote,finalize,execute,validate,counts};
})(typeof window!=='undefined'?window:globalThis);
