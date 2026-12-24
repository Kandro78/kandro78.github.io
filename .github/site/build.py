from pathlib import Path
from html import escape as e
import os,json,re,sys,metrics,enrich
from collections import defaultdict
from discovery import page_keys
from PIL import Image
root=Path(__file__).resolve().parents[1]
os.chdir(root)
metrics.export()
raw=Path('catalog.js').read_text(encoding='utf8')
mods=json.loads(raw.split(' = ',1)[1].split(';\nconst checked')[0])
base='https://kandro78.github.io/'
games=defaultdict(list)
page_keys(mods)
hub=mods[0]
for m in mods[1:]:games[m['game']].append(m)
gameNames=json.loads(Path('site.js').read_text(encoding='utf8').splitlines()[0].split(' = ')[1])
def slug(m):return 'game-'+m['key'].split('-')[0]
def art(m):return 'cthulhu' if m==hub else m['art']
def color(m):
    if m==hub:return '#ff5364'
    if m['art'] in ['1091500','489830','374320']:return {'1091500':'#ffdf23','489830':'#a2d4f4','374320':'#ffac49'}[m['art']]
    im=Image.open('assets/'+art(m)+'.webp').convert('RGB').resize((8,6))
    rgb=max(im.get_flattened_data(),key=lambda c:max(c)-min(c))
    return '#'+''.join('%02x'%int(85+170*v/max(1,max(rgb))) for v in rgb)
def label(m):return m['title'] if m==hub else m['game']+' · '+m['title']
def version(m):return 'Workshop' if m['version']=='Workshop' else 'v'+m['version']
def save(name,body):
    body=enrich.decorate(name,body)
    code=os.getenv('K78_GOATCOUNTER_SITE','')
    if code and name.endswith('.html'):
        assert re.fullmatch('[a-z0-9][a-z0-9-]{0,62}',code)
        script=Path('tools/visitors.js').read_text(encoding='utf8').replace('SITE_CODE',code)
        body=body.replace('</head>','<script>'+script+'</script></head>',1)
    Path(name).write_text(body,encoding='utf8',newline='\n')
head='<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" type="image/png" sizes="144x144" href="assets/k78-crest.png"><link rel="apple-touch-icon" href="assets/icon192.png"><link rel="stylesheet" href="style.css"><link rel="stylesheet" href="extra.css">'
nav='<header><div class="wrap bar"><a class="brand" href="index.html"><img src="assets/k78-crest.png" alt="">K78<span>MODS</span></a><a href="index.html#mods">Mod library</a><a href="demo.html">Hub demo</a><a href="stats.html">Stats</a><a href="index.html#updates">Updates</a></div></header>'
social={}
def metadata(key,name,desc,m,sub):
    assert re.fullmatch('[a-z0-9-]+',key)
    if key in {m['key'] for m in mods}:
        schema={'@context':'https://schema.org','@type':'SoftwareApplication','name':name,'operatingSystem':'Windows','applicationCategory':'GameApplication','softwareVersion':m['version'],'url':base+key+'.html','description':desc,'image':base+'social/'+key+'.jpg'}
    else:schema={'@context':'https://schema.org','@type':'WebPage','name':name,'description':desc}
    structured='<script type="application/ld+json">'+json.dumps(schema).replace('<',r'\u003c')+'</script>'
    social[key]=[name,sub,art(m),color(m)]
    url=base+('' if key=='index' else key+'.html')
    return structured+f'<link rel="canonical" href="{url}"><meta property="og:url" content="{url}"><meta property="og:type" content="website"><meta property="og:title" content="{e(name)} | K78 Mods"><meta property="og:description" content="{e(desc)}"><meta property="og:image" content="{base}social/{key}.jpg"><meta name="twitter:card" content="summary_large_image">'
def page(key,name,desc,m,body,sub=''):
    tags=metadata(key,name,desc,m,sub)
    save(key+'.html',f'<!doctype html><html lang="en"><head>{head}{tags}<title>{e(name)} | K78 Mods</title><meta name="description" content="{e(desc)}"><script defer src="page.js"></script></head><body class="inside" style="--accent:{color(m)}">{nav}<main class="wrap">{body}</main><footer><div class="wrap"><a href="index.html#mods">All mods</a><a href="https://ko-fi.com/kandro78">Support on Ko-fi</a></div></footer></body></html>')
