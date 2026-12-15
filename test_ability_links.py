import atexit,re,subprocess,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
tmp=tempfile.TemporaryDirectory(prefix='clock-links-')
service=subprocess.Popen(['node','--input-type=module','-e',"import {startServer} from './server.mjs';startServer({port:0,localDir:process.argv[1]});",tmp.name],cwd=ROOT,stdout=subprocess.PIPE,text=True)
URL=re.search(r'http://localhost:\d+',service.stdout.readline()).group()
def cleanup():
    service.terminate();service.wait(timeout=10);tmp.cleanup()
atexit.register(cleanup)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True);page=browser.new_page(viewport={'width':1366,'height':900});errors=[]
    page.set_default_timeout(5000);page.on('pageerror',lambda e:errors.append(str(e)));page.goto(URL)
    def setup(roles,phase='night'):
        page.evaluate('''({roles,phase})=>{const s=ClockEngine.create(roles.length,'custom');roles.forEach((r,i)=>ClockEngine.assign(s,s.players[i].id,r));s.phase=phase;s.round=1;s.bluffs=['monk','empath','washerwoman'];ClockEffects.sync(s);ClockBridge.mutate(old=>{Object.keys(old).forEach(k=>delete old[k]);Object.assign(old,s)});ClockBridge.ui().tab='player';ClockBridge.ui().selected='p1';ClockBridge.ui().step='';ClockBridge.render()}''',{'roles':roles,'phase':phase})
    setup(['amnesiac','widow','chef','poisoner','imp'])
    page.evaluate("ClockBridge.mutate(s=>ClockEffects.mark(s,'p3','寡妇 · 中毒','p2','poison','source','widow-poison'))")
    page.locator('[data-action=flow-open]').click();page.locator('[data-action=flow-next]').click()
    page.locator('#flow-role-scope').select_option('all');page.locator('#flow-role1').select_option('preacher')
    for _ in range(4):page.locator('[data-action=flow-next]').click()
    assert page.locator('.flow-action').inner_text().find('传教士')>=0
    page.locator('[data-action=flow-next]').click();page.locator('[data-action=flow-target][data-id=p2]').click();page.locator('[data-action=flow-next]').click()
    assert '确认后失去能力' in page.locator('.flow-action').inner_text()
    page.locator('[data-action=flow-next]').click()
    assert page.evaluate("ClockEffects.disabled(ClockBridge.state(),ClockBridge.state().players[1])")
    assert not page.evaluate("ClockEffects.impaired(ClockBridge.state(),ClockBridge.state().players[2])")
    assert '传教士选中了你' in page.locator('#flow-result').input_value()
    page.reload();assert '传教士选中了你' in page.locator('#flow-result').input_value()
    page.locator('[data-action=flow-back]').click();assert page.evaluate("ClockEffects.impaired(ClockBridge.state(),ClockBridge.state().players[2])")
    page.locator('[data-action=flow-next]').click()
    for width,height in [(1366,900),(390,844)]:
        page.set_viewport_size({'width':width,'height':height});page.evaluate("ClockBridge.ui().mobileView='panel';ClockBridge.render()")
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        page.screenshot(path=f'/tmp/clocktower-preacher-{width}.png')
    page.set_viewport_size({'width':1366,'height':900})
    setup(['amnesiac','widow','chef','poisoner','imp','monk','empath'])
    page.reload()
    page.evaluate("ClockBridge.mutate(s=>ClockEngine.assign(s,'p1','poppygrower','',true));ClockBridge.ui().tab='night';ClockBridge.ui().step='demon-info';ClockBridge.render()")
    assert not page.locator('[data-action=step][data-key=minion-info]').count()
    assert '不告知爪牙或恶魔名单' in page.locator('.action-box').inner_text()
    assert '爪牙：' not in page.locator('.action-box').inner_text()
    assert '恶魔伪装' in page.locator('.action-box').inner_text()
    page.evaluate("ClockBridge.mutate(s=>{ClockEngine.death(s,'p2');ClockEngine.death(s,'p3');s.players[2].ghost=false})")
    page.locator('.header [data-action=public]').click()
    assert '身份未公开' not in page.locator('#app').inner_text()
    for width,height in [(1366,900),(390,844)]:
        page.set_viewport_size({'width':width,'height':height});page.screenshot(path=f'/tmp/clocktower-public-223-{width}.png')
        names=page.locator('.seat-name').all_text_contents();assert names==[f'{i}号玩家' for i in range(1,8)],names
        assert page.locator('.seat[data-id=p2]').inner_text()=='死亡\n有票\n2号玩家'
        assert page.locator('.seat[data-id=p3]').inner_text()=='死亡\n无票\n3号玩家'
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert '角色' not in page.locator('.public-panel').inner_text()
    offline=browser.new_context(offline=True).new_page();offline.goto((ROOT.parent/'钟楼说书人-离线版.html').as_uri())
    assert offline.evaluate("()=>{const s=ClockEngine.create(5);return typeof ClockEffects.disabled==='function'&&ClockEngine.playerName(s,s.players[0])==='1号玩家'}")
    assert not errors,errors;browser.close()
print('PASS browser: amnesiac/preacher, widow cure, refresh, undo, poppy no recognition and bluffs, public labels, mobile, offline')
