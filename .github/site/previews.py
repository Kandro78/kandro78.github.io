from html import escape
from playwright.sync_api import sync_playwright
import os

def render(root,cards):
    (root/'social').mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        page=browser.new_page(viewport={'width':1200,'height':630})
        page.goto((root/'demo.html').as_uri())
        for key,(title,sub,art,color) in cards.items():
            dest=root/'social'/(key+'.jpg')
            page.set_content(f"""<!doctype html><base href="{root.as_uri()}/"><link rel="stylesheet" href="style.css">
            <style>body{{height:100vh;background:linear-gradient(0deg,#070910 4%,#090a0dbb 51%,transparent),url(assets/{art}.webp) center/cover no-repeat}}
            main{{position:absolute;text-shadow:0 2px 20px #000b;bottom:55px;left:62px;width:1070px}}h1{{font-size:78px;text-transform:uppercase;max-width:1020px}}
            b{{font-size:30px;color:{color}}}.brand{{font-size:44px}}</style>
            <main><div class="brand">K78<span>MODS</span></div><h1>{escape(title)}</h1><b>{escape(sub)}</b></main>""")
            page.evaluate("document.fonts.ready")
            page.screenshot(path=str(dest),quality=87)
        browser.close()


