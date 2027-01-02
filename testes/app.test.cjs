const { test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { chromium, servidor, conta, aparelho, criar, espera, LIMITE } = require('./apoio.cjs');

let nav, srv, abertos = [];
const novo = async cta => { const p = await aparelho(nav, srv.url, cta); p.setDefaultTimeout(15000); abertos.push(p); return p; };
before(async () => { srv = await servidor(); nav = await chromium.launch(); });
after(async () => { await nav?.close(); srv?.fechar(); });
afterEach(async () => { const l = abertos; abertos = []; for (const p of l) { assert.deepEqual(p.erros, [], 'erro de script na tela'); await p.context().close(); } });

/* Resultados, Tabela, Estatísticas e Transferências já abrem na temporada atual */
const temporada = async (p, menu) => { await p.menu(menu); await p.locator('#app [data-season=""]').waitFor(); };
const jogo = async (p, adv, gf, ga) => {
  await p.locator('[data-act="addMatch"]').click();
  await p.locator('#mfC').selectOption('Brasileirão Série A');
  await p.locator('#mfO').fill(adv);
  await p.locator('#mfO').blur();
  await p.locator('#mfGF').fill(String(gf));
  await p.locator('#mfGA').fill(String(ga));
  await p.locator('#mfS').click();
  await p.locator('#modal').waitFor({ state: 'hidden' });
};
const proximo = async (p, adv, data) => {
  await p.locator('[data-act="nextMatch"]').click();
  await p.locator('#nxC').selectOption('Brasileirão Série A');
  await p.locator('#nxO').fill(adv);
  await p.locator('#nxOL [data-cn]').first().click();
  if (data) await p.locator('#nxD').fill(data);
  await p.locator('#nxS').click();
  await p.locator('.nxc').waitFor();
};
const contratos = async p => { await p.menu('contracts'); if (await p.locator('[data-act="ctBulk"]').count()) await p.locator('[data-act="ctBulk"]').click(); await p.locator('[data-act="ctAdd"]').waitFor(); };
const renovar = async (p, i, anos, salario, antesDeSalvar) => {
  await p.locator('[data-act="ctAdd"]').click();
  const b = p.locator('#mBody [data-p]').nth(i), id = await b.getAttribute('data-p');
  await b.click();
  await p.locator('#crY').fill(String(anos));
  await p.locator('#crW').fill(String(salario));
  if (antesDeSalvar) await antesDeSalvar();
  await p.locator('#crOk').click();
  await p.locator('#modal').waitFor({ state: 'hidden' });
  return id;
};
const linha = async (p, time) => p.locator('#app tbody tr', { hasText: time }).first();
const naConta = (c, f, msg) => espera(() => { const k = c.carreira(); return k && f(k) && k; }, msg);

/* foto do jogador -> data de nascimento, da base do patch */
const nascimentos = () => { const b = require('../base.json'), f = b.cols.indexOf('foto'), n = b.cols.indexOf('nasc'); return Object.fromEntries(b.players.map(r => [r[f], new Date(r[n] * 864e5).toISOString().slice(0, 10)])); };

/* ---------- Salvamento ---------- */
test('salvamento: a carreira continua lá depois de recarregar, mesmo sem conta', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Santos', 2, 1);
  await p.abrir();
  const c = await p.local();
  assert.equal(c.club, 'Coritiba'); assert.equal(c.coach, 'Treinador Exemplo');
  assert.equal(c.matches.length, 1); assert.equal(c.matches[0].opp, 'Santos');
});

test('salvamento: o que é feito em um aparelho aparece no outro', async () => {
  const c = conta(), a = await novo(c);
  await a.abrir(); await criar(a);
  await temporada(a, 'results'); await jogo(a, 'Santos', 3, 0);
  await naConta(c, k => k.matches.length === 1, 'jogo na conta');
  const b = await novo(c);
  await b.abrir();
  const k = await espera(async () => { const x = await b.local(); return x && x.matches.length ? x : null; }, 'jogo no outro aparelho');
  assert.equal(k.matches[0].gf, 3);
  assert.equal(k.squad.length, (await a.local()).squad.length);
});

test('salvamento: sem conexão, a mudança é gravada quando a conexão volta', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await naConta(c, () => 1, 'carreira na conta');
  c.falhar = true;
  await temporada(p, 'results'); await jogo(p, 'Grêmio', 1, 0);
  await p.waitForTimeout(1500);
  assert.equal(c.carreira().matches.length, 0);
  c.falhar = false;
  await naConta(c, k => k.matches.length === 1, 'jogo gravado depois da falha');
});

test('salvamento: fechou sem conexão, reabriu, e a conta antiga não apaga a mudança', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await naConta(c, () => 1, 'carreira na conta');
  c.falhar = true;
  await temporada(p, 'results'); await jogo(p, 'Grêmio', 1, 0);
  await p.waitForTimeout(1000);
  c.falhar = false;
  await p.abrir();
  assert.equal((await p.local()).matches.length, 1);
  await naConta(c, k => k.matches.length === 1, 'jogo enviado ao reabrir');
});

test('salvamento: carreira grande é dividida e cabe no limite de cada documento', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await naConta(c, () => 1, 'carreira na conta');
  await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('fc27_careers_v1')); l[0].history = Array.from({ length: 4000 }, (_, i) => ({ id: 'h' + i, name: 'Jogador de Exemplo ' + i, j: i, g: 1, a: 1 })); l[0].upd = Date.now() + 1000; localStorage.setItem('fc27_careers_v1', JSON.stringify(l)); });
  await p.abrir();
  const k = await naConta(c, k => k.history.length === 4000, 'carreira grande na conta');
  assert.ok(JSON.stringify(k).length > LIMITE, 'o exemplo precisa passar do limite');
  assert.equal(c.recusados, 0, 'nenhum documento pode ser recusado por tamanho');
});

/* deixa a carreira grande, com fotos coladas, como fica depois de várias temporadas */
const engordar = async p => {
  await p.waitForTimeout(900);
  await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('fc27_careers_v1')), c = l[0]; c.squad.forEach((x, i) => { x.img = 'data:image/jpeg;base64,' + (i + 'Ab').repeat(4000).slice(0, 12000); }); c.transfers = c.squad.map((x, i) => ({ id: 't' + i, pid: x.id, name: x.name + ' 🎉', type: 'in', img: x.img, season: c.seasons[0].id })); c.upd = Date.now() + 1000; localStorage.setItem('fc27_careers_v1', JSON.stringify(l)); });
  await p.abrir();
};
const U0 = 'data/users/u_teste/';
const indice = c => JSON.parse(c.docs.get(U0 + 'index'));
/* documentos de carreira que o índice não usa nem marcou para apagar */
const soltos = c => { const I = indice(c), u = new Set([...Object.values(I.parts).flat(), ...Object.keys(I.old || {})]); return [...c.docs.keys()].map(k => k.replace(U0, '')).filter(k => /^[cm]_/.test(k) && !u.has(k)); };

test('salvamento: numa carreira grande, uma mudança envia só o pedaço dela, e voltar ao app não baixa tudo de novo', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await naConta(c, () => 1, 'carreira na conta');
  await engordar(p); await naConta(c, k => k.transfers.length > 10, 'carreira grande na conta');
  assert.ok(JSON.stringify(c.carreira()).length > 400000);
  /* o primeiro jogo define a data da carreira e acerta a idade do elenco inteiro */
  await p.locator('.scard[data-open]').click();
  await temporada(p, 'results'); await jogo(p, 'Grêmio', 1, 0);
  await naConta(c, k => k.matches.length === 1, 'primeiro jogo na conta'); await p.waitForTimeout(500);
  const op = c.op; let env = 0, lidos = 0; c.op = (o, k, v) => { if (o === 'set') env += v.length; if (o === 'get') lidos++; return op(o, k, v); };
  await jogo(p, 'Santos', 2, 1);
  await naConta(c, k => k.matches.length === 2, 'jogo na conta'); await p.waitForTimeout(500);
  assert.ok(env < 150000, 'enviou ' + env);
  lidos = 0; await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await p.waitForTimeout(600);
  assert.ok(lidos <= 2, 'leu ' + lidos);
  const l = await p.evaluate(() => localStorage.getItem('fc27_careers_v1'));
  assert.ok(l.length < JSON.stringify(c.carreira()).length * 0.7, 'a foto repetida fica guardada uma vez só');
  await p.abrir(); const b = await novo(c); await b.abrir();
  for (const x of [p, b]) { await x.locator('.scard[data-open]').click(); await x.menu('transfers'); }
  assert.deepEqual(c.carreira().transfers.map(t => t.img), c.carreira().squad.map(t => t.img));
  assert.ok(c.carreira().transfers.every(t => t.name.endsWith(' 🎉')));
  assert.equal(c.recusados, 0);
});

test('salvamento: pedaço fora de uso é apagado depois, mesmo que o app feche no meio, e nada fica solto', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await naConta(c, () => 1, 'carreira na conta');
  await engordar(p); await naConta(c, k => k.transfers.length > 10, 'carreira grande na conta');
  await p.locator('.scard[data-open]').click(); await contratos(p); await renovar(p, 0, 2, 100000);
  await naConta(c, k => k.squad.some(x => x.cth), 'renovação na conta'); await p.waitForTimeout(300);
  assert.ok(indice(c).old, 'pedaço antigo anotado');
  const ant = Object.keys(indice(c).old); assert.ok(ant.every(k => c.docs.has(U0 + k)), 'não apaga na hora');
  const I = indice(c); for (const k in I.old) I.old[k] = 1; c.docs.set(U0 + 'index', JSON.stringify(I));
  await p.abrir(); await p.locator('.scard[data-open]').click(); await contratos(p); await renovar(p, 1, 2, 100000);
  await naConta(c, k => k.squad.filter(x => x.cth).length === 2, 'segunda renovação na conta');
  await espera(() => ant.every(k => !c.docs.has(U0 + k)), 'pedaços antigos apagados');
  assert.deepEqual(soltos(c), []);
});

test('salvamento: pedaço que outro aparelho já apagou é enviado de novo, e a carreira criada lá não some', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await naConta(c, () => 1, 'carreira na conta');
  await engordar(p); await naConta(c, k => k.transfers.length > 10, 'carreira grande na conta');
  await p.locator('.scard[data-open]').click(); await contratos(p);
  /* o outro aparelho grava: some um pedaço da carreira e aparece outra carreira */
  const I = indice(c), id = I.ids[0], ks = I.parts[id].filter(k => k.startsWith('c_')), some = ks[1];
  await renovar(p, 0, 2, 100000, async () => {
    I.parts[id] = I.parts[id].filter(k => k !== some); I.ids.push('outra'); I.parts.outra = ['c_outra']; I.upd.outra = 5;
    c.docs.set(U0 + 'c_outra', JSON.stringify({ ...c.carreira(), id: 'outra', name: 'Criada no outro', matches: undefined, seasons: [{ id: 'so', label: '2026' }] }));
    c.docs.set(U0 + 'index', JSON.stringify(I)); c.docs.delete(U0 + some);
  });
  await naConta({ carreira: () => indice(c).parts[id].filter(k => k.startsWith('c_')).every((k, i) => k.endsWith('__' + i) && c.docs.has(U0 + k)) && c.carreira() }, k => k.squad.filter(x => x.cth).length === 1, 'renovação na conta');
  const J = indice(c);
  assert.ok(J.ids.includes('outra'));
  for (const k of J.parts[id]) assert.ok(c.docs.has(U0 + k), 'faltou ' + k);
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
  await espera(() => p.evaluate(() => localStorage.getItem('fc27_careers_v1').includes('Criada no outro')), 'carreira do outro aparelho');
});

/* ---------- Contratos ---------- */
test('contratos: renovar grava anos, salário e histórico', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await contratos(p);
  const id = await renovar(p, 0, 4, 55000);
  const k = await naConta(c, k => k.squad.find(x => x.id === id)?.cth?.length === 1, 'renovação na conta');
  const j = k.squad.find(x => x.id === id);
  assert.equal(j.contract, 2030, '4 anos contando 2026/27, que termina em 2027');
  assert.equal(j.wage, 55000);
  assert.equal(j.cth[0].yrs, 4); assert.equal(j.cth[0].end, 2030);
});

test('contratos: várias renovações seguidas, com busca da conta no meio, ficam todas', async () => {
  /* foi assim que três renovações se perderam em 19/12 */
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await contratos(p);
  const ids = [];
  for (let i = 0; i < 3; i++) {
    /* com a janela aberta, volta para a aba: o app consulta a conta e não pode trocar os dados */
    ids.push(await renovar(p, i, i + 2, 10000 * (i + 1), async () => { await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await p.waitForTimeout(400); }));
    await naConta(c, k => k.squad.find(x => x.id === ids[i])?.cth?.length === 1, 'renovação ' + (i + 1));
  }
  await p.abrir();
  const l = await p.local();
  assert.deepEqual(ids.map(id => l.squad.find(x => x.id === id).cth.length), [1, 1, 1]);
  assert.deepEqual(ids.map(id => c.carreira().squad.find(x => x.id === id).wage), [10000, 20000, 30000]);
});

/* ---------- Tabela ---------- */
test('tabela: vitória, empate e derrota somam os pontos certos', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await temporada(p, 'results');
  await jogo(p, 'Santos', 2, 0); await jogo(p, 'Grêmio', 1, 1); await jogo(p, 'Bahia', 0, 3);
  await temporada(p, 'table');
  const cel = async t => (await (await linha(p, t)).locator('td').allInnerTexts()).map(x => x.trim()).slice(-8).map(Number);
  /* P J V E D GP GC SG */
  assert.deepEqual(await cel('Coritiba'), [4, 3, 1, 1, 1, 3, 4, -1]);
  assert.deepEqual(await cel('Santos'), [0, 1, 0, 0, 1, 0, 2, -2]);
  assert.deepEqual(await cel('Bahia'), [3, 1, 1, 0, 0, 3, 0, 3]);
});

test('tabela: editar pontos e marcar a rodada continuam depois de recarregar', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await temporada(p, 'table');
  assert.equal(await p.locator('#app tbody tr').count(), 20);
  await p.locator('#tUpd').selectOption('5');
  await p.locator('#app .strip button', { hasText: 'Editar' }).click();
  await p.locator('[data-tt="Santos"]').first().selectOption('13');
  await espera(async () => { const k = await p.local(), T = Object.values(k.tables)[0]['Brasileirão Série A']; return T.adj.Santos?.pts === 13; }, 'pontos do Santos');
  await p.abrir();
  await p.locator('.scard[data-open]').click(); await temporada(p, 'table');
  assert.match(await (await linha(p, 'Santos')).innerText(), /\b13\b/);
  assert.match(await p.locator('#app tbody tr').first().innerText(), /Santos/);
  assert.equal(await p.locator('#tUpd').inputValue(), '5');
});

/* ---------- Telas e fotos ---------- */
test('telas: todas abrem sem erro numa carreira nova', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  const menus = ['dash', 'squad', 'lineup', 'plan', 'contracts', 'injuries', 'results', 'table', 'stats', 'press', 'transfers', 'market', 'sim', 'club', 'goals', 'ig', 'public', 'rivals', 'trips', 'kit', 'month', 'trophies', 'ach', 'records', 'numbers', 'mural'];
  for (const m of menus) { await p.menu(m); await p.waitForTimeout(150); assert.ok((await p.locator('#app').innerText()).length > 20, 'tela vazia: ' + m); assert.doesNotMatch(await p.locator('#app').innerText(), /undefined|NaN/, m); assert.deepEqual(p.erros, [], m); }
});

test('fotos: a Equipe baixa só o clube do elenco e, reabrindo, usa as do aparelho', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  const fotos = () => srv.pedidos.filter(u => /^\/img\/fotos\/g?\d+\.json$/.test(u));
  srv.pedidos.length = 0;
  await p.menu('squad');
  await espera(async () => await p.locator('#app img.av').count() > 20, 'fotos do elenco');
  await p.waitForTimeout(1800);
  assert.ok(fotos().length >= 1 && fotos().length <= 2, 'arquivos de clube baixados: ' + fotos().length);
  await p.abrir(); srv.pedidos.length = 0;
  await p.locator('.scard[data-open]').click(); await p.menu('squad');
  await espera(async () => await p.locator('#app img.av').count() > 20, 'fotos guardadas');
  await p.waitForTimeout(500);
  assert.ok(fotos().length <= 1, 'só pode pedir de novo quem não tem foto');
});

/* ---------- Menu, Planejamento e Coletiva ---------- */
test('menu: as cinco áreas marcam onde a pessoa está e a temporada escolhida vale nas outras abas', async () => {
  const p = await novo();
  await p.abrir();
  assert.equal(await p.locator('#navB').isVisible(), false, 'sem carreira aberta não há menu');
  await criar(p);
  assert.equal(await p.locator('#navB button').count(), 5);
  await p.menu('squad');
  assert.deepEqual((await p.locator('#navT button').allInnerTexts()).map(x => x.trim()), ['Equipe', 'Escalação', 'Lesões', 'Contratos', 'Planejamento']);
  await p.menu('table');
  assert.equal((await p.locator('#navB .on').innerText()).trim(), 'Jogos');
  assert.equal((await p.locator('#navT .on').innerText()).trim(), 'Tabela');
  await p.locator('#app [data-season=""]').click();
  await p.locator('[data-act="addSeason"]').waitFor();
  const cabe = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  assert.ok(cabe, 'a tela não pode rolar para o lado');
  await p.locator('.nvcr').click();
  await p.locator('.scard[data-open]').waitFor();
  assert.equal(await p.locator('#navB').isVisible(), false);
});

test('planejamento: vender tira o jogador das próximas temporadas e a escolha fica gravada', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await p.menu('plan');
  const gol = p.locator('button.plr[data-pl="GOL"]');
  const antes = await gol.getAttribute('aria-label');
  await gol.click();
  /* quem aparece como dono da próxima temporada */
  const dono = antes.split('; ')[1].split(', ')[1];
  const vender = p.locator('.plp', { hasText: dono }).locator('[data-pld$="|v"]');
  const id = (await vender.getAttribute('data-pld')).split('|')[0];
  await vender.click();
  await p.locator('.plb', { hasText: '1 venda' }).waitFor();
  await naConta(c, k => k.plan?.[id] === 'v', 'plano na conta');
  assert.ok((await p.local()).squad.some(x => x.id === id), 'o plano não tira ninguém do elenco');
  await p.locator('[data-pl=""]').click();
  assert.notEqual(await gol.getAttribute('aria-label'), antes);
  await p.locator('.li', { hasText: 'GOL' }).locator('[data-simp]').click();
  assert.equal(await p.locator('#simPos').inputValue(), 'GOL');
});

