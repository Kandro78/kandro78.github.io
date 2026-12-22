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
for page in pages:
    text=page.read_text(encoding='utf8')
    for link in re.findall(r'(?:href|src)="([^"]+)"',text):
        if not urlparse(link).scheme and not link.startswith('#'):assert Path(link.split('#')[0]).is_file(),(page,link)
    assert 'og:image' in text
    assert Image.open(root/'social'/(page.stem+'.jpg')).size==(1200,630)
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
    for w in [1440,768,390,320]:load('index.html',w)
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
    assert not errors,errors[:4]
    print(len(pages),'pages and social cards, relative links, layout, galleries, demo, history, favorites, filters passed')
    browser.close()

