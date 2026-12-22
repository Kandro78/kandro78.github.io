"""Public version fingerprints for the on-device scanner. Never persist manifest URLs."""
import json,re,hashlib,tempfile,zipfile,zlib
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
    'dao-cheatmenu':r'daocheatmenu\.dll|dinput8\.dll',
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
    if not version_ok(v.get('version')):return False
    if re.search(r'\b(?:source(?: code)?|diagnostic|test only)\b',name,re.I):return False
    if k=='g1r-unofficialpatch' and 'Optional Tweaks' in name:return False
    if k=='kcd1-cheatmenu' and name in ('Straight Arrows','Strong Arrows'):return False
    if k=='g1r-achievementswithmods' and 'Marvin Mode' in name:return False
    if k.endswith('-tweaks') and 'Optional Tweaks' not in name:return False
    if k=='eu4-cheatmenu' and 'Achievement' in name:return False
    return True
def entries(k,rows):
    if re.search(r'-(?:nx|gh|ws)\d+$',k):return automatic(k,rows)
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
def package_files(rows):
    # Reject unsafe or ambiguous paths instead of publishing a partial inventory.
    result={}
    if not rows or len(rows)>12000:raise ValueError('inventory count')
    for raw,size,digest in rows:
        path=PurePosixPath(raw.replace('\\','/').lower())
        if (path.is_absolute() or '..' in path.parts or not path.name or len(str(path))>512
            or re.search(r'[:\x00-\x1f]',str(path)) or not isinstance(size,int)
            or not 0<=size<=2**53-1 or not re.fullmatch('[a-fA-F0-9]{64}',digest)):
            raise ValueError('invalid package entry')
        row=[str(path),size,digest.lower()]
        if result.setdefault(str(path),row)!=row:raise ValueError('duplicate file')
    return list(result.values())

def ancillary(path):
    # Settings, documentation and shared runtimes may be omitted or customized.
    name=path.name
    return bool(re.search(r'(^|/)(optional[^/]*|bepinex/(core|interop|config|patchers))/',str(path))
                or re.search(r'^(readme|license|changelog|preview\.|third.party|0harmony|winhttp\.|doorstop|\.doorstop|install\.|uninstall\.)',name)
                or name.endswith(('.ini','.md','.pdb','.log')) or name in ('settings.json','config.json','enabled.txt'))

def attach(marker,rows):
    import posixpath
    anchors=[path for path,size,h in rows if [PurePosixPath(path).name,size,h]==marker[:3]]
    if not anchors:return False
    # Keep alternate builds separate. The browser selects one coherent package.
    variants=marker[3] if len(marker)==5 and marker[4]=='packages' else []
    for anchor in anchors:
        base=posixpath.dirname(anchor)
        files=[]
        for path,size,h in rows:
            if path==anchor:continue
            rel=posixpath.relpath(path,base)
            files.append([rel,size,h]+([1] if ancillary(PurePosixPath(path)) else []))
        variant=[base,sorted(files)]
        if variant not in variants:variants.append(variant)
    marker[3:]=[sorted(variants,key=lambda x:(len(x[1]),x),reverse=True),'packages']
    return True

def add(db,key,version,rows):
    rows=package_files(rows)
    batch=entries(key,rows) or automatic(key,rows)
    if not batch and re.search(r'-ws\d+$',key):
        # A game-specific extension may have no scoring rule yet.
        candidates=[(size,PurePosixPath(path).name,h) for path,size,h in rows
                    if 0<size<=134217728 and not ancillary(PurePosixPath(path))]
        if candidates:
            size,name,h=max(candidates)
            batch=[[name,size,h]]
    if not batch:return False
    slot=db.setdefault(key,{}).setdefault(version,[])
    for item in batch:
        marker=next((x for x in slot if x[:3]==item),None)
        if marker is None:
            marker=item
            slot.append(marker)
        if not attach(marker,rows):raise ValueError('missing inventory anchor')
    return True

def workshop_input(value):
    import base64
    if not value:return {}
    if value.startswith('z:'):
        decoder=zlib.decompressobj()
        value=decoder.decompress(base64.b64decode(value[2:],validate=True),4000001)
        if not decoder.eof or decoder.unused_data or len(value)>4000000:raise ValueError('inventory limit')
    records=json.loads(value)
    if not isinstance(records,dict) or any(not re.fullmatch(r'\d{1,20}',u) for u in records):
        raise ValueError('Workshop IDs')
    return records

