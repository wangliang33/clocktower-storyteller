(function(root){
  'use strict';
  const E=root.ClockEngine,F=root.ClockEffects;
  const alias={陌客:'recluse',诺达鲺:'nodashii',气球驾驶员:'balloonist',集骨者:'bonecollector',流莺:'harlot',咖啡师:'barista',学徒:'apprentice',乞丐:'beggar',人质先生:'hostage'};
  function roleKey(s,p){return F.identity(E.role(s,p.shownRole||p.role));}
  const step=(type,title,help='',extra={})=>({type,title,help,...extra});
  const targets=(n,help,extra={})=>step('targets','记录玩家选择',help,{count:n,...extra});
  const roleStep=(help,extra={})=>step('role','选择角色',help,extra);
  const information=(help='信息随所选玩家、角色与结果自动生成；核对后可直接展示。红色信息需要说书人裁定或修改。')=>step('info','展示与记录信息',help);
  const judge=(help,extra={})=>step('judge','说书人裁定',help,extra);
  const ack=(title,help)=>step('ack',title,help);
  function definition(s,p){
    const r=E.role(s,p.shownRole||p.role),k=roleKey(s,p),first=s.round<=1||F.needsFirst(s,p,r),night=s.phase==='night';
    const wake=ack(night?'叫醒与技能发动':'核对技能发动',`先核对当前状态与触发条件。${night?'叫醒该玩家，按以下能力处理。':''}\n${r.ability}`);
    const special=root.ClockChristmas?.definition(s,p,k,first);if(special)return special;
    let a=[],known=true;
    if(k==='flowergirl'){const steps=[wake,information('已按上一白天投票记录自动生成“是 / 否”；醉毒或旧记录缺失会提示复核。'),ack('确认结束行动','保存信息，继续下一项操作。')];return {role:k,roleId:r.id,name:r.name,known:true,first,source:r.ability,steps,legacySteps:steps};}
    if(k==='preacher')a=[targets(1,'选择一名玩家（可选择死亡玩家）。若其真实角色是爪牙，告知他被传教士选中；历次选中的爪牙在你存活且健康时失去能力。'),judge('确认后自动标记爪牙失去能力，暂停该爪牙产生的毒等效果；传教士死亡或醉毒后恢复。',{outcome:'preacher'}),information('仅向被选中的爪牙告知“传教士选中了你，你失去能力”；非爪牙无需告知。')];
    else if(k==='poppygrower')a=[ack('取消恶魔与爪牙互认','罂粟存活且健康时，首夜没有恶魔与爪牙互认环节；恶魔仍获得三个伪装角色。若此前已互认，不能收回已知信息。'),ack('核对死亡触发','健康时死亡，当晚安排邪恶互认；死亡时醉毒不触发。中途醉毒不会立即安排互认。')];
    else if(k==='widow')a=[step('grimoire','展示魔典','先给寡妇查看魔典，看完后再进入选择目标。'),targets(1,'线下寡妇指向谁，就在圆桌点对应座位。',{effect:'widow-poison'}),step('knower','选择善良知情者','让寡妇闭眼，再由说书人选择一名善良玩家，告知寡妇在场。死亡善良玩家也可。寡妇自毒时跳过。'),information('只告知“寡妇在场”，不透露谁是寡妇或谁中毒。')];
    else if(k==='poisoner')a=[targets(1,'记录投毒者在线下指向的玩家。确认后立即显示中毒 token。',{effect:'poison'}),ack('让投毒者闭眼','中毒持续今晚与明天，下次入夜清除。')];
    else if(k==='monk')a=[targets(1,'选择自己以外的一名玩家。',{noSelf:true,effect:'monk-protect'}),ack('让僧侣闭眼','保护只针对恶魔；死亡结算时仍需核对其他影响。')];
    else if(k==='sailor')a=[targets(1,'记录水手选中的存活玩家。',{living:true}),step('secondary','决定谁醉酒','从水手与被选玩家中选择一名。',{pool:'self-target',effect:'sailor-drunk'})];
    else if(k==='innkeeper')a=[targets(2,'记录旅店老板选中的两名玩家。',{effect:'innkeeper-protect'}),step('secondary','决定其中谁醉酒','两名保护目标中选择一名醉酒。',{pool:'targets',effect:'innkeeper-drunk'})];
    else if(k==='courtier')a=[roleStep('记录侍臣选择的角色，不在场也消耗能力。'),step('secondary','选择匹配玩家','如果该角色有多名，只选择其中一名；无人匹配可留空。',{pool:'role',optional:true,effect:'courtier'})];
    else if(k==='sweetheart')a=[ack('确认心上人死亡','心上人死亡时触发；必须已经标记死亡。'),targets(1,'由说书人指定一名持续醉酒的玩家。',{effect:'sweetheart'})];
    else if(k==='puzzlemaster')a=night?[targets(1,'记录解谜大师猜测的醉酒者。'),information('猜对时告知真实恶魔，猜错时给出错误的恶魔；醉毒情况由说书人裁定。')]:[targets(1,'初始指定一名持续醉酒玩家。',{effect:'puzzlemaster'})];
    else if(k==='fortuneteller')a=night?[targets(2,'记录占卜师选择的两名玩家。'),information('清醒时：命中恶魔或有效红鲱鱼给“是”，否则给“否”。醉毒默认给相反结果，可手动改回；特殊认定另行核对。')]:[targets(1,'预设一名善良红鲱鱼玩家。',{good:true,effect:'red-herring'})];
    else if(['washerwoman','librarian','investigator'].includes(k))a=[targets(2,k==='librarian'?'选择两名玩家；如展示“没有外来者”，勾选下方选项，无需选人。':'选择要展示的两名玩家，再选择其中一人的对应类别角色。',{zero:k==='librarian'}),roleStep('选择要展示的对应类别角色。',{team:k==='washerwoman'?'townsfolk':k==='librarian'?'outsider':'minion'}),information()];
    else if(k==='noble')a=[targets(3,'清醒贵族的三人信息恰好一人邪恶；可包含自己。'),information()];
    else if(k==='grandmother')a=first?[targets(1,'选择一名善良孙辈。',{good:true,effect:'grandchild'}),information('展示孙辈玩家及他的角色。')]:[judge('核对孙辈是否被恶魔杀死；如是，祖母也死亡。',{outcome:'grandmother'})];
    else if(['chef','clockmaker','empath','shugenja','steward','knight'].includes(k)){const sp=F.spec(s,p.id);a=[...(sp.count? [targets(sp.count,sp.help)]:[]),information(sp.help)];}
    else if(k==='balloonist')a=[targets(1,'由说书人选择一名与上夜得知玩家角色类型不同的玩家。'),information('按此剧本版本检查“与上一夜不同类型”，并记录本次玩家。')];
    else if(k==='dreamer')a=[targets(1,'筑梦师选择自己与旅行者以外的一名玩家。',{noSelf:true,noTraveler:true}),roleStep('健康时自动带入目标的真实善良角色；目标是邪恶角色时，请选择一个错误的善良候选。',{team:'good'}),step('role2','选择另一个邪恶角色','健康时自动带入目标的真实邪恶角色；目标是善良角色时，请选择一个错误的邪恶候选。醉毒或特殊识别时由说书人选择。',{team:'evil'}),information()];
    else if(k==='snakecharmer')a=[targets(1,'记录舞蛇人选择的存活玩家。',{living:true}),judge('命中恶魔时交换角色与阵营，原恶魔成为中毒舞蛇人。',{outcome:'snakecharmer'}),information('先告知新的恶魔身份与阵营，让其闭眼；再叫醒原恶魔告知新的舞蛇人身份与善良阵营。')];
    else if(k==='gambler')a=[targets(1,'记录赌徒猜测的玩家。'),roleStep('记录赌徒猜测的角色。'),judge('猜错时赌徒死亡；错误识别与醉毒先由说书人核对。',{outcome:'gambler'})];
    else if(k==='philosopher')a=[roleStep('选择一个善良角色并获得其能力。',{team:'good'}),judge('确认获得能力与原角色醉酒。',{outcome:'philosopher'})];
    else if(k==='ravenkeeper')a=[ack('核对今晚死亡条件','只有今晚死亡才使用守鸦人能力。'),targets(1,'守鸦人选择一名玩家。'),information('展示所选玩家的角色；醉毒时按实际裁定记录。')];
    else if(k==='savant')a=[step('info','给出一真一假的两条信息','在白天私下处理。分别写清两条信息，在私密备注中注明哪条为真。')];
    else if(k==='amnesiac')a=[roleStep('从角色牌库筛选一种能力，作为本局失忆者的设计；真实身份仍为失忆者，不向玩家透露能力。',{search:true}),step('ability','记录说书人设计的能力','可修改能力与触发条件，仅供说书人查看。'),judge('保存设计后按所选角色操作；不要向失忆者展示角色名称，白天猜测的接近程度另行记录。',{outcome:'amnesiac'})];
    else if(k==='cannibal')a=[step('option','说书人确认是否发动','先核对今天被处决的玩家、角色与是否死亡；只按最近死于处决者的能力处理。',{options:['发动能力','不发动能力']}),judge('确认后记录说书人决定；善良处决者可获得其能力，邪恶处决者令食人族中毒。',{outcome:'cannibal'})];
    else if(k==='drunk')a=[roleStep('预设认知镇民角色，实际身份仍为酒鬼。',{team:'townsfolk'}),judge('按认知角色正常模拟，但实际能力不生效。',{outcome:'shown'})];
    else if(k==='recluse')a=[judge('为本次角色互动决定是否识别为邪恶、爪牙或恶魔；只影响本次信息，真实身份与阵营不变。'),information()];
    else if(k==='mutant')a=[judge('先确认是否疯狂地证明自己是外来者，再决定是否处决；不自动处决。'),information('记录线下判断和实际处决结果。')];
    else if(k==='lunatic')a=[targets(null,first?'记录虚假的爪牙信息或模拟恶魔选择。':'记录疯子模拟恶魔时的攻击目标。'),information('先给疯子模拟信息，让其闭眼；再叫醒真实恶魔，告知疯子及其选择。')];
    else if(k==='godfather')a=first?[information('展示当前在场的外来者角色。')]:[ack('核对今天外来者死亡','若今天白天没有外来者死亡，应跳过本次行动。'),targets(1,'记录教父选择的玩家。'),judge('明确结算是否死亡。',{outcome:'kill'})];
    else if(k==='cerenovus')a=[targets(1,'洗脑师选择一名玩家。'),roleStep('选择一个善良角色。',{team:'good'}),judge('为目标放置疯狂与指定角色 token，持续明天白天及夜晚。',{outcome:'madness'}),information('叫醒目标，告知需要疯狂证明的角色与可能被处决的后果。')];
    else if(k==='pithag')a=[targets(1,'麻脸巫婆选择一名玩家。'),roleStep('选择一个当前不在场的角色。'),judge('更换角色。若创造恶魔，当晚死亡由说书人决定，并记录原因。',{outcome:'pithag'}),information('叫醒目标并告知新角色；阵营保持原阵营。')];
    else if(k==='hostage')a=[targets(1,'人质先生从第二夜起选择一名玩家；先核对保护、醉毒与其他互动。'),judge('确认本次实际死亡或存活。',{outcome:'kill'})];
    else if(['fanggu','vigormortis','imp','nodashii'].includes(k))a=[targets(1,'记录恶魔选择的玩家。'),...(k==='imp'?[step('secondary','自杀传位时指定爪牙','小恶魔选择自己时，指定成为小恶魔的爪牙。',{pool:'minions',optional:true})]:[]),...(k==='vigormortis'?[step('secondary','杀死爪牙时选择邻近镇民中毒','若杀死爪牙，从其两个方向最近的镇民中选择一名；否则留空。',{pool:'nearest-town',optional:true})]:[]),judge('核对保护、醉毒和其他互动，再确认实际死亡或存活。',{outcome:k})];
    else if(k==='apprentice')a=[roleStep('善良学徒选择镇民能力；邪恶学徒选择爪牙能力。',{team:p.team==='good'?'townsfolk':'minion'}),judge('设置获得能力，随后按该能力处理。',{outcome:'shown'})];
    else if(k==='barista')a=[targets(1,'由说书人选择受咖啡师影响的玩家。'),step('option','二选一效果','清醒健康且获得正确信息，或能力生效两次。',{options:['清醒健康','能力两次']}),judge('放置效果 token 至下个黄昏，并告知目标。',{outcome:'barista'}),information()];
    else if(k==='beggar')a=[targets(1,'选择交给乞丐亡者票的死亡玩家。',{dead:true}),judge('确认转交投票标记后，再告知对方阵营。',{outcome:'beggar'}),information()];
    else if(k==='bonecollector')a=[targets(1,'选择一名死亡玩家，恢复能力直到下个黄昏。',{dead:true}),judge('消耗集骨者的一次能力并放置能力恢复 token。',{outcome:'bonecollector'})];
    else if(k==='harlot')a=[targets(1,'选择一名存活玩家。',{living:true}),step('option','目标是否同意','不同意则不展示角色。',{options:['同意','不同意']}),information('同意时展示角色；如果裁定两人死亡，应明确记录并结算。'),judge('决定流莺与目标是否死亡。',{outcome:'harlot'})];
    else if(k==='spy')a=[step('grimoire','展示魔典','展示应让间谍看到的魔典；醉毒时不要直接展示真实魔典。')];
    else {
      known=false;
      const guide=(first?r.firstNightReminder:r.otherNightReminder)||r.guide||r.ability;
      a=String(guide||'依照角色能力处理。').split(/(?<=[。.!])\s*/).filter(Boolean).map(text=>ack('按角色规则处理',text));
      a.push(targets(null,/选择|指向|choose|point/i.test(r.ability+' '+guide)?'按上方原始规则记录选择；数量由该角色版本决定。':'记录需要标记或受到本能力影响的玩家；没有目标可留空。'));
      if(/角色|character/i.test(guide))a.push(roleStep('记录本次选择或展示的角色；不涉及角色选择可留空。',{optional:true}));
      a.push(step('tokens','设置对应提醒 token','选择当前角色资料中的提醒，或输入自定义 token；确认后在目标牌面渲染。'),information());
    }
    if(F.rid(s,E.player(s,p.id))==='lunatic'&&!a.some(t=>t.type==='info'))a.push(information('疯子只按认知恶魔模拟，不造成真实死亡。请在红色信息框编辑玩家应看到的信息，另行告知真实恶魔疯子及其选择。'));
    const source=(first?r.firstNightReminder:r.otherNightReminder)||r.guide||r.ability;
    const legacySteps=[ack('叫醒与核对'),...a,ack('结束行动')];
    const steps=[wake,...a.filter(t=>!(t.type==='ack'&&t.title.includes('闭眼'))),ack('确认结束行动','确认本次选择、效果与信息已处理，保存结果后继续下一项操作。')];
    return {role:k,roleId:r.id,name:r.name,known,first,source,legacySteps,steps};
  }
  const sessionKey=(s,p)=>`${s.id}:${E.label(s)}:${p.id}:${p.shownRole||p.role}`;
  function get(s,id,roleOverride=''){
    s.actionSessions||={};const p=E.player(s,id);if(!p?.role)throw Error('先分配角色。');
    const prefix=`${s.id}:${E.label(s)}:${id}:`,active=Object.values(s.actionSessions).find(c=>c.key.startsWith(prefix)&&!c.done&&(!roleOverride||c.role===roleOverride)),key=sessionKey(s,roleOverride?{...p,role:roleOverride,shownRole:''}:p),stored=active||s.actionSessions[key];
    if(stored){const c=E.copy(stored);if(F.identity(E.role(s,c.role))==='perjurygenius'&&c.perjuryFlowVersion!==1){c.perjuryFlowVersion=1;if(!c.done){c.index=1;c.checkpoints=[];c.targets=[];c.secondary='';c.role2='';c.option='';c.result='';c.manualResult=false;}else c.index=9;}if(c.stepVersion!==2){const plan=definition(s,{...p,role:c.role,shownRole:''});c.index=plan.legacySteps.slice(0,c.index).filter(t=>!(t.type==='ack'&&t.title.includes('闭眼'))).length;c.index=Math.min(c.index,plan.steps.length);c.stepVersion=2;}return refreshInfo(s,c);}
    const saved=s.preparations?.[id],seed=saved?.roleId===p.role&&(!saved.abilityRole||saved.abilityRole===(p.shownRole||p.role))&&(!saved.aiCue||saved.phase===E.label(s))&&!saved.done?saved:null;
    const c={key,actor:id,role:roleOverride||p.shownRole||p.role,index:0,targets:seed?.targets||[],secondary:seed?.secondary||'',role1:seed?.role||'',role2:'',result:seed?.result||'',autoResult:seed?.auto?seed.result:'',zero:seed?.mode==='zero',option:'',reason:'',override:seed?.override||false,checkpoints:[],done:false,stepVersion:2,perjuryFlowVersion:1};
    if(roleKey(s,{...p,role:c.role,shownRole:''})==='gossip'){c.result='';c.autoResult='';c.manualResult=false;c.targets=[];c.override=false;root.ClockGossip?.seed(s,c);}
    return refreshInfo(s,c);
  }
  function warnings(s,p){const out=[];if(!p)return out;const statuses=p.statuses.filter(t=>!t.suspended);for(const kind of ['poison','drunk','disabled']){const found=statuses.filter(t=>F.statusKind(t)===kind);if(found.length)out.push(`${F.kinds[kind]}：${found.map(t=>t.text+(t.source&&E.player(s,t.source)?`（${F.names(s,[t.source])}）`:'')).join('；')}`);}if(E.role(s,p.role)?.name==='酒鬼'&&!out.some(x=>x.startsWith('醉酒')))out.push('醉酒：实际身份为酒鬼，认知角色的能力不会生效。');if(!p.alive)out.push(p.retained?'已死亡，但当前保留能力。':'已死亡，先核对本次死亡触发条件。');if(p.used)out.push('每局一次能力已使用，先核对能否再次发动。');if(s.history.some(h=>h.phase===E.label(s)&&h.type==='特殊规则'&&h.text.startsWith('麻脸巫婆创造恶魔')))out.push('麻脸巫婆本夜创造了恶魔：本夜死亡由说书人决定，请记录实际结果与裁定依据。');return out;}
  function nearest(s,id){const at=s.players.findIndex(p=>p.id===id),out=[];for(const dir of [-1,1])for(let n=1;n<s.players.length;n++){const p=s.players[(at+dir*n+s.players.length)%s.players.length];if(E.role(s,p.role)?.team==='townsfolk'){if(!out.includes(p.id))out.push(p.id);break;}}return out;}
  function blocked(s,p,k){const special=root.ClockChristmas?.blocked(s,p,k);if(special!==undefined)return special;if(F.disabled(s,p)||F.simulated(s,p)||F.rid(s,p)==='lunatic'||F.impaired(s,p)&&k!=='beggar')return true;return !p.alive&&!p.retained&&!['sweetheart','ravenkeeper','cannibal','drunk'].includes(k);}
  function token(s,x,label,actor,kind='reminder',life='manual',slot='flow'){return F.mark(s,x,label,actor,kind,life,slot);}
  function refreshInfo(s,c,force=false){
    const actor=E.player(s,c.actor),actual=E.role(s,E.player(s,c.targets?.[0])?.role),kind=F.identity(E.role(s,c.role));
    if(kind==='preacher'){
      c.judgement={reason:blocked(s,actor,kind)?'传教士能力当前失效：本次选择不新增失能效果。':actual?.team==='minion'?`${F.names(s,c.targets)}是爪牙：确认后失去能力；其毒等持续效果暂停。`:'目标不是爪牙：不失去能力，也无需告知。'};
    }
    if(kind==='gambler'){
      const guess=E.role(s,c.role1),choice=(c.targets?.[0]||'')+'|'+F.identity(guess);
      if(c.judgeChoice&&c.judgeChoice!==choice){c.manualOutcome=false;c.manualReason=false;c.outcome='';c.reason='';}c.judgeChoice=choice;
      const special=['spy','recluse'].includes(F.identity(actual)),impaired=actor&&F.impaired(s,actor),ready=!!(actual&&guess);
      const match=ready&&F.identity(actual)===F.identity(guess);
      c.judgement=!ready?{outcome:'',reason:'先完成选人和猜测角色。'}:impaired?{outcome:'',reason:'赌徒中毒 / 醉酒，能力不生效，不会因本次猜错而死亡；其他死亡原因请另行裁定。'}:special?{outcome:'',reason:`目标是${actual.name}，可能被当作其他角色；请核对本次角色认定后裁定死亡或存活。`}:{outcome:match?'存活':'死亡',reason:`猜测${F.names(s,c.targets)}的角色为${guess.name}；实际为${actual.name}，${match?'猜对，赌徒存活':'猜错，赌徒死亡'}。其他免死或特殊互动请另行核对。`};
      if(!c.manualOutcome&&(!c.outcome||c.outcome===c.autoOutcome)){c.outcome=c.judgement.outcome;c.autoOutcome=c.outcome;}
      if(!c.manualReason&&(!c.reason||c.reason===c.autoReason)){c.reason=c.judgement.reason;c.autoReason=c.reason;}
    }
    if(kind==='dreamer'&&actor&&!F.impaired(s,actor)&&!['lunatic','drunk'].includes(F.rid(s,actor))&&!c.override&&actual){if(['townsfolk','outsider'].includes(actual.team))c.role1=actual.id;else if(['minion','demon'].includes(actual.team))c.role2=actual.id;}
    const r=E.role(s,c.role1),text=kind==='gossip'?'':F.identity(E.role(s,c.role))==='amnesiac'&&r?`说书人设计：按${r.name}能力操作。${r.ability}`:F.displayInfo(s,c.actor,{...c,actorRole:c.role});
    if(force)c.manualResult=false;
    if(force||!c.manualResult&&(!c.result||c.result===c.autoResult)){if(text){c.result=text;c.autoResult=text;}else if(c.result===c.autoResult){c.result='';c.autoResult='';}}
    root.ClockChristmas?.refreshInfo(s,c);if(c.goonResolution)c.result=c.goonResolution;return c;
  }
  function infoPolicy(s,c){const p=E.player(s,c.actor),kind=F.identity(E.role(s,c.role)),reasons=[];if(F.disabled(s,p))reasons.push('失去能力：仅模拟操作，不产生实际效果');if(F.impaired(s,p))reasons.push('中毒 / 醉酒：可计算的信息默认给错，可手动改为正确；特殊认定需核对');if(F.simulated(s,p)||['lunatic','drunk'].includes(F.rid(s,p)))reasons.push('认知覆盖：只展示玩家认知中的信息，不透露真实身份；未获得的认知角色能力只模拟');if(c.override)reasons.push('已启用特殊规则裁定，请核对实际展示内容');if(kind==='savant')reasons.push('博学者的一真一假两条信息需要说书人编写');if(!c.result.trim())reasons.push('现有选择不足以计算具体信息，请按角色规则补充');return {review:reasons.length>0,reasons};}
  function beforeStep(s,c){const state=E.copy(s);delete state.actionSessions;delete state.activeAction;const draft=E.copy(c);delete draft.checkpoints;return {state,draft,sessionKeys:Object.keys(s.actionSessions||{})};}
  function compactBefore(before,s){const old=before.state,changes={id:old.id,phase:old.phase,round:old.round},missing=[];for(const key of new Set([...Object.keys(old),...Object.keys(s)])){if(['actionSessions','activeAction','history'].includes(key))continue;if(JSON.stringify(old[key])!==JSON.stringify(s[key])){if(Object.hasOwn(old,key))changes[key]=old[key];else missing.push(key);}}before.history={head:old.history[0]?.id,length:old.history.length,tail:old.history.length>=900?old.history.slice(-100):[]};before.state=changes;before.missing=missing;before.partial=true;}
  function back(s,id){
    const c=get(s,id),last=c.checkpoints.at(-1);if(!last?.before)throw Error('这一步来自旧版存档，无法可靠还原确认前状态。请使用顶部撤销，或导入此前备份。');
    if(last.before.state.id!==s.id||last.before.state.phase!==s.phase||last.before.state.round!==s.round)throw Error('对局阶段已变化，不能回滚之前阶段。');
    const sessions=s.actionSessions||{},earlier=c.checkpoints.slice(0,-1),restore=E.copy(last.before.state),draft=E.copy(last.before.draft);
    if(last.before.partial){const h=last.before.history,at=h.head?s.history.findIndex(x=>x.id===h.head):s.history.length;if(h.head&&at<0)throw Error('旧步骤的日志已被清理，不能可靠回滚。请恢复备份。');s.history=h.head?s.history.slice(at):[];for(const entry of h.tail)if(!s.history.some(x=>x.id===entry.id))s.history.push(E.copy(entry));s.history=s.history.slice(0,h.length);for(const key of last.before.missing)delete s[key];}else Object.keys(s).forEach(k=>{if(k!=='actionSessions')delete s[k];});Object.assign(s,restore);
    for(const key of Object.keys(sessions))if(!last.before.sessionKeys.includes(key)&&key!==c.key)delete sessions[key];
    s.actionSessions=sessions;draft.checkpoints=earlier;draft.done=false;save(s,draft);F.sync(s);return draft;
  }
  function save(s,c){refreshInfo(s,c);s.actionSessions||={};s.actionSessions[c.key]=c;if(c.done){if(s.activeAction===c.key)s.activeAction='';}else s.activeAction=c.key;}
  function confirm(s,id,input={}){
    const p=E.player(s,id),c=E.copy(get(s,id,input.role));Object.assign(c,E.copy(input));refreshInfo(s,c);const before=beforeStep(s,c),plan=definition(s,{...p,role:c.role,shownRole:''}),st=plan.steps[c.index],k=plan.role;
    if(k!=='librarian')c.zero=false;
    if(k==='librarian'&&c.zero){c.targets=[];c.role1='';if(!c.override&&!F.impaired(s,p)&&s.players.some(x=>E.role(s,x.role)?.team==='outsider'))throw Error('有外来者在场；如需给出零信息，请核对特殊识别并勾选裁定。');}
    if(c.done||!st)throw Error('此行动已经完成。');
    const ps=c.targets.map(x=>E.player(s,x));if(new Set(c.targets).size!==c.targets.length||ps.some(x=>!x))throw Error('请选择有效且不同的座位。');
    root.ClockChristmas?.beforeConfirm(s,p,c,st,k);
    const resolved=c.checkpoints.some(t=>!t.blocked&&['pithag','snakecharmer','fanggu','vigormortis'].includes(plan.steps[t.step]?.outcome));
    let failed=c.index===plan.steps.length-1?c.checkpoints.some(t=>t.blocked&&plan.steps[t.step]?.type!=='ack'):resolved&&['info','ack'].includes(st.type)?false:blocked(s,p,k);const override=c.override||F.impaired(s,p)||F.simulated(s,p);
    if(st.type==='targets'){
      if(st.effect==='sweetheart'&&p.alive)throw Error('先标记心上人死亡。');
      const count=c.zero&&st.zero?0:st.count;
      if(count!==null&&ps.length!==count)throw Error(`请记录 ${count} 名目标玩家。`);
      if(st.noSelf&&c.targets.includes(id))throw Error('不能选择自己。');if(st.noTraveler&&ps.some(x=>E.role(s,x.role)?.team==='traveler'))throw Error('不能选择旅行者。');
      if(st.living&&ps.some(x=>!x.alive))throw Error('请选择存活玩家。');if(st.dead&&ps.some(x=>x.alive))throw Error('请选择死亡玩家。');if(st.good&&!override&&ps.some(x=>x.team!=='good'))throw Error('请选择善良玩家。');
      if(k==='noble'&&!override&&ps.filter(x=>x.team==='evil').length!==1)throw Error('贵族三人信息应恰好一名邪恶。');
      if(k==='knight'&&!override&&ps.some(x=>E.role(s,x.role)?.team==='demon'))throw Error('骑士信息不能包含恶魔。');
      if(k==='balloonist'&&!override&&!root.ClockChristmas?.oldBalloon(s,c)){const prev=Object.values(s.actionSessions||{}).filter(x=>x.actor===id&&x.done&&x.key!==c.key).at(-1);if(prev?.targets.length&&E.role(s,E.player(s,prev.targets[0])?.role)?.team===E.role(s,ps[0].role)?.team)throw Error('本版本气球驾驶员应与上一夜得到不同角色类型的信息。');}
      root.ClockChristmas?.goonChoice(s,p,c,k);failed=blocked(s,p,k);
      if(st.effect&&!failed){F.clear(s,id,st.effect);const effects={'widow-poison':['寡妇 · 中毒','poison','source'],poison:['投毒者 · 中毒','poison','next-night'],'monk-protect':['僧侣 · 恶魔保护','protect','next-day'],'innkeeper-protect':['旅店老板 · 保护','protect','next-day'],sweetheart:['心上人 · 醉酒','drunk','permanent'],puzzlemaster:['解谜大师 · 醉酒','drunk','permanent'],'red-herring':['红鲱鱼','reminder','permanent'],grandchild:['祖母 · 孙辈','reminder','permanent']};const e=effects[st.effect];if(e)c.targets.forEach(x=>token(s,x,e[0],id,e[1],e[2],st.effect));}
      root.ClockChristmas?.afterTargets(s,p,c,k,failed);
    }
    if(['role','role2'].includes(st.type)){
      const choice=st.type==='role'?c.role1:c.role2,r=E.role(s,choice);
      if(!r&&!st.optional&&!c.zero)throw Error('请选择角色。');
      if(r&&st.team&&(st.team==='good'?!['townsfolk','outsider'].includes(r.team):st.team==='evil'?!['minion','demon'].includes(r.team):r.team!==st.team))throw Error('角色类别不符合本步骤。');
      if(k==='pithag'&&r&&s.players.some(x=>F.rid(s,x)===F.identity(r)))throw Error('麻脸巫婆必须选择当前不在场的角色。');
      if(k==='amnesiac'&&r&&F.identity(r)==='amnesiac')throw Error('请为失忆者选择另一种角色能力。');
      if(['washerwoman','librarian','investigator'].includes(k)&&!c.zero&&!override&&!ps.some(x=>F.key(x.role)===F.key(choice)))throw Error('所选两人中没有该角色；特殊识别请明确勾选裁定。');
    }
    if(st.type==='knower'&&!c.targets.includes(id)&&!failed){const q=E.player(s,c.secondary);if(!q||q.team!=='good')throw Error('请选择一名善良知情者。');F.clear(s,id,'widow-knower');token(s,q.id,'得知寡妇在场',id,'info','permanent','widow-knower');}
    if(st.type==='secondary'){
      const pool=st.pool==='perjury-watchman'?s.players.filter(x=>!c.targets.includes(x.id)).map(x=>x.id):st.pool==='self-target'?[id,...c.targets]:st.pool==='targets'?c.targets:st.pool==='role'?s.players.filter(x=>F.key(x.role)===F.key(c.role1)||F.key(x.demonRole)===F.key(c.role1)).map(x=>x.id):st.pool==='nearest-town'?nearest(s,c.targets[0]):s.players.filter(x=>E.role(s,x.role)?.team==='minion').map(x=>x.id);
      if((!st.optional||c.secondary)&&!pool.includes(c.secondary))throw Error('请在本步骤允许的玩家中选择。');
      if(st.effect==='courtier'){if(p.used)throw Error('侍臣能力已使用。');const targets=c.targets;c.targets=(c.secondary||pool[0])?[c.secondary||pool[0]]:[];root.ClockChristmas?.goonChoice(s,p,c,k);c.targets=targets;failed=blocked(s,p,k);}
      if(st.effect&&!failed){const target=c.secondary||pool[0];if(target){F.clear(s,id,st.effect);token(s,target,st.effect==='courtier'?'侍臣 · 醉酒':st.effect==='sailor-drunk'?'水手 · 醉酒':'旅店老板 · 醉酒',id,'drunk',st.effect==='courtier'?'three-nights':'next-night',st.effect);}}
      if(st.effect==='courtier')p.used=true;
    }
    if(st.type==='option'&&!st.options.includes(c.option))throw Error('请选择本步骤的结果。');
    if(['info','ability'].includes(st.type)&&!c.result.trim()&&!(k==='gossip'&&c.option==='未声明'))throw Error('请填写本次实际展示信息或能力。');
    if(st.type==='grimoire'&&!c.viewed&&!c.override)throw Error('先展示魔典，或勾选已在线下处理。');
    if(st.type==='tokens'&&c.tokenText&&!failed){if(!ps.length)throw Error('请先记录 token 的目标玩家。');ps.forEach(x=>token(s,x.id,c.tokenText,id,c.tokenKind||F.statusKind({text:c.tokenText}),c.expiry||'manual'));}
    if(st.type==='judge')judgeEffect(s,p,k,c,st,failed);
    refreshInfo(s,c);
    c.checkpoints.push({step:c.index,title:st.title,targets:[...c.targets],secondary:c.secondary,result:c.result,at:new Date().toISOString(),blocked:failed,before});
    E.log(s,`${p.name} · ${plan.name}：${st.title}${failed?'（能力失效，仅模拟）':''}`,'分步行动',F.names(s,c.targets)+(c.secondary?'；联动：'+F.names(s,[c.secondary]):'')+'\n'+(c.result||c.reason||''));
    c.index++;if(c.skipGoonAction&&st.type==='targets')c.index=plan.steps.length-1;if(c.repeat){c.index=1;c.targets=[];c.role1='';c.repeat=false;}if(k==='widow'&&st.type==='targets'&&c.targets.includes(id)){F.clear(s,id,'widow-knower');c.secondary='';c.result='寡妇选择自己中毒，不给善良玩家知情信息。';c.index=plan.steps.length-1;}c.done=c.index>=plan.steps.length;
    if(c.done){const item=E.night(s).find(x=>x.pid===id&&F.key(x.role)===F.key(c.role));if(item&&!s.completed.includes(item.key))E.complete(s,item.key,c.targets,c.result+(failed?'（能力失效，仅模拟）':''));else if(s.phase==='night'){const oldKey=id+':'+c.role;if(!s.completed.includes(oldKey)){s.completed.push(oldKey);s.nightRecords.push({phase:E.label(s),key:oldKey,pid:id,targets:c.targets,result:c.result,skipped:false});}}s.roleActions||=[];s.roleActions.push({source:id,role:k,kind:'flow',phase:E.label(s),targets:c.targets,result:c.result,blocked:failed});}
    if(k==='perjurygenius'){c.index=root.ClockChristmas.perjuryNext(s,c);c.done=c.index>=plan.steps.length;c.perjuryFlowVersion=1;}
    save(s,c);F.sync(s);compactBefore(before,s);return c;
  }
  function judgeEffect(s,p,k,c,st,failed){
    const id=p.id,target=E.player(s,c.targets[0]),r=E.role(s,c.role1),out=st.outcome;
    if(out==='cannibal'){
      const ex=cannibalExecution(s),source=ex.source;
      if(c.option==='不发动能力'){c.result='说书人确认：本次不发动食人族能力。';return;}
      if(c.option!=='发动能力')throw Error('请说书人确认是否发动食人族能力。');
      if(!source)throw Error('尚无可确认的死于处决者，不能获得新能力。');
      const actor={...p,statuses:p.statuses.filter(t=>t.slot!=='cannibal')};
      if(!F.active(s,actor)||F.simulated(s,p)){c.result='食人族当前醉毒、失去能力或已死亡：本次不产生真实能力效果。';return;}
      F.clear(s,id,'cannibal');
      if(source.team==='evil'){p.shownRole='';token(s,id,'食人族 · 中毒',id,'poison','permanent','cannibal');c.result=`最近死于处决的是${source.name}（${source.roleName}），邪恶阵营：食人族中毒，不能发动真实能力。`;}
      else{E.assign(s,id,source.role,'食人族获得最近死于处决者能力',true);c.result=`说书人确认发动：获得${source.name}的${source.roleName}能力；请按该角色的触发条件继续处理。`;}
      return;
    }
    if(out==='sweetheart'&&p.alive)throw Error('先标记心上人死亡。');
    root.ClockChristmas?.failedJudge(s,p,c,st,failed);
    if(!out||(failed&&out!=='amnesiac'))return;
    if(['kill','fanggu','vigormortis','imp','nodashii'].includes(out)&&c.outcome==='死亡'&&E.role(s,c.role)?.team==='demon'&&s.lycanBlockRound===s.round)throw Error('半兽人已经杀死善良玩家，本夜恶魔不能造成死亡。');
    if(root.ClockChristmas?.judge(s,p,c,st,k))return;
    const once=['philosopher','bonecollector'];if(once.includes(out)&&p.used)throw Error('该每局一次能力已经使用。');
    if(['kill','fanggu','vigormortis','imp','nodashii','gambler','grandmother','harlot'].includes(out)&&!['死亡','存活'].includes(c.outcome))throw Error('请选择本次实际死亡或存活结果。');
    if(['kill','fanggu','vigormortis','imp','nodashii'].includes(out)&&s.history.some(h=>h.phase===E.label(s)&&h.type==='特殊规则'&&h.text.startsWith('麻脸巫婆创造恶魔'))&&!c.reason.trim())throw Error('本夜麻脸巫婆创造了恶魔，请填写实际死亡或存活的裁定依据。');
    if(out==='snakecharmer'&&E.role(s,target?.role)?.team==='demon'){
      const old=p.role,dr=target.role,pt=p.team,dt=target.team;c.resolution={swapped:true,demonRole:dr,actorTeam:dt,targetTeam:pt};E.assign(s,id,dr,'舞蛇人命中恶魔');E.assign(s,target.id,old,'原恶魔成为舞蛇人');p.team=dt;target.team=pt;token(s,target.id,'舞蛇人 · 中毒',target.id,'poison','permanent');
    }
    if(out==='philosopher'){if(!r)throw Error('先选择善良角色。');E.assign(s,id,r.id,'哲学家获得能力',true);s.players.filter(x=>x.id!==id&&F.key(x.role)===F.key(r.id)).forEach(x=>token(s,x.id,'哲学家 · 醉酒',id,'drunk','source'));p.used=false;}
    if(out==='amnesiac'){if(!r)throw Error('先选择失忆者的设计能力。');E.assign(s,id,r.id,'失忆者设计能力（仅说书人可见）',true);p.amnesiacAbility=c.result;}
    if(out==='preacher'){if(!target)throw Error('请选择目标。');if(E.role(s,target.role)?.team==='minion'){if(!target.statuses.some(t=>t.source===id&&t.slot==='preacher'))Object.assign(token(s,target.id,'传教士 · 失去能力',id,'disabled','source','preacher'),{sourceAbilityRole:'preacher',requiresMinion:true});c.result=`告知${F.names(s,[target.id])}：传教士选中了你，你失去能力。`;}else c.result='目标不是爪牙，无需告知；没有新增失能效果。';}
    if(out==='shown'){if(!r)throw Error('先选择认知或获得能力。');E.assign(s,id,r.id,'分步设置认知 / 获得能力',true);}
    if(out==='pithag'){if(!target||!r)throw Error('请选择目标和新角色。');const team=target.team;E.assign(s,target.id,r.id,'麻脸巫婆改变角色');target.team=team;if(r.team==='demon')E.log(s,'麻脸巫婆创造恶魔：本晚死亡需说书人裁定','特殊规则',c.reason);}
    if(out==='madness'){if(!target||!r)throw Error('请选择目标与角色。');F.clear(s,id,'madness');token(s,target.id,'洗脑师 · 疯狂：'+r.name,id,'reminder','manual','madness');Object.assign(target.statuses.at(-1),{untilRound:s.round+1,untilPhase:'day'});}
    if(out==='bonecollector'){if(!target||target.alive)throw Error('集骨者请选择死亡玩家。');p.used=true;target.flowRetainedBase??=target.retained;target.retained=true;token(s,target.id,'集骨者 · 恢复能力',id,'reminder','next-night','retained');}
    if(out==='barista'){if(!target||!c.option)throw Error('请选择目标和效果。');F.clear(s,id,'barista');token(s,target.id,'咖啡师 · '+c.option,id,'reminder','next-night','barista');}
    if(out==='beggar'){if(!target||target.alive||!target.ghost)throw Error('请选择尚有亡者票的死亡玩家。');target.ghost=false;p.ghost=true;token(s,id,'乞丐 · 获得亡者票',target.id,'reminder','manual');}
    if(c.outcome==='死亡'&&['kill','fanggu','vigormortis','imp','nodashii'].includes(out)){
      if(!target)throw Error('请选择死亡目标。');if(F.has(target,'protect')&&!c.reason.trim())throw Error('目标有保护标记，请记录为何仍然死亡。');
      if(out==='fanggu'&&E.role(s,target.role)?.team==='outsider'&&!s.fangGuJumped){s.fangGuJumped=true;E.assign(s,target.id,p.role,'方古首次杀死外来者，转化为邪恶方古');target.team='evil';if(p.alive)E.death(s,id,'方古跳转代替目标死亡');c.result=`${F.names(s,[id])}死亡；${F.names(s,[target.id])}成为邪恶方古。叫醒新方古，告知新角色与邪恶阵营；本夜不再重复攻击。`;const newItem=E.night(s).find(t=>t.pid===target.id);if(newItem&&!s.completed.includes(newItem.key))E.complete(s,newItem.key,[], '本夜方古行动已由原方古执行；转化后不再重复攻击。');}
      else{if(out==='imp'&&target.id===id){const heir=E.player(s,c.secondary);if(!heir||E.role(s,heir.role)?.team!=='minion')throw Error('小恶魔自杀传位请指定一名爪牙。');E.assign(s,heir.id,p.role,'小恶魔自杀传位');}if(target.alive)E.death(s,target.id,c.reason||'角色能力：'+E.role(s,p.role)?.name);}
      if(out==='vigormortis'&&E.role(s,target.role)?.team==='minion'){if(!nearest(s,target.id).includes(c.secondary))throw Error('请选择亡骨魔所杀爪牙邻近的镇民中毒。');target.flowRetainedBase??=target.retained;target.retained=true;token(s,target.id,'亡骨魔 · 保留能力',id,'reminder','source','retained');Object.assign(token(s,c.secondary,'亡骨魔 · 中毒',id,'poison','source','vigormortis-'+target.id),{linkedTarget:target.id,linkedRole:target.role});c.result=`${F.names(s,[target.id])}死亡但保留爪牙能力；${F.names(s,[c.secondary])}中毒。`;}
    }
    if(c.outcome==='死亡'&&['gambler','grandmother'].includes(out)&&p.alive)E.death(s,id,c.reason||'角色能力结算');
    if(c.outcome==='死亡'&&out==='harlot'){if(c.option!=='同意')throw Error('目标不同意时不能据此结算两人死亡。');for(const x of [p,target])if(x?.alive)E.death(s,x.id,c.reason||'流莺能力结算');}
  }
  function validate(s){if(s.actionSessions!==undefined){if(!s.actionSessions||typeof s.actionSessions!=='object'||Array.isArray(s.actionSessions))throw Error('分步行动存档格式不正确。');for(const c of Object.values(s.actionSessions))if(!c||typeof c.key!=='string'||typeof c.actor!=='string'||!Number.isInteger(c.index)||c.index<0||!Array.isArray(c.targets)||!Array.isArray(c.checkpoints)||typeof c.result!=='string')throw Error('分步行动数据不完整。');}}
  function pithagNight(s){return s.phase==='night'&&s.history.some(h=>h.phase===E.label(s)&&h.type==='特殊规则'&&h.text.startsWith('麻脸巫婆创造恶魔'));}
  function cannibalExecution(s){
    const day=s.phase==='night'?s.round-1:s.round,records=s.history.filter(h=>h.type==='处决'),phase=`第 ${day} 天`;
    const describe=h=>{if(!h)return null;const p=E.player(s,h.playerId)||s.players.find(p=>h.text.startsWith(p.name+' 被处决')),r=E.role(s,h.role||p?.role);const died=h.died??(!h.text.includes('未死亡')&&s.history.some(d=>d.type==='死亡'&&d.phase===h.phase&&d.detail==='处决'&&h.text.startsWith(d.text.replace(/ 死亡$/,'')+' 被处决')));return {id:p?.id,name:p?E.playerName(s,p):h.text.split(' 被处决')[0],role:r?.id,roleName:r?.name||'旧记录未保存角色',team:h.team||p?.team,died,phase:h.phase};};
    const today=describe(records.find(h=>h.phase===phase)),source=records.map(describe).find(x=>x.died&&x.role&&x.team);
    return {day,today,source};
  }
  function cannibalNotice(s){
    if(!['day','night'].includes(s.phase))return '';const e=root.ClockBridge.esc,ex=cannibalExecution(s);if(ex.day<1)return '';
    return s.players.filter(p=>p.alive&&F.rid(s,p)==='cannibal').map(p=>`<div class="callout" role="status"><strong>食人族 · 请说书人确认是否发动</strong><p>${ex.today?`第 ${ex.day} 天被处决：${e(ex.today.name)} · ${e(ex.today.roleName)} · ${ex.today.died?'死于处决':'未死于处决'}`:`第 ${ex.day} 天尚无处决记录。`}</p><p>${ex.source?`最近死于处决：${e(ex.source.name)} · ${e(ex.source.roleName)}。请核对能力触发条件与食人族状态。`:'尚无死于处决者，不能获得新能力。'}</p><button type="button" data-action="flow-cannibal-open" data-id="${e(p.id)}" data-role="${e(p.role)}">${e(E.playerName(s,p))} · 确认是否发动</button></div>`).join('');
  }
  root.ClockFlow={definition,roleKey,get,save,confirm,back,refreshInfo,infoPolicy,nearest,warnings,validate,pithagNight,cannibalExecution,cannibalNotice};
})(typeof window!=='undefined'?window:globalThis);
