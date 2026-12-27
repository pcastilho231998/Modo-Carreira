"""Separa as fotos dos jogadores em arquivos pequenos.

uso: python3 -I montar_fotos.py <base.json> <img/> <saida img/fotos/> [carreira.txt]
     python3 -I montar_fotos.py <base.json> <pasta com .webp> <saida img/fotos/> [carreira.txt]

A origem pode ser a pasta com os .webp baixados ou a img/ antiga (fotos_*.json e fotosn_*.json).
Clubes das Séries A, B e C e os mais fortes do jogo ganham um arquivo só deles; os outros são juntados por liga,
até cerca de 1 MB, para não passar de umas 250 partes na hora de publicar.
Gera <parte>.json ({foto: data URI}), indice.json ({v: versao, c: {clube: parte}}) e, com a lista de fotos da carreira (uma por linha), carreira.json, que o app baixa primeiro.
"""
import base64, glob, hashlib, json, os, re, sys

basef, origem, saida = sys.argv[1:4]
SOZINHOS, TAMANHO = 90, 1_050_000
lista = sys.argv[4] if len(sys.argv) > 4 else None

fotos = {}
for f in sorted(glob.glob(os.path.join(origem, 'fotos*_*.json'))):
    fotos.update(json.load(open(f, encoding='utf-8')))
for f in glob.glob(os.path.join(origem, '*.webp')):
    d = open(f, 'rb').read()
    if d[:4] == b'RIFF' and d[8:12] == b'WEBP':
        fotos[os.path.basename(f)[:-5]] = 'data:image/webp;base64,' + base64.b64encode(d).decode()
if not fotos:
    sys.exit('nenhuma foto encontrada em ' + origem)


def grava(nome, o):
    with open(os.path.join(saida, nome), 'w', encoding='utf-8') as s:
        json.dump(o, s, separators=(',', ':'), sort_keys=True)


b = json.load(open(basef, encoding='utf-8'))
c = {k: i for i, k in enumerate(b['cols'])}
clubes, falta = {}, 0
for r in b['players']:
    fo = r[c['foto']]
    if not fo:
        continue
    if fo not in fotos:
        falta += 1
        continue
    clubes.setdefault(int(r[c['fc']] or r[c['club']]), {})[fo] = fotos[fo]

times = {t[0]: t for t in b['teams']}
br = {l[0] for l in b['leagues'] if l[2] == 'Brasil' and 'Série D' not in l[1]}
liga = lambda k: times[k][2] if k in times else 0
forca = lambda k: times[k][3] or 0 if k in times else 0
fora = sorted((k for k in clubes if liga(k) not in br), key=lambda k: (-forca(k), k))
partes = {str(k): [k] for k in clubes if liga(k) in br}
partes.update({str(k): [k] for k in fora[:SOZINHOS]})
n, peso = -1, TAMANHO
for k in sorted(fora[SOZINHOS:], key=lambda k: (liga(k), k)):
    t = sum(map(len, clubes[k].values()))
    if peso + t > TAMANHO:
        n, peso = n + 1, 0
        partes[f'g{n}'] = []
    partes[f'g{n}'].append(k)
    peso += t

os.makedirs(saida, exist_ok=True)
for f in glob.glob(os.path.join(saida, '*.json')):
    if re.fullmatch(r'g?\d+\.json', os.path.basename(f)):
        os.remove(f)
for nome, ks in partes.items():
    grava(nome + '.json', {f: u for k in ks for f, u in clubes[k].items()})
v = hashlib.sha256()
for k in sorted(fotos):
    v.update((k + fotos[k]).encode())
grava('indice.json', {'v': v.hexdigest()[:12], 'c': {str(k): nome for nome, ks in partes.items() for k in ks}})
if lista:
    ids = {x.strip() for x in open(lista, encoding='utf-8') if x.strip()}
    grava('carreira.json', {k: fotos[k] for k in ids if k in fotos})
print('clubes', len(clubes), 'partes', len(partes), 'fotos', sum(map(len, clubes.values())), 'sem arquivo', falta)
