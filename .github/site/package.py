"""Copy only public site files, and stage only tested outputs."""
import json,re,shutil,subprocess
from pathlib import Path
from discovery import page_keys

catalog=json.loads(Path('catalog.js').read_text().split(' = ',1)[1].split(';\nconst checked')[0])
keys=page_keys(catalog)
paths={f'{name}.html' for name in keys}|{f'social/{name}.jpg' for name in keys}
paths.update(f'feeds/{k}.xml' for k in keys if k.startswith('game-'))
paths.update('scan.js signatures.json app.webmanifest feed.xml sw.js directory.js themes.js extend.js extend.css catalog.js series.js analysis.js insights.js dashboard.js dashboard.css history.json index.html robots.txt sitemap.xml style.css extra.css site.js stats.js motion.js page.js'.split())
for asset in Path('assets').iterdir():
    if not re.fullmatch(r'[\w.-]+\.(?:png|webp|jpg|ttf|txt)',asset.name):raise ValueError('Invalid asset')
    paths.add(str(asset))
out=Path('_site')
for name in sorted(paths):
    file=Path(name)
    if file.is_symlink() or not file.resolve().is_relative_to(Path.cwd()):raise ValueError(name)
    if file.parent==Path('.') and re.search(rb'gh[pousr]_|github_pat_|NEXUS_API_KEY|BEGIN PRIVATE KEY|file://',file.read_bytes(),re.I):
        raise ValueError('Unexpected sensitive content in '+name)
    dest=out/file
    dest.parent.mkdir(exist_ok=True,parents=True)
    shutil.copyfile(file,dest)
subprocess.run(['git','add','--','.github/readings','.github/scan-state.json','.github/release-notes.json','.github/monitor.json',*sorted(paths)],check=True)
print('Packaged',len(paths),'files')
