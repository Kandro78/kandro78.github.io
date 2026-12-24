from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import os,json,re
from discovery import page_keys
from urllib.parse import urlparse
root=Path(__file__).resolve().parents[1]
os.chdir(root)
pages=list(root.glob('*.html'))
data=json.loads(Path('catalog.js').read_text(encoding='utf8').split(' = ',1)[1].split(';\nconst checked')[0])
assert {p.stem for p in pages}==page_keys(data)
for m in data[1:]:
    assert Path('assets/'+m['art']+'.webp').is_file()
    assert any(m[k] for k in ('nexus','steam','repo'))
with Image.open(root/'assets/k78-crest.png') as face:
    assert face.size==(144,144) and face.mode=='RGBA' and face.getpixel((0,0))[3]==0
for page in pages:
    text=page.read_text(encoding='utf8')
    for link in re.findall(r'(?:href|src)="([^"]+)"',text):
        if link!='/' and not urlparse(link).scheme and not link.startswith('#'):assert Path(link.split('#')[0]).is_file(),(page,link)
    assert 'sizes="144x144" href="assets/k78-crest.png"' in text and 'assets/icon192.png' in text,page
    assert '<img src="assets/k78-crest.png"' in text,page
    assert 'og:image' in text
    assert Image.open(root/'social'/(page.stem+'.jpg')).size==(1200,630)
import xml.etree.ElementTree as ET
for path in [Path('feed.xml'),*Path('feeds').glob('*.xml')]:
    assert ET.parse(path).findall('./channel/item'),path
