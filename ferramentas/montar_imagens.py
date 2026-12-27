# Escudos por liga. As fotos dos jogadores saem de montar_fotos.py.
# uso: python3 -I montar_imagens.py <pasta escudos> <base.json> <saida img/>
import json,sys,os,base64
esc_dir,basef,out=sys.argv[1:4]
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
tot=sum(os.path.getsize(os.path.join(out,x)) for x in os.listdir(out) if os.path.isfile(os.path.join(out,x)))
print('ligas',len(bylg),'arquivos',len(os.listdir(out)),'MB',round(tot/1e6,1))
