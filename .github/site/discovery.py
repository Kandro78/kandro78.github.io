"""Convert verified public releases to stable catalog entries. No private project scanning."""
import html,io,re,os
from urllib.parse import urlparse
from PIL import Image
from datetime import datetime,timezone
import requests

STEAM_OWNER='76561198056392973'
STEAM_URL='https://steamcommunity.com/sharedfiles/filedetails/?id='
NEXUS='https://www.nexusmods.com/'
def normalized(value):
    return ''.join(c for c in value.casefold() if c.isalnum())

def title(value):
    return re.sub(r'\s*\(\d+ languages?\)\s*$','',value,flags=re.I).strip() or value

def category(value):
    value=value.casefold()
    if 'cheat menu' in value or 'trainer' in value:return 'Cheat menus'
    if 'patch' in value or 'fix' in value:return 'Patches'
    if re.search('overlay|utility|skip |achievement|tool',value):return 'Utilities'
    return 'Gameplay'

def public_url(d):
    domain=d['game']['domain_name']
    if not re.fullmatch('[a-z0-9_-]+',domain) or not str(d['game_scoped_id']).isdigit():
        raise ValueError('Unexpected Nexus ID')
    return NEXUS+domain+'/mods/'+str(d['game_scoped_id'])

def game_match(data,name,domain='',app=''):
    for m in data[1:]:
        if ((domain and m['nexus'].startswith(NEXUS+domain+'/')) or
            (app and app==m.get('steamApp',m['art'])) or normalized(name)==normalized(m['game'])):
            return m
    return None

def identity(t,game):
    t=re.sub(r'\((?:F\d+|[^)]*launch option[^)]*)\)','',title(t),flags=re.I)
    t=re.sub(r'^(?:in-game |simple )?cheat menu$','Cheat Menu',t.strip(),flags=re.I)
    n=normalized(t)
    for prefix in [normalized(game['game']),game['key'].split('-')[0]]:
        if n.startswith(prefix) and len(n)>len(prefix):n=n[len(prefix):]
    return n

def existing(data,game,name,field):
    if not game:return None
    matches=[m for m in data[1:] if m['game']==game['game'] and not m[field]
             and identity(m['title'],game)==identity(name,game)]
    return matches[0] if len(matches)==1 else None

def entry(game,name,prefix,ident,source,date,version,note):
    if game:prefix=game['key'].split('-')[0]
    key=prefix+'-'+source+ident
    if not re.fullmatch('[a-z0-9]+-[a-z]+[0-9]+',key):raise ValueError('Invalid generated key')
    return dict(key=key,game=game['game'] if game else '',title=title(name),version=version,date=date,
                nexus='',steam='',repo='',downloads=None,scan='',category=category(name),
                art=game['art'] if game else 'cthulhu',shots=[],note=note,reviewCompatibility=True)

def add_nexus(data,x,refresh):
    d=x['mod']
    if x['affiliation']!='owner' or d['status']!='published' or d.get('adult_content') or not x['file_count']:return
    url=public_url(d)
    if any(m['nexus'].split('?')[0]==url for m in data):return
    game=game_match(data,d['game']['name'],domain=d['game']['domain_name'])
    old=existing(data,game,d['name'],'nexus')
    m=dict(old) if old else entry(game,d['name'],'n'+str(d['game']['id']),str(d['game_scoped_id']),'nx','','','See Nexus Mods for installation instructions.')
    m.update(nexus=url,game=m['game'] or d['game']['name'],version='')
    refresh(x,[m])
    if not m['version'] or m['nexusStatus']!='published':
        print('Waiting for main file:',url)
        return
    if m['art']=='cthulhu' and m['shots']:m['art']=m['shots'][0]
    if old:old.update(m)
    else:data.append(m)
    print('Added Nexus listing',url,m['key'])

def workshop_profile():
    items={}
    for page in range(1,101):
        r=requests.get(f'https://steamcommunity.com/profiles/{STEAM_OWNER}/myworkshopfiles/',params={'p':page,'numperpage':30},timeout=20)
        r.raise_for_status()
        blocks=re.split(r'data-publishedfileid="(\d+)"',r.text)
        before=len(items)
        for i in range(1,len(blocks),2):
            match=re.search(r'class="workshopItemApp"[^>]*>([^<]+)<',blocks[i+1])
            if match:items[blocks[i]]=html.unescape(match[1]).strip()
        if len(items)==before or not re.search(r'class="pagelink"[^>]*>[\s]*'+str(page+1)+r'\s*<',r.text):
            if len(items)-before<30:break
    if not items:print('Workshop discovery unavailable. Retrying next refresh.')
    return items

