/* junta textos e capítulos e grava historias.json. Uso: node gera.js <saida> */
const fs=require('fs'),D=require('./v0.js'),C=require('./caps.js'),ID={vas:569,int:1048,gua:111049,csa:113677};
const T={/* textos ajustados para oito temporadas */
'O último ano de Alan Patrick':{t:'O herdeiro de Alan Patrick',g:'Ele tem 35 anos e ainda é dos melhores do time. Falta alguém para depois.',h:'Alan Patrick podia ter saído depois da queda. No patch, ele continua no elenco, com 76 de OVR, ao lado de Rochet e Maripán. Você tem uma ou duas temporadas com ele para voltar à Série A, e as seguintes para mostrar quem fica com a 10.',r:'Enquanto quiser jogar, Alan Patrick não pode ser vendido nem emprestado.'},
'Dez anos sem o Carioca':{g:'O último estadual foi em 2016. O Flamengo ganhou vários depois disso.',h:'Todo janeiro alguém diz que o Carioca não vale nada. Todo abril o Vasco descobre que vale. Em 2026 o time parou no Fluminense, na semifinal. Você quer inverter a ordem no Rio, e isso começa pelos clássicos.'},
'Dérbi na Série C':{h:'Campinas vai ter o dérbi 214 na Série C. O Guarani leva duas vitórias de vantagem na história e venceu o último. Só que em 2025, quando os dois se encontraram nesta mesma divisão, quem subiu e foi campeã foi a Ponte. Desta vez você quer que a distância cresça para o outro lado.',r:'Time titular em todo dérbi, aconteça o que acontecer.'},
'A semifinal que faltou':{r:'Manter pelo menos oito titulares do time atual na primeira temporada.'},
'Três acessos de novo':{h:'Em 2016 o CSA estava na Série D. Em 2019, jogava a Série A. Sete anos depois, voltou ao ponto de partida. Você não precisa subir tão depressa quanto aquele time. Precisa subir e ficar.',r:'Nenhum jogador emprestado entre os titulares no ano de um acesso.'},
'Contas bloqueadas':{r:'Nenhum centavo em transferência até o primeiro acesso.'},
'A promessa de um bilhão':{r:'Só gastar mais do que vendeu no ano seguinte a um acesso.'},
'O dinheiro chegou':{h:'Os sócios aprovaram a venda da SAF, e o plano fala em R$ 500 milhões para o futebol até 2030. Pela primeira vez em muito tempo o Vasco entra no mercado para escolher. O outro lado disso é que ninguém mais vai aceitar meio de tabela.'},
'Subir como campeão':{h:'O Inter caiu em 2 de dezembro, perdendo para o Cruzeiro no Mineirão. É a segunda queda da história. Na primeira, voltou em um ano, mas viu o América-MG levantar a taça. O último título nacional do clube é de 1992. Subir é só o começo da conta.'},
'O Gre-Nal que sobrou':{h:'O Grêmio ganhou o Gauchão, chegou à final da Copa do Brasil e viu o Inter cair, tudo no mesmo ano. Enquanto os dois não estiverem na mesma divisão, os clássicos são poucos. O primeiro é logo no estadual.'}};
const O={v:1,clubes:{}};for(const k in D){if(D[k].h.length!==C[k].length)throw k;O.clubes[ID[k]]={de:D[k].de,h:D[k].h.map((s,i)=>{const {n,...x}={...s,...(T[s.t]||{})};if(C[k][i].length!==8)throw s.t;return{...x,c:C[k][i]}})}}
/* demais clubes: já escritos com oito capítulos (pecas.js). Capítulo repetido na mesma história ganha "de novo" */
for(const X of [require('./serie_a1.js'),require('./serie_a2.js')])for(const id in X){if(O.clubes[id])throw id;for(const h of X[id].h){const S=new Set();for(const c of h.c){if(S.has(c[0]))c[0]+=' de novo';S.add(c[0])}}O.clubes[id]=X[id]}
for(const t in T)if(!Object.values(D).some(d=>d.h.some(s=>s.t===t)))throw'sem '+t;
fs.writeFileSync(process.argv[2],JSON.stringify(O,null,1).replace(/\n {5,}/g,' '));console.log(fs.statSync(process.argv[2]).size)
