"""Test script selection, player counts, quotas and random bags end to end."""
import atexit, re, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
tmp=tempfile.TemporaryDirectory(prefix='clock-setup-')
service=subprocess.Popen(['node','--input-type=module','-e',"import {startServer} from './server.mjs';startServer({port:0,localDir:process.argv[1]});",tmp.name],cwd=ROOT,stdout=subprocess.PIPE,text=True)
URL=re.search(r'http://localhost:\d+',service.stdout.readline()).group()
def cleanup():
    service.terminate();service.wait(timeout=10);tmp.cleanup()
atexit.register(cleanup)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    page=browser.new_page(viewport={'width':1366,'height':900})
    page.set_default_timeout(5000);errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)));page.goto(URL)
    def close():page.locator('[data-action=close-modal]').first.click()
    def choose(text):
        page.locator('.header [data-action=library]').click()
        page.locator('#overlay-root [data-action=catalog-open]').click()
        page.locator('#catalog-search').fill(text)
        page.locator('[data-action=catalog-detail]').first.click()
        page.locator('[data-action=catalog-use]').click()
        assert page.locator('#draw-count').count()==1
        assert text in page.locator('.modal-header').inner_text()
    def generate():
        page.locator('[data-action=draw-generate]').click()
        assert page.locator('#modal-error').inner_text()==''
        assert page.locator('[data-bag]:checked').count()==int(page.locator('#draw-count').input_value())
        return tuple(sorted(page.locator('[data-bag]:checked').evaluate_all('(nodes)=>nodes.map(n=>n.dataset.bag)')))
    def manual(counts):
        page.locator('#draw-count-mode').select_option('manual')
        for team,count in zip(['townsfolk','outsider','minion','demon'],counts):
            page.locator(f'[data-draw-count={team}]').fill(str(count));page.locator(f'[data-draw-count={team}]').press('Tab')
    choose('圣诞夜惊魂')
    assert '新建对局' in page.locator('[data-action=draw-prepare]').inner_text()
    before=page.evaluate('JSON.stringify(ClockBridge.state())')
    bags={generate() for _ in range(20)}
    assert len(bags)>1
    assert page.evaluate('JSON.stringify(ClockBridge.state())')==before
    close();assert page.evaluate('ClockBridge.state().phase')=='night'
    choose('圣诞夜惊魂')
    page.locator('#draw-count').fill('12');page.locator('#draw-count').press('Tab')
    assert page.locator('[data-fixed]').count()==12
    assert [node.input_value() for node in page.locator('[data-draw-count]').all()]==['7','2','2','1']
    generate()
    manual([7,2,2,1]);generate()
    # Change a quota: stale random bags must be cleared and a bad sum rejected.
    page.locator('[data-draw-count=townsfolk]').fill('8');page.locator('[data-draw-count=townsfolk]').press('Tab')
    assert page.locator('[data-bag]:checked').count()==0
    page.locator('[data-action=draw-generate]').click()
    assert '合计等于总人数' in page.locator('#modal-error').inner_text()
    page.locator('[data-draw-count=townsfolk]').fill('7');page.locator('[data-draw-count=townsfolk]').press('Tab');generate()
    # Manual swaps remain in the final bag.
    chosen=page.locator('.bag-group').first.locator('[data-bag]:checked').first
    removed=chosen.get_attribute('data-bag');chosen.uncheck()
    replacement=page.locator('.bag-group').first.locator(f'[data-bag]:not(:checked):not([data-bag="{removed}"])').first
    added=replacement.get_attribute('data-bag');replacement.check()
    page.locator('[data-action=draw-prepare]').click()
    assert page.locator('.allocation-preview>div').count()==12
    assert page.evaluate('ClockBridge.state().phase')=='setup'
    assert added in page.evaluate('ClockBridge.state().draw.bag')
    assert removed not in page.evaluate('ClockBridge.state().draw.bag')
    page.locator('[data-action=draw-apply]').click()
    assert page.evaluate('ClockBridge.state().players.length')==12
    assert page.evaluate('ClockEngine.expected(ClockBridge.state())')==[7,2,2,1]
    page.reload();assert page.evaluate('ClockBridge.state().draw.counts')==[7,2,2,1]
    # A second script and the default reset must discard manual quotas and bags.
    choose('仲夏夜之梦');generate();manual([7,2,2,1]);generate()
    page.locator('[data-action=draw-count-default]').click()
    assert page.locator('#draw-count-mode').input_value()=='default'
    assert page.locator('[data-bag]:checked').count()==0
    generate()
    for width,height in [(1366,900),(780,1000),(390,844)]:
        page.set_viewport_size({'width':width,'height':height})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        boxes=page.locator('.draw-team-counts .field').evaluate_all('(nodes)=>nodes.map(n=>{const b=n.getBoundingClientRect();return {x:b.x,y:b.y,r:b.right,b:b.bottom}})')
        assert all(min(a['r'],b['r'])<=max(a['x'],b['x']) or min(a['b'],b['b'])<=max(a['y'],b['y']) for i,a in enumerate(boxes) for b in boxes[i+1:])
        page.locator('.modal-body').evaluate('(node)=>node.scrollTop=0')
        page.screenshot(path=f'/tmp/clocktower-setup-{width}.png')
    close();page.set_viewport_size({'width':1366,'height':900})
    page.locator('.header [data-action=library]').click();page.locator('#library-script').select_option('tb');page.locator('[data-action=script-change]').click()
    assert page.locator('#draw-count').count()==1
    assert '暗流涌动' in page.locator('.modal-header').inner_text()
    offline=browser.new_context(offline=True).new_page()
    offline.goto((ROOT.parent/'钟楼说书人-离线版.html').as_uri())
    offline.locator('.header [data-action=library]').click();offline.locator('#overlay-root [data-action=catalog-open]').click()
    offline.locator('#catalog-search').fill('圣诞夜惊魂');offline.locator('[data-action=catalog-detail]').click();offline.locator('[data-action=catalog-use]').click()
    offline.locator('[data-action=draw-generate]').click()
    assert offline.locator('[data-bag]:checked').count()==10
    offline.locator('[data-action=draw-prepare]').click();offline.locator('[data-action=draw-apply]').click()
    assert offline.evaluate('ClockBridge.state().players.every(p=>p.role)')
    assert not errors,errors
    browser.close()
print('PASS setup: both scripts, repeated random bags, total and team counts, bad totals, manual swaps, cancel, create, persistence and three screen sizes')
