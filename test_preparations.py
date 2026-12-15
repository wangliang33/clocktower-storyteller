"""Exercise acquired abilities, generated information, edits and responsive cards."""
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT=Path('/tmp/clocktower-preparations');OUT.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    page=browser.new_page(viewport={'width':1440,'height':1000})
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(5000)
    page.goto('http://localhost:8767/?v=ability-information')
    def setup(roles,phase='setup'):
        page.evaluate('ClockBridge.ui().public=false')
        page.evaluate('''({roles,phase})=>{const E=ClockEngine,B=ClockBridge,s=E.create(roles.length,'custom');roles.forEach((r,i)=>E.assign(s,s.players[i].id,r));s.phase=phase;s.round=phase==='setup'?0:1;B.mutate(old=>{Object.keys(old).forEach(k=>delete old[k]);Object.assign(old,s);});B.ui().tab='player';B.ui().selected='p1';B.ui().step='';B.render();}''',{'roles':roles,'phase':phase})
    def open_role(pid):
        page.locator(f'.seat[data-id={pid}]').click()
        page.locator('[data-action=flow-open]').click()
    def next_step():page.locator('[data-action=flow-next]').click()
    def night():page.evaluate("ClockBridge.mutate(s=>ClockEngine.next(s));ClockBridge.ui().tab='player';ClockBridge.ui().selected='p1';ClockBridge.render()")
    setup(['investigator','grandmother','amnesiac','poisoner','imp'])
    assert page.locator('summary').filter(has_text='发牌完成').count()==1
    assert page.evaluate('Object.keys(ClockBridge.state().preparations).length')==3
    page.locator('[data-action=effect-prep]').click()
    assert '筑梦师' in page.locator('.prep-list').inner_text()
    page.locator('[data-action=close-modal]').last.click()
    night();open_role('p1');next_step()
    assert page.locator('#flow-zero').count()==0
    assert page.locator('[data-action=flow-target][aria-pressed=true]').count()==2
    next_step();next_step()
    assert '投毒者' in page.locator('#flow-result').input_value()
    page.locator('#flow-result').fill('我选择展示的人工信息')
    page.reload()
    assert page.locator('#flow-result').input_value()=='我选择展示的人工信息'
    page.locator('[data-action=flow-cue]').click()
    assert '我选择展示的人工信息' in page.locator('.cue-screen').inner_text()
    page.evaluate('ClockBridge.closeModal()')
    print('PASS assignment generates suggestions; investigator has no zero option; edited cue survives reload')
    setup(['grandmother','chef','noble','poisoner','imp']);night();open_role('p1');next_step()
    if page.locator('[data-action=flow-target][data-id=p2]').get_attribute('aria-pressed')!='true':
        page.locator('[data-action=flow-target][data-id=p2]').click()
    next_step()
    assert '厨师' in page.locator('#flow-result').input_value()
    page.locator('[data-action=flow-back]').click()
    page.locator('[data-action=flow-target][data-id=p3]').click();next_step()
    assert '贵族' in page.locator('#flow-result').input_value()
    print('PASS grandmother information follows selected grandchild')
    setup(['philosopher','dreamer','chef','poisoner','imp']);night();open_role('p1');next_step()
    page.locator('#flow-role1').select_option('dreamer');next_step();next_step()
    assert page.locator('.seat[data-id=p1] .seat-role').inner_text()=='哲学家 → 筑梦师'
    assert page.locator('.seat[data-id=p2]').get_attribute('class').find('effect-drunk')>=0
    next_step();open_role('p1');next_step()
    page.locator('[data-action=flow-target][data-id=p3]').click();next_step()
    page.locator('#flow-role1').select_option('chef');next_step()
    page.locator('#flow-role2').select_option('imp');next_step()
    assert '厨师或小恶魔' in page.locator('#flow-result').input_value()
    page.screenshot(path=str(OUT/'philosopher-desktop.png'),full_page=True)
    for width in [1440,1024,390]:
        page.set_viewport_size({'width':width,'height':1000});page.evaluate('ClockBridge.render()')
        assert page.evaluate('''()=>{const cards=[...document.querySelectorAll('.seat')].map(x=>x.getBoundingClientRect());return cards.every((a,i)=>cards.every((b,j)=>i===j||a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top));}''')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.screenshot(path=str(OUT/'philosopher-mobile.png'),full_page=True)
    page.set_viewport_size({'width':1440,'height':1000})
    print('PASS philosopher acquired role card, Dreamer action and non-overlapping desktop/mobile layout')
    setup(['amnesiac','chef','noble','poisoner','imp']);night();open_role('p1');next_step()
    page.locator('#flow-role-search').fill('筑梦师')
    assert page.locator('#flow-role1 option').count()==2
    page.locator('#flow-role1').select_option('dreamer');next_step()
    assert page.locator('[data-action=flow-cue]').count()==0
    assert '筑梦师' in page.locator('#flow-result').input_value()
    next_step();next_step();next_step();open_role('p1');next_step()
    page.locator('[data-action=flow-target][data-id=p2]').click();next_step()
    page.locator('#flow-role1').select_option('chef');next_step()
    page.locator('#flow-role2').select_option('imp');next_step()
    assert page.locator('.seat[data-id=p1] .seat-role').inner_text()=='失忆者 → 筑梦师'
    assert page.locator('#flow-result').input_value().endswith('厨师或小恶魔')
    page.screenshot(path=str(OUT/'amnesiac-desktop.png'),full_page=True)
    page.reload();assert page.locator('#flow-result').input_value().endswith('厨师或小恶魔')
    page.evaluate("ClockBridge.ui().public=true;ClockBridge.render()")
    assert page.locator('.seat-role').filter(has_text='筑梦师').count()==0
    print('PASS amnesiac role filtering, private design, acquired flow, reload and public secrecy')
    setup(['snakecharmer','chef','noble','poisoner','imp']);night();open_role('p1');next_step()
    page.locator('[data-action=flow-target][data-id=p5]').click();next_step();next_step()
    assert page.evaluate('ClockBridge.state().players[0].role')=='imp'
    assert '邪恶小恶魔' in page.locator('#flow-result').input_value()
    assert page.locator('[data-action=flow-cue]').count()==2
    page.locator('[data-action=flow-cue][data-recipient=p5]').click()
    assert '舞蛇人' in page.locator('.cue-text').inner_text()
    assert '中毒' not in page.locator('.cue-text').inner_text()
    page.keyboard.press('Escape');page.reload()
    page.locator('[data-action=flow-back]').click()
    assert page.evaluate('ClockBridge.state().players[0].role')=='snakecharmer'
    assert page.evaluate('ClockBridge.state().players[4].role')=='imp'
    assert page.locator('.seat[data-id=p5].effect-poison').count()==0
    page.locator('[data-action=flow-back]').click()
    assert page.locator('.flow-step-title').inner_text()=='记录玩家选择',page.evaluate("({c:ClockFlow.get(ClockBridge.state(),'p1').index,cp:ClockFlow.get(ClockBridge.state(),'p1').checkpoints.map(x=>({step:x.step,before:x.before?.draft?.index})),toast:document.querySelector('#toast')?.textContent,error:document.querySelector('#flow-error')?.textContent})")
    page.locator('[data-action=flow-target][data-id=p2]').click();next_step();next_step()
    assert page.evaluate('ClockBridge.state().players[0].role')=='snakecharmer'
    print('PASS real back button after reload undoes identity swap/poison; changed target has no stale effects; separate private cues')
    setup(['cerenovus','chef','noble','poisoner','imp']);night();open_role('p1');next_step()
    page.locator('[data-action=flow-target][data-id=p2]').click();next_step()
    page.locator('#flow-role1').select_option('monk');next_step();next_step()
    assert '僧侣' in page.locator('#flow-result').input_value()
    assert '可能被处决' in page.locator('#flow-result').input_value()
    assert page.locator('.flow-info-review').count()==0
    page.screenshot(path=str(OUT/'cerenovus-auto-information.png'))
    print('PASS Cerenovus information generated from target and chosen role without typing')
    setup(['dreamer','noble','chef','poisoner','imp']);night();open_role('p1');next_step()
    page.locator('[data-action=flow-target][data-id=p3]').click();next_step()
    assert page.locator('#flow-role1').input_value()=='chef'
    next_step();page.locator('#flow-role2').select_option('imp');next_step()
    assert '厨师或小恶魔' in page.locator('#flow-result').input_value()
    assert page.locator('.flow-info-review').count()==0
    page.evaluate("ClockBridge.mutate(s=>ClockEngine.status(s,'p1','中毒'))")
    assert page.locator('.flow-info-review').count()==1
    page.locator('#flow-result').fill('我裁定的错误信息')
    page.reload();assert page.locator('#flow-result').input_value()=='我裁定的错误信息'
    page.screenshot(path=str(OUT/'dreamer-review-information.png'))
    print('PASS healthy Dreamer auto-fills true role; impaired information becomes red editable and persists')
    setup(['lunatic','chef','noble','poisoner','imp'])
    page.evaluate("ClockBridge.mutate(s=>ClockEngine.assign(s,'p1','imp','认知角色',true))")
    night();open_role('p1');next_step()
    page.locator('[data-action=flow-target][data-id=p2]').click();next_step();next_step()
    page.locator('#flow-outcome').select_option('死亡');next_step()
    assert page.evaluate('ClockBridge.state().players[1].alive')
    assert page.locator('.flow-info-review').count()==1
    page.locator('#flow-result').fill('你看到的模拟信息')
    page.locator('[data-action=flow-cue]').click()
    assert page.locator('.cue-text').inner_text()=='你看到的模拟信息'
    print('PASS Lunatic with perceived demon has red editable information and never kills a real player')
    assert not errors,errors
    browser.close()
