from pathlib import Path
from html import escape as e
import re, json, datetime as dt, hashlib
from email.utils import format_datetime
from PIL import Image
from metrics import read,save
from listings import features
shortcuts=read(Path('tools/shortcuts.json'),{})
hub=read(Path('tools/hub.json'),[])
monitor=read(Path('.github/monitor.json'),{'apps':{}})
notes=read(Path('.github/release-notes.json'),{})
events=read(Path('.github/readings/events.json'),[])
base='https://kandro78.github.io/'
def text(a,b):
    return f'<span lang="en">{e(a)}</span><span lang="de">{e(b)}</span>'
def href(url,s):
    return f'<a href="{e(url)}">{s}</a>'
def build_info(app):
    info=monitor['apps'].get(app)
    return info if info and dt.datetime.now(dt.timezone.utc).timestamp()-info['checked']<86400 else None
def check(m):
    info=build_info(m['art'])
    if m.get('scan')=='quarantined' or m.get('nexusStatus','published')!='published' or m.get('steamOK')==False or m.get('githubOK')==False:return 'listing'
    if info and dt.datetime.fromtimestamp(info['published'],dt.timezone.utc).date().isoformat()>m['date']:return 'patch'
    if m.get('reviewCompatibility'):return 'review'
    return 'unknown' if not info else 'observed'
states={'listing':('Check download availability','Verfügbarkeit prüfen'),'patch':('Game updated since release','Spiel nach Veröffentlichung aktualisiert'),'review':('Check requirements','Anforderungen prüfen'),'unknown':('No build data','Keine Build-Daten'),'observed':('No newer patch observed','Kein neuer Patch bekannt')}
def badge(m):
    state=check(m)
    info=build_info(m['art'])
    s=text(*states[state])
    if info:s+=' · Steam '+info['build']+' · '+dt.datetime.fromtimestamp(info['published'],dt.timezone.utc).date().isoformat()
    return f'<p class="signal {state}">{s}</p>'
def extra(m):
    k=m['key']
    words=m.get('features',[])+features(' '.join([m['title'],m['note'],*m.get('changes',[])]))
    if k.endswith('-tweaks'):words=['Optional Tweaks','Unofficial Patch']
    if k=='dao-cheatmenu':words.extend(['Item editor','Edit equipped items'])
    if k in shortcuts:words.append(shortcuts[k])
    return sorted(set(words)) or [m['title']]
def versions(m):
    k=m['key']
    logs=notes.get(k,{})
    result={}
    for d,key,v,source in reversed(events):
        if k!=key:continue
        ident=v if v!='Workshop' else v+' '+d
        if ident in result:continue
        entries=logs.get(v,{})
        lines=entries.get('Nexus') or entries.get('GitHub') or []
        if v==m['version'] and m.get('changes'):lines=m['changes']
        result[ident]=[d,lines]
    for v,entries in reversed(list(logs.items())):
        result.setdefault(v,['',entries.get('Nexus') or entries.get('GitHub') or []])
    return result
def guide(m):
    out=''
    if m['nexus'] or m['repo']:
        out+='<h4>'+('GitHub / Nexus' if m['repo'] and m['nexus'] else 'GitHub' if m['repo'] else 'Nexus Mods')+'</h4><p>'+e(m['note'])+'</p>'
    if m.get('steam'):
        out+='<h4>Steam Workshop</h4><p>'+text('Subscribe on the Workshop page. Wait for Steam to finish, then enable the mod in the game’s mod manager if required. Avoid installing a second copy manually.','Auf der Workshop-Seite abonnieren. Den Download abwarten und die Mod bei Bedarf in der Modverwaltung aktivieren. Keine zweite Kopie manuell installieren.')+'</p>'
    if m['nexus'] or m['repo']:
        out+='<p lang="de" class="native">Die mod-spezifischen Hinweise oben sind im Original. Vor dem Installieren Spielversion und Abhängigkeiten prüfen, den Spielstand sichern und nur eine Ausgabe installieren.</p>'
    return out