def workshop_package(item,record):
    from discovery import STEAM_OWNER
    if not isinstance(record,dict) or item.get('creator')!=STEAM_OWNER or item.get('result')!=1:return None
    if not str(item.get('hcontent_file','')).isdigit() or int(item['hcontent_file'])<=0:return None
    if item.get('visibility')!=0 or item.get('banned'):return None
    if str(item.get('consumer_app_id'))!=record.get('app'):return None
    if str(item.get('hcontent_file'))!=record.get('content') or item.get('time_updated')!=record.get('updated'):return None
    try:
        rows=package_files(record['files'])
        if len(rows)!=len(record['files']) or sum(r[1] for r in rows)!=int(item['file_size']):return None
        if not version_ok(record['version']):return None
    except (ValueError,TypeError,KeyError,AttributeError):return None
    return record['version'],rows

def queue_workshop(m,item,local,remote,indexed,state,jobs,now):
    from discovery import STEAM_OWNER
    if item.get('creator')!=STEAM_OWNER or not m.get('steamOK'):return
    uid=item['publishedfileid']
    content=str(item.get('hcontent_file'))
    key=m['key']
    prefix=f'w:{key}:{content}:'
    previous=next((x[len(prefix):] for x in state['done'] if x.startswith(prefix)),None)
    versions=indexed.get(key,{})
    standalone=not m.get('nexus') and not m.get('repo')
    if standalone and previous in versions:m['version']=previous
    if remote and remote.get('content')==content and remote.get('unavailable'):
        state.setdefault('cloud',{})[uid]=dict(content=content,retry=int(now)+86400)
    package=workshop_package(item,remote)
    cloud=bool(package)
    if not package:package=workshop_package(item,local)
    if not package:return
    v,rows=package
    # Prefer the exact release already known for these files. Avoid creating a
    # conflicting version when a Workshop package omits or reformats its version.
    candidates=entries(key,rows) or automatic(key,rows)
    known=[ver for ver,markers in versions.items()
           if candidates and all(any(marker[:3]==c for marker in markers) for c in candidates)]
    if previous in versions:v=previous
    elif len(known)==1:v=known[0]
    elif not standalone and v not in versions:v='Workshop '+str(item['time_updated'])
    if cloud:
        state.setdefault('cloud',{})[uid]=dict(content=content,token=prefix+v)
    jobs.append(['workshop',key,v,prefix+v,rows])
    if standalone:m['version']=v

def inventory_coverage(db):
    total=single=0
    for key,versions in db.items():
        for version,markers in versions.items():
            if not markers or any(len(m)!=5 or m[4]!='packages' or not m[3] for m in markers):
                raise ValueError(f'No package inventory for {key} {version}')
            total+=1
            single+=all(not files for m in markers for _,files in m[3])
    return total,single

def save(db):
    index.write_text(json.dumps(db,sort_keys=True,separators=(',',':'))+'\n',encoding='utf8',newline='\n')
# Release URLs are short-lived. Persist public IDs only, and refresh URLs on retries.
ledger=Path('.github/scan-state.json')
def load_state():
    return json.loads(ledger.read_text(encoding='utf8')) if ledger.exists() else {'done':[],'retry':[],'since':{}}

def version_ok(v):
    return isinstance(v,str) and re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9.+_ ()-]{0,59}',v)

def needs_scan(m,indexed,state):
    return m['key'] in state['retry'] or m.get('version') not in indexed.get(m['key'],{})

def nexus_jobs(key,selected,versions,db,state):
    current=selected['version']
    family=(selected.get('file') or {}).get('id')
    for candidate in versions:
        v=candidate.get('version')
        if not version_ok(v) or not eligible(key,candidate):continue
        same=family and (candidate.get('file') or {}).get('id')==family
        if not (v==current and candidate['category'] in ('main','optional')):
            # Include intervening releases of the same file if two updates land between polls.
            if not (same and candidate['category']=='old_version' and v not in db.get(key,{})):continue
        uid=str(candidate.get('id',''))
        token=f'n:{key}:{uid}:{v}'
        if uid.isdigit() and token in state['done'] and v in db.get(key,{}):continue
        yield ['nexus',key,v,token,candidate.get('manifest_url') or '']

def github_jobs(m,releases,latest,db,state):
    if not latest:return
    key=m['key']
    since=state['since'].get(key,latest['published_at'])
    state['since'][key]=since
    for rel in releases:
        if rel.get('draft') or rel.get('prerelease') or not rel.get('published_at'):continue
        v=rel['tag_name'].lstrip('v')
        if not version_ok(v):continue
        if rel!=latest and rel['published_at']<since:continue
        for a in rel['assets']:
            if a.get('state')!='uploaded' or not a['name'].lower().endswith('.zip'):continue
            if re.search(r'\b(?:sources?|symbols|debug)\b',a['name'].replace('_',' '),re.I):continue
            token=f'g:{key}:{a["id"]}:{v}'
            if token in state['done'] and v in db.get(key,{}):continue
            yield ['github',key,v,token,dict(repo=m['repo'],url=a['browser_download_url'],
                  size=a['size'],digest=a.get('digest'))]

