"""Role-linked UI, roundtable state, preparation and offline regression."""
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path('/tmp/clocktower-effects-ui')
OUT.mkdir(exist_ok=True)
URL = 'http://localhost:8767/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width': 1440, 'height': 1000})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    def setup(roles, phase='night', round=1):
        page.evaluate('''({roles,phase,round})=>{
          const E=ClockEngine,B=ClockBridge,s=E.create(roles.length,'custom');
          roles.forEach((r,i)=>E.assign(s,s.players[i].id,r));s.phase=phase;s.round=round;
          B.mutate(old=>{Object.keys(old).forEach(k=>delete old[k]);Object.assign(old,s);});
        }''', {'roles': roles, 'phase': phase, 'round': round})
    def open_role(pid):
        page.locator(f'[data-action=seat][data-id={pid}]').click()
        page.locator('.effect-panel-tools [data-action=effect-open]').first.click()
    def target(pid, checked=True):
        page.locator(f'[data-effect-target={pid}]').set_checked(checked)
    def clear_targets():
        ids = page.locator('[data-effect-target]:checked').evaluate_all('(xs)=>xs.map(x=>x.dataset.effectTarget)')
        for pid in ids: target(pid,False)
    def execute(): page.locator('[data-action=effect-apply]').click()
    roles=['noble','washerwoman','chef','empath','monk','poisoner','widow','imp']
    setup(roles)
    open_role('p7'); clear_targets(); target('p2')
    page.locator('#effect-secondary').select_option('p3')
    page.locator('#effect-result').fill('寡妇毒洗衣妇，厨师知道寡妇在场')
    execute()
    assert page.locator('.seat[data-id=p2]').evaluate('(x)=>x.classList.contains("effect-poison")')
    assert '寡毒' in page.locator('.seat[data-id=p2] .seat-flags').inner_text()
    assert '知情' in page.locator('.seat[data-id=p3] .seat-flags').inner_text()
    assert page.evaluate('ClockBridge.state().completed.includes("p7:widow")')
    page.locator('[data-action=effect-overview]').click()
    assert '寡妇中毒' in page.locator('.effect-overview').inner_text()
    assert '来源：7号' in page.locator('.effect-overview').inner_text()
    page.keyboard.press('Escape')
    page.locator('[data-action=seat][data-id=p3]').click()
    page.locator('[data-action=death]').click()
    if page.locator('[data-action=confirm]').count():page.locator('[data-action=confirm]').click()
    assert page.locator('.effect-alerts').count()==0
    page.locator('[data-action=team]').click()
    if page.locator('[data-action=confirm]').count():page.locator('[data-action=confirm]').click()
    assert page.locator('.effect-alerts [data-action=effect-knower]').count()==1
    page.locator('.effect-alerts [data-action=effect-knower]').click()
    page.locator('#effect-knower').select_option('p4')
    page.locator('[data-action=effect-knower-save]').click()
    assert page.locator('.effect-alerts').count()==0
    page.reload()
    assert page.locator('.seat[data-id=p2].effect-poison').count()==1
    assert page.evaluate('ClockBridge.state().players[3].statuses.some(t=>t.slot==="widow-knower")')
    page.locator('.header [data-action=public]').click()
    assert page.locator('.effect-board-tools').count()==0
    assert page.locator('.effect-poison,.effect-drunk,.effect-protect').count()==0
    assert page.locator('.seat[title*=寡妇]').count()==0
    assert '寡妇中毒' not in page.locator('#app').inner_text()
    page.locator('.header [data-action=public]').click()
    print('PASS Widow poison, linked knower replacement, persistence and public privacy')
    setup(roles,'setup',0)
    page.locator('[data-action=effect-prep]').click()
    page.locator('.prep-list [data-action=effect-open][data-id=p1][data-prepare=true]').click()
    assert page.locator('[data-effect-target]:checked').count()==3
    assert '贵族' in page.locator('.modal').inner_text()
    page.locator('#effect-result').fill('3名玩家，其中1名邪恶')
    page.locator('[data-action=effect-save]').click()
    assert page.evaluate('ClockBridge.state().preparations.p1.result')=='3名玩家，其中1名邪恶'
    assert page.evaluate('ClockBridge.state().roleActions.length')==0
    page.locator('[data-action=effect-prep]').click()
    assert '准备完毕' in page.locator('.prep-list').inner_text()
    assert '贵族三人组' in page.locator('.prep-advice').inner_text()
    page.keyboard.press('Escape')
    page.locator('[data-action=next]').first.click()
    if page.locator('[data-action=confirm]').count():page.locator('[data-action=confirm]').click()
    open_role('p1');execute()
    assert page.evaluate('ClockBridge.state().preparations.p1.done')
    page.locator('.header [data-action=undo]').click()
    assert page.evaluate('ClockBridge.state().roleActions.length')==0
    page.locator('.header [data-action=redo]').click()
    assert page.evaluate('ClockBridge.state().roleActions.length')==1
    print('PASS Noble preparation, actual first-night action and undo/redo')
    setup(['innkeeper','sailor','courtier','chef','poisoner','imp'],round=2)
    open_role('p1');target('p2');target('p4')
    assert page.locator('#effect-secondary option').count()==3
    page.locator('#effect-secondary').select_option('p4');execute()
    assert page.locator('.seat.effect-protect').count()==2
    assert page.locator('.seat[data-id=p4].effect-drunk').count()==1
    page.locator('[data-action=next]').first.click()
    if page.locator('[data-action=confirm]').count():page.locator('[data-action=confirm]').click()
    assert page.locator('.seat.effect-protect').count()==0
    assert page.locator('.seat[data-id=p4].effect-drunk').count()==1
    print('PASS Bad Moon Rising linked two-target protection and separate expiry')
    setup(['no_dashii','poisoner','chef','monk','drunk','imp'],round=2)
    assert page.locator('.seat.effect-poison').count()==2
    assert page.locator('.seat[data-id=p2].effect-poison').count()==0
    setup(['snake_charmer','chef','monk','poisoner','imp'],round=2)
    open_role('p1');target('p5');execute()
    assert page.evaluate('ClockBridge.state().players[0].role')=='imp'
    assert page.locator('.seat[data-id=p5].effect-poison').count()==1
    print('PASS Sects & Violets nearest townsfolk and Snake Charmer swap')
    setup(['noble','chef','monk','poisoner','imp'])
    open_role('p1');clear_targets();target('p1');target('p2');target('p3');execute()
    assert '恰好一名邪恶' in page.locator('#effect-error').inner_text()
    page.locator('#effect-override').check();execute()
    assert page.evaluate('ClockBridge.state().roleActions.at(-1).override')
    print('PASS Invalid Noble selection blocked, explicit storyteller exception recorded')
    for width in [1440,1024,768,390]:
        page.set_viewport_size({'width':width,'height':1000})
        page.wait_for_function('document.querySelector(".board-map")!=null')
        if width<=980:
            page.locator('[data-action=mobile-board]').click()
        page.screenshot(path=str(OUT/f'roundtable-{width}.png'),full_page=True)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),f'Overflow at {width}'
        open_role('p2')
        assert page.locator('[data-action=effect-apply]').is_visible()
        page.screenshot(path=str(OUT/f'ability-{width}.png'),full_page=True)
        page.keyboard.press('Escape')
    assert not errors,errors
    print('PASS Four responsive widths and no page errors')
    browser.close()
