"""Exercise recognition preparation, private draws and hostage setup in Chromium."""
import atexit, json, re, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
tmp=tempfile.TemporaryDirectory(prefix='clock-recognition-')
service=subprocess.Popen(['node','--input-type=module','-e',"import {startServer} from './server.mjs';startServer({port:0,localDir:process.argv[1]});",tmp.name],cwd=ROOT,stdout=subprocess.PIPE,text=True)
URL=re.search(r'http://localhost:\d+',service.stdout.readline()).group()
def cleanup():
    service.terminate();service.wait(timeout=10);tmp.cleanup()
atexit.register(cleanup)
host=next(r for r in json.loads((ROOT/'data/scripts/nbr-61c2dbfac845b22b.json').read_text())['payload'] if isinstance(r,dict) and r.get('name')=='人质先生')
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    page=browser.new_page(viewport={'width':1366,'height':900});page.set_default_timeout(5000)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(URL)
    def seed(role,extra=None):
        page.evaluate("""({role,extra})=>{const s=ClockEngine.create(5);s.customRoles=extra?[extra]:[];s.draw=ClockAllocation.initial();s.draw.scope='all';s.draw.fixed={p1:role};ClockAllocation.prepare(s,[role,'chef','empath','soldier',role==='lunatic'?'poisoner':'imp']);ClockBridge.mutate(x=>{Object.keys(x).forEach(k=>delete x[k]);Object.assign(x,s);});ClockDraw.prepared();}""",{'role':role,'extra':extra})
    for role in ['drunk','lunatic','marionette','wudaozhe','daocaoren_taiyi','wanou_taiyi','shuangshenghua_taiyi',host['id']]:
        seed(role,host if role==host['id'] else None)
        select=page.locator('[data-cover="'+role+'"]');assert select.count()==1
        options=select.locator('option').evaluate_all('(nodes)=>nodes.map(n=>n.value).filter(Boolean)')
        assert options;chosen=options[-1];select.select_option(chosen)
        name=page.evaluate('(id)=>ClockEngine.role(ClockBridge.state(),id).name',chosen)
        actual=page.evaluate('(id)=>ClockEngine.role(ClockBridge.state(),id).name',role)
        page.locator('[data-action=draw-start]').click();page.locator('[data-action=draw-seat][data-id=p1]').click()
        page.locator('[data-action=draw-card]').first.click()
        assert page.locator('.draw-content h1').inner_text()==name
        assert actual not in page.locator('#app').inner_text()
        page.reload();assert page.locator('.draw-content h1').inner_text()==name
        page.locator('[data-action=draw-back]').click();page.locator('[data-action=draw-card]').last.click()
        assert page.locator('.draw-content h1').inner_text()==name
        page.locator('[data-action=draw-confirm]').click()
        p=page.evaluate('ClockBridge.state().players[0]')
        if role==host['id']:assert p['role']==chosen and p['team']=='good' and not p['shownRole']
        else:assert p['role']==role and p['shownRole']==chosen
        page.locator('[data-action=draw-return]').click();page.locator('[data-action=draw-return-confirm]').click()
        print('PASS private draw / edit / retry / reload:',actual,'→',name)
    seed(host['id'],host);page.locator('[data-action=draw-apply]').click()
    page.evaluate("""()=>{ClockBridge.mutate(s=>ClockEngine.next(s));ClockBridge.ui().tab='night';ClockBridge.ui().step='hostage-setup';ClockBridge.render();}""")
    assert '首夜选定人质' in page.locator('.action-box').inner_text()
    target=page.evaluate('ClockBridge.state().players.find(p=>p.team==="good"&&p.id!=="p1").id')
    page.locator('.action-box [data-action=target][data-id="'+target+'"]').click();page.locator('.action-box [data-action=complete]').click()
    assert page.evaluate('(id)=>ClockBridge.state().players.find(p=>p.id===id).demonRole',target)==host['id']
    page.reload();assert page.evaluate('ClockBridge.state().hostageSetup.resolved')
    print('PASS hostage direct assignment / first-night selection / reload')
    page.set_viewport_size({'width':390,'height':844});seed('drunk')
    assert page.locator('[data-cover=drunk]').is_visible()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.screenshot(path='/tmp/clocktower-recognition-mobile.png',full_page=True)
    assert not errors,errors
    browser.close()