/* abre a folha de respostas da pergunta e procura o tom em todas as abas */
async function tom(p, i, nome) {
  await p.locator('.cvi').nth(i).locator('[data-prs]').click();
  const abas = p.locator('.cvf button'), alvo = p.locator('#prL b').getByText(nome, { exact: true });
  for (let a = 0; a < await abas.count(); a++) { await abas.nth(a).click(); if (await alvo.count()) { await alvo.click(); await p.locator('.cvi').nth(i).locator('.cvk', { hasText: nome }).waitFor(); return; } }
  throw Error('tom não encontrado: ' + nome);
}

test('coletiva: respostas salvas antes dos tons novos continuam iguais', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Athletico-PR', 0, 1);
  await p.menu('press');
  await p.evaluate(() => { const L = JSON.parse(localStorage.getItem('fc27_careers_v1')), k = L[0], m = k.matches[0]; k.press = { [m.id]: { q: ['der', 'tor'], a: { der: 's1', tor: 'b0' } } }; k.upd = Date.now(); localStorage.setItem('fc27_careers_v1', JSON.stringify(L)); });
  await p.abrir(); await p.locator('.scard[data-open]').click(); await p.menu('press');
  await p.locator('.cvr p', { hasText: 'O plano era meu e não encaixou.' }).waitFor();
  await p.locator('.cvr p', { hasText: 'Que traga garganta' }).waitFor();
});

test('coletiva: responder, publicar no Instagram e recarregar', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  await p.menu('press'); await p.locator('.empty').waitFor();
  await temporada(p, 'results'); await jogo(p, 'Athletico-PR', 0, 4);
  await p.menu('dash'); await p.locator('.hcard.hot').click();
  assert.equal(await p.locator('[data-prig]').count(), 0, 'só publica depois de responder');
  await tom(p, 0, 'Assumir');
  await p.locator('.cvn', { hasText: 'assume a culpa' }).waitFor();
  await tom(p, 1, 'Cobrar');
  await p.locator('[data-prig$="|p"]').click();
  await naConta(c, k => Object.values(k.press || {})[0]?.ig === 1, 'coletiva na conta');
  await p.abrir();
  await p.locator('.scard[data-open]').click();
  assert.equal(await p.locator('.hcard.hot').count(), 0, 'a imprensa não chama de novo');
  await p.menu('press');
  assert.equal(await p.locator('.cva .cvk').count(), 2);
  await p.locator('[data-prig$="|ver"]').click();
  await p.locator('.iga.e1, .iga.e2').first().waitFor();
});

test('coletiva: outra resposta, resposta escrita à mão e outra fala do jogador', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Athletico-PR', 0, 1);
  await p.menu('press');
  const q = p.locator('.cvi').nth(0), fala = q.locator('.cvr p');
  /* na tela ficam poucas sugestões; a folha tem todos os tons, separados por sentimento */
  assert.equal(await q.locator('.cvs [data-pr]').count(), 2);
  await q.locator('.cvs .all').click();
  const tons = [], abas = p.locator('.cvf button');
  assert.equal(await abas.count(), 5);
  for (let i = 0; i < 5; i++) { await abas.nth(i).click(); assert.equal(await abas.nth(i).getAttribute('aria-pressed'), 'true'); tons.push(...await p.locator('#prL b').allInnerTexts()); }
  assert.ok(tons.length >= 16, tons.join());
  await p.locator('#prL [data-prt]').first().click();
  const falas = new Set();
  for (const t of ['Acalmar', 'Desabafar', 'Provocar', 'Ironizar', 'Pedir desculpa', 'Sonhar', 'Rebater']) { await tom(p, 0, t); falas.add(await fala.innerText()); }
  assert.equal(falas.size, 7);
  const antes = await fala.innerText();
  await q.locator('button', { hasText: 'Outra resposta' }).click();
  assert.notEqual(await fala.innerText(), antes);
  await q.locator('[data-pro]').click();
  await p.locator('#prT').fill('Vamos trabalhar <calados>. O resto é conversa.');
  await p.locator('#prOk').click();
  await p.locator('.cvn b', { hasText: 'Vamos trabalhar <calados>' }).waitFor();
  await naConta(c, k => Object.values(Object.values(k.press || {})[0]?.o || {})[0]?.startsWith('Vamos trabalhar'), 'resposta própria na conta');
  assert.deepEqual(p.erros, []);
});

/* ---------- Memória da imprensa ---------- */
const editar = async (p, f, ...a) => { await p.waitForTimeout(900); await p.evaluate(([src, a]) => { const L = JSON.parse(localStorage.getItem('fc27_careers_v1')); (0, eval)('(' + src + ')')(L[0], ...a); L[0].upd = Date.now(); localStorage.setItem('fc27_careers_v1', JSON.stringify(L)); }, [f.toString(), a]); await p.abrir(); await p.locator('.scard[data-open]').click(); };

test('imprensa: a promessa fica guardada, volta uma vez quando é cumprida e a troca de tom desfaz', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Athletico-PR', 2, 1);
  await p.menu('press');
  const q = p.locator('.cvi').nth(1);
  await q.locator('.cvq p', { hasText: 'Série A' }).waitFor();
  await tom(p, 1, 'Acalmar');
  assert.equal(await p.locator('.cvz').count(), 0, 'pedir calma não é promessa');
  await tom(p, 1, 'Prometer');
  await q.locator('.cvz').waitFor();
  const frase = (await q.locator('.cvr p').innerText());
  assert.match(await p.locator('.sect', { hasText: 'Promessas e apostas' }).locator('+ .list').innerText(), /Em aberto/);
  /* o fim da temporada com o time campeão cumpre qualquer meta da liga */
  await editar(p, k => { const s = k.seasons[0], m = k.matches[0]; k.trophies.push({ id: 'tx', comp: 'Brasileirão Série A', year: s.label }); k.matches.push({ ...m, id: 'fim', opp: 'Athletico-PR', date: String(+m.date.slice(0, 4) + 1) + m.date.slice(4), goals: [] }); });
  await p.menu('press');
  const cob = p.locator('.cvi').nth(1);
  await cob.locator('.cvq p', { hasText: 'Promessa cumprida' }).waitFor();
  const lembra = (await cob.locator('.cvq p').innerText()).match(/“(.+)”/)[1];
  assert.ok(frase.toLowerCase().includes(lembra.toLowerCase()), 'a imprensa repete a frase dele');
  await tom(p, 1, 'Comemorar'); await tom(p, 0, 'Acalmar');
  await editar(p, k => { const m = k.matches.find(x => x.id === 'fim'); k.matches.push({ ...m, id: 'fim2', date: m.date.slice(0, 8) + '28' }); });
  await p.menu('press');
  await p.locator('.cvi').nth(1).waitFor();
  assert.equal(await p.locator('.cvq p', { hasText: 'você disse' }).count(), 0, 'cada promessa é cobrada uma vez só');
  await p.locator('.sect', { hasText: 'Promessas e apostas' }).locator('+ .list button', { hasText: 'Cumprida' }).click();
  await p.locator('.cvr p', { hasText: frase }).waitFor();
});

test('imprensa: aposta em jogador volta com os gols dele, e resposta escrita só vale se ele quiser', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Athletico-PR', 1, 0);
  /* um atacante recém-chegado */
  await p.waitForTimeout(900);
  const nome = await p.evaluate(() => JSON.parse(localStorage.getItem('fc27_careers_v1'))[0].squad.filter(x => x.pos === 'ATA').sort((a, b) => b.ovr - a.ovr)[0].name);
  await editar(p, (k, n) => { const m = k.matches[0], j = k.squad.find(x => x.name === n); j.ovr = 90; k.squad.forEach(x => { if (x !== j && x.age <= 20) x.age = 25; }); k.transfers.push({ id: 'tr', pid: j.id, name: n, type: 'compra', season: m.season, date: m.date, club: 'Santos', fee: 0 }); }, nome);
  await p.menu('press');
  const q = p.locator('.cvi').nth(1);
  for (let i = 0; i < 8 && !(await q.locator('.cvq p').innerText()).includes(nome); i++) await q.locator('[data-prq]').click();
  await q.locator('.cvq p', { hasText: nome }).waitFor();
  await q.locator('.cvs .all').click(); await p.locator('#prO').click();
  await p.locator('#prT').fill('Esse menino vai fazer história. Escrevam.');
  await p.locator('#prV').uncheck(); await p.locator('#prOk').click();
  await p.locator('.cvn').waitFor();
  assert.equal(await p.locator('.cvz').count(), 0);
  await q.locator('[data-pro]').click(); await p.locator('#prV').check(); await p.locator('#prOk').click();
  await p.locator('.cvz').waitFor();
  await naConta(c, k => Object.values(k.press || {})[0]?.k?.apo?.length === 5, 'aposta na conta');
  await editar(p, (k, n) => { const m = k.matches[0], j = k.squad.find(x => x.name === n); for (let i = 1; i < 7; i++) k.matches.push({ ...m, id: 'g' + i, date: String(+m.date.slice(0, 4)) + '-12-0' + i, goals: [{ who: j.id }] }); }, nome);
  await p.menu('press');
  await p.locator('.cvq p', { hasText: `Esse menino vai fazer história”. Era sobre ${nome}, que fez 6 gols` }).waitFor();
});

test('coletiva: a imprensa só vem nos jogos importantes, e dá para pedir', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Mirassol', 0, 1);
  await p.menu('dash');
  assert.equal(await p.locator('.hcard.hot').count(), 0, 'jogo comum não chama a imprensa');
  await proximo(p, 'Mirassol');
  assert.equal(await p.locator('.nxc [data-prm]').count(), 0);
  await p.locator('.nxc [data-act="nextMatch"]').click();
  await p.locator('#nxP').click();
  await p.locator('.cvs').nth(1).waitFor();
});

test('próximo jogo: coletiva de antes, resultado já preenchido e a frase volta na coletiva de depois', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  assert.equal(await p.locator('#app [data-nav="plan"]').count(), 0, 'o Planejamento saiu do Início');
  await proximo(p, 'Athletico-PR');
  await p.locator('.nxc [data-prm]').click();
  const q = p.locator('.cvi').nth(0), antes = await q.locator('.cvq p').innerText();
  assert.match(antes, /clássico/i);
  await q.locator('[data-prq]').click();
  assert.notEqual(await q.locator('.cvq p').innerText(), antes);
  await tom(p, 0, 'Assumir');
  await tom(p, 1, 'Brincar');
  const jogador = p.locator('.cvo.j [data-prs]'), dele = p.locator('.cvr.j p'), disse = await dele.innerText();
  await jogador.click(); await p.locator('.cvf button', { hasText: 'Humor' }).click(); await p.locator('#prL [data-prt]').click();
  await p.locator('.cvo.j .cvk', { hasText: 'Brincalhão' }).waitFor();
  await p.locator('[data-pv]').click();
  await p.locator('[data-prw]').click();
  assert.ok(disse && await dele.innerText());
  await p.locator('[data-prig$="|p"]').click();
  await naConta(c, k => k.next?.opp === 'Athletico-PR' && k.press?.[k.next.id]?.ig === 1, 'próximo jogo e coletiva na conta');
  await p.abrir(); await p.locator('.scard[data-open]').click();
  await p.locator('[data-act="addMatch"]').click();
  assert.equal(await p.locator('#mfO').inputValue(), 'Athletico-PR');
  await p.locator('#mfGF').fill('2'); await p.locator('#mfS').click();
  await p.locator('button[data-act="nextMatch"].hcard').waitFor();
  await p.locator('.hcard.hot').click();
  await p.locator('.cvq p', { hasText: 'Antes do jogo você disse' }).waitFor();
  const k = await naConta(c, k => !k.next && k.matches[0]?.nx, 'jogo ligado à coletiva de antes');
  assert.ok(k.press[k.matches[0].nx].pre, 'a coletiva de antes continua salva');
  await p.locator('button', { hasText: 'Ver a coletiva de antes do jogo' }).click();
  await p.locator('[data-prig$="|ver"]').click();
  await p.locator('.iga.e1').first().waitFor();
});

test('próximo jogo: a data só vale para a temporada depois do resultado, e sai o post de Dia de jogo', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Mirassol', 1, 0);
  const antes = (await naConta(c, k => k.matches.length === 1, 'primeiro jogo')).matches[0].date, dia = antes.slice(0, 5) + '11-20';
  const sugerida = async () => { await p.menu('dash'); await p.locator('[data-act="addMatch"]').click(); const d = await p.locator('#mfD').inputValue(); return d; };
  await p.menu('dash');
  await proximo(p, 'Santos', dia);
  await p.locator('.nxc [data-act="nextMatch"]').click(); await p.locator('#nxX').click();
  await p.locator('.hcard:not(.nxc)[data-act="nextMatch"]').waitFor();
  assert.equal(await sugerida(), antes, 'a data da carreira continua a do último jogo');
  await p.abrir(); await p.locator('.scard[data-open]').click();
  await proximo(p, 'Santos', dia);
  const id = (await naConta(c, k => k.next?.d === dia, 'data do próximo jogo na conta')).next.id;
  await p.menu('ig');
  await p.locator('.iga.d1').first().waitFor();
  assert.match(await p.locator('.iga.d1').first().innerText(), /20 de novembro/i);
  await p.menu('dash');
  await p.locator('.nxc [data-act="nextMatch"]').click();
  await p.locator('#nxD').fill(antes.slice(0, 5) + '11-21'); await p.locator('#nxS').click();
  assert.equal((await naConta(c, k => k.next?.d.endsWith('11-21'), 'data mudada')).next.id, id, 'mudar só a data não troca o jogo');
  await p.abrir(); await p.locator('.scard[data-open]').click();
  assert.equal(await sugerida(), antes.slice(0, 5) + '11-21');
  await p.locator('#mfGF').fill('2'); await p.locator('#mfS').click();
  await naConta(c, k => !k.next && k.matches.some(m => m.nx === id && m.date.endsWith('11-21')), 'resultado com a data marcada');
  await p.menu('ig');
  assert.equal(await p.locator('.iga.d1').count(), 1, 'o post continua no feed depois do jogo');
});

test('próximo jogo: a data estimada cai no domingo ou na quarta', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Mirassol', 1, 0);
  /* último jogo -> data estimada: seg a dom da mesma semana, e a virada do ano */
  const casos = [['2026-10-05', '2026-10-11'], ['2026-10-06', '2026-10-11'], ['2026-10-07', '2026-10-11'], ['2026-10-08', '2026-10-11'], ['2026-10-09', '2026-10-14'], ['2026-10-10', '2026-10-14'], ['2026-10-11', '2026-10-14'], ['2026-12-30', '2027-01-03']];
  for (const [ultimo, estimada] of casos) {
    await p.evaluate(d => { const L = JSON.parse(localStorage.getItem('fc27_careers_v1')); L[0].matches[0].date = d; localStorage.setItem('fc27_careers_v1', JSON.stringify(L)); }, ultimo);
    await p.abrir(); await p.locator('.scard[data-open]').click(); await p.menu('dash');
    await p.locator('[data-act="nextMatch"]').click();
    assert.equal(await p.locator('#nxD').inputValue(), estimada, 'depois de ' + ultimo);
  }
});

test('rodada 1: liga e estadual já começam nela, Copa do Brasil fica sem rodada e o segundo jogo vai para a 2', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await p.locator('[data-act="nextMatch"]').click();
  const nx = async c => { await p.locator('#nxC').selectOption(c); return [await p.locator('#nxF').inputValue(), await p.locator('#nxR').inputValue()]; };
  assert.deepEqual(await nx('Brasileirão Série A'), ['Regular', '1']);
  assert.equal((await nx('Copa do Brasil'))[1], '');
  assert.deepEqual(await nx('Campeonato Paranaense'), ['Fase de Grupos', '1']);
  await p.evaluate(() => document.querySelector('#nxC').insertAdjacentHTML('beforeend', '<option>CONMEBOL Libertadores</option>'));
  assert.deepEqual(await nx('CONMEBOL Libertadores'), ['Fase de Grupos', '1']);
  await p.locator('#nxF').selectOption('Playoffs'); assert.equal(await p.locator('#nxR').inputValue(), '', 'Pré-Libertadores não tem rodada');
  await nx('Brasileirão Série A');
  await p.locator('#nxF').selectOption('Final'); await p.locator('#nxF').selectOption('Regular');
  assert.equal(await p.locator('#nxR').inputValue(), '1');
  await p.locator('#nxO').fill('Santos'); await p.locator('#nxOL [data-cn]').first().click(); await p.locator('#nxS').click();
  assert.match(await p.locator('.nxc').innerText(), /1ª rodada/);
  await p.locator('[data-act="addMatch"]').click();
  assert.equal(await p.locator('#mfR').inputValue(), '1');
  await p.locator('#mfS').click();
  await p.locator('[data-act="addMatch"]').click();
  const mf = async c => { await p.locator('#mfC').selectOption(c); return p.locator('#mfR').inputValue(); };
  assert.equal(await mf('Brasileirão Série A'), '2');
  assert.equal(await mf('Copa do Brasil'), '');
  assert.equal(await mf('Campeonato Paranaense'), '1');
});

test('próximo jogo: a fase aparece no cartão, na coletiva, no Dia de jogo e no resultado', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Mirassol', 1, 0);
  await p.menu('dash');
  await p.locator('[data-act="nextMatch"]').click();
  await p.locator('#nxC').selectOption('Brasileirão Série A');
  await p.locator('#nxF').selectOption('Fase de Grupos'); assert.ok(await p.locator('#nxR').isVisible());
  await p.locator('#nxF').selectOption('Quartas de Final'); assert.ok(!await p.locator('#nxR').isVisible(), 'mata-mata não tem rodada');
  await p.locator('#nxO').fill('Santos'); await p.locator('#nxOL [data-cn]').first().click(); await p.locator('#nxS').click();
  assert.match(await p.locator('.nxc').innerText(), /Próximo jogo · Quartas/);
  const id = (await naConta(c, k => k.next?.ph === 'Quartas de Final', 'fase na conta')).next.id;
  await p.locator('.nxc [data-prm]').click();
  assert.match(await p.locator('.cvq p').first().innerText(), /quartas/i);
  await tom(p, 0, 'Assumir');
  await p.menu('dash');
  await p.locator('.nxc [data-act="nextMatch"]').click(); await p.locator('#nxF').selectOption('Final'); await p.locator('#nxS').click();
  const k = await naConta(c, k => k.next?.ph === 'Final', 'fase mudada');
  assert.equal(k.next.id, id, 'mudar a fase não troca o jogo'); assert.equal(k.press[id].pre.phase, 'Final');
  await p.menu('ig');
  assert.match(await p.locator('.iga.d1').first().innerText(), /Dia de\s*Final/i);
  await p.menu('dash'); await p.locator('[data-act="addMatch"]').click();
  assert.equal(await p.locator('#mfF').inputValue(), 'Final'); assert.equal(await p.locator('#mfC').inputValue(), 'Brasileirão Série A');
});

