"""Browser validation of private advisor, persisted scoring and local model UI."""
import json
import atexit
import re
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT=Path('/tmp/clocktower-advisor-browser')
OUT.mkdir(exist_ok=True)
runtime=tempfile.TemporaryDirectory(prefix='clocktower-ui-test-')
service=subprocess.Popen(['node','--input-type=module','-e',"import {startServer} from './server.mjs';startServer({port:0,localDir:process.argv[1]});",runtime.name],cwd=Path(__file__).resolve().parent,stdout=subprocess.PIPE,text=True)
def cleanup():
    service.terminate()
    service.wait(timeout=10)
    runtime.cleanup()
atexit.register(cleanup)
URL=re.search(r'http://localhost:\d+',service.stdout.readline()).group(0)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    page=browser.new_page(viewport={'width':1366,'height':768})
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(URL+'/?v=model-advisor')
    page.locator('[data-action=advisor-open]').click()
    assert page.locator('.advisor-verdict').count()==1
    assert page.locator('.advisor-table tbody tr').count()>=10
    assert page.evaluate('document.documentElement.scrollHeight<=innerHeight+1')
    page.locator('[data-action=advisor-settings]').click()
    page.get_by_text('高级：使用自己的 API / 本地模型',exact=True).click()
    page.wait_for_function('document.querySelector("#advisor-provider")!==null')
    page.locator('#advisor-provider').select_option('custom')
    page.locator('#advisor-model').fill('test-model')
    page.locator('#advisor-key').fill('BROWSER_FIXTURE_NOT_REAL')
    page.locator('[data-action=advisor-save-model]').click()
    page.wait_for_function('document.querySelector("#advisor-key").placeholder.includes("已保存")')
    assert 'BROWSER_FIXTURE_NOT_REAL' not in page.locator('#app').inner_html()
    assert 'BROWSER_FIXTURE_NOT_REAL' not in page.evaluate('JSON.stringify(ClockBridge.state())')
    page.locator('[data-action=advisor-assessment]').click()
    page.locator('summary').filter(has_text='评分依据与校准').click()
    page.locator('[data-advisor-weight=capacity]').fill('0')
    page.locator('[data-action=advisor-calibrate]').click()
    assert page.evaluate('ClockBridge.state().advisor.weights.capacity')==0
    page.reload()
    page.locator('[data-action=advisor-open]').click()
    assert page.evaluate('ClockBridge.state().advisor.weights.capacity')==0
    page.locator('[data-action=public]').first.click()
    assert page.locator('.advisor,[data-action=advisor-open]').count()==0
    assert '局势指数' not in page.locator('#app').inner_text()
    assert '寡妇' not in page.locator('#app').inner_text()
    page.locator('.header [data-action=public]').click()
    page.locator('[data-action=advisor-open]').click()
    page.screenshot(path=str(OUT/'advisor-desktop.png'))
    page.set_viewport_size({'width':390,'height':844})
    page.wait_for_timeout(250)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert page.locator('.advisor-verdict').is_visible()
    page.screenshot(path=str(OUT/'advisor-mobile.png'))
    # Three complete simulations: record every scheduled night ability, votes,
    # executions, transitions, final manual win and original-role preservation.
    for n,script in [(10,'tb'),(12,'bmr'),(14,'snv')]:
        result=page.evaluate('''([n,script])=>{
            const E=ClockEngine,A=ClockAdvisor,B=ClockBridge;
            const s=E.create(n,script);const all=E.getRoles(s).filter(r=>r.edition===script);
            const roles=['townsfolk','outsider','minion','demon'].flatMap((team,i)=>all.filter(r=>r.team===team).slice(0,E.expected(s)[i]));
            roles.forEach((r,i)=>E.assign(s,s.players[i].id,r.id));E.next(s);
            for(let round=1;round<=3;round++){
                for(const item of E.night(s)) E.complete(s,item.key,item.pid?[s.players[0].id]:[],'线下已执行，记录结果');
                E.next(s);const from=s.players.find(p=>p.alive),to=[...s.players].reverse().find(p=>p.alive&&p.id!==from.id);
                E.nominate(s,from.id,to.id);s.players.filter(p=>p.alive).slice(0,s.vote.threshold).forEach(p=>E.toggleVote(s,p.id));E.finalize(s);E.execute(s);
                if(round<3)E.next(s);
            }
            s.winner='good';B.mutate(x=>{Object.keys(x).forEach(k=>delete x[k]);Object.assign(x,s)});
            return {original:Object.keys(s.advisor.original).length,daily:A.assess(s).daily.length,winner:A.assess(s).label,nightRecords:s.nightRecords.length,timeline:s.advisor.timeline.length};
        }''',[n,script])
        assert result['original']==n and result['daily']==3 and result['winner']=='善良已获胜',result
        assert result['timeline']>=5 and result['nightRecords']>0,result
        page.locator('[data-action=advisor-open]').click()
        assert '善良已获胜' in page.locator('.advisor-verdict').inner_text()
        print('PASS complete simulation',script,n,result)
    # 14-seat compact ring remains visible without overlapping at desktop sizes.
    for width,height in [(1366,768),(1440,900),(390,844)]:
        page.set_viewport_size({'width':width,'height':height})
        page.evaluate("ClockBridge.ui().mobileView='board';ClockBridge.render()")
        page.wait_for_timeout(250)
        bounds=page.evaluate('''()=>{
            const map=document.querySelector('.board-map').getBoundingClientRect(),cards=[...document.querySelectorAll('.seat')].map(x=>x.getBoundingClientRect());
            return {overflow:document.documentElement.scrollWidth>innerWidth,overlap:cards.some((a,i)=>cards.slice(0,i).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)),outside:cards.some(a=>a.left<map.left-1||a.right>map.right+1||a.top<map.top-1||a.bottom>map.bottom+1),grid:document.querySelector('.board-map').classList.contains('grid')};
        }''')
        assert not bounds['overflow'] and not bounds['overlap'] and not bounds['outside'],(width,bounds)
        if width>=1366: assert not bounds['grid'],(width,bounds)
    assert not errors,errors
    # Portable artifact: no connection required for scores; clear explanation for models.
    context=browser.new_context(offline=True,viewport={'width':1366,'height':768})
    offline=context.new_page()
    offline.goto((Path(__file__).resolve().parent.parent/'钟楼说书人-离线版.html').as_uri())
    offline.locator('[data-action=advisor-open]').click()
    assert offline.locator('.advisor-verdict').is_visible()
    offline.locator('[data-action=advisor-settings]').click()
    offline.wait_for_function('document.querySelector(".advisor-error")!==null')
    assert '启动脚本' in offline.locator('.advisor-error').inner_text()
    assert offline.locator('script[src],link[rel=stylesheet]').count()==0
    browser.close()
    print('PASS advisor UI, settings/key privacy, calibration/reload, public privacy, desktop/mobile, three full games, offline')
