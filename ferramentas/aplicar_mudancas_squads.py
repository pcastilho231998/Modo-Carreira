# Aplica as mudancas do Squads FCM27_v2.0-16-12-2026 sobre base.json (mantem edicoes manuais)
import json,sys
sys.path.insert(0,'/tmp/tools')
import db
src,dst=sys.argv[1],sys.argv[2]
A=json.load(open('/mnt/project-files/fc27-carreira/squads_v2/squads_extract.json'))
X=json.load(open('/tmp/out/squads_extract.json'))
base=json.load(open(src))
C={c:i for i,c in enumerate(base['cols'])}
pa={p['id']:p for p in A['players']}
byid={p[16]:p for p in base['players']}
log=[]
for p in X['players']:
  a=pa[p['id']]; r=byid.get('p%d'%p['id'])
  if not r: continue
  if a['club']!=p['club']:
    if not r[C['fc']]: r[C['fc']]=r[C['club']]
    if r[C['fc']]==p['club']: r[C['fc']]=0
    r[C['club']]=p['club']; r[C['num']]=p['num']
    log.append(('mov',r[0],a['clubname'],p['clubname']))
  elif a['num']!=p['num']: r[C['num']]=p['num']
  if a['contract']!=p['contract']: r[C['contract']]=p['contract']
  if a['ovr']!=p['ovr'] or a['pot']!=p['pot']:
    r[C['ovr']]=p['ovr']; r[C['pot']]=p['pot']; log.append(('ovr',r[0],a['ovr'],p['ovr']))
  if a['pos']!=p['pos']:
    bp=r[C['pos']].split(',')
    if bp[0]!=p['pos']: r[C['pos']]=p['pos']
    log.append(('pos',r[0],a['pos'],r[C['pos']]))
TR={r['mCXg']-1:r for r in db.rows('lyxL')}
for t in base['teams']:
  r=TR.get(t[0])
  if not r or not r['UERs']: continue
  hx=lambda a,b,c:'#%02x%02x%02x'%(r[a],r[b],r[c])
  new=[r['UERs'],r['UAKP'],r['SqFN'],r['btsS']]
  if new!=t[3:7]: log.append(('time',t[1],t[3:7],new)); t[3:7]=new
base['v']='FCM27_v2.0_16-12-26'; base['gen']='2026-12-17T17:30:00-03:00'
open(dst,'w',encoding='utf-8').write(json.dumps(base,ensure_ascii=False,separators=(',',':')))
json.dump(log,open('/tmp/out/log.json','w'),ensure_ascii=False)
from collections import Counter
print(Counter(l[0] for l in log))