test('clube: público, viagens, uniforme e craque do mês saem dos jogos lançados', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await p.evaluate(() => {
    const L = JSON.parse(localStorage.getItem('fc27_careers_v1')), c = L[0], s = c.seasons[0].id, [a, b] = c.squad.filter(x => x.pos !== 'GOL'), y = c.start;
    const m = (id, d, opp, venue, gf, ga, goals) => ({ id, season: s, comp: 'Brasileirão Série A', phase: 'Regular', round: 1, date: y + '-' + d, opp, venue, gf, ga, goals: goals.map(who => ({ who })) });
    c.matches = [m('j1', '09-02', 'Santos', 'casa', 2, 0, [a.id, a.id]), m('j2', '09-09', 'Flamengo', 'fora', 1, 1, [b.id]), m('j3', '09-16', 'Bahia', 'casa', 1, 0, [a.id]), m('j4', '10-03', 'Grêmio', 'fora', 0, 2, [])];
    localStorage.setItem('fc27_careers_v1', JSON.stringify(L));
  });
  await p.abrir(); await p.locator('.scard[data-open]').click();
  await p.menu('public');
  assert.equal(await p.locator('.kygb button').count(), 2);
  await p.locator('[data-est]').first().click();
  await p.locator('#esC').fill('1000'); await p.locator('#esC2').fill(''); await p.locator('#esO').click();
  await p.locator('#modal').waitFor({ state: 'hidden' });
  assert.match(await p.locator('.kygb em').innerText(), /1\.000/);
  await p.locator('.kygb button').first().click();
  await p.locator('.kys1', { hasText: 'dos lugares' }).waitFor();
  await p.menu('trips');
  await p.locator('.kym svg').waitFor();
  assert.match(await p.locator('.kyl').first().innerText(), /Rio de Janeiro[\s\S]*Porto Alegre|Porto Alegre[\s\S]*Rio de Janeiro/);
  await p.menu('kit');
  await p.locator('[data-spon=""]').click();
  await p.locator('#spN').fill('Marca <b>'); await p.locator('#spO').click();
  await p.locator('.ktb text', { hasText: 'MARCA <B>' }).waitFor();
  await p.locator('[data-kitig$="|p"]').click(); await p.locator('[data-kitig$="|ver"]').click();
  await p.locator('.iga .kta').first().waitFor();
  await p.menu('month');
  assert.match(await p.locator('.kyv').innerText(), /3 gols/);
  await p.locator('[data-mesig$="|p"]').click(); await p.locator('[data-mesig$="|ver"]').click();
  await p.locator('.igp', { hasText: 'CRAQUE DO MÊS' }).first().waitFor();
  assert.deepEqual(p.erros, []);
});

test('melhor em campo: o post do resultado já sai com o vencedor, e a escolha do treinador vale mais', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Santos', 2, 0);
  const ler = () => p.evaluate(() => { const x = igFeed().find(q => q.ty === 'res'); return { arte: igArts(x)[0], legenda: igCap(x) }; });
  const a = await ler();
  assert.match(a.legenda, /Melhor em campo: .+, com \d+% dos votos nos stories/); assert.match(a.arte, /Melhor em campo: /);
  assert.deepEqual(await ler(), a, 'não muda sozinho');
  await p.locator('[data-match]').first().click(); await p.locator('#mvE').click();
  const op = p.locator('#mfM option').nth(1), nome = await op.innerText();
  assert.match(await p.locator('#mfM option').first().innerText(), /torcida escolhe/);
  await p.locator('#mfM').selectOption(await op.getAttribute('value')); await p.locator('#mfS').click();
  await p.locator('#modal').waitFor({ state: 'hidden' });
  assert.ok((await ler()).legenda.includes('Melhor em campo: ' + nome + '\n'));
});

test('melhor em campo: jogo antigo fica sem o nome e quem vence conta para o craque do mês', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  const nome = await p.evaluate(() => {
    const L = JSON.parse(localStorage.getItem('fc27_careers_v1')), c = L[0], s = c.seasons[0].id, [a, b, x] = c.squad.filter(q => q.pos !== 'GOL'), y = c.start;
    const m = (id, d, gf, goals, o) => ({ id, season: s, comp: 'Brasileirão Série A', phase: 'Regular', round: 1, date: y + '-' + d, opp: 'Santos', venue: 'casa', gf, ga: 1, goals: goals.map(who => ({ who })), ...o });
    /* x não marcou, mas foi o escolhido no j2 */
    c.matches = [m('j1', '09-02', 1, [a.id]), m('j2', '09-09', 0, [], { motm: x.id, vt: { f: [a.id, b.id] } }), m('j3', '09-16', 1, [b.id]), m('j4', '10-03', 0, [])];
    localStorage.setItem('fc27_careers_v1', JSON.stringify(L)); return x.name;
  });
  await p.abrir(); await p.locator('.scard[data-open]').click();
  await p.menu('month');
  assert.match(await p.locator('.kyv').innerText(), /Melhor em campo em 1 jogo/); assert.ok((await p.locator('.kyv').innerText()).includes(nome));
  assert.equal(await p.evaluate(() => igFeed().filter(q => q.ty === 'res' && /Melhor em campo/.test(igCap(q))).length), 2, 'só o j2 e o último');
});

test('patrocínios: o orçamento vira 50/35/10/5, com três propostas por lugar, e a escolha fica gravada', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await p.menu('kit');
  assert.equal(await p.locator('[data-spk]').count(), 0, 'sem orçamento não há proposta');
  await p.locator('#kbIn').fill('10000001'); await p.locator('#kbIn').blur();
  await p.locator('[data-spk]').first().waitFor();
  const nomes = () => p.locator('.spo b').allInnerTexts(), lugar = l => p.locator('.spc').nth(['Peito', 'Manga', 'Costas'].indexOf(l));
  const n0 = await nomes();
  assert.equal(n0.length, 9); assert.equal(new Set(n0).size, 9, 'nenhuma empresa repetida');
  for (let i = 0; i < 12; i++) {
    const antes = await lugar('Peito').locator('.spo b').allInnerTexts();
    await lugar('Peito').locator('[data-spn]').click();
    const depois = await lugar('Peito').locator('.spo b').allInnerTexts();
    assert.equal(depois.length, 3); assert.notDeepEqual(depois, antes);
  }
  const master = await lugar('Peito').locator('.spo b').first().innerText();
  const manga = await lugar('Manga').locator('.spo b').allInnerTexts();
  await lugar('Peito').locator('[data-spk]').first().click();
  assert.deepEqual(await lugar('Manga').locator('.spo b').allInnerTexts(), manga, 'escolher o master não troca as propostas da manga');
  for (const l of ['Manga', 'Costas']) await lugar(l).locator('[data-spk]').first().click();
  assert.equal(await p.locator('[data-spk]').count(), 0);
  await p.locator(`.ktb [data-mk="${master}"] mask image`).first().waitFor({ state: 'attached' });
  await p.menu('ig'); await p.locator('.iga.ptr').first().waitFor();
  assert.equal(await p.locator('.iga.ptr').count(), 3, 'um post para cada patrocinador');
  await p.menu('kit');
  let k = await naConta(c, k => (k.spon || []).length === 3, 'três patrocinadores na conta');
  assert.deepEqual(k.spon.map(x => x.v).sort((a, b) => b - a), [3500000, 1000000, 500000]);
  await lugar('Manga').locator('[data-spt]').click(); await lugar('Manga').locator('[data-spk]').nth(1).click();
  await p.locator('#kbIn').fill('20000000'); await p.locator('#kbIn').blur();
  k = await naConta(c, k => k.spon.some(x => x.v === 7000000), 'valores acompanham o orçamento');
  assert.deepEqual(k.spon.map(x => x.v).sort((a, b) => b - a), [7000000, 2000000, 1000000]);
  assert.equal(k.seasons[0].budget, 20000000);
  await p.abrir(); await p.locator('.scard[data-open]').click(); await p.menu('kit');
  assert.equal(await p.locator('.spw').count(), 3);
});

test('incentivo: soma na verba do ano em todas as telas, sem mexer na divisão dos patrocínios', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await temporada(p, 'transfers');
  assert.equal(await p.locator('#bgIn').count(), 0, 'o orçamento começa recolhido');
  await p.locator('[data-bgo]').click();
  await p.locator('#bgIn').fill('10000000'); await p.locator('#bgIn').blur();
  await p.locator('.inc .btn').click();
  await p.locator('#icO').click();
  assert.equal(await p.locator('#modal').isVisible(), true, 'sem valor não salva');
  await p.locator('#icV').fill('2500000'); await p.locator('[data-icn]').first().click();
  const marca = await p.locator('#icN').inputValue();
  await p.locator('#icO').click(); await p.locator('#modal').waitFor({ state: 'hidden' });
  let k = await naConta(c, k => k.seasons[0].inc, 'incentivo na conta');
  assert.equal(k.seasons[0].inc[0].n, marca); assert.equal(k.seasons[0].inc[0].v, 2500000); assert.equal(k.seasons[0].budget, 10000000);
  assert.match(await p.locator('#app').innerText(), /Verba restante\s+Verba do ano: R\$ 70,9 mi US\$ 12,5 mi\s+R\$ 70,9 mi\s+US\$ 12,5 mi/);
  await p.locator('[data-bgo]').click(); assert.equal(await p.locator('#bgIn').count(), 0, 'toca de novo e recolhe');
  await p.menu('sim');
  assert.match(await p.locator('#app').textContent(), /Orçamento restante[^%]*12,5 mi/);
  await p.menu('kit');
  assert.match(await p.locator('.spd').innerText(), /Master 35%\s+R\$ 19,8 mi\s+US\$ 3,5 mi/);
  await p.locator('.inc [data-inc]').first().click(); await p.locator('#icX').click();
  await naConta(c, k => !k.seasons[0].inc, 'incentivo excluído na conta');
  assert.equal(await p.locator('.inc p').count(), 0);
});

test('aniversário: quem está no elenco ganha post no dia em que nasceu', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await temporada(p, 'results');
  await jogo(p, 'Santos', 1, 0);
  const ini = (await naConta(c, k => k.matches.length === 1, 'jogo na conta')).start, fim = `${ini}-12-20`;
  await p.locator('[data-act="addMatch"]').click();
  await p.locator('#mfC').selectOption('Brasileirão Série A'); await p.locator('#mfO').fill('Bahia'); await p.locator('#mfO').blur();
  await p.locator('#mfD').fill(fim); await p.locator('#mfGF').fill('1'); await p.locator('#mfGA').fill('0');
  await p.locator('#mfS').click(); await p.locator('#modal').waitFor({ state: 'hidden' });
  const k = await naConta(c, k => k.matches.length === 2, 'dois jogos na conta'), base = require('../base.json'), f = base.cols.indexOf('foto'), n = base.cols.indexOf('nasc');
  const dia = new Map(base.players.map(r => [r[f], new Date(r[n] * 864e5).toISOString().slice(5, 10)]));
  const de = k.matches.map(m => m.date).sort()[0].slice(5), certos = k.squad.filter(q => dia.has(q.foto) && dia.get(q.foto) >= de && dia.get(q.foto) <= '12-20').sort((a, b) => dia.get(b.foto).localeCompare(dia.get(a.foto))).slice(0, 5).map(q => q.name); /* os mais novos: o feed carrega aos poucos */
  assert.ok(certos.length > 0);
  await p.menu('ig'); await p.locator('.iga.anv').first().waitFor();
  const nomes = await p.locator('.iga.anv .eln b').allTextContents();
  assert.ok(nomes.length > 0); for (const x of certos) assert.ok(nomes.includes(x), 'faltou o post de ' + x);
});

test('aniversário: quem foi removido do elenco não ganha post depois', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await temporada(p, 'results');
  await jogo(p, 'Santos', 1, 0);
  const k0 = await naConta(c, k => k.matches.length === 1, 'jogo na conta'), nasc = nascimentos(), de = k0.matches[0].date.slice(5);
  const dia = q => (nasc[q.foto] || '').slice(5), fora = k0.squad.filter(q => dia(q) > de && dia(q) < '12-20').sort((a, b) => dia(b).localeCompare(dia(a)))[0]; /* o mais novo: o feed carrega aos poucos */
  await p.menu('squad'); await p.locator(`#app [data-player="${fora.id}"]`).first().click();
  await p.locator('#pfDel').click(); await p.locator('#modal [data-x="yes"]').click();
  await naConta(c, k => k.ex.some(q => q.id === fora.id && q.exd), 'removido na conta');
  await temporada(p, 'results'); await p.locator('[data-act="addMatch"]').click();
  await p.locator('#mfC').selectOption('Brasileirão Série A'); await p.locator('#mfO').fill('Bahia'); await p.locator('#mfO').blur();
  await p.locator('#mfD').fill(`${k0.start}-12-20`); await p.locator('#mfGF').fill('1'); await p.locator('#mfGA').fill('0');
  await p.locator('#mfS').click(); await p.locator('#modal').waitFor({ state: 'hidden' });
  await p.menu('ig'); await p.locator('.iga.anv').first().waitFor();
  assert.ok(!(await p.locator('.iga.anv .eln b').allTextContents()).includes(fora.name));
});

test('clássico: a vitória ganha a segunda imagem e o torcedor rival aparece nos comentários', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Athletico-PR', 2, 0);
  await p.menu('ig'); await p.locator('.jlg').first().click(); /* o perfil abre na grade */
  const post = p.locator('[data-igp]', { has: p.locator('.jlg') }).first();
  await post.waitFor();
  assert.equal(await post.locator('.jlg').textContent(), 'O clássico é nosso');
  assert.equal(await post.locator('.jz').count(), 1);
  await post.locator('[data-cm]').click();
  const rival = p.locator('.icu b').filter({ hasText: /athletico|furacao/ });
  await rival.first().waitFor();
  assert.ok(await rival.count() >= 2);
});

test('comentários: o adversário que ganhou vem zoar mesmo sem ser rival, e quem recebe resposta do treinador volta a falar', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Grêmio', 0, 2);
  await p.menu('ig'); await p.evaluate(() => { const x = igFeed().find(x => x.ty === 'res'); igSheet(x.id); });
  const com = p.locator('.icq');
  await com.first().waitFor();
  const dados = await p.evaluate(() => { const x = igFeed().find(x => x.ty === 'res'), T = igThr(x); return { rv: T.filter(c => c.rv).map(c => c.u), falas: T.flatMap(c => [c, ...c.r]).map(c => c.s), fã: T.find(c => c.k < 0 && !c.rv).u }; });
  assert.ok(dados.rv.length >= 1, 'torcedor adversário nos comentários');
  assert.ok(!dados.falas.some(s => /undefined|null|\{\w/.test(s)), 'nenhuma fala com lacuna');
  await p.locator(`[data-cr="${dados.fã}"]`).first().click();
  await p.locator('#icI').fill('A culpa foi minha, vou corrigir'); await p.locator('.icf .icg').click();
  const fio = com.filter({ hasText: 'A culpa foi minha' });
  await fio.locator('.icu b', { hasText: dados.fã }).nth(1).waitFor();
});

test('comentários: todo jogo tem alguém do outro time, poucos comentários e sempre os mesmos', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Grêmio', 2, 1); await jogo(p, 'Cruzeiro', 1, 1); await jogo(p, 'Bahia', 0, 1);
  await p.menu('ig');
  const r = await p.evaluate(() => {
    const F = igFeed(), J = F.filter(x => x.ty === 'res'), foto = () => JSON.stringify(J.map(x => igThr(x)));
    const novos = J.map(x => { const T = igThr(x); return { n: T.length, rv: T.filter(c => c.rv).length }; });
    return { novos, igual: foto() === foto() };
  });
  assert.equal(r.novos.length, 3);
  for (const x of r.novos) { assert.ok(x.rv >= 1, 'torcedor adversário'); assert.ok(x.n <= 14, 'quantidade ' + x.n); }
  assert.ok(r.igual, 'mesmo post, mesmos comentários');
});

test('post: chegada e despedida usam os modelos novos, e post com imagem própria não muda', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Grêmio', 2, 1);
  await p.menu('ig');
  const r = await p.evaluate(() => {
    const t = { id: 'tx', type: 'compra', name: 'Zé Teste', pos: 'ATA', club: 'Santos', date: '2027-01-10', season: '' };
    const B = { j: 12, g: 5, a: 0, cs: 0, T: [], up: [], mom: [], hat: [], ss: 1, lv: 1 };
    const novo = igArts({ id: 'tx', ty: 'new', t, date: t.date })[0], sai = igArts({ id: 'ty', ty: 'bye', t: { ...t, type: 'venda' }, B, date: t.date })[0];
    return { novo, sai };
  });
  assert.match(r.novo, /iga px nv/); assert.match(r.novo, /Bem-vindo/); assert.match(r.novo, /Contratado/);
  assert.match(r.sai, /iga px ob/); assert.match(r.sai, /Boa sorte no Santos/); assert.match(r.sai, /<b>5<\/b>Gols/); assert.doesNotMatch(r.sai, /Assist/);
});

test('post: colar uma imagem copiada troca a arte, e texto colado não', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await temporada(p, 'results'); await jogo(p, 'Grêmio', 2, 1);
  await p.menu('ig');
  await p.evaluate(() => { igMenu(igFeed().find(x => x.ty === 'res').id); });
  await p.click('[data-o="cola"]');
  const colar = tipo => p.evaluate(async tipo => {
    const d = new DataTransfer(), c = document.createElement('canvas'); c.width = 400; c.height = 500; c.getContext('2d').fillRect(0, 0, 400, 500);
    if (tipo === 'texto') d.setData('text/plain', 'oi'); else d.items.add(new File([await new Promise(r => c.toBlob(r))], 'arte.png', { type: 'image/png' }));
    document.querySelector('.igcb').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
  }, tipo);
  await colar('texto'); await p.waitForTimeout(500);
  assert.equal(await p.textContent('#mTitle'), 'Colar imagem');
  await colar('imagem');
  await p.click('[data-z="ok"]');
  await p.waitForSelector('.iga.igmy', { state: 'attached' });
});

