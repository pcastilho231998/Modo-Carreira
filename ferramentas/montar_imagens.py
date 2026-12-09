# uso: python3 -I montar_imagens.py <pasta escudos> <pasta jogadores> <base.json> <saida img/>
import json,sys,os,base64
esc_dir,jog_dir,basef,out=sys.argv[1:5]
b=json.load(open(basef,encoding='utf-8'));c={k:i for i,k in enumerate(b['cols'])}
os.makedirs(out,exist_ok=True)
def uri(path):
    d=open(path,'rb').read()
    if not (d[:4]==b'RIFF' and d[8:12]==b'WEBP'):return None
    return 'data:image/webp;base64,'+base64.b64encode(d).decode()
bylg={}
for t in b['teams']:
    lg,logo=t[2],t[12] if len(t)>12 else ''
    if not logo:continue
    f=os.path.join(esc_dir,logo+'.webp')
    if os.path.exists(f):
        u=uri(f)
        if u:bylg.setdefault(lg,{})[logo]=u
for lg,m in bylg.items():json.dump(m,open(os.path.join(out,f'escudos_{lg}.json'),'w'),separators=(',',':'))
byc={};miss=0
for r in b['players']:
    fo=r[c['foto']]
    if not fo:continue
    f=os.path.join(jog_dir,fo+'.webp')
    if not os.path.exists(f):miss+=1;continue
    u=uri(f)
    if u:byc.setdefault(int(r[c['club']])%40,{})[fo]=u
for cid,m in byc.items():json.dump(m,open(os.path.join(out,f'fotos_{cid}.json'),'w'),separators=(',',':'))
tot=sum(os.path.getsize(os.path.join(out,x)) for x in os.listdir(out))
print('ligas',len(bylg),'clubes',len(byc),'faltando',miss,'arquivos',len(os.listdir(out)),'MB',round(tot/1e6,1))
