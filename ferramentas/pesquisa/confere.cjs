/* Confere o arquivo de pesquisa de um clube. Uso: node ferramentas/pesquisa/confere.cjs pesquisa/<id>.json
   Erro impede publicar; aviso pede uma olhada. */
const fs = require('fs'), path = require('path'), raiz = path.join(__dirname, '..', '..');
const arq = process.argv[2], D = JSON.parse(fs.readFileSync(arq, 'utf8')), base = JSON.parse(fs.readFileSync(path.join(raiz, 'base.json'), 'utf8'));
const E = [], A = [], erro = (c, m) => { if (!c) E.push(m); }, aviso = (c, m) => { if (!c) A.push(m); };
const T = base.teams.find(t => t[0] === D.id), nomes = new Set(base.teams.map(t => t[1])), dia = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s)) && new Date(s).toISOString().slice(0, 10) === s;
const TIPOS = 'V E D claV claD dia new out ren inj cup up mar coach mem'.split(' '), COND = 'cl casa fora gol bom mau'.split(' '), TONS = [...'aegnsltfzjwuvkcrpxbi'], QUANDO = 'antes depois V E D casa fora classico bom mau nunca'.split(' ');
const LEG = [...'VED'].flatMap(k => [k, k + ':cl']).concat('new back stay ren cup up cla dia bye out loan sai coach mar num mes kit spo anv bday hist tbt ann idol'.split(' '));
const campos = (s, ok, onde) => { for (const m of s.matchAll(/\{(\w+)\}/g)) erro(ok.includes(m[1]), `${onde}: campo {${m[1]}} não existe`); erro(!/[{}]/.test(s.replace(/\{\w+\}/g, '')), `${onde}: chave solta`); };