def banner(m,name,kicker):
    return f'<section class="banner"><img src="assets/{art(m)}.webp" alt=""><div>{kicker}<h1>{e(name)}</h1></div></section>'
def row(m):
    return f'<a class="update" href="{m["key"]}.html"><small>{m["date"]}</small>{e(m["title"])}<span>{e(version(m))} ↗</span></a>'
def link(url,text):
    return f'<a class="btn" href="{e(url)}">{e(text)} ↗</a>'
compat={
 'cp2077':'2.5 / 2.51 · RED4ext, redscript 0.5.32, Codeware and TweakXL',
 'fo3':'1.7.0.3 · FOSE 1.2 beta 2','fo4':'1.11.240 · F4SE 0.7.9','fnv':'xNVSE',
 'g1r':'1.1 or later','gk2':'1.011 or newer','hades':'ModImporter','hades2':'Hell2Modding',
 'magicraft':'BepInEx included','bannerlord':'1.5.7','skyrimse':'SKSE and Address Library',
 'oblivionremastered':'UE4SS','settlers4':'S4ModApi','ds3':'1.15.2 / 1.15.0 · Offline only',
 'ds2':'Scholar of the First Sin · Offline only','lotf2023':'UE4SS · Offline only',
 'k78':'Windows 10 / 11 · 64-bit','da2-restored':'1.04','g1r-unofficialpatch-tweaks':'Unofficial Patch 1.0.27+'
}
for g,items in games.items():
    m=items[0]
    page(slug(m),g+' mods','Browse '+', '.join(a['title'] for a in items)+' for '+g,m,banner(m,g,'Game library')+enrich.gamepage(items,slug(m)),str(len(items))+' mod'+('s' if len(items)>1 else ''))
def dashboard(key):
    return f'<link rel="stylesheet" href="dashboard.css"><div class="metrics" data-key="{key}"></div><script defer src="catalog.js"></script><script defer src="series.js"></script><script defer src="analysis.js"></script><script defer src="dashboard.js"></script><script defer src="insights.js"></script>'
page('stats','K78 statistics','Follow downloads, Workshop subscriptions and release activity across the K78 library.',hub,dashboard(''),'Downloads and release activity')
for m in mods:
    key=m['key']
    prefix=key.split('-')[0]
    title=label(m)
    status=m.get('nexusStatus','published')
    desc=title+' '+version(m)+'. '+m['note']
    game='Windows trainer' if m==hub else f'<a href="{slug(m)}.html">{e(m["game"])} ↗</a>'
    body=banner(m,m['title'],game)+f'<div class="split"><div><p>{e(version(m))} · {m["date"]}</p>'
    if m['scan']=='quarantined':body+='<p class="warn">Nexus Mods quarantined this file. If your antivirus blocks it, leave it blocked and keep protection enabled. Check the latest release notes.</p>'
    links=''
    if m==hub:links+='<a class="btn red" href="demo.html">Try the demo</a>'
    if m['repo']:
        github='https://github.com/Kandro78/'+m['repo']
        if m.get('githubOK',True):links+=link(github+'/releases/latest','Release notes '+m.get('githubVersion',''))+link(github,'Setup guide')
        else:body+='<p class="warn">GitHub release unavailable</p>'
    if m['nexus']:
        if status=='published':links+=link(m['nexus'],'Nexus Mods')
        else:body+='<p class="warn">Nexus files need review</p>'
    if m['steam']:
        if m.get('steamOK',True):links+=link(m['steam'],'Steam Workshop')
        else:body+='<p class="warn">Steam listing unavailable</p>'
    body+='<div class="links">'+links+'</div>'+enrich.details(m,mods)
    if m==hub:body+='<details><summary>Supported games (32)</summary><ul>'+''.join('<li>'+e(x)+'</li>' for x in gameNames)+'</ul></details>'
    if m['shots']:
        body+='<div class="gallery"><a href="assets/'+m['shots'][0]+'.webp" target="_blank" rel="noopener"><img src="assets/'+m['shots'][0]+'.webp" alt="'+e(title)+' preview"></a>'
        if len(m['shots'])>1:
            for i,s in enumerate(m['shots']):body+=f'<button aria-label="Show image {i+1}" aria-pressed="{str(not i).lower()}"><img src="assets/{s}.webp" alt=""></button>'
        body+='</div>'
    body+='<h2>Release notes</h2>'
    if m.get('changes'):body+=''.join('<p class="notes">'+e(t)+'</p>' for t in m['changes'])
    elif m['steam'] and m.get('steamOK'):body+=link('https://steamcommunity.com/sharedfiles/filedetails/changelog/'+m['steam'].split('=')[-1],'View Steam changes')
    else:body+='<p>See the linked release page for changes.</p>'
    req=compat.get(key,compat.get(prefix,'Check the release page for your game build.'))
    if m.get('reviewCompatibility'):req='Check the updated release notes and requirements before installing.'
    body+='<div class="counts">'+''.join(f'<p>{m[k]:,} {s}</p>' for k,s in [('downloads','Nexus downloads'),('githubDownloads','GitHub downloads'),('subs','Steam subscriptions')] if m.get(k)!=None)+'</div>'
    body+=enrich.archive(m,mods)+dashboard(key)
    body+='</div><aside><h3>Compatibility</h3><p class="requirements">'+e(req)+'</p><h3>Installation</h3>'+enrich.install(m)
    tip='Check the game build and any loaders listed above against the release page. Disable older copies before testing again.'
    if m['steam']:tip+=' For Workshop installs, check your subscription and wait for Steam to finish downloading before launching.'
    if m==hub:tip='Open the setup guide for game-specific restrictions and check that your game version matches. Leave blocked files blocked.'
    body+='<details><summary>Having trouble?</summary><p>'+tip+'</p></details><details><summary>Before updating</summary><p>Back up your saves and settings. Read the release notes for changes to dependencies or save compatibility.</p></details>'
    body+='<p><a href="help.html">Help &amp; FAQ ↗</a> · <a href="community.html">Report a bug ↗</a></p>'
    if m!=hub and len(games[m['game']])>1:body+='<h3>More for this game</h3>'+''.join(row(a) for a in games[m['game']] if a!=m)
    page(key,title,desc,m,body+'</aside></div>',version(m))
