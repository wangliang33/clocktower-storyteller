"""Fixed/newbie draw, private DOM, data catalog and portable edition checks."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width': 1440, 'height': 1000})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto('http://localhost:8767/', wait_until='load')
    page.locator('[data-action=new]').click()
    page.locator('[data-action=new-save]').click()
    page.locator('[data-action=draw-settings]').click()
    page.locator('#draw-scope').select_option('all')
    page.get_by_text('固定座位与新手设置 · 10 人', exact=True).click()
    page.locator('[data-fixed=p5]').select_option('noble')
    page.locator('[data-newbie=p1]').check()
    page.locator('[data-newbie=p5]').check()
    page.locator('[data-action=draw-prepare]').click()
    assert '贵族 · 固定' in page.locator('.allocation-preview').inner_text()
    assert page.locator('.allocation-preview>div').count() == 10
    page.locator('[data-action=draw-start]').click()
    assert page.locator('.header').count() == 0
    assert page.locator('.allocation-preview').count() == 0
    assert '贵族' not in page.locator('#app').inner_text()
    assert page.locator('[data-fixed]').count() == 0
    page.locator('[data-action=draw-seat][data-id=p5]').click()
    for i in [0, 4, 9]:
        page.locator(f'[data-action=draw-card][data-card="{i}"]').click()
        assert page.locator('.draw-content h1').inner_text() == '贵族'
        page.locator('[data-action=draw-back]').click()
    page.locator('[data-action=draw-card][data-card="7"]').click()
    page.locator('[data-action=draw-confirm]').click()
    assert '贵族' not in page.locator('#app').inner_text()
    assert page.locator('[data-action=draw-seat][data-id=p5]').is_disabled()
    page.reload(wait_until='load')
    assert page.locator('.draw-screen').count() == 1
    assert page.locator('[data-action=draw-seat][data-id=p5]').is_disabled()
    assert page.locator('.header').count() == 0
    page.locator('[data-action=draw-seat][data-id=p1]').click()
    page.locator('[data-action=draw-card][data-card="3"]').click()
    role = page.evaluate("ClockBridge.state().draw.assignments.p1")
    assert page.evaluate("ClockAllocation.safe(ClockBridge.state(),ClockBridge.state().draw.assignments.p1)")
    page.locator('[data-action=draw-confirm]').click()
    page.locator('[data-action=draw-return]').click()
    assert page.locator('.header').count() == 0
    page.locator('[data-action=draw-return-confirm]').click()
    assert '贵族' in page.locator('.seat[data-id=p5]').inner_text()
    print('PASS fixed seat any card, simple newcomer, confirm/reload, no private storyteller DOM during draw')
    page.locator('[data-action=tools]').first.click()
    page.locator('#overlay-root [data-action=catalog-open]').click()
    assert str(page.evaluate('CLOCK_DATA.manifest.archivedScripts')) in page.locator('.source-stats').inner_text()
    page.locator('#catalog-search').fill('奥德赛')
    page.locator('[data-action=catalog-detail]').first.click()
    assert page.locator('.role-grid .role-option').count() >= 123
    page.locator('[data-action=catalog-use]').click()
    assert page.evaluate('ClockEngine.getRoles(ClockBridge.state()).filter(r=>r.edition===\'custom\').length') >= 123
    assert page.locator('#draw-count').count() == 1
    page.locator('[data-action=close-modal]').first.click()
    print('PASS catalog detail and apply source roles')
    page.locator('[data-action=tools]').first.click()
    page.locator('#overlay-root [data-action=source-rules]').click()
    assert '483' in page.locator('.modal').inner_text()
    page.locator('[data-action=close-modal]').first.click()
    for width in [1440, 780, 390]:
        page.set_viewport_size({'width': width, 'height': 1000})
        page.locator('[data-action=draw-settings]').click()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.screenshot(path=f'/tmp/clocktower-draw-settings-{width}.png', full_page=True)
        page.locator('[data-action=close-modal]').first.click()
    print('PASS draw settings fit desktop, tablet and mobile')
    page.locator('[data-action=new]').click()
    page.locator('#new-count').fill('30')
    page.locator('[data-action=new-save]').click()
    assert page.locator('.seat').count() == 30
    print('PASS 30 seats')
    assert not errors, errors
    browser.close()
