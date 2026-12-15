"""Exercise real information/award forms and persistence at desktop/mobile sizes."""
import atexit, json, re, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
runtime=tempfile.TemporaryDirectory(prefix='clock-info-')
service=subprocess.Popen(['node','--input-type=module','-e',"import {startServer} from './server.mjs';startServer({port:0,localDir:process.argv[1]});",runtime.name],cwd=ROOT,stdout=subprocess.PIPE,text=True)
def cleanup():
    service.terminate(); service.wait(timeout=10);runtime.cleanup()
atexit.register(cleanup)
URL=re.search(r'http://localhost:\d+',service.stdout.readline()).group(0)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    page=browser.new_page(viewport={'width':1440,'height':1000});errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(URL+'/?v=information-2.3')
    # A fresh Jiangcheng fixture provides real raw script roles and 10 assigned seats.
    page.evaluate('''()=>{const E=ClockEngine,B=ClockBridge,s=E.create(10,'custom');s.customRoles=ClockDraw.scriptRoles(CLOCK_DATA.scripts['nbr-76393e802797b7ec'],s);s.scriptTitle='江城★决';const names=['厨师','占卜师','筑梦师','僧侣','女裁缝','神谕者','陌客','教父','红唇女郎','涡流'];names.forEach((n,i)=>{const r=s.customRoles.find(r=>r.name===n);if(!r)throw Error('Missing script role '+n);E.assign(s,'p'+(i+1),r.id);});E.next(s);E.next(s);localStorage.setItem('clocktower-storyteller-v1',JSON.stringify(s));}''')
    page.reload();page.locator('[data-action=advisor-open]').click();page.locator('[data-information=open]').click()
    assert page.locator('.information-panel').count()==1
    page.get_by_text('① 补录玩家公开信息',exact=True).click()
    form=page.locator('#information-claim');form.locator('[name=text]').fill('我公开说昨夜查了 10 号，得到恶魔关系成立。')
    form.locator('[name=type]').select_option('demon');form.locator('[name=targets][value=p10]').check()
    form.locator('[name=reliability]').select_option('reliable');form.locator('[name=reason]').fill('核验本条关系的裁定记录；仅作结构化候选。')
    form.get_by_role('button',name='保存公开信息').click()
    assert page.locator('.information-chains article').count()==1
    assert '10号' in page.locator('.information-panel').inner_text()
    page.get_by_text('② 记录关键选择与贡献证据',exact=True).click()
    form=page.locator('#information-decision');form.locator('[name=text]').fill('推动大家核验并提名 10 号')
    form.locator('[name=knowledge]').fill('已公开的 10 号线索，尚未获知实际身份')
    form.locator('[name=reason]').fill('经说书人核验，提名与讨论使善良获得关键突破')
    form.locator('[name=references]').first.check();form.locator('[name=impact]').select_option('3');form.locator('[name=confirmed]').check()
    form.get_by_role('button',name='保存选择与后果').click()
    assert '推动大家核验' in page.locator('.information-chains').inner_text()
    assert page.evaluate('ClockBridge.state().information.decisions.length')==1
    page.evaluate("ClockBridge.mutate(s=>{s.winner='good';s.endReason='测试复盘';})")
    assert '1号' in page.locator('.information-verdict article').first.inner_text()
    page.get_by_text('说书人最终裁定 / 不评选',exact=True).click()
    form=page.locator('#information-awards');form.locator('[name=maqui]').select_option('none');form.locator('[name=maqui-reason]').fill('邪恶方无足够可归责证据')
    form.get_by_role('button',name='保存最终裁定').click()
    assert '说书人裁定不评选' in page.locator('.information-verdict').inner_text()
    page.reload();page.locator('[data-action=advisor-open]').click();page.locator('[data-information=open]').click()
    assert page.locator('.information-chains article').count()==1
    assert page.evaluate('ClockBridge.state().information.awards.maqui.none')
    # An unrelated advisor render must preserve an in-progress input and selection.
    page.get_by_text('① 补录玩家公开信息',exact=True).click()
    page.locator('#information-claim [name=text]').fill('尚未提交的草稿')
    page.locator('#information-claim [name=targets][value=p3]').check()
    page.evaluate('ClockAdvisorUI.render()')
    assert page.locator('#information-claim [name=text]').input_value()=='尚未提交的草稿'
    assert page.locator('#information-claim [name=targets][value=p3]').is_checked()
    page.locator('.information-chains').screenshot(path=str(ROOT/'docs/images/42-information-chain.png'))
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(700)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.locator('.information-verdict').screenshot(path=str(ROOT/'docs/images/43-mvp-maqui.png'))
    # Navigation must not get stuck in the information panel.
    page.locator('[data-action=advisor-assessment]').click()
    assert page.locator('.advisor-verdict').count()==1 and page.locator('.information-panel').count()==0
    page.locator('[data-information=open]').click();page.locator('.header [data-action=public]').click()
    assert page.locator('.information-panel,[data-information=open]').count()==0
    assert '马奎' not in page.locator('#app').inner_text()
    page.locator('.header [data-action=public]').click();page.locator('[data-action=advisor-open]').click();page.locator('[data-information=open]').click()
    page.locator('[data-information=delete-claim]').click()
    assert page.locator('.information-chains article').count()==0
    assert page.evaluate('ClockInformation.awards(ClockBridge.state()).mvp.ids.length')==0
    assert not errors,errors
    print(json.dumps({'desktop':True,'mobile':True,'Jiangcheng':True,'forms':True,'persist':True,'awards':True,'publicPrivacy':True,'deletedEvidenceNotScored':True,'pageErrors':errors},ensure_ascii=False))
    browser.close()
