(function(root){
  'use strict';
  const E=root.ClockEngine,F=root.ClockEffects,$=s=>document.querySelector(s),B=()=>root.ClockBridge;
  let actor='',draft=null,preparing=false;
  const esc=x=>B().esc(x);
  const btn=(a,text,attrs='',cls='')=>`<button type="button" data-action="${a}" ${attrs} class="${cls}">${text}</button>`;
  const seat=(s,p)=>`${s.players.indexOf(p)+1}号 · ${esc(p.name)}`;
  function show(title,body,footer=''){
    B().closeModal();$('#overlay-root').innerHTML=B().modal(title,body,footer,true);
    $('#overlay-root button, #overlay-root select')?.focus();
  }
  function error(text){const node=$('#effect-error');if(node)node.textContent=text;else B().toast(text);}
  function choices(s,selected='',filter=()=>true){return '<option value="">请选择</option>'+s.players.filter(filter).map(p=>`<option value="${esc(p.id)}" ${selected===p.id?'selected':''}>${seat(s,p)}${p.alive?'':'（死亡）'}</option>`).join('');}
  function open(id,prepare=false){
    const s=B().state();actor=id;preparing=prepare;
    if(F.rid(s,E.player(s,id))==='amnesiac'&&!E.player(s,id).shownRole){B().closeModal();B().ui().tab='player';B().ui().selected=id;B().render();document.querySelector(`[data-action="flow-open"][data-id="${id}"]`)?.click();return;}
    const saved=s.preparations?.[id],p=E.player(s,id);
    draft=saved&&saved.roleId===p?.role?E.copy(saved):F.suggest(s,id);
    if(!saved||saved.auto){if(saved&&F.impaired(s,p))draft.result=F.displayInfo(s,id,draft)||draft.result;draft.autoResult=draft.result;}
    draft.result||='';draft.targets||=[];renderForm();
  }
  function collect(){
    if(!draft)return;
    draft.targets=[...document.querySelectorAll('[data-effect-target]:checked')].map(x=>x.dataset.effectTarget);
    draft.secondary=$('#effect-secondary')?.value||'';draft.role=$('#effect-role')?.value||'';
    draft.result=$('#effect-result')?.value||'';draft.override=$('#effect-override')?.checked||false;
    draft.mode=$('#effect-zero')?.checked?'zero':'normal';
    draft.kind=$('#effect-kind')?.value||'';draft.text=$('#effect-text')?.value||'';draft.expiry=$('#effect-expiry')?.value||'manual';
  }
  function renderForm(){
    const s=B().state(),p=E.player(s,actor),r=F.spec(s,actor),type=F.abilityRid(s,p);
    if(!p)return;
    const role=E.role(s,p.role),saved=s.preparations?.[actor];
    let secondaryFilter=()=>true;
    if(type==='widow')secondaryFilter=x=>x.team==='good';
    if(type==='sailor')secondaryFilter=x=>[actor,...draft.targets].includes(x.id);
    if(type==='innkeeper')secondaryFilter=x=>draft.targets.includes(x.id);
    const completed=s.roleActions?.filter(x=>x.source===actor&&x.role===type)||[];
    const body=`<div class="effect-intro"><h3>${seat(s,p)} · ${esc(role?.name)}</h3><p>${esc(r.help)}</p><p class="tiny muted">${esc(F.infoWarning(s,actor))}</p></div>
      ${F.impaired(s,p)?'<div class="callout warn gap">行动者中毒 / 醉酒。可记录模拟选择；正式执行不会新增真实能力效果。</div>':''}
      ${r.generic?`<details class="gap" open><summary>原始角色行动说明</summary><p>${esc(s.round<=1?role?.firstNightReminder:role?.otherNightReminder)}</p><p>${esc(role?.guide||'依照角色能力处理，记录目标、提醒和展示信息。')}</p></details>`:''}
      ${r.count!==0?`<fieldset class="effect-targets gap"><legend>${r.count===null?'选择目标（数量由角色规则决定）':`选择 ${r.count} 名目标`}</legend>${s.players.map(x=>`<label><input type="checkbox" data-effect-target="${esc(x.id)}" ${draft.targets.includes(x.id)?'checked':''}>${seat(s,x)} <small>${esc(E.role(s,x.role)?.name||'待分配')} · ${x.team==='good'?'善良':'邪恶'}${x.alive?'':' · 死亡'}</small></label>`).join('')}</fieldset>`:''}
      ${r.zero?`<label class="effect-check gap"><input type="checkbox" id="effect-zero" ${draft.mode==='zero'?'checked':''}>展示“没有外来者”（目标留空）</label>`:''}
      ${r.secondary?`<label class="field gap">联动步骤 · ${esc(r.secondary)}<select id="effect-secondary">${choices(s,draft.secondary,secondaryFilter)}</select></label><p class="tiny muted">${type==='widow'?'毒与知情者是两个独立选择；同一名善良玩家可兼任两者。':'先勾选目标，再选择联动玩家。'}</p>`:''}
      ${r.role?`<label class="field gap">选择角色<select id="effect-role"><option value="">请选择角色</option>${E.getRoles(s).filter(x=>!r.roleTeam||x.team===r.roleTeam).map(x=>`<option value="${esc(x.id)}" ${draft.role===x.id?'selected':''}>${esc(x.name)} · ${esc(x.id)}</option>`).join('')}</select></label>`:''}
      ${r.generic?`<div class="effect-controls gap"><label class="field">要联动的标记<select id="effect-kind"><option value="">仅记录，不加状态</option>${Object.entries(F.kinds).map(([k,v])=>`<option value="${k}" ${draft.kind===k?'selected':''}>${v}</option>`).join('')}</select></label><label class="field">持续时间<select id="effect-expiry"><option value="manual">手动清除</option><option value="next-night">下次入夜</option><option value="next-day">下次天亮</option></select></label></div><label class="field">标记文本<input id="effect-text" maxlength="80" value="${esc(draft.text||'')}"></label>`:''}
      <label class="field gap">${r.information?'展示给玩家的信息':'行动结果 / 说书人说明'}<textarea id="effect-result" maxlength="2000" placeholder="记录本次展示的信息或选择依据">${esc(draft.result)}</textarea></label>
      ${r.information?'<label class="effect-check gap"><input type="checkbox" id="effect-override" '+(draft.override?'checked':'')+'>说书人特殊裁定 / 错误识别（允许与真实阵营不一致，并保留记录）</label>':''}
      <div id="effect-error" class="effect-error" role="alert"></div>
      ${saved?`<p class="tiny muted gap">已有准备：${esc(saved.phase)}${saved.done?' · 已执行':''}。重新保存只更新准备信息。</p>`:''}
      ${completed.length?`<details class="gap"><summary>此前联动记录 · ${completed.length} 次</summary>${completed.slice(-5).map(x=>`<p>${esc(x.phase)} · ${esc(F.names(s,x.targets))}<br>${esc(x.result)}${x.blocked?'（失效，仅模拟）':''}</p>`).join('')}</details>`:''}`;
    show((preparing?'提前准备 · ':'角色联动 · ')+r.title,body,
      btn('close-modal','取消')+btn('effect-suggest','重新生成建议')+btn('effect-cue','只展示信息')+btn('effect-save','保存准备')+(!preparing?btn('effect-apply','确认选择并执行','','primary'):''));
  }
  function prep(){
    const s=B().state();
    const relevant=s.players.filter(p=>{const r=F.spec(s,p.id);return r.first||r.setup||['widow','amnesiac'].includes(F.rid(s,p));});
    const bluffNames=(s.bluffs||[]).map(id=>E.role(s,id)?.name||id).join('、');
    show('首夜准备与本桌建议',`<section class="prep-advice"><h3>恶魔伪装 · 首夜提前准备</h3><p>${esc(bluffNames||'尚未准备')}</p><p class="tiny muted">${s.players.filter(p=>E.role(s,p.role)?.team!=='traveler').length<7?'5–6 人局通常没有恶魔首夜信息，请按剧本特殊规则处理。':s.players.some(p=>!p.role)?'发牌完成后，自动选择三个本剧本未在场的善良角色。':s.bluffs.length<3?'可用伪装不足三个或已手动取消，请核对并补选。':'已准备好；首夜恶魔互认时展示，可手动调整。'}</p>${btn('bluffs','调整恶魔伪装','','small')}</section>`+`<p class="muted">信息先准备，叫醒玩家时再确认。可预选的设置能力，需点击“执行联动”才生效。</p><div class="prep-list gap">${relevant.map(p=>{const c=s.preparations?.[p.id];return `<article><div><strong>${seat(s,p)} · ${esc(E.role(s,p.role)?.name)}</strong><p>${c?esc(c.result||F.names(s,c.targets)):'尚未准备'}</p><small>${c?(c.done?'已执行':'准备完毕，待执行'):'可生成建议并修改'}</small></div><div>${btn('effect-open','准备信息',`data-id="${esc(p.id)}" data-prepare="true"`,'small')}${btn('effect-open','执行联动',`data-id="${esc(p.id)}"`,'small')}</div></article>`;}).join('')||'<p>当前没有需要首夜预选的内置角色。其他角色可从座位侧栏进入手动能力引导。</p>'}</div><section class="prep-advice gap"><h3>本桌节奏与玩法建议</h3><ul>${F.recommendations(s).map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="tiny muted">建议帮助制造可推理的故事；能力效果与特殊互动仍按剧本规则裁定。</p></section>`,btn('close-modal','返回魔典'));
  }
  function overview(){
    const s=B().state();show('全桌状态 · 按来源管理',`<div class="effect-legend"><span class="effect-chip poison">中毒</span><span class="effect-chip drunk">醉酒</span><span class="effect-chip protect">保护</span><span class="effect-chip info">信息</span></div><p class="tiny muted">圆桌用颜色和短标签提示，完整来源与持续时间显示在此。暂停的标记不算当前有效状态。</p><div class="effect-overview">${s.players.map(p=>`<article><h3>${seat(s,p)} · ${esc(E.role(s,p.role)?.name||'待分配')}</h3>${p.statuses.map(t=>`<div class="effect-line"><div><span class="effect-chip ${F.statusKind(t)} ${t.suspended?'suspended':''}">${esc(t.text)}${t.suspended?' · 暂停':''}</span><p class="tiny muted">${t.source?'来源：'+esc(F.names(s,[t.source])):'手动标记'}${t.sourceRole?' · '+esc(E.role(s,t.sourceRole)?.name||t.sourceRole):''}<br>${t.untilRound!==undefined?`第 ${t.untilRound} 夜清除`:t.expiry==='next-night'?'下次入夜清除':t.expiry==='next-day'?'下次天亮清除':t.life==='source'?'随来源能力持续':t.life==='permanent'?'持续生效（可手动更正）':'手动清除'}</p></div>${btn('effect-remove','删除',`data-player="${esc(p.id)}" data-token="${esc(t.id)}"`,'small')}</div>`).join('')||'<p class="tiny muted">无状态</p>'}${btn('effect-open','角色联动',`data-id="${esc(p.id)}"`,'small')}</article>`).join('')}</div>`,btn('close-modal','返回魔典'));
  }
  function knower(id){
    const s=B().state();actor=id;show('寡妇 · 重新选择善良知情者',`<p>原知情者变为邪恶后，重新选择一名善良玩家；死亡善良玩家也可。不会重选中毒目标。</p><label class="field gap">新的知情者<select id="effect-knower">${choices(s,'',p=>p.team==='good')}</select></label><div id="effect-error" role="alert" class="effect-error"></div>`,btn('close-modal','取消')+btn('effect-knower-save','确认知情者','','primary'));
  }
  function enhance(){
    const b=B();if(!b||b.ui().public||b.state().draw?.active)return;
    const s=b.state();
    document.querySelectorAll('.seat[data-id]').forEach(node=>{
      const p=E.player(s,node.dataset.id);if(!p)return;
      const active=p.statuses.filter(t=>!t.suspended),types=[...new Set(active.map(F.statusKind))];
      types.forEach(k=>node.classList.add('effect-'+k));
      const flags=node.querySelector('.seat-flags');if(flags){flags.innerHTML=types.slice(0,2).map(k=>`<span class="effect-chip ${k}">${k==='info'&&active.some(t=>t.slot==='widow-knower')?'知情':F.kinds[k]}</span>`).join('')+(active.length>2?`<b>+${active.length-2}</b>`:'')+(s.preparations?.[p.id]&&!s.preparations[p.id].done?'<b>预备</b>':'')+(p.note?'<b>笔记</b>':'');}
      node.setAttribute('title',active.map(t=>`${t.text}${t.source?' · '+F.names(s,[t.source]):''}`).join('\n'));
      node.setAttribute('aria-label',node.getAttribute('aria-label')+(types.length?'；'+types.map(k=>F.kinds[k]).join('、'):''));
    });
    $('.board-heading')?.insertAdjacentHTML('afterend',`<div class="effect-board-tools"><div class="effect-legend"><span class="effect-chip poison">中毒</span><span class="effect-chip drunk">醉酒</span><span class="effect-chip protect">保护</span></div><div>${btn('effect-overview','全桌状态','','small')}${btn('effect-prep','首夜准备 / 本桌建议','','small')}</div></div>${(s.effectAlerts||[]).length?`<div class="effect-alerts">${s.effectAlerts.map(a=>`<div><span>${esc(a.text)}</span>${btn('effect-knower','选择知情者',`data-id="${esc(a.source)}"`,'small')}</div>`).join('')}</div>`:''}`);
    if(s.phase==='setup'&&Object.keys(s.preparations||{}).length)$('.effect-board-tools')?.insertAdjacentHTML('afterend',`<details class="gap"><summary>发牌完成 · 已自动准备首夜信息（可修改）</summary>${s.players.filter(p=>s.preparations?.[p.id]).map(p=>`<p class="tiny">${seat(s,p)} · ${esc(E.role(s,p.role)?.name)}：${esc(s.preparations[p.id].result||'需核对角色信息')}${btn(F.rid(s,p)==='amnesiac'?'flow-open':'effect-open','修改',`data-id="${esc(p.id)}" data-prepare="true"`,'small')}</p>`).join('')}</details>`);
    const target=b.ui().tab==='player'?b.ui().selected:b.currentNight()?.pid;
    if(b.ui().tab==='player')document.querySelectorAll('.status-entry').forEach((node,i)=>{const t=E.player(s,b.ui().selected)?.statuses[i];if(!t)return;const small=node.querySelector('small');if(small)small.textContent=(t.suspended?'已暂停 · ':'')+(t.source?'来源：'+F.names(s,[t.source])+' · ':'')+(t.untilRound!==undefined?`第 ${t.untilRound} 夜清除`:t.life==='source'?'随来源能力持续':t.expiry==='next-night'?'下次入夜清除':t.expiry==='next-day'?'下次天亮清除':t.life==='permanent'?'持续生效（可手动更正）':'手动清除');});
    if(target&&$('.panel'))$('.panel').insertAdjacentHTML('afterbegin',`<div class="effect-panel-tools">${btn('effect-open','角色联动 / 预选技能',`data-id="${esc(target)}"`,'small')}${s.preparations?.[target]?btn('effect-open','查看准备信息',`data-id="${esc(target)}" data-prepare="true"`,'small'):''}</div>`);
  }
  document.addEventListener('change',event=>{
    if(event.target.matches('[data-effect-target],#effect-role,#effect-zero')){collect();if(draft.mode==='zero'){draft.targets=[];document.querySelectorAll('[data-effect-target]').forEach(n=>n.checked=false);draft.role='';}const text=F.displayInfo(B().state(),actor,draft);if(text&&!draft.manualResult&&(!draft.result||draft.result===draft.autoResult)){draft.result=text;draft.autoResult=text;if($('#effect-result'))$('#effect-result').value=text;}}
    if(event.target.matches('[data-effect-target]')){collect();const value=draft.secondary;const s=B().state(),type=F.rid(s,E.player(s,actor)),el=$('#effect-secondary');if(el&&['sailor','innkeeper'].includes(type)){el.innerHTML=choices(s,value,x=>(type==='sailor'?[actor,...draft.targets]:draft.targets).includes(x.id));}}
  });
  document.addEventListener('click',event=>{
    const node=event.target.closest('[data-action]');if(!node)return;const a=node.dataset.action;
    if(!a.startsWith('effect-'))return;
    const s=B().state();if(B().ui().public||s.draw?.active)return;
    try{
      if(a==='effect-open')open(node.dataset.id,node.dataset.prepare==='true');
      if(a==='effect-prep')prep();
      if(a==='effect-overview')overview();
      if(a==='effect-knower')knower(node.dataset.id);
      if(a==='effect-knower-save'){const target=$('#effect-knower').value;F.validate(s);B().mutate(state=>F.setKnower(state,actor,target),'寡妇知情者已更新');if(!B().state().effectAlerts?.some(x=>x.source===actor))B().closeModal();}
      if(a==='effect-suggest'){draft=F.suggest(s,actor);renderForm();}
      if(a==='effect-cue'){collect();if(!draft.result.trim())throw Error('请先填写展示信息。');B().showCue(draft.result);}
      if(a==='effect-save'||a==='effect-apply'){
        collect();const trial=E.copy(s);F.apply(trial,actor,draft,{prepare:a==='effect-save'});
        const input=E.copy(draft),id=actor;B().mutate(state=>F.apply(state,id,input,{prepare:a==='effect-save'}),a==='effect-save'?'准备信息已保存':'联动已记录，圆桌状态已更新');B().closeModal();
      }
      if(a==='effect-remove'){B().mutate(state=>{const p=E.player(state,node.dataset.player);p.statuses=p.statuses.filter(t=>t.id!==node.dataset.token);E.log(state,`${p.name}：删除状态标记`,'状态');});overview();}
    }catch(err){error(err.message);}
  });
  document.addEventListener('input',event=>{if(event.target.id==='effect-result'&&draft){draft.manualResult=true;draft.auto=false;}});
  root.ClockEffectUI={enhance,open,prep,overview};
})(window);