erro(D.v === 1, 'v tem que ser 1'); erro(T, `id ${D.id} não está no patch`); erro(T && T[1] === D.clube, `clube tem que ser "${T && T[1]}"`);
aviso(path.basename(arq) === D.id + '.json', `no app, o arquivo se chama pesquisa/${D.id}.json`);
erro(dia(D.em || ''), 'em: data da pesquisa inválida');
erro(Array.isArray(D.apelido) && D.apelido.length === 4 && /^[oa] /.test(D.apelido[0]) && !/[#\s]/.test(D.apelido[2]) && dia('2024-' + D.apelido[3]), 'apelido: [com artigo, torcedor, # sem sinal nem espaço (ou vazio), MM-DD]');
erro(/^[oa] /.test(D.nome || ''), 'nome: começa com artigo'); erro(D.cidade, 'falta cidade');
erro((D.rivais || []).length, 'falta rival'); for (const r of D.rivais || []) erro(nomes.has(r), `rival "${r}" não está no patch com esse nome`);
for (const r of D.femininos || []) erro(nomes.has(r), `femininos: "${r}" não está no patch com esse nome`);
if (D.estadio) erro(D.estadio[0] && D.estadio[1] > 500 && D.estadio[1] < 100000, 'estadio: [nome, capacidade]');
if (D.socios !== undefined) erro(Number.isInteger(D.socios) && D.socios > 0, 'socios: número inteiro');
if (D.sociosIni !== undefined) erro(Number.isInteger(D.sociosIni) && D.sociosIni > 0, 'sociosIni: número inteiro');
for (const s of D.sem || []) erro(s === 'base', `sem: "${s}" não existe`);
if (D.visual) { erro(!D.visual.s || /^[lh]$/.test(D.visual.s), 'visual.s: l ou h'); erro(!D.visual.l || D.visual.l.length === 2 && D.visual.l.every(x => x.length <= 22), 'visual.l: duas linhas de até 22 letras'); erro(!D.visual.c || D.visual.c.every(x => /^#[0-9a-f]{6}$/i.test(x)), 'visual.c: cores #rrggbb'); }
const dd = new Set(); for (const [d, a, b, t] of D.datas || []) { erro(dia(d) && d < D.em, `datas: ${d} inválida`); erro(!dd.has(d), `datas: ${d} repetida`); dd.add(d); erro(a && b && t, `datas ${d}: faltam textos`); aviso(t && t[0] === t[0].toLowerCase(), `datas ${d}: o texto continua a frase "Há X anos, ..."`); aviso(a && a.length <= 14 && b.length <= 26, `datas ${d}: manchete comprida para a arte`); }
aviso((D.datas || []).length >= 6, 'menos de 6 datas');
erro((D.imprensa || []).length >= 2, 'imprensa: pelo menos 2 veículos'); for (const x of D.imprensa || []) erro(/^(rádio|TV|site|jornal)$/.test(x[0]) && x[1], `imprensa: ${JSON.stringify(x)}`);

const vistas = new Map(); let nf = 0;
for (const g in D.falas || {}) {
  erro(TIPOS.includes(g), `falas: tipo ${g} não existe`); let n = 0;
  for (const q in D.falas[g]) {
    const [l, c] = q.split(':'); erro(/^[abnz]$/.test(l) && (!c || COND.includes(c)), `falas.${g}: grupo ${q}`); erro(l !== 'z' || /^[VED]$/.test(g), `falas.${g}: z só em V, E e D`);
    for (const f of D.falas[g][q]) { n++; nf++; const on = `falas.${g}.${q} "${f.slice(0, 30)}"`; erro(!f.includes('|'), on + ': tem |'); erro(f.split('~').length <= 2 && (!f.includes('~') || f.includes(' ~ ')), on + ': separador " ~ "');
      campos(f, 'A A2 n1 gk mt N O O2 dO aO pO f g w u x k T H B pn dc pc'.split(' '), on); const s = f.split(' ~ ')[0].trim().toLowerCase(); erro(!vistas.has(s), on + ': repetida em ' + vistas.get(s)); vistas.set(s, g + '.' + q); aviso(s.length <= 120, on + ': comprida para comentário'); }
  }
  aviso(n >= (/^[VED]$/.test(g) ? 12 : 5), `falas.${g}: só ${n}`);
}
for (const g of ['V', 'E', 'D']) erro((D.falas || {})[g], `faltam falas em ${g}`);
for (const g in D.legendas || {}) { erro(LEG.includes(g), `legendas: tipo ${g} não existe`); for (const s of D.legendas[g]) { aviso(s.length <= 90, `legendas.${g}: "${s.slice(0, 30)}" comprida`); erro(!/[{}#]/.test(s), `legendas.${g}: sem campos nem #`); } }
const P = D.perguntas || []; aviso(P.length >= 12, `só ${P.length} perguntas`);
P.forEach((p, i) => { const on = `pergunta ${i}`; erro(/\?$/.test(p.q || ''), on + ': termina com ?'); campos(p.q || '', ['k', 'O', 'dO', 'aO', 'fan'], on); for (const z of p.quando || []) erro(QUANDO.includes(z), `${on}: quando ${z}`);
  const K = Object.keys(p.r || {}); erro(K.length >= 4, on + ': pelo menos 4 tons'); for (const k of K) { erro(TONS.includes(k), `${on}: tom ${k}`); for (const s of p.r[k]) { campos(s, ['k', 'O', 'dO', 'aO', 'fan'], `${on} ${k}`); erro(/\*[^*]+\*/.test(s) && s.split('*').length === 3, `${on} ${k}: um trecho entre asteriscos`); } } });
for (const z of ['antes', 'V', 'D', 'classico']) aviso(P.some(p => (p.quando || []).includes(z)), `nenhuma pergunta para ${z}`);
erro((D.resumo || []).length >= 3, 'resumo: pelo menos 3 blocos'); erro((D.fontes || []).length >= 5, 'fontes: pelo menos 5'); for (const f of D.fontes || []) erro(f[0] && /^https:\/\//.test(f[1]), `fonte: ${JSON.stringify(f)}`);

for (const m of A) console.log('aviso  ' + m); for (const m of E) console.log('ERRO   ' + m);
console.log(`${D.clube}: ${nf} falas, ${P.length} perguntas, ${(D.datas || []).length} datas, ${(D.fontes || []).length} fontes. ${E.length} erros, ${A.length} avisos.`); process.exit(E.length ? 1 : 0);