for code,title,subtitle,content in [
 ('hub','Cheat Hub directory','Search cheats and game requirements',enrich.hubpage(mods)),
 ('help','Help & FAQ','Installation and troubleshooting',enrich.help_body()),
 ('community','Community','Reports, requests and upcoming releases',enrich.community()),
 ('library','My library','Your installed mods and saved collections','<section id="detect"></section><div id="shelf"></div><script defer src="catalog.js"></script><script defer src="scan.js"></script>'),
 ('404','Lost at sea','Page not found','<p>404 · '+enrich.text('This page could not be found.','Diese Seite wurde nicht gefunden.')+'</p><a class="btn red" href="index.html#mods">Mod library ↗</a>')]:
    page(code,title,subtitle,hub,banner(hub,title,subtitle)+content,subtitle)
page('demo','Cheat Hub demo','Try the K78 trainer controls in a simulated session.',hub,Path('tools/demo.html').read_text(encoding='utf8'),'Interactive preview')
enrich.readers(mods,games,slug,page)
home=Path('tools/home.html').read_text(encoding='utf8')
index='<details class="wrap directory"><summary>Browse by game</summary><ul>'+''.join(f'<li><a href="{slug(items[0])}.html">{e(g)}</a></li>' for g,items in sorted(games.items()))+'</ul></details>'
tags=metadata('index','Kandro78','PC mods and Cheat Hub by Kandro78',hub,'Cheat Hub and the mod library')
stats='<script defer src="stats.js"></script><script>window.addEventListener("DOMContentLoaded",()=>statistics('+Path('history.json').read_text()+'))</script>'
save('index.html',home.replace('</head>',tags+stats+'</head>').replace('<!--index-->',index))
save('sitemap.xml','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+base+('' if k=='index' else k+'.html')+'</loc></url>' for k in social if k not in ('404','library'))+'</urlset>')
save('robots.txt','User-agent: *\nAllow: /\nSitemap: '+base+'sitemap.xml\n')
print(len(games),'games',len(mods),'releases',len(social),'pages')
enrich.finish(mods,games,slug,social)
if '--social' in sys.argv:
    from previews import render
    render(root,social)

