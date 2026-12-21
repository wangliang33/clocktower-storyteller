(function(root){
  'use strict';
  const E=root.ClockEngine;
  const key=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const roleAliases={陌客:'recluse',诺达鲺:'nodashii',气球驾驶员:'balloonist',集骨者:'bonecollector',流莺:'harlot',咖啡师:'barista',学徒:'apprentice',乞丐:'beggar',人质先生:'hostage'};
  const identity=r=>roleAliases[r?.name]||key(r?.official_id||(root.CLOCK_DATA?.roles||[]).find(x=>x.name===r?.name&&x.edition!=='custom')?.id||r?.id);
  const rid=(s,p)=>identity(E.role(s,p?.role));
  const abilityRid=(s,p)=>(p?.shownRole||p?.kaidouAbility)?identity(E.role(s,p.shownRole||p.kaidouAbility)):rid(s,p);
  const kinds={poison:'中毒',drunk:'醉酒',disabled:'失去能力',protect:'保护',info:'信息',reminder:'提醒'};
  const statusKind=t=>t.kind||(/中毒|毒/.test(t.text)?'poison':/醉酒/.test(t.text)?'drunk':/保护/.test(t.text)?'protect':'reminder');
  const has=(p,k)=>p.statuses.some(t=>!t.suspended&&statusKind(t)===k);
  const impaired=(s,p)=>rid(s,p)==='drunk'||has(p,'poison')||has(p,'drunk');
  const disabled=(s,p)=>!!p&&has(p,'disabled');
  const simulated=(s,p)=>{const r=E.role(s,p?.role),spec=root.ClockAllocation?.recognition(s,r);return !!p?.shownRole&&!!spec&&!spec.replacement&&!/拥有(?:其|该|这个|认知角色|[^。]{0,20}角色)的?能力|have (?:their|that character's) ability/i.test(r.ability);};
  const active=(s,p)=>!!p&&(p.alive||p.retained)&&!impaired(s,p)&&!disabled(s,p);
  const number=(s,id)=>s.players.findIndex(p=>p.id===id)+1;
  const names=(s,ids)=>ids.map(id=>E.playerName(s,E.player(s,id))).join('、');
  function init(s){s.roleActions||=[];s.preparations||={};}
  function mark(s,id,text,source,kind='reminder',life='manual',slot='main'){
    const p=E.player(s,id);if(!p)throw Error('标记目标不存在。');
    E.status(s,id,text,source,life==='next-night'||life==='next-day'?life:'manual');
    Object.assign(p.statuses.at(-1),{kind,sourceRole:rid(s,E.player(s,source)),managed:true,life,slot});
    if(slot==='retained')p.statuses.at(-1).targetRole=p.role;
    if(life==='three-nights')p.statuses.at(-1).untilRound=s.round+3;
    return p.statuses.at(-1);
  }
  function clear(s,source,slot){s.players.forEach(p=>p.statuses=p.statuses.filter(t=>!(t.managed&&t.source===source&&(!slot||t.slot===slot))));}
  function sync(s){
    init(s);
    prepareInitial(s);
    // Dependence is evaluated to a fixed point. A poison source cannot poison
    // itself out of existence: self-targets remain until their normal expiry.
    for(let pass=0;pass<4;pass++){
      let changed=false;
      s.players.forEach(p=>p.statuses.forEach(t=>{
        if(!t.managed)return;
        const source=E.player(s,t.source);
        const expired=t.untilRound!==undefined&&s.round>=t.untilRound&&s.phase===(t.untilPhase||'night');
        if(expired){t.expired=true;return;}
        let suspended=false;
        if(t.life==='source'||['next-night','next-day','three-nights'].includes(t.life)){
          const disabled=source?.statuses.some(x=>x!==t&&!x.suspended&&['poison','drunk','disabled'].includes(statusKind(x)));
          const sourceRole=identity(E.role(s,t.sourceRole))||t.sourceRole;
          suspended=!source||(!source.alive&&!source.retained)||rid(s,source)!==sourceRole||disabled;
        }
        if(t.targetRole&&identity(E.role(s,t.targetRole))!==rid(s,p))suspended=true;
        if(t.sourceAbilityRole&&abilityRid(s,source)!==t.sourceAbilityRole)suspended=true;
        if(t.requiresMinion&&E.role(s,p.role)?.team!=='minion')suspended=true;
        if(t.linkedTarget&&identity(E.role(s,t.linkedRole))!==rid(s,E.player(s,t.linkedTarget)))suspended=true;
        if(t.suspended!==suspended){t.suspended=suspended;changed=true;}
      }));
      s.players.forEach(p=>{if(p.flowRetainedBase!==undefined){const retained=p.flowRetainedBase||p.statuses.some(t=>t.slot==='retained'&&!t.suspended);if(p.retained!==retained){p.retained=retained;changed=true;}}});
      if(!changed)break;
    }
    s.players.forEach(p=>p.statuses=p.statuses.filter(t=>!t.expired));
    s.players.forEach(p=>{
      if(p.flowRetainedBase===undefined)return;
      const markers=p.statuses.filter(t=>t.slot==='retained');
      p.retained=p.flowRetainedBase||markers.some(t=>!t.suspended);
      if(!markers.length)delete p.flowRetainedBase;
    });
    s.players.filter(p=>rid(s,p)==='nodashii').forEach(source=>{
      const wanted=[];if(active(s,source)){
        const i=s.players.indexOf(source),n=s.players.length;
        for(const dir of [-1,1])for(let step=1;step<n;step++){
          const p=s.players[(i+dir*step+n)%n];
          if(E.role(s,p.role)?.team==='townsfolk'){if(!wanted.includes(p.id))wanted.push(p.id);break;}
        }
      }
      s.players.forEach(p=>p.statuses=p.statuses.filter(t=>!(t.source===source.id&&t.slot==='neighbors'&&!wanted.includes(p.id))));
      wanted.forEach(id=>{if(!E.player(s,id).statuses.some(t=>t.source===source.id&&t.slot==='neighbors'))mark(s,id,'无 Dashii 中毒',source.id,'poison','source','neighbors');});
    });
    // A turned or replaced demon also removes former passive targets.
    s.players.forEach(p=>p.statuses=p.statuses.filter(t=>t.slot!=='neighbors'||rid(s,E.player(s,t.source))==='nodashii'));
    const alerts=[];
    s.players.filter(p=>rid(s,p)==='widow'&&active(s,p)).forEach(source=>{
      const targets=s.players.filter(p=>p.statuses.some(t=>t.source===source.id&&t.slot==='widow-knower'&&!t.suspended)&&p.team==='good');
      if(targets.length!==1)alerts.push({source:source.id,text:`${number(s,source.id)}号寡妇：需要一名善良玩家得知寡妇在场（死亡玩家也可）。`,type:'widow-knower'});
    });
    s.effectAlerts=alerts;
  }
  const specs={
    flowergirl:{title:'卖花女孩 · 恶魔是否投票',count:0,other:true,information:true,help:'根据上一白天已记录的全部投票，自动告知是否有恶魔投票；举手但票权为零也计入。'},
    widow:{title:'寡妇 · 毒与知情者',count:1,secondary:'得知寡妇在场的善良玩家',first:true,help:'查看魔典，选择一名玩家中毒；再指定一名善良玩家得知寡妇在场。死亡善良玩家也可；寡妇毒自己时，不给善良玩家知情信息。毒随寡妇能力持续。'},
    poisoner:{title:'投毒者 · 今夜与明日中毒',count:1,help:'选择一名玩家；下次入夜自动清除。'},
    monk:{title:'僧侣 · 恶魔保护',count:1,noSelf:true,other:true,help:'选择自己以外的一名玩家，今晚免受恶魔影响；天亮清除。'},
    sailor:{title:'水手 · 说书人裁定醉酒',count:1,living:true,secondary:'醉酒者：水手或被选玩家',help:'玩家选择一名存活玩家；说书人在水手与被选者之间选择一名醉酒，直到下次入夜。'},
    innkeeper:{title:'旅店老板 · 保护与醉酒',count:2,other:true,secondary:'两名目标中的醉酒者',help:'两名玩家今晚不能死亡（说书人裁定死亡时核对）；其中一名醉酒直到下次入夜。'},
    courtier:{title:'侍臣 · 角色醉酒',count:0,role:true,once:true,secondary:'同角色有多名时，选择其中一名（单名可留空）',help:'每局一次，选择一个角色。在场的该角色之一醉酒三天三夜；未在场也消耗能力。'},
    sweetheart:{title:'心上人 · 死亡后醉酒',count:1,death:true,help:'只在死亡时触发。选择一名玩家持续醉酒，心上人死后仍持续。'},
    puzzlemaster:{title:'解谜大师 · 初始醉酒者',count:1,setup:true,help:'设置一名持续醉酒玩家，即使解谜大师死亡也保留。猜测及恶魔信息另行记入首夜结果。'},
    fortuneteller:{title:'占卜师 · 红鲱鱼',count:1,good:true,setup:true,help:'预先指定一名善良玩家为红鲱鱼；在占卜师眼中视为恶魔。'},
    villageidiot:{title:'村夫 · 多村夫醉酒者',count:1,setup:true,help:'当有多个村夫时，指定其中一名醉酒。'},
    bountyhunter:{title:'赏金猎人 · 邪恶镇民',count:1,town:true,setup:true,help:'设置一名镇民为邪恶；第一夜恶魔/爪牙互认前完成设置。'},
    philosopher:{title:'哲学家 · 获得善良能力',count:0,role:true,once:true,help:'选择善良角色，获得其能力；在场该角色因哲学家而醉酒。'},
    snakecharmer:{title:'舞蛇人 · 选择与交换',count:1,living:true,help:'选择存活玩家。命中恶魔且舞蛇人清醒时交换角色与阵营；原恶魔成为中毒舞蛇人。'},
    noble:{title:'贵族 · 首夜三人信息',count:3,first:true,information:true,help:'清醒时指出三名玩家，其中恰好一名邪恶；可以包含贵族自己。'},
    washerwoman:{title:'洗衣妇 · 首夜角色信息',count:2,first:true,role:true,information:true,roleTeam:'townsfolk',help:'指出两名玩家及一个镇民角色，至少一人是该角色。'},
    librarian:{title:'图书管理员 · 首夜角色信息',count:2,first:true,role:true,information:true,roleTeam:'outsider',zero:true,help:'指出两名玩家及一个外来者角色，至少一人是该角色；也可得知没有外来者。'},
    investigator:{title:'调查员 · 首夜角色信息',count:2,first:true,role:true,information:true,roleTeam:'minion',help:'指出两名玩家及一个爪牙角色，至少一人是该角色。'},
    steward:{title:'事务官 · 善良玩家',count:1,first:true,good:true,information:true,help:'第一夜得知一名善良玩家。'},
    knight:{title:'骑士 · 两名非恶魔',count:2,first:true,information:true,help:'第一夜得知两名不是恶魔的玩家。'},
    grandmother:{title:'祖母 · 孙辈信息',count:1,first:true,good:true,information:true,help:'得知一名善良玩家及其角色；恶魔杀死该玩家时需核对祖母死亡。'},
    chef:{title:'厨师 · 相邻邪恶对数',count:0,first:true,information:true,help:'按圆桌计算相邻邪恶玩家对数，包含首尾相邻。'},
    clockmaker:{title:'钟表匠 · 恶魔爪牙距离',count:0,first:true,information:true,help:'计算恶魔与爪牙最近的座位距离。'},
    empath:{title:'共情者 · 存活邻居',count:0,information:true,help:'得知两个存活邻居中邪恶玩家的数量；不把死亡座位当作存活邻居。'},
    shugenja:{title:'修行者 · 最近邪恶方向',count:0,first:true,information:true,help:'得知最近邪恶玩家所在方向；同距时由说书人决定。'}
  };
  function spec(s,id){const p=E.player(s,id);return specs[abilityRid(s,p)]||{title:`${E.role(s,p?.shownRole||p?.role)?.name||'自定义角色'} · 手动能力引导`,count:null,generic:true,help:E.role(s,p?.shownRole||p?.role)?.ability||'依照剧本规则处理。'};}
  function infoWarning(s,id){const p=E.player(s,id);return impaired(s,p)?'该玩家中毒 / 醉酒：可计算的信息默认给错；说书人可手动改为正确，特殊认定需另行核对。':s.players.some(x=>['spy','recluse'].includes(rid(s,x)))?'在场有间谍 / 隐士：以下按真实角色计算，错误识别由说书人裁定。':'以下按真实阵营与角色计算；特殊错误识别、角色互动由说书人核对。';}
  const shuffled=a=>E.shuffle(a);
  function bluffCandidates(s,all=false){
    const occupied=new Set(s.players.flatMap(p=>[p.role,p.shownRole]).filter(Boolean).map(id=>identity(E.role(s,id))));
    const seen=new Set();
    return E.getRoles(s).filter(r=>{
      const id=identity(r);
      if(!['townsfolk','outsider'].includes(r.team)||(!all&&!E.inScript(s,r))||occupied.has(id)||seen.has(id))return false;
      seen.add(id);return true;
    });
  }
  function prepareBluffs(s,force=false){
    if(s.phase!=='setup'||s.players.some(p=>!p.role))return;
    const candidates=bluffCandidates(s),signature=s.players.map(p=>[p.role,p.shownRole].join(':')).join('|')+'|'+candidates.map(r=>r.id).join(',');
    if(!force&&(s.bluffPreparation?.manual||(!s.bluffPreparation&&s.bluffs?.length))){
      const valid=new Set(bluffCandidates(s,true).map(identity));
      s.bluffs=(s.bluffs||[]).filter(id=>valid.has(identity(E.role(s,id))));
      s.bluffPreparation={manual:true,signature};return;
    }
    if(!force&&s.bluffPreparation?.signature===signature)return;
    if(s.players.filter(p=>E.role(s,p.role)?.team!=='traveler').length<7){s.bluffs=[];s.bluffPreparation={signature};return;}
    s.bluffs=shuffled(candidates).slice(0,3).map(r=>r.id);
    s.bluffPreparation={signature};
  }
  function prepareInitial(s){
    if(s.phase!=='setup'||!s.players.length||s.players.some(p=>!p.role))return;
    prepareBluffs(s);
    const signature=s.players.map(p=>[p.id,p.role,p.shownRole,p.team].join(':')).join('|');
    for(const p of s.players){
      const type=abilityRid(s,p),r=specs[type],old=s.preparations[p.id];
      if(!(r?.information&&r.first)&&type!=='amnesiac')continue;
      if(old&&(!old.auto||old.signature===signature))continue;
      const c=suggest(s,p.id);
      s.preparations[p.id]={...c,roleId:p.role,abilityRole:p.shownRole||p.role,phase:E.label(s),auto:true,signature};
    }
  }
  function misleadingInfo(s,id,c,text){
    const p=E.player(s,id);if(!p||!impaired(s,p)||!text)return text;
    const type=identity(E.role(s,c.actorRole||p.shownRole||p.role)),ids=c.targets||[],role=E.role(s,c.actorRole?c.role1:c.role1||c.role),role2=E.role(s,c.role2),actual=E.role(s,E.player(s,ids[0])?.role);
    const alternate=(excluded,team)=>E.getRoles(s).filter(r=>['townsfolk','outsider','minion','demon'].includes(r.team)&&(!team||r.team===team)&&!excluded.includes(identity(r))).sort((a,b)=>Number(E.inScript(s,b))-Number(E.inScript(s,a)))[0];
    if(['fortuneteller','flowergirl'].includes(type)&&['是','否'].includes(text))return text==='是'?'否':'是';
    if(['chef','clockmaker','empath'].includes(type)&&/^\d+$/.test(text)){const max=type==='empath'?2:type==='clockmaker'?Math.floor(s.players.length/2):s.players.length;return String(type==='clockmaker'?Number(text)%max+1:(Number(text)+1)%(max+1));}
    if(type==='shugenja')return text==='顺时针'?'逆时针':text==='逆时针'?'顺时针':'';
    if(['washerwoman','librarian','investigator'].includes(type)){
      if(ids.length===2&&role&&ids.some(x=>rid(s,E.player(s,x))===identity(role))){const fake=alternate(ids.map(x=>rid(s,E.player(s,x))),role.team);return fake?`${names(s,ids)}；其中一人是${fake.name}`:'';}
    }
    if(['grandmother','ravenkeeper','harlot'].includes(type)&&actual){const fake=alternate([identity(actual)]);return fake?`${names(s,ids)} · ${fake.name}`:'';}
    if(type==='dreamer'&&ids.length&&role&&role2&&actual){const excluded=[identity(actual)];let a=role,b=role2;if(identity(a)===identity(actual))a=alternate(excluded,a.team);if(identity(b)===identity(actual))b=alternate(excluded,b.team);return a&&b?`${names(s,ids)}；角色是${a.name}或${b.name}`:'';}
    if(type==='godfather'&&s.round<=1){const outsiders=s.players.filter(x=>E.role(s,x.role)?.team==='outsider');if(outsiders.length)return '在场的外来者角色：无';const fake=alternate([], 'outsider');return fake?`在场的外来者角色：${fake.name}`:'';}
    if(type==='beggar'&&ids.length)return `${names(s,ids)}的阵营是${E.player(s,ids[0])?.team==='evil'?'善良':'邪恶'}`;
    return text;
  }
  function displayInfo(s,id,c){return misleadingInfo(s,id,c,correctInfo(s,id,c));}
  function flowergirl(s){
    const day=s.phase==='night'?s.round-1:s.round,votes=s.nominations.filter(n=>n.round===day);
    const legacy=votes.some(n=>!Array.isArray(n.demonVoters)&&n.voters.length);
    if(legacy)return {day,known:false,result:'',reason:'旧投票记录缺少投票时的恶魔身份，请核对当天投票记录。'};
    const yes=votes.some(n=>n.demonVoters?.length);
    return {day,known:true,result:yes?'是':'否',reason:`第${day}天已记录${votes.length}次投票；${yes?'有恶魔举手投票':'没有恶魔举手投票'}。请确保线下投票已全部录入。`};
  }
  function correctInfo(s,id,c){
    const type=identity(E.role(s,c.actorRole||E.player(s,id)?.shownRole||E.player(s,id)?.role)),ids=c.targets||[],role=E.role(s,c.actorRole?c.role1:c.role1||c.role),role2=E.role(s,c.role2);
    if(type==='flowergirl')return flowergirl(s).result;
    if(type==='preacher')return ids.length?(active(s,E.player(s,id))&&E.role(s,E.player(s,ids[0])?.role)?.team==='minion'?`告知${names(s,ids)}：传教士选中了你，你失去能力。`:'本次不新增失能效果，无需告知目标。'):'';
    if(['washerwoman','librarian','investigator'].includes(type))return (c.zero||c.mode==='zero')&&type==='librarian'?'没有外来者':ids.length===2&&role?`${names(s,ids)}；其中一人是${role.name}`:'';
    if(['grandmother','ravenkeeper','harlot'].includes(type))return ids.map(x=>`${names(s,[x])} · ${E.role(s,E.player(s,x)?.role)?.name||'未分配角色'}`).join('、');
    if(type==='dreamer')return ids.length&&role&&role2?`${names(s,ids)}；角色是${role.name}或${role2.name}`:'';
    if(type==='cerenovus')return ids.length&&role?`${names(s,ids)}：你被洗脑师选择。明天白天及夜晚，你必须疯狂地证明自己是${role.name}，否则可能被处决。`:'';
    if(type==='snakecharmer'){if(c.resolution?.swapped)return `${names(s,[id])}成为${c.resolution.actorTeam==='evil'?'邪恶':'善良'}${E.role(s,c.resolution.demonRole)?.name}；${names(s,ids)}成为${c.resolution.targetTeam==='good'?'善良':'邪恶'}舞蛇人并中毒。分别告知两位玩家新的角色与阵营，不向玩家透露中毒标记。`;return ids.length?`${names(s,ids)}：舞蛇人已选择此玩家。${E.role(s,E.player(s,ids[0])?.role)?.team==='demon'?'命中恶魔，确认裁定后交换角色与阵营。':'未命中恶魔，身份与阵营不变。'}`:'';}
    if(type==='pithag')return ids.length&&role?`${names(s,ids)}：你的角色变为${role.name}，阵营仍为${E.player(s,ids[0])?.team==='evil'?'邪恶':'善良'}。`:'';
    if(['philosopher','apprentice','drunk'].includes(type))return role?`你${type==='philosopher'?'获得'+role.name+'的能力':'的角色为'+role.name}。`:'';
    if(type==='lunatic')return ids.length?`${names(s,ids)}；疯子的模拟选择（仅说书人记录）。请编辑实际展示的模拟信息，并另行告知真实恶魔疯子及其选择。`:'';
    if(type==='godfather'&&s.round<=1)return `在场的外来者角色：${[...new Set(s.players.filter(p=>E.role(s,p.role)?.team==='outsider').map(p=>E.role(s,p.role)?.name))].join('、')||'无'}`;
    if(type==='balloonist')return ids.length?`你得知：${names(s,ids)}`:'';
    if(type==='beggar')return ids.length?`${names(s,ids)}的阵营是${E.player(s,ids[0])?.team==='evil'?'邪恶':'善良'}`:'';
    if(type==='barista')return ids.length&&c.option?`${names(s,ids)}：你受到咖啡师影响，效果是${c.option}。`:'';
    if(type==='widow')return '寡妇在场';
    if(type==='noble')return ids.length===3?`${names(s,ids)}；其中恰好一人是邪恶玩家`:'';
    if(type==='knight')return ids.length===2?`${names(s,ids)}；两人都不是恶魔`:'';
    if(type==='steward')return ids.length?`${names(s,ids)}是善良玩家`:'';
    if(type==='fortuneteller')return ids.length===2?(ids.some(x=>E.role(s,E.player(s,x)?.role)?.team==='demon'||E.player(s,x)?.statuses.some(t=>!t.suspended&&t.text.includes('红鲱鱼')))?'是':'否'):'';
    if(['chef','clockmaker','empath','shugenja'].includes(type))return suggest(s,id,true).result;
    if(type==='savant')return '';
    const parts=[ids.length?'选定玩家：'+names(s,ids):'',role?'选定角色：'+role.name:'',role2?'另一个角色：'+role2.name:'',c.secondary?'联动玩家：'+names(s,[c.secondary]):'',c.option?'所选效果：'+c.option:'',c.outcome?'裁定结果：'+c.outcome:'',c.tokenText?'提醒：'+c.tokenText:''].filter(Boolean);
    return parts.join('；');
  }
  function suggest(s,id,truthful=false){
    const p=E.player(s,id),type=abilityRid(s,p),all=s.players,good=all.filter(x=>x.team==='good'),evil=all.filter(x=>x.team==='evil');
    const out={targets:[],secondary:'',role:'',result:'',mode:'normal'};
    if(type==='amnesiac'){const candidates=E.getRoles(s).filter(r=>['townsfolk','outsider'].includes(r.team)&&!['amnesiac','philosopher','drunk'].includes(identity(r)));const chosen=candidates.find(r=>identity(r)==='dreamer')||candidates[0];if(chosen){out.role=chosen.id;out.result=`说书人设计：按${chosen.name}能力操作。${chosen.ability}`;}}
    else if(type==='noble'){out.targets=(!truthful&&impaired(s,p)&&good.length>=3?shuffled(good).slice(0,3):[...shuffled(good).slice(0,2),...shuffled(evil).slice(0,1)]).map(x=>x.id);}
    else if(['washerwoman','librarian','investigator'].includes(type)){
      const team=specs[type].roleTeam,match=shuffled(all.filter(x=>E.role(s,x.role)?.team===team))[0];
      if(match){out.targets=[match,...shuffled(all.filter(x=>x!==match)).slice(0,1)].map(x=>x.id);out.role=match.role;}
      else if(type==='librarian'){const fake=!truthful&&impaired(s,p)?E.getRoles(s).filter(r=>r.team==='outsider').sort((a,b)=>Number(E.inScript(s,b))-Number(E.inScript(s,a)))[0]:null;if(fake){out.targets=shuffled(all).slice(0,2).map(x=>x.id);out.role=fake.id;}else{out.mode='zero';out.result='没有外来者';}}
    }else if(type==='knight'){const demon=all.find(x=>E.role(s,x.role)?.team==='demon');out.targets=(!truthful&&impaired(s,p)&&demon?[demon,...shuffled(all.filter(x=>x!==demon)).slice(0,1)]:shuffled(all.filter(x=>E.role(s,x.role)?.team!=='demon')).slice(0,2)).map(x=>x.id);}
    else if(['steward','grandmother','fortuneteller'].includes(type))out.targets=shuffled(type==='steward'&&!truthful&&impaired(s,p)?evil:good).slice(0,1).map(x=>x.id);
    else if(type==='chef'){out.result=String(all.reduce((n,x,i)=>n+(x.team==='evil'&&all[(i+1)%all.length].team==='evil'?1:0),0));}
    else if(type==='empath'){
      const i=all.indexOf(p),neighbors=[];
      for(const d of [-1,1])for(let j=1;j<all.length;j++){const x=all[(i+d*j+all.length)%all.length];if(x.alive){if(!neighbors.includes(x))neighbors.push(x);break;}}
      out.result=String(neighbors.filter(x=>x.team==='evil').length);
    }else if(type==='clockmaker'){
      const distances=[];all.forEach((x,i)=>{if(E.role(s,x.role)?.team==='demon')all.forEach((y,j)=>{if(E.role(s,y.role)?.team==='minion')distances.push(Math.min(Math.abs(i-j),all.length-Math.abs(i-j)));});});
      out.result=distances.length?String(Math.min(...distances)):'无可计算的恶魔与爪牙，请裁定信息';
    }else if(type==='shugenja'){
      const i=all.indexOf(p),dist=d=>{for(let n=1;n<all.length;n++)if(all[(i+d*n+all.length)%all.length].team==='evil')return n;return Infinity;};
      const cw=dist(1),ccw=dist(-1);out.result=cw===ccw?'同距，请选择顺时针或逆时针':cw<ccw?'顺时针':'逆时针';
    }else if(type==='widow'){out.targets=shuffled(all.filter(x=>x.id!==id)).slice(0,1).map(x=>x.id);out.secondary=shuffled(good)[0]?.id||'';}
    else if(type==='villageidiot')out.targets=shuffled(all.filter(x=>rid(s,x)===type)).slice(0,1).map(x=>x.id);
    else if(type==='bountyhunter')out.targets=shuffled(all.filter(x=>E.role(s,x.role)?.team==='townsfolk')).slice(0,1).map(x=>x.id);
    else if(type==='puzzlemaster')out.targets=shuffled(all).slice(0,1).map(x=>x.id);
    if(!out.result&&out.targets.length)out.result=names(s,out.targets)+(out.role?'；其中一人是'+E.role(s,out.role)?.name:type==='grandmother'?'；角色：'+E.role(s,E.player(s,out.targets[0]).role)?.name:'');
    if(['noble','knight','steward'].includes(type))out.result=correctInfo(s,id,out)||out.result;
    if(!truthful)out.result=misleadingInfo(s,id,out,out.result);
    return out;
  }
  function validateChoice(s,id,c,prepare=false){
    const p=E.player(s,id),r=spec(s,id),type=abilityRid(s,p);if(!p||!p.role)throw Error('先为行动者分配角色。');
    const targets=c.targets||[],ps=targets.map(x=>E.player(s,x));
    if(new Set(targets).size!==targets.length||ps.some(x=>!x))throw Error('请选择不同且有效的目标玩家。');
    const zero=r.zero&&c.mode==='zero';
    if(r.count!==null&&targets.length!==(zero?0:r.count))throw Error(`此能力需要选择 ${zero?0:r.count} 名玩家。`);
    if(!prepare&&r.other&&s.round<2)throw Error('该能力不在第一夜行动。');
    if(r.death&&p.alive)throw Error('心上人必须先标记死亡。');
    if(!prepare&&!r.setup&&!r.death&&s.phase!=='night')throw Error('请进入夜晚后执行该能力。');
    if(!prepare&&r.once&&p.used)throw Error('该每局一次能力已使用；需要更正时请先撤销。');
    if(!prepare&&r.first&&s.roleActions.some(x=>x.source===id&&x.role===type&&x.kind==='ability'))throw Error('该首次夜晚能力已记录。可在准备信息中修改，或撤销后重新行动。');
    if(!prepare&&r.setup&&s.roleActions.some(x=>x.source===id&&x.role===type&&x.kind==='ability'))throw Error('该初始设置已执行；如需重选请撤销或手动更正标记。');
    if(r.noSelf&&targets.includes(id))throw Error('该角色不能选择自己。');
    if(r.living&&ps.some(x=>!x.alive))throw Error('请选择存活玩家。');
    const strict=!c.override&&!impaired(s,p)&&!simulated(s,p);
    if(r.good&&strict&&ps.some(x=>x.team!=='good'))throw Error('该信息或设置需要善良玩家。');
    if(r.town&&ps.some(x=>E.role(s,x.role)?.team!=='townsfolk'))throw Error('请选择一名镇民。');
    if(type==='villageidiot'&&(s.players.filter(x=>rid(s,x)===type).length<2||ps.some(x=>rid(s,x)!==type)))throw Error('多个村夫在场时，选择其中一名醉酒。');
    if(type==='noble'&&strict&&ps.filter(x=>x.team==='evil').length!==1)throw Error('清醒贵族的三名玩家必须恰好一名邪恶；错误识别需勾选说书人特殊裁定。');
    if(type==='knight'&&strict&&ps.some(x=>E.role(s,x.role)?.team==='demon'))throw Error('清醒骑士的信息不能包含恶魔。');
    if(r.role&&!zero){const role=E.role(s,c.role);if(!role)throw Error('请选择角色。');if(r.roleTeam&&role.team!==r.roleTeam)throw Error('所选角色类别不符合能力。');if(type==='philosopher'&&!['townsfolk','outsider'].includes(role.team))throw Error('哲学家只能获得善良角色能力。');if(r.information&&strict&&!ps.some(x=>key(x.role)===key(role.id)))throw Error('所选两人中没有该角色；错误识别请使用特殊裁定。');}
    if(zero&&strict&&s.players.some(x=>E.role(s,x.role)?.team==='outsider'))throw Error('有外来者在场；特殊错误信息需手动裁定。');
    if(type==='courtier'){const match=s.players.filter(x=>key(x.role)===key(c.role));if(match.length>1&&!match.some(x=>x.id===c.secondary))throw Error('同角色有多名玩家，请选择其中一名醉酒。');if(c.secondary&&!match.some(x=>x.id===c.secondary))throw Error('醉酒者必须是所选角色。');}
    else if(r.secondary&&!(type==='widow'&&targets.includes(id))){const q=E.player(s,c.secondary);if(!q)throw Error('请完成联动步骤：选择'+r.secondary+'。');if(type==='widow'&&q.team!=='good')throw Error('寡妇知情者必须为善良玩家。');if(type==='sailor'&&![id,...targets].includes(q.id))throw Error('醉酒者只能是水手或所选玩家。');if(type==='innkeeper'&&!targets.includes(q.id))throw Error('醉酒者必须在两名目标中。');}
    if(r.information&&!(c.result||'').trim())throw Error('请填写要展示的信息。');
    return {p,r,type,ps};
  }
  function apply(s,id,c,{prepare=false}={}){
    init(s);
    const {p,r,type,ps}=validateChoice(s,id,c,prepare),blocked=simulated(s,p)||!active(s,p)&&!r.setup&&!r.death;
    const result=String(c.result||'').slice(0,2000),targets=c.targets||[];
    if(prepare){s.preparations[id]={...E.copy(c),roleId:p.role,abilityRole:p.shownRole||p.role,phase:E.label(s)};E.log(s,`${p.name}：准备${E.role(s,p.role)?.name}信息`,'首夜准备',result);return;}
    const nightItem=E.night(s).find(x=>x.pid===id&&key(x.role)===type);
    if(nightItem&&!s.completed.includes(nightItem.key))E.complete(s,nightItem.key,targets,result+(blocked?'（能力失效，仅模拟）':''));
    if(!blocked){
      if(['widow','poisoner','monk','sailor','innkeeper','courtier','puzzlemaster','fortuneteller','villageidiot','philosopher'].includes(type))clear(s,id,type==='widow'?'main':undefined);
      if(type==='widow'){mark(s,targets[0],'寡妇中毒',id,'poison','source');clear(s,id,'widow-knower');if(!targets.includes(id))mark(s,c.secondary,'得知寡妇在场',id,'info','permanent','widow-knower');}
      if(type==='poisoner')mark(s,targets[0],'投毒者中毒',id,'poison','next-night');
      if(type==='monk')mark(s,targets[0],'僧侣保护',id,'protect','next-day');
      if(type==='sailor')mark(s,c.secondary,'水手醉酒',id,'drunk','next-night');
      if(type==='innkeeper'){targets.forEach(x=>mark(s,x,'旅店老板保护',id,'protect','next-day'));mark(s,c.secondary,'旅店老板醉酒',id,'drunk','next-night','drunk');}
      if(type==='courtier'){const chosen=E.player(s,c.secondary)||s.players.find(x=>key(x.role)===key(c.role));if(chosen)mark(s,chosen.id,'侍臣醉酒',id,'drunk','three-nights');}
      if(type==='sweetheart'){clear(s,id);mark(s,targets[0],'心上人醉酒',id,'drunk','permanent');}
      if(type==='puzzlemaster')mark(s,targets[0],'解谜大师醉酒',id,'drunk','permanent');
      if(type==='fortuneteller')mark(s,targets[0],'红鲱鱼',id,'reminder','permanent');
      if(type==='villageidiot')mark(s,targets[0],'村夫醉酒',id,'drunk','permanent');
      if(type==='bountyhunter'){ps[0].team='evil';mark(s,ps[0].id,'赏金猎人 · 邪恶镇民',id,'reminder','permanent');E.log(s,`${ps[0].name} 因赏金猎人变为邪恶`,'阵营变化');}
      if(type==='philosopher'){E.assign(s,id,c.role,'哲学家获得能力',true);s.players.filter(x=>x.id!==id&&key(x.role)===key(c.role)).forEach(x=>mark(s,x.id,'哲学家醉酒',id,'drunk','source'));}
      if(type==='snakecharmer'&&E.role(s,ps[0].role)?.team==='demon'){
        const demon=ps[0],old=p.role,drole=demon.role,pt=p.team,dt=demon.team;
        E.assign(s,id,drole,'舞蛇人命中恶魔');E.assign(s,demon.id,old,'原恶魔成为舞蛇人');p.team=dt;demon.team=pt;mark(s,demon.id,'舞蛇人中毒',demon.id,'poison','permanent');
      }
      if(r.generic&&c.kind&&targets.length)targets.forEach(x=>mark(s,x,c.text||kinds[c.kind]||'能力提醒',id,c.kind,c.expiry||'manual'));
    }
    if(r.once)p.used=type!=='philosopher';
    if(r.information){clear(s,id,'given-info');mark(s,id,`${E.role(s,c.role||p.shownRole||p.role)?.name||r.title}信息已展示${blocked?'（失效模拟）':''}`,id,'info','permanent','given-info');}
    s.roleActions.push({source:id,role:type,kind:'ability',phase:E.label(s),targets,secondary:c.secondary||'',result,blocked,override:!!c.override});
    s.preparations[id]={...E.copy(c),roleId:p.role,phase:E.label(s),done:true};
    E.log(s,`${p.name}：${r.title}${blocked?'（能力失效，仅模拟）':''}`,'角色联动',`${names(s,targets)}${c.secondary?'；联动：'+names(s,[c.secondary]):''}\n${result}${c.override?'\n说书人已确认特殊裁定 / 错误识别':''}`);
    sync(s);
  }
  function setKnower(s,id,target){init(s);const source=E.player(s,id),p=E.player(s,target);if(rid(s,source)!=='widow'||!active(s,source)||!p||p.team!=='good')throw Error('请选择善良知情者，并核对寡妇能力仍生效。');clear(s,id,'widow-knower');mark(s,target,'得知寡妇在场',id,'info','permanent','widow-knower');E.log(s,'重新指定寡妇知情者：'+p.name,'角色联动');sync(s);}
  function recommendations(s){
    const ids=s.players.map(p=>rid(s,p)),out=['先准备需要预选的信息，再进入首夜；把可信信息与可疑线索分别记在玩家侧栏。','将新手安排在能力容易解释的镇民位；发牌前核对固定身份与实际配比。'];
    if(ids.includes('noble'))out.push('贵族三人组：优先选择两名可能形成不同推理方向的善良玩家，加一名邪恶；不要总把恶魔放进三人组。');
    if(ids.includes('widow'))out.push('寡妇：毒关键持续信息位会形成长线谜题；毒一次性首夜信息位节奏更轻。知情善良玩家应有机会把寡妇在场的信息带入讨论。');
    if(ids.some(x=>['poisoner','drunk','puzzlemaster','nodashii'].includes(x)))out.push('本桌有错误信息来源：避免让所有关键线索同时失真；留一条能在复盘时追溯的真实信息链。');
    if(ids.includes('innkeeper')||ids.includes('sailor'))out.push('保护与醉酒分开标记。裁定死亡前核对保护类型；记录为什么这晚有人没死，方便后续复盘。');
    if(ids.includes('spy')||ids.includes('recluse'))out.push('间谍 / 隐士可能错误识别：信息计算器只作参考，每次特殊识别都写明实际展示结果。');
    if(ids.includes('snakecharmer')||ids.includes('philosopher'))out.push('角色交换或获得能力后，核对阵营、认知身份和本夜夜序；保留“原角色 → 新角色”的变更记录。');
    return out;
  }
  function validate(s){
    if(s.roleActions!==undefined&&(!Array.isArray(s.roleActions)||s.roleActions.length>10000||s.roleActions.some(x=>!x||typeof x.source!=='string'||typeof x.role!=='string'||typeof x.phase!=='string'||!Array.isArray(x.targets))))throw Error('角色联动记录格式不正确。');
    if(s.preparations!==undefined&&(!s.preparations||typeof s.preparations!=='object'||Array.isArray(s.preparations)))throw Error('准备信息格式不正确。');
    for(const c of Object.values(s.preparations||{}))if(!c||!Array.isArray(c.targets)||typeof c.result!=='string')throw Error('准备信息内容不正确。');
    for(const p of s.players)for(const t of p.statuses)if(t.kind&&!Object.hasOwn(kinds,t.kind))throw Error('状态类型不正确。');
  }
  function needsFirst(s,p,r){
    if(!r?.firstNight||r.otherNight)return false;
    if(p.hatterFirstRole===r.id&&p.hatterFirstRound===s.round)return true;
    const phase=E.label(s),roleKey=identity(r);
    return !(s.roleActions||[]).some(x=>x.source===p.id&&(identity(E.role(s,x.role))||x.role)===roleKey&&x.phase!==phase)&&!s.nightRecords.some(x=>x.pid===p.id&&identity(E.role(s,x.key?.split(':')[1]))===roleKey&&x.phase!==phase);
  }
  root.ClockEffects={key,identity,rid,abilityRid,kinds,statusKind,has,impaired,disabled,simulated,active,number,names,spec,specs,suggest,displayInfo,infoWarning,apply,sync,mark,clear,setKnower,recommendations,validate,needsFirst,bluffCandidates,prepareBluffs,flowergirl};
})(typeof window!=='undefined'?window:globalThis);
