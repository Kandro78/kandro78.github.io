"""Read public Workshop releases on a separate read-only runner. Never run mod files."""
import base64,hashlib,json,os,re,subprocess,tempfile,time,zipfile,zlib
import xml.etree.ElementTree as ET
from pathlib import Path
import requests
import discovery,release_watch,signatures

def wanted(item,state,now):
    if (item.get('result')!=1 or item.get('creator')!=discovery.STEAM_OWNER
        or item.get('visibility')!=0 or item.get('banned')):return False
    if not all(re.fullmatch(r'[1-9][0-9]{0,19}',str(item.get(key,''))) for key in
               ('publishedfileid','consumer_app_id','hcontent_file','time_updated','file_size')):return False
    if int(item['file_size'])>512*1024*1024:return False
    info=state.get('cloud',{}).get(item['publishedfileid'],{})
    if info.get('content')!=str(item['hcontent_file']):return True
    return not info.get('verified') and now>=info.get('retry',0)

def version(name,raw):
    if len(raw)>262144:return None
    try:
        if name.endswith('.json'):
            value=next(v for k,v in json.loads(raw).items() if k.lower() in ('version_number','version','modversion'))
        elif name=='mod.info':
            value=re.search(r'(?im)^version\s*=\s*(.+)$',raw.decode())[1]
        else:
            el=next(x for x in ET.fromstring(raw).iter() if x.tag.lower()=='version')
            value=el.get('value') or el.get('Value') or el.text
        if isinstance(value,str) and re.fullmatch(r'v?[0-9][0-9a-zA-Z.+_ -]{0,48}',value.strip()):
            return value.strip().removeprefix('v')
    except (ValueError,TypeError,AttributeError,StopIteration,ET.ParseError,LookupError):
        pass

def inventory(workshop,item):
    uid=item['publishedfileid']
    app=str(item['consumer_app_id'])
    acf=(workshop/f'appworkshop_{app}.acf').read_text(encoding='utf8')
    block=acf.partition('"WorkshopItemsInstalled"')[2].partition('"WorkshopItemDetails"')[0]
    match=re.search(r'"'+uid+r'"\s*\{([^{}]*)\}',block)
    props=dict(re.findall(r'"(\w+)"\s*"(\d+)"',match[1])) if match else {}
    for prop,key in [('manifest','hcontent_file'),('size','file_size'),('timeupdated','time_updated')]:
        if props.get(prop)!=str(item[key]):raise ValueError('Wrong Steam revision')
    folder=workshop/'content'/app/uid
    if folder.resolve()!=folder.absolute():raise ValueError('Unexpected directory link')
    files=[]
    versions=[]
    size=0
    metadata={'mod.manifest','metadata.xml','manifest.json','mod.json','modinfo.json',
              'info.json','gothicmod.json','submodule.xml','mod.info','manifest.xml'}
    for path in folder.rglob('*'):
        if path.is_symlink():raise ValueError('Unexpected link')
        if path.is_dir():continue
        if not path.is_file() or len(files)>=12000:raise ValueError('Unexpected file')
        length=path.stat().st_size
        size+=length
        if size>int(item['file_size']):raise ValueError('Unexpected size')
        name=path.relative_to(folder).as_posix().lower()
        with path.open('rb') as f:digest=hashlib.file_digest(f,'sha256').hexdigest()
        files.append([name,length,digest])
        if path.name.lower() in metadata and length<=262144:
            versions.append((name.count('/'),version(path.name.lower(),path.read_bytes())))
        if name.endswith('.zip') and length<=32*1024*1024:
            try:
                with zipfile.ZipFile(path) as z:
                    for part in z.infolist():
                        n=Path(part.filename).name.lower()
                        if n in metadata and part.file_size<=262144 and not part.flag_bits&1:
                            versions.append((part.filename.count('/'),version(n,z.read(part))))
                            break
            except (zipfile.BadZipFile,RuntimeError,ValueError,zlib.error):pass
    if size!=int(item['file_size']):raise ValueError('Incomplete Steam download')
    choices=sorted((level,v) for level,v in versions if v)
    v=choices[0][1] if choices and len({ver for level,ver in choices if level==choices[0][0]})==1 else None
    return dict(content=str(item['hcontent_file']),app=app,updated=item['time_updated'],
                version=v or 'Workshop '+str(item['time_updated']),files=sorted(signatures.package_files(files)))

def encode(records):
    raw=json.dumps(records,separators=(',',':')).encode()
    if len(raw)>4000000:raise ValueError('Inventory too large')
    return 'z:'+base64.b64encode(zlib.compress(raw,9)).decode()

