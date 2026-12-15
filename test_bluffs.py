"""Verify first-night demon preparation in the live and offline UI."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    for url in ['http://localhost:8767/?v=demon-prep', (Path(__file__).resolve().parent.parent/'钟楼说书人-离线版.html').as_uri()]:
        page=browser.new_page(viewport={'width':1366,'height':768})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        if url.startswith('file:'):page.route('http**/*',lambda r:r.abort())
        page.goto(url)
        page.evaluate('''()=>{const E=ClockEngine,B=ClockBridge,s=E.create(7,'tb');['washerwoman','chef','empath','fortuneteller','drunk','poisoner','imp'].forEach((r,i)=>E.assign(s,s.players[i].id,r));E.assign(s,'p5','monk','酒鬼认知',true);B.ui().public=false;B.mutate(old=>{Object.keys(old).forEach(k=>delete old[k]);Object.assign(old,s);});}''')
        page.locator('[data-action=effect-prep]').first.click()
        assert '恶魔伪装 · 首夜提前准备' in page.locator('#overlay-root').inner_text()
        original=page.evaluate('ClockBridge.state().bluffs')
        assert len(original)==3 and 'monk' not in original
        page.locator('#overlay-root [data-action=bluffs]').click()
        assert page.locator('[data-action=choose-role][data-id=monk]').is_disabled()
        page.locator(f'[data-action=choose-role][data-id={original[0]}]').click()
        assert len(page.evaluate('ClockBridge.state().bluffs'))==2
        page.reload()
        assert len(page.evaluate('ClockBridge.state().bluffs'))==2
        page.locator('[data-action=bluffs]').first.click()
        page.locator('[data-action=bluffs-regenerate]').click()
        assert len(page.evaluate('ClockBridge.state().bluffs'))==3
        page.locator('[data-action=close-modal]').last.click()
        page.evaluate("ClockBridge.mutate(s=>ClockEngine.next(s));ClockBridge.ui().step='demon-info';ClockBridge.ui().tab='night';ClockBridge.render()")
        page.locator('[data-action=bluffs-cue]').click()
        assert '你的三个伪装角色' in page.locator('.cue-text').inner_text()
        page.locator('[data-action=cue-close]').click()
        page.evaluate('ClockBridge.ui().public=true;ClockBridge.render()')
        assert page.locator('[data-action=effect-prep]').count()==0
        assert page.locator('[data-action=bluffs]').count()==0
        assert not errors,errors
        page.close()
        print('PASS demon preparation UI', 'offline' if url.startswith('file:') else 'live')
    browser.close()