def controls(m):
    source=m['note']
    keys=[]
    for s in re.split(r'(?<=[.!?])\s+',source):
        matches=re.findall(r'\b(?:(?:Alt|Ctrl|Shift)\s*\+\s*)?(?:F(?:1[0-2]|[1-9])|Insert|Home|Backspace|Esc|[A-Z] \+ [A-Z])\b',s)
        if matches and len(s)<450:keys.append((', '.join(dict.fromkeys(matches)),s))
    if m['key']=='k78-cheathub':keys=[('Alt+K','Show or hide the Hub over a windowed or borderless game.'),('Backspace','Clear selected hotkey.'),('Esc','Cancel hotkey assignment.')]
    if m['key'] in shortcuts:
        shortcut=shortcuts[m['key']]
        if not any(shortcut in a for a,_ in keys):keys.insert(0,(shortcut,'Open the menu / Menü öffnen'))
    if not keys:return ''
    return '<h3>'+text('Hotkeys','Tastenkürzel')+'</h3><table class="bindings">'+''.join('<tr><th>'+e(a)+'</th><td>'+e(b)+'</td></tr>' for a,b in keys)+'</table>'
def install(m):
    k=m['key']
    if k=='k78-cheathub':
        steps=[('Extract ZIP','ZIP entpacken'),('Run the Hub','Hub öffnen'),('Play & connect','Spiel starten')]
    elif m['steam'] and not m['nexus']:steps=[('Subscribe','Abonnieren'),('Wait for Steam','Download abwarten'),('Start game','Spiel starten')]
    else:steps=[('Check version','Version prüfen'),('Follow file notes','Anleitung lesen'),('Test in game','Im Spiel testen')]
    drawings=['M4 5h16v15H4z M8 2v6 M16 2v6 M8 14l3 3 6-7','M3 6h7l3 3h8v11H3z M12 11v6 M9 14l3 3 3-3','M7 3v18l14-9z']
    cards=''.join(f'<div><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>{text(*s)}</div>' for d,s in zip(drawings,steps))
    return '<div class="steps">'+cards+'</div>'+guide(m)+controls(m)
def details(m,mods):
    k=m['key']
    words=extra(m)
    out=f'<div class="manage" data-key="{k}"></div>'+badge(m)
    if check(m)=='patch':
        out+='<p>'+text('Steam lists a newer public build. Check the game version and loader before updating. This is not a confirmed incompatibility.','Steam meldet einen neueren Build. Vor dem Update Spielversion und Loader prüfen. Es ist kein bestätigter Fehler.')+'</p>'
    if m.get('scan')=='quarantined':out+='<p lang="de" class="native">Nexus hat die Datei unter Quarantäne gestellt. Schutz aktiviert und blockierte Dateien gesperrt lassen.</p>'
    if k=='k78-cheathub':out+=href('hub.html',text('Browse supported games and cheats ↗','Spiele und Cheats durchsuchen ↗'))
    out+='<details class="featureBox" open><summary>'+text('Features','Funktionen')+' · '+str(len(words))+'</summary><input type="search" aria-label="Filter features" placeholder="Filter features"><div class="pills">'+''.join('<span>'+e(x)+'</span>' for x in words)+'</div></details>'
    return out
def archive(m,mods):
    logs=versions(m)
    out='<details id="history"><summary>'+text('Version history','Versionsverlauf')+f' · {len(logs)}</summary>'
    for v,(d,lines) in logs.items():
        out+=f'<details data-version="{e(v)}"><summary>{e(v)} · {d}</summary>'+(''.join('<p class="notes">'+e(line)+'</p>' for line in lines) or text('No archived notes for this version.','Für diese Version sind keine Hinweise archiviert.'))+'</details>'
    out+='</details>'
    if m['key']=='k78-cheathub':return out
    related=[a for a in mods[1:] if a!=m and (a['game']==m['game'] or a['category']==m['category'])]
    def score(a):return (a['game']==m['game'],len(set(extra(m))&set(extra(a))))
    out+='<h3>'+text('Related mods','Ähnliche Mods')+'</h3><div class="crosslinks">'
    for a in sorted(related,key=score,reverse=True)[:3]:
        out+=href(a['key']+'.html',e(a['game']+' · '+a['title']))
    return out+'</div>'
def gamepage(items,slug):
    ordered=sorted(items,key=lambda m:(m['category']!='Patches',m['key'].endswith('-tweaks'),-(m.get('downloads') or m.get('subs') or 0)))
    s='<div class="subnav">'+href('rss-'+slug+'.html','RSS ↗')+href('library.html',text('My library','Meine Bibliothek'))+'</div>'
    if slug=='game-g1r':
        s+='<p>'+text('Install the Unofficial Patch before Optional Tweaks. Check the required patch version below. The other mods are separate. Cheat Menu uses F7 and Difficulty Menu uses F8.','Zuerst den Unofficial Patch installieren, danach bei Bedarf Optional Tweaks. Die erforderliche Version steht unten. Die anderen Mods sind unabhängig. F7 öffnet das Cheat-Menü, F8 das Schwierigkeitsmenü.')+'</p>'
    s+='<h2>'+text('Recommended starting point','Empfohlener Einstieg')+'</h2>'
    for m in ordered:
        s+=f'<section class="gameItem"><a href="{m["key"]}.html"><img loading="lazy" src="assets/{m["shots"][0] if m["shots"] else m["art"]}.webp" alt=""><b>{e(m["title"])} ↗</b> · {e(m["version"])}</a>'+badge(m)+'<details><summary>'+text('Installation & controls','Installation und Steuerung')+'</summary>'+install(m)+'</details></section>'
    return s