test('jogador: colar uma foto copiada no cadastro, sem perder o que já foi digitado', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await p.evaluate(() => { window.__salvo = null; playerForm(null, x => { window.__salvo = x; }); });
  await p.fill('#pfN', 'Zé Teste'); await p.fill('#pfB', '2004-05-10');
  await p.click('[data-fc]');
  const colar = tipo => p.evaluate(async tipo => {
    const d = new DataTransfer(), c = document.createElement('canvas'); c.width = 400; c.height = 500; c.getContext('2d').fillRect(100, 100, 200, 300);
    if (tipo === 'texto') d.setData('text/plain', 'oi'); else d.items.add(new File([await new Promise(r => c.toBlob(r))], 'foto.png', { type: 'image/png' }));
    document.querySelector('[data-fq] .igcb').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
  }, tipo);
  await colar('texto'); await p.waitForTimeout(500);
  assert.equal(await p.locator('[data-fq] .igcb').count(), 1, 'texto não fecha o quadro');
  await colar('foto');
  await p.waitForSelector('[data-fv] img[src^="data:image/"]');
  assert.equal(await p.locator('[data-fq] .igcb').count(), 0);
  assert.equal(await p.inputValue('#pfN'), 'Zé Teste');
  await p.click('#pfS');
  const r = await p.evaluate(() => window.__salvo);
  assert.equal(r.name, 'Zé Teste'); assert.match(r.img, /^data:image\//);
  /* sem fundo: guarda também a versão boa, com cor, contorno e medidas da cabeça */
  assert.ok(r.imH);
  assert.equal(await p.evaluate(x => igFo(x).split('|').length, r), 3);
  assert.match(await p.evaluate(x => igFace(x, 50, 10, 10), r), /fig bst/);
});

test('contratação: a foto entra na transferência e o post de chegada já sai com ela', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  await p.evaluate(() => { transferForm(); transferForm.setPl({ name: 'Zé Novo', pos: 'ATA', ovr: 70, age: 22, club: 'Santos' }); });
  await p.setInputFiles('#tfFo [data-fi]', { name: 'ze.png', mimeType: 'image/png', buffer: Buffer.from(await p.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 400; c.height = 520; const g = c.getContext('2d'); g.fillStyle = '#a76';
    g.beginPath(); g.arc(200, 90, 80, 0, 7); g.fill(); g.fillRect(150, 150, 100, 80); g.fillRect(20, 230, 360, 290); return c.toDataURL().split(',')[1];
  }), 'base64') });
  await p.waitForSelector('#tfFo [data-fv] img[src^="data:image/"]');
  await p.click('#tfS');
  const a = await p.evaluate(() => { const f = igFeed().find(x => x.ty === 'new' && x.t.name === 'Zé Novo'); return f && igArts(f)[0]; });
  assert.match(a, /iga px nv/); assert.match(a, /fig bst/);
});

test('foto deixada na conta: o app põe no jogador uma vez, salva e tira da fila', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  const k = await naConta(c, k => k.squad && k.squad.length, 'carreira na conta'), j = k.squad[0], U = 'data/users/u_teste/';
  const f = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 520; c.getContext('2d').fillRect(100, 0, 200, 520); return foLer(await new Promise(r => c.toBlob(r))); });
  c.docs.set(U + 'igim_' + k.id + '_vtst', JSON.stringify({ img: f.hi }));
  c.docs.set(U + 'fila_' + k.id, JSON.stringify({ L: [{ pid: j.id, img: f.img, v: 'vtst' }] }));
  await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await naConta(c, k => k.squad.find(x => x.id === j.id).imH === 'vtst', 'foto no jogador');
  assert.match(await p.evaluate(async id => { const t = { id }; igFo(t); await new Promise(r => setTimeout(r, 600)); return igFo(t); }, j.id), /\|/);
  await espera(async () => { await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); return !c.docs.has(U + 'fila_' + k.id); }, 'fila vazia');
});

test('fotos do elenco: várias de uma vez, reconhecidas pela foto que já está salva', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  const r = await p.evaluate(async () => {
    const foto = (cor, w) => { const c = document.createElement('canvas'); c.width = w; c.height = w * 1.3; const g = c.getContext('2d'); g.scale(w / 400, w / 400); g.fillStyle = cor;
      g.beginPath(); g.arc(200, 90, 80, 0, 7); g.fill(); g.fillStyle = '#111'; g.fillRect(20, 230, 360, 290); return new Promise(ok => c.toBlob(ok)); };
    const cores = ['#e8b090', '#5a3a28', '#a87050'], J = [], F = [];
    for (const c of cores) { const o = await foLer(await foto(c, 180)); J.push({ p: { name: 'J' + c }, s: await foSig(o.img) }); }
    for (const c of [...cores].reverse().concat('#2040ff')) { const b = await foto(c, 900); F.push({ n: 'IMG.png', s: await foSig(URL.createObjectURL(b)) }); }
    return foPares(F, J);
  });
  assert.deepEqual(r, [2, 1, 0, null]);
});

test('objetivos: nascem com a temporada, dá para trocar até o primeiro jogo e o resultado marca sozinho', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  await p.menu('results'); await p.locator('#app [data-season=""]').click();
  await p.locator('[data-act="addSeason"]').click(); await p.locator('#tnX').click();
  await p.locator('.cchip input[value="Supercopa do Brasil"]').check({ force: true });
  await p.locator('#cmOk').click();
  const copa = p.locator('.obj', { hasText: 'Copa do Brasil' }).filter({ hasNotText: 'Supercopa' });
  await copa.locator('[data-objt]').click();
  await p.locator('.objo', { hasText: 'Ser campeão' }).click(); await p.locator('#obOk').click();
  await copa.filter({ hasText: 'Ser campeão da Copa do Brasil' }).waitFor();
  const k = await naConta(c, k => Object.values(k.goals || {})[0]?.c['Copa do Brasil'] >= 5, 'meta trocada na conta');
  assert.equal(Object.keys(k.goals)[0], k.seasons[1].id, 'a meta fica na temporada nova');
  /* tirar e trazer de volta */
  const n = await p.locator('.obj').count();
  await p.locator('[data-objt="Supercopa do Brasil"]').click(); await p.locator('#obX').click();
  await espera(async () => await p.locator('.obj').count() === n - 1, 'objetivo tirado');
  await p.locator('[data-obja="reset"]').click();
  await espera(async () => await p.locator('.obj').count() === n, 'objetivo de volta');
  /* primeiro jogo trava as metas */
  await temporada(p, 'results'); await jogo(p, 'Santos', 2, 1);
  await p.menu('dash'); await p.locator('.objk').click();
  await p.locator('.objb').waitFor();
  assert.equal(await p.locator('[data-objt]').count(), 0, 'depois do primeiro jogo não troca mais');
  /* excluir a temporada leva as metas junto */
  await temporada(p, 'results'); await p.locator('[data-act="delSeason"]').click();
  await p.locator('#modal button', { hasText: /Excluir|Confirmar|Sim/ }).last().click();
  await naConta(c, k => k.seasons.length === 1 && !Object.keys(k.goals || {}).length, 'metas apagadas com a temporada');
});

test('objetivos: a meta do estadual vem da força diante dos clubes que o disputam, e a gravada pela regra antiga é refeita', async () => {
  const meta = async (clube, est) => {
    const p = await novo(); await p.abrir(); await criar(p, clube);
    await p.evaluate(e => { const l = JSON.parse(localStorage.getItem('fc27_careers_v1')), c = l[0]; c.goals = { [c.seasons[0].id]: { c: { [e]: 2 } } }; localStorage.setItem('fc27_careers_v1', JSON.stringify(l)); }, est);
    await p.abrir(); if (await p.locator('[data-open]').count()) await p.locator('[data-open]').first().click();
    await p.menu('goals');
    return p.locator('#app').innerText();
  };
  assert.match(await meta('North', 'Campeonato Mineiro'), /Passar da fase de grupos do Campeonato Mineiro\s+Seu elenco é o \dº mais forte entre os 9 clubes/);
  assert.match(await meta('Cruzeiro', 'Campeonato Mineiro'), /Ser campeão do Campeonato Mineiro/);
});

test('objetivos: a Copa do Brasil não cobra semifinal de quem não é dos mais fortes, e a meta antiga só desce antes de a copa começar', async () => {
  const p = await novo(), C = 'Copa do Brasil';
  await p.abrir(); await criar(p);
  /* ganhou as duas últimas; a temporada atual tem a semifinal gravada pela regra antiga */
  const meta = async (jogou, q = 4) => {
    await p.evaluate(([C, jogou, q]) => {
      const L = JSON.parse(localStorage.getItem('fc27_careers_v1')), c = L[0], comps = ['Brasileirão Série A', C], a = c.seasons[0];
      c.squad.forEach(x => { x.ovr = 73; });
      c.seasons = [0, 1, 2].map(i => ({ ...a, id: 'z' + i, label: String(2027 + i), comps }));
      const m = (i, phase, gf, ga) => ({ id: 'c' + i + phase, season: 'z' + i, comp: C, phase, date: 2027 + i + '-11-10', opp: 'Santos', venue: 'casa', gf, ga, period: 'reg', goals: [] });
      c.matches = [m(0, 'Final', 1, 0), m(1, 'Final', 2, 0)].concat(jogou ? m(2, '1/64 Final', 2, 0) : []);
      c.goals = { z2: { c: { [C]: q }, e: 1 } };
      localStorage.setItem('fc27_careers_v1', JSON.stringify(L));
    }, [C, jogou, q]);
    await p.abrir(); await p.locator('.scard[data-open]').click(); await p.menu('goals');
    return p.locator('.obj', { hasText: C }).first().innerText();
  };
  assert.match(await meta(false), /Chegar às quartas da Copa do Brasil/);
  assert.match(await meta(false, 6), /Ser campeão da Copa do Brasil/, 'título escolhido fica');
  assert.match(await meta(true), /Chegar à semifinal da Copa do Brasil/, 'com a copa em andamento a meta não muda');
});

test('objetivos: passar do grupo da Libertadores vem da tabela, não do tempo até as oitavas', async () => {
  const p = await novo(), C = 'CONMEBOL Libertadores';
  await p.abrir(); await criar(p);
  /* seis jogos no grupo, tabela com o time em uma posição e um jogo da liga 50 dias depois */
  const grupo = async (outros, upd) => {
    await p.evaluate(([C, outros, upd]) => {
      const L = JSON.parse(localStorage.getItem('fc27_careers_v1')), c = L[0], s = c.seasons[0], y = c.start, T = ['Racing Club', 'Cusco FC', 'Audax Italiano'];
      s.comps = ['Brasileirão Série A', C]; c.goals = {};
      const m = (id, comp, phase, round, date, opp, gf, ga) => ({ id, season: s.id, comp, phase, round, date: y + '-' + date, opp, venue: 'casa', gf, ga, period: 'reg', goals: [] });
      c.matches = ['04-05', '04-19', '05-03', '05-17', '05-31', '06-10'].map((d, i) => m('g' + i, C, 'Fase de Grupos', i + 1, d, T[i % 3], i < 4 ? 2 : 0, 1)).concat(m('l1', 'Brasileirão Série A', 'Regular', 1, '07-30', 'Santos', 1, 0));
      c.tables = { [s.id]: { [C]: { teams: T, adj: Object.fromEntries(T.map((t, i) => [t, { pts: outros[i] }])), upd, updAt: y + '-06-10' } } };
      localStorage.setItem('fc27_careers_v1', JSON.stringify(L));
    }, [C, outros, upd]);
    await p.abrir(); await p.locator('.scard[data-open]').click(); await p.menu('goals');
    return p.locator('.obj', { hasText: 'Libertadores' }).innerText();
  };
  const passou = await grupo([20, 0, 0], 6);
  assert.match(passou, /2º do grupo, classificado para as oitavas/); assert.match(passou, /cumprido/i);
  const aberto = await grupo([20, 20, 0], 5);
  assert.match(aberto, /em jogo/i); assert.match(aberto, /Marque a Tabela/);
  const caiu = await grupo([20, 20, 20], 6);
  assert.match(caiu, /perdido/i); assert.match(caiu, /Caiu no grupo/);
  assert.match(await grupo([20, 20, 0], 6), /perdido/i, 'o 3º lugar desce para a Sul-Americana e sai da Libertadores');
});

test('nova temporada pelo Início: cancelar não muda nada, confirmar abre a virada e a idade segue o aniversário', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  await p.menu('dash');
  const antes = await naConta(c, k => k.squad.length, 'carreira na conta'), ini = +antes.start;
  const de = antes.seasons[0].label;
  assert.match(await p.locator('.hsea').innerText(), new RegExp('Temporada ' + de));
  await p.locator('[data-act="newSeason"]').click();
  await p.locator('#mBody [data-x="no"]').click();
  await p.locator('#modal').waitFor({ state: 'hidden' });
  assert.equal((await p.locator('.hsea b').innerText()), de, 'cancelar mantém a temporada');
  await p.locator('[data-act="newSeason"]').click();
  await p.locator('#mBody [data-x="yes"]').click();
  await p.locator('#tnX').click(); await p.locator('#cmOk').click();
  await p.locator('.obj').first().waitFor();
  const k = await naConta(c, k => k.seasons.length === 2, 'temporada nova na conta');
  const nasc = nascimentos();
  /* no primeiro dia da temporada nova, só conta quem já fez aniversário no ano */
  for (const j of k.squad) assert.equal(+j.age, ini + 1 - +nasc[j.foto].slice(0, 4) - (nasc[j.foto].slice(5) > (antes.fmt === 'ano' ? '01-01' : '07-01') ? 1 : 0), 'idade de ' + j.name);
  assert.deepEqual(k.seasons[1].aged, [], 'ninguém com data soma na virada');
  await p.menu('dash');
  assert.equal(await p.locator('.hsea b').innerText(), k.seasons[1].label);
});

test('idade: soma no aniversário, e jogador sem data continua somando na virada', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  const k0 = await naConta(c, k => k.squad.length, 'carreira na conta'), nasc = nascimentos(), ano = +k0.start;
  /* alguém que nasceu no meio do ano, com um jogo na véspera e outro no dia do aniversário */
  const j = k0.squad.find(x => /-(0[89]|1[01])-(0[2-9]|1\d|2[0-8])$/.test(nasc[x.foto])), md = nasc[j.foto].slice(5), faz = ano - +nasc[j.foto].slice(0, 4);
  const vespera = new Date(Date.parse(ano + '-' + md + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
  const comJogoEm = async d => {
    await p.evaluate(([d, semData]) => {
      const L = JSON.parse(localStorage.getItem('fc27_careers_v1')), c = L[0];
      c.matches = [{ id: 'jg', season: c.seasons[0].id, date: d, comp: 'Amistoso', opp: 'Bahia', home: true, gf: 1, ga: 0, period: 'reg', goals: [] }];
      if (!c.squad.some(x => x.id === semData)) c.squad.push({ id: semData, name: 'Sem Data', pos: 'MC', ovr: 60, pot: 60, age: 20, nat: 'Brasil', loan: '' });
      c.upd = Date.now() + 1000; localStorage.setItem('fc27_careers_v1', JSON.stringify(L));
    }, [d, 'semdata']);
    await p.abrir();
  };
  const idade = async id => { if (await p.locator('[data-open]').count()) await p.locator('[data-open]').first().click(); await p.menu('squad'); /* a tela pode se redesenhar quando a base chega: clica de novo se o cartão clicado já saiu dela */ await espera(async () => { if (!await p.locator('#pfA').isVisible()) await p.locator(`[data-player="${id}"]`).evaluate(b => b.click()); return p.locator('#pfA').isVisible(); }, 'cadastro aberto'); const v = +await p.locator('#pfA').inputValue(); await p.locator('#mClose').click(); return v; };
  await comJogoEm(vespera); assert.equal(await idade(j.id), faz - 1, 'na véspera');
  await comJogoEm(ano + '-' + md); assert.equal(await idade(j.id), faz, 'no dia');
  await p.abrir();
  assert.equal(await idade(j.id), faz, 'reabrir não soma de novo');
  await p.menu('dash'); await p.locator('[data-act="newSeason"]').click(); await p.locator('#mBody [data-x="yes"]').click();
  await p.locator('#tnX').click(); await p.locator('#cmOk').click();
  const k = await naConta(c, k => k.seasons.length === 2, 'temporada nova na conta');
  assert.equal(k.squad.find(x => x.id === 'semdata').age, 21);
  assert.deepEqual(k.seasons[1].aged, ['semdata']);
});

test('idade: a busca do Mercado mostra a idade na data da carreira', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  const k = await naConta(c, k => k.squad.length, 'carreira na conta'), nasc = nascimentos(), ini = k.fmt === 'ano' ? '-01-01' : '-07-01';
  const b = require('../base.json'), col = n => b.cols.indexOf(n), alvo = b.players.filter(r => r[col('foto')]).sort((x, y) => y[col('ovr')] - x[col('ovr')])[0];
  const anos = y => { const n = nasc[alvo[col('foto')]]; return y - +n.slice(0, 4) - (y + ini < y + n.slice(4) ? 1 : 0); };
  /* mesma carreira, oito temporadas depois */
  await p.evaluate(() => { const L = JSON.parse(localStorage.getItem('fc27_careers_v1')), c = L[0]; for (let i = 1; i < 9; i++) c.seasons.push({ id: 's' + i, label: String(+c.start + i) }); c.upd = Date.now() + 1000; localStorage.setItem('fc27_careers_v1', JSON.stringify(L)); });
  await p.abrir(); await p.locator('[data-open]').first().click(); await p.menu('market');
  await p.locator('[data-mk="pickBuy"]').first().click();
  await p.locator('#mBody input').first().fill(alvo[col('name')]);
  await p.locator('#mBody .li', { hasText: `${anos(+k.start + 8)} anos` }).first().waitFor();
});

test('criar jogador: pede a data de nascimento e calcula a idade', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  const { start } = await naConta(c, k => k.squad.length, 'carreira na conta');
  await p.menu('squad'); await p.locator('[data-act="newPlayer"]').click();
  await p.locator('#pfN').fill('Criado na Mão');
  await p.locator('#pfS').click();
  assert.ok(await p.locator('#modal').isVisible(), 'sem a data não guarda');
  await p.locator('#pfB').fill(`${start - 18}-01-01`);
  assert.equal(await p.locator('#pfA').inputValue(), '18');
  assert.ok(await p.locator('#pfA').isDisabled());
  await p.locator('#pfS').click();
  const k = await naConta(c, k => k.squad.some(x => x.name === 'Criado na Mão'), 'jogador na conta'), j = k.squad.find(x => x.name === 'Criado na Mão');
  assert.equal(j.nasc, `${start - 18}-01-01`); assert.equal(j.age, 18);
});