assert len(list(Path('feeds').glob('*.xml')))==len(set(m['game'] for m in data[1:]))
assert len(json.loads(Path('app.webmanifest').read_text())['icons'])==2
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome')
    p=browser.new_page()
    p.set_default_timeout(4000)
    errors=[]
    p.on('pageerror',lambda ex:errors.append(str(ex)))
    def load(name,w=390):
        p.set_viewport_size(dict(width=w,height=920))
        p.goto((root/name).as_uri())
        p.evaluate('document.fonts.ready')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(name,w)
    for feed in ('feed.xml','feeds/game-kcd2.xml'):
        name='rss.html' if feed=='feed.xml' else 'rss-'+Path(feed).stem+'.html'
        for w in [390,320,1440]:load(name,w)
        assert p.locator('#copyFeed').get_attribute('data-url')=='https://kandro78.github.io/'+feed
        assert p.locator('.releaseRow').count()==len(ET.parse(feed).findall('./channel/item'))
        assert p.locator('.feedTools a').get_attribute('href')==feed
    for w in [1440,768,390,320]:load('index.html',w)
    assert p.locator('html').get_attribute('data-theme')=='rlyeh'
    p.locator('.dock summary').click()
    p.locator('#theme').click()
    assert p.locator('[data-palette]').count()==17
    assert p.locator('#palettePicker select').bounding_box()['x']>=p.locator('#palettePicker').bounding_box()['x']
    # Compare deterministic frames without changing the saved theme in the next checks.
    assert p.evaluate('''() => {
        const c=document.createElement('canvas'),ctx=c.getContext('2d'),frames=new Set()
        c.width=390;c.height=180
        for(const button of document.querySelectorAll('[data-palette]')){
            button.click()
            for(const t of [1.3,2.6]){
                ctx.clearRect(0,0,c.width,c.height)
                window.k78Atmosphere(ctx,c.width,c.height,t)
                frames.add(c.toDataURL())
            }
        }
        document.querySelector('[data-palette=rlyeh]').click()
        return frames.size
    }''')==34
    p.locator('[data-palette=venom] + .pstar').click()
    p.locator('#palettePicker select').select_option('random')
    assert p.locator('html').get_attribute('data-theme')=='venom'
    p.locator('[data-palette=venom] + .pstar').click()
    for theme,expected in {'rlyeh':'rgb(217, 232, 164)','ember':'rgb(98, 232, 213)','abyss':'rgb(255, 150, 120)','violet':'rgb(255, 209, 102)'}.items():
        p.locator('[data-palette='+theme+']').click()
        p.wait_for_timeout(400)
        assert p.locator('html').get_attribute('data-theme')==theme
        assert p.locator('.hero .btn.red').evaluate("e=>getComputedStyle(e).backgroundColor")==expected,theme
    p.reload()
    assert p.locator('.card').count()==len(data)-1
    p.locator('.star').first.click()
    p.reload()
    p.get_by_text('Favorites',exact=True).click()
    assert p.locator('.card').count()==1
    p.locator('#filters button').first.click()
    p.locator('#query').fill('kcd2')
    assert p.locator('.card[href="kcd2-cheatmenu.html"]').count()==1
    p.locator('#motion').click()
    p.locator('nav a').nth(2).click()
    p.locator('.update').first.wait_for()
    assert p.locator('.update').count()==len(data)
    p.keyboard.press('Escape')
    p.evaluate("statistics({'2026-01-01':{downloads:100,githubDownloads:20,subs:8},'2026-01-02':{downloads:130,githubDownloads:20,subs:9}})")
    assert p.locator('.plot circle').count()==2
    for name in ['demo.html','k78-cheathub.html','kcd2-cheatmenu.html']:
        for w in [1440,390]:load(name,w)
    for w in [1440,768,390,320]:load('stats.html',w)
    assert p.locator('.mast .page-atmosphere').count()==1
    for theme in ('rlyeh','violet'):
        p.locator('.dock summary').click()
        p.locator('#theme').click()
        p.locator('[data-palette='+theme+']').click()
        p.keyboard.press('Escape')
        p.wait_for_function('''() => {
            const color=getComputedStyle(document.querySelector('.graph polyline')).stroke
            return color===getComputedStyle(document.querySelector('.rank i')).backgroundColor &&
                color===(document.documentElement.dataset.theme==='violet'?'rgb(255, 209, 102)':'rgb(217, 232, 164)')
        }''')
    assert p.locator('.heat button').count()>0
    assert p.locator('.pick').count()==3
    assert p.locator('#year canvas').evaluate("el=>getComputedStyle(el).position==='static'")
    p.locator('[data-metric="6"]').click()
    assert 'unique' in p.locator('#measure').inner_text()
    p.locator('.pick').first.select_option('skyrimse-cheatmenu')
    for mode in ('2','4','5','0'):
        p.locator('#measure2').select_option(mode)
        assert p.locator('#legend').inner_text()
    p.locator('#period2').select_option('0')
    p.locator('#overlay input').press('Home')
    assert 'UTC' in p.locator('#legend').inner_text()
    assert p.locator('.hours button,.hours i').count()==168
    p.locator('#replay').click()
    assert p.locator('#recapText').inner_text()
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.locator('.heat button').last.click()
    assert p.locator('.daylist a').count()>0
    p.locator('[data-metric="3"]').click()
    assert p.locator('#measure').inner_text()=='Steam subscriptions'
    p.locator('[data-period="3"]').click()
    p.locator('.curve input').press('Home')
    assert 'UTC' in p.locator('.cursor').inner_text()
    p.locator('#group').select_option('1')
    assert p.locator('.leaders .rank').first.get_attribute('href').startswith('game-')
    p.locator('#trendPeriod').select_option('2')
    assert p.locator('.trends').inner_text()
    load('k78-cheathub.html',320)
    assert p.locator('.curve svg').count()==1
    assert not p.locator('script[src*="gc.zgo"]').count()
    load('demo.html',320)
    p.locator('#connect').click()
    p.locator('[role=switch]').first.click()
    assert p.locator('[aria-checked=true]').count()==1
    p.locator('#pick button').last.click()
    p.locator('#connect').click()
    p.get_by_text('+1 level').click()
    assert 'Level 2' in p.locator('#status').inner_text()
    for path in pages:
        p.goto(path.as_uri())
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),path
        if p.locator('.gallery button').count():
            p.locator('.gallery button').last.click()
            p.locator('.gallery a img').evaluate('el=>el.decode()')
    load('index.html',390)
    p.locator('#query').fill('item editor')
    assert p.locator('.card[href="dao-cheatmenu.html"]').count()==1
    p.locator('#clearAll').click()
    p.locator('#platform').select_option('steam')
    assert 0<p.locator('.card').count()<len(data)
    load('hub.html',390)
    assert p.locator('.hubgame').count()==32
    p.locator('#hubquery').fill('god mode')
    assert 0<p.locator('.hubgame:visible').count()<32
    load('kcd2-cheatmenu.html',390)
    p.locator('.keeper input').fill('0.1.0')
    p.locator('.keeper button').first.click()
    assert 'Update available' in p.locator('.verdict').inner_text()
    p.locator('.gallery a').click()
    assert p.locator('.zoom').is_visible()
    p.keyboard.press('Escape')
    load('library.html',390)
    assert p.locator('.deltaLink').count()==1
    p.locator('[data-do=remove]').click()
    assert p.locator('.deltaLink').count()==0
    # Synthetic local files exercise the same detection path without game installs in CI.
    import hashlib
    assert p.locator('#pickFolder').count()==1
    assert json.loads(Path('signatures.json').read_text())['kcd2-cheatmenu']
    content=b'K78 scanner positive fixture'
    entry=['mod.manifest',len(content),hashlib.sha256(content).hexdigest(),[['mods/test',[['data/base.pak',7,hashlib.sha256(b'correct').hexdigest()]]]],'packages']
    p.evaluate("""db=>{
      const original=window.fetch
      window.fetch=(url,...args)=>url==='signatures.json'?Promise.resolve(new Response(JSON.stringify(db))):original(url,...args)
    }""",{'kcd2-cheatmenu':{'0.1.0':[entry]}})
    def choose(body,name='mod.manifest'):
        p.locator('#folderInput').evaluate("""async (input,[body,name])=>{
            const data=new DataTransfer()
            const file=new File([body],name)
            Object.defineProperty(file,'webkitRelativePath',{value:'Mods/cheat_menu/mod.manifest'})
            data.items.add(file)
            input.files=data.files
            await input.onchange({target:input})
        }""",[body.decode(),name])
    choose(content)
    assert '0.1.0' in p.locator('#findings').inner_text()
    assert p.locator('.deltaLink').count()==1
    choose(b'X'*len(content))
    assert 'No exact match.' in p.locator('#scanNote').inner_text()
    assert p.locator('.deltaLink').count()==1
    steam=next(m for m in data if m.get('steam') and m.get('steamUpdated') and not m.get('nexus'))
    uid=steam['steam'].split('=')[-1]
    acf='"WorkshopItemsInstalled" { "'+uid+'" { "timeupdated" "'+str(steam['steamUpdated'])+'" } } "WorkshopItemDetails" {}'
    choose(acf.encode(),'appworkshop_123.acf')
    assert 'Workshop' in p.locator('#findings').inner_text()
    assert p.evaluate("k=>JSON.parse(localStorage['k78-installed'])[k]",steam['key'])=='Workshop '+str(steam['steamUpdated'])
    # Use a secure test origin for origin-private directories, with local assets only.
    import mimetypes
    def asset(route):
        path=root/urlparse(route.request.url).path.lstrip('/')
        if path.is_file() and path.parent==root and path.name!='sw.js':
            route.fulfill(path=path,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
        else:route.abort()
    p.route('https://scanner.test/**',asset)
    p.goto('https://scanner.test/library.html')
    p.evaluate("""db=>{
      const original=window.fetch
      window.fetch=(url,...args)=>url==='signatures.json'?Promise.resolve(new Response(JSON.stringify(db))):original(url,...args)
    }""",{'kcd2-cheatmenu':{'0.1.0':[entry]}})
    # Keep test folders in the browser's isolated origin storage.
    p.evaluate("""async body=>{
      const fs=await navigator.storage.getDirectory()
      window.dir=async (root,name)=>root.getDirectoryHandle(name,{create:true})
      window.put=async (dir,name,text)=>{
        const h=await dir.getFileHandle(name,{create:true}),w=await h.createWritable()
        await w.write(text);await w.close()
      }
      window.firstRoot=await dir(fs,'PrivateName')
      window.secondRoot=await dir(fs,'OtherMods')
      window.mod=await dir(await dir(firstRoot,'mods'),'TestMod')
      await put(mod,'mod.manifest',body)
      await put(await dir(await dir(firstRoot,'profiles'),'PrivateProfile'),'modlist.txt','-TestMod')
      await put(firstRoot,'vortex.deployment.json',JSON.stringify({files:[{relPath:'mods/TestMod/mod.manifest'}]}))
      window.showDirectoryPicker=async()=>firstRoot
    }""",content.decode())
    p.locator('#remember').check()
    p.evaluate("()=>document.querySelector('#pickFolder').onclick()")
    assert 'Missing package files' in p.locator('#findings').inner_text()
    p.locator('.healthRow summary').click()
    assert 'Disabled' in p.locator('#findings').inner_text()
    assert 'Vortex' in p.locator('#findings').inner_text()
    p.evaluate("""async ()=>{
      await put(await dir(mod,'Data'),'base.pak','changed contents')
      await document.querySelector('#dropZone').ondrop({preventDefault(){},dataTransfer:{items:[{kind:'file',getAsFileSystemHandle:async()=>secondRoot}]}})
      window.rescan=()=>document.querySelector('#again').onclick()
      await rescan()
    }""")
    assert p.locator('.savedLine').count()==2
    assert 'Modified' in p.locator('#findings').inner_text()
    assert '1 cached' in p.locator('#scanNote').inner_text()
    p.evaluate("""async ()=>{
      await put(await dir(mod,'Data'),'base.pak','correct')
      await rescan()
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.report=text}})
      await document.querySelector('#findings>button').click()
    }""")
    assert p.locator('.healthRow.scan-update').count()==1
    assert '2/2' in p.evaluate('window.report')
    assert 'Private' not in p.evaluate('window.report')
    assert p.evaluate("window.report.includes('kcd2-cheatmenu')")
    assert p.locator('.healthRow summary a').get_attribute('href').startswith('https://')
    p.evaluate("""async body=>{await put(secondRoot,'mod.manifest',body);await rescan()}""",content.decode())
    assert 'Multiple copies' in p.locator('#findings').inner_text()
    p.evaluate("""async ()=>{
      await secondRoot.removeEntry('mod.manifest')
      await put(mod,'mod.manifest','edited')
      await rescan()
    }""")
    assert 'Modified' in p.locator('#findings').inner_text()
    p.evaluate("""async ()=>{
      await mod.removeEntry('mod.manifest')
      window.perm=secondRoot.queryPermission
      secondRoot.queryPermission=async()=>'denied'
      await rescan()
    }""")
    assert 'Partial scan' in p.locator('#scanNote').inner_text()
    assert not p.locator('.healthRow').count()
    p.evaluate("async()=>{secondRoot.queryPermission=perm;await rescan()}")
    assert 'No longer found' in p.locator('#findings').inner_text()
    p.locator('.healthRow summary').click()
    p.once('dialog',lambda d:d.accept())
    p.locator('.healthRow button').click()
    assert 'kcd2-cheatmenu' not in p.evaluate("JSON.parse(localStorage['k78-installed'])")
    assert 'kcd2-cheatmenu' in p.evaluate("JSON.parse(localStorage['k78-scan-backup']).installed")
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.once('dialog',lambda d:d.accept())
    p.locator('#scan-restore').click()
    p.wait_for_function("JSON.parse(localStorage['k78-installed'])['kcd2-cheatmenu']==='0.1.0'")
    assert not errors,errors[:4]
    print(len(pages),'pages and social cards, relative links, layout, galleries, demo, history, favorites, filters passed')
    browser.close()