def hubpage(mods):
    m=mods[0]
    out='<div class="subnav">'+href(m['key']+'.html','Cheat Hub '+e(m.get('githubVersion',m['version']))+' ↗')+href('demo.html','Demo')+href('help.html#setup',text('Setup','Einrichtung'))+href('https://github.com/Kandro78/K78CheatHub/wiki','Wiki ↗')+'</div>'
    out+='<p>'+text('Use the Windows Hub to control cheats outside the game. A standalone mod adds its own menu in the game. Check the connection notes before combining them.','Der Windows-Hub steuert Cheats außerhalb des Spiels. Eine eigenständige Mod bietet ein Menü im Spiel. Vor einer Kombination die Verbindungshinweise lesen.')+'</p>'
    out+='<p>GitHub · '+(text('Release available','Version verfügbar') if m.get('githubOK') else text('Check availability','Verfügbarkeit prüfen'))+' / Nexus · '+e(m.get('scan',''))+'</p>'
    out+='<p>'+text('Reference lists from the Hub wiki and v1.9.1 guide. A different Steam build warrants a retest. It does not prove a failure.','Listen aus dem Hub-Wiki und der Anleitung für v1.9.1. Ein anderer Steam-Build sollte erneut getestet werden. Er beweist keinen Fehler.')+'</p>'
    out+='<input class="finder" id="hubquery" aria-label="Search Hub" placeholder="Search games and cheats"><p id="matches"></p>'
    for g in hub:
        standalone=next((x for x in mods if x['key']==g['key']),None)
        words=g['cheats'] or (extra(standalone) if standalone else [])
        test=g['test'];info=build_info(g['app'])
        status=text('No recorded build test','Kein Build-Test erfasst')
        if test:
            status=text('Last Hub test','Letzter Hub-Test')+' · '+test['date']+' · '+e(str(test.get('build') or '?'))
            if info and info['build']!=test.get('build'):status+=' / '+text('Retest recommended','Erneuter Test empfohlen')
        if info:status+=' · Steam '+info['build']
        out+=f'<details class="hubgame"><summary>{e(g["game"])} <small> · {len(words)}</small></summary><p>{status}</p><p>{e(g["requirement"])}</p>'
        if standalone:out+=href(standalone['key']+'.html',text('Standalone mod ↗','Eigenständige Mod ↗'))
        if not g['cheats']:out+='<p>'+text('Shared mod features, selected highlights.','Auswahl gemeinsamer Mod-Funktionen.')+'</p>'
        out+='<div class="pills">'+''.join('<span>'+e(s)+'</span>' for s in words)+'</div></details>'
    return out