test('mural: informar o campeão e depois o vice do ano, sem repetir o time', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await p.menu('mural');
  await p.locator('[data-mc="Copa do Brasil"]').click();
  const ano = p.locator('.mct').first(), y = await ano.getAttribute('data-my');
  await ano.click();
  await p.locator('#mcL [data-ct="Fortaleza"]').click();
  /* com o campeão definido, a janela abre direto no vice */
  await ano.click();
  await p.locator('[data-vi="1"].on').waitFor();
  await p.locator('#mcL [data-ct="Fortaleza"]').click();
  assert.equal(await p.locator('#modal').isVisible(), true, 'o campeão não pode ser vice');
  await p.locator('#mcL [data-ct="Santos"]').click();
  await ano.locator('.vc', { hasText: 'Santos' }).waitFor();
  await naConta(c, k => k.champs?.['Copa do Brasil']?.[y] === 'Fortaleza' && k.vices?.['Copa do Brasil']?.[y] === 'Santos', 'campeão e vice na conta');
});

test('números antes de chegar: vão para a ficha e os posts, e não contam para o clube', async () => {
  const c = conta(), p = await novo(c);
  await porDentro(p);
  await p.abrir(); await criar(p); await naConta(c, () => 1, 'carreira na conta');
  await temporada(p, 'transfers');
  await p.locator('[data-act="addTransfer"]').click();
  await p.locator('#anD summary').click();
  for (const [k, v] of Object.entries({ anaj: 34, anag: 12, anaa: 5, anbj: 10, anbg: 4 })) await p.locator('#' + k).fill(String(v));
  /* escolher o jogador reabre o formulário: o que já foi digitado fica */
  await p.locator('#tfPick').click(); await p.locator('#o1').click();
  await p.locator('#pkQ').fill('Santos');
  await p.locator('#pkL [data-pk]').filter({ has: p.locator('.pos', { hasText: /ATA|PE|PD/ }) }).first().click();
  assert.equal(await p.locator('#anaj').inputValue(), '34');
  await p.locator('#tfS').click();
  const k = await naConta(c, k => k.transfers.length === 1, 'transferência na conta'), t = k.transfers[0], j = k.squad.find(x => x.id === t.pid), sid = k.seasons[0].id;
  assert.deepEqual(j.prv[sid], { a: { a: 5, g: 12, j: 34 }, b: { g: 4, j: 10 } });
  assert.deepEqual(k.stats[sid] || [], [], 'nada entra nas estatísticas do clube');
  const r = await p.dentro(pid => { const q = igFeed().find(x => x.ty === 'new' && x.t.pid === pid); return { cap: igCap(q), n: igArts0(q).length, clube: (f => { const a = f(), v = P(pid).prv; delete P(pid).prv; const b = f(); P(pid).prv = v; return [a, b]; })(() => JSON.stringify([careerTotals(), achievements(pid, P(pid).name, cur.seasons[0].id)])), mar: antMar({ k: 'gs', n: 10, s: cur.seasons[0] }, pid) }; }, t.pid);
  assert.match(r.cap, /Na temporada passada foram 34 jogos, 12 gols e 5 assistências pel[oa] /);
  assert.match(r.cap, /Nesta, ele já soma 10 jogos e 4 gols\./);
  assert.match(r.mar, /Com os 4 gols .* já soma 14 no ano/);
  assert.equal(r.n, 3); assert.equal(r.clube[0], r.clube[1], 'totais e marcos do clube são os mesmos com e sem os números');
  /* na ficha: aparece, dá para corrigir e apagar */
  await p.dentro(pid => playerCard(pid), t.pid);
  assert.match(await p.locator('#mBody').innerText(), /não conta para o clube/);
  await p.locator('[data-ane]').click();
  for (const x of ['anaj', 'anag', 'anaa', 'anbj', 'anbg']) await p.locator('#' + x).fill('');
  await p.locator('#anOk').click();
  await naConta(c, k => !k.squad.find(x => x.id === t.pid).prv, 'números apagados');
  assert.doesNotMatch(await p.dentro(pid => igCap(igFeed().find(x => x.ty === 'new' && x.t.pid === pid)), t.pid), /📊|undefined|NaN/);
});

test('números antes de chegar: são opcionais e quem já estava no elenco também pode ter', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  const id = (await naConta(c, k => k.squad.length, 'carreira na conta')).squad[0].id;
  await p.evaluate(id => playerCard(id), id);
  await p.locator('[data-ane]').click(); await p.locator('#anaj').fill('21'); await p.locator('#anOk').click();
  const k = await naConta(c, k => k.squad.find(x => x.id === id).prv, 'números na conta');
  assert.deepEqual(k.squad.find(x => x.id === id).prv, { [k.seasons[0].id]: { a: { j: 21 } } });
  assert.match(await p.locator('#mBody').innerText(), /Antes de chegar/i);
});

/* ---------- Pré-contrato ---------- */
const preContrato = async (p, tipo, { busca, idx = 0, clube, valor, salario, anos }) => {
  await p.locator('[data-act="addTransfer"]').click();
  await p.locator('#tfT').selectOption(tipo);
  await p.locator('#tfPick').click();
  if (tipo === 'pre_in') { await p.locator('#o1').click(); await p.locator('#pkQ').fill(busca); await p.locator('#pkL [data-pk]').nth(idx).click(); }
  else await p.locator('#mBody [data-i]').nth(idx).click();
  if (clube) { await p.locator('#tfC').fill(clube); await p.locator('#tfC').blur(); }
  if (valor) await p.locator('#tfF').fill(String(valor));
  if (salario) await p.locator('#tfW').fill(String(salario));
  if (anos) await p.locator('#tfY').fill(String(anos));
  await p.locator('#tfS').click();
  await p.locator('#modal').waitFor({ state: 'hidden' });
};

test('pré-contrato: ninguém muda de time até a virada, aí vale sozinho, e excluir a temporada volta tudo', async () => {
  const c = conta(), p = await novo(c);
  await porDentro(p);
  await p.abrir(); await criar(p);
  await temporada(p, 'transfers');
  const n0 = (await naConta(c, k => k.squad.length, 'carreira na conta')).squad.length;
  await preContrato(p, 'pre_out', { idx: 3, clube: 'Santos' });
  await preContrato(p, 'pre_out', { idx: 5, clube: 'Bahia', valor: 2000000 });
  await preContrato(p, 'pre_in', { busca: 'Santos', salario: 9000, anos: 3 });
  await preContrato(p, 'pre_in', { busca: 'Bahia', valor: 1000000, anos: 2 });
  let k = await naConta(c, k => (k.pre || []).length === 4, 'pré-contratos na conta');
  assert.equal(k.squad.length, n0); assert.equal(k.transfers.length, 0);
  const [s1, s2, e1, e2] = k.pre;
  assert.equal(await p.locator('[data-prego]').count(), 4);
  /* o mesmo jogador não entra duas vezes */
  await p.locator('[data-act="addTransfer"]').click(); await p.locator('#tfT').selectOption('pre_in');
  await p.locator('#tfPick').click(); await p.locator('#o1').click(); await p.locator('#pkQ').fill('Santos'); await p.locator('#pkL [data-pk]').first().click();
  await p.locator('#tfS').click(); assert.equal(await p.locator('#modal').isVisible(), true); await p.locator('#mClose').click();
  await p.menu('squad'); assert.equal(await p.locator('.pcard', { hasText: 'Pré-contrato' }).count(), 2);
  const pl = await p.dentro(() => { const R = planRows(), a = R.flatMap(r => r.L.filter(p => p.preIn).map(p => [planIn(p, 0), planIn(p, 1)])), o = cur.squad.filter(q => preOut(q.id)).map(q => [planIn(q, 0), planIn(q, 1)]); planList(); return { a, o }; });
  assert.deepEqual(pl, { a: [[false, true], [false, true]], o: [[true, false], [true, false]] });
  await p.menu('plan'); await p.locator(`button.plr[data-pl="${await p.dentro(x => fpos(x), e1.pos)}"]`).click();
  assert.match(await p.locator('#app').innerText(), /pré-contrato, chega em/);

  /* virada: pular a conferência não impede de valer */
  await p.menu('dash'); await p.locator('[data-act="newSeason"]').click();
  assert.match(await p.locator('#mBody').innerText(), /4 pré-contratos passam a valer/);
  await p.locator('#mBody [data-x="yes"]').click();
  assert.match(await p.locator('#mBody').innerText(), /Pré-contratos que passaram a valer/);
  await p.locator('#tnX').click(); await p.locator('#cmOk').click();
  k = await naConta(c, k => k.seasons.length === 2 && k.transfers.length === 4, 'virada na conta');
  assert.equal(k.squad.length, n0); assert.ok(!(k.pre || []).length);
  const [y1, y2] = k.seasons.map(s => s.id), t = x => k.transfers.find(t => t.pre.id === x.id), j = x => k.squad.find(q => q.id === t(x).pid);
  assert.deepEqual([s1, s2, e1, e2].map(x => [t(x).type, t(x).season === y1 ? 1 : 2, t(x).fee]), [['fim', 1, 0], ['venda', 2, 2000000], ['livre', 2, 0], ['compra', 2, 1000000]]);
  assert.ok(![s1, s2].some(x => k.squad.some(q => q.id === x.pid)) && [s1, s2].every(x => k.ex.some(q => q.id === x.pid)));
  assert.equal(+j(e1).contract, await p.dentro(() => ctEndY()) + 2); assert.equal(j(e1).wage, 9000);
  const cap = await p.dentro(ids => ids.map(id => igCap(igFeed().find(q => q.ty === 'new' && q.t.pid === id))), [t(e1).pid, t(e2).pid]);
  assert.ok(cap.every(x => !/livre no mercado|undefined|NaN/i.test(x)), cap.join('\n'));
  await p.dentro(id => trHist(id), t(e1).pid); assert.match(await p.locator('#mBody').innerText(), /Pré-contrato[\s\S]*Veio do Santos/); await p.locator('#thOk').click();

  /* excluir a temporada nova: volta a ficar pendente */
  await temporada(p, 'transfers'); await p.locator('[data-act="delSeason"]').click(); await p.locator('#mBody [data-x="yes"]').click();
  k = await naConta(c, k => k.seasons.length === 1, 'temporada excluída');
  assert.equal(k.transfers.length, 0); assert.equal(k.squad.length, n0);
  assert.deepEqual(k.pre.map(x => x.id).sort(), [s1, s2, e1, e2].map(x => x.id).sort());
  assert.ok([s1, s2].every(x => k.squad.some(q => q.id === x.pid)));
});

test('pré-contrato: cancelar, adiantar a chegada e ficar com quem está emprestado', async () => {
  const c = conta(), p = await novo(c);
  await porDentro(p);
  await p.abrir(); await criar(p);
  await temporada(p, 'transfers');
  await preContrato(p, 'pre_out', { idx: 2, clube: 'Santos' });
  await p.locator('[data-predel]').click(); await p.locator('#mBody [data-x="yes"]').click();
  await naConta(c, k => k.pre && !k.pre.length, 'cancelado');
  /* emprestado ao clube assina para ficar */
  const n0 = await p.dentro(() => { const b = BP.find(q => q.club === 'Santos'), t = { id: 'emp', season: cur.seasons[0].id, type: 'emp_in', date: gameDate(), club: 'Santos', fee: 0, wage: 0, name: b.name, foto: b.foto, pos: b.pos, ovr: b.ovr, age: b.age, pid: null }; applyTransfer(t, { ...b, id: undefined }); cur.transfers.push(t); save(); render(); return cur.squad.length; });
  const nome = await p.dentro(() => cur.transfers[0].name);
  await preContrato(p, 'pre_in', { busca: nome, anos: 4 });
  await preContrato(p, 'pre_in', { busca: 'Bahia', anos: 1 });
  let k = await naConta(c, k => (k.pre || []).length === 2, 'dois acordos');
  assert.equal(k.pre[0].pid, k.transfers[0].pid);
  await p.locator('.tcard', { hasText: k.pre[1].name }).locator('[data-prego]').click(); await p.locator('#mBody [data-x="yes"]').click();
  k = await naConta(c, k => k.squad.length === n0 + 1, 'chegou antes'); assert.equal(k.pre.length, 1); assert.equal(k.transfers[1].season, k.seasons[0].id);
  await p.menu('dash'); await p.locator('[data-act="newSeason"]').click(); await p.locator('#mBody [data-x="yes"]').click();
  await p.locator('#tnX').click(); await p.locator('#cmOk').click();
  k = await naConta(c, k => k.seasons.length === 2 && k.transfers.length === 3, 'virada');
  assert.equal(k.squad.length, n0 + 1, 'não duplica'); const j = k.squad.find(q => q.id === k.transfers[0].pid);
  assert.equal(j.loan, ''); assert.equal(+j.contract, await p.dentro(() => ctEndY()) + 3);
});

test('estadual: só o do estado do clube aparece nas competições, no Simulador, no resultado, nas taças e no mural', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p, 'North'); await temporada(p, 'results');
  await p.locator('[data-act="addMatch"]').click();
  assert.deepEqual((await p.locator('#mfC option').allTextContents()).filter(x => x.startsWith('Campeonato')), ['Campeonato Mineiro']);
  await p.locator('#mfC').selectOption('Campeonato Mineiro');
  assert.equal(await p.locator('#mfF').inputValue(), 'Fase de Grupos');
  await p.locator('#mfO').fill('Cruzeiro'); await p.locator('#mfO').blur();
  await p.locator('#mfGF').fill('1'); await p.locator('#mfS').click();
  await p.locator('#modal').waitFor({ state: 'hidden' });
  /* o primeiro jogo não tira as outras competições da temporada */
  await p.locator('[data-act="addMatch"]').click();
  assert.deepEqual(await p.locator('#mfC option').allTextContents(), ['Brasileirão Série D', 'Copa do Brasil', 'Campeonato Mineiro', 'Amistoso']);
  await p.locator('#mfCE').click();
  const est = p.locator('.cchip input[value^="Campeonato"]');
  await est.first().waitFor();
  assert.deepEqual(await est.evaluateAll(l => l.map(i => [i.value, i.checked])), [['Campeonato Mineiro', true]]);
  await p.locator('#cmOk').click();
  await naConta(c, k => k.seasons[0].comps?.includes('Campeonato Mineiro'), 'Mineiro nas competições da temporada');
  await p.abrir(); if (await p.locator('[data-open]').count()) await p.locator('[data-open]').first().click();
  await p.menu('sim');
  assert.equal(await p.locator('[data-simc="Campeonato Mineiro"]').isChecked(), true);
  await p.menu('trophies'); await p.locator('[data-act="addTrophy"]').click();
  assert.deepEqual((await p.locator('#atC option').allTextContents()).filter(x => /^Campeonato (Mineiro|Paulista|Carioca|Paraense)$/.test(x)), ['Campeonato Mineiro']);
  await p.abrir(); if (await p.locator('[data-open]').count()) await p.locator('[data-open]').first().click();
  await p.menu('mural');
  assert.deepEqual(await p.locator('[data-mc^="Campeonato"]').evaluateAll(l => l.map(b => b.dataset.mc)), ['Campeonato Mineiro']);
  await p.locator('[data-mc="Campeonato Mineiro"]').click();
  await p.locator('.mct[data-my="2025"]', { hasText: 'Atlético-MG' }).waitFor();
  await p.locator('[data-mv="sc"]').click();
  await p.locator('.ms[data-ms="2025"]', { hasText: 'Hulk' }).waitFor();
});

test('estadual: carreira de outro estado e estadual sem campeões antigos abrem sem erro', async () => {
  const p = await novo();
  await p.abrir(); await criar(p, 'Amazonas'); await p.menu('mural');
  await p.locator('[data-mc="Campeonato Amazonense"]').click();
  await p.locator('.mct').first().waitFor();
  await p.locator('[data-mv="sc"]').click();
  await p.locator('.ms').first().waitFor();
  assert.equal(await p.locator('[data-mc="Campeonato Mineiro"]').count(), 0);
});

test('escalação: a vaga vazia usa a faixa do Simulador pela importância e leva até ele', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  /* as faixas que o Simulador mostra */
  await p.menu('sim'); await p.locator('#simPos').selectOption('LD');
  const faixa = async r => (await p.locator(`[data-act="ovPick"][data-r="${r}"] > b`).innerText()).replace(' a ', '–');
  const rot = await faixa('rot');
  await p.menu('lineup');
  await p.locator('[data-bslot="0"]').click();
  await p.locator('.bwf summary').click();
  await p.locator('#bwP').selectOption('LD');
  await p.locator('[data-bwr="rot"]').click();
  assert.equal(`${await p.locator('#bwA').inputValue()}–${await p.locator('#bwZ').inputValue()}`, rot);
  await p.locator('#bwS').click();
  assert.match(await p.locator('[data-bslot="0"]').innerText(), new RegExp(`Rotação[\\s\\S]*${rot}`));
  await naConta(c, k => k.lineup.want?.[0]?.r === 'rot' && !k.lineup.want[0].min, 'vaga do banco na conta, sem faixa fixa');
  /* no campo a posição já é a do lugar, e o OVR digitado vale mais que o do Simulador */
  await p.locator('.pitch [data-slot="1"]').click();
  await p.locator('.bwf summary').click();
  await p.locator('[data-bwr="tit"]').click();
  await p.locator('#bwA').fill('60'); await p.locator('#bwZ').fill('62');
  await p.locator('#bwS').click();
  assert.equal((await p.locator('.pitch [data-slot="1"] .nm').innerText()).trim(), '60–62');
  await p.locator('.bneed', { hasText: 'Faltam 2 jogadores' }).waitFor();
  /* a lista abre o Simulador pronto */
  await p.locator('.bneed button', { hasText: 'Rotação' }).click();
  assert.equal(await p.locator('#simPos').inputValue(), 'LD');
  assert.equal(`${await p.locator('#ovMin').inputValue()}–${await p.locator('#ovMax').inputValue()}`, rot);
  /* a faixa acompanha o Simulador; a digitada à mão não muda */
  await p.locator('#simTier').selectOption('gigante');
  await p.locator('#simPos').selectOption('LD');
  const novaFaixa = await faixa('rot');
  assert.notEqual(novaFaixa, rot);
  await p.menu('lineup');
  assert.ok((await p.locator('[data-bslot="0"]').innerText()).includes(novaFaixa));
  assert.equal((await p.locator('.pitch [data-slot="1"] .nm').innerText()).trim(), '60–62');
  /* esvaziar um lugar do campo não espalha o jogador pelas vagas vazias do banco */
  await p.menu('lineup'); await p.locator('[data-act="autoXI"]').click();
  await p.locator('.pitch [data-slot="2"]').click(); await p.locator('#mBody [data-p=""]').click();
  assert.equal(await p.locator('[data-bslot] .ovr:not(.bwr)').count(), 0);
  await p.locator('[data-act="clearXI"]').click();
  /* tirar a marcação */
  await p.locator('.pitch [data-slot="1"]').click(); await p.locator('#bwX').click();
  await p.locator('.bneed', { hasText: 'Falta 1 jogador' }).waitFor();
});

