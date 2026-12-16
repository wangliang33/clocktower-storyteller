"""Exercise chat through actual browser controls and an isolated model fixture."""
import atexit,json,re,subprocess,tempfile,threading
from http.server import BaseHTTPRequestHandler,HTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
seen=[]
slow_release=threading.Event()
class Model(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_POST(self):
        data=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        seen.append(data)
        if data['messages'][-1]['content']=='跨局慢回答': slow_release.wait(timeout=15)
        content='连接成功' if len(data['messages'])==1 else json.dumps({'text':'给说书人：第一句真，第二句假。秘密依据只在这里。','playerInfo':'第一条玩家信息。\n第二条玩家信息。'},ensure_ascii=False)
        self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers()
        self.wfile.write(json.dumps({'choices':[{'message':{'content':content}}]},ensure_ascii=False).encode())
fixture=HTTPServer(('127.0.0.1',0),Model);threading.Thread(target=fixture.serve_forever,daemon=True).start()
temp=tempfile.TemporaryDirectory(prefix='clock-chat-browser-')
service=subprocess.Popen(['node','--input-type=module','-e',"import {startServer} from './server.mjs';startServer({port:0,localDir:process.argv[1]});",temp.name],cwd=ROOT,stdout=subprocess.PIPE,text=True)
URL=re.search(r'http://localhost:\d+',service.stdout.readline()).group()
def cleanup():
    service.terminate();service.wait(timeout=10);fixture.shutdown();temp.cleanup()
atexit.register(cleanup)
OUT=Path('/tmp/clocktower-chat-browser');OUT.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    page=browser.new_page(viewport={'width':1366,'height':768});errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(URL)
    page.locator('[data-action=advisor-chat]').first.click()
    page.locator('#chat-question').fill('未配置模型时的问题')
    page.locator('[data-chat=send]').click()
    page.locator('.advisor-error').filter(has_text='请先保存模型').wait_for()
    assert page.locator('#chat-question').input_value()=='未配置模型时的问题'
    page.locator('[data-action=advisor-settings]').click()
    page.get_by_text('高级：使用自己的 API / 本地模型',exact=True).click()
    page.locator('#advisor-provider').select_option('custom')
    page.locator('#advisor-endpoint').fill('http://127.0.0.1:'+str(fixture.server_port)+'/v1')
    page.locator('#advisor-model').fill('fixture')
    page.locator('[data-action=advisor-save-model]').click()
    page.wait_for_function('document.querySelector("#advisor-model").value==="fixture"')
    page.locator('[data-action=advisor-chat]').first.click()
    page.locator('#chat-actor').select_option('p1')
    page.locator('[data-chat=savant]').click()
    page.locator('[data-chat=send]').click()
    page.locator('.chat-message.assistant').wait_for()
    assert seen[-1]['messages'][1]['content'].find('roleRules')>=0
    page.locator('[data-chat=adopt]').last.click()
    assert '秘密' not in page.locator('#chat-cue').input_value()
    page.locator('[data-chat=save-cue]').click()
    page.wait_for_function('ClockBridge.state().preparations.p1?.result.includes("第一条")')
    assert page.evaluate('ClockFlow.get(ClockBridge.state(),"p1").result.includes("第一条")')
    assert page.evaluate('''()=>{const s=ClockEngine.copy(ClockBridge.state());s.phase='night';s.round=2;return !ClockFlow.get(s,'p1').result.includes('第一条')}''')
    page.locator('[data-chat=show]').click()
    page.locator('.cue-screen').wait_for()
    assert '秘密' not in page.locator('.cue-screen').inner_text()
    page.locator('[data-action=cue-close]').click()
    page.locator('#chat-question').fill('刷新保留的草稿')
    page.reload();page.locator('[data-action=advisor-chat]').first.click()
    assert page.locator('#chat-question').input_value()=='刷新保留的草稿'
    assert page.locator('.chat-message.assistant').count()==1
    assert page.locator('#chat-cue').input_value().startswith('第一条')
    page.evaluate('ClockBridge.mutate(s=>ClockEngine.status(s,"p1","中毒","p2"))')
    page.locator('[data-chat=show]').click()
    page.locator('.advisor-error').filter(has_text='对局已变化').wait_for()
    assert page.locator('.cue-screen').count()==0
    page.locator('#chat-channel').select_option('trae')
    page.locator('#chat-question').fill('TRAE 请给当前角色建议')
    page.locator('[data-chat=send]').click()
    page.wait_for_function('!!ClockBridge.state().advisor.chat.waiting')
    page.reload();page.locator('[data-action=advisor-chat]').first.click()
    page.evaluate('''async()=>{const b=await (await fetch('/api/bootstrap')).json();const h={'x-clock-token':b.token,'Content-Type':'application/json'};const v=await (await fetch('/api/chat-requests',{headers:h})).json();const r=v.requests.find(r=>!r.reply);await fetch('/api/chat-reply',{method:'POST',headers:h,body:JSON.stringify({id:r.id,revision:r.revision,text:'TRAE 回复已到达',playerInfo:'TRAE 玩家信息'})});}''')
    page.locator('.chat-message.assistant').filter(has_text='TRAE 回复已到达').wait_for()
    page.locator('#chat-question').fill('取消的问题');page.locator('[data-chat=send]').click()
    page.wait_for_function('!!ClockBridge.state().advisor.chat.waiting')
    page.locator('[data-chat=cancel]').click()
    page.wait_for_function('!ClockBridge.state().advisor.chat.waiting')
    page.locator('#chat-question').fill('布局草稿')
    for width,height in [(1366,768),(1440,900),(390,844),(768,1024)]:
        page.set_viewport_size({'width':width,'height':height})
        for phase in ['day','night']:
            page.evaluate('(phase)=>ClockBridge.mutate(s=>{s.phase=phase;s.round=1})',phase)
            page.locator('[data-action=advisor-chat]').first.click()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(width,phase,'horizontal overflow')
            assert page.evaluate('document.documentElement.scrollHeight<=innerHeight+1'),(width,phase,'page vertical overflow')
            assert page.locator('#chat-question').input_value()=='布局草稿'
            if width>980:
                assert page.locator('#panel .chat-room').count()==0
                assert page.evaluate('''()=>{const dock=document.querySelector('#chat-dock').getBoundingClientRect();return [...document.querySelectorAll('.seat')].every(el=>el.getBoundingClientRect().bottom<=dock.top)}''')
            page.screenshot(path=str(OUT/f'{width}-{phase}.png'))
    page.evaluate('ClockBridge.ui().public=true;ClockBridge.render()')
    assert page.locator('.chat-room').count()==0
    assert page.locator('[data-action=advisor-chat]').count()==0
    assert '秘密依据' not in page.locator('#app').inner_text()
    page.evaluate('ClockBridge.ui().public=false;ClockBridge.render()')
    page.locator('[data-action=advisor-chat]').first.click()
    page.locator('#chat-question').fill('上一局等待的问题');page.locator('[data-chat=send]').click()
    page.wait_for_function('!!ClockBridge.state().advisor.chat.waiting')
    old_request=page.evaluate('ClockBridge.state().advisor.chat.waiting')
    page.locator('[data-action=new]').click();page.locator('[data-action=new-save]').click()
    page.locator('[data-action=advisor-chat]').first.click()
    assert page.locator('.chat-message').count()==0
    assert page.locator('#chat-question').input_value()==''
    assert page.locator('#chat-cue').input_value()==''
    page.wait_for_function('''async()=>{const b=await (await fetch('/api/bootstrap')).json();const v=await (await fetch('/api/chat-requests',{headers:{'x-clock-token':b.token}})).json();return v.requests.length===0}''')
    stale_status=page.evaluate('''async(r)=>{const b=await (await fetch('/api/bootstrap')).json();return (await fetch('/api/chat-reply',{method:'POST',headers:{'x-clock-token':b.token,'Content-Type':'application/json'},body:JSON.stringify({id:r.id,revision:r.revision,text:'旧回答'})})).status}''',old_request)
    assert stale_status==409
    page.locator('#chat-channel').select_option('model')
    page.locator('#chat-question').fill('跨局慢回答');page.locator('[data-chat=send]').click()
    page.wait_for_function('ClockBridge.state().advisor.chat.messages.some(m=>m.content==="跨局慢回答")')
    page.locator('[data-action=new]').click();page.locator('[data-action=new-save]').click()
    page.locator('[data-action=advisor-chat]').first.click()
    assert page.locator('[data-chat=send]').is_enabled()
    slow_release.set();page.wait_for_timeout(600)
    assert page.locator('.chat-message').count()==0
    assert page.locator('#chat-question').input_value()==''
    page.locator('#chat-question').fill('新局问题');page.locator('[data-chat=send]').click()
    page.locator('.chat-message.assistant').wait_for()
    page.reload();page.locator('[data-action=advisor-chat]').first.click()
    assert page.locator('.chat-message.user').count()==1
    # Switching the script retains the game ID, but must start a fresh chat session.
    retained_game=page.evaluate('ClockBridge.state().id')
    page.locator('#chat-channel').select_option('trae')
    page.locator('#chat-question').fill('切换剧本前的问题');page.locator('[data-chat=send]').click()
    page.wait_for_function('!!ClockBridge.state().advisor.chat.waiting')
    switched_request=page.evaluate('ClockBridge.state().advisor.chat.waiting')
    page.locator('[data-action=library]').click()
    page.locator('#library-script').select_option('tb');page.locator('[data-action=script-change]').click()
    assert page.evaluate('ClockBridge.state().id')==retained_game
    page.locator('[data-action=close-modal]').first.click();page.locator('[data-action=advisor-chat]').first.click()
    assert page.locator('.chat-message').count()==0
    assert page.locator('#chat-question').input_value()==''
    assert page.locator('#chat-cue').input_value()==''
    assert page.locator('[data-chat=send]').is_enabled()
    page.wait_for_function('''async()=>{const b=await (await fetch('/api/bootstrap')).json();return (await (await fetch('/api/chat-requests',{headers:{'x-clock-token':b.token}})).json()).requests.length===0}''')
    assert page.evaluate('''async(r)=>{const b=await (await fetch('/api/bootstrap')).json();return (await fetch('/api/chat-reply',{method:'POST',headers:{'x-clock-token':b.token,'Content-Type':'application/json'},body:JSON.stringify({id:r.id,revision:r.revision,text:'旧剧本回写'})})).status}''',switched_request)==409
    slow_release.clear()
    page.locator('#chat-channel').select_option('model')
    page.locator('#chat-question').fill('跨局慢回答');page.locator('[data-chat=send]').click()
    page.wait_for_function('ClockBridge.state().advisor.chat.messages.some(m=>m.content==="跨局慢回答")')
    page.locator('[data-action=library]').click()
    page.locator('#library-script').select_option('snv');page.locator('[data-action=script-change]').click()
    page.locator('[data-action=close-modal]').first.click();page.locator('[data-action=advisor-chat]').first.click()
    with page.expect_response(lambda r:r.url.endswith('/api/chat')) as obsolete:
        slow_release.set()
    assert obsolete.value.status==409
    assert page.locator('.chat-message').count()==0
    assert page.locator('#chat-question').input_value()==''
    assert page.locator('.chat-room .advisor-error').count()==0
    # Preparing another bag in setup also retains the game ID.
    page.evaluate('ClockBridge.mutate(s=>{s.advisor.chat.messages=[{role:"user",content:"旧角色袋问题"}];s.advisor.chat.draft="旧草稿";s.advisor.chat.cue="旧展示信息"})')
    page.locator('[data-action=draw-settings]').first.click()
    page.locator('[data-action=draw-generate]').click();page.locator('[data-action=draw-prepare]').click()
    assert page.evaluate('ClockBridge.state().id')==retained_game
    page.locator('[data-action=draw-apply]').click();page.locator('[data-action=advisor-chat]').first.click()
    assert page.locator('.chat-message').count()==0
    assert page.locator('#chat-question').input_value()==''
    assert page.locator('#chat-cue').input_value()==''
    page.reload();page.locator('[data-action=advisor-chat]').first.click()
    assert page.locator('.chat-message').count()==0
    assert page.locator('#chat-question').input_value()==''
    def seed_chat():
        page.evaluate('ClockBridge.mutate(s=>{s.advisor.chat={messages:[{role:"user",content:"旧角色袋问题"}],draft:"旧草稿",cue:"旧展示信息",channel:"model"}})')
    def clean_chat():
        page.locator('[data-action=advisor-chat]').first.click()
        assert page.locator('.chat-message').count()==0
        assert page.locator('#chat-question').input_value()==''
        assert page.locator('#chat-cue').input_value()==''
    seed_chat()
    page.locator('[data-action=draw-settings]').first.click()
    page.locator('[data-action=draw-redraw]').click();page.locator('[data-action=draw-redraw-confirm]').click()
    page.locator('[data-action=close-modal]').first.click();clean_chat()
    seed_chat()
    page.evaluate('ClockBridge.mutate(s=>ClockEngine.assign(s,"p1","washerwoman"))')
    assert page.locator('.chat-message').count()==1
    page.locator('[data-action=library]').click()
    page.locator('#overlay-root [data-action=catalog-open]').click();page.locator('#catalog-search').fill('心理博弈v8.0.0')
    page.locator('[data-action=catalog-detail]').first.click();page.locator('[data-action=catalog-use]').click()
    page.locator('[data-action=close-modal]').first.click();clean_chat()
    seed_chat()
    script_file=Path(temp.name)/'chat-reset-script.json'
    script_file.write_text(json.dumps([{'id':'_meta','name':'聊天重置测试'},'washerwoman','librarian','investigator','chef','empath','fortuneteller','monk','poisoner','spy','imp']))
    page.locator('[data-action=library]').click()
    with page.expect_file_chooser() as chooser:page.locator('[data-action=script-import]').click()
    chooser.value.set_files(script_file)
    page.wait_for_function('ClockBridge.state().scriptTitle==="聊天重置测试"')
    clean_chat()
    layout_checks=0
    for width in [360,390,420,600,700,768,820,980,981,1100,1280,1366,1440,1920,2560]:
        page.set_viewport_size({'width':width,'height':900})
        for count in range(5,31):
            page.evaluate('''n=>{ClockBridge.ui().mobileView='board';ClockBridge.ui().chatOpen=true;ClockBridge.mutate(s=>{Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,ClockEngine.create(n,'tb'))})}''',count)
            failure=page.evaluate('''()=>{const map=document.querySelector('.board-map').getBoundingClientRect(),seats=[...document.querySelectorAll('.seat')].map(el=>el.getBoundingClientRect());for(let i=0;i<seats.length;i++){const a=seats[i];if(a.left<map.left-1||a.right>map.right+1||a.top<map.top-1||a.bottom>map.bottom+1)return 'seat outside map';for(let j=0;j<i;j++){const b=seats[j];if(a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)return 'seat overlap'}}if(innerWidth>980){const dock=document.querySelector('#chat-dock').getBoundingClientRect(),send=document.querySelector('[data-chat=send]').getBoundingClientRect();if(send.bottom>dock.bottom||send.top<dock.top)return 'send button outside dock';if(map.bottom>dock.top)return 'dock overlaps map'}return ''}''')
            assert not failure,(width,count,failure)
            layout_checks+=1
    page.set_viewport_size({'width':1440,'height':900})
    page.locator('[data-chat=toggle]').click()
    assert page.locator('#chat-dock').evaluate('el=>el.classList.contains("collapsed")')
    assert page.locator('.chat-room').count()==0
    page.locator('[data-action=advisor-chat]').first.click()
    assert page.locator('#chat-question').is_visible()
    assert layout_checks==390
    assert not errors,errors
    offline=browser.new_context(offline=True).new_page()
    offline.goto((ROOT.parent/'钟楼说书人-离线版.html').as_uri())
    offline.locator('[data-action=advisor-chat]').first.click()
    offline.locator('#chat-question').fill('离线模型问题');offline.locator('[data-chat=send]').click()
    offline.locator('.advisor-error').filter(has_text='启动脚本').wait_for()
    assert offline.locator('script[src],link[rel=stylesheet]').count()==0
    browser.close()
print('PASS chat browser: model, TRAE, refresh, role cue, cross-game stale guards, public privacy, 8 screenshots, 390 seat layouts, collapse; screenshots',OUT)
