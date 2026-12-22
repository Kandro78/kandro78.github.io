"""Read public release metadata. Keep credentials and raw responses out of the site."""
import html, io, json, os, re, time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse
import requests
import discovery,release_watch,metrics,listings,signatures
scan_jobs=[]
scan_state=signatures.load_state()
indexed=json.loads(signatures.index.read_text(encoding="utf8"))
events=[]
from PIL import Image

root=Path(__file__).resolve().parents[1]
source=root/'catalog.js'
data=json.loads(source.read_text(encoding='utf8').split(' = ',1)[1].split(';\nconst checked')[0])
today=datetime.now(timezone.utc).date().isoformat()
if not listings.path.exists() or today not in json.loads((root/'history.json').read_text()):
    os.environ['FULL_CHECK']='1'
key=os.environ.pop('NEXUS_API_KEY')
if not key:raise RuntimeError('Missing Nexus release reader secret')
def get(path):
    for delay in (.33,3,12):
        time.sleep(delay)
        r=requests.get('https://api.nexusmods.com/v3'+path,headers={'apikey':key,'User-Agent':'K78Mods/1.0'},timeout=35,allow_redirects=False)
        if r.status_code not in (429,500,502,503,504):break
    r.raise_for_status()
    return r.json()['data']

def clean(text):
    return html.unescape(re.sub(r'<br\s*/?>','\n',text or '')).strip().replace('—',', ').replace('–','-')

def gallery(d,uid):
    images=[a for a in d['gallery_images'] if a['url']!= (d.get('primary_image') or {}).get('url')]
    result=[]
    for a in (images or d['gallery_images'])[:3]:
        assert str(a['id']).isdigit()
        name='gallery-'+uid+'-'+str(a['id'])
        dest=root/'assets'/(name+'.webp')
        if not dest.exists():
            u=urlparse(a['url'])
            assert u.scheme=='https' and u.hostname in ('staticdelivery.nexusmods.com','images.nexusmods.com')
            r=requests.get(a['url'],timeout=35)
            r.raise_for_status()
            image=Image.open(io.BytesIO(r.content))
            image.thumbnail((1280,1280))
            image.save(dest,quality=87)
        result.append(name)
    return result

def refresh(x,items):
    uid=x['mod']['id']
    assert uid.isdigit()
    for m in items:
        m['downloads']=None if m['key'].endswith('-tweaks') else x['stats']['downloads']
        m['uniqueDownloads']=None if m['key'].endswith('-tweaks') else x['stats'].get('unique_downloads')
        m['endorsements']=None if m['key'].endswith('-tweaks') else x['stats'].get('endorsements')
        m['nexusStatus']=x['mod']['status']
    if x['mod']['status']!='published':return
    stamp=[x['updated_at'],x['media_count'],x['file_count'],x['quarantined_file_count']]
    if all(m.get('stamp')==stamp and not signatures.needs_scan(m,indexed,scan_state) for m in items) and not os.getenv('FULL_CHECK'):return
    files=get('/mods/'+uid+'/files')['mod_files']
    versions=[]
    for f in files:
        versions.extend(get('/mod-files/'+f['id']+'/versions')['versions'])
    logs=get('/mods/'+uid+'/changelogs')
    public=get('/mods/'+uid)
    for m in items:
        opt=m['key'].endswith('-tweaks')
        choices=[v for v in versions if v['category']==('optional' if opt else 'main') and (not opt or 'Optional Tweaks' in v['name'])]
        choices=[v for v in choices if v['is_primary']] or choices
        if len(choices)!=1:
            m['nexusStatus']='check files'
            continue
        v=choices[0]
        scan_jobs.extend(signatures.nexus_jobs(m['key'],v,versions,indexed,scan_state))
        events.append((v['uploaded_at'],m['key'],v['version'],'Nexus'))
        if not opt:
            for old in versions:
                if (old.get('file') or {}).get('id') and old['file']['id']==(v.get('file') or {}).get('id') and old['category'] in ('main','old','old_version','archived'):
                    events.append((old['uploaded_at'],m['key'],old['version'],'Nexus'))
        if m['repo']!='K78CheatHub' and v['description']:m['note']=clean(v['description'])
        if not opt:
            m['features']=listings.features(public.get('description'))
            for log in logs:
                listings.add(m['key'],log.get('version'),'Nexus',[clean(s) for s in log['entries']])
        if not opt and (m.get('stamp') or m['version']!=v['version']):
            m['shots']=gallery(public,uid) or m['shots']
        if m['version']!=v['version']:m['reviewCompatibility']=True
        m.update(stamp=stamp,scan=v['security_scan_status'],version=v['version'],date=v['uploaded_at'][:10])
        m['changes']=next(([clean(s) for s in log['entries']] for log in logs if log['version']==m['version']),[])
        assert re.fullmatch(r'[\w.+ -]+',m['version'])
    print('Checked',items[0]['key'],flush=True)

owners=release_watch.owners(get)

pages={}
for x in owners:
    d=x['mod']
    pages[discovery.public_url(d)]=x
known={m['nexus'].split('?')[0] for m in data if m['nexus']}
if len(known.intersection(pages))<len(known)*.85:raise RuntimeError('Incomplete Nexus owner list')
for url in sorted(known):
    items=[m for m in data if m['nexus'].split('?')[0]==url]
    if url in pages:refresh(pages[url],items)
    else:
        for m in items:m['nexusStatus']='unlisted'