/* ---------- Sócio-torcedor ---------- */
test('sócio-torcedor: sobe com vitória, cai na má fase e o número inicial pode ser editado', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p);
  const soc = async () => { await p.menu('public'); return +(await p.locator('.soc .kyn').innerText()).replace(/\D/g, ''); };
  await temporada(p, 'results'); await jogo(p, 'Santos', 2, 0);
  const a = await soc();
  assert.ok(a > 35000, 'o Coritiba parte de 35.000 sócios e a vitória soma');
  await temporada(p, 'results');
  for (const t of ['Grêmio', 'Bahia', 'Vitória']) await jogo(p, t, 0, 1);
  const b = await soc();
  assert.ok(b < a);
  await p.locator('.soc').click();
  await p.locator('.kyl .li', { hasText: 'Má fase' }).first().waitFor();
  /* a soma dos motivos fecha com a diferença da temporada */
  const v = await p.locator('.kyl').first().locator('.kyn').allInnerTexts();
  assert.equal(v.reduce((s, x) => s + (x.startsWith('−') ? -1 : 1) * +x.replace(/\D/g, ''), 0), b - 35000);
  await p.locator('[data-soc]').click();
  await p.locator('#soN').fill('10000'); await p.locator('#soO').click();
  await p.locator('.note', { hasText: '10.000' }).waitFor();
  await naConta(c, k => k.soc === 10000, 'número inicial na conta');
});

test('moeda: digita em dólar, mostra em reais com o dólar pequeno, e a cotação não mexe no que está salvo', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await temporada(p, 'transfers');
  await p.locator('[data-bgo]').click();
  await p.locator('#bgIn').fill('10000000');
  assert.equal(await p.locator('#bgIn + .fxh').innerText(), 'R$ 56,7 mi US$ 10 mi', 'converte enquanto digita');
  await p.locator('#bgIn').blur();
  assert.equal(await p.locator('.bgh .kyn .us').innerText(), 'US$ 10 mi');
  await p.locator('[data-fx]').click(); await p.locator('#fxV').fill('abc'); await p.locator('#fxO').click();
  assert.equal(await p.locator('#modal').isVisible(), true, 'cotação inválida não salva');
  await p.locator('#fxV').fill('6,00'); await p.locator('#fxO').click(); await p.locator('#modal').waitFor({ state: 'hidden' });
  const k = await naConta(c, k => k.fx === 6, 'cotação na conta');
  assert.equal(k.seasons[0].budget, 10000000, 'o valor guardado segue em dólar');
  assert.match(await p.locator('.bgh .kyn').innerText(), /R\$ 60 mi\s+US\$ 10 mi/);
  await p.locator('[data-fx]').click(); await p.locator('#fxX').click();
  await naConta(c, k => !('fx' in k), 'volta à cotação original');
});

test('história: três sorteadas, sem repetir até ver as seis, e fica guardada na carreira', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir();
  await p.locator('[data-go="new"]').click(); await p.locator('#nQ').fill('Guarani');
  await p.locator('[data-club="Guarani"]').click();
  await p.locator('#stBox .objo.on', { hasText: 'Com uma história' }).waitFor();
  await p.locator('[data-act="create"]').click();
  const vistas = () => p.locator('.stk').evaluateAll(L => L.map(x => +x.dataset.sti));
  await p.locator('.stk').first().waitFor();
  const a = await vistas(); await p.locator('[data-stb="d"]').click(); const b = await vistas();
  assert.deepEqual([...a, ...b].sort(), [0, 1, 2, 3, 4, 5]);
  await p.locator('.stk').first().click();
  assert.equal(await p.locator('.objl .obj').count(), 8);
  const t = await p.locator('.objb h1').innerText();
  await p.locator('[data-stb="go"]').click(); await p.locator('#navB button').first().waitFor();
  await p.locator('.objk[data-nav="story"]', { hasText: t }).waitFor();
  // no Início, história e objetivos são dois quadrados lado a lado
  const [q1, q2] = await p.locator('.objq .objk').evaluateAll(L => L.map(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, vaza: e.scrollHeight > e.clientHeight + 1 }; }));
  assert.ok(q2.x > q1.x && q1.y === q2.y && Math.abs(q1.w - q2.w) < 1 && q1.h >= q1.w - 1 && !q1.vaza && !q2.vaza);
  const k = await naConta(c, k => k.story && k.story.t === t, 'história na conta');
  assert.equal(k.story.c.length, 8);
  await p.menu('story');
  assert.equal(await p.locator('.obj.stf').count(), 7, 'só o primeiro capítulo aberto');
  await p.locator('[data-stm="0"]').click(); await p.locator('#mBody [data-x="yes"]').click();
  await p.locator('.obj', { hasText: 'marcado por você' }).waitFor();
  await naConta(c, k => k.story.man && k.story.man[0] === k.seasons[0].id, 'marcação na conta');
  await p.locator('[data-stm="0"]', { hasText: 'Desfazer' }).click();
  await naConta(c, k => !k.story.man[0], 'marcação desfeita');
});

test('história: do zero cria direto e o clube sem história avisa', async () => {
  const p = await novo();
  await p.abrir();
  await p.locator('[data-go="new"]').click(); await p.locator('#nQ').fill('Guarani');
  await p.locator('[data-club="Guarani"]').click(); await p.locator('[data-stw="0"]').click();
  await p.locator('[data-act="create"]', { hasText: 'Criar carreira' }).click();
  await p.locator('#navB button').first().waitFor();
  assert.equal(await p.locator('.objq').count(), 0); assert.equal(await p.locator('[data-nav="story"]').count(), 0);
  assert.equal((await p.local()).story, undefined);
  const q = await novo(); await q.abrir();
  await q.locator('[data-go="new"]').click(); await q.locator('#nQ').fill('Remo'); await q.locator('[data-club="Remo"]').click();
  await q.locator('#stBox', { hasText: 'Ainda não há histórias' }).waitFor();
  assert.equal(await q.locator('[data-stw="1"]').isDisabled(), true);
});

test('história: confere os capítulos pelos lançamentos e fecha depois da oitava temporada', async () => {
  const p = await novo();
  await p.abrir(); await criar(p);
  /* uma carreira pronta, com um capítulo de cada tipo de conferência */
  const monta = (caps, n) => p.evaluate(([caps, n]) => {
    const L = JSON.parse(localStorage.getItem('fc27_careers_v1')), c = L[0], s0 = c.seasons[0].id, A = 'Brasileirão Série A';
    c.seasons = Array.from({ length: n }, (_, i) => ({ id: i ? 's' + i : s0, label: String(2026 + i), comps: [A, 'Copa do Brasil', 'CONMEBOL Libertadores'] }));
    const g = c.squad.filter(x => x.pos === 'ATA')[0]; g.nasc = '2007-01-10'; g.ovrs = { [s0]: 60, s1: 66 };
    c.matches = []; const m = (s, comp, opp, venue, gf, ga, x) => c.matches.push({ id: 'm' + c.matches.length, season: s, comp, opp, venue, gf, ga, date: '2026-05-10', phase: '', goals: Array.from({ length: gf }, () => ({ who: g.id })), ...x });
    m(s0, A, 'Flamengo', 'casa', 3, 0); m(s0, A, 'Flamengo', 'fora', 2, 1); m(s0, 'CONMEBOL Libertadores', 'River Plate', 'fora', 1, 0, { phase: 'Fase de Grupos' }); m(s0, 'Amistoso', 'Santos', 'casa', 4, 0);
    c.stats = { [s0]: [{ pid: g.id, name: g.name, j: 12 }] };
    c.transfers = [{ id: 't1', season: s0, type: 'venda', name: 'Garoto', age: 20, fee: 900000, date: '2026-07-01', club: 'Santos', wage: 0, yrs: null, inst: 'vista', note: '', swap: null, foto: '', pos: 'ATA', ovr: 62 }];
    c.trophies = c.trophies.filter(t => t.src === 'historico'); c.trophies.push({ id: 'x1', comp: 'Copa do Brasil', year: '2026', src: 'carreira' });
    c.story = { t: 'Teste', d: 'Difícil', g: 'g', h: 'h', r: 'r', v: 'v', c: caps.map((k, i) => ['Capítulo ' + i, '', k]) };
    c.upd = Date.now(); localStorage.setItem('fc27_careers_v1', JSON.stringify(L)); return g.name;
  }, [caps, n]);
  const estado = async () => { await p.abrir(); await p.locator('[data-open]').first().click(); await p.menu('story'); return p.locator('.obj .objs').evaluateAll(L => L.map(x => x.classList[1]).join('')); };
  const nome = await monta([], 1);
  const sim = [['venc', 'Flamengo|Santos', 2], ['arg'], ['fora'], ['joga', 'CONMEBOL Libertadores'], ['gol', nome, 10], ['tit', 'Copa do Brasil'], ['jov', 1, 10], ['casa', 1]];
  /* todos abertos: a história repetida em cada posição seria fechada, então conta desde a primeira temporada */
  for (let i = 0; i < sim.length; i++) { await monta([sim[i], ...Array(7).fill(['tits', 99])], 1); assert.equal((await estado())[0], 'w', JSON.stringify(sim[i])); }
  const nao = [['venc', 'Santos', 1], ['venc', 'Flamengo', 3], ['gol', nome, 11], ['tit', 'CONMEBOL Libertadores'], ['jov', 1, 13], ['casa', 2], ['lucro'], ['cam', 'A']];
  for (const k of nao) { await monta([k, ...Array(7).fill(['tits', 99])], 1); assert.equal((await estado())[0], 'a', JSON.stringify(k)); }
  /* com a temporada encerrada, o lucro e o artilheiro contam; a venda vale na hora */
  for (const k of [['lucro'], ['art', 21], ['vende', 21, 1], ['evo', 5]]) { await monta([k, ...Array(7).fill(['tits', 99])], 2); assert.equal((await estado()).slice(0, 2), 'wa', JSON.stringify(k)); }
  /* nove temporadas: o que não aconteceu está perdido, e um capítulo não vale antes de abrir */
  await monta([['arg'], ['arg'], ...Array(6).fill(['tits', 99])], 9);
  assert.equal(await estado(), 'wlllllll');
  await p.locator('.objb', { hasText: 'Não era para ser' }).waitFor();
  /* carreira finalizada antes da hora: a história fecha junto e aparece no resumo */
  await monta([['arg'], ...Array(7).fill(['tits', 99])], 2);
  await p.evaluate(() => { const L = JSON.parse(localStorage.getItem('fc27_careers_v1')); L[0].fim = { at: Date.now() }; localStorage.setItem('fc27_careers_v1', JSON.stringify(L)); });
  assert.equal(await estado(), 'wlllllll');
  await p.locator('#navB button', { hasText: 'Início' }).click(); assert.equal(await p.locator('.objk').count(), 0);
  await p.locator('#navB button', { hasText: 'Clube' }).click(); await p.locator('.objk[data-nav="story"]').waitFor();
  await p.locator('#app [data-nav="fim"]').first().click(); await p.locator('#app', { hasText: '1 de 8 capítulos cumprido' }).waitFor();
});

test('história do North: o capítulo que ficou para trás vira o degrau seguinte, e quem está no prazo segue igual', async () => {
  const p = await novo(), H = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../historias.json'), 'utf8')).clubes['132902'].h.find(h => h.t === 'A cadeira de Michel Salgado');
  await p.abrir(); await criar(p, 'North');
  /* divs: a divisão de cada temporada, a partir de 2027 */
  const caps = async (divs, viva = true) => {
    await p.evaluate(([H, divs]) => {
      const L = JSON.parse(localStorage.getItem('fc27_careers_v1')), c = L[0], s0 = c.seasons[0].id;
      c.seasons = divs.map((k, i) => ({ id: i ? 's' + i : s0, label: String(2027 + i), comps: ['Brasileirão Série ' + k, 'Copa do Brasil', 'Campeonato Mineiro'] }));
      c.matches = []; c.story = H; c.upd = Date.now(); localStorage.setItem('fc27_careers_v1', JSON.stringify(L));
    }, [{ ...H, k: viva ? 132902 : 1 }, [...divs]]);
    await p.abrir(); await p.locator('[data-open]').first().click(); await p.menu('story');
    return p.locator('.objl .obj .sp > b').allInnerTexts();
  };
  const escrita = H.c.map(c => c[0]);
  assert.deepEqual(await caps('D'), escrita, 'no começo nada muda');
  assert.deepEqual(await caps('DDDCCCB'), escrita, 'no ritmo da história nada muda');
  assert.deepEqual(await caps('DDDDD'), escrita, 'atrasado também não');
  /* Série A em 2032, um ano antes do capítulo dos 10 da Série B */
  const a = await caps('DDCCBA');
  assert.deepEqual(a.slice(5, 7), ['Permanecer na Série A', 'Terminar entre os 13 da Série A']);
  await p.locator('.obj', { hasText: 'Terminar entre os 13 da Série A' }).locator('.stv', { hasText: 'Terminar entre os 10 primeiros da Série B' }).waitFor();
  assert.equal(new Set(await caps('DCBAAAAA')).size, 8, 'sem meta repetida');
  assert.deepEqual(await caps('DDCCBA', false), escrita, 'as outras histórias não mudam');
  assert.deepEqual(p.erros, []);
});

test('finalizar carreira: cancelar não muda nada, finalizar mostra o resumo e o post, e reabrir desfaz sem perder jogos', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await temporada(p, 'results');
  await jogo(p, 'Santos', 3, 1); await jogo(p, 'Bahia', 0, 2);
  await p.menu('club');
  await p.locator('[data-act="endCareer"]').click(); await p.locator('#modal [data-x="no"]').click();
  assert.equal((await p.local()).fim, undefined, 'cancelar não finaliza');
  await p.locator('[data-act="endCareer"]').click(); await p.locator('#modal [data-x="yes"]').click();
  await p.locator('.fimh').waitFor();
  await naConta(c, k => k.fim && k.matches.length === 2, 'finalizada na conta');
  assert.deepEqual((await p.locator('.fimk b').allInnerTexts()), ['2', '1', '50%', '3', '3', '0']);
  await p.locator('[data-act="endPost"]').click();
  assert.match(await p.locator('[data-igp="fim"] .igt').innerText(), /OBRIGADO, TREINADOR!/);
  await p.menu('dash');
  assert.equal(await p.locator('[data-act="newSeason"], [data-act="addMatch"]').count(), 0, 'Início sem lançar nem virar temporada');
  await p.abrir(); await p.locator('.scard', { hasText: 'Finalizada' }).click();
  await p.locator('.fimc').click();
  await p.locator('[data-act="reopen"]').click(); await p.locator('#modal [data-x="yes"]').click();
  await p.locator('[data-act="newSeason"]').waitFor();
  const k = await naConta(c, k => !('fim' in k), 'reaberta na conta');
  assert.equal(k.matches.length, 2, 'nenhum jogo se perde');
  await p.menu('ig');
  assert.equal(await p.locator('[data-igo="fim"]').count(), 0, 'o post sai do Instagram');
});

/* ---------- Pesquisa do clube ---------- */
const comPesquisa = async p => p.route('**/pesquisa/113677.json', r => r.fulfill({ contentType: 'application/json', path: require('path').join(__dirname, '../ferramentas/pesquisa/exemplo-csa.json') }));
/* as variáveis do app não são globais; aqui a página ganha uma porta para o teste olhar por dentro */
const porDentro = async p => { await p.route(u => new URL(u).pathname === '/', async r => { const t = require('fs').readFileSync(require('path').join(__dirname, '../index.html'), 'utf8'), i = t.lastIndexOf('boot();'); await r.fulfill({ contentType: 'text/html; charset=utf-8', body: t.slice(0, i) + 'window.__x=s=>eval(s);' + t.slice(i) }); }); p.dentro = (f, a) => p.evaluate(([f, a]) => window.__x(`(${f})(${JSON.stringify(a) || ''})`), [String(f), a]); };
const csa = async (p, historia) => { await p.locator('[data-go="new"]').click(); await p.locator('#nQ').fill('CSA'); await p.locator('[data-club="CSA"]').click(); if (historia) { await p.locator('[data-act="create"]').click(); await p.locator('.stk').first().click(); await p.locator('[data-stb="go"]').click(); } else { await p.locator('[data-stw="0"]').click(); await p.locator('[data-act="create"]').click(); } await p.locator('#navB button').first().waitFor(); };

