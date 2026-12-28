import sys,json,datetime
sys.path.insert(0,'/tmp/tools')
import db
from collections import Counter,defaultdict
B=json.load(open('/mnt/project-files/fc27-carreira/base.json'))
X=json.load(open('/tmp/out/squads_extract.json'))
Bi={int(p[16][1:]):p for p in B['players'] if p[16] and str(p[16]).startswith('p')}
bt={t[0]:t for t in B['teams']}
bl={l[0]:l for l in B['leagues']}
drop={383,2255,2092,2028,78,2136,2216,2218,2221,2222,2226,2000,2240,111,2260,2261,2262,2263}
LGNEW={351:[351,'Brasileirão Série C','Brasil',3],2149:[2149,'Brasileirão Série D','Brasil',4]}
TR={r['mCXg']-1:r for r in db.rows('lyxL')}
KN={r['mCXg']-1:r for r in db.rows('Knen')}
xt={int(k):v for k,v in X['teams'].items()}
P=X['players']
pl_by_team=Counter(p['club'] for p in P if p['name'])
teams=[]
for tid,(name,lid) in xt.items():
  if lid is None or lid in drop or name.startswith('*') or pl_by_team[tid]<11: continue
  r=TR[tid]; hx=lambda a,b,c:'#%02x%02x%02x'%(r[a],r[b],r[c])
  k=KN.get(tid); coach=(k['xnfZ'] or (k['HdeP']+' '+k['rREd']).strip()) if k else ''
  o=bt.get(tid)
  teams.append([tid,name,lid,r['UERs'],r['UAKP'],r['SqFN'],r['btsS'],hx('lWTE','UrDD','EVjc'),hx('KzYP','rags','PcIL'),
    r['yDDQ']+1800 if r['yDDQ'] else (o[9] if o else None), coach or (o[10] if o else ''), o[11] if o else '4-4-2', o[12] if o else '', o[2] if o else lid])
tset={t[0] for t in teams}
lids={t[2] for t in teams}
leagues=[]
for lid in sorted(lids, key=lambda l:list(bl).index(l) if l in bl else 999):
  leagues.append(LGNEW.get(lid) or bl.get(lid) or [lid,X['leagues'][str(lid)],'',1])
nations=list(B['nations']); nix={n:i for i,n in enumerate(nations)}
def nat(n):
  if n.startswith('#'): n='Outro'
  if n not in nix: nix[n]=len(nations); nations.append(n)
  return nix[n]
rows=[];skipped=Counter()
for p in P:
  if p['club'] not in tset: continue
  if not p['name']: skipped[p['league']]+=1; continue
  b=Bi.get(p['id'])
  if b:
    bp=b[5].split(',')
    pos=b[5] if bp[0]==p['pos'] else p['pos']
    name,full=b[0],b[15]
  else:
    pos,name,full=p['pos'],p['name'],0
  rows.append([name,p['ovr'],p['pot'],p['age'],nat(p['nat']),pos,p['club'],p['h'],p['w'],p['foot'],p['sm'],p['wf'],p['ir'],p['contract'],p['num'],full,'p%d'%p['id'],
    (b[6] if b and b[6]!=p['club'] else 0),
    (datetime.date.fromisoformat(p['birth'])-datetime.date(1970,1,1)).days])  # nascimento em dias desde 01/01/1970: posts de aniversário
out={'v':'FCM27_v2.0_14-12-26','gen':'2026-12-14T18:17:58-03:00','nations':nations,'leagues':leagues,'teams':teams,
 'cols':['name','ovr','pot','age','nat','pos','club','h','w','foot','sm','wf','ir','contract','num','full','foto','fc','nasc'],'players':rows}
s=json.dumps(out,ensure_ascii=False,separators=(',',':'))
open(sys.argv[1],'w',encoding='utf-8').write(s)
print(len(s),'leagues',len(leagues),'teams',len(teams),'players',len(rows),'skipped',sum(skipped.values()),skipped.most_common(6))
print('nations added',nations[len(B['nations']):], 'Outro count',sum(1 for r in rows if nations[r[4]]=='Outro'))
bad=[x for r in rows for x in (r[0],r[15]) if isinstance(x,str) and any(ch in x for ch in '<>{}')]
print('bad',bad[:5])
print([l for l in leagues])
