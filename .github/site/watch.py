"""Read Steam public branch numbers independently of the credentialed release reader."""
import concurrent.futures as cf, time, json,requests
from pathlib import Path
from metrics import read,save
from urllib.parse import urlparse
now=int(time.time())
mods=json.JSONDecoder().raw_decode(Path('catalog.js').read_text(encoding='utf8').split(' = ',1)[1])[0]
hub=read(Path('tools/hub.json'),[])
file=Path('.github/monitor.json')
state=read(file,{'apps':{},'links':{}})
apps={m['art'] for m in mods if m['art'].isdigit() and m['art']!='0'}|{g['app'] for g in hub if g['app']!='0'}
def check(app):
    prev=state['apps'].get(app,{})
    if now-prev.get('checked',0)<21600:return
    try:
        r=requests.get('https://api.steamcmd.net/v1/info/'+app,timeout=10)
        r.raise_for_status()
        branch=r.json()['data'][app]['depots']['branches']['public']
        build=str(int(branch['buildid']))
        when=int(branch['timeupdated'])
        if when>now or when<prev.get('published',0):return
        state['apps'][app]=dict(build=build,published=when,checked=now)
    except (requests.RequestException,KeyError,ValueError,TypeError):
        print('::warning::Could not refresh Steam build for '+app)
def link(url):
    prev=state['links'].get(url,{})
    if now-prev.get('checked',0)<86400:return
    if urlparse(url).hostname not in {'www.nexusmods.com','steamcommunity.com','github.com','ko-fi.com','kandro78.github.io','www.nexusmods.com'} or not url.startswith('https://'):return
    try:
        with requests.get(url,timeout=9,stream=True,allow_redirects=False) as r:
            status=r.status_code
        state['links'][url]={'status':status,'checked':now}
        if status in (404,410):print('::warning::Check missing link '+url)
    except requests.RequestException:print('::warning::Link check deferred for '+url)
with cf.ThreadPoolExecutor(4) as pool:
    list(pool.map(check,sorted(apps)))
    urls=set()
    for m in mods:
        for field,ok in [('steam',m.get('steamOK')),('nexus',m.get('nexusStatus')=='published'),('repo',m.get('githubOK'))]:
            if m.get(field) and ok is False:print('::warning::Review '+field+' listing for '+m['key'])
    urls.update('https://github.com/Kandro78/'+m['repo']+'/releases/latest' for m in mods if m.get('repo'))
    urls.update(['https://ko-fi.com/kandro78','https://github.com/Kandro78','https://www.nexusmods.com/profile/Kandro78/mods','https://github.com/Kandro78/K78CheatHub/wiki'])
    state['links']={u:v for u,v in state['links'].items() if u in urls and v['status'] in (200,301,302)}
    list(pool.map(link,sorted(urls)))
print(len(state['apps']),'Steam builds,',len(state['links']),'links checked')
if now-state.get('issueCheck',0)>1800:
    try:
        board={k:[] for k in ('planned','in-progress','upcoming')}
        r=requests.get('https://api.github.com/repos/Kandro78/kandro78.github.io/issues',params={'state':'open','per_page':100},timeout=12)
        r.raise_for_status()
        for issue in r.json():
            if 'pull_request' in issue:continue
            for label in issue['labels']:
                if label['name'] in board:
                    board[label['name']].append([int(issue['number']),issue['title'][:140]])
        state.update(roadmap=board,issueCheck=now)
    except (requests.RequestException,KeyError,ValueError,TypeError):
        print('::warning::GitHub roadmap refresh deferred')
save(file,state)
