"""Public version fingerprints for the on-device scanner. Never persist manifest URLs."""
import json,re
from pathlib import Path,PurePosixPath
from urllib.parse import urlparse
import requests

queue=Path('tools/scan-queue.json')
index=Path('signatures.json')
patterns={
    'enderal-sprintjump':r'sprintjump\.dll|enderal - sprint jump mcm\.esp',
    'skyrimse-sprintjump':r'sprintjump\.dll|sprint jump mcm\.esp',
    'k78-cheathub':r'k78cheathub\.dll',
    'civ5-cheatmenu':r'civ5 cheat menu.*\.modinfo|cheatmenurows\.lua',
    'cp2077-cheatmenu':r'cheatmenu\.reds|cheatmenupopup\.reds',
    'da2-restored':r'readme\.txt',
    'da2-communitypatch':r'readme\.txt',
    'da2-cheatmenu':r'dinput8\.dll',
    'ds2-cheatmenu':r'dinput8\.dll',
    'ds3-cheatmenu':r'dinput8\.dll',
    'eu4-achievement-enabler':r'version\.dll',
    'eu4-cheatmenu':r'dtuner\.mod|descriptor\.mod|dtuner_effects\.txt',
    'isaac-cheatmenu':r'main\.lua|metadata\.xml',
    'projectzomboid-477':r'mod\.info|pzcheatmenu_main\.lua',
    'tww3-cheatmenu':r'kandro_cheat_menu\.pack',
    'underrail-cheatmenu':r'underrailcheats(?:\.exe|\.bepinex\.dll)',
    'witcher3-15815':r'cheatmenu\.ws',
    'brotato-cheatmenu':r'manifest\.json|kandro78-cheatmenu\.zip',
    'poe1-treeoverlay':r'poe tree overlay\.exe'
}
def eligible(k,v):
    name=v['file']['name']
    if not re.fullmatch(r'[\w.+ -]{1,60}',v.get('version') or ''):return False
    if re.search('source|diagnostic|straight arrows|strong arrows|marvin mode|test only',name,re.I):return False
    if 'Optional Tweaks' in name and not k.endswith('-tweaks'):return False
    if k.endswith('-tweaks') and 'Optional Tweaks' not in name:return False
    if k=='eu4-cheatmenu' and 'Achievement' in name:return False
    return True
def entries(k,rows):
    if k.startswith('g1r-'):pattern=r'gothicmod\.json'
    elif k.startswith('kcd'):pattern=r'mod\.manifest'
    else:pattern=patterns.get(k,r'(?:\w*cheat\w*|sprintjump|enderalfasttravel|lootgoblin|passiveregen|plantvacuum|enderalweightless)\.(?:dll|asi)|main\.lua')
    out=[]
    for path,size,digest in rows:
        path=PurePosixPath(path.replace('\\','/').lower())
        if not re.fullmatch(pattern,path.name) or not re.fullmatch(r'[a-z0-9 ._()-]{1,100}',path.name):continue
        if not isinstance(size,int) or not 16<=size<=67108864 or not re.fullmatch('[a-fA-F0-9]{64}',digest):continue
        if path.name=='readme.txt' and 'da2 ' not in path.parent.name:continue
        row=[path.name,size,digest.lower()]
        if row not in out:out.append(row)
    return out[:6]
def add(db,key,version,rows):
    batch=entries(key,rows)
    if not batch:return False
    slot=db.setdefault(key,{}).setdefault(version,[])
    for item in batch:
        if item not in slot:slot.append(item)
    return True
def save(db):
    index.write_text(json.dumps(db,sort_keys=True,separators=(',',':'))+'\n',encoding='utf8',newline='\n')
def update():
    db=json.loads(index.read_text(encoding='utf8'))
    session=requests.Session()
    for k,v,source in json.loads(queue.read_text(encoding='utf8')):
        url=urlparse(source)
        if url.scheme!='https' or url.hostname!='mod-file-manifests.nexusmods.com':continue
        try:
            r=session.get(source,timeout=10,allow_redirects=False)
            r.raise_for_status()
            rows=[(x['file_path'],x['file_size'],x['file_hashes']['SHA256']) for x in r.json()['files']]
            if not add(db,k,v,rows):print('::warning::Review scanner rules for '+k)
        except (requests.RequestException,KeyError,ValueError,TypeError):
            print('::warning::Manifest unavailable for '+k)
    save(db)
    print(len(db),'indexed listings')
if __name__=='__main__':update()
