"""Exercise full drawing, readable downloads, real AI API, offline and layouts."""
import atexit,json,re,subprocess,tempfile,threading,time
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
OUT=Path('/tmp/clocktower-recap-drawing');OUT.mkdir(exist_ok=True)
seen=[];model_delay=0
class Model(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_POST(self):
        data=json.loads(self.rfile.read(int(self.headers['Content-Length'])));seen.append(data)
        time.sleep(model_delay)
        content=json.dumps({'text':'本局善良阵营获胜。\n根据记录，恶魔死亡结束了游戏；此前的技能行动与提名结果已保存在复盘时间线中，未记录的发言不作推断。','playerInfo':''},ensure_ascii=False)
        self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(json.dumps({'choices':[{'message':{'content':content}}]},ensure_ascii=False).encode())
fixture=ThreadingHTTPServer(('127.0.0.1',0),Model);threading.Thread(target=fixture.serve_forever,daemon=True).start()
tmp=tempfile.TemporaryDirectory(prefix='clock-recap-')
service=subprocess.Popen(['node','--input-type=module','-e',"import {startServer} from './server.mjs';startServer({port:0,localDir:process.argv[1]});",tmp.name],cwd=ROOT,stdout=subprocess.PIPE,text=True)
URL=re.search(r'http://localhost:\d+',service.stdout.readline()).group()
def cleanup():service.terminate();service.wait(timeout=10);fixture.shutdown();tmp.cleanup()
atexit.register(cleanup)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True);page=browser.new_page(viewport={'width':1366,'height':900});page.set_default_timeout(10000);errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)));page.goto(URL)
    page.locator('[data-action=new]').click();page.locator('#new-title').fill('抽牌演示复盘');page.locator('#new-script').select_option('tb');page.locator('[data-action=new-save]').click()
    page.locator('[data-action=draw-settings]').click();page.locator('#draw-scope').select_option('all');page.get_by_text('固定座位与新手设置 · 10 人',exact=True).click();page.locator('[data-fixed=p5]').select_option('noble');page.locator('[data-newbie=p1]').check();page.locator('[data-newbie=p7]').check();page.locator('[data-action=draw-prepare]').click()
    assert page.locator('[data-action=draw-redraw]').inner_text()=='重新洗牌'
    page.locator('[data-action=draw-start]').click();page.locator('[data-action=draw-seat][data-id=p2]').click()
    assert page.locator('[data-action=draw-card]').count()==10
    page.locator('[data-action=draw-card][data-card="9"]').click();role=page.locator('.draw-content h1').inner_text();page.reload();assert page.locator('.draw-content h1').inner_text()==role
    page.locator('[data-action=draw-back]').click();assert page.locator('[data-action=draw-card]').count()==10
    page.locator('[data-action=draw-card][data-card="8"]').click();page.locator('[data-action=draw-confirm]').click()
    for i,pid in enumerate(['p5','p1','p7','p3','p4','p6','p8','p9','p10'],1):
        page.locator(f'[data-action=draw-seat][data-id={pid}]').click();assert page.locator('[data-action=draw-card]').count()==10-i
        assert page.locator('[data-action=draw-card][data-card="8"]').count()==0
        page.locator('[data-action=draw-card]').first.click()
        if pid=='p5':assert page.locator('.draw-content h1').inner_text()=='贵族'
        if pid in ['p1','p7']:assert page.evaluate('(pid)=>ClockAllocation.safe(ClockBridge.state(),ClockBridge.state().draw.assignments[pid])',pid)
        page.locator('[data-action=draw-confirm]').click()
    assert '所有玩家已确认身份' in page.locator('#app').inner_text()
    assert page.evaluate('ClockAllocation.availableCards(ClockBridge.state()).length')==0
    assert page.locator('.allocation-preview,.header').count()==0
    page.locator('[data-action=draw-return]').click();page.locator('[data-action=draw-return-confirm]').click()
    page.locator('[data-action=draw-settings]').click();assert page.locator('[data-action=draw-redraw]').inner_text()=='重新发牌'
    old_bag=page.evaluate('ClockBridge.state().draw.bag.slice().sort()');page.locator('[data-action=draw-redraw]').click();page.locator('[data-action=draw-redraw-confirm]').click()
    assert page.evaluate('ClockAllocation.availableCards(ClockBridge.state()).length')==10
    assert page.evaluate('ClockBridge.state().players.every(p=>!p.role)')
    assert page.evaluate('ClockBridge.state().draw.bag.slice().sort()')==old_bag
    assert page.evaluate('ClockBridge.state().draw.fixed.p5')=='noble'
    page.locator('[data-action=draw-apply]').click();assert page.evaluate('ClockBridge.state().players.every(p=>p.role)')
    print('PASS full random draw 10→0, reselect, pending refresh, fixed/newcomer restrictions, redraw and direct allocation')
    # Use the actual engine for two nights with completed flows, deaths and votes.
    page.evaluate('''()=>ClockBridge.mutate(s=>{ClockEngine.next(s);for(const x of ClockEngine.night(s))ClockEngine.complete(s,x.key,[],'线下已处理',true);ClockEngine.next(s);ClockEngine.nominate(s,'p1','p2');['p1','p2','p3','p4','p5','p6'].forEach(id=>ClockEngine.toggleVote(s,id));ClockEngine.finalize(s);ClockEngine.execute(s);ClockEngine.next(s);for(const x of ClockEngine.night(s))ClockEngine.complete(s,x.key,[],'线下已处理',true);const d=s.players.find(p=>ClockEngine.role(s,p.role)?.team==='demon'&&p.alive);if(d)ClockEngine.death(s,d.id,'恶魔死亡，结束游戏');})''')
    page.locator('[data-action=finish]').first.click();page.locator('#winner-reason').fill('恶魔死亡，且没有阻止善良获胜的能力');page.locator('[data-action=finish-save]').click()
    page.wait_for_function('!!ClockBridge.state().recap.notice');assert page.locator('#recap-summary').input_value().find('善良阵营获胜')>=0
    for action,filename in [('recap-html','演示复盘.html'),('recap-text','演示复盘.txt'),('export','演示存档.json')]:
        with page.expect_download() as info:page.locator(f'#overlay-root [data-action={action}]').click()
        info.value.save_as(OUT/filename)
    report=(OUT/'演示复盘.html').read_text();assert '完整事件时间线' in report and '6 票' in report and '恶魔死亡' in report
    # Give the user an actual readable sample from the export button.
    (ROOT.parent/'钟楼复盘-示例.html').write_text(report)
    assert json.loads((OUT/'演示存档.json').read_text())['recap']['source']=='local'
    page.locator('#recap-summary').fill('这是一段由说书人编辑并保存的复盘总结。');page.reload();page.locator('[data-action=finish]').first.click();assert page.locator('#recap-summary').input_value()=='这是一段由说书人编辑并保存的复盘总结。'
    for width in [1366,780,390]:
        page.set_viewport_size({'width':width,'height':900});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');page.screenshot(path=str(OUT/f'recap-{width}.png'))
    print('PASS readable HTML/TXT/JSON downloads, manual edits/reload, unconfigured AI fallback and desktop/mobile recap')
    page.set_viewport_size({'width':1366,'height':900});page.locator('[data-action=close-modal]').first.click();page.locator('[data-action=advisor-chat]').first.click();page.locator('[data-action=advisor-settings]').first.click()
    page.locator('#advisor-provider').select_option('custom');page.locator('#advisor-endpoint').fill(f'http://127.0.0.1:{fixture.server_port}/v1');page.locator('#advisor-model').fill('recap-fixture');page.locator('[data-action=advisor-save-model]').click();page.wait_for_function('document.querySelector("#advisor-model").value==="recap-fixture"')
    page.locator('[data-action=finish]').first.click();page.locator('[data-action=recap-ai]').click();page.wait_for_function('ClockBridge.state().recap.source==="ai"');assert '根据记录' in page.locator('#recap-summary').input_value();assert '\n' not in page.locator('#recap-summary').input_value()
    assert 'roleRules' in seen[-1]['messages'][1]['content'];assert '恶魔死亡' in seen[-1]['messages'][-1]['content'];assert '200–400' in seen[-1]['messages'][-1]['content']
    model_delay=.6;page.locator('[data-action=recap-ai]').click();page.locator('#recap-summary').fill('等待 AI 时编辑的内容不能被旧回复覆盖。');page.wait_for_timeout(1100);assert page.locator('#recap-summary').input_value()=='等待 AI 时编辑的内容不能被旧回复覆盖。'
    page.locator('[data-action=recap-ai]').click();page.locator('[data-action=close-modal]').first.click();page.locator('[data-action=new]').click();page.locator('[data-action=new-save]').click();page.wait_for_timeout(1100);assert not page.evaluate('!!ClockBridge.state().recap');assert not page.evaluate('!!ClockBridge.state().winner')
    print('PASS actual model API summary, rule/fact context, protection for manual edits and a new game during AI request')
    model_delay=0
    checks=0
    for n in range(5,31):
        page.evaluate('''n=>{ClockBridge.mutate(old=>{const s=ClockEngine.create(n);Object.keys(old).forEach(k=>delete old[k]);Object.assign(old,s)});ClockBridge.ui().tab='night';ClockBridge.ui().mobileView='board';ClockBridge.render()}''',n)
        for width in [360,390,414,480,540,600,700,780,900,980,1024,1100,1280,1440,1920]:
            page.set_viewport_size({'width':width,'height':1000});page.evaluate('ClockBridge.render()')
            page.wait_for_function('''()=>{const map=document.querySelector('.board-map');if(!map)return false;const m=map.getBoundingClientRect(),b=[...map.querySelectorAll('.seat')].map(x=>x.getBoundingClientRect());return b.every(a=>a.left>=m.left-1&&a.right<=m.right+1&&a.top>=m.top-1&&a.bottom<=m.bottom+1)&&b.every((a,i)=>b.slice(i+1).every(z=>Math.min(a.right,z.right)-Math.max(a.left,z.left)<=1||Math.min(a.bottom,z.bottom)-Math.max(a.top,z.top)<=1))}''')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(n,width);checks+=1
    print(f'PASS {checks} layouts, 5–30 players × 15 widths, no overlap/overflow')
    assert not errors,errors
    offline=browser.new_context(offline=True,viewport={'width':390,'height':844});op=offline.new_page();offline_errors=[];op.on('pageerror',lambda e:offline_errors.append(str(e)));op.goto((ROOT.parent/'钟楼说书人-离线版.html').as_uri())
    op.locator('[data-action=new]').click();op.locator('#new-count').fill('5');op.locator('#new-script').select_option('tb');op.locator('[data-action=new-save]').click();op.locator('[data-action=draw-settings]').click();op.locator('[data-action=draw-prepare]').click();op.locator('[data-action=draw-start]').click();op.locator('[data-action=draw-seat][data-id=p1]').click();assert op.locator('[data-action=draw-card]').count()==5;op.locator('[data-action=draw-card]').first.click();op.locator('[data-action=draw-confirm]').click();op.locator('[data-action=draw-seat][data-id=p2]').click();assert op.locator('[data-action=draw-card]').count()==4;op.locator('[data-action=draw-return]').click();op.locator('[data-action=draw-return-confirm]').click()
    op.locator('[data-action=tools]').first.click();op.locator('#overlay-root [data-action=finish]').click();op.locator('#winner-reason').fill('离线演示结束');op.locator('[data-action=finish-save]').click();op.wait_for_function('!!ClockBridge.state().recap.notice')
    with op.expect_download() as info:op.locator('[data-action=recap-html]').click()
    info.value.save_as(OUT/'离线复盘.html');assert '离线演示结束' in (OUT/'离线复盘.html').read_text();assert not offline_errors,offline_errors
    report_page=offline.new_page();report_page.goto((OUT/'演示复盘.html').as_uri());assert report_page.locator('h1').inner_text()=='抽牌演示复盘';assert report_page.locator('script,img,link').count()==0;assert report_page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');report_page.screenshot(path=str(OUT/'exported-report-mobile.png'),full_page=True)
    print('PASS actual offline file: shrinking card pool, local summary/export, standalone report without network')
    browser.close()
