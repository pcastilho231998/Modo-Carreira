import json,sys,datetime
core=json.load(open(sys.argv[1],encoding='utf-8'));pl=json.load(open(sys.argv[2],encoding='utf-8'))
POS=['GOL','LIB','ADD','LD','ZAG','ZAG','ZAG','LE','ADE','VOL','VOL','VOL','MD','MC','MC','MC','ME','MEI','MEI','MEI','SA','SA','SA','PD','ATA','ATA','ATA','PE']
ix={c:i for i,c in enumerate(pl['cols'])}
drop={383,2255,2092,2028,78,2136,2216,2218,2221,2222,2226}
cnt={}
for r in pl['rows']:
    c=r[ix['club']];a=cnt.setdefault(c,[0,0]);a[0]+=1
    if r[ix['g']]==1:a[1]+=1
teams=[t for t in core['teams'] if t.get('nation') is None and t['league'] not in drop and not (t['id'] in cnt and cnt[t['id']][1]*2>cnt[t['id']][0]) and not t['name'].startswith('*') and t['name']!='Managers sem contrato']
tset={t['id'] for t in teams}
natkeys=list(core['nations'].keys());nats=[core['nations'][k]['n'] for k in natkeys];natidx={k:i for i,k in enumerate(natkeys)}
ref=datetime.date(2026,11,17)
def age(b):
    if not b:return None
    d=datetime.date.fromisoformat(b[:10]);a=ref.year-d.year
    if (ref.month,ref.day)<(d.month,d.day):a-=1
    return a
rows=[]
for r in pl['rows']:
    if r[ix['club']] not in tset or r[ix['g']]==1:continue
    ps=[];[ps.append(POS[c]) for c in (r[ix['pos']] or []) if POS[c] not in ps]
    full=r[ix['full']] if r[ix['full']] and r[ix['full']]!=r[ix['name']] else 0
    rows.append([r[ix['name']],r[ix['ovr']],r[ix['pot']],age(r[ix['birth']]),natidx.get(str(r[ix['nat']]),0),','.join(ps),r[ix['club']],r[ix['h']],r[ix['w']],r[ix['foot']],r[ix['sm']],r[ix['wf']],r[ix['ir']],r[ix['contract']],r[ix['num']],full,(r[ix['foto']] or '').replace('.webp','')])
used={t['league'] for t in teams}
lgs=[[l['id'],l['name'],nats[natidx[str(l['country'])]] if str(l['country']) in natidx else '',l['level']] for l in core['leagues'] if l['id'] in used]
out={'v':core['version']['label'],'gen':core['version']['generated'],'nations':nats,'leagues':lgs,
'teams':[[t['id'],t['name'],t['league'],t['ovr'],t['att'],t['mid'],t['def'],t.get('c1'),t.get('c2'),t.get('founded'),(t.get('coach') or {}).get('name',''),(t.get('form') or {}).get('name',''),(t.get('logo') or '').replace('.webp','')] for t in teams],
'cols':['name','ovr','pot','age','nat','pos','club','h','w','foot','sm','wf','ir','contract','num','full','foto'],'players':rows}
s=json.dumps(out,ensure_ascii=False,separators=(',',':'))
open(sys.argv[3],'w',encoding='utf-8').write(s)
print(len(s),len(teams),len(rows))
cu=[t for t in teams if t['name']=='Cuiabá'][0]
print('Cuiabá',cu['ovr'],[r[0] for r in rows if r[6]==cu['id']][:30])
# sanity: any string with < or script
bad=[x for r in rows for x in (r[0],r[15]) if isinstance(x,str) and any(ch in x for ch in '<>{}')]
print('bad',bad[:5])
