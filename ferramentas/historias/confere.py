"""confere historias.json contra base.json: nomes de clube e jogador, quantidade, textos. Uso: python3 confere.py <raiz do app>"""
import json,sys,re
R=sys.argv[1];b=json.load(open(R+'/base.json'));H=json.load(open(R+'/historias.json'))['clubes']
T={t[1]:t[0] for t in b['teams']};PL={}
for p in b['players']:PL.setdefault(p[6],set()).add(p[0])
APP=open(R+'/index.html').read();n=0;tit={}
def chk(k,cid,h):
  y=k[0]
  if y=='ou':return[chk(x,cid,h) for x in k[1:]]
  if y in('venc','vencT','fren','acima'):
    for c in k[1].split('|'):
      if c not in T:print('time?',c,h)
      if T.get(c)==int(cid):print('ele mesmo',c,h)
  if y=='gol' and k[1] not in PL[int(cid)]:print('jogador?',k[1],h)
  if y in('joga','copa','tit') and k[1]:
    for c in k[1].split('|'):
      if c not in APP:print('copa?',c,h)
for cid,c in H.items():
  if len(c['h'])!=6:print('qtd',cid)
  for h in c['h']:
    n+=1
    if h['t'] in tit:print('titulo repetido',h['t'])
    tit[h['t']]=1
    if len(h['c'])!=8:print('caps',h['t'])
    if len({x[0] for x in h['c']})<8:print('cap repetido',h['t'],[x[0] for x in h['c']])
    if re.search('[—–]',json.dumps(h,ensure_ascii=False)):print('travessão',h['t'])
    for x in h['c']:chk(x[2],cid,h['t'])
print(len(H),'clubes',n,'histórias')
