"""Public release metadata readers."""
import requests, discovery

def owners(get):
    rows=[]
    for page in range(1,101):
        batch=get(f'/team-mods?affiliation=owner&page_size=100&page={page}')['mods']
        rows.extend(batch)
        if len(batch)<100:break
    return rows

def details(ids):
    results=[]
    for offset in range(0,len(ids),80):
        batch=ids[offset:offset+80]
        payload={'itemcount':len(batch),**{f'publishedfileids[{i}]':v for i,v in enumerate(batch)}}
        resp=requests.post('https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/',data=payload,timeout=25)
        resp.raise_for_status()
        items=resp.json()['response']['publishedfiledetails']
        if {a['publishedfileid'] for a in items}!=set(batch):raise RuntimeError('Incomplete Steam response')
        results.extend(items)
    return results

def nexus_stamp(rows):
    return {x['mod']['id']:[x['updated_at'],x['media_count'],x['file_count'],x['quarantined_file_count']]
            for x in rows if x['mod']['status']=='published' and x['affiliation']=='owner'
            and not x['mod'].get('adult_content') and x['file_count']}

def steam_stamp(items):
    return {x['publishedfileid']:[x['time_updated'],x.get('hcontent_file'),x.get('hcontent_preview')]
            for x in items if x['result']==1 and x.get('creator')==discovery.STEAM_OWNER
            and x.get('visibility')==0 and not x.get('banned')}

def packages(rel):
    return [a for a in rel['assets'] if a['name'].lower().endswith('.zip') and a.get('state')=='uploaded']

def github_stamp(rel):
    return [rel['tag_name'],rel['published_at'],rel['body'],sorted(a['id'] for a in packages(rel))]

