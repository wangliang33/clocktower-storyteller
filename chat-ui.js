(function(){
  'use strict';
  const B=()=>window.ClockBridge,U=()=>window.ClockAdvisorUI,E=window.ClockEngine;
  let sending=false,polling=false,generation=0,gameId='';
  const esc=x=>B().esc(x),button=(a,t,extra='')=>`<button type="button" data-chat="${a}" ${extra}>${t}</button>`;
  function state(){const s=B().state();s.advisor||={};return s.advisor.chat||=( {messages:[],draft:'',channel:'model',actor:'',cue:'',error:''} );}
  function save(){B().persist();}
  const session=(s=B().state())=>`${s.id}:${s.advisor?.chatSession||''}`;
  function redraw(){if(!B().ui().public)render();}
  function render(){
    const dock=document.querySelector('#chat-dock');if(!dock||B().ui().public)return;
    if(gameId!==session()){gameId=session();++generation;sending=false;polling=false;U().reset();}
    const open=B().ui().chatOpen!==false;
    dock.classList.toggle('collapsed',!open);
    dock.innerHTML=`<div class="chat-dock-heading"><strong>说书人 AI 聊天</strong><span>仅本局 · 仅说书人可见</span><button type="button" data-action="advisor-settings">模型 / TRAE</button>${button('toggle',open?'收起':'展开',`aria-expanded="${open}"`)}</div>${open?view():''}`;
    const room=dock.querySelector('.chat-room');if(room){const editor=document.createElement('div'),options=document.createElement('div');editor.className='chat-editor';options.className='chat-options';const form=room.querySelector('#chat-form');[...room.children].filter(el=>el!==form&&!el.classList.contains('chat-history')).forEach(el=>options.append(el));editor.append(options,form);room.append(editor);}
    afterRender();
  }
  function view(){
    const c=state(),s=B().state(),waiting=sending||!!c.waiting;
    return `<section class="chat-room" aria-label="说书人 AI 对话"><div class="chat-controls"><label>回答来源<select id="chat-channel"><option value="model" ${c.channel==='model'?'selected':''}>自动回答 · TRAE / 已配置模型</option><option value="trae" ${c.channel==='trae'?'selected':''}>TRAE / MCP 手动回写</option></select></label><label>咨询角色<select id="chat-actor"><option value="">整体局势</option>${s.players.filter(p=>p.role).map(p=>`<option value="${esc(p.id)}" ${c.actor===p.id?'selected':''}>${s.players.indexOf(p)+1}号 · ${esc(E.role(s,p.shownRole||p.role)?.name)}</option>`).join('')}</select></label></div><p class="tiny muted">自动带上本局身份、状态、投票、技能记录与规则。对话仅说书人可见。</p><div class="chat-presets">${button('savant','博学者信息')}${button('role','当前角色建议')}${button('balance','今晚如何平衡')}</div><div class="chat-history" role="log" aria-label="对话记录" aria-live="polite">${c.messages.length?c.messages.map((m,i)=>`<article class="chat-message ${m.role}"><div class="chat-message-meta">${m.role==='user'?'你':esc(m.source||'AI')} <span>${esc(m.phase||'')}</span></div><div class="chat-message-text">${esc(m.content)}</div>${m.role==='assistant'?button('adopt','选用玩家文案',`data-index="${i}"`):''}</article>`).join(''):'<div class="chat-empty"><strong>把本局交给 AI 一起推敲</strong><p>例如：给清醒健康的博学者设计三组一真一假信息，说明真假依据。</p></div>'}</div>${c.error?`<p class="advisor-error" role="alert">${esc(c.error)}</p>`:''}${waiting?`<p class="chat-status" role="status">${sending?'模型正在回答…':'问题已送至 TRAE。请在 TRAE 对话中让它读取问题并回写回答。'} ${c.waiting?button('cancel','取消等待'):''}</p>`:''}<form id="chat-form"><label class="field" for="chat-question">你的问题<textarea id="chat-question" maxlength="4000" rows="3" placeholder="输入问题；Ctrl / ⌘ + Enter 发送">${esc(c.draft)}</textarea></label><div class="chat-actions">${button('send',waiting?'等待回答…':'发送问题',waiting?'disabled':'')}${button('copy','复制给 TRAE')}${button('clear','清空对话',waiting?'disabled':'')}</div></form>${c.channel==='trae'?'<p class="tiny muted">当前是手动回写方式。在“模型 / TRAE”中启用自动回答，或配置 MCP 后手动回写。</p>':''}<details class="chat-cue" ${c.cue?'open':''}><summary>玩家展示信息 · 可编辑</summary><p class="tiny muted">只把选用的玩家文案放在这里。先核对规则与真假，再展示；说书人解释不会自动进入此框。</p><label class="field">要展示的文字<textarea id="chat-cue" maxlength="4000" rows="4" placeholder="回答没有单独的玩家文案时，请手动摘选">${esc(c.cue)}</textarea></label><div class="chat-actions">${button('show','展示信息卡')}${button('save-cue','保存到当前角色')}</div></details></section>`;
  }
  function afterRender(){document.querySelector('.chat-history')?.scrollTo(0,1e9);}
  async function send(){
    const c=state(),s=B().state(),game=session(s),epoch=generation;if(sending||c.waiting)return;
    const question=c.draft.trim();if(!question)throw Error('先输入你想问的问题。');
    const actor=E.player(s,c.actor),context=actor?`\n咨询对象：${s.players.indexOf(actor)+1}号，当前能力角色 ${E.role(s,actor.shownRole||actor.role)?.name}。`:'';
    const channel=c.channel,history=c.messages.slice(-12).map(m=>({role:m.role,content:m.content}));
    sending=true;c.error='';redraw();
    try{
      const revision=await U().syncChat();if(session()!==game)return;
      c.messages.push({role:'user',content:question,phase:E.label(s)});c.messages=c.messages.slice(-60);c.draft='';save();redraw();
      const v=await U().api(channel==='trae'?'chat-requests':'chat',{revision,question:question+context,history});
      if(session()!==game)return;
      if(await U().syncChat()!==revision)throw Error('回答期间对局已变化，请重新发送。');
      if(channel==='trae')c.waiting={id:v.request.id,revision,question:question+context};else accept(c,v.reply,s);
      save();
    }catch(e){if(session()===game){c.error=e.message;c.draft=question;save();}}
    finally{if(epoch===generation){sending=false;redraw();}}
  }
  function accept(c,r,s){c.messages.push({role:'assistant',content:r.text,playerInfo:r.playerInfo||'',source:r.source,revision:r.revision,phase:E.label(s)});c.messages=c.messages.slice(-60);delete c.waiting;c.error='';}
  async function checkCue(){const c=state();if(!c.cue.trim())throw Error('先选用回答中的玩家文案，或在框内填写要展示的信息。');const game=session(),rev=await U().syncChat();if(session()!==game||c.cueRevision&&c.cueRevision!==rev)throw Error('选用文案后对局已变化，请重新咨询并核对信息。');return c;}
  document.addEventListener('input',e=>{if(B().ui().public)return;const c=state();if(e.target.id==='chat-question')c.draft=e.target.value;else if(e.target.id==='chat-cue')c.cue=e.target.value;else return;save();});
  document.addEventListener('change',e=>{if(B().ui().public)return;const c=state();if(e.target.id==='chat-channel')c.channel=e.target.value;else if(e.target.id==='chat-actor')c.actor=e.target.value;else return;save();redraw();});
  document.addEventListener('keydown',e=>{if(e.target.id==='chat-question'&&(e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();document.querySelector('[data-chat=send]')?.click();}});
  document.addEventListener('submit',e=>{if(e.target.id==='chat-form'){e.preventDefault();document.querySelector('[data-chat=send]')?.click();}});
  document.addEventListener('click',async e=>{
    const t=e.target.closest('[data-chat]');if(!t||B().ui().public)return;e.preventDefault();const c=state(),s=B().state();c.error='';
    try{
      const a=t.dataset.chat;
      if(a==='toggle'){B().ui().chatOpen=B().ui().chatOpen===false;B().render();return;}
      if(a==='send'){await send();return;}
      if(a==='savant')c.draft='请根据当前本局事实，为清醒且未中毒的博学者设计三组信息，每组两句话一真一假。逐条给出真假依据；playerInfo 只提供第一组的两句话，不标真假、不泄露说书人解释。事实不足时明确说明。';
      if(a==='role')c.draft='请核对选中角色的真实身份、认知角色与醉毒状态，给出本轮合法操作建议和适合展示的信息；说明规则依据。';
      if(a==='balance')c.draft='结合本局每日投票、处决与技能使用，分析当前双方优势，给出今晚三个符合角色规则的说书人裁量建议，不改玩家选择或健康角色的固定信息。';
      if(a==='clear'){if(sending||c.waiting)return;c.messages=[];c.error='';c.draft='';c.cue='';delete c.cueRevision;}
      if(a==='cancel'){if(c.waiting)await U().api('chat-cancel',{id:c.waiting.id});delete c.waiting;c.error='已取消等待；可以重新发送问题。';}
      if(a==='copy')await U().copy('请使用 clocktower-storyteller 的 read_chat_request 读取未回答问题，read_game 核对本局事实，用 write_chat_reply 回写回答（id 与 revision 必须来自当前问题；text 为说书人解释，playerInfo 为不含真假依据的玩家文案）。\n我的问题：'+(c.waiting?.question||c.draft||c.messages.filter(m=>m.role==='user').at(-1)?.content||'请分析本局')+'\n当前本局匿名数据：'+JSON.stringify(window.ClockAdvisor.snapshot(s)));
      if(a==='adopt'){const m=c.messages[Number(t.dataset.index)];if(m?.role!=='assistant')return;c.cue=m.playerInfo||'';c.cueRevision=m.revision;if(!c.cue)c.error='此回答未提供独立的玩家文案，请在下方手动摘选；不要粘贴真假依据。';}
      if(a==='show'){const v=await checkCue();B().showCue(v.cue);}
      if(a==='save-cue'){
        const v=await checkCue(),p=E.player(s,v.actor);if(!p?.role)throw Error('在“咨询角色”选择要保存信息的玩家。');
        B().mutate(x=>{x.preparations||={};x.preparations[p.id]={...x.preparations[p.id],targets:x.preparations[p.id]?.targets||[],result:v.cue,roleId:p.role,abilityRole:p.shownRole||p.role,phase:E.label(x),auto:false,done:false,aiCue:true};for(const session of Object.values(x.actionSessions||{}))if(session.actor===p.id&&!session.done&&session.key.startsWith(`${x.id}:${E.label(x)}:`)){session.result=v.cue;session.autoResult='';}},'已保存当前角色展示信息');
      }
      save();redraw();
    }catch(err){c.error=err.message;save();redraw();}
  });
  setInterval(async()=>{
    if(polling||!B()||B().ui().public||B().state().draw?.active)return;
    const c=B().state().advisor?.chat;if(!c?.waiting)return;polling=true;const s=B().state(),game=session(s),id=c.waiting.id,epoch=generation;
    try{const revision=await U().syncChat();if(session()!==game||c.waiting?.id!==id)return;if(revision!==c.waiting.revision)throw Error('等待期间对局已变化，请重新发送问题。');const v=await U().api('chat-requests'),r=v.requests.find(r=>r.id===id);if(!r)throw Error('等待问题已失效（服务可能已重启），请重新发送。');if(c.waiting?.id===id&&session()===game&&r.reply){accept(c,r.reply,s);save();redraw();}}
    catch(e){if(session()===game&&c.waiting?.id===id){delete c.waiting;c.error=e.message;save();redraw();}}
    finally{if(epoch===generation)polling=false;}
  },2000);
  window.ClockChat={view,afterRender,render};
})();
