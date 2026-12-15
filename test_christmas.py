"""Exercise the Christmas board in real Chromium, including the distributed file."""
import atexit, re, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
tmp=tempfile.TemporaryDirectory(prefix='clock-christmas-')
service=subprocess.Popen(['node','--input-type=module','-e',"import {startServer} from './server.mjs';startServer({port:0,localDir:process.argv[1]});",tmp.name],cwd=ROOT,stdout=subprocess.PIPE,text=True)
URL=re.search(r'http://localhost:\d+',service.stdout.readline()).group()
def cleanup():
    service.terminate();service.wait(timeout=10);tmp.cleanup()
atexit.register(cleanup)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    for offline in [False,True]:
        context=browser.new_context(offline=offline,viewport={'width':1366,'height':900})
        page=context.new_page();page.set_default_timeout(7000)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto((ROOT.parent/'钟楼说书人-离线版.html').as_uri() if offline else URL)
        page.evaluate("ClockBridge.ui().importMode='script'")
        page.locator('#import-file').set_input_files(str(ROOT/'data'/'christmas-v3.2.json'))
        page.wait_for_function("ClockBridge.state().scriptTitle==='圣诞夜惊魂v3.2'")
        assert page.evaluate('ClockBridge.state().customRoles.length')==26
        assert page.evaluate("ClockBridge.state().customRoles.find(r=>r.name==='气球驾驶员').ability.includes('直到')")
        assert page.evaluate("ClockBridge.state().globalReminders.at(-1).detail.includes('卡扎力&莽夫')")
        def seed(mode):
            page.evaluate("""mode=>{const d=CLOCK_DATA.scripts['nbr-61c2dbfac845b22b'],s=ClockEngine.create(7,'custom'),roles=ClockDraw.scriptRoles(d),id=name=>roles.find(r=>r.name===name).id;s.customRoles=roles;s.scriptTitle=d.name;['舞蛇人','筑梦师','贵族','刺客','寡妇','莽夫','旅店老板'].forEach((name,i)=>ClockEngine.assign(s,'p'+(i+1),id(name)));s.phase='night';s.round=2;
              if(mode==='hostage'){s.players[1].demonRole=id('人质先生');s.players[1].team='evil';s.hostageSetup={role:id('人质先生'),resolved:true,target:'p2',originalRole:s.players[1].role};}
              if(mode==='kaidou')ClockEngine.assign(s,'p1',id('怪盗'));
              if(mode==='tea'){ClockEngine.assign(s,'p1',id('帽匠'));ClockEngine.assign(s,'p2',id('卡扎力'));s.phase='day';ClockEngine.death(s,'p1');ClockEngine.next(s);}
              ClockBridge.mutate(old=>{Object.keys(old).forEach(k=>delete old[k]);Object.assign(old,s)});ClockBridge.ui().tab='night';ClockBridge.ui().step=mode==='hostage'?'p2:'+id('人质先生'):mode==='kaidou'?'p1:'+id('怪盗'):'';ClockBridge.render();}""",mode)
        def next_step():page.locator('.panel [data-action=flow-next]').click()
        seed('hostage')
        page.locator('.header [data-action=public]').click()
        assert page.locator('.public-panel').count()==1
        assert page.locator('.flow-heading').count()==0
        assert '筑梦师' not in page.locator('#app').inner_text()
        assert '人质先生' not in page.locator('#app').inner_text()
        page.locator('.header [data-action=public]').click()
        assert '人质先生' in page.locator('.flow-heading').inner_text()
        next_step();page.locator('[data-action=flow-target][data-id=p3]').click();next_step()
        page.locator('#flow-outcome').select_option(label='存活');next_step();next_step()
        assert page.evaluate("ClockBridge.state().completed.includes('p2:'+ClockBridge.state().hostageSetup.role)")
        assert page.evaluate("ClockEngine.night(ClockBridge.state()).filter(x=>x.pid==='p2').length===2")
        page.reload();assert page.evaluate("ClockBridge.state().players[1].demonRole===ClockBridge.state().hostageSetup.role")
        seed('kaidou');next_step();page.locator('#flow-option').select_option(label='选择角色');next_step()
        role=page.evaluate("ClockBridge.state().customRoles.find(r=>r.name==='人质先生').id")
        page.locator('#flow-role1').select_option(role);next_step();next_step()
        assert '怪盗获得了人质先生' in page.locator('#flow-result').input_value()
        next_step();next_step()
        assert page.evaluate("ClockBridge.state().players[0].kaidouAbility")
        page.reload();page.get_by_text('公开公告 · 1 条',exact=True).click();assert '怪盗获得了人质先生' in page.locator('.panel').inner_text()
        seed('tea');assert page.locator('[data-action=christmas-tea]').count()==3
        before=page.evaluate("ClockBridge.state().players[3].role")
        page.locator('[data-action=christmas-tea][data-id=p4]').click()
        assert page.evaluate("ClockBridge.state().hatterTea.done.includes('p4')")
        assert page.evaluate("ClockBridge.state().players[3].role")==before
        page.reload();assert page.locator('[data-action=christmas-tea]').count()==2
        for width in [390,768,1366]:
            page.set_viewport_size({'width':width,'height':900})
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        page.screenshot(path=f'/tmp/clocktower-christmas-{offline}.png',full_page=True)
        assert not errors,errors
        print('PASS Christmas browser: independent hostage action, kaidou announcement, tea, reload, 3 widths, offline=',offline)
        context.close()
    browser.close()
