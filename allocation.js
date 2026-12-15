(function(root){
  'use strict';
  const E=root.ClockEngine;
  // Conservative editorial allowlist: newcomers never receive complex/evil roles.
  const simple=['washerwoman','librarian','chef','empath','soldier','slayer','ravenkeeper','noble','steward','shugenja','grandmother','chambermaid','clockmaker','artist','seamstress','investigator','monk'];
  const shuffle=a=>{const v=[...a];for(let i=v.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[v[i],v[j]]=[v[j],v[i]];}return v;};
  const initial=()=>({fixed:{},newbies:[],simplePool:[...simple],bag:[],revealed:[],assignments:{},active:false,prepared:false,scope:'script'});
  const config=s=>s.draw||initial();
  const identity=r=>root.ClockEffects?.identity(r)||((root.CLOCK_DATA?.roles||[]).find(x=>x.name===r?.name&&x.team===r?.team)?.id||r?.id);
  const safe=(s,id,d=config(s))=>{const r=E.role(s,id),key=identity(r);return simple.includes(key)&&d.simplePool.includes(key)&&r?.team==='townsfolk';};
  function validate(s){
    const d=s.draw;if(!d)return;
    if(!d||!d.fixed||typeof d.fixed!=='object'||!Array.isArray(d.newbies)||!Array.isArray(d.simplePool)||!Array.isArray(d.bag)||!Array.isArray(d.revealed)||!d.assignments||typeof d.assignments!=='object'||typeof d.active!=='boolean'||typeof d.prepared!=='boolean')throw Error('抽牌存档结构不正确。');
    const ids=new Set(s.players.map(p=>p.id));
    if([...Object.keys(d.fixed),...d.newbies,...d.revealed,...Object.keys(d.assignments)].some(id=>!ids.has(id)))throw Error('抽牌设置引用了不存在的座位。');
    if(d.simplePool.some(id=>!simple.includes(id)))throw Error('新手角色池包含未批准的复杂角色。');
    if(d.newbies.some(id=>d.fixed[id]&&!safe(s,d.fixed[id],d)))throw Error('新手座位的固定角色必须在简单角色池中。');
    if(d.prepared){
      const assigned=Object.values(d.assignments);
      if(assigned.length!==s.players.length||assigned.some(id=>!E.role(s,id))||new Set(assigned).size!==assigned.length)throw Error('抽牌分配不完整或有重复角色。');
      if([...assigned].sort().join('|')!==[...d.bag].sort().join('|'))throw Error('抽牌分配与角色袋不一致。');
      if(Object.entries(d.fixed).some(([pid,id])=>d.assignments[pid]!==id)||d.newbies.some(pid=>!safe(s,d.assignments[pid],d)))throw Error('抽牌结果不符合固定 / 新手设置。');
      if(d.active&&d.revealed.some(pid=>E.player(s,pid).role!==d.assignments[pid]))throw Error('正在抽牌时，已确认身份与角色袋不一致。');
    }else if(d.active)throw Error('尚未准备角色袋，不能进入抽牌。');
  }
  function prepare(s,explicitBag=[]){
    if(s.phase!=='setup')throw Error('请在布置阶段发牌；已开始的游戏请用角色变化工具。');
    const d=E.copy(config(s));d.prepared=false;d.active=false;d.assignments={};d.revealed=[];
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
      bag=[...explicitBag];
    }else{
      const base=E.counts[s.players.length];if(!base)throw Error('建议配比发牌支持 5–15 人；16–30 人请手动选择完整角色袋（角色和旅行者仍可手动布置）。');
      const selected={};
      const pick=(team,count)=>{
        const forced=fixed.filter(id=>available.get(id).team===team);
        if(forced.length>count)throw Error('固定角色超出 '+team+' 的配比，请调整设置或手动选角色袋。');
        const rest=shuffle(roles.filter(r=>r.team===team&&!fixed.includes(r.id)).map(r=>r.id));
        if(team==='townsfolk'){
          const need=d.newbies.filter(pid=>!d.fixed[pid]).length;
          const easy=rest.filter(id=>safe(s,id,d));
          if(need>count-forced.length||easy.length<need)throw Error('简单镇民数量不足以覆盖新手座位，请减少新手、扩大简单角色池或更换剧本。');
          selected[team]=[...forced,...easy.slice(0,need)];
          selected[team].push(...shuffle(rest.filter(id=>!selected[team].includes(id))).slice(0,count-selected[team].length));
        }else selected[team]=[...forced,...rest.slice(0,count-forced.length)];
        if(selected[team].length!==count)throw Error('剧本角色数量不足，请更换剧本或手动选角色袋。');
      };
      pick('minion',base[2]);pick('demon',base[3]);const c=[...base];
      if(selected.minion.some(id=>identity(available.get(id))==='baron')){c[0]-=2;c[1]+=2;}
      if(selected.demon.some(id=>identity(available.get(id))==='fanggu')){c[0]--;c[1]++;}
      if(selected.demon.some(id=>identity(available.get(id))==='vigormortis')&&c[1]>0){c[0]++;c[1]--;}
      pick('townsfolk',c[0]);pick('outsider',c[1]);bag=Object.values(selected).flat();
    }
    let remaining=shuffle(bag.filter(id=>!fixed.includes(id)));
    for(const [pid,id] of Object.entries(d.fixed))if(id)d.assignments[pid]=id;
    for(const pid of shuffle(d.newbies.filter(pid=>!d.assignments[pid]))){
      const id=remaining.find(id=>safe(s,id,d));if(!id)throw Error('角色袋中简单角色不足，无法给所有新手分配。');
      d.assignments[pid]=id;remaining=remaining.filter(x=>x!==id);
    }
    for(const p of shuffle(s.players.filter(p=>!d.assignments[p.id])))d.assignments[p.id]=remaining.pop();
    d.bag=bag;d.prepared=true;s.draw=d;validate(s);
    E.log(s,'角色袋准备完成','设置','固定座位、新手限制已检查；其他座位随机分配。角色引起的额外设置变化由说书人核对。');
    return d;
  }
  function reveal(s,pid,card){
    validate(s);const d=s.draw;
    if(!d?.prepared||!E.player(s,pid))throw Error('请先准备角色袋并选择座位。');
    if(!Number.isInteger(card)||card<0||card>=s.players.length)throw Error('请选择有效的牌。');
    return E.role(s,d.assignments[pid]);
  }
  function confirm(s,pid,card){
    const r=reveal(s,pid,card),d=s.draw;if(d.revealed.includes(pid))throw Error('这个座位已确认抽牌。');
    E.assign(s,pid,r.id,'线下抽牌');d.revealed.push(pid);
    if(r.id==='drunk'){
      const shown=shuffle(E.getRoles(s).filter(x=>x.edition===s.script&&x.team==='townsfolk'&&!d.bag.includes(x.id)))[0];
      if(shown)E.player(s,pid).shownRole=shown.id;
    }
    return r;
  }
  root.ClockAllocation={simple,shuffle,initial,config,safe,identity,validate,prepare,reveal,confirm};
})(typeof window!=='undefined'?window:globalThis);