# Prefer a mod's manifest or runtime component. A generic readme, bundled loader,
# dependency, save file or image is not evidence that the mod is installed.
def score(path):
    name=path.name
    if not re.fullmatch(r'[\w .()+-]{1,120}',name) or name.startswith('.'):return 0
    if '/bepinex/core/' in '/'+str(path) or '/bepinex/interop/' in '/'+str(path):return 0
    if any(p in ('..','__macosx','redist','runtimes','localization','translations','licenses','dependencies','node_modules') for p in path.parts):return 0
    if re.search(r'^(?:system\.|microsoft\.|mono\.|unity|0harmony|bepinex|winhttp\.|dinput8\.|version\.dll|dxgi\.|newtonsoft|steam_api|vcruntime|msvcp|mscorlib|gameassembly|ue4ss\.|installer|unins|setup\.|crashreport|injector|python\d|libcrypto|libssl|ffmpeg|icudtl|discord|clrjit|hostfxr|coreclr|hostpolicy|netstandard|libgcc|modloader|modorganizer|modmanager|skse64_|addresslibrary)',name):return 0
    if name in ('gothicmod.json','mod.manifest','manifest.json','submodule.xml','mod.info','metadata.xml','descriptor.mod','mod.json','modinfo.json','manifest.xml','module.xml','info.json','manifest.toml'):return 110
    if path.suffix in ('.zip','.civ5mod','.esp','.esm','.esl','.asi','.pak','.pack','.archive','.mod','.modinfo','.pck','.dll','.exe','.jar','.reds','.ws','.asi','.daimod','.erf','.s4mod','.bsa','.ba2','.ucas','.utoc','.bundle','.gamedatabundle'):return 95
    if path.suffix in ('.lua','.as','.pex','.gd','.ncs','.gda','.js','.py','.cs','.xml','.json','.toml','.cfg','.ini','.txt','.bin','.dat','.bytes','.tsv','.csv','.patch','.res','.uplugin','.plugin','.swf','.ini','.asset','.assets','.dds','.mesh'):
        if re.search(r'readme|credits|config|license|changelog|example|sample|settings|default|^data\.|^lang|uninstall|^install|version\.txt|notice|^log\.|^options',name):return 0
        return 80 if name in ('main.lua','init.lua','main.gd','main.js') else 55
    return 0

def automatic(k,rows):
    choices=[]
    for path,size,digest in rows:
        path=PurePosixPath(path.replace('\\','/').lower())
        if not isinstance(size,int) or not 16<=size<=67108864:continue
        if not isinstance(digest,str) or not re.fullmatch('[a-fA-F0-9]{64}',digest):continue
        weight=score(path)
        if not weight:continue
        if re.search(r'kandro|k78|cheatmenu',path.stem):weight+=20
        if path.name in ('sprintjump.dll','sprint jump mcm.esp','enderal - sprint jump mcm.esp'):continue
        choices.append((weight,-len(path.parts),size,path.name,digest.lower()))
    result=[]
    for _,_,size,name,digest in sorted(choices,reverse=True):
        if name in [r[0] for r in result]:continue
        result.append([name,size,digest])
        if len(result)==3:break
    return result

def download_zip(session,source):
    from urllib.parse import urljoin
    size=source['size']
    if not isinstance(size,int) or not 0<size<=256*1024*1024:raise ValueError('ZIP size limit')
    repo=source['repo']
    if not re.fullmatch(r'[\w.-]+',repo):raise ValueError('repo')
    url=source['url']
    if not url.startswith('https://github.com/Kandro78/'+repo+'/releases/download/'):raise ValueError('release URL')
    for _ in range(4):
        parsed=urlparse(url)
        if parsed.scheme!='https' or parsed.hostname not in ('github.com','release-assets.githubusercontent.com','objects.githubusercontent.com') or parsed.username or parsed.port not in (None,443):raise ValueError('release host')
        with session.get(url,timeout=(8,30),stream=True,allow_redirects=False) as response:
            if response.is_redirect:
                url=urljoin(url,response.headers['location'])
                continue
            response.raise_for_status()
            with tempfile.TemporaryFile(dir=queue.parent) as tmp:
                h=hashlib.sha256()
                for block in response.iter_content(1024*1024):
                    if tmp.tell()+len(block)>size:raise ValueError('unexpected ZIP size')
                    h.update(block)
                    tmp.write(block)
                if tmp.tell()!=size or (source.get('digest') and source['digest']!='sha256:'+h.hexdigest()):raise ValueError('ZIP integrity')
                return zip_rows(tmp)
    raise ValueError('too many redirects')

