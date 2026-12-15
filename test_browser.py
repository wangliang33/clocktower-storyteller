"""End-to-end interaction and responsive checks using isolated Chromium."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = 'http://localhost:8767/'
OUT = Path('/tmp/clocktower-browser-checks')
OUT.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    errors = []
    page = browser.new_page(viewport={'width': 1440, 'height': 1000})
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(URL)
    page.locator('[data-action=seat][data-id=p1]').click()
    page.locator('#player-note').fill('长笔记验证\n<b>保留为文字</b>\n这段文字不应盖住座位。')
    page.locator('[data-action=save-player-note]').click()
    assert '长笔记' not in page.locator('.seat[data-id=p1]').inner_text()
    page.locator('[data-action=assign]').click()
    page.locator('#role-scope').select_option('all')
    page.locator('#role-reason').fill('夜间角色变更测试')
    page.locator('[data-action=choose-role][data-id=librarian]').click()
    assert '图书管理员' in page.locator('.seat[data-id=p1]').inner_text()
    assert '调查员 → 图书管理员' in page.locator('.panel').inner_text()
    page.locator('[data-action=status]').click()
    page.locator('[data-action=status-preset][data-text=中毒]').click()
    page.locator('[data-action=status-save]').click()
    assert '中毒' in page.locator('.status-entry').inner_text()
    page.locator('[data-action=public]').first.click()
    assert page.locator('.rightbar').count() == 0
    assert page.locator('.composition').count() == 0
    assert page.locator('.seat-role').first.inner_text() == '身份未公开'
    assert '长笔记' not in page.locator('#app').inner_text()
    page.locator('.header [data-action=public]').click()
    page.locator('[data-action=cue-editor]').click()
    page.locator('#cue-input').fill('你得知：1')
    page.locator('[data-action=cue-show]').click()
    assert page.locator('.cue-text').inner_text() == '你得知：1'
    page.keyboard.press('Escape')
    assert page.locator('.cue-screen').count() == 0
    page.locator('[data-action=tab-night]').first.click()
    page.locator('.night-list [data-action=step][data-key="minion-info"]').click()
    page.locator('#night-result').fill('爪牙互认已完成')
    page.locator('[data-action=complete]').click()
    assert page.evaluate("ClockBridge.state().completed.includes('minion-info')")
    page.locator('[data-action=next]').first.click()
    page.locator('[data-action=confirm]').click()
    page.locator('[data-action=nominate]').click()
    for i in range(1, 6):
        page.locator(f'[data-action=vote][data-id=p{i}]').click()
    page.locator('[data-action=vote-finalize]').click()
    assert '小林 · 5 票' in page.locator('.brief-strip').inner_text()
    page.locator('[data-action=execute-survive]').click()
    page.locator('[data-action=confirm]').click()
    assert '存活' in page.locator('.seat[data-id=p2]').inner_text()
    with page.expect_download() as result:
        page.locator('[data-action=export]').first.click()
    save = OUT / 'roundtrip.json'
    result.value.save_as(save)
    saved = json.loads(save.read_text())
    assert saved['players'][0]['role'] == 'librarian'
    assert saved['executed'] == 'p2'
    page.reload()
    assert '图书管理员' in page.locator('.seat[data-id=p1]').inner_text()
    page.locator('[data-action=import]').click()
    page.locator('#import-file').set_input_files(str(save))
    page.locator('[data-action=confirm]').click()
    assert '图书管理员' in page.locator('.seat[data-id=p1]').inner_text()
    page.locator('[data-action=new]').click()
    page.locator('[data-action=demo-load]').click()
    page.locator('[data-action=night-order]').click()
    page.locator('[data-action=night-order-cn]').click()
    page.locator('[data-action=close-modal]').first.click()
    print('PASS real UI: notes, roles, status, privacy, cues, night action, nominations, execution, export/import, reload, night order')
    for width, height in [(1440,1000),(1100,900),(780,1000),(390,844)]:
        page.set_viewport_size({'width':width,'height':height})
        page.wait_for_function('document.documentElement.scrollWidth <= innerWidth')
        page.wait_for_function("""() => {
            const map=document.querySelector('.board-map').getBoundingClientRect();
            return [...document.querySelectorAll('.seat')].every(x=>{const r=x.getBoundingClientRect();return r.left>=map.left-1&&r.right<=map.right+1&&r.top>=map.top-1&&r.bottom<=map.bottom+1;});
        }""")
        page.locator('.board-map').scroll_into_view_if_needed()
        overlaps = page.evaluate('''() => {
            const boxes = [...document.querySelectorAll('.seat')].map(x => x.getBoundingClientRect());
            const out = [];
            for (let i=0;i<boxes.length;i++) for (let j=i+1;j<boxes.length;j++) {
                const a=boxes[i],b=boxes[j];
                if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1) out.push([i+1,j+1]);
            }
            return out;
        }''')
        assert not overlaps, (width, overlaps)
        page.screenshot(path=str(OUT/f'viewport-{width}.png'), full_page=True)
        print(f'PASS {width}px: no horizontal overflow or overlapping seats')
    page.set_viewport_size({'width':1440,'height':1000})
    page.locator('[data-action=new]').click()
    page.locator('#new-count').fill('20')
    page.locator('[data-action=new-save]').click()
    assert page.locator('.seat').count() == 20
    assert 'grid' in page.locator('.board-map').get_attribute('class')
    print('PASS 20-player game uses non-overlapping grid')
    page.locator('[data-action=new]').click()
    page.locator('#new-count').fill('12')
    page.locator('[data-action=new-save]').click()
    for width in [1440,1280,1100]:
        page.set_viewport_size({'width':width,'height':1000})
        page.wait_for_function('''() => {
            const map=document.querySelector('.board-map').getBoundingClientRect();
            const boxes=[...document.querySelectorAll('.seat')].map(x=>x.getBoundingClientRect());
            return boxes.every(a=>a.left>=map.left-1&&a.right<=map.right+1&&a.top>=map.top-1&&a.bottom<=map.bottom+1)
                && boxes.every((a,i)=>boxes.slice(i+1).every(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)<=1||Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<=1));
        }''')
    print('PASS 12-player seats do not overlap at 1440, 1280 and 1100px')
    assert not errors, errors
    print('PASS no browser runtime errors')
    browser.close()