for url in sorted(pages.keys()-known):
    discovery.add_nexus(data,pages[url],refresh)
try:profile=discovery.workshop_profile()
except requests.RequestException as exc:
    print('Workshop discovery deferred:',type(exc).__name__)
    profile={}
steam={m['steam'].split('=')[-1]:m for m in data if m['steam']}
workshop=signatures.workshop_input(os.getenv('WORKSHOP_INVENTORIES'))
ids=sorted(set(steam)|set(profile)|set(workshop))
details=release_watch.details(ids)

for item in details:
    uid=item['publishedfileid']
    if uid not in steam:
        game=discovery.game_match(data,'',app=str(item.get('consumer_app_id','')))
        name=profile.get(uid) or (game and game['game'])
        discovery.add_steam(data,item,name,root/'assets')
steam={m['steam'].split('=')[-1]:m for m in data if m['steam']}
for item in details:
    if item['publishedfileid'] not in steam:continue
    m=steam[item['publishedfileid']]
    m['steamOK']=item['result']==1 and item.get('visibility')==0 and not item.get('banned')
    m['subs']=item.get('subscriptions') if m['steamOK'] else None
    m['favorites']=item.get('favorited') if m['steamOK'] else None
    if m['steamOK']:
        m['steamUpdated']=item.get('time_updated')
        if not m.get('nexus'):m['features']=listings.features(item.get('description'))
        for field in ('time_created','time_updated'):
            if item.get(field):
                events.append((datetime.fromtimestamp(item[field],timezone.utc).isoformat(),m['key'],'Workshop','Steam'))
    if m['steamOK'] and not m['nexus']:
        date=datetime.fromtimestamp(item['time_updated'],timezone.utc).date().isoformat()
        if date>m['date']:
            m['date']=date
            m['version']='Workshop'
            m['reviewCompatibility']=True
        uid=item['publishedfileid']
        if not m.get('repo') and item.get('creator')==discovery.STEAM_OWNER:
            prefix=f"w:{m['key']}:{item.get('hcontent_file')}:"
            previous=next((x[len(prefix):] for x in scan_state['done'] if x.startswith(prefix)),None)
            if previous and previous in indexed.get(m['key'],{}):
                m['version']=previous
            package=signatures.workshop_package(item,workshop.get(uid))
            if package:
                version,rows=package
                token=f"w:{m['key']}:{item['hcontent_file']}:{version}"
                scan_jobs.append(['workshop',m['key'],version,token,rows])
                m['version']=version
try:
    for repo in discovery.github_candidates(data):
        r=discovery.github_get('https://api.github.com/repos/Kandro78/'+repo['name']+'/releases/latest')
        if r.status_code==404:continue
        r.raise_for_status()
        discovery.add_github(data,repo,r.json())
except requests.RequestException as exc:
    print('GitHub discovery deferred:',type(exc).__name__)
discovery.page_keys(data)
for m in data:
    if not m['repo']:continue
    releases=[]
    url='https://api.github.com/repos/Kandro78/'+m['repo']+'/releases?per_page=100'
    while url:
        r=discovery.github_get(url)
        m['githubOK']=r.status_code!=404
        if not m['githubOK']:break
        r.raise_for_status()
        releases+=r.json()
        url=r.links.get('next',{}).get('url')
    packages=release_watch.packages
    m['githubDownloads']=sum(a['download_count'] for rel in releases for a in packages(rel))
    for rel in releases:
        if not rel['draft'] and not rel['prerelease'] and packages(rel):
            listings.add(m['key'],rel['tag_name'].lstrip('v'),'GitHub',[clean(rel.get('body'))])
            events.append((rel['published_at'],m['key'],rel['tag_name'].lstrip('v'),'GitHub'))
    latest=next((v for v in releases if not v['draft'] and not v['prerelease'] and packages(v)),None)
    scan_jobs.extend(signatures.github_jobs(m,releases,latest,indexed,scan_state))
    if not latest:m['githubOK']=False
    else:

        m['githubVersion']=latest['tag_name'].lstrip('v')
        if not m['nexus']:
            m.update(version=m['githubVersion'],date=latest['published_at'][:10])
        if m['githubVersion']==m['version'] and latest['body']:m['changes']=[clean(latest['body'])]
for m in data:
    if any(m.get(k)==False for k in ('steamOK','githubOK')) or m.get('nexusStatus','published')!='published' or m['scan']=='quarantined':
        print('Review availability:',m['key'])
for m in data:
    if m['nexus'] and m.get('nexusStatus')=='published':
        events.append((m['date'],m['key'],m['version'],'Nexus'))
signatures.queue.write_text(json.dumps({'jobs':scan_jobs,'since':scan_state['since']}),encoding='utf8')
listings.save()
stamp=int(time.time())
today=datetime.fromtimestamp(stamp,timezone.utc).date().isoformat()
metrics.record(data,stamp,'poll' if os.getenv('MODE')=='poll' else 'refresh',events)
history=root/'history.json'
readings=json.loads(history.read_text()) if history.exists() else {}
readings[today]={k:sum(m.get(k) or 0 for m in data) for k in ['downloads','githubDownloads','subs']}
history.write_text(json.dumps(readings,indent=2)+'\n')
source.write_text('const catalog = '+json.dumps(data,ensure_ascii=False,indent=2)+';\nconst checked = "'+today+'";\n',encoding='utf8',newline='\n')
print(readings[today])

with open(os.environ['GITHUB_OUTPUT'],'a') as output:
    print('build=true',file=output)

