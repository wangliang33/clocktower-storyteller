"""Create the portable offline edition and its corresponding source archive."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import base64
import re

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
html = (HERE / 'index.html').read_text()
css = (HERE / 'styles.css').read_text().replace('@charset "UTF-8";', '')
html = re.sub(r'<link rel="stylesheet" href="styles\.css(?:\?[^"\s]*)?">', lambda match: '<style>\n' + css + '\n</style>', html)
html = re.sub(r'<link rel="stylesheet" href="drawing\.css(?:\?[^"\s]*)?">', lambda match: '<style>' + (HERE / 'drawing.css').read_text() + '</style>', html)
html = re.sub(r'<link rel="stylesheet" href="effects\.css(?:\?[^"\s]*)?">', lambda match: '<style>' + (HERE / 'effects.css').read_text() + '</style>', html)
html = re.sub(r'<link rel="stylesheet" href="flows\.css(?:\?[^"\s]*)?">', lambda match: '<style>' + (HERE / 'flows.css').read_text() + '</style>', html)
html = re.sub(r'<link rel="stylesheet" href="advisor\.css(?:\?[^"\s]*)?">', lambda match: '<style>' + (HERE / 'advisor.css').read_text() + '</style>', html)
html = re.sub(r'<link rel="stylesheet" href="theme\.css(?:\?[^"\s]*)?">', lambda match: '<style>' + (HERE / 'theme.css').read_text() + '</style>', html)
html = re.sub(r'<link rel="stylesheet" href="chat\.css(?:\?[^"\s]*)?">', lambda match: '<style>' + (HERE / 'chat.css').read_text() + '</style>', html)
html = re.sub(r'<link rel="stylesheet" href="chat-dock\.css(?:\?[^"\s]*)?">', lambda match: '<style>' + (HERE / 'chat-dock.css').read_text() + '</style>', html)
html = re.sub(r'<link rel="stylesheet" href="information\.css(?:\?[^"\s]*)?">', lambda match: '<style>' + (HERE / 'information.css').read_text() + '</style>', html)
design = (HERE / 'design.css').read_text()
for font in (HERE / 'data/fonts').glob('story-serif-*.ttf'):
    design = design.replace('data/fonts/' + font.name, 'data:font/ttf;base64,' + base64.b64encode(font.read_bytes()).decode())
html = re.sub(r'<link rel="stylesheet" href="design\.css(?:\?[^"\s]*)?">', lambda match: '<style>' + design + '</style>', html)
for name in ['roles.js', 'translations.js', 'source-data.js', 'christmas-data.js', 'psychology-v8-data.js', 'engine.js', 'effects.js', 'gossip.js', 'flows.js', 'allocation.js', 'christmas.js', 'drawing.js', 'effects-ui.js', 'flows-ui.js', 'christmas-ui.js', 'advisor.js', 'information.js', 'recap.js', 'app.js', 'chat-ui.js', 'advisor-ui.js', 'information-ui.js']:
    code = (HERE / name).read_text().replace('</script', '<\\/script')
    if name in ['source-data.js', 'christmas-data.js', 'psychology-v8-data.js']:
        # JSON may contain complete HTML examples. Escape '<' to avoid HTML
        # tokenizer states and accidental matches while building this document.
        code = code.replace('<', '\\u003c')
    html = re.sub(r'<script src="' + re.escape(name) + r'(?:\?[^"\s]*)?"></script>', lambda match: '<script>\n' + code + '\n</script>', html)
license_text = (HERE / 'LICENSE').read_text()
head, tail = html.rsplit('</body>', 1)
html = head + '<script type="text/plain" id="source-license">\n' + license_text + '\n</script>\n</body>' + tail
html = html.replace('<!doctype html>', '<!doctype html>\n<!-- GPL-3.0 code; reference data/assets from ran.dogyupi.com and apiran.dogyupi.com, rights retained by their authors. Corresponding source supplied in clocktower-v1.zip. -->')
offline = ROOT / '钟楼说书人-离线版.html'
offline.write_text(html)
archive = ROOT / 'clocktower-v1.zip'
with ZipFile(archive, 'w', ZIP_DEFLATED) as package:
    package.write(HERE / 'design.css', 'clocktower/design.css')
    package.write(HERE / 'DESIGN.md', 'clocktower/DESIGN.md')
    package.write(HERE / 'PRODUCT.md', 'clocktower/PRODUCT.md')
    package.write(HERE / 'gossip.js', 'clocktower/gossip.js')
    package.write(HERE / 'gossip-tests.mjs', 'clocktower/gossip-tests.mjs')
    package.write(HERE / 'role-link-tests.mjs', 'clocktower/role-link-tests.mjs')
    package.write(HERE / 'test_role_links.py', 'clocktower/test_role_links.py')
    package.write(HERE / 'psychology-v8-data.js', 'clocktower/psychology-v8-data.js')
    package.write(ROOT / '心理博弈-v8.0.0.json', '心理博弈-v8.0.0.json')
    for name in ['information.js','information-ui.js','information.css','information-tests.mjs','test_information.py']:
        package.write(HERE / name, 'clocktower/' + name)
    for name in ['christmas-data.js','christmas.js','christmas-ui.js','christmas-tests.mjs','test_christmas.py']:
        package.write(HERE / name, 'clocktower/' + name)
    for name in ['index.html','styles.css','drawing.css','effects.css','flows.css','roles.js','translations.js','source-data.js','engine.js','effects.js','flows.js','allocation.js','drawing.js','effects-ui.js','flows-ui.js','app.js','sync_data.py','LICENSE','README.md','tests.mjs','allocation-tests.mjs','effects-tests.mjs','test_effects.py','test_browser.py','test_drawing.py','test_portable.py','build.py']:
        package.write(HERE / name, 'clocktower/' + name)
    for name in ['preparation-tests.mjs','ability-link-tests.mjs','test_ability_links.py','test_preparations.py','bluffs-tests.mjs','test_bluffs.py','theme.css']:
        package.write(HERE / name, 'clocktower/' + name)
    for name in ['chat-ui.js','chat.css','chat-dock.css','chat-tests.mjs','test_chat.py','trae-model.mjs','trae-tests.mjs']:
        package.write(HERE / name, 'clocktower/' + name)
    for name in ['recap.js','recap-draw-tests.mjs','test_recap_drawing.py','test_search.py','test_setup.py','recognition-tests.mjs','test_recognition.py']:
        package.write(HERE / name, 'clocktower/' + name)
    for name in ['advisor.js','advisor-ui.js','advisor.css','server.mjs','mcp.mjs','package.json','start.command','start.sh','start.bat','install-node.sh','install-node.ps1','advisor-tests.mjs','test_advisor.py','THIRD_PARTY_NOTICES.md','.gitignore']:
        package.write(HERE / name, 'clocktower/' + name)
    for path in (HERE / 'data').rglob('*'):
        if path.is_file():
            package.write(path, 'clocktower/' + str(path.relative_to(HERE)))
    for path in (HERE / 'docs').rglob('*'):
        if path.is_file():
            package.write(path, 'clocktower/' + str(path.relative_to(HERE)))
    for path in (HERE / '.github').rglob('*.yml'):
        package.write(path, 'clocktower/' + str(path.relative_to(HERE)))
    package.write(offline, offline.name)
print(f'Offline edition: {offline} ({offline.stat().st_size:,} bytes)')
print(f'Corresponding source: {archive} ({archive.stat().st_size:,} bytes)')