def help_body():
    topics=[
    ('Cheat Hub setup','Cheat Hub einrichten','On 64-bit Windows 10 or 11, extract the release ZIP to a writable folder and run K78CheatHub.exe. Choose a game, check its connection notes, then use Play or Connect. Back up your save first.','Unter Windows 10 oder 11 (64 Bit) die ZIP in einen beschreibbaren Ordner entpacken und K78CheatHub.exe starten. Spiel auswählen, Hinweise lesen und Play oder Connect drücken. Zuerst den Spielstand sichern.'),
    ('The Hub cannot connect','Der Hub verbindet sich nicht','Check the game edition and required loaders in the Hub directory. Wait for the game to finish loading. Disable conflicting standalone menus if the game notes require it.','Spielversion und benötigte Loader im Hub-Verzeichnis prüfen. Warten, bis das Spiel geladen ist. Andere Menüs deaktivieren, falls es die Spielhinweise verlangen.'),
    ('A download is blocked','Ein Download ist blockiert','Leave blocked files blocked and protection enabled. Check the official listing for an updated file or a review result.','Blockierte Dateien gesperrt lassen und den Schutz aktiviert lassen. Auf der offiziellen Seite nach einer neuen Version oder dem Prüfergebnis suchen.'),
    ('My mod does not appear','Meine Mod erscheint nicht','Check for an extra folder inside the game’s mod directory, the required loader version and duplicate installations. Test one mod at a time with a separate save.','Im Mod-Ordner auf verschachtelte Ordner, passende Loader-Versionen und doppelte Installationen prüfen. Mods einzeln mit einem separaten Spielstand testen.'),
    ('How do I track updates?','Wie verfolge ich Updates?','Choose Scan folder in My library or enter a version on the mod page. Detection runs locally on files you select. Export your library before clearing browser storage.','In der Bibliothek einen Ordner prüfen oder die Version manuell speichern. Die Erkennung erfolgt lokal in ausgewählten Ordnern. Vor dem Löschen der Browserdaten die Bibliothek exportieren.'),
    ('Install and use offline','Offline verwenden','Open this site in your browser and choose Install or Add to Home Screen if supported. Visit the guides online first. Offline copies may be outdated. Downloads need an internet connection.','Im Browser bei Verfügbarkeit Installieren oder Zum Startbildschirm wählen. Anleitungen zuerst online öffnen. Offline-Kopien können veraltet sein. Downloads benötigen Internet.')]
    return '<div id="setup">'+href('hub.html',text('Hub directory ↗','Hub-Verzeichnis ↗'))+' · '+href('community.html',text('Report a problem ↗','Problem melden ↗'))+'</div>'+''.join('<details '+('open' if i==0 else '')+'><summary>'+text(a,b)+'</summary><p>'+text(c,d)+'</p></details>' for i,(a,b,c,d) in enumerate(topics))
def community():
    repo='https://github.com/Kandro78/kandro78.github.io/issues'
    out='<div class="subnav">'+href(repo+'/new?template=bug.yml',text('Report a bug','Fehler melden'))+href(repo+'/new?template=feature.yml',text('Request a feature','Funktion vorschlagen'))+href('rss.html','RSS')+'</div><p>'+text('GitHub reports are public. Remove personal details and private file paths.','GitHub-Meldungen sind öffentlich. Persönliche Angaben und private Dateipfade entfernen.')+'</p>'
    out+='<h2>'+text('Roadmap & upcoming releases','Planung und kommende Versionen')+'</h2>'
    for state,a,b in [('planned','Planned','Geplant'),('in-progress','In progress','In Arbeit'),('upcoming','Upcoming releases','Kommende Versionen')]:
        out+='<div class="gameItem">'+href(repo+'?q=is%3Aopen+label%3A'+state,text(a,b)+' ↗')+'</div>'
        for issue in monitor.get('roadmap',{}).get(state,[]):
            out+='<p>'+href(repo+'/'+str(int(issue[0])),e(issue[1]))+'</p>'
    return out+'<p>'+text('Only labeled GitHub issues appear in these views. An empty list means no public plans are listed here.','Diese Ansichten enthalten nur markierte GitHub-Issues. Eine leere Liste bedeutet, dass hier keine öffentlichen Pläne stehen.')+'</p>'+href('index.html#updates',text('Recently shipped ↗','Zuletzt veröffentlicht ↗'))
def feed(name,title,items):
    allowed={m['key']:m for m in items}
    entries=[]
    cards=[]
    last=None
    seen=set()
    recent=list(events)+[[m['date'],m['key'],m['version'],'Catalog'] for m in items]
    for d,k,v,platform in sorted(recent,reverse=True):
        if k not in allowed or (k,v,d) in seen:continue
        seen.add((k,v,d))
        m=allowed[k]
        date=format_datetime(dt.datetime.fromisoformat(d).replace(tzinfo=dt.timezone.utc))
        url=base+k+'.html'
        if d!=last:
            cards.append(f'<h2><time datetime="{e(d)}">{e(d)}</time></h2>')
            last=d
        image='cthulhu' if k=='k78-cheathub' else m['art']
        version='Workshop' if v=='Workshop' else 'v'+v
        cards.append(f'<a class="releaseRow" href="{e(k)}.html"><img loading="lazy" src="assets/{e(image)}.webp" alt=""><div><small>{e(m["game"])}</small><strong>{e(m["title"])}</strong></div><b>{e(version)} ↗</b></a>')
        entries.append(f'<item><title>{e(m["game"]+" · "+m["title"]+" "+v)}</title><link>{url}</link><guid isPermaLink="false">{e(k+"-"+v+"-"+d)}</guid><pubDate>{date}</pubDate></item>')
        if len(entries)==60:break
    Path(name).write_text('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>K78 · '+e(title)+'</title><link>'+base+'</link><description>Mod releases and updates</description>'+''.join(entries[:60])+'</channel></rss>',encoding='utf8')
    heading=text('All mods','Alle Mods') if name=='feed.xml' else e(title)
    return ('<div class="releaseFeed"><small>RSS / '+heading+'</small><h1>'+text('Mod updates','Mod-Updates')+'</h1>'
        '<div class="feedTools"><button class="btn red" id="copyFeed" data-url="'+base+name+'">'+text('Copy RSS link','RSS-Link kopieren')+'</button>'+
        href(name,text('Raw XML','XML-Datei'))+'</div><div role="status" id="feedStatus">'+
        text('Paste the link into your RSS reader to subscribe.','Zum Abonnieren den Link in deinen RSS-Reader einfügen.')+'</div>'+
        ''.join(cards)+'</div>')