def zip_rows(stream):
    # Hash every file in place, without extracting or running any package content.
    rows=[]
    with zipfile.ZipFile(stream) as z:
        if len(z.infolist())>12000:raise ValueError('too many files')
        budget=768*1024*1024
        for info in z.infolist():
            if info.is_dir():continue
            if info.flag_bits&1 or info.compress_type not in (zipfile.ZIP_STORED,zipfile.ZIP_DEFLATED):
                raise ValueError('unsupported ZIP entry')
            if info.file_size>budget:raise ValueError('unpacked size limit')
            budget-=info.file_size
            with z.open(info) as f:digest=hashlib.file_digest(f,'sha256').hexdigest()
            rows.append((info.filename,info.file_size,digest))
    return package_files(rows)

def process(db,state,jobs,reader):
    completed=set(state['done'])
    retry=set()
    counts={'nexus':0,'github':0,'workshop':0}
    for platform,k,v,token,source in jobs:
        fresh=platform=='workshop' and any(x.get('token')==token for x in state.get('cloud',{}).values())
        if token in completed and v in db.get(k,{}) and not fresh:continue
        if counts[platform]>={'github':6,'nexus':80,'workshop':32}[platform]:
            retry.add(k)
            continue
        counts[platform]+=1
        try:
            rows=reader(platform,source)
            if not add(db,k,v,rows):raise ValueError('no supported marker')
        except (requests.RequestException,KeyError,ValueError,TypeError,AttributeError,OSError,RuntimeError,zipfile.BadZipFile,EOFError,zlib.error) as error:
            print(f'::warning::Scanner pending for {k} on {platform} ({type(error).__name__}). Retrying on next sync.')
            retry.add(k)
        else:
            completed.add(token)
            if fresh:
                for info in state['cloud'].values():
                    if info.get('token')==token:
                        info.pop('token')
                        info['verified']=True
            print('Scanner indexed',platform,k,v)
    state.update(done=sorted(completed),retry=sorted(retry))

def coverage(db,catalog):
    owners={}
    for key,versions in db.items():
        for version,files in versions.items():
            for row in files:owners.setdefault(tuple(row[:3]),set()).add((key,version))
    gaps=[]
    for mod in catalog:
        key,v=mod['key'],mod['version']
        if v=='Workshop':
            gaps.append(key)
            print('::warning::Workshop revision only, package unavailable for '+key)
            continue
        matches=[]
        for row in db.get(key,{}).get(v,[]):
            group=owners[tuple(row[:3])]
            if {k for k,_ in group}=={key}:matches.append(group)
            elif row[0]=='sprintjump.dll':matches.append({pair for pair in group if pair[0]==key})
        if not matches or len(set.intersection(*matches))!=1:
            gaps.append(key)
            print('::warning::Scanner cannot uniquely identify the latest release of '+key+'. Check release markers.')
    return gaps

def update():
    db=json.loads(index.read_text(encoding='utf8'))
    session=requests.Session()
    def reader(platform,source):
        if platform=='workshop':return source
        if platform=='github':return download_zip(session,source)
        if not source.startswith('https://mod-file-manifests.nexusmods.com/'):raise ValueError('manifest source')
        r=session.get(source,timeout=15,allow_redirects=False)
        r.raise_for_status()
        return [(x['file_path'],x['file_size'],x['file_hashes']['SHA256']) for x in r.json()['files']]
    batch=json.loads(queue.read_text(encoding='utf8'))
    state=load_state()
    state['since']=batch['since']
    state['cloud']=batch.get('cloud',{})
    process(db,state,batch['jobs'],reader)
    import os
    catalog=json.JSONDecoder().raw_decode(Path('catalog.js').read_text(encoding='utf8').split(' = ',1)[1])[0]
    gaps=coverage(db,catalog)
    total,single=inventory_coverage(db)
    print(total,'version inventories checked,',single,'single-file packages')
    summary=os.getenv('GITHUB_STEP_SUMMARY')
    if summary:
        with open(summary,'a',encoding='utf8') as f:
            print('### Scanner coverage',file=f)
            print(total,'version inventories checked,',single,'single-file packages.',file=f)
            print(sum(bool(x.get('verified')) for x in state['cloud'].values()),'Workshop downloads verified on GitHub.',file=f)
            for uid,info in state['cloud'].items():
                if not info.get('verified'):print('* Steam download pending for Workshop item',uid,file=f)
            print(len(catalog)-len(gaps),'of',len(catalog),'current listings identifiable.',file=f)
            for k in sorted(set(gaps+state['retry'])):print('* Check scanner files for',k,file=f)
    save(db)
    ledger.write_text(json.dumps(state,sort_keys=True,indent=2)+'\n',encoding='utf8',newline='\n')
    print(len(db),'indexed listings,',len(state['retry']),'pending')
if __name__=='__main__':update()
