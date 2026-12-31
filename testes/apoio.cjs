/* Apoio dos testes: servidor local, navegador e uma conta Claude de mentira.
   A conta de mentira imita o que já causou perda de dados: devolve os campos em ordem alfabética
   e recusa documento com mais de 256 KB. Nenhum dado real é usado. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const RAIZ = path.resolve(process.env.APP_RAIZ || path.join(__dirname, '..'));
const LIMITE = 262144;

function servidor() {
  const pedidos = [];
  const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(RAIZ, u === '/' ? 'index.html' : u);
    pedidos.push(u);
    if (!f.startsWith(RAIZ + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/json' });
    fs.createReadStream(f).pipe(r);
  });
  return new Promise(ok => s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, pedidos, fechar: () => s.close() })));
}

const ordena = o => Array.isArray(o) ? o.map(ordena) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, ordena(o[k])])) : o;

function conta() {
  const docs = new Map(), c = { docs, falhar: false, recusados: 0 };
  c.op = (op, k, v) => {
    if (op === 'get') return docs.has(k) ? docs.get(k) : null;
    if (c.falhar) throw new Error('sem conexão');
    if (op === 'delete') { docs.delete(k); return null; }
    if (Buffer.byteLength(v) > LIMITE) { c.recusados++; throw new Error('documento grande demais'); }
    docs.set(k, JSON.stringify(ordena(JSON.parse(v))));
    return null;
  };
  /* a carreira como está na conta, juntando os pedaços */
  c.carreira = () => {
    const get = k => JSON.parse(docs.get('data/users/u_teste/' + k) || 'null'), I = get('index');
    if (!I || !I.ids.length) return null;
    const ks = I.parts[I.ids[0]], ped = ks.filter(k => k.startsWith('c_') && k.split('__').length === 3);
    const core = ped.length ? JSON.parse(ped.map(k => get(k).t).join('')) : get(ks.find(k => k.startsWith('c_')));
    core.matches = ks.filter(k => k.startsWith('m_')).flatMap(k => { const d = get(k); return d ? (d.t ? [] : d.matches || []) : []; });
    return core;
  };
  return c;
}

async function aparelho(nav, url, cta) {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  /* só o próprio app: fontes de fora não entram no teste */
  await ctx.route(u => !String(u).startsWith(url) && /^https?:/.test(String(u)), r => r.abort());
  if (cta) {
    await ctx.exposeFunction('__conta', (op, k, v) => cta.op(op, k, v));
    await ctx.addInitScript(() => {
      const doc = k => ({
        get: async () => { const t = await window.__conta('get', k); return { exists: t !== null, data: () => JSON.parse(t) }; },
        set: async v => { await window.__conta('set', k, JSON.stringify(v)); },
        delete: async () => { await window.__conta('delete', k); },
      });
      const col = p => ({ doc: k => doc(p + '/' + k) });
      window.claude = { use: async n => n === 'db' ? { collection: col } : n === 'user' ? { id: async () => 'u_teste' } : null };
    });
  }
  const p = await ctx.newPage();
  p.erros = [];
  p.on('pageerror', e => p.erros.push(e.message));
  p.abrir = async () => { await p.goto(url); await p.locator('#sync', { hasText: /jogadores do patch|Salvo/ }).waitFor({ state: 'attached' }); await p.waitForFunction(() => !document.querySelector('#baseFile')); };
  p.local = () => p.evaluate(() => JSON.parse(localStorage.getItem('fc27_careers_v1') || '[]')[0]);
  /* vai para uma tela como a pessoa faz: área embaixo, depois a aba (ou o bloco, em Clube) */
  p.menu = async k => {
    const area = { dash: 'Início', club: 'Clube', results: 'Jogos', table: 'Jogos', stats: 'Jogos', press: 'Jogos', transfers: 'Mercado', market: 'Mercado', sim: 'Mercado', ig: 'Clube', trophies: 'Clube', ach: 'Clube', records: 'Clube', numbers: 'Clube', mural: 'Clube', goals: 'Clube', story: 'Clube', public: 'Clube', trips: 'Clube', kit: 'Clube', month: 'Clube', rivals: 'Clube' }[k] || 'Elenco';
    await p.locator('#navB button', { hasText: area }).click();
    if (k !== 'dash' && k !== 'club') await p.locator(`${k === 'goals' || k === 'story' ? '#app' : area === 'Clube' ? '.clb' : '#navT'} [data-nav="${k}"]`).click();
  };
  return p;
}

/* cria a carreira de exemplo pela tela, como uma pessoa faria */
async function criar(p, clube = 'Coritiba') {
  await p.locator('[data-go="new"]').click();
  await p.locator('#nCoach').fill('Treinador Exemplo');
  await p.locator('#nQ').fill(clube);
  await p.locator(`[data-club="${clube}"]`).click();
  const zero = p.locator('[data-stw="0"]'); if (await zero.count()) await zero.click();
  await p.locator('[data-act="create"]').click();
  await p.locator('#navB button').first().waitFor();
}

const espera = async (f, msg, ms = 15000) => { const t = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t > ms) throw new Error('Não aconteceu a tempo: ' + msg); await new Promise(r => setTimeout(r, 100)); } };

module.exports = { chromium, servidor, conta, aparelho, criar, espera, LIMITE };
