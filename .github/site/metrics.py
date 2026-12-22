"""Only numeric public counters enter the time series. Timestamps are UTC seconds."""
from pathlib import Path
import json, re, datetime as dt

ARCHIVE=Path('.github/readings')
FIELDS=['downloads','githubDownloads','subs','endorsements','favorites','uniqueDownloads']
def save(path,obj):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(obj,separators=(',',':'),ensure_ascii=False)+'\n',encoding='utf8',newline='\n')

def read(path,default):
    return json.loads(path.read_text(encoding='utf8')) if path.exists() else default

def record(mods,stamp,source,events=()):
    day=dt.datetime.fromtimestamp(stamp,dt.timezone.utc).date().isoformat()
    path=ARCHIVE/(day+'.json')
    rows=read(path,{})
    counts={}
    for m in mods:
        vals=[m.get(k) for k in FIELDS]
        if m.get('steamOK') is False: vals[2]=vals[4]=None
        if m.get('githubOK') is False: vals[1]=None
        if m.get('nexusStatus')=='unlisted': vals[0]=vals[3]=vals[5]=None
        assert all(v is None or (type(v)==int and v>=0) for v in vals)
        counts[m['key']]=vals
    rows[str(stamp)]=[source,counts]
    save(path,rows)
    path=ARCHIVE/'events.json'
    known={tuple(x) for x in read(path,[])}
    times=ARCHIVE/'timestamps.json'
    exact=read(times,{})
    for date,key,version,platform in events:
        if key not in counts or not date or not version:continue
        when=date
        date=dt.date.fromisoformat(date[:10]).isoformat()
        if date<=day and re.fullmatch(r'[\w.+ -]{1,80}',version):
            known.add((date,key,version,platform))
            if 'T' in when:
                moment=dt.datetime.fromisoformat(when)
                if moment.tzinfo and moment.timestamp()<=stamp:
                    label='|'.join([date,key,version,platform])
                    exact[label]=min(int(moment.timestamp()),exact.get(label,stamp))
    save(times,dict(sorted(exact.items())))
    save(path,sorted(known))

def windows(rows,times):
    # Keep launch measurements after hourly samples leave the browser series.
    from bisect import bisect_right
    raw=[(t,v) for day in rows for t,source,v in day if not source.startswith('local:')]
    stamps=[t for t,_ in raw]
    result={}
    for label,t in times.items():
        _,key,_,platform=label.split('|')
        field={'Nexus':0,'GitHub':1,'Steam':2}[platform]
        def counter(at):
            idx=bisect_right(stamps,at)-1
            if idx<0 or at>stamps[-1] or at-stamps[idx]>3600:return None
            values=raw[idx][1].get(key)
            return values[field] if values else None
        base=counter(t)
        if base is None:continue
        for n in [-1,1,7,30]:
            end=counter(t+n*86400)
            if end is not None:result.setdefault(label,{})[n]=(end-base)*(-1 if n<0 else 1)
    return result

def export():
    rows=[]
    for path in sorted(ARCHIVE.glob('????-??-??.json')):
        rows.append(sorted((int(t),v[0],v[1]) for t,v in read(path,{}).items()))
    # Keep every sample in Git. Compact older days for browser use.
    cutoff=rows[-1][-1][0]-32*86400
    result=[]
    prev={}
    for day in rows:
        for t,source,values in (day if day[-1][0]>=cutoff else day[-1:]):
            result.append([t,source,{k:v for k,v in values.items() if prev.get(k)!=v}])
            prev=values
    payload={'samples':result,'times':read(ARCHIVE/'timestamps.json',{}),'events':read(ARCHIVE/'events.json',[])}
    payload['windows']=windows(rows,payload['times'])
    Path('series.js').write_text('const readings = '+json.dumps(payload,separators=(',',':'))+';\n',encoding='utf8',newline='\n')
    print(len(result),'readings and',len(payload['events']),'release entries')
