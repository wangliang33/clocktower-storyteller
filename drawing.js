(function(root){
  'use strict';
  const E=root.ClockEngine,A=root.ClockAllocation,$=s=>document.querySelector(s),B=()=>root.ClockBridge;
  let currentSeat='',picked=null,settingsDraft=null,settingsState=null,settingsNewGame=false,bagDraft=[],bagDetail='',catalogQuery='',catalogPage=0,privateReturn=false,scriptIndex=null;
  const bagTeams={townsfolk:'镇民',outsider:'外来者',minion:'爪牙',demon:'恶魔'};
  function freshSettingsGame(s,n){const game=E.create(n,s.script,s.players.slice(0,n).map(p=>p.name));for(const key of ['title','customRoles','scriptTitle','orderOverrides'])if(s[key]!=null)game[key]=E.copy(s[key]);if(s.scriptTitle)game.title=s.scriptTitle+'的故事';game.globalReminders=E.copy((s.globalReminders||[]).filter(r=>r.name===s.scriptTitle+' · 附加规则'));return game;}
  const esc=x=>B().esc(x),btn=(a,t,attr='',cls='')=>`<button type="button" data-action="${a}" class="${cls}" ${attr}>${t}</button>`;
  const title=x=>`${esc(x.name)} · ${esc(x.id)}`;
  function show(title,body,footer='',wide=true){B().closeModal();$('#overlay-root').innerHTML=B().modal(title,body,footer,wide);$('#overlay-root button, #overlay-root input')?.focus();}
  function fail(text){const el=$('#modal-error');if(el)el.textContent=text;else B().toast(text);}
  function rolesFor(s,d){return E.getRoles(s).filter(r=>(d.scope==='all'||E.inScript(s,r))&&['townsfolk','outsider','minion','demon','traveler'].includes(r.team));}
  function bagPicker(s,roles){
    const teams={townsfolk:'镇民',outsider:'外来者',minion:'爪牙',demon:'恶魔',traveler:'旅行者'};
    return `<div id="bag-balance" class="gap"></div><div id="bag-role-info" class="bag-role-info gap"><p class="tiny muted">点击角色图标或名称查看技能，再勾选“选入”决定角色袋。</p></div><div class="bag-groups gap">${Object.entries(teams).map(([team,name])=>{const group=roles.filter(r=>r.team===team);return group.length?`<section class="bag-group"><h4>${name} <span data-bag-count="${team}"></span></h4><div class="bag-pool">${group.map(r=>`<article class="bag-role"><button type="button" class="bag-role-detail" data-action="draw-role-detail" data-id="${esc(r.id)}" aria-label="查看${esc(r.name)}技能">${B().token(r)}<span><strong>${esc(r.name)}</strong><small>${root.ClockAdvisor.profile(r,s.advisor?.roleScores?.[r.id]).score} 分 · 查看技能</small></span></button><label class="bag-toggle"><input type="checkbox" data-bag="${esc(r.id)}" ${bagDraft.includes(r.id)?'checked':''} aria-label="选入${esc(r.name)}">选入</label></article>`).join('')}</div></section>`:'';}).join('')}</div>`;
  }
  function renderBagDetail(id){
    const node=$('#bag-role-info'),s=settingsState||B().state(),r=E.role(s,id);if(!node||!r)return;
    bagDetail=id;const score=root.ClockAdvisor.profile(r,s.advisor?.roleScores?.[r.id]);
    node.innerHTML=`<div class="bag-info-heading">${B().token(r)}<div><h4>${esc(r.name)} <small>${score.score} 分</small></h4><p class="tiny muted">${esc(score.reason)} · ${esc(score.confidence)}可信度</p></div>${btn('draw-role-toggle',bagDraft.includes(id)?'移出角色袋':'选入角色袋',`data-id="${esc(id)}"`,bagDraft.includes(id)?'small':'small primary')}</div><p class="bag-ability">${esc(r.ability||'此角色暂无技能说明，请按剧本裁定。')}</p>${r.firstNightReminder?`<p class="tiny muted">首夜：${esc(r.firstNightReminder)}</p>`:''}${r.otherNightReminder?`<p class="tiny muted">其他夜晚：${esc(r.otherNightReminder)}</p>`:''}`;
    document.querySelectorAll('.bag-role-detail').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===id)));
  }
  function updateBagPreview(){
    if(!settingsDraft||!$('#bag-balance'))return;const s=settingsState,r=root.ClockAdvisor.previewBag(s,bagDraft);
    $('#bag-balance').innerHTML=root.ClockAdvisorUI.balance(r,{preview:true});
    const summary=$('.bag-groups')?.closest('details')?.querySelector('summary');if(summary)summary.textContent=`角色袋 · 已选 ${bagDraft.length} / ${s.players.length} · 可手动微调`;
    document.querySelectorAll('[data-bag-count]').forEach(el=>{const count=bagDraft.filter(id=>E.role(s,id)?.team===el.dataset.bagCount).length;el.textContent=`已选 ${count}`;});
    const actual=$('#draw-bag-counts');if(actual)actual.textContent=bagDraft.length?`已选 ${bagDraft.length} / ${s.players.length} 人：${Object.entries(bagTeams).map(([team,name])=>`${name} ${bagDraft.filter(id=>E.role(s,id)?.team===team).length}`).join(' · ')}`:'尚未生成角色袋；点击随机生成，或在下方勾选角色。';
    if(bagDetail&&rolesFor(s,settingsDraft).some(r=>r.id===bagDetail))renderBagDetail(bagDetail);
  }
  function settings(){
    const s=B().state();settingsNewGame=s.phase!=='setup';settingsState=settingsNewGame?freshSettingsGame(s,s.players.length):E.copy(s);settingsDraft=E.copy(A.config(s));bagDraft=[...settingsDraft.bag];bagDetail='';renderSettings();
  }
  function countsPanel(s,d){const counts=d.counts||E.counts[s.players.length]||[0,0,0,1];return `<section class="draw-config gap"><h3>对局人数与角色配比</h3><div class="draw-config-top"><label class="field">总人数<input id="draw-count" type="number" min="5" max="30" step="1" value="${s.players.length}"></label><label class="field">配比方式<select id="draw-count-mode"><option value="default" ${!d.counts?'selected':''}>默认配比 · 自动处理已有角色调整</option><option value="manual" ${d.counts?'selected':''}>手动配比 · 按填写的最终人数</option></select></label></div><div class="draw-team-counts">${Object.entries(bagTeams).map(([team,name],i)=>`<label class="field">${name}人数<input data-draw-count="${team}" type="number" min="${team==='demon'?1:0}" max="30" step="1" value="${counts[i]}" ${!d.counts?'readonly':''}></label>`).join('')}</div><p id="draw-count-hint" class="tiny muted gap"></p><div class="row wrap gap">${btn('draw-generate',bagDraft.length?'重新随机生成角色袋':'随机生成角色袋','','primary')}${btn('draw-count-default','恢复默认配比','','small')}</div><p id="draw-bag-counts" class="tiny gap" aria-live="polite"></p></section>`;}
  function updateCountHint(){const s=settingsState,d=settingsDraft,node=$('#draw-count-hint');if(!node)return;node.textContent=d.counts?`合计 ${d.counts.reduce((a,b)=>a+b,0)} / ${s.players.length} 人。这里填写最终人数，不再叠加男爵、方古或亡骨魔的配比调整。`:(E.counts[s.players.length]?`基础配比合计 ${s.players.length} 人；随机选到男爵、方古或亡骨魔后会自动调整，实际结果显示在下方。`:'16–30 人没有官方默认配比，请切换手动配比；含旅行者的对局也可直接勾选完整角色袋。');}
  function renderSettings(){
    const s=settingsState,d=settingsDraft,roles=rolesFor(s,d),simple=A.simple.map(id=>E.role(s,id)).filter(Boolean);
    show('角色人数与随机配比 · '+B().scriptName(),`<div class="draw-intro"><span class="eyebrow">选定剧本，准备角色袋</span><h3>${esc(B().scriptName())}</h3><p>设置人数后随机生成角色袋，也可直接勾选角色。每人一张不同角色；固定座位优先，新手只分配简单镇民。</p></div>${countsPanel(s,d)}<div class="draw-toolbar gap"><label class="field">角色来源<select id="draw-scope"><option value="script" ${d.scope!=='all'?'selected':''}>当前剧本 · ${esc(B().scriptName())}</option><option value="all" ${d.scope==='all'?'selected':''}>跨剧本角色池（说书人自行核对平衡）</option></select></label><p class="tiny muted">角色不足时可调整配比或使用跨剧本角色池。固定角色也必须存在于角色袋中。</p></div><details class="gap" ${bagDraft.length?'open':''}><summary>角色袋 · 已选 ${bagDraft.length} / ${s.players.length} · 可手动微调</summary><p class="tiny muted gap">勾选需要的角色，人数需等于总人数。含旅行者时请手动选袋并确认其阵营。</p><div class="row gap">${btn('draw-bag-clear','清空角色袋','','small')}</div>${bagPicker(s,roles)}</details><details class="gap"><summary>固定座位与新手设置 · ${s.players.length} 人</summary><div class="seat-settings gap">${s.players.map(p=>`<div class="seat-setting"><div><strong>${esc(E.playerName(s,p))}</strong><label class="newbie-toggle"><input type="checkbox" data-newbie="${esc(p.id)}" ${d.newbies.includes(p.id)?'checked':''}> 新手座位</label></div><label class="field">固定身份<select data-fixed="${esc(p.id)}"><option value="">随机分配</option>${roles.map(r=>`<option value="${esc(r.id)}" ${d.fixed[p.id]===r.id?'selected':''}>${title(r)}</option>`).join('')}</select></label></div>`).join('')}</div></details><details class="gap"><summary>新手简单角色池 · 已选 ${d.simplePool.length} 个</summary><p class="tiny muted gap">只含能力容易解释的善良镇民，可取消不适合本桌的角色。</p><div class="simple-pool gap">${simple.map(r=>`<label><input type="checkbox" data-simple="${esc(r.id)}" ${d.simplePool.includes(r.id)?'checked':''}><span>${esc(r.name)}</span><small>${esc(r.ability)}</small></label>`).join('')}</div></details><div class="callout gap">${settingsNewGame?'确认后按此剧本新建对局，清空旧局角色与记录；沿用已有座位姓名。取消不会创建新对局。':'准备会清空本轮角色与能力记录；人数不变时保留姓名、笔记与生死。改变总人数后会新建对局。'}教父、气球驾驶员等额外设置由说书人确认。</div>`,btn('close-modal','取消')+btn('draw-prepare',settingsNewGame?'新建对局并准备角色袋':'保存设置并准备角色袋','','primary'));
    $('#overlay-root .seat-settings')?.insertAdjacentHTML('beforebegin','<div class="newbie-candidates gap"></div>');updateCountHint();updateCandidates();
  }
  function updateCandidates(){
    updateBagPreview();
    if(!settingsDraft||!$('.newbie-candidates'))return;const s=settingsState,d=settingsDraft,eligible=[...new Set(rolesFor(s,d).filter(r=>A.safe(s,r.id,d)&&(!bagDraft.length||bagDraft.includes(r.id))).map(r=>r.name))];
    $('.newbie-candidates').innerHTML=`<strong>本桌新手可能抽到 · ${eligible.length} 种</strong><p>${esc(eligible.join('、')||'当前没有可用角色；请调整下方简单角色池、角色来源或手动角色袋。')}</p><small>从当前剧本与勾选白名单的交集中随机选；手动角色袋还会进一步限制。固定身份优先，新手不会抽到邪恶角色或外来者。</small>`;
    const summary=$('.simple-pool')?.closest('details')?.querySelector('summary');if(summary)summary.textContent=`新手简单角色池 · 已选 ${d.simplePool.length} · 本桌可用 ${eligible.length}`;
  }
  function collect(){
    const d=settingsDraft;if(!d)return;
    d.fixed={};document.querySelectorAll('[data-fixed]').forEach(el=>{if(el.value)d.fixed[el.dataset.fixed]=el.value;});
    d.newbies=[...document.querySelectorAll('[data-newbie]:checked')].map(el=>el.dataset.newbie);
    d.simplePool=[...document.querySelectorAll('[data-simple]:checked')].map(el=>el.dataset.simple);
    bagDraft=[...document.querySelectorAll('[data-bag]:checked')].map(el=>el.dataset.bag);
    d.scope=$('#draw-scope').value;
    d.counts=$('#draw-count-mode').value==='manual'?[...document.querySelectorAll('[data-draw-count]')].map(el=>el.value.trim()===''?NaN:Number(el.value)):null;
  }
  function clearDealtRoles(state){state.players.forEach(p=>{p.role='';p.shownRole='';p.team='good';p.used=false;p.retained=false;p.statuses=[];for(const key of ['demonRole','kaidouAbility','fearTarget','goonRound','initialEvil'])delete p[key];});state.preparations={};state.actionSessions={};state.roleActions=[];state.activeAction='';state.bluffs=[];for(const key of ['bluffPreparation','hostageSetup','kazaliSetup','hatterTea','christmasAnnouncements','lycanBlockRound','occultistReduced'])delete state[key];state.completed=[];B().resetChat(state);}
  function coverPreparation(s){const d=s.draw,roles=d.bag.map(id=>E.role(s,id)).filter(r=>A.recognition(s,r));if(!roles.length)return '';return `<section class="draw-config gap"><h3>抽牌前准备 · 认知身份</h3><p class="tiny muted">先核对每个角色的展示身份，再进入玩家抽牌。玩家只看到下方认知角色的名称与技能；准备结果会保存，玩家开始抽牌后不可修改。</p><div class="draw-cover-list gap">${roles.map(r=>{const spec=A.recognition(s,r),candidates=A.coverCandidates(s,r.id);return `<article class="draw-cover"><strong>${esc(r.name)} → ${esc(E.role(s,d.covers?.[r.id])?.name||'待指定')}</strong><label class="field">${spec.replacement?'初始镇民牌':'玩家抽牌时看到的身份'}<select data-cover="${esc(r.id)}" ${d.revealed.length||d.active?'disabled':''}><option value="">请按规则指定身份</option>${candidates.map(x=>`<option value="${esc(x.id)}" ${d.covers?.[r.id]===x.id?'selected':''}>${esc(x.name)} · ${esc({townsfolk:'镇民',outsider:'外来者',minion:'爪牙',demon:'恶魔'}[x.team])}</option>`).join('')}</select></label><p class="tiny muted">${esc(spec.text)}</p>${!candidates.length?'<p class="form-error">没有可用认知身份，请返回调整角色袋或角色来源。</p>':''}<details><summary>原始规则</summary><p class="tiny muted">${esc(r.ability)}</p></details></article>`;}).join('')}</div></section>`;}
  function prepared(){
    const s=B().state(),d=s.draw;
    show('角色袋已就绪',`<div class="draw-intro"><span class="eyebrow">说书人私密预览</span><h3>剩余 ${A.availableCards(s).length} 张牌 · 已确认 ${d.revealed.length} 人</h3><p>下方为直接分配的预览。进入抽牌后，每次从符合固定与新手设置的剩余角色中等概率抽取；已确认角色不再进入角色袋。抽到角色后即锁定，不可重新选择。</p></div>${coverPreparation(s)}<div class="allocation-preview gap">${s.players.map((p,i)=>`<div><span>${esc(E.playerName(s,p))} ${d.newbies.includes(p.id)?'<small>新手</small>':''}</span><strong>${esc(E.role(s,d.assignments[p.id])?.name)} ${d.fixed[p.id]?'· 固定':''}</strong><small>${d.revealed.includes(p.id)?'已确认':'待抽取'}</small></div>`).join('')}</div>`,btn('draw-edit','调整设置')+btn('draw-redraw',d.revealed.length?'重新发牌':'重新洗牌')+btn('draw-apply','直接完成分配')+btn('draw-start','进入玩家抽牌屏','','primary'));
  }
  function renderPrivate(){
    const s=B().state(),d=s.draw;$('#overlay-root').innerHTML='';$('#app').className='draw-private';
    if(d.pending){currentSeat=d.pending.pid;picked=d.pending.card;}else if(picked!==null)picked=null;
    const pending=s.players.filter(p=>!d.revealed.includes(p.id)),p=E.player(s,currentSeat);
    let body;
    if(!p){
      body=`<span class="eyebrow">线下抽牌</span><h1>${pending.length?'请只选择自己的座位':'所有玩家已确认身份'}</h1><p>已完成 ${d.revealed.length} / ${s.players.length}。选好座位后，再选一张背面朝上的牌。</p><div class="draw-seat-grid">${s.players.map((p,i)=>btn('draw-seat',`<strong>${esc(E.playerName(s,p))}</strong><small>${d.revealed.includes(p.id)?'已确认':'待抽取'}</small>`,`data-id="${esc(p.id)}" ${d.revealed.includes(p.id)?'disabled':''}`)).join('')}</div>`;
    }else if(picked===null){
      body=`<span class="eyebrow">${esc(E.playerName(s,p))}</span><h1>选一张属于你的牌</h1><p>还剩 ${A.availableCards(s).length} 张牌。抽到角色后即锁定，不可重新选择；确认后隐藏身份并交给下一位。</p><div class="draw-card-grid">${A.availableCards(s).map((i)=>btn('draw-card',`<span class="card-sigil">♜</span><small>${i+1}</small>`,`data-card="${i}" aria-label="选择第 ${i+1} 张牌"`)).join('')}</div>${btn('draw-back','返回座位选择','','small')}`;
    }else{
      const actual=A.reveal(s,p.id,picked),covered=A.recognition(s,actual),shown=covered?E.role(s,d.pending?.shownRole||d.covers?.[actual.id]):actual;
      if(!shown)throw Error('缺少抽牌前认知身份准备，请返回说书人设置。');
      body=`<span class="eyebrow">只有你可以看这张牌</span><div class="reveal-token">${B().token(shown)}</div><h1>${esc(shown.name)}</h1><p class="reveal-ability">${esc(shown.ability)}</p><p class="tiny muted">角色已锁定，不可重新选择。记住角色与能力，点击确认后隐藏身份。</p>${btn('draw-confirm','我记住了 · 隐藏并交给下一位','','primary')}`;
    }
    $('#app').innerHTML=`<main class="draw-screen"><header><span>钟楼 · 玩家抽牌</span>${btn('draw-return','返回说书人','','small')}</header><section class="draw-content">${body}</section><footer>此屏幕不显示私人魔典、其他角色或新手 / 固定设置。</footer></main>`;
    if(privateReturn){$('#overlay-root').innerHTML=B().modal('准备返回私人魔典',`<p class="confirmation">请先把设备交还给说书人，并确保其他玩家离开屏幕。下一步会显示所有身份。</p>`,btn('draw-return-cancel','继续抽牌')+btn('draw-return-confirm','设备已交给说书人','','primary'));}
  }
  function enhance(){
    if($('#app').className==='public')return;
    const nav=$('.nav-list');if(nav)nav.insertAdjacentHTML('afterbegin',btn('catalog-open','剧本资料库')+btn('source-rules','角色冲突与来源'));
    $('.header-actions')?.insertAdjacentHTML('afterbegin',btn('draw-settings','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V9h12v12M9 9V4h6v5M8 4h8M4 21h16M10 21v-5h4v5M10 12h4M12 1v3"/></svg><span class="button-label">线下抽牌</span>','aria-label="线下抽牌设置"'));
    const s=B().state();s.players.forEach(p=>{const el=$(`.seat[data-id="${p.id}"] .seat-number`);if(el&&s.draw?.newbies.includes(p.id))el.textContent+=' · 新手';});
  }
  function enhanceModal(m){
    const body=$('.modal-body');if(!body)return;
    if(m.kind==='tools')body.insertAdjacentHTML('afterbegin',`<div class="stack gap">${btn('draw-settings','线下抽牌设置')}${btn('catalog-open','完整剧本资料库')}${btn('source-rules','规则速查 / 相克与来源')}</div><div class="divider"></div>`);
    if(m.kind==='library')body.insertAdjacentHTML('afterbegin',`<div class="row wrap gap">${btn('catalog-open','搜索 1152 份剧本')}${btn('source-rules','规则速查 / 相克规则')}</div><div class="divider"></div>`);
    if(m.kind==='detail'){
      const r=E.role(B().state(),m.id);if(!r)return;
      if(r.supplemental)body.insertAdjacentHTML('beforeend',`<p class="callout warn gap">${esc(r.guide)}</p>`);
      if(r.reminders?.length)body.insertAdjacentHTML('beforeend',`<p class="tiny gap">角色提醒标记：${r.reminders.map(esc).join(' · ')}</p>`);
      const detail=r.detail;
      if(detail?.sections)body.insertAdjacentHTML('beforeend',detail.sections.map(s=>`<details class="gap"><summary>${esc(s.title)}</summary>${(s.blocks||[]).filter(b=>b.text).map(b=>`<p class="ability gap">${esc(b.text)}</p>`).join('')}</details>`).join(''));
      else if(r.referenceText)body.insertAdjacentHTML('beforeend',`<details class="gap"><summary>完整角色说明与运作方式</summary><pre class="rule-text">${esc(r.referenceText)}</pre></details>`);
      body.insertAdjacentHTML('beforeend',`<p class="gap"><a href="https://ran.dogyupi.com/roles/${encodeURIComponent(r.sourceId||r.id)}" target="_blank" rel="noopener">参考站角色原文 ↗</a></p>`);
    }
  }
  function updateCatalog(){
    const query=catalogQuery.toLowerCase(),items=root.CLOCK_DATA.catalog.filter(x=>([x.name,x.author,x.category,x.subcategory,x.slug].join(' ')).toLowerCase().includes(query));
    catalogPage=Math.min(catalogPage,Math.max(0,Math.ceil(items.length/30)-1));
    $('#catalog-count').textContent=`找到 ${items.length} 项 · 第 ${catalogPage+1} / ${Math.max(1,Math.ceil(items.length/30))} 页。详细角色、夜序、规则已经存到本机；原站剧本图片保留来源链接。`;
    $('.catalog-list').innerHTML=items.slice(catalogPage*30,catalogPage*30+30).map(x=>`<button data-action="catalog-detail" data-slug="${esc(x.slug)}"><div><h3>${esc(x.name)}</h3><p>${esc(x.author||'作者未署名')} · ${x.role_count||0} 角色 · ${esc(x.player_count||x.kind||'')}</p><small>${esc(x.category||'')}${x.subcategory?' / '+esc(x.subcategory):''}</small></div><span>查看 →</span></button>`).join('')||'<p class="muted">没有匹配的剧本。</p>';
    $('[data-action="catalog-prev"]').disabled=!catalogPage;
    $('[data-action="catalog-next"]').disabled=(catalogPage+1)*30>=items.length;
  }
  function catalog(){
    const data=root.CLOCK_DATA;
    show('剧本资料库 · 本地完整归档',`<div class="source-stats"><div><strong>${data.manifest.officialRoles}</strong><span>官方角色</span></div><div><strong>${data.manifest.extensionRoles}</strong><span>角色集新增角色</span></div><div><strong>${data.manifest.archivedScripts}</strong><span>剧本 / 角色集归档</span></div></div><label class="field gap">搜索名称、作者、分类<input id="catalog-search" value="${esc(catalogQuery)}" placeholder="例如 仲夏夜之梦 / 圣诞夜惊魂 / 作者"></label><p id="catalog-count" class="tiny muted gap"></p><div class="catalog-list gap"></div>`,btn('catalog-prev','上一页')+btn('catalog-next','下一页')+btn('close-modal','关闭'));
    updateCatalog();
  }
  function scriptRoles(detail,s=B()?.state()||E.create()){
    const seen=new Set(),out=[];out.unresolved=[];out.extras=[];
    if(!scriptIndex){scriptIndex={};for(const d of Object.values(root.CLOCK_DATA.scripts))for(const e of d.payload||[])if(e&&typeof e==='object'&&e.id&&e.name&&e.ability&&['townsfolk','outsider','minion','demon','traveler','fabled'].includes(e.team))scriptIndex[e.id]=e;}
    for(const entry of detail.payload||[]){
      const id=typeof entry==='string'?entry:entry?.id;if(!id||id==='_meta')continue;
      if(typeof entry==='object'&&!['townsfolk','outsider','minion','demon','traveler','fabled'].includes(entry.team)&&!E.role(s,id)){out.extras.push(entry);continue;}
      const base=E.role(s,id)||E.role(s,id.replace(/_button$/,''))||scriptIndex[id],canonical=base?.id||id;if(seen.has(canonical))continue;seen.add(canonical);
      if(base)out.push({...base,...(typeof entry==='object'?entry:{}),id:canonical,team:['townsfolk','outsider','minion','demon','traveler','fabled'].includes(entry?.team)?entry.team:base.team,edition:'custom'});
      else if(typeof entry==='object'&&entry.name&&entry.ability)out.push({...entry,edition:'custom',firstNight:Number(entry.firstNight)||0,otherNight:Number(entry.otherNight)||0});
      else if(/meta|jinx/i.test(id)||['minioninfo','demoninfo'].includes(id))out.extras.push(entry);else out.unresolved.push(id);
    }
    return out;
  }
  function catalogDetail(slug){
    const d=root.CLOCK_DATA.scripts[slug];if(!d)throw Error('此剧本尚未归档。');const roles=scriptRoles(d);
    const links=[['剧本正面',d.sheet_image],['剧本背面',d.sheet_back_image],['作者来源',d.source_url]].filter(([t,url])=>typeof url==='string'&&/^https?:\/\//.test(url));
    show(d.name,`<p class="tiny muted">${esc(d.author||'')} · ${roles.length} 个角色 · ${esc(d.player_count||'')}</p><div class="row wrap gap">${links.map(([t,url])=>`<a href="${esc(url)}" target="_blank" rel="noopener">${t} ↗</a>`).join('')}</div>${roles.unresolved.length?`<p class="callout warn gap">源剧本尚缺角色能力：${roles.unresolved.map(esc).join("、")}。原始数据完整保留，可下载核对。</p>`:""}${roles.extras.length?`<details class="gap"><summary>附加规则 / 非座位条目 · ${roles.extras.length}</summary><pre class="rule-text">${esc(JSON.stringify(roles.extras,null,2))}</pre></details>`:""}${d.summary?`<p class="ability gap">${esc(d.summary)}</p>`:''}${d.rules?`<details class="gap"><summary>剧本规则原文</summary><pre class="rule-text">${esc(typeof d.rules==='string'?d.rules:JSON.stringify(d.rules,null,2))}</pre></details>`:''}<div class="role-grid gap">${roles.map(r=>`<div class="role-option">${B().token(r)}<div><h4>${esc(r.name)}</h4><p>${esc(r.ability)}</p></div></div>`).join('')}</div>`,btn('catalog-open','返回资料库')+btn('catalog-download','下载原始 JSON',`data-slug="${esc(slug)}"`)+btn('catalog-use','用于当前对局',`data-slug="${esc(slug)}"`,'primary'));
  }
  function sources(){
    const data=root.CLOCK_DATA,s=B().state(),have=new Set(s.players.map(p=>p.role)),all=data.jinxes.flatMap(j=>j.hatred.map(h=>({a:data.aliases[j.id]||j.id,b:data.aliases[h.id]||h.id,reason:h.reason}))),active=all.filter(j=>have.has(j.a)&&have.has(j.b));
    show('角色冲突规则与数据来源',`<h3>当前在场角色的冲突规则 · ${active.length} 条</h3><div class="gap">${active.map(j=>`<div class="callout"><strong>${esc(E.role(s,j.a)?.name)} × ${esc(E.role(s,j.b)?.name)}</strong><p>${esc(j.reason)}</p></div>`).join('')||'<p class="muted">未匹配到在场角色的相克规则。</p>'}</div><details class="gap"><summary>全部相克规则 · ${all.length} 条</summary>${all.map(j=>`<div class="callout gap"><strong>${esc(E.role(s,j.a)?.name||j.a)} × ${esc(E.role(s,j.b)?.name||j.b)}</strong><p>${esc(j.reason)}</p></div>`).join('')}</details><div class="divider"></div><h3>归档清单</h3><p class="ability gap">官方角色 ${data.manifest.officialRoles}，角色集新增 ${data.manifest.extensionRoles}，全部角色 ${data.roles.length}；剧本及角色集 ${data.manifest.archivedScripts}，本地角色图标 ${data.manifest.icons}。数据版本 ${esc(data.manifest.revision)}。</p><p class="tiny muted gap">${esc(data.manifest.notice)}<br>同步时间：${esc(data.manifest.syncedAt)}。公开 API：${esc(data.manifest.api)}。剧本图片为外部链接，联网打开。</p><a href="https://ran.dogyupi.com/game" target="_blank" rel="noopener">参考站 ↗</a>`,btn('close-modal','关闭'));
  }
  function rules(){sources();$('.modal-body')?.insertAdjacentHTML('afterbegin',`<details><summary>规则速查 · ${(root.CLOCK_DATA.faq||[]).length} 项</summary>${(root.CLOCK_DATA.faq||[]).map(q=>`<div class="readme-section"><h3>${esc(q.title)}</h3><p>${esc(q.text)}</p></div>`).join('')}</details><div class="divider"></div>`);}
  document.addEventListener('click',event=>{
    const target=event.target.closest('[data-action]');if(!target||target.disabled||!B())return;let a=target.dataset.action;
    if(a==='random'){a='draw-settings';}
    if(!a.startsWith('draw-')&&!a.startsWith('catalog-')&&a!=='source-rules')return;
    event.preventDefault();event.stopImmediatePropagation();
    try{
      const s=B().state();
      if(a==='draw-settings'){if(s.draw?.prepared&&s.phase==='setup')prepared();else settings();return;}
      if(a==='draw-edit'){settings();return;}
      if(a==='draw-role-detail'){collect();renderBagDetail(target.dataset.id);$('#bag-role-info')?.scrollIntoView({block:'nearest'});return;}
      if(a==='draw-role-toggle'){collect();const checkbox=[...document.querySelectorAll('[data-bag]')].find(el=>el.dataset.bag===target.dataset.id);if(checkbox){checkbox.checked=!checkbox.checked;collect();updateCandidates();}return;}
      if(a==='draw-bag-clear'){collect();bagDraft=[];renderSettings();return;}
      if(a==='draw-count-default'){collect();settingsDraft.counts=null;bagDraft=[];renderSettings();return;}
      if(a==='draw-generate'){collect();const candidate=E.copy(settingsState);candidate.draw=E.copy(settingsDraft);A.prepare(candidate);bagDraft=[...candidate.draw.bag];renderSettings();return;}
      if(a==='draw-prepare'){
        collect();const candidate=E.copy(settingsState);candidate.draw=E.copy(settingsDraft);A.prepare(candidate,bagDraft);
        B().mutate(state=>{if(settingsNewGame){Object.keys(state).forEach(key=>delete state[key]);Object.assign(state,candidate);B().ui().selected=state.players[0].id;B().ui().step='';B().ui().targets=[];}else state.draw=candidate.draw;clearDealtRoles(state);E.log(state,'准备线下角色袋','设置','角色人数、固定与新手分配已校验');});prepared();return;
      }
      if(a==='draw-redraw'){if(s.phase!=='setup')throw Error('只有布置阶段可以重新发牌。');show('重新发牌确认',`<p>保留当前角色袋、固定座位和新手设置，重新随机分配。已抽玩家必须重新抽牌，当前身份与角色能力记录会清空；已看过的身份无法撤回。</p>`,btn('draw-ready','取消')+btn('draw-redraw-confirm','确认重新发牌','','primary'));return;}
      if(a==='draw-ready'){prepared();return;}
      if(a==='draw-redraw-confirm'){B().mutate(state=>{A.prepare(state,[...state.draw.bag]);clearDealtRoles(state);E.log(state,'重新发牌','设置','沿用角色袋、固定座位和新手设置；所有玩家需要重新抽牌。');});currentSeat='';picked=null;prepared();return;}
      if(a==='draw-apply'){A.ready(s);B().mutate(state=>{if(state.draw.pending){const d=state.draw.pending;A.confirm(state,d.pid,d.card);}state.players.forEach(p=>{if(!state.draw.revealed.includes(p.id))A.confirm(state,p.id,A.availableCards(state)[0]);});});B().closeModal();return;}
      if(a==='draw-start'){A.ready(s);currentSeat='';picked=null;B().closeModal();B().mutate(state=>{state.draw.active=true;});return;}
      if(a==='draw-seat'){if(s.draw.revealed.includes(target.dataset.id))return;currentSeat=target.dataset.id;picked=null;renderPrivate();return;}
      if(a==='draw-card'){B().mutate(state=>{A.pick(state,currentSeat,Number(target.dataset.card));});return;}
      if(a==='draw-back'){if(s.draw.pending){fail('角色已锁定，请确认当前牌。');}else{currentSeat='';renderPrivate();}return;}
      if(a==='draw-confirm'){
        B().mutate(state=>{A.confirm(state,currentSeat,picked);});currentSeat='';picked=null;renderPrivate();return;
      }
      if(a==='draw-return'){privateReturn=true;renderPrivate();return;}
      if(a==='draw-return-cancel'){privateReturn=false;renderPrivate();return;}
      if(a==='draw-return-confirm'){privateReturn=false;B().mutate(state=>{state.draw.active=false;});B().closeModal();return;}
      if(a==='catalog-open'){catalog();return;}
      if(a==='catalog-prev'||a==='catalog-next'){catalogPage+=a==='catalog-next'?1:-1;catalog();return;}
      if(a==='catalog-detail'){catalogDetail(target.dataset.slug);return;}
      if(a==='catalog-use'){const detail=root.CLOCK_DATA.scripts[target.dataset.slug],roles=scriptRoles(detail);if(roles.unresolved.length)throw Error('源剧本只提供了编号，未提供这些角色的能力：'+roles.unresolved.join('、')+'。请下载原始 JSON 核对并补齐后导入。');if(!roles.length)throw Error('剧本没有可用角色。');B().mutate(state=>{state.customRoles=[...roles];state.script='custom';state.scriptTitle=detail.name;state.draw=A.initial();if(roles.extras.length||detail.rules?.length)state.globalReminders=[...(state.globalReminders||[]),{id:'script-'+Date.now(),name:detail.name+' · 附加规则',detail:JSON.stringify({rules:detail.rules||[],extras:roles.extras},null,2)}];B().resetChat(state);E.log(state,'切换剧本：'+detail.name,'设置');});settings();return;}
      if(a==='catalog-download'){const detail=root.CLOCK_DATA.scripts[target.dataset.slug],url=URL.createObjectURL(new Blob([JSON.stringify(detail.payload,null,2)],{type:'application/json'})),anchor=document.createElement('a');anchor.href=url;anchor.download=detail.slug+'.json';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
      if(a==='source-rules'){rules();return;}
    }catch(error){fail(error.message);}
  },true);
  document.addEventListener('change',event=>{
    if(event.target.matches('[data-cover]')){try{B().mutate(s=>A.setCover(s,event.target.dataset.cover,event.target.value));prepared();}catch(error){fail(error.message);}return;}
    if(event.target.id==='draw-count'){const n=Number(event.target.value);if(!Number.isInteger(n)||n<5||n>30){fail('总人数需为 5–30 的整数。');event.target.value=settingsState.players.length;return;}collect();if(n!==settingsState.players.length){settingsState=freshSettingsGame(settingsState,n);settingsNewGame=true;const ids=new Set(settingsState.players.map(p=>p.id));settingsDraft.fixed=Object.fromEntries(Object.entries(settingsDraft.fixed).filter(([id])=>ids.has(id)));settingsDraft.newbies=settingsDraft.newbies.filter(id=>ids.has(id));bagDraft=[];}renderSettings();}
    else if(event.target.id==='draw-count-mode'){collect();settingsDraft.counts=event.target.value==='manual'?[...(E.counts[settingsState.players.length]||[0,0,0,1])]:null;bagDraft=[];renderSettings();}
    else if(event.target.matches('[data-draw-count]')){collect();bagDraft=[];document.querySelectorAll('[data-bag]').forEach(el=>{el.checked=false;});updateCountHint();updateCandidates();}
    else if(event.target.id==='draw-scope'){collect();bagDraft=[];renderSettings();}
    else if(event.target.matches('[data-simple],[data-bag]')){collect();updateCandidates();}
  });
  function searchCatalog(event){if(event.target.id!=='catalog-search'||event.isComposing)return;catalogQuery=event.target.value;catalogPage=0;updateCatalog();}
  document.addEventListener('input',searchCatalog);
  document.addEventListener('compositionend',searchCatalog);
  root.ClockDraw={renderPrivate,enhance,enhanceModal,settings,prepared,scriptRoles};
})(window);