def decorate(name,body):
    if not name.endswith('.html'):return body
    key=name[:-5]
    if key=='404':body=body.replace('<head>','<head><base href="/"><meta name="robots" content="noindex">')
    scope=key.removeprefix('rss-')
    feedurl='feeds/'+scope+'.xml' if scope.startswith('game-') else 'feed.xml'
    theme='<script src="themes.js"></script>'
    body=body.replace('</head>',theme+'<link rel="alternate" type="application/rss+xml" href="'+feedurl+'"><link rel="manifest" href="app.webmanifest"><meta name="theme-color" content="#070e12"><link rel="stylesheet" href="extend.css"><script defer src="extend.js"></script></head>')
    drawer='<details class="dock"><summary aria-label="Menu">☰</summary><div>'
    for url,a,b in [('library','My library','Meine Bibliothek'),('hub','Cheat Hub','Cheat Hub'),('help','Help & FAQ','Hilfe & FAQ'),('community','Community','Community'),('stats','Statistics','Statistiken')]:
        drawer+=href(url+'.html',text(a,b))
    drawer+=href('index.html#mods',text('All mods','Alle Mods'))+href('rss.html','RSS')+'<button id="language">Deutsch / English</button><button id="theme">'+text('Change theme','Design wechseln')+'</button><button id="install" hidden>'+text('Install app','App installieren')+'</button></div></details>'
    return body.replace('</div></header>',drawer+'</div></header>',1)
def readers(mods,games,slug,page):
    Path('feeds').mkdir(exist_ok=True)
    page('rss','Mod updates','All K78 mod releases',mods[0],feed('feed.xml','All mods',mods),'RSS')
    for game,items in games.items():
        scope=slug(items[0])
        page('rss-'+scope,game+' updates','K78 releases for '+game,items[0],feed('feeds/'+scope+'.xml',game,items),'RSS')
def finish(mods,games,slug,keys):
    directory={m['key']:{'words':extra(m),'status':check(m)} for m in mods}
    Path('directory.js').write_text('const directory = '+json.dumps(directory,separators=(',',':'))+';\n',encoding='utf8')
    save(Path('app.webmanifest'),dict(name='K78 Mods',short_name='K78',start_url='./index.html',scope='./',display='standalone',background_color='#070e12',theme_color='#070e12',icons=[dict(src=f'assets/icon{n}.png',sizes=f'{n}x{n}',type='image/png') for n in (192,512)]))
    im=Image.open('assets/emblem.png').convert('RGBA')
    for n in (192,512):
        # Leave room for rounded home screen masks around the wing tips.
        margin=round(n*56/512)
        size=n-2*margin
        icon=Image.new('RGBA',(n,n),'#00231f')
        icon.alpha_composite(im.resize((size,size),Image.Resampling.LANCZOS),(margin,margin))
        icon.save(f'assets/icon{n}.png')
    files=['index.html','help.html','hub.html','library.html','scan.js','signatures.json','style.css','extra.css','catalog.js','directory.js','site.js','themes.js','extend.js','extend.css','page.js','motion.js','stats.js','assets/emblem.png','assets/k78-crest.png','assets/icon192.png','assets/icon512.png','assets/Anton-Regular.ttf','assets/Manrope-Medium.ttf','assets/Manrope-ExtraBold.ttf','assets/cthulhu.webp','app.webmanifest']
    sw=Path('tools/worker.js').read_text(encoding='utf8')
    tag=hashlib.sha256(sw.encode()+b''.join(Path(f).read_bytes() for f in files if f!='catalog.js')).hexdigest()[:14]
    Path('sw.js').write_text(sw.replace('PRECACHE',json.dumps(files)).replace('REVISION',tag),encoding='utf8',newline='\n')