def install(client):
    subprocess.run(['bash','-ec', '''set -o pipefail
sudo apt-get -qq update > /dev/null
sudo apt-get install -qq -y lib32gcc-s1 lib32stdc++6 > /dev/null
curl -fsSL --retry 2 --max-time 60 https://steamcdn-a.akamaihd.net/client/installer/steamcmd_linux.tar.gz | tar -xz'''],cwd=client,timeout=140,check=True)

def signed_client():
    return Path(os.environ['RUNNER_TEMP'])/'workshop-client'

def requested_items(value):
    items=json.loads(value)
    if not isinstance(items,dict) or not 1<=len(items)<=24:raise ValueError('Invalid Workshop request')
    if not all(isinstance(n,str) and re.fullmatch(r'[1-9][0-9]{0,19}',n)
               for pair in items.items() for n in pair):raise ValueError('Invalid Workshop IDs')
    return items

def download(client,selected,session=None):
    account='anonymous'
    config=client/'config'/'config.vdf'
    if session:
        account,encoded=session
        if not re.fullmatch(r'[a-zA-Z0-9_]{2,64}',account) or not encoded:
            raise ValueError('SteamCMD sign-in is not configured')
        config.parent.mkdir(exist_ok=True)
    env={k:os.environ[k] for k in ('PATH','LANG','LC_ALL') if k in os.environ}
    env['HOME']=str(client)
    try:
        if session:
            with config.open('xb') as f:
                config.chmod(0o600)
                f.write(base64.b64decode(encoded,validate=True))
        args=['timeout','210','./steamcmd.sh','+force_install_dir',str(client/'content'),'+login',account]
        for item in selected:
            args.extend(['+workshop_download_item',str(item['consumer_app_id']),item['publishedfileid'],'validate'])
        subprocess.run([*args,'+quit'],cwd=client,env=env,stdin=subprocess.DEVNULL,
                       stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=225)
    finally:
        if session:config.unlink(missing_ok=True)

def run(signed=False):
    session=None
    if signed:
        session=(os.environ.pop('STEAM_ACCOUNT',''),os.environ.pop('STEAM_CONFIG',''))
        requested=requested_items(os.environ['REQUESTED_ITEMS'])
        pending=[i for i in release_watch.details(sorted(requested))
                 if wanted(i,{},0) and requested.get(i['publishedfileid'])==str(i['hcontent_file'])]
    else:
        data=json.JSONDecoder().raw_decode(Path('catalog.js').read_text(encoding='utf8').split(' = ',1)[1])[0]
        ids={m['steam'].split('=')[-1] for m in data if m.get('steam')}
        try:ids.update(discovery.workshop_profile())
        except requests.RequestException:pass
        items=release_watch.details(sorted(ids))
        state=signatures.load_state()
        now=float('inf') if os.getenv('RETRY_WORKSHOP')=='true' else int(time.time())
        pending=[i for i in items if wanted(i,state,now)]
        pending.sort(key=lambda i:i['publishedfileid'] in state.get('cloud',{}))
    if not pending:
        print('No Workshop downloads due')
        return
    selected=[]
    budget=768*1024*1024
    for item in pending[:24]:
        if int(item['file_size'])<=budget:
            selected.append(item)
            budget-=int(item['file_size'])
    records={}
    with tempfile.TemporaryDirectory() as tmp:
        client=signed_client() if signed else Path(tmp)
        if not signed:install(client)
        download(client,selected,session)
        for item in selected:
            uid=item['publishedfileid']
            try:
                result=inventory(client/'content/steamapps/workshop',item)
                if len(encode({**records,uid:result}))>100000:raise ValueError('Output budget')
                print('Verified Workshop item',uid,len(result['files']),'files')
            except (OSError,ValueError) as err:
                print('Workshop download unavailable',uid,type(err).__name__)
                result=dict(content=str(item['hcontent_file']),unavailable=True)
            records[uid]=result
    unavailable={uid:r['content'] for uid,r in records.items() if r.get('unavailable')}
    with open(os.environ['GITHUB_OUTPUT'],'a') as f:
        print('records='+encode(records),file=f)
        if unavailable and not signed:print('unavailable='+json.dumps(unavailable,separators=(',',':')),file=f)
    if signed and unavailable:
        print('::warning::Some Steam items remain unavailable. Check account access and SteamCMD login validity.')

if __name__=='__main__':
    import sys,shutil
    if '--install' in sys.argv:
        client=signed_client()
        client.mkdir(mode=0o700)
        install(client)
    elif '--signed' in sys.argv:
        try:
            run(True)
        except Exception:
            print('::error::SteamCMD retry failed. Check sign-in and item permissions.')
            sys.exit(1)
        finally:
            shutil.rmtree(signed_client(),ignore_errors=True)
    else:run()
