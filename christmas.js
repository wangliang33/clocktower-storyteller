(function(root){
  'use strict';
  const E=root.ClockEngine,F=root.ClockEffects,Q=root.ClockFlow;
  const kind=(s,p)=>p?.demonRole?'demon':E.role(s,p?.role)?.team;
  const demon=(s,p)=>kind(s,p)==='demon';
  const board=s=>/圣诞夜惊魂/.test(s.scriptTitle||'')||s.customRoles.some(r=>F.identity(r)==='kaidou');
  const step=(type,title,help,extra={})=>({type,title,help,...extra});
  const pick=(help,extra={})=>step('targets','记录选择',help,{count:1,...extra});
  const judge=(outcome,help)=>step('judge','确认能力效果',help,{outcome});
  const rs=(help,extra={})=>step('role','选择角色',help,extra);
  const info=help=>step('info','展示与记录信息',help);
  const perjuryRoles=['nightwatchman','widow','kaidou','fearmonger','leviathan'];
  const perjuryPrivate=k=>['nightwatchman','widow'].includes(k);
  function perjuryNext(s,c){const k=F.identity(E.role(s,c.role1));if(c.index===3){if(c.option==='无事发生')return 6;if(!perjuryPrivate(k))return k==='kaidou'?5:6;}if(c.index===4&&k!=='nightwatchman')return 6;if(c.index===5&&k!=='kaidou')return 6;return c.index;}
  function definition(s,p,k,first){
    const r=E.role(s,p.shownRole||p.role);let a;
    if(k==='kaidou')a=[step('option','是否更换能力','不选择则保留上次能力；选择在场角色将失去旧能力，且不获得新能力。',{options:['选择角色','不选择']}),rs('选择本剧本角色；可选在场角色，但不会获得其能力。',{optional:true}),judge('christmas-kaidou','实际身份仍为怪盗；成功获得能力后公开公告，恶魔能力会暂停真实恶魔自身唤醒。'),info('向全体公开获得的能力，不公开怪盗座位。')];
    else if(k==='perjurygenius')a=[rs('伪证天才只能选择本板标记的守夜人、寡妇、怪盗、恐惧之灵、利维坦；选好后让他闭眼。',{allowedRoles:perjuryRoles}),step('option','说书人决定是否制造欺骗','按所选角色自动进入私下通知或公开公告，也可以决定无事发生。',{options:['无事发生','私下假信息','公开假公告']}),pick('说书人选择一名受骗玩家；选择寡妇时必须是善良玩家。',{count:1}),step('secondary','选择假守夜人','选定受骗玩家将被告知，这名玩家是守夜人。',{pool:'perjury-watchman'}),step('role2','假称怪盗获得的能力','选择本剧本角色，公开告知怪盗获得了该能力；不赋予任何真实能力。'),judge('christmas-perjury','记录欺骗对象与假通知，只添加信息提醒；不改变真实角色、阵营或能力。'),info('私下通知只展示给选定的受骗者；公开公告向全体展示，不暴露伪证天才或受骗对象。')];
    else if(k==='kazali'&&s.round===1&&s.kazaliSetup)a=[pick('选择成为爪牙的玩家，可选择莽夫；不可选择自己或已选玩家。',{noSelf:true,living:true}),rs('选择本剧本中尚未使用的爪牙角色。',{team:'minion'}),judge('christmas-kazali','每确认一位就转变角色与邪恶阵营；全部选择完成前重复此流程。')];
    else if(k==='kazali'||k==='hostage')a=[pick('从第二夜起选择攻击目标。'),judge('christmas-kill','自动核对醉毒、半兽人阻止恶魔死亡和保护；特殊死亡需记录理由。')];
    else if(k==='lycanthrope')a=[pick('选择存活玩家，可选自己。',{living:true}),judge('christmas-lycanthrope','只有善良且非“被当作邪恶”的玩家实际死亡，才阻止本夜恶魔造成死亡。')];
    else if(k==='assassin')a=[step('option','是否使用能力','每局一次，首夜不能使用。',{options:['使用','不使用']}),pick('选择攻击玩家；不用能力时可留空。',{count:null}),judge('christmas-assassin','刺客穿透免死；健康刺客选择莽夫仍会杀死他并令其转为邪恶，事先醉毒或失能则不造成死亡。')];
    else if(k==='fearmonger')a=[pick('选择恐惧目标。'),judge('christmas-fearmonger','首次或更换目标时向全体公告，不公开目标。'),info('公告：恐惧之灵选择了新的玩家。')];
    else if(k==='nightwatchman')a=[step('option','是否使用能力','每局一次。',{options:['使用','不使用']}),pick('使用时选择一名玩家；不用时可留空。',{count:null}),judge('christmas-nightwatchman','让守夜人闭眼后，通知目标谁是守夜人。'),info('由所选座位自动生成信息。')];
    else if(k==='leviathan')a=[judge('christmas-leviathan','向全体公告利维坦在场及当前天数；没有夜间杀人选择。'),info('公告会自动生成；第五天结束及善良被处决数量另行判胜。')];
    else if(k==='gossip')a=[step('ability','说书人填写公开声明','记录白天公开陈述的原话，由 AI 核对声明当时真假；无法判断时必须说书人复核。'),step('option','核对 AI 判断与说书人裁定','真声明在当晚由说书人选择死亡者；AI 无法判断时显示红色复核提醒。',{options:['正确','错误','无法判断','未声明']}),pick('白天只记录，无需选人；当晚声明为真且能力有效时，选择一名存活玩家作为死亡者（不会触发莽夫）。',{count:null}),judge('christmas-gossip','白天保存声明，不立即杀人；当晚核对能力有效、保护和特殊互动后，由说书人确认死亡。')];
    else if(k==='tinker')a=[step('option','是否死亡','由说书人决定。',{options:['死亡','存活']}),judge('christmas-tinker','核对能力有效与免死；白天也可从玩家面板处理。')];
    else if(k==='occultist')a=[info('私下记录正确信息；若本局因其能力减少外来者，则必须给错。卡扎力选择后的外来者数少于基础配置时也算减少。')];
    else if(k==='goon')a=[step('ack','核对首个夜间玩家选择','第一位用自身能力选择莽夫的玩家立即醉酒至下个黄昏，莽夫转为其阵营。说书人的选择不触发；卡扎力选爪牙依照相克。')];
    else if(k==='mayor')a=[step('ack','核对镇长胜利与转移死亡','三人存活且白天无处决可获胜；本剧本利维坦在场、第五天无处决且镇长健康存活时，善良获胜。夜间转移死亡需记录具体替死玩家。')];
    else if(k==='hatter')a=[step('ack','处理帽匠茶会','健康帽匠死亡后，使用下方茶会面板；分别让爪牙、恶魔选同类型的新角色，可不换，不允许重复。夜间死亡在当前能力结算后立即处理。')];
    else if(k==='balloonist'&&/直到/.test(r.ability))a=[pick('说书人选择尚未得知过类型的玩家；本版各类型只得知一次，不是仅比较上一夜。'),info('只展示玩家座位；角色类型由系统记忆，不告知玩家。')];
    if(!a)return null;
    const steps=[step('ack','核对技能发动',r.ability),...a,step('ack','确认结束行动','确认效果与信息已处理。')];return {role:k,roleId:r.id,name:r.name,known:true,first,source:(first?r.firstNightReminder:r.otherNightReminder)||r.ability,steps,legacySteps:steps};
  }
  function announce(s,text){s.christmasAnnouncements||=[];s.christmasAnnouncements.push({phase:E.label(s),text});E.log(s,text,'公开公告');}
  const oldBalloon=(s,c)=>/直到/.test(E.role(s,c.role)?.ability||'');
  function beforeConfirm(s,p,c,st,k){
    if(k==='perjurygenius'){
      const selected=F.identity(E.role(s,c.role1));
      if(st.type==='role'&&!perjuryRoles.includes(selected))throw Error('伪证天才只能选择守夜人、寡妇、怪盗、恐惧之灵、利维坦。');
      if(st.type==='role'&&!c.option)c.option=perjuryPrivate(selected)?'私下假信息':'公开假公告';
      if(st.type==='option'&&c.option!=='无事发生'&&c.option!==(perjuryPrivate(selected)?'私下假信息':'公开假公告'))throw Error('请按所选角色选择私下通知或公开公告。');
      if(st.type==='targets'&&c.option!=='无事发生'&&selected==='widow'&&E.player(s,c.targets[0])?.team!=='good')throw Error('寡妇假通知必须选择一名善良玩家。');
      if(st.type==='role2'&&(!E.role(s,c.role2)||!E.inScript(s,E.role(s,c.role2))||E.role(s,c.role2).team==='fabled'))throw Error('请选择本剧本中的角色能力。');
    }
    if(k==='gossip'){
      if(st.type==='option'&&c.option!=='未声明'&&!c.result.trim())throw Error('请先填写当天公开声明，或选择未声明。');
      const G=root.ClockGossip;
      if(st.type==='ability'&&c.result.trim()){c.manualResult=true;if(G){c.gossipSnapshot||={...root.ClockAdvisor?.snapshot(s),declaredDay:G.day(s),recordedPhase:s.phase};G.saveDeclaration(s,c);}}
      if((st.type==='option'||st.outcome==='christmas-gossip')&&G){const verdict=G.state(s,c).verdict,expected=verdict==='true'?'正确':verdict==='false'?'错误':'无法判断';if(c.option!==expected&&c.option!=='未声明'&&(!c.override||!c.reason.trim()))throw Error('AI 判断未确认或与手动裁定不同，请勾选已核对并填写说书人依据。');}
      if(st.outcome==='christmas-gossip'&&c.option==='无法判断'&&(!c.override||!c.reason.trim()))throw Error('AI 无法判断，不能直接结束结算；请复核声明并填写裁定依据。');
      if(st.outcome==='christmas-gossip'&&s.phase==='night'&&c.option==='正确'&&F.active(s,p)&&!F.impaired(s,p)&&(c.targets.length!==1||!E.player(s,c.targets[0])?.alive))throw Error('真声明且能力有效，请选择一名存活玩家，由说书人确认死亡。');
    }
    if(st.type==='targets'&&k==='balloonist'&&oldBalloon(s,c)&&!F.impaired(s,p)&&!c.override){const seen=Object.values(s.actionSessions||{}).filter(x=>x.actor===p.id&&x.done&&x.key!==c.key).map(x=>x.balloonType);if(seen.includes(kind(s,E.player(s,c.targets[0]))))throw Error('本版气球驾驶员不能重复得知同一角色类型。');c.balloonType=kind(s,E.player(s,c.targets[0]));}
  }
  function goonChoice(s,p,c,k){
    if(k==='perjurygenius')return;
    const choices=['snakecharmer','innkeeper','gambler','lycanthrope','assassin','widow','fearmonger','nightwatchman','courtier','hostage','kazali','poisoner','monk','sailor','fortuneteller','puzzlemaster','dreamer','ravenkeeper','godfather','cerenovus','pithag','preacher','fanggu','vigormortis','imp','nodashii','lunatic','bonecollector','harlot','beggar'];
    const ability=E.role(s,c.role)?.ability||'',playerChoice=choices.includes(k)||/你(?:要|可以)?选择[^。；]*玩家|you (?:may |must )?choose[^.]*players?/i.test(ability);
    if(s.phase!=='night'||!playerChoice||['assassin','nightwatchman'].includes(k)&&(c.option!=='使用'||p.used)||k==='kazali'&&s.kazaliSetup&&!s.kazaliSetup.resolved)return;
    for(const id of c.targets){const t=E.player(s,id);if(F.abilityRid(s,t)!=='goon')continue;
      const from=t.team,triggered=F.active(s,t)&&t.goonRound!==s.round;
      let reason=t.goonRound===s.round?'本夜已触发首个选择':!F.active(s,t)?'莽夫当前能力无效':'首个夜间玩家选择';
      if(triggered){if(k==='assassin'&&F.active(s,p)&&!F.simulated(s,p))c.assassinGoonKill=t.id;t.goonRound=s.round;const mark=F.mark(s,p.id,'莽夫 · 醉酒',t.id,'drunk','permanent','goon');mark.expiry='next-night';if(board(s)&&t.initialEvil)reason='本剧本相克：初始邪恶莽夫不转为善良';else t.team=p.team;}
      const notice={id:c.key+':'+c.index+':'+id,phase:E.label(s),target:id,from,to:t.team,changed:from!==t.team,triggered,reason,actor:p.id,acknowledged:false};
      s.goonNotices||=[];s.goonNotices.push(notice);c.goonNotices||=[];c.goonNotices.push(notice.id);
      E.log(s,`${E.playerName(s,t)}：${goonText(notice)}${triggered?'选择者醉酒至下个黄昏。':''}`,'莽夫阵营',reason);
    }
  }
  function goonText(n){return n.changed?`你的阵营已变为${n.to==='evil'?'邪恶':'善良'}。`:`你的阵营未改变，仍为${n.to==='evil'?'邪恶':'善良'}。`;}
  function goonNotice(s){const e=root.ClockBridge.esc;return (s.goonNotices||[]).filter(n=>n.phase===E.label(s)&&!n.acknowledged).map(n=>`<div class="callout" role="status"><strong>莽夫 · ${n.to==='evil'?'红方（邪恶）':'蓝方（善良）'} · 请告知阵营</strong><p>${e(E.playerName(s,E.player(s,n.target)))}：${e(goonText(n))}</p><p>${e(n.reason)}${n.triggered?'；选择者醉酒至下个黄昏。':'；选择者不因此醉酒。'}</p><button type="button" data-action="flow-goon-cue" data-id="${e(n.id)}">告知莽夫</button></div>`).join('');}
  function afterTargets(s,p,c,k,failed){
    const t=E.player(s,c.targets[0]);
    const goon=t&&F.abilityRid(s,t)==='goon',notice=(s.goonNotices||[]).findLast(n=>c.goonNotices?.includes(n.id)&&n.target===t?.id),alignment=goon?`${F.names(s,[t.id])} · 莽夫：${t.team==='evil'?'红方（邪恶）':'蓝方（善良）'}。`:'',cause=notice?.triggered?'莽夫触发，选择者立即醉酒。':'选择者醉酒、中毒或能力无效。';
    if(k==='pithag'&&goon&&failed){c.goonResolution=alignment+cause+'本次无事发生：莽夫角色不变，不创造恶魔，也不会因此产生死亡。';c.result=c.goonResolution;c.manualResult=true;c.skipGoonAction=true;return;}
    if(k!=='lycanthrope')return;
    if(failed){c.lycanResolved=true;c.result=alignment+(goon?cause:'半兽人能力无效。')+'本次无人因半兽人能力死亡，半兽人自己也不因此死亡；本夜恶魔仍可造成死亡。';if(goon)c.goonResolution=c.result;return;}
    if(t.team!=='good'||t.statuses.some(x=>x.slot==='lycan-evil'&&!x.suspended)){c.lycanResolved=true;c.result=alignment+'目标为邪恶或被当作邪恶：目标与半兽人均不会因此死亡，本夜恶魔仍可造成死亡。';if(goon)c.goonResolution=c.result;return;}
    if(F.has(t,'protect')||F.active(s,t)&&['mayor','sailor','fool','pacifist'].includes(F.abilityRid(s,t))||s.players.some(x=>F.abilityRid(s,x)==='tealady'&&F.active(s,x))){c.result='目标为善良，但存在保护或免死互动，请在下一步核对实际死亡。';return;}
    kill(s,p,c,t);if(!t.alive)s.lycanBlockRound=s.round;c.lycanResolved=true;c.result=alignment+`${F.names(s,[t.id])}已死亡；半兽人存活，本夜恶魔不能造成死亡。`;if(goon)c.goonResolution=c.result;
  }
  function refreshInfo(s,c){const k=F.identity(E.role(s,c.role)),p=E.player(s,c.actor);let text;
    if(k==='leviathan')text=`利维坦在场；即将进入第${s.round}个白天。`;
    if(k==='nightwatchman')text=c.option==='不使用'?'本次不使用能力。':c.targets.length?`告知${F.names(s,c.targets)}：${E.playerName(s,p)}是守夜人。`:'';
    if(k==='kaidou')text=c.option==='不选择'?'保留上次获得的能力。':c.gained?`怪盗获得了${E.role(s,c.role1)?.name}的能力。`:'本次没有获得新能力。';
    if(k==='perjurygenius'){const selected=F.identity(E.role(s,c.role1)),claimed=E.role(s,c.role2);text=c.option==='无事发生'?'本次无事发生。':selected==='widow'?'寡妇在场。':selected==='fearmonger'?'恐惧之灵选择了新的玩家。':selected==='leviathan'?`利维坦在场，现在是第${s.round}个白天。`:selected==='nightwatchman'&&c.secondary?`${F.names(s,[c.secondary])}是守夜人。`:selected==='kaidou'&&claimed?`怪盗获得了${claimed.name}的能力。`:'';}
    if(k==='occultist'){const alive=s.players.filter(x=>x.alive),actual=alive.filter(x=>x.team==='evil').length,falseInfo=s.occultistReduced||F.impaired(s,p),number=falseInfo?(actual+1)%(alive.length+1):actual;text=`当前存活玩家中，邪恶阵营有${number}人。`;}
    if(text&&(!c.manualResult||!c.result)){c.result=text;c.autoResult=text;}
  }
  function kill(s,p,c,target,assassin=false){
    if(!target)throw Error('请选择死亡目标。');
    if(!target.alive)return;
    const evilAbility=demon(s,p)||E.role(s,c.role)?.team==='demon';
    if(!assassin&&evilAbility&&s.lycanBlockRound===s.round)throw Error('半兽人已经杀死善良玩家，本夜恶魔不能造成死亡。');
    if(!assassin&&F.has(target,'protect')&&!c.reason?.trim())throw Error('目标有保护；需记录仍然死亡的规则依据。');
    if(!assassin&&F.abilityRid(s,target)==='mayor'&&F.active(s,target)&&!c.reason?.trim())throw Error('镇长可能转移死亡；请记录死亡裁定依据。');
    E.death(s,target.id,`${E.role(s,c.role)?.name}能力${c.reason?'：'+c.reason:''}`);
  }
  function judgeEffect(s,p,c,st,k){const out=st.outcome,t=E.player(s,c.targets[0]),r=E.role(s,c.role1);
    if(out==='snakecharmer'&&t?.demonRole){const old=p.role,team=p.team,marker=t.demonRole;p.role=t.role;p.shownRole='';p.team=t.team;p.demonRole=marker;t.role=old;t.shownRole='';t.team=team;delete t.demonRole;s.hostageSetup.target=p.id;s.hostageSetup.originalRole=p.role;F.mark(s,t.id,'舞蛇人 · 中毒',t.id,'poison','permanent');c.resolution={swapped:true,demonRole:p.role,actorTeam:p.team,targetTeam:t.team};E.log(s,'舞蛇人命中人质：交换原角色及阵营，并转移恶魔标记','角色变化');return true;}
    if(!out?.startsWith('christmas-'))return false;
    if(out==='christmas-kazali'){const setup=s.kazaliSetup;if(!setup||setup.resolved)throw Error('卡扎力初始选爪牙已经完成。');if(!t||t.id===p.id||setup.selected.includes(t.id)||r?.team!=='minion'||!E.inScript(s,r)||setup.roles.includes(F.identity(r)))throw Error('请选择不同的玩家与本剧本爪牙角色。');E.assign(s,t.id,r.id,'卡扎力首夜指定邪恶爪牙');t.initialEvil=true;setup.selected.push(t.id);setup.roles.push(F.identity(r));if(setup.selected.length===setup.count){setup.resolved=true;s.occultistReduced=s.players.filter(x=>kind(s,x)==='outsider').length<(E.counts[s.players.length]?.[1]||0);}else{c.repeat=true;}}
    if(out==='christmas-kaidou'&&c.option==='选择角色'){if(!r||!E.inScript(s,r))throw Error('请选择本剧本角色。');if(F.identity(r)==='leviathan'&&s.round>5)throw Error('第五个白天之后不能获得利维坦能力。');p.shownRole='';p.kaidouAbility='';F.clear(s,p.id);c.gained=!s.players.some(x=>F.rid(s,x)===F.identity(r)||x.demonRole&&F.identity(E.role(s,x.demonRole))===F.identity(r));if(c.gained){p.kaidouAbility=r.id;p.used=false;announce(s,`怪盗获得了${r.name}的能力。`);if(F.identity(r)==='goon')p.initialEvil=true;}}
    if(out==='christmas-perjury'&&c.option!=='无事发生'){const selected=F.identity(r);if(!perjuryRoles.includes(selected))throw Error('所选角色不在伪证天才的候选范围内。');if(perjuryPrivate(selected)){if(!t||c.targets.length!==1||selected==='widow'&&t.team!=='good')throw Error('请选择一名合法受骗玩家；寡妇通知必须选择善良玩家。');if(selected==='nightwatchman'&&(!E.player(s,c.secondary)||c.secondary===t.id))throw Error('请选择受骗者以外的一名假守夜人。');F.mark(s,t.id,'伪证天才 · 被告知：'+c.result,p.id,'info','manual','perjury-info-'+s.round);}else{if(selected==='kaidou'&&(!E.role(s,c.role2)||!E.inScript(s,E.role(s,c.role2))))throw Error('请选择本剧本中假称怪盗获得的能力。');if(!c.result.trim())throw Error('请先核对公开公告。');announce(s,c.result);}}
    if(out==='christmas-fearmonger'){if(!t)throw Error('请选择恐惧目标。');if(p.fearTarget!==t.id)announce(s,'恐惧之灵选择了新的玩家。');p.fearTarget=t.id;}
    if(out==='christmas-nightwatchman'||out==='christmas-assassin'){if(c.option==='使用'){if(p.used)throw Error('每局一次能力已经使用。');if(!t||c.targets.length!==1)throw Error('使用能力必须选择一名玩家。');p.used=true;if(out==='christmas-assassin'){if(s.round===1)throw Error('刺客首夜不能使用。');kill(s,p,c,t,true);}}}
    if(out==='christmas-lycanthrope'){if(!t)throw Error('请选择目标。');if(c.lycanResolved)return true;if(t.team==='good'&&!t.statuses.some(x=>x.slot==='lycan-evil'&&!x.suspended)){if(c.outcome==='存活')return true;kill(s,p,c,t);if(!t.alive)s.lycanBlockRound=s.round;}}
    if(out==='christmas-kill'){if(!['死亡','存活'].includes(c.outcome))throw Error('请选择死亡或存活结果。');if(c.outcome==='死亡')kill(s,p,c,t);}
    if(out==='christmas-gossip'){root.ClockGossip?.saveDeclaration(s,c);if(s.phase==='night'&&c.option==='正确')kill(s,p,c,t);}
    if(out==='christmas-tinker'&&c.option==='死亡')kill(s,p,c,p);
    if(out==='christmas-leviathan')announce(s,`利维坦在场；即将进入第${s.round}个白天。`);
    return true;
  }
  const baseNight=E.night;E.night=function(s){let list=baseNight(s);if(board(s)){for(const item of list){const order={dusk:0,'minion-info':7,'demon-info':7.1,dawn:100}[item.key];if(order!==undefined)item.order=order;}}
    if(s.hostageSetup){list=list.filter(x=>!['minion-info','demon-info'].includes(x.key));const p=E.player(s,s.hostageSetup.target),r=E.role(s,p?.demonRole);if(p?.alive&&r&&s.round>1)list.push({key:p.id+':'+r.id,pid:p.id,role:r.id,name:`人质先生（保留${E.role(s,p.role)?.name}）`,order:r.otherNight,ability:r.ability,guide:r.otherNightReminder,condition:'独立恶魔能力；原角色行动仍保留'});}
    const thieves=s.players.filter(p=>F.rid(s,p)==='kaidou'&&p.kaidouAbility&&F.active(s,p));for(const p of thieves){const r=E.role(s,p.kaidouAbility),order=s.round===1?r.firstNight:r.otherNight;if(r.team==='demon')list=list.filter(x=>!x.pid||!demon(s,E.player(s,x.pid))||E.role(s,x.role)?.team!=='demon');if(order>0)list.push({key:p.id+':'+r.id,pid:p.id,role:r.id,name:'怪盗 → '+r.name,order:Math.max(order,s.round===1?11.01:1.01),ability:r.ability,guide:(s.round===1?r.firstNightReminder:r.otherNightReminder)||r.ability,condition:'获得能力；真实身份仍为怪盗'});}
    list=list.filter(item=>{const r=E.role(s,item.role);if(F.identity(r)!=='balloonist'||!/直到/.test(r.ability))return true;const seen=new Set(Object.values(s.actionSessions||{}).filter(c=>c.actor===item.pid&&c.done&&c.balloonType).map(c=>c.balloonType));return [...new Set(s.players.map(p=>kind(s,p)))].some(type=>!seen.has(type));});
    return list.sort((a,b)=>a.order-b.order);};
  function teaMembers(s){const tea=s.hatterTea;if(!tea)return [];return tea.members||=s.players.filter(p=>['minion','demon'].includes(kind(s,p))).map(p=>({id:p.id,type:kind(s,p),role:p.demonRole||p.role}));}
  const baseDeath=E.death;E.death=function(s,id,reason){const p=E.player(s,id),hatter=p?.alive&&F.abilityRid(s,p)==='hatter'&&F.active(s,p);baseDeath(s,id,reason);if(hatter&&!p.alive){s.hatterTea={round:s.phase==='day'?s.round+1:s.round,deathDay:s.round,done:[],choices:{},pending:true};teaMembers(s);if(!s.hatterTea.members.length)s.hatterTea.pending=false;}};
  function tea(s,id,newRole,cover=''){
    const p=E.player(s,id),r=E.role(s,newRole),pending=s.hatterTea,members=teaMembers(s),member=members.find(x=>x.id===id);
    if(!pending?.pending||s.phase!=='night'||pending.round!==s.round||!p||!member||pending.done.includes(id))throw Error('当前玩家没有待处理的茶会。');
    if(!r||r.team!==member.type||!E.inScript(s,r))throw Error('茶会必须选本剧本相同角色类型：爪牙换爪牙，恶魔换恶魔。');
    const unchanged=r.id===member.role;
    if(!unchanged&&F.identity(r)==='leviathan'&&pending.deathDay>=5)throw Error('帽匠第五天或以后死亡，不能变成利维坦。');
    if(!unchanged&&F.identity(r)==='hostage'&&(E.role(s,cover)?.team!=='townsfolk'||!s.bluffs.includes(cover)))throw Error('请选择恶魔伪装中的镇民角色。');
    const choices={...(pending.choices||{}),[id]:{role:r.id,cover:unchanged?'':cover}};
    // Older saves may already have applied some choices. Keep those players' current characters.
    for(const done of pending.done)choices[done]||={role:E.player(s,done)?.demonRole||E.player(s,done)?.role,applied:true};
    if(Object.entries(choices).some(([other,c])=>other!==id&&F.identity(E.role(s,c.role))===F.identity(r)))throw Error('这个角色已被另一名玩家选定，请选择其他同类型角色。');
    if(s.players.some(x=>!members.some(m=>m.id===x.id)&&F.identity(E.role(s,x.demonRole||x.role))===F.identity(r)))throw Error('不能选择茶会之外已在场的角色。');
    pending.choices=choices;pending.done.push(id);
    E.log(s,`${E.playerName(s,p)}选择${r.name}，等待茶会统一生效`,'帽匠茶会');
    if(members.some(x=>!pending.done.includes(x.id)))return;
    for(const m of members){
      const choice=choices[m.id],q=E.player(s,m.id),next=E.role(s,choice.role);if(choice.applied||choice.role===m.role)continue;
      const team=q.team;F.clear(s,q.id);delete q.kaidouAbility;delete q.fearTarget;delete q.flowRetainedBase;q.retained=false;
      q.statuses=q.statuses.filter(t=>t.slot!=='retained');
      for(const [key,action] of Object.entries(s.actionSessions||{}))if(action.actor===q.id)delete s.actionSessions[key];
      if(F.identity(next)==='hostage'){
        E.assign(s,q.id,choice.cover,'帽匠茶会成为人质');q.demonRole=next.id;
        s.hostageSetup={role:next.id,resolved:true,target:q.id,originalRole:choice.cover};
      }else{if(s.hostageSetup?.target===q.id)delete s.hostageSetup;delete q.demonRole;E.assign(s,q.id,next.id,'帽匠茶会');}
      q.hatterFirstRole=q.role;q.hatterFirstRound=s.round;
      s.completed=s.completed.filter(key=>key!==`${q.id}:${q.role}`);
      q.team=team;
    }
    pending.pending=false;F.sync(s);E.log(s,'帽匠茶会全部选择已生效','帽匠茶会');
  }
  const baseNext=E.next;E.next=function(s){if(s.kazaliSetup&&!s.kazaliSetup.resolved&&s.phase==='night')throw Error('请先完成卡扎力初始选爪牙。');if(s.hatterTea?.pending&&s.phase==='night'&&s.hatterTea.round===s.round)throw Error('请先完成帽匠茶会。');if(s.phase==='night'){F.sync(s);s.innkeeperLastNight={round:s.round,players:s.players.filter(p=>p.statuses.some(t=>t.slot==='innkeeper-protect'&&!t.suspended)).map(p=>p.id)};}if(s.phase==='setup'){for(const p of s.players)p.initialEvil=p.team==='evil';const lycan=s.players.find(p=>F.abilityRid(s,p)==='lycanthrope');if(lycan&&!s.players.some(p=>p.statuses.some(t=>t.slot==='lycan-evil'))){const target=s.players.find(p=>p.team==='good'&&p.id!==lycan.id)||lycan;F.mark(s,target.id,'半兽人 · 被当作邪恶',lycan.id,'reminder','permanent','lycan-evil');}}
    if(s.phase==='day'){const levi=s.players.some(p=>(F.abilityRid(s,p)==='leviathan'||F.identity(E.role(s,p.kaidouAbility))==='leviathan')&&F.active(s,p)),mayor=s.players.find(p=>F.abilityRid(s,p)==='mayor'&&F.active(s,p));if(levi&&s.round>=5){s.winner=mayor&&!s.executed?'good':'evil';E.log(s,s.winner==='good'?'第五天无处决，镇长令善良获胜':'第五天结束，利维坦令邪恶获胜','胜负');return;}if(mayor&&E.alive(s)===3&&!s.executed){s.winner=mayor.team;return;}}
    baseNext(s);};
  const baseExecute=E.execute;E.execute=function(s,killed=true){const target=E.player(s,s.block?.id),from=s.block?.from;const levi=s.players.some(p=>(F.abilityRid(s,p)==='leviathan'||F.identity(E.role(s,p.kaidouAbility))==='leviathan')&&F.active(s,p));if(levi&&F.abilityRid(s,E.player(s,from))==='leviathan'&&s.innkeeperLastNight?.round===s.round&&s.innkeeperLastNight.players.includes(target?.id))killed=false;baseExecute(s,killed);if(levi&&s.history.filter(h=>h.type==='处决'&&h.team==='good').length>1)s.winner='evil';const fear=E.player(s,from);if(fear?.fearTarget===target?.id&&F.abilityRid(s,fear)==='fearmonger'&&F.active(s,fear))s.winner=target.team==='good'?'evil':'good';};
  function blocked(s,p,k){if(k==='hostage'&&p.demonRole)return !p.alive||F.has(p,'poison')||F.has(p,'drunk')||F.disabled(s,p);}
  function failedJudge(s,p,c,st,failed){if(failed&&['christmas-assassin','christmas-nightwatchman'].includes(st.outcome)&&c.option==='使用'){if(st.outcome==='christmas-assassin'&&s.round===1)throw Error('刺客首夜不能使用。');if(p.used)throw Error('每局一次能力已经使用。');if(c.targets.length!==1)throw Error('使用能力必须选择一名玩家。');p.used=true;if(st.outcome==='christmas-assassin'&&c.assassinGoonKill===c.targets[0]){const sober={...p,statuses:p.statuses.filter(t=>!(t.slot==='goon'&&t.source===c.assassinGoonKill))};if(F.active(s,sober)&&!F.simulated(s,sober))kill(s,p,c,E.player(s,c.targets[0]),true);}}}
  const baseValidate=E.validate;E.validate=function(input){const s=E.copy(input),h=s.hostageSetup,p=h&&E.player(s,h.target);if(h?.resolved&&h.originalRole&&p&&F.rid(s,p)==='hostage'){p.role=h.originalRole;p.demonRole=h.role;}return baseValidate(s);};
  E.characterType=kind;E.isDemon=demon;
  root.ClockChristmas={perjuryRoles,perjuryPrivate,perjuryNext,definition,beforeConfirm,goonChoice,goonText,goonNotice,afterTargets,refreshInfo,judge:judgeEffect,oldBalloon,tea,teaMembers,kind,demon,board,blocked,failedJudge};
})(typeof window!=='undefined'?window:globalThis);