test('pesquisa: carreira nova mostra o pedido pronto, com o clube, a história e o que falta', async () => {
  const c = conta(), p = await novo(c);
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.abrir(); await csa(p, true);
  await p.locator('.hcard[data-nav="dos"]').click();
  await p.locator('[data-dos="c"]').click();
  const t = await p.evaluate(() => navigator.clipboard.readText()), k = c.carreira() || await p.local();
  assert.match(t, /CSA/); assert.match(t, /id 113677/); assert.match(t, /Série D/); assert.match(t, /pesquisa\/113677\.json/);
  assert.ok(t.includes((await p.local()).story.t), 'a história escolhida vai no pedido');
  assert.match(t, /Transfermarkt/, 'clube sem recordes avisa do computador');
  assert.ok(!/undefined|null|\{\w|NaN/.test(t), t);
  await p.locator('[data-dos="x"]').click(); await p.menu('dash');
  assert.equal(await p.locator('.hcard[data-nav="dos"]').count(), 0, 'o aviso sai do Início');
  await naConta(c, k => k.pq && k.pq.x, 'aviso escondido na conta');
});

test('pesquisa: quando o arquivo chega, imprensa, torcida, legenda, estádio e datas passam a ser do clube', async () => {
  const p = await novo(); await comPesquisa(p); await porDentro(p); await p.abrir(); await csa(p);
  await p.locator('.hcard[data-nav="dos"]', { hasText: 'chegou' }).click();
  await p.locator('h1', { hasText: 'Pesquisa do CSA' }).waitFor();
  assert.equal(await p.locator('.dosf a').count(), 6);
  const d = await p.dentro(() => {
    cur.id = 'carreira-teste'; /* os sorteios saem do id: fixo, o teste dá sempre o mesmo */
    const s = cur.seasons[0].id;
    for (let i = 0; i < 24; i++) cur.matches.push({ id: 'z' + i, season: s, comp: 'Brasileirão Série D', phase: 'Regular', round: String(i + 1), opp: i % 6 ? 'Itabaiana' : 'CRB', venue: i % 2 ? 'casa' : 'fora', gf: [2, 1, 0][i % 3], ga: 1, period: 'reg', date: `2026-0${3 + (i / 6 | 0)}-${10 + i % 6 * 3}`, goals: [] });
    render();
    const pq = new Set(Object.values(dosHas().falas).flatMap(g => Object.values(g).flat()).map(t => t.split(' ~ ')[0]));
    const F = igFeed().filter(q => q.ty === 'res'), loc0 = F.filter(q => igThr(q).some(c => pq.has(c.tp))).length, com = F.map(q => igThr(q).flatMap(c => [c.s, ...c.r.map(r => r.s)])), cap = F.map(q => igCap(q)), Q = F.map(q => pressOf(q.m));
    return { loc0, nick: igKit().nick, com, cap, ve: Q.flatMap(q => q.qs.map(x => x.v)), loc: Q.filter(q => q.qs.some(x => /^dq/.test(x.key))).length, est: estOf().n, datas: igKit().hist.length, n: F.length };
  });
  assert.equal(d.n, 24); assert.equal(d.nick, 'o Azulão'); assert.equal(d.datas, 2);
  const T = d.com.flat(), loc = d.loc0;
  if (process.env.VER) console.log('posts com fala do clube', loc, 'coletivas com pergunta da cidade', d.loc, 'legendas', d.cap.filter(s => /União e força|Maceió dorme|Multidões é azul|gente resiste/i.test(s)).length);
  assert.ok(loc >= 12, 'metade dos posts tem fala do clube'); assert.ok(d.loc >= 5);
  assert.ok(d.cap.some(s => /União e força|Maceió dorme|Multidões é azul|gente resiste/i.test(s)));
  assert.ok(d.ve.every(v => /TNH1|Tribuna do Sertão|TV Pajuçara/.test(v)));
  assert.ok(!T.concat(d.cap).some(s => /undefined|null|\{\w/.test(s)), 'nenhuma fala com lacuna');
});

test('pesquisa: não mexe em outra carreira nem em carreira antiga sem ele pedir', async () => {
  const p = await novo(); await comPesquisa(p); await porDentro(p); await p.abrir(); await csa(p);
  await p.locator('.hcard[data-nav="dos"]').waitFor();
  const r = await p.dentro(() => { const a = igKit().nick; delete cur.pq; render(); const b = igKit().nick, f = IGF.V.a.length; cur.pq = { on: 1 }; render(); const c = igKit().nick, g = IGF.V.a.length; go('home'); return { a, b, c, f, g, h: IGF.V.a.length, k: 'CSA' in IGK } });
  assert.equal(r.a, 'o Azulão'); assert.equal(r.b, 'o CSA'); assert.equal(r.c, 'o Azulão'); assert.equal(r.g, r.f + 2); assert.equal(r.h, r.f); assert.equal(r.k, false);
  await p.locator('[data-open]').first().click();
  await p.dentro(() => { delete cur.pq; render(); });
  await p.menu('club'); await p.locator('.clb [data-nav="dos"]').click(); await p.locator('[data-dos="on"]').click(); await p.locator('.dosf').waitFor();
});

test('pesquisa: arquivos publicados passam na conferência e o do North fala como o clube', async () => {
  const { execFileSync } = require('node:child_process'), raiz = path.join(__dirname, '..');
  for (const f of fs.readdirSync(path.join(raiz, 'pesquisa')).filter(f => f.endsWith('.json'))) execFileSync(process.execPath, [path.join(raiz, 'ferramentas/pesquisa/confere.cjs'), path.join(raiz, 'pesquisa', f)]);
  const p = await novo(); await porDentro(p); await p.abrir();
  await p.locator('[data-go="new"]').click(); await p.locator('#nQ').fill('North'); await p.locator('[data-club="North"]').click();
  await p.locator('[data-stw="0"]').click(); await p.locator('[data-act="create"]').click();
  await p.locator('.hcard[data-nav="dos"]', { hasText: 'chegou' }).waitFor();
  const r = await p.dentro(() => { igFeed(); const k = igKit(), a = [igOc('URT'), k.h, k.nick, estOf().c, cur.trophies.length, dosPro('URT'), dosNv(), igCap({ id: 'x', ty: 'coach', d: '2027-01-02', t: { name: 'Pedro' } })]; const s = [socIni(), dosTem('dá chance pra base'), dosTem('bora North'), dosOf().perguntas.some(q => /base|seletiva/.test(q.q) && (q.quando || [])[0] !== 'nunca')]; delete cur.pq; render(); return { a, s, d: [igOc('URT'), dosPro('Portuguesa'), !!dosNv(), igKit().h] } });
  assert.deepEqual(r.a.slice(0, 7), ['a URT', '💙🖤', 'o Rei do Norte', 4600, 3, 'pra URT', true]); assert.match(r.a[7], /torcida gladiadora/); assert.match(r.a[7], /#northec$/);
  assert.deepEqual(r.s, [150, false, true, false]);
  assert.deepEqual(r.d, ['o URT', 'pro Portuguesa', false, '💙🧡']);
  assert.deepEqual(p.erros, []);
});

test('pesquisa: pergunta da cidade respondida continua igual depois de recarregar', async () => {
  const p = await novo(); await comPesquisa(p); await porDentro(p); await p.abrir(); await csa(p);
  await p.locator('.hcard[data-nav="dos"]').waitFor();
  const a = await p.dentro(() => { for (let i = 0; i < 16; i++) cur.matches.push({ id: 'y' + i, season: cur.seasons[0].id, comp: 'Brasileirão Série D', phase: 'Regular', round: String(i + 1), opp: i % 2 ? 'CRB' : 'Itabaiana', venue: 'casa', gf: 0, ga: i % 2, period: 'reg', date: '2026-04-' + String(10 + i), goals: [] }); save(); render(); for (const m of cur.matches) { const x = pressOf(m).qs.find(q => /^dq/.test(q.key)); if (!x) continue; prSay(m.id, x.key, Object.keys(x.t)[0]); const y = pressOf(m).qs.find(q => q.key === x.key); return { id: m.id, k: x.key, r: y.r, q: y.q } } });
  assert.ok(a && a.r); assert.ok(!a.r.includes('*'));
  await p.reload(); await p.locator('[data-open]').first().click(); await p.locator('#navB button').first().waitFor();
  await p.waitForFunction(() => window.__x('!!dosOf()'));
  const b = await p.dentro(a => { const y = pressOf(cur.matches.find(m => m.id === a.id)).qs.find(q => q.key === a.k); return y && { r: y.r, q: y.q } }, a);
  assert.deepEqual(b, { r: a.r, q: a.q });
});

test('pesquisa: quem começou do zero escolhe a história na primeira temporada', async () => {
  const p = await novo(); await p.abrir(); await csa(p);
  await p.menu('club'); await p.locator('.hcard[data-nav="tales"]').click();
  await p.locator('.stk').first().click(); await p.locator('[data-stb="go"]').click();
  await p.locator('.obj.stf').first().waitFor();
  assert.equal((await p.local()).story.c.length, 8);
});

test('pesquisa: se a busca do arquivo falhar, o pedido aparece do mesmo jeito', async () => {
  const p = await novo(); await p.route('**/pesquisa/*.json', r => r.abort()); await p.abrir(); await csa(p);
  await p.locator('.hcard[data-nav="dos"]').click(); await p.locator('#dosT').waitFor();
});

/* ---------- Digitação no celular ---------- */
/* teclado de mentira: cobre a parte de baixo sem mudar o tamanho da página, como no iPhone */
const comTeclado = p => p.addInitScript(() => {
  const v = new EventTarget(); let k = 0;
  Object.defineProperties(v, { height: { get: () => innerHeight - k }, offsetTop: { get: () => 0 }, scale: { get: () => 1 } });
  Object.defineProperty(window, 'visualViewport', { get: () => v });
  window.__teclado = n => { k = n; v.dispatchEvent(new Event('resize')); };
});
const aVista = (p, sel) => p.waitForFunction(s => {
  const e = document.querySelector(s); if (document.activeElement !== e) return false;
  const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.x + 20, b.y + b.height / 2);
  return b.top >= 0 && b.bottom <= visualViewport.height && t === e;
}, sel, { timeout: 3000 });

test('digitação: contrato, salário e valor ficam à vista acima do teclado, e a página de trás não anda', async () => {
  const p = await novo(conta()); await comTeclado(p);
  await p.abrir(); await criar(p); await p.menu('transfers');
  await p.locator('[data-act="addTransfer"]').click();
  for (const [s, v] of [['#tfY', '3'], ['#tfW', '50000'], ['#tfF', '12000000'], ['#tfXV', '1000'], ['#tfN', 'x']]) {
    await p.locator(s).tap(); await p.evaluate(() => window.__teclado(336));
    await aVista(p, s); await p.keyboard.type(v); await p.waitForTimeout(400); /* dois toques seguidos no mesmo ponto virariam toque duplo */
    assert.equal(await p.locator(s).inputValue(), v);
  }
  assert.equal(await p.evaluate(() => scrollY), 0);
  /* teclado fechado sem sair do campo: os botões fixos voltam */
  await p.evaluate(() => window.__teclado(0));
  await p.waitForFunction(() => !document.body.classList.contains('typing'));
});

test('digitação: tocar no campo seguinte não perde o toque nem o que já foi digitado', async () => {
  const p = await novo(conta()); await porDentro(p);
  await p.abrir(); await criar(p); await p.menu('market');
  await p.dentro(() => { mk().cmp = ['x1', 'x2'].map((id, i) => ({ id, name: 'Jogador ' + id, club: 'Santos', pos: 'ATA', ovr: 70 + i, pot: 75, age: 24 })); render(); });
  await p.locator('#mkFee_x1').tap(); await p.keyboard.press('Control+a'); await p.keyboard.type('700');
  await p.locator('#mkFee_x2').tap(); await p.keyboard.press('Control+a'); await p.keyboard.type('12'); await p.waitForTimeout(400); await p.keyboard.type('3');
  await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(400);
  assert.deepEqual(await p.dentro(() => mk().cmp.map(c => c.fee)), [700, 123]);
  await p.menu('contracts');
  const a = p.locator('[data-ctp]').nth(0), b = p.locator('[data-ctp]').nth(1);
  await a.locator('[data-cty]').tap(); await p.keyboard.press('Control+a'); await p.keyboard.type('4');
  await b.locator('[data-ctw]').tap(); await p.keyboard.press('Control+a'); await p.keyboard.type('70');
  /* chega uma foto ou um dado da conta no meio da digitação */
  await p.dentro(() => { if (typeof bgRender === 'function') bgRender(); else render(); }); await p.waitForTimeout(500);
  await p.keyboard.type('000');
  assert.equal(await b.locator('[data-ctw]').inputValue(), '70000');
  await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(400);
  assert.equal(await a.locator('[data-cty]').inputValue(), '4');
  assert.equal(await b.locator('[data-ctw]').inputValue(), '70000');
});

/* ---------- Escolha do clube ---------- */
const formClube = {
  venda: async p => { await p.menu('transfers'); await p.locator('[data-act="addTransfer"]').click(); await p.locator('#tfT').selectOption('venda'); return ['#tfC', '#tfCL']; },
  adversário: async p => { await p.menu('results'); await p.locator('[data-act="addMatch"]').click(); return ['#mfO', '#mfOL']; },
};
for (const [nome, abre] of Object.entries(formClube)) test(`clube (${nome}): o toque vale na linha toda, com a lista mudando no meio e depois de fechar o teclado`, async () => {
  const p = await novo(conta()); await comTeclado(p); await p.abrir(); await criar(p);
  const [I, L] = await abre(p), dedo = await p.context().newCDPSession(p);
  const abrir = async () => { await p.locator(I).tap(); await p.evaluate(() => window.__teclado(336)); await p.waitForTimeout(500); };
  const linha = i => p.locator(`${L} button`).nth(i), rotulo = i => linha(i).getAttribute('data-cn');
  const toca = async (x, y, meio, ms = 60) => { await dedo.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); if (meio) await meio(); await p.waitForTimeout(ms); await dedo.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(300); };
  const conf = async n => { assert.equal(await p.locator(I).inputValue(), n); assert.ok(await p.locator(L).isHidden(), 'a lista fecha depois da escolha'); };
  /* escudo, meio e ponta direita da linha */
  for (const f of [.06, .5, .97]) { await abrir(); const n = await rotulo(2), b = await linha(2).boundingBox(); assert.ok(b.height >= 48); await toca(b.x + b.width * f, b.y + 4); await conf(n); }
  /* beirada da lista, fora do botão */
  { await abrir(); const n = await rotulo(1), b = await linha(1).boundingBox(); await toca(b.x - 2, b.y + 20); await conf(n); }
  /* a lista é redesenhada com o dedo na tela */
  { await abrir(); const n = await rotulo(2), b = await linha(2).boundingBox(); await toca(b.x + 80, b.y + 20, () => p.locator(I).evaluate(e => e.dispatchEvent(new Event('input', { bubbles: true })))); await conf(n); }
  /* fecha o teclado e só depois escolhe */
  { await abrir(); await p.locator(I).evaluate(e => e.blur()); await p.evaluate(() => window.__teclado(0)); await p.waitForTimeout(400); const n = await rotulo(2), b = await linha(2).boundingBox(); await toca(b.x + 80, b.y + 20); await conf(n); }
  /* rolar a lista não escolhe nada */
  { await abrir(); const antes = await p.locator(I).inputValue(), b = await linha(2).boundingBox(); await dedo.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 150, y: b.y + 20 }] }); for (let k = 1; k < 6; k++) await dedo.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 150, y: b.y + 20 - k * 15 }] }); await dedo.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(300); assert.equal(await p.locator(I).inputValue(), antes); assert.ok(await p.locator(L).isVisible()); }
  /* tocar fora fecha a lista */
  await p.locator('#mTitle').tap(); await p.locator(L).waitFor({ state: 'hidden' });
});

/* iPhone (visto em gravação de tela): o app não fica sabendo do teclado; na primeira tecla o iOS empurra a tela inteira se o campo
   estiver perto do teclado; e o iOS engole o clique quando algo muda na tela, então o app precisa valer pelo toque. */
const iphone = p => p.addInitScript(() => {
  Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)' });
  /* só passam os cliques que o próprio app faz */
  addEventListener('click', e => { if (e.isTrusted && !e.target.closest('select,input,a,label')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
});
/* com a página ainda rolando, o app deixa o toque para o iPhone, que só para a rolagem */
const toque = async l => { await l.evaluate(e => e.scrollIntoView({ block: 'center' })); await l.page().waitForTimeout(350); await l.tap(); };
for (const encolhe of [false, true]) test(`digitação no iPhone: o campo fica na parte de cima e nada rola ao digitar nem ao fechar o teclado${encolhe ? ', mesmo se a página encolher' : ''}`, async () => {
  const p = await novo(conta()); await iphone(p);
  await p.abrir(); await toque(p.locator('[data-go="new"]')); await p.locator('#nQ').fill('Coritiba'); await toque(p.locator('[data-club="Coritiba"]'));
  const zero = p.locator('[data-stw="0"]'); if (await zero.count()) await zero.tap();
  await toque(p.locator('[data-act="create"]')); await toque(p.locator('#navB button', { hasText: 'Mercado' })); await toque(p.locator('#navT [data-nav="transfers"]'));
  await toque(p.locator('[data-act="addTransfer"]')); await p.locator('#tfT').selectOption('venda');
  await toque(p.locator('#tfPick')); await toque(p.locator('#mBody [data-i]').nth(3));
  const topo = s => p.locator(s).evaluate(e => e.getBoundingClientRect().top);
  for (const [s, v, fecha] of [['#tfF', '240000'], ['#tfW', '5000', 1], ['#tfO', '71', 1], ['#tfN', 'fim'], ['#tfF', '250000', 1]]) {
    await toque(p.locator(s)); if (encolhe) await p.setViewportSize({ width: 390, height: 430 });
    const t = await topo(s); assert.ok(t >= 0 && t < 844 * .36, `${s} em ${t}`);
    await p.keyboard.type(v); await p.waitForTimeout(500);
    assert.ok(Math.abs(await topo(s) - t) < 2, s + ' andou ao digitar'); assert.equal(await p.locator(s).inputValue(), v);
    if (!fecha) continue;
    await p.evaluate(() => document.activeElement.blur()); if (encolhe) await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
    if (await p.evaluate(() => document.querySelector('#modal .sheet').scrollTop)) assert.ok(Math.abs(await topo(s) - t) < 2, s + ' andou ao fechar o teclado');
  }
  /* com o teclado aberto, um toque só escolhe o clube e um toque só salva */
  await toque(p.locator('#tfC')); await p.keyboard.type('Hoff'); await toque(p.locator('#tfCL button', { hasText: 'Hoffenheim II' }));
  assert.match(await p.locator('#tfC').inputValue(), /Hoffenheim II/); await p.locator('#tfCL').waitFor({ state: 'hidden' });
  await toque(p.locator('#tfN')); await toque(p.locator('#tfS')); await p.locator('#modal').waitFor({ state: 'hidden' });
  const tr = (await p.local()).transfers.at(-1); assert.equal(tr.fee, 250000); assert.match(tr.club, /Hoffenheim II/);
  /* rolar a página com o dedo em cima de um botão não clica nele */
  const dedo = await p.context().newCDPSession(p), b = await p.locator('[data-act="addTransfer"]').boundingBox(), x = b.x + 40, y = b.y + 10;
  await dedo.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); for (let k = 1; k < 5; k++) await dedo.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - k * 15 }] }); await dedo.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(200); assert.ok(await p.locator('#modal').isHidden());
});

