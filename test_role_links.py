"""Verify the three role flows using an isolated browser and real UI controls."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
def run(url,offline=False):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True)
        context=browser.new_context(viewport={'width':1366,'height':1000},offline=offline)
        page=context.new_page();page.set_default_timeout(10000)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url)
        def seed(kind):
            page.evaluate("""kind=>{const E=ClockEngine,s=E.create(5,'custom'),roles=E.getRoles(s),r=name=>roles.find(x=>x.id===name)||roles.find(x=>x.name===name),names=[kind==='lycan'?'半兽人':kind==='pithag'?'pithag':'flowergirl','chef','washerwoman','poisoner','imp'];names.forEach((name,i)=>E.assign(s,'p'+(i+1),r(name).id));s.phase='night';s.round=2;if(kind==='flower'){s.phase='day';s.round=1;E.nominate(s,'p2','p3');E.toggleVote(s,'p5');s.vote.weights.p5=0;E.finalize(s);s.phase='night';s.round=2;}ClockBridge.mutate(old=>{Object.keys(old).forEach(k=>delete old[k]);Object.assign(old,s)});ClockBridge.ui().tab='night';ClockBridge.ui().step='p1:'+s.players[0].role;ClockBridge.render();}""",kind)
        def advance():page.locator('.panel [data-action=flow-next]').click()
        seed('lycan');advance()
        page.locator('.panel [data-action=flow-target][data-id=p2]').click();advance()
        assert page.evaluate("!ClockBridge.state().players[1].alive&&ClockBridge.state().lycanBlockRound===2")
        assert page.locator('.panel').get_by_text('已自动结算',exact=True).is_visible()
        assert page.locator('#flow-outcome').count()==0
        page.locator('.panel [data-action=flow-back]').click()
        assert page.evaluate('ClockBridge.state().players[1].alive')
        advance();advance();advance()
        seed('pithag');advance()
        page.locator('.panel [data-action=flow-target][data-id=p2]').click();advance()
        page.locator('#flow-role-scope').select_option('all');page.locator('#flow-role1').select_option('fanggu');advance();advance()
        assert page.locator('.board-column [role=alert]').get_by_text('麻脸巫婆本夜创造了恶魔',exact=True).is_visible()
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path='/tmp/clocktower-239-pithag-mobile.png',full_page=True)
        page.locator('.header [data-action=public]').click()
        assert page.locator('.board-column [role=alert]').count()==0
        page.locator('.header [data-action=public]').click()
        page.set_viewport_size({'width':1366,'height':1000})
        seed('flower');advance()
        assert page.locator('#flow-result').input_value()=='是'
        assert page.locator('.panel').get_by_text('投票记录结果：是',exact=True).is_visible()
        assert page.locator('#flow-outcome').count()==0
        page.locator('.panel [data-action=flow-cue]').click()
        assert page.locator('.cue-text').inner_text()=='是'
        assert '恶魔' not in page.locator('.cue-text').inner_text()
        page.screenshot(path='/tmp/clocktower-239-flower.png',full_page=True)
        assert not errors,errors
        browser.close()
        print('PASS browser role links',url)
if __name__=='__main__':
    import sys
    run(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8768/?v=2.3.9','--offline' in sys.argv)
