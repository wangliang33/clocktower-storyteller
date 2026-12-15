"""Archive the reference site's public data, scripts and role artwork. Re-runnable."""
import base64
import concurrent.futures as futures
import datetime
import json
from pathlib import Path
import time
import urllib.request
import ssl

HERE = Path(__file__).resolve().parent
DATA = HERE / 'data'
DATA.mkdir(exist_ok=True)
(DATA / 'scripts').mkdir(exist_ok=True)
(DATA / 'icons').mkdir(exist_ok=True)
API = 'https://apiran.dogyupi.com'
SITE = 'https://ran.dogyupi.com'
CTX = ssl.create_default_context()

def fetch(url):
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Clocktower-local-archive/2.0'})
            with urllib.request.urlopen(req, timeout=35, context=CTX) as response:
                return response.read()
        except Exception:
            if attempt == 2:
                raise
            time.sleep(1 + attempt)

def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')))

def main():
    snapshot = json.loads(fetch(API + '/api/botc/data'))
    write_json(DATA / 'reference.json', snapshot)
    first = json.loads(fetch(API + '/api/scripts?limit=100&offset=0'))
    items = first['items']
    for offset in range(100, first['total'], 100):
        items.extend(json.loads(fetch(API + f'/api/scripts?limit=100&offset={offset}'))['items'])
    sets = json.loads(fetch(API + '/api/scripts?kind=roleset&limit=100'))['items']
    items = list({x['slug']: x for x in items + sets}.values())
    write_json(DATA / 'catalog.json', items)
    errors = []
    def detail(item):
        path = DATA / 'scripts' / (item['slug'] + '.json')
        if not path.exists():
            path.write_bytes(fetch(API + '/api/scripts/' + item['slug']))
        return json.loads(path.read_text())
    details = []
    with futures.ThreadPoolExecutor(max_workers=5) as pool:
        tasks = {pool.submit(detail, item): item['slug'] for item in items}
        for i, task in enumerate(futures.as_completed(tasks), 1):
            try:
                details.append(task.result())
            except Exception as error:
                errors.append({'slug': tasks[task], 'error': str(error)})
            if i % 100 == 0 or i == len(items):
                print(f'Scripts {i}/{len(items)}, errors {len(errors)}', flush=True)
    # Keep legacy compact IDs as aliases so version-1 saves remain usable.
    import re
    old = json.loads(re.search(r'window.BASE_ROLES = (.*);', (HERE / 'roles.js').read_text()).group(1))
    normalize = lambda value: re.sub(r'[^a-z0-9]', '', value.lower())
    legacy = {normalize(r['id']): r['id'] for r in old}
    aliases = {r['id']: legacy.get(normalize(r['id']), r['id']) for r in snapshot['roles']}
    roles = []
    for original in snapshot['roles']:
        r = dict(original)
        r['sourceId'] = r['id']
        r['id'] = aliases[r['id']]
        roles.append(r)
    by_id = {r['id']: r for r in roles}
    extension_count = 0
    for script in details:
        if script.get('kind') != 'roleset':
            continue
        for entry in script.get('payload') or []:
            if not isinstance(entry, dict) or entry.get('id') == '_meta' or not entry.get('ability'):
                continue
            r = dict(entry)
            r['edition'] = script['slug']
            r['sourceId'] = r['id']
            if r['id'] not in by_id:
                by_id[r['id']] = r
                extension_count += 1
    # The reference's public LLM export contains five more roles than its API.
    # Preserve both datasets rather than silently dropping those older entries.
    full = fetch(SITE + '/llms-full.txt').decode('utf-8')
    (DATA / 'reference-full.txt').write_text(full)
    import ast
    rich = {}
    html = fetch(SITE + '/game').decode('utf-8')
    for src in re.findall(r'<script[^>]+src="([^"]+)"', html):
        if '0llnf3tizuhs2' not in src:
            continue
        chunk = fetch(SITE + src).decode('utf-8')
        (DATA / 'reference-role-details.js.txt').write_text(chunk)
        for literal in re.findall(r"JSON.parse\(('(?:\\.|[^'\\])*')\)", chunk):
            try:
                value = json.loads(ast.literal_eval(literal))
                if isinstance(value, dict) and value and all(isinstance(v, dict) and 'sections' in v for v in value.values()):
                    rich.update(value)
            except (ValueError, SyntaxError):
                continue
    write_json(DATA / 'role-details.json', rich)
    supplemental = 0
    faq = []
    for block in re.split(r'^## ', full, flags=re.M):
        match = re.search(r'https://ran.dogyupi.com/roles/([^\s]+)', block)
        if not match:
            if '分类：' in block:
                faq.append({'title': block.splitlines()[0], 'text': '\n'.join(block.splitlines()[3:]).strip()})
            continue
        source_id = match.group(1)
        id = aliases.get(source_id, source_id)
        if id not in by_id:
            ability = re.search(r'^能力：(.*)', block, re.M)
            team = 'townsfolk' if ' · 镇民 · ' in block else 'minion' if ' · 爪牙 · ' in block else 'outsider' if ' · 外来者 · ' in block else 'demon'
            by_id[id] = {'id': id, 'sourceId': source_id, 'name': block.splitlines()[0], 'team': team, 'edition': 'roleset-qunxing', 'ability': ability.group(1) if ability else '', 'firstNight': 0, 'otherNight': 0, 'reminders': [], 'supplemental': True, 'guide': '参考站全文补充角色；源数据未给出数字夜序，请说书人根据角色说明手动配置夜序。'}
            supplemental += 1
            # Reuse any icon and actual night metadata supplied by an archived script.
            for detail in details:
                found = next((e for e in detail.get('payload') or [] if isinstance(e, dict) and e.get('id') == source_id and e.get('ability')), None)
                if found:
                    for key in ['image', 'icon', 'firstNight', 'otherNight', 'firstNightReminder', 'otherNightReminder', 'reminders']:
                        if key in found:
                            by_id[id][key] = found[key]
                    break
        by_id[id]['referenceText'] = block.strip()
        if source_id in rich:
            by_id[id]['detail'] = rich[source_id]
    extension_count += supplemental
    roles = list(by_id.values())
    icons = {}
    def artwork(r):
        url = r.get('icon') or r.get('image')
        if isinstance(url, list):
            url = url[0] if url else ''
        if not isinstance(url, str) or not url:
            return None
        if url.startswith('/'):
            url = SITE + url
        if not url.startswith('https://'):
            return None
        name = normalize(r['id']) + '.asset'
        path = DATA / 'icons' / name
        if not path.exists():
            path.write_bytes(fetch(url))
        raw = path.read_bytes()
        mime = 'image/webp' if raw[:4] == b'RIFF' else 'image/png' if raw.startswith(b'\x89PNG') else 'image/jpeg' if raw.startswith(b'\xff\xd8') else 'image/svg+xml' if b'<svg' in raw[:500] else None
        if not mime:
            raise ValueError('Unexpected image response for ' + r['id'])
        return r['id'], 'data:' + mime + ';base64,' + base64.b64encode(raw).decode()
    with futures.ThreadPoolExecutor(max_workers=5) as pool:
        tasks = {pool.submit(artwork, r): r['id'] for r in roles}
        for task in futures.as_completed(tasks):
            try:
                result = task.result()
                if result:
                    icons[result[0]] = result[1]
            except Exception as error:
                errors.append({'icon': tasks[task], 'error': str(error)})
    manifest = {'source': SITE, 'api': API, 'revision': snapshot['revision'], 'syncedAt': datetime.datetime.now().isoformat(), 'officialRoles': len(snapshot['roles']), 'extensionRoles': extension_count, 'supplementalRoles': supplemental, 'roles': len(roles), 'catalog': len(items), 'catalogTotal': first['total'], 'archivedScripts': len(details), 'icons': len(icons), 'errors': errors, 'notice': '数据与角色图标来自参考站公开接口及角色全文；规则和美术版权归原作者。本项目未发现参考站公开源码仓库，不声称其代码开源。'}
    write_json(DATA / 'manifest.json', manifest)
    bundle = {'manifest': manifest, 'roles': roles, 'faq': faq, 'aliases': aliases, 'editions': snapshot['editions'], 'jinxes': snapshot['jinxes'], 'nightFlow': snapshot['nightFlow'], 'catalog': items, 'scripts': {d['slug']: d for d in details}, 'icons': icons}
    (HERE / 'source-data.js').write_text('window.CLOCK_DATA=' + json.dumps(bundle, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(json.dumps(manifest, ensure_ascii=False), flush=True)

if __name__ == '__main__':
    main()