/* ---------- Rivalidades do estado ---------- */
test('rivalidade: todo clube do estado conta, quem está muito acima quase não liga, e a divisão da temporada muda a conta', async () => {
  const p = await novo();
  await porDentro(p); await p.abrir(); await criar(p, 'Cruzeiro');
  await p.locator('#navB').waitFor();
  const d = await p.dentro(() => {
    const s = cur.seasons[0], v = (o, i = s.id) => rivOf(o, i), r = { tam: v('Atlético-MG'), north: v('North'), fora: v('Santos'), eu: v('Cruzeiro'), n: rvAll(s.id).length, est: estUf().t.length };
    /* o North sobe até a Série A */
    const s2 = { ...s, id: 's2', label: '2099' }; cur.seasons.push(s2);
    cur.divs = { s2: { A: { teams: [...divAll()[s.id].A, 'North'] } } }; cur.tables.s2 = {}; rev++;
    r.north2 = v('North', 's2'); r.north1 = v('North'); return r;
  });
  assert.equal(d.tam.lv, 3); assert.equal(d.tam.lo, 3);
  assert.equal(d.north.lv, 0, 'o grande quase não liga'); assert.ok(d.north.o >= 50, 'para o pequeno é jogo grande: ' + d.north.o);
  assert.equal(d.fora, null); assert.equal(d.eu, null); assert.equal(d.n, d.est - 1);
  assert.ok(d.north2.n > d.north.n + 20, `subiu de divisão, a rivalidade cresce: ${d.north.n} -> ${d.north2.n}`);
  assert.equal(d.north1.n, d.north.n, 'a temporada antiga não muda');
});

test('rivalidade: aparece no próximo jogo, na coletiva, no público, nos sócios, no Instagram e na tela', async () => {
  const p = await novo();
  await porDentro(p); await p.abrir(); await criar(p, 'North');
  const d = await p.dentro(() => {
    const s = cur.seasons[0].id, j = (id, opp, gf, ga, date, comp = 'Campeonato Mineiro') => cur.matches.push({ id, season: s, comp, phase: 'Fase de Grupos', round: '1', opp, gf, ga, venue: 'casa', date, goals: [] });
    const y = cur.start; j('r1', 'Cruzeiro', 2, 1, y + '-02-03'); j('r2', 'Cruzeiro', 0, 1, y + '-02-10'); j('r3', 'Cruzeiro', 1, 1, y + '-02-17'); j('r4', 'Jequié', 1, 0, y + '-02-24', 'Brasileirão Série D');
    cur.next = { id: 'n1', s, opp: 'Cruzeiro', comp: 'Campeonato Mineiro', d: '', ph: 'Fase de Grupos', r: '4' }; rev++;
    const F = igFeed(), f = id => F.find(q => q.ty === 'res' && q.m.id === id), tx = q => igThr(q).flatMap(c => [c, ...c.r]).map(c => c.s).join('\n');
    return { lv: rivOf('Cruzeiro', s), cap: ['r1', 'r2', 'r3'].map(i => igCap(f(i))), com: ['r1', 'r2', 'r3', 'r4'].map(i => tx(f(i))), pre: preQs(nxOf(nxGet())).map(q => q[2]), big: [prBig(cur.matches[0]), prBig(cur.matches[3]), preBig(nxOf(nxGet()))], pos: cur.matches.slice(0, 3).map(m => postQs(m)[0][2]),
      pub: pubAll().map(x => x.W.map(w => w[0]).join('|')), soc: socAll().ev.filter(e => e.m).map(e => e.p), dia: igCap(F.find(q => q.ty === 'dia')) };
  });
  if (process.env.VER) console.log(d);
  assert.equal(d.lv.lv, 2); assert.equal(d.lv.lo, 0);
  assert.match(d.cap.join(), /duelo mineiro|vizinho/i); assert.match(d.dia, /DUELO MINEIRO/);
  assert.match(d.pre[0], /Série A|duelo mineiro/); assert.deepEqual(d.big, [true, false, true]);
  assert.match(d.pub[0], /Rivalidade forte com o Cruzeiro/); assert.doesNotMatch(d.pub[3], /ivalidade/);
  assert.ok(d.soc[0] > .008 && d.soc[3] === .008);
  assert.match(d.com[1], /Teve jogo hoje|Nosso foco é outro/, 'o torcedor do grande nem liga');
  assert.match(d.com[0], /reserva|nem sabia que era hoje/);
  assert.doesNotMatch(d.com[3], /vizinho a gente|no estado|Série A/i);
  for (const t of [...d.cap, ...d.com, ...d.pre, ...d.pos, d.dia]) assert.doesNotMatch(t, /undefined|null|NaN|\{\w/);
  await p.menu('dash'); await p.locator('.nxc .chip', { hasText: 'Rivalidade forte' }).waitFor();
  await p.menu('rivals');
  assert.equal(await p.locator('.rvr').count(), 10);
  await p.locator('.rvr', { hasText: 'Cruzeiro' }).filter({ hasText: 'quase não ligam' }).waitFor();
});

test('transferências: saldo do jogador no histórico e ranking das maiores em Recordes, com as reais do clube', async () => {
  const p = await novo();
  await porDentro(p); await p.abrir(); await criar(p);
  await p.dentro(() => {
    const s = cur.seasons[0].id, t = (id, type, name, fee, x) => cur.transfers.push({ id, season: s, type, date: '2027-02-01', club: 'Santos', fee, name, pos: 'PD', pid: id.slice(0, 2), ...x });
    t('p1a', 'compra', 'Lucro Silva', 1000000); t('p1b', 'venda', 'Lucro Silva', 3000000);
    t('p2a', 'compra', 'Prejuízo Souza', 2000000); t('p2b', 'venda', 'Prejuízo Souza', 500000);
    t('p3a', 'emp_in', 'Opção Lima', 0, { op: true, opt: 9000000 }); t('p4a', 'livre', 'Livre Reis', 0);
    HIST = { ...HIST, Coritiba: { ...(HIST || {}).Coritiba, tr: { out: [['Venda Real', 'Porto', 2020, 2000000]], in: [] } } };
  });
  const saldo = async id => { await p.dentro(id => trHist(id), id); const x = await p.locator('#mBody').innerText(); await p.locator('#thOk').click(); return x; };
  let x = await saldo('p1'); assert.match(x, /Saldo\s*\+R\$ 11,3 mi/); assert.doesNotMatch(x, /Custou|Rendeu/);
  assert.match(await saldo('p2'), /Saldo\s*−R\$ 8,5 mi/); assert.doesNotMatch(await saldo('p4'), /Saldo/);
  await p.menu('records'); await p.locator('[data-mk="rmode"][data-v="tr"]').click();
  const nomes = i => p.locator('.rank .card').nth(i).locator('.trr .sp>b').allInnerTexts();
  assert.deepEqual(await nomes(0), ['Lucro Silva', 'Venda Real', 'Prejuízo Souza']);
  assert.deepEqual(await nomes(1), ['Prejuízo Souza', 'Lucro Silva']);
  await p.locator('button.trr').first().click(); assert.match(await p.locator('#mBody').innerText(), /Lucro Silva/); await p.locator('#thOk').click();
  assert.deepEqual(p.erros, []);
});

/* ---------- Ler foto ---------- */
/* Claude de mentira: devolve a leitura combinada, sem olhar a imagem */
const comLeitura = async respostas => {
  const p = await novo();
  await p.addInitScript(R => {
    window.__respostas = R; const s = () => {}; s.limits = async () => ({ images: { maxCount: 4 } });
    s.json = async (t, o) => { window.__pedido = t; if (!o.images.length) throw { code: 'invalid_request' }; const r = R.shift(); if (r.code) throw r; return r; };
    window.claude = { use: async n => n === 'sample' ? s : null };
  }, respostas);
  await p.abrir(); await criar(p); return p;
};
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const lerFoto = async p => { await p.locator('[data-scf][multiple]').setInputFiles({ name: 'f.png', mimeType: 'image/png', buffer: PNG }); await p.locator('#scGo').click(); };
const lin = (pos, time, j, v, e, d, gp, gc, pts) => ({ pos, lido: time, time, j, v, e, d, gp, gc, sg: gp - gc, pts });

test('foto da tabela: aponta a conta que não fecha, grava depois de corrigir, não conta duas vezes o jogo lançado e desfaz', async () => {
  const p = await comLeitura([{ titulo: 'BRASILEIRÃO', linhas: [lin(1, 'Palmeiras', 2, 2, 0, 0, 5, 1, 6), lin(2, 'Coritiba', 1, 1, 0, 0, 2, 1, 3), lin(3, 'Santos', 2, 1, 1, 1, 4, 2, 3)] }]);
  await temporada(p, 'results'); await jogo(p, 'Santos', 2, 1);
  await temporada(p, 'table'); const antes = JSON.stringify((await p.local()).tables);
  await p.locator('[data-act="scT"]').click(); await lerFoto(p);
  await p.locator('#scZ', { hasText: '1 para conferir' }).waitFor();
  assert.match(await p.locator('.lfr.w .lfw').innerText(), /V \+ E \+ D dá 3, mas J está 2/);
  assert.equal(JSON.stringify((await p.local()).tables), antes, 'nada é gravado antes de salvar');
  await p.locator('[data-sck="e"]').fill('0');
  await p.locator('#scZ', { hasText: 'As contas fecham' }).waitFor();
  await p.locator('#scOk').click(); await p.locator('#modal').waitFor({ state: 'hidden' });
  const cel = async t => (await (await linha(p, t)).innerText()).replace(/\s+/g, ' ');
  assert.match(await cel('Palmeiras'), /^1 Palmeiras 6 2 2 0 0 5 1 \+4/);
  assert.match(await cel('Santos'), /Santos 3 2 1 0 1 4 2 \+2/);
  assert.match(await cel('Coritiba'), /Coritiba 3 1 1 0 0 2 1 \+1/);
  assert.equal((await p.local()).tables[(await p.local()).seasons[0].id]['Brasileirão Série A'].upd, 2);
  await p.locator('[data-act="scUndo"]').click();
  assert.match(await cel('Palmeiras'), /Palmeiras 0 0/);
});

/* times de uma divisão, na lista de "Marcar sem foto" */
const timesDe = (p, k) => p.locator(`#scB optgroup[label="Série ${k}"]`).first().locator('option').evaluateAll(L => L.map(o => o.value));
const divisao = async p => { const c = await p.local(); return c.divs[c.seasons[0].id]; };
const salvarFoto = async p => { await p.locator('#scOk').click(); await p.locator('#modal').waitFor({ state: 'hidden' }); };
const daTabela = L => L.map((t, i) => lin(i + 1, t, 38, 30 - i, 0, 8 + i, 40, 30, 90 - 3 * i));

test('foto de outra divisão: na Série B sobem os dois primeiros e os dois vencedores do playoff; desfaz', async () => {
  const p = await comLeitura([]); await temporada(p, 'table');
  await p.locator('[data-odv="B"]').click(); await p.locator('[data-dvs="B|ko"]').click(); await p.locator('#scB button', { hasText: 'Marcar sem foto' }).click();
  const T = await timesDe(p, 'B'); assert.equal(T.length, 20); await p.keyboard.press('Escape'); await p.locator('#modal').waitFor({ state: 'hidden' });
  const c = (a, b, x, y, pen) => ({ fase: 'Playoff', lido_a: a, time_a: a, lido_b: b, time_b: b, agregado: [x, y], penaltis: pen });
  await p.evaluate(R => window.__respostas.push(...R), [{ titulo: 'SÉRIE B', linhas: daTabela(T) }, { confrontos: [c(T[2], T[5], 1, 3), c(T[3], T[4], 2, 2, [5, 4])] }]);
  await p.locator('[data-dvs="B|tab"]').click(); await lerFoto(p); await p.locator('#scZ', { hasText: 'As contas fecham' }).waitFor(); await salvarFoto(p);
  let d = (await divisao(p)).B; assert.deepEqual([d.champ, d.vice, d.up, d.down], [T[0], T[1], [T[0], T[1]], T.slice(-4)]);
  await p.locator('[data-dvs="B|ko"]').click(); await lerFoto(p); await p.locator('#scB', { hasText: 'Tudo certo' }).waitFor(); await salvarFoto(p);
  d = (await divisao(p)).B; assert.deepEqual(d.up, [T[0], T[1], T[5], T[3]]);
  await p.locator('button', { hasText: 'Desfazer leitura' }).click(); assert.deepEqual((await divisao(p)).B.up, [T[0], T[1]]);
  assert.deepEqual(p.erros, []);
});

test('foto de outra divisão: na Série D sobem os quatro semifinalistas, mesmo marcando sem foto', async () => {
  const p = await comLeitura([]); await temporada(p, 'table');
  await p.locator('[data-odv="D"]').click(); await p.locator('[data-dvs="D|ko"]').click(); await p.locator('#scB button', { hasText: 'Marcar sem foto' }).click();
  const T = await timesDe(p, 'D');
  for (const [i, a, b] of [[0, T[0], T[1]], [1, T[2], T[3]]]) {
    await p.locator(`[data-dk2="${i}"][data-c="a"]`).selectOption(a); await p.locator(`[data-dk2="${i}"][data-c="b"]`).selectOption(b);
    await p.locator('#scB .dko').nth(i).locator('button').first().click();
  }
  await p.locator('#scB .dko').nth(2).locator('button').last().click(); await p.locator('#scB', { hasText: 'Tudo certo' }).waitFor(); await salvarFoto(p);
  const d = (await divisao(p)).D; assert.deepEqual([d.champ, d.vice, d.up.slice().sort()], [T[2], T[0], T.slice(0, 4).sort()]);
  assert.deepEqual(p.erros, []);
});

test('foto das estatísticas: grava quem reconheceu, deixa de fora quem não reconheceu e mantém o que veio vazio', async () => {
  const p = await comLeitura([{ code: 'upstream_error', message: '' }, { titulo: null, linhas: [{ lido: 'Primeiro', n: 1, j: 10, g: 0, a: 1, cs: 4, nt: '7,2' }, { lido: 'Fulano', n: null, j: 3, g: 1, a: 0, cs: null, nt: null }] }]);
  await temporada(p, 'stats'); await p.locator('[data-act="scE"]').click(); await lerFoto(p);
  await p.locator('.lfav', { hasText: 'A leitura falhou' }).waitFor(); await p.locator('#scGo').click();
  await p.locator('#scZ', { hasText: '1 para conferir' }).waitFor();
  assert.match(await p.locator('#scB').innerText(), /Não reconheci “Fulano”/);
  await p.locator('#scOk').click(); await p.locator('#modal').waitFor({ state: 'hidden' });
  const c = await p.local(), L = c.stats[c.seasons[0].id];
  assert.equal(L.length, 1); assert.deepEqual([L[0].j, L[0].ga, L[0].aa, L[0].nt], [10, 0, 1, 7.2]);
});

test('simulador: jogador de elenco pode virar reserva, só quando a opção está ligada', async () => {
  const c = conta(), p = await novo(c);
  await p.abrir(); await criar(p); await p.menu('sim');
  await p.locator('#simPos').selectOption('ZAG');
  const sorte = v => p.evaluate(v => { crypto.getRandomValues = u => { u[0] = v; return u; }; }, v);
  const fim = () => p.waitForFunction(() => /\d/.test(document.querySelector('#ovR').textContent) && !document.querySelector('#ovR').getAnimations().length);
  const sortear = async () => { await p.locator('[data-act="ovDraw"]').click(); await p.waitForTimeout(2600); await fim(); };
  await sorte(0);
  /* desligada: a Rotação só sorteia OVR */
  await p.locator('[data-r="rot"]').click(); await sortear();
  assert.equal(await p.locator('#ovSet [data-k="R"]').count(), 0);
  assert.equal(await p.locator('#ovOut .card').count(), 0);
  await p.locator('#simUpOn').check();
  await naConta(c, k => k.sim.up === 1, 'opção na conta');
  const nome = (await p.locator('#simUp option:checked').textContent()).split(' · ')[0];
  await sortear();
  await p.locator('#ovOut', { hasText: `Fique com ${nome}` }).waitFor();
  assert.match(await p.locator('#ovOut').textContent(), /como reserva.*só para o elenco/);
  /* o sorteio do elenco não promove mais ninguém e o aviso continua */
  await p.locator('[data-act="ovEle"]').click(); await p.waitForTimeout(2600);
  assert.equal(await p.locator('#ovSet [data-k="R"]').count(), 0);
  assert.equal(await p.locator('#ovOut .card').count(), 1);
  /* em cadeia: o reserva vira titular e o de elenco, reserva; nunca a mesma pessoa */
  await p.locator('[data-r="tit"]').click(); await sortear();
  await p.locator('[data-act="ovBench"]').click(); await p.waitForTimeout(2600);
  const ls = await p.locator('#ovOut .card b').allTextContents();
  assert.equal(ls.length, 2); assert.match(ls[0], /como titular/); assert.match(ls[1], /como reserva/);
  assert.notEqual(ls[0].split(' (')[0], ls[1].split(' (')[0]);
  if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO, fullPage: true });
});

test('simulador: o sorteio do OVR também sorteia a idade (até 35 anos) e quantas propostas mandar (1 a 5)', async () => {
  const p = await novo(conta());
  await p.abrir(); await criar(p); await p.menu('sim');
  await p.locator('#simPos').selectOption('ATA');
  await p.locator('[data-r="tit"]').click();
  /* antes do sorteio não aparece idade */
  assert.equal(await p.locator('#ovAge').textContent(), '');
  /* 99 nunca sai o reserva; os outros valores mudam a faixa de idade */
  const faixas = new Set(), props = new Set();
  for (const v of [99, 198, 295]) {
    await p.evaluate(v => { crypto.getRandomValues = u => { u[0] = v; return u; }; }, v);
    await p.locator('[data-act="ovDraw"]').click(); await p.waitForTimeout(2600);
    const m = (await p.locator('#ovAge').textContent()).match(/(\d\d) a (\d\d) anos.*proposta para\s*([1-5]) jogador/);
    assert.ok(m, 'idade e propostas'); assert.ok(+m[1] >= 15 && +m[2] <= 35 && +m[2] - +m[1] === 4, m[0]);
    faixas.add(m[1]); props.add(m[3]);
  }
  assert.ok(faixas.size > 1 && props.size > 1, 'idade e propostas mudam de um sorteio para outro');
  /* mudar a faixa à mão apaga o sorteio antigo */
  await p.locator('#ovMin').fill('60'); await p.locator('#ovMin').blur();
  await p.locator('#ovR', { hasText: '—' }).waitFor();
  assert.equal(await p.locator('#ovAge').textContent(), '');
  assert.deepEqual(p.erros, []);
});