def steam_preview(item,folder):
    url=item.get('preview_url','')
    token=str(item.get('hcontent_preview',''))
    if not token.isdigit() or urlparse(url).hostname!='images.steamusercontent.com' or not url.startswith('https://'):return
    stem='gallery-'+item['publishedfileid']+'-'+token
    try:
        r=requests.get(url,timeout=20,allow_redirects=False)
        r.raise_for_status()
        image=Image.open(io.BytesIO(r.content))
        image.thumbnail((1280,1280))
        image.save(folder/(stem+'.webp'),quality=87)
        return stem
    except (requests.RequestException,OSError):
        print('Preview unavailable:',item['publishedfileid'])

def add_steam(data,item,name,folder=None):
    uid=item['publishedfileid']
    if not (uid.isdigit() and item['result']==1 and item.get('creator')==STEAM_OWNER and
            item.get('visibility')==0 and not item.get('banned') and name and item.get('title')):return
    url=STEAM_URL+uid
    if any(m['steam']==url for m in data):return
    app=str(item['consumer_app_id'])
    game=game_match(data,name,app=app)
    m=existing(data,game,item['title'],'steam')
    if not m:
        refs=re.findall(r'nexusmods\.com/([a-z0-9_-]+/mods/\d+)',item.get('description',''))
        matches=[a for a in data[1:] if not a['steam'] and a['nexus'].removeprefix(NEXUS) in refs
                 and (not game or a['game']==game['game'])]
        if len(matches)==1:m=matches[0]
    if not m:
        date=datetime.fromtimestamp(item['time_updated'],timezone.utc).date().isoformat()
        m=entry(game,item['title'],'s'+app,uid,'ws',date,'Workshop',
                'Subscribe on Steam Workshop and let Steam finish downloading before launching. Check the listing for required items.')
        m['game']=m['game'] or name
        data.append(m)
    if not m['shots'] and folder:
        preview=steam_preview(item,folder)
        if preview:
            m['shots']=[preview]
            if m['art']=='cthulhu':m['art']=preview
    m.update(steam=url,steamApp=app)
    print('Added Workshop listing',uid,m['key'])

def github_candidates(data):
    known={m['repo'].lower() for m in data}
    url='https://api.github.com/users/Kandro78/repos?type=owner&per_page=100'
    while url:
        r=github_get(url)
        r.raise_for_status()
        for repo in r.json():
            name=repo['name']
            if (repo['private'] or repo['fork'] or repo['archived'] or name.lower() in known
                or repo['owner']['login'].lower()!='kandro78' or not re.fullmatch(r'[\w.-]+',name)):continue
            if (set(repo['topics']) & {'game-mod','game-mods','k78-mod','cheat-menu','game-trainer'}
                or re.search(r'cheat[-_ ]?menu|[-_]mod$',name,re.I)):
                yield repo
        url=r.links.get('next',{}).get('url')

def add_github(data,repo,rel):
    if not rel or rel.get('draft') or rel.get('prerelease') or not any(a['name'].lower().endswith('.zip') for a in rel['assets']):return
    if any(m['repo'].lower()==repo['name'].lower() for m in data):return
    text=' '.join((repo.get('description') or '',repo.get('homepage') or '',rel.get('body') or ''))
    refs=re.findall(r'nexusmods\.com/([a-z0-9_-]+/mods/\d+)',text)
    matches=[m for m in data if not m['repo'] and m['nexus'].removeprefix(NEXUS) in refs]
    if len(matches)==1:m=matches[0]
    else:
        name=repo['name'].replace('-',' ').replace('_',' ')
        games={m['game']:m for m in data[1:] if normalized(m['game']) in normalized(name)}
        game=max(games.values(),key=lambda m:len(m['game']),default=None)
        m=existing(data,game,name,'repo')
        if not m:
            m=entry(game,name,'gh'+str(repo['id']),str(repo['id']),'gh',rel['published_at'][:10],
                    rel['tag_name'].lstrip('v'),'See the GitHub setup guide and release notes for installation instructions.')
            m['game']=m['game'] or re.sub(r'\s*(?:cheat ?menu|mod)$','',name,flags=re.I).strip() or name
            data.append(m)
    m['repo']=repo['name']
    print('Added GitHub listing',m['key'])

def page_keys(data):
    keys={'index','demo','stats','help','hub','community','library','404'}
    groups={}
    for i,m in enumerate(data):
        k=m['key']
        if not re.fullmatch('[a-z0-9-]+',k) or k in keys:raise ValueError('Invalid or duplicate page: '+k)
        keys.add(k)
        if i:
            slug='game-'+k.split('-')[0]
            if groups.setdefault(m['game'],slug)!=slug:raise ValueError('Inconsistent game slug')
    if len(groups)!=len(set(groups.values())) or keys.intersection(groups.values()):raise ValueError('Game slug collision')
    readers={'rss'}|{'rss-'+slug for slug in groups.values()}
    if keys & readers:raise ValueError('RSS page collision')
    return keys|set(groups.values())|readers

def github_get(url):
    if not url.startswith('https://api.github.com/'):raise ValueError('Unexpected GitHub URL')
    token=os.environ.get('GH_TOKEN')
    headers={'Authorization':'Bearer '+token} if token else {}
    return requests.get(url,headers=headers,timeout=30)
