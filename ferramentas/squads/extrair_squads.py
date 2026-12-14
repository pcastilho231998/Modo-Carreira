import sys,json,datetime
sys.path.insert(0,'/tmp/tools')
import db
from collections import Counter,defaultdict
B=json.load(open('/mnt/project-files/fc27-carreira/base.json'))
Bi={int(p[16][1:]):p for p in B['players'] if p[16] and p[16].startswith('p')}
N={r['FuiB']+46000:r['vIys'] for r in db.rows('bneD')}
EN={r['ykFq']-1:r for r in db.rows('nQVU')}
leagues={r['aQrQ']-1:r['HEQX'] for r in db.rows('onMQ')}
teams={r['mCXg']-1:r['AUsv'] for r in db.rows('lyxL')}
tl=defaultdict(list)
for r in db.rows('qdZF'): tl[r['mCXg']-1].append(r['aQrQ']-1)
CUPS={1003,1014,2092,78,2136,2028}
def mainleague(t):
  ls=tl.get(t,[]); nc=[l for l in ls if l not in CUPS]
  return (nc or ls or [None])[0]
tleague={t:mainleague(t) for t in teams}
P=db.rows('CZUM')
# nation map by vote
nv=defaultdict(Counter)
for r in P:
  pid=r['ykFq']-1
  if pid in Bi: nv[r['enmm']][B['nations'][Bi[pid][4]]]+=1
nat={k:c.most_common(1)[0][0] for k,c in nv.items()}
pv=defaultdict(Counter)
for r in P:
  pid=r['ykFq']-1
  if pid in Bi: pv[r['wZQU']][Bi[pid][5].split(',')[0]]+=1
posmap={k:c.most_common(1)[0][0] for k,c in pv.items()}
links=defaultdict(list)
for r in db.rows('RrqT'): links[r['ykFq']-1].append((r['mCXg']-1,r['JFiY']+1))
G0=datetime.date(1582,10,14)
REF=datetime.date(2026,12,14)
out=[]
for r in P:
  pid=r['ykFq']-1
  bd=G0+datetime.timedelta(days=r['WVIU'])
  age=REF.year-bd.year-((REF.month,REF.day)<(bd.month,bd.day))
  club=None;num=None;nt=None
  for t,j in links.get(pid,[]):
    if tleague.get(t)==78: nt=t
    elif club is None: club,num=t,j
  if pid in Bi: name=Bi[pid][0]; src='base'
  elif pid in EN:
    e=EN[pid]; name=e['xnfZ'] or e['kRfb'] or (e['HdeP']+' '+e['rREd']).strip(); src='editado'
  elif r['HDYx']>=46000 or r['tHlO']>=46000 or r['QCfa']>=46000:
    name=N.get(r['HDYx']) or (N.get(r['tHlO'],'')+' '+N.get(r['QCfa'],'')).strip(); src='patch'
  elif pid in Bi: name=Bi[pid][0]; src='base'
  else: name=None; src='sem nome'
  out.append(dict(id=pid,name=name,src=src,ovr=r['UERs']+1,pot=r['mpuH']+1,age=age,birth=bd.isoformat(),
    nat=nat.get(r['enmm'],'#%d'%r['enmm']),pos=posmap.get(r['wZQU'],'?%d'%r['wZQU']),club=club,
    clubname=teams.get(club),league=leagues.get(tleague.get(club)),leagueid=tleague.get(club),
    h=r['ypBQ']+130,w=r['sNZW']+30,foot=r['MDvm']+1,sm=r['BAPc']+1,wf=r['aOBn']+1,ir=r['WVsa']+1,
    contract=r['qvmK']+2000,num=num))
json.dump(dict(leagues=leagues,teams={t:[n,tleague[t]] for t,n in teams.items()},players=out),open('/tmp/out/squads_extract.json','w'),ensure_ascii=False)
print(len(out))
