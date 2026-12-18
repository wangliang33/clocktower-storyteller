(function(root){
  'use strict';
  const E=root.ClockEngine;
  // Conservative editorial allowlist: newcomers never receive complex/evil roles.
  const simple=['washerwoman','librarian','chef','empath','soldier','slayer','ravenkeeper','noble','steward','shugenja','grandmother','chambermaid','clockmaker','artist','seamstress','investigator','monk'];
  const shuffle=a=>E.shuffle(a);
  const initial=()=>({fixed:{},newbies:[],simplePool:[...simple],counts:null,covers:{},bag:[],revealed:[],usedCards:[],pending:null,assignments:{},active:false,prepared:false,scope:'script'});
  const usedCards=s=>s.draw.usedCards||s.draw.revealed.map((_,i)=>i);
  const availableCards=s=>Array.from({length:s.players.length},(_,i)=>i).filter(i=>!usedCards(s).includes(i));
  const config=s=>s.draw||initial();
  const identity=r=>root.ClockEffects?.identity(r)||((root.CLOCK_DATA?.roles||[]).find(x=>x.name===r?.name&&x.team===r?.team)?.id||r?.id);
  const safe=(s,id,d=config(s))=>{const r=E.role(s,id),key=identity(r);return simple.includes(key)&&d.simplePool.includes(key)&&r?.team==='townsfolk';};
  function recognition(s,r){
    if(!r||!['townsfolk','outsider','minion','demon'].includes(r.team))return null;
    if(r.name==='人质先生')return {teams:['townsfolk'],placement:'out',replacement:true,text:'抽牌时先分配一张镇民牌；首夜再由爪牙选择善良玩家成为人质。'};
    const ability=String(r.ability||''),match=ability.match(/(?:^|[。！？.!?])\s*你(?:以为|认为)(?:你|自己)?(?:是|为|拥有)([^。！？.!?]+)/)||ability.match(/(?:^|[.!?])\s*you think you are ([^.!?]+)/i);
    const hidden=/你不知道你是|you (?:do not|don't) know you are/i.test(ability),text=match?.[1]?.split(/[，,；;]|\bbut\b/i)[0];
    if(!text&&!hidden)return null;
    if(!text)return {teams:[],placement:'any',manual:true,text:'此角色隐藏真实身份；请根据下方原始规则手动指定抽牌时展示的身份。'};
    const teams=[];if(/镇民|townsfolk/i.test(text))teams.push('townsfolk');if(/外来者|outsider/i.test(text))teams.push('outsider');if(/爪牙|minion/i.test(text))teams.push('minion');if(/恶魔|demon/i.test(text))teams.push('demon');
    if(!teams.length&&/善良|good character/i.test(text))teams.push('townsfolk','outsider');
    const named=teams.length?[]:E.getRoles(s).filter(x=>x.id!==r.id&&x.name&&text.includes(x.name)).map(x=>x.id);
    const placement=/不在场|非在场|not.in.play/i.test(text)?'out':/在场|in.play/i.test(text)?'in':identity(r)==='drunk'||identity(r)==='marionette'?'out':'any';
    return {teams,named,placement,outside:/剧本外/.test(text),manual:!teams.length&&!named.length,text:'抽牌展示：'+text+'。'};
  }
  function coverCandidates(s,id,d=config(s)){
    const r=E.role(s,id),spec=recognition(s,r);if(!spec)return [];
    const reserved=Object.entries(d.covers||{}).filter(([key])=>key!==id&&recognition(s,E.role(s,key))?.placement==='out').map(([,value])=>value);
    return E.getRoles(s).filter(x=>x.id!==id&&['townsfolk','outsider','minion','demon'].includes(x.team)&&(spec.outside?!E.inScript(s,x):d.scope==='all'||E.inScript(s,x))&&(!spec.teams.length||spec.teams.includes(x.team))&&(!spec.named?.length||spec.named.includes(x.id))&&(spec.placement==='in'?d.bag.includes(x.id):spec.placement==='out'?!d.bag.includes(x.id)&&!reserved.includes(x.id):true));
  }
  function prepareCovers(s,d){
    const old=d.covers||{};d.covers={};
    for(const id of d.bag){const spec=recognition(s,E.role(s,id));if(!spec)continue;const candidates=coverCandidates(s,id,d),saved=old[id]||((d.pending?.role===id)?d.pending.shownRole:'')||s.players.find(p=>d.revealed.includes(p.id)&&d.assignments[p.id]===id)?.shownRole;
      if(saved&&candidates.some(r=>r.id===saved))d.covers[id]=saved;
      else if(spec.manual)d.covers[id]='';
      else{if(!candidates.length)throw Error(`${E.role(s,id).name}没有符合规则的认知身份，请调整角色袋或角色来源。`);d.covers[id]=candidates[E.randomInt(candidates.length)].id;}
    }
  }
  function ready(s){const d=config(s);if(!d.prepared)throw Error('请先准备角色袋。');if(!d.covers||d.bag.some(id=>recognition(s,E.role(s,id))&&!Object.hasOwn(d.covers,id)))prepareCovers(s,d);for(const id of d.bag){if(!recognition(s,E.role(s,id)))continue;if(!d.covers[id]||!coverCandidates(s,id,d).some(r=>r.id===d.covers[id]))throw Error(`请先完成${E.role(s,id).name}的抽牌前认知身份准备。`);}validate(s);return true;}
  function setCover(s,id,value){const d=config(s);if(d.revealed.length||d.pending||d.active)throw Error('玩家开始抽牌后不能修改认知准备；请先重新发牌。');if(!d.bag.includes(id)||!coverCandidates(s,id,d).some(r=>r.id===value))throw Error('此认知身份不符合角色原始规则。');d.covers||={};d.covers[id]=value;validate(s);}
  function validate(s){
    const d=s.draw;if(!d)return;
    if(!d||!d.fixed||typeof d.fixed!=='object'||!Array.isArray(d.newbies)||!Array.isArray(d.simplePool)||!Array.isArray(d.bag)||!Array.isArray(d.revealed)||!d.assignments||typeof d.assignments!=='object'||typeof d.active!=='boolean'||typeof d.prepared!=='boolean')throw Error('抽牌存档结构不正确。');
    if(d.counts!=null&&(!Array.isArray(d.counts)||d.counts.length!==4||d.counts.some(n=>!Number.isInteger(n)||n<0||n>30)||d.counts.reduce((a,b)=>a+b,0)!==s.players.length||d.counts[3]<1))throw Error('手动配比需填写四类角色人数，合计等于总人数，且至少有一名恶魔。');
    const ids=new Set(s.players.map(p=>p.id));
    if([...Object.keys(d.fixed),...d.newbies,...d.revealed,...Object.keys(d.assignments)].some(id=>!ids.has(id)))throw Error('抽牌设置引用了不存在的座位。');
    if(d.simplePool.some(id=>!simple.includes(id)))throw Error('新手角色池包含未批准的复杂角色。');
    if(d.newbies.some(id=>d.fixed[id]&&!safe(s,d.fixed[id],d)))throw Error('新手座位的固定角色必须在简单角色池中。');
    if(d.covers!=null&&(typeof d.covers!=='object'||Array.isArray(d.covers)||Object.entries(d.covers).some(([id,value])=>!d.bag.includes(id)||typeof value!=='string'||value&&!coverCandidates(s,id,d).some(r=>r.id===value))))throw Error('抽牌前认知身份准备不正确。');
    if(d.prepared){
      const used=usedCards(s);
      if(!Array.isArray(used)||used.length!==d.revealed.length||new Set(d.revealed).size!==d.revealed.length||new Set(used).size!==used.length||used.some(i=>!Number.isInteger(i)||i<0||i>=s.players.length))throw Error('抽牌剩余牌数不正确。');
      if(d.pending&&(!ids.has(d.pending.pid)||d.revealed.includes(d.pending.pid)||!availableCards(s).includes(d.pending.card)||d.assignments[d.pending.pid]!==d.pending.role))throw Error('待确认的抽牌记录不正确。');
      if(d.pending&&d.covers&&d.pending.shownRole!==(d.covers[d.pending.role]||''))throw Error('待确认的认知身份与抽牌前准备不一致。');
      const assigned=Object.values(d.assignments);
      if(assigned.length!==s.players.length||assigned.some(id=>!E.role(s,id))||new Set(assigned).size!==assigned.length)throw Error('抽牌分配不完整或有重复角色。');
      if([...assigned].sort().join('|')!==[...d.bag].sort().join('|'))throw Error('抽牌分配与角色袋不一致。');
      if(Object.entries(d.fixed).some(([pid,id])=>d.assignments[pid]!==id)||d.newbies.some(pid=>!safe(s,d.assignments[pid],d)))throw Error('抽牌结果不符合固定 / 新手设置。');
      if(d.active&&d.revealed.some(pid=>{const actual=d.assignments[pid],p=E.player(s,pid);return p.role!==actual&&!(recognition(s,E.role(s,actual))?.replacement&&p.role===d.covers?.[actual]);}))throw Error('正在抽牌时，已确认身份与角色袋不一致。');
    }else if(d.active)throw Error('尚未准备角色袋，不能进入抽牌。');
  }
  function prepare(s,explicitBag=[]){
    if(s.phase!=='setup')throw Error('请在布置阶段发牌；已开始的游戏请用角色变化工具。');
    const d=E.copy(config(s));d.prepared=false;d.active=false;d.assignments={};d.revealed=[];d.usedCards=[];d.pending=null;
    const check={...s,draw:d};validate(check);
    const roles=E.getRoles(s).filter(r=>(d.scope==='all'||E.inScript(s,r))&&['townsfolk','outsider','minion','demon','traveler'].includes(r.team));
    const available=new Map(roles.map(r=>[r.id,r]));
    for(const [pid,id] of Object.entries(d.fixed))if(id&&!available.has(id))throw Error(`${E.player(s,pid).name} 的固定角色不在当前剧本，请先更换剧本或角色。`);
    const fixed=Object.values(d.fixed).filter(Boolean);
    if(new Set(fixed).size!==fixed.length)throw Error('两个固定座位不能使用同一个角色。');
    let bag;
    if(explicitBag.length){
      if(explicitBag.length!==s.players.length||new Set(explicitBag).size!==explicitBag.length)throw Error('角色袋必须每人一个角色，且不能重复。');
      if(explicitBag.some(id=>!available.has(id)))throw Error('角色袋包含当前剧本之外的角色。');
      if(fixed.some(id=>!explicitBag.includes(id)))throw Error('角色袋缺少固定座位的角色。');
      if(d.counts&&['townsfolk','outsider','minion','demon'].some((team,i)=>explicitBag.filter(id=>available.get(id).team===team).length!==d.counts[i]))throw Error('角色袋与手动配比不一致，请调整勾选角色或修改人数。');
      bag=[...explicitBag];
    }else{
      const base=d.counts||E.counts[s.players.length];if(!base)throw Error('默认配比支持 5–15 人；16–30 人请填写手动配比，或手动选择含旅行者的完整角色袋。');
      const selected={};
      const pick=(team,count)=>{
        const forced=fixed.filter(id=>available.get(id).team===team);
        const name={townsfolk:'镇民',outsider:'外来者',minion:'爪牙',demon:'恶魔'}[team];
        if(forced.length>count)throw Error(`固定${name}超过 ${count} 人配比，请调整设置。`);
        const rest=shuffle(roles.filter(r=>r.team===team&&!fixed.includes(r.id)).map(r=>r.id));
        if(team==='townsfolk'){
          const need=d.newbies.filter(pid=>!d.fixed[pid]).length;
          const easy=rest.filter(id=>safe(s,id,d));
          if(need>count-forced.length||easy.length<need)throw Error('简单镇民数量不足以覆盖新手座位，请减少新手、扩大简单角色池或更换剧本。');
          selected[team]=[...forced,...easy.slice(0,need)];
          selected[team].push(...shuffle(rest.filter(id=>!selected[team].includes(id))).slice(0,count-selected[team].length));
        }else selected[team]=[...forced,...rest.slice(0,count-forced.length)];
        if(selected[team].length!==count)throw Error(`本剧本${name}不足：需要 ${count} 个，只有 ${roles.filter(r=>r.team===team).length} 个，请调整人数或角色来源。`);
      };
      pick('minion',base[2]);pick('demon',base[3]);const c=[...base];
      if(!d.counts){
        if(selected.minion.some(id=>identity(available.get(id))==='baron')){c[0]-=2;c[1]+=2;}
        if(selected.demon.some(id=>identity(available.get(id))==='fanggu')){c[0]--;c[1]++;}
        if(selected.demon.some(id=>identity(available.get(id))==='vigormortis')&&c[1]>0){c[0]++;c[1]--;}
      }
      pick('townsfolk',c[0]);
      if(!d.counts&&selected.townsfolk.some(id=>identity(available.get(id))==='balloonist'&&/直到/.test(available.get(id).ability))){c[0]--;c[1]++;const removable=selected.townsfolk.filter(id=>!fixed.includes(id)&&identity(available.get(id))!=='balloonist'&&!safe(s,id,d));const drop=removable[0]||selected.townsfolk.find(id=>!fixed.includes(id)&&identity(available.get(id))!=='balloonist');if(!drop)throw Error('气球驾驶员增加外来者，需要减少一名非固定镇民。');selected.townsfolk=selected.townsfolk.filter(id=>id!==drop);}
      pick('outsider',c[1]);bag=Object.values(selected).flat();
    }
    const kazali=bag.some(id=>identity(available.get(id))==='kazali');
    if(kazali){const minions=bag.filter(id=>available.get(id).team==='minion');if(minions.some(id=>fixed.includes(id)))throw Error('卡扎力开局不能固定爪牙座位，首夜由恶魔指定。');const replacements=shuffle(roles.filter(r=>r.team==='townsfolk'&&!bag.includes(r.id)).map(r=>r.id));if(replacements.length<minions.length)throw Error('卡扎力初始替代镇民不足，请调整角色袋。');bag=bag.map(id=>minions.includes(id)?replacements.shift():id);d.kazaliCount=E.counts[s.players.length]?.[2]||minions.length;}
    else delete d.kazaliCount;
    let remaining=shuffle(bag.filter(id=>!fixed.includes(id)));
    for(const [pid,id] of Object.entries(d.fixed))if(id)d.assignments[pid]=id;
    for(const pid of shuffle(d.newbies.filter(pid=>!d.assignments[pid]))){
      const id=remaining.find(id=>safe(s,id,d));if(!id)throw Error('角色袋中简单角色不足，无法给所有新手分配。');
      d.assignments[pid]=id;remaining=remaining.filter(x=>x!==id);
    }
    for(const p of shuffle(s.players.filter(p=>!d.assignments[p.id])))d.assignments[p.id]=remaining.pop();
    d.bag=bag;prepareCovers(s,d);d.prepared=true;s.draw=d;validate(s);
    E.log(s,'角色袋准备完成','设置','固定座位、新手限制已检查；其他座位随机分配。角色引起的额外设置变化由说书人核对。');
    return d;
  }
  function pick(s,pid,card){
    ready(s);const d=s.draw,p=E.player(s,pid);
    if(!d?.prepared||!p)throw Error('请先准备角色袋并选择座位。');
    if(d.revealed.includes(pid))throw Error('这个座位已确认抽牌。');
    if(!availableCards(s).includes(card))throw Error('这张牌已经被抽走，请选择剩余的牌。');
    if(d.pending)throw Error('角色已锁定，请先确认当前牌，不可重新选择。');
    const others=s.players.filter(x=>x.id!==pid&&!d.revealed.includes(x.id));
    const pool=d.bag.filter(id=>!d.revealed.some(pid=>d.assignments[pid]===id));
    const reserved=others.map(x=>d.fixed[x.id]).filter(Boolean);
    const newcomers=others.filter(x=>d.newbies.includes(x.id)&&!d.fixed[x.id]);
    const candidates=d.fixed[pid]?[d.fixed[pid]]:pool.filter(id=>!reserved.includes(id)&&(!d.newbies.includes(pid)||safe(s,id,d))&&pool.filter(x=>x!==id&&!reserved.includes(x)&&safe(s,x,d)).length>=newcomers.length);
    if(!candidates.length)throw Error('没有满足固定和新手设置的剩余角色。');
    const chosen=candidates[E.randomInt(candidates.length)];d.assignments[pid]=chosen;
    let rest=shuffle(pool.filter(id=>id!==chosen&&!reserved.includes(id)));
    for(const x of others)if(d.fixed[x.id])d.assignments[x.id]=d.fixed[x.id];
    for(const x of shuffle(newcomers)){const role=rest.find(id=>safe(s,id,d));d.assignments[x.id]=role;rest=rest.filter(id=>id!==role);}
    for(const x of shuffle(others.filter(x=>!d.fixed[x.id]&&!d.newbies.includes(x.id))))d.assignments[x.id]=rest.pop();
    const shown=d.covers[chosen]||'';
    d.pending={pid,card,role:chosen,shownRole:shown||''};validate(s);return E.role(s,chosen);
  }
  function reveal(s,pid,card){
    validate(s);const d=s.draw;
    if(!d?.prepared||!E.player(s,pid))throw Error('请先准备角色袋并选择座位。');
    if(!Number.isInteger(card)||card<0||card>=s.players.length)throw Error('请选择有效的牌。');
    return E.role(s,d.assignments[pid]);
  }
  function confirm(s,pid,card){
    ready(s);const d=s.draw;if(d?.revealed.includes(pid))throw Error('这个座位已确认抽牌。');
    if(!availableCards(s).includes(card))throw Error('这张牌已经被抽走，请选择剩余的牌。');
    if(d.pending&&(d.pending.pid!==pid||d.pending.card!==card))throw Error('请确认刚才选中的牌。');
    const r=reveal(s,pid,card),shown=d.pending?.shownRole||d.covers[r.id],spec=recognition(s,r);
    d.usedCards=[...usedCards(s),card];E.assign(s,pid,spec?.replacement?shown:r.id,'线下抽牌');d.revealed.push(pid);d.pending=null;
    if(identity(r)==='kazali'&&d.kazaliCount)s.kazaliSetup={actor:pid,count:d.kazaliCount,selected:[],roles:[],resolved:false};
    if(spec?.replacement)s.hostageSetup={role:r.id,placeholder:pid,initialRole:shown,resolved:false};
    else if(shown)E.player(s,pid).shownRole=shown;
    return r;
  }
  root.ClockAllocation={simple,shuffle,initial,config,safe,identity,recognition,coverCandidates,ready,setCover,validate,prepare,pick,reveal,confirm,usedCards,availableCards};
})(typeof window!=='undefined'?window:globalThis);
