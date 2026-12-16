"""Verify the actual distributed HTML with networking disabled."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    context = browser.new_context(offline=True, viewport={'width': 1440, 'height': 1000})
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto((Path(__file__).resolve().parent.parent / '钟楼说书人-离线版.html').as_uri())
    assert page.locator('.seat').count() == 10
    assert page.locator('.script-name').inner_text() == '瓦釜雷鸣'
    assert page.locator('.panel-heading h2').inner_text() == '首夜 · 操作顺序'
    assert page.locator('.token img').count() >= 10
    assert page.locator('.token img').evaluate_all('(images)=>images.every(x=>x.complete && x.naturalWidth>0)')
    assert page.locator('script[src],link[rel=stylesheet]').count() == 0
    page.locator('[data-action=new]').click()
    page.locator('#new-count').fill('12')
    page.locator('[data-action=new-save]').click()
    assert page.evaluate('''() => {
        const boxes=[...document.querySelectorAll('.seat')].map(x=>x.getBoundingClientRect());
        return boxes.every((a,i)=>boxes.slice(i+1).every(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)<=1||Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<=1));
    }''')
    page.locator('[data-action=new]').click()
    page.locator('[data-action=new-save]').click()
    page.locator('[data-action=draw-settings]').click()
    page.locator('#draw-scope').select_option('all')
    page.get_by_text('固定座位与新手设置 · 10 人', exact=True).click()
    page.locator('[data-fixed=p5]').select_option('noble')
    page.locator('[data-newbie=p1]').check()
    page.locator('[data-action=draw-prepare]').click()
    page.locator('[data-action=draw-start]').click()
    page.locator('[data-action=draw-seat][data-id=p5]').click()
    page.locator('[data-action=draw-card][data-card="9"]').click()
    assert page.locator('.draw-content h1').inner_text() == '贵族'
    page.screenshot(path='/tmp/clocktower-portable-fixed-noble.png')
    page.locator('[data-action=draw-confirm]').click()
    page.locator('[data-action=draw-return]').click()
    page.locator('[data-action=draw-return-confirm]').click()
    page.locator('.header [data-action=tools]').click()
    page.locator('#overlay-root [data-action=catalog-open]').click()
    assert str(page.evaluate('CLOCK_DATA.manifest.archivedScripts')) in page.locator('.source-stats').inner_text()
    page.locator('.modal-header [data-action=close-modal]').click()
    result = page.evaluate('''() => {
      const out={checked:0,unresolved:[],errors:[],extraItems:0};
      for(const detail of Object.values(CLOCK_DATA.scripts)) {
        try {
          const roles=ClockDraw.scriptRoles(detail);out.checked++;out.extraItems+=roles.extras.length;
          if(roles.unresolved.length)out.unresolved.push([detail.slug,roles.unresolved]);
        }catch(e){out.errors.push([detail.slug,e.message]);}
      }
      return out;
    }''')
    assert result['checked'] == page.evaluate('CLOCK_DATA.manifest.archivedScripts'), result
    assert not result['errors'], result['errors']
    print('PASS every archived script can be browsed:', result['checked'], 'scripts;', len(result['unresolved']), 'source scripts contain unresolved role IDs (explicitly shown, raw data preserved);', result['extraItems'], 'extra rule entries retained')
    page.evaluate('''() => {
      const E=ClockEngine,B=ClockBridge,s=E.create(5,'custom');
      ['widow','noble','chef','monk','imp'].forEach((r,i)=>E.assign(s,s.players[i].id,r));s.phase='night';s.round=1;
      B.mutate(old=>{Object.keys(old).forEach(k=>delete old[k]);Object.assign(old,s);});
    }''')
    page.locator('[data-action=seat][data-id=p1]').click()
    page.locator('.effect-panel-tools [data-action=effect-open]').first.click()
    ids=page.locator('[data-effect-target]:checked').evaluate_all('(xs)=>xs.map(x=>x.dataset.effectTarget)')
    for pid in ids:page.locator(f'[data-effect-target={pid}]').uncheck()
    page.locator('[data-effect-target=p2]').check()
    page.locator('#effect-secondary').select_option('p3')
    page.locator('[data-action=effect-apply]').click()
    assert page.locator('.seat[data-id=p2].effect-poison').count()==1
    assert '知情' in page.locator('.seat[data-id=p3] .seat-flags').inner_text()
    page.locator('[data-action=effect-prep]').click()
    page.locator('[data-action=effect-open][data-id=p2][data-prepare=true]').click()
    assert page.locator('[data-effect-target]:checked').count()==3
    page.locator('[data-action=effect-save]').click()
    assert page.evaluate('ClockBridge.state().preparations.p2.targets.length')==3
    page.evaluate('''() => {
      const E=ClockEngine,B=ClockBridge,s=E.create(5,'custom');
      ['widow','noble','chef','poisoner','imp'].forEach((r,i)=>E.assign(s,s.players[i].id,r));s.phase='night';s.round=1;
      B.mutate(old=>{Object.keys(old).forEach(k=>delete old[k]);Object.assign(old,s);});
    }''')
    page.locator('.seat[data-id=p1]').click()
    page.locator('[data-action=flow-open]').click()
    page.locator('[data-action=flow-next]').click()
    page.locator('[data-action=flow-grimoire]').click()
    assert page.locator('.flow-grimoire-grid article').count()==5
    page.locator('[data-action=flow-view-close]').click()
    page.locator('[data-action=flow-next]').click()
    page.locator('.seat[data-id=p2]').click()
    page.locator('[data-action=flow-next]').click()
    assert '寡毒' in page.locator('.seat[data-id=p2] .seat-flags').inner_text()
    assert page.locator('#flow-secondary option[value=p5]').count()==0
    page.reload()
    page.locator('.seat[data-id=p1]').click()
    page.locator('[data-action=flow-open]').click()
    assert page.locator('.flow-step-title').inner_text()=='选择善良知情者'
    page.locator('#flow-secondary').select_option('p3')
    page.locator('[data-action=flow-next]').click()
    page.locator('#flow-result').fill('寡妇在场')
    page.locator('[data-action=flow-next]').click()
    page.locator('[data-action=flow-next]').click()
    page.locator('.seat[data-id=p4]').click()
    page.locator('[data-action=flow-open]').click()
    page.locator('[data-action=flow-next]').click()
    page.locator('.seat[data-id=p5]').click()
    page.locator('[data-action=flow-next]').click()
    assert '投毒' in page.locator('.seat[data-id=p5] .seat-flags').inner_text()
    assert page.locator('.seat[data-id=p5] .flow-token img').evaluate_all('(xs)=>xs.every(x=>x.complete&&x.naturalWidth>0)')
    page.locator('[data-action=flow-next]').click()
    page.locator('[data-action=flow-wa]').click()
    assert page.locator('.flow-wa-list>details').count()==30
    page.locator('.modal-header [data-action=close-modal]').click()
    print('PASS portable sequential Widow and Poisoner actions, reload recovery, source tokens and 30-role operation table')
    page.locator('.header [data-action=public]').click()
    assert page.locator('.effect-poison,.effect-board-tools').count()==0
    print('PASS offline Widow linkage, Noble preparation and public privacy')
    assert not errors, errors
    print('PASS actual portable HTML: zero external runtime dependencies, source icons loaded, fixed/newbie draw, full catalog while offline')
    browser.close()
