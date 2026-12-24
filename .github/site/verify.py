import time,os
from pathlib import Path
import requests
for path in ('scan.js','signatures.json','library.html','hub.html','community.html','help.html','themes.js','extend.js','directory.js','extend.css','app.webmanifest','feed.xml','sw.js','index.html','catalog.js','history.json','series.js','analysis.js','insights.js','stats.html','dashboard.js','dashboard.css','demo.html','sitemap.xml'):
    expected=Path('_site',path).read_bytes()
    for attempt in range(20):
        url='https://kandro78.github.io/'+('' if path=='index.html' else path)
        response=requests.get(url,params={'run':os.environ['GITHUB_RUN_ID'],'try':attempt},timeout=20)
        if response.ok and response.content==expected:break
        time.sleep(6)
    else:raise RuntimeError('Live mismatch on '+path)
    print('Verified',path)
