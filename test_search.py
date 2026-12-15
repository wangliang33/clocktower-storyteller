"""Exercise real Chromium IME composition and archived script downloads."""
import atexit, json, re, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
tmp = tempfile.TemporaryDirectory(prefix='clock-search-')
service = subprocess.Popen(['node', '--input-type=module', '-e', "import {startServer} from './server.mjs';startServer({port:0,localDir:process.argv[1]});", tmp.name], cwd=ROOT, stdout=subprocess.PIPE, text=True)
URL = re.search(r'http://localhost:\d+', service.stdout.readline()).group()
def cleanup():
    service.terminate(); service.wait(timeout=10); tmp.cleanup()
atexit.register(cleanup)

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    context = browser.new_context(viewport={'width':1366,'height':900})
    page = context.new_page()
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(URL)
    cdp = context.new_cdp_session(page)
    def ime(selector, text):
        node = page.locator(selector)
        node.fill(''); node.focus()
        page.evaluate('(selector)=>{window.searchNode=document.querySelector(selector);window.composingInputs=0;searchNode.addEventListener("input",e=>{if(e.isComposing)composingInputs++})}', selector)
        for composition in ['zhong', text]:
            cdp.send('Input.imeSetComposition', {'text':composition, 'selectionStart':len(composition), 'selectionEnd':len(composition)})
            assert page.evaluate('searchNode===document.activeElement && searchNode.isConnected')
        cdp.send('Input.insertText', {'text':text})
        assert node.input_value() == text
        assert page.evaluate('composingInputs>0 && searchNode===document.activeElement && searchNode.isConnected')
        assert node.evaluate('(el)=>el.selectionStart') == len(text)
    def catalog():
        page.locator('.header [data-action=library]').click()
        page.locator('#overlay-root [data-action=catalog-open]').click()
    catalog()
    for text, slug, count in [('仲夏夜之梦','nbr-f2d08ca48bf49df6',25),('圣诞夜惊魂','nbr-61c2dbfac845b22b',26)]:
        ime('#catalog-search', text)
        assert page.locator('[data-action=catalog-detail]').count() == 1
        assert '找到 1 项' in page.locator('#catalog-count').inner_text()
        assert page.locator('[data-action=catalog-next]').is_disabled()
        page.locator('[data-action=catalog-detail]').click()
        assert page.locator('.modal .role-option').count() == count
        assert '源剧本尚缺角色能力' not in page.locator('.modal').inner_text()
        with page.expect_download() as download:
            page.locator('[data-action=catalog-download]').click()
        actual = json.loads(Path(download.value.path()).read_text())
        expected = json.loads((ROOT/'data'/'scripts'/f'{slug}.json').read_text())['payload']
        assert actual == expected
        page.locator('[data-action=catalog-use]').click()
        assert page.evaluate('ClockBridge.state().customRoles.length') == count
        assert text in page.evaluate('ClockBridge.state().scriptTitle')
        assert page.locator('#draw-count').count() == 1
        page.locator('[data-action=close-modal]').first.click()
        catalog()
    page.locator('#catalog-search').fill('无此剧本xyz')
    assert '找到 0 项' in page.locator('#catalog-count').inner_text()
    assert page.locator('[data-action=catalog-prev]').is_disabled()
    assert page.locator('[data-action=catalog-next]').is_disabled()
    page.locator('#catalog-search').fill('')
    page.locator('[data-action=catalog-next]').click()
    assert '第 2 /' in page.locator('#catalog-count').inner_text()
    page.locator('[data-action=close-modal]').first.click()
    page.evaluate("ClockBridge.ui().roleScope='all';ClockBridge.openModal('roles',{mode:'assign'})")
    page.locator('#role-reason').fill('保留变更原因')
    ime('#role-search', '寡妇')
    assert page.locator('.role-grid .role-option').count() >= 1
    assert all('寡妇' in value for value in page.locator('.role-option').all_text_contents())
    assert page.locator('#role-reason').input_value() == '保留变更原因'
    page.locator('#role-search').press('ArrowLeft')
    page.locator('#role-search').press('Backspace')
    assert page.locator('#role-search').input_value() == '妇'
    assert page.evaluate('searchNode===document.activeElement && searchNode.isConnected')
    page.locator('[data-action=close-modal]').first.click()
    page.evaluate("()=>{const s=ClockEngine.create(5,'custom');['amnesiac','widow','chef','poisoner','imp'].forEach((r,i)=>ClockEngine.assign(s,s.players[i].id,r));s.phase='night';s.round=1;ClockBridge.mutate(old=>{Object.keys(old).forEach(k=>delete old[k]);Object.assign(old,s)});ClockBridge.ui().tab='player';ClockBridge.ui().selected='p1';ClockBridge.ui().step='';ClockBridge.render()}")
    page.locator('[data-action=flow-open]').click()
    page.locator('[data-action=flow-next]').click()
    page.locator('#flow-role-scope').select_option('all')
    ime('#flow-role-search', '传教士')
    assert '传教士' in page.locator('#flow-role1').inner_text()
    assert page.locator('#flow-role1 option').count() == 2
    page.reload()
    assert page.locator('#flow-role-search').input_value() == '传教士'
    page.set_viewport_size({'width':390,'height':844})
    page.evaluate("ClockBridge.ui().mobileView='panel';ClockBridge.render()")
    ime('#flow-role-search', '寡妇')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    offline = browser.new_context(offline=True).new_page()
    offline.goto((ROOT.parent/'钟楼说书人-离线版.html').as_uri())
    offline.locator('.header [data-action=library]').click()
    offline.locator('#overlay-root [data-action=catalog-open]').click()
    offline.locator('#catalog-search').fill('仲夏夜之梦')
    assert offline.locator('[data-action=catalog-detail]').count() == 1
    assert not errors, errors
    browser.close()
print('PASS: real IME in three search inputs; both script downloads/applications; pagination, caret, reason, persistence, mobile and offline')
