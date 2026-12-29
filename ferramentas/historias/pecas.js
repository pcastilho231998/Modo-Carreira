/* peças de capítulo: cada função devolve [texto, detalhe, conferência]. O último argumento troca o texto. */
const LB='CONMEBOL Libertadores',SU='CONMEBOL Sul-Americana',CB='Copa do Brasil',BR='Brasileirão Série A';
const NOME={L:LB,S:SU,B:CB,N:'Copa do Nordeste',P:'Campeonato Paulista',C:'Campeonato Carioca',M:'Campeonato Mineiro',G:'Campeonato Gaúcho',R:'Campeonato Paranaense',H:'Campeonato Baiano',E:'Campeonato Cearense',O:'Campeonato Goiano'};
const DA={L:'da Libertadores',S:'da Sul-Americana',B:'da Copa do Brasil',N:'da Copa do Nordeste',P:'do Paulistão',C:'do Carioca',M:'do Mineiro',G:'do Gauchão',R:'do Paranaense',H:'do Baiano',E:'do Cearense',O:'do Goiano'};
const GAN={P:'Ser campeão paulista',C:'Ser campeão carioca',M:'Ser campeão mineiro',G:'Ser campeão gaúcho',R:'Ser campeão paranaense',H:'Ser campeão baiano',E:'Ser campeão cearense',O:'Ser campeão goiano'};
const CURTO={'Athletico-PR':'Athletico','Vila Nova-GO':'Vila Nova','RB Bragantino':'Bragantino','Internacional':'Inter','Atlético-MG':'Atlético','Atlético-GO':'Atlético-GO','Caxias-RS':'Caxias','Operario':'Operário'};
const o=n=>'o '+(CURTO[n]||n),V=n=>['','uma','duas','três','quatro','cinco','seis'][n],G=n=>['','um garoto','dois garotos','três garotos','quatro garotos','cinco garotos'][n];
const P={
l:(n,d='',t)=>[t||{17:'Ficar na Série A',16:'Ficar na Série A',10:'Terminar na metade de cima da Série A',6:'Terminar no G-6 da Série A',4:'Terminar no G-4 da Série A',2:'Terminar entre os dois primeiros da Série A'}[n]||`Terminar entre os ${n} primeiros da Série A`,d,['liga','A',n]],
cam:(d='',t)=>[t||'Ser campeão brasileiro',d,['cam','A']],
cp:(k,lv,d='',t)=>[t||(lv===3&&k!=='B'?'Passar da fase de grupos ':{3:'Chegar às oitavas ',4:'Chegar às quartas ',5:'Chegar à semifinal ',6:'Chegar à final '}[lv])+k.split('').map(x=>DA[x]).join(' ou '),d,['copa',k.split('').map(x=>NOME[x]).join('|'),lv]],
t:(k,d='',t)=>[t||GAN[k]||'Ganhar a '+DA[k].slice(3),d,['tit',NOME[k]]],
nac:(d='Brasileirão, Copa do Brasil, Sul-Americana ou Libertadores',t)=>[t||'Ganhar um título nacional ou continental',d,['tit',[BR,CB,SU,LB].join('|')]],
br:(d='Brasileirão ou Copa do Brasil',t)=>[t||'Ganhar um título nacional',d,['tit',BR+'|'+CB]],
am:(d='Libertadores ou Sul-Americana',t)=>[t||'Ganhar um título continental',d,['tit',LB+'|'+SU]],
ts:(n,d='Estadual também vale')=>[`Fechar com ${['','um','dois','três','quatro','cinco','seis','sete','oito'][n]} títulos na carreira`,d,['tits',n]],
v:(a,n=1,d='',t)=>{const L=a.split('|');return[t||(L.length===1?'Vencer '+o(a)+(n>1?` ${V(n)} vezes no ano`:''):n>1?`Vencer ${V(n).replace('uma','um').replace('duas','dois')} clássicos na mesma temporada`:'Vencer um clássico'),d||(L.length>1?L.map(x=>CURTO[x]||x).join(', ').replace(/, ([^,]*)$/,' ou $1'):n>1?'':'Em qualquer competição'),['venc',a,n,'','']]},
fren:(a,d='Na mesma liga')=>['Terminar na frente d'+o(a),d,['fren',a]],
vit:(n,d='Somando todas as competições')=>[`Vencer ${n} jogos na temporada`,d,['vit',n]],
casa:(n,d='Todas as competições')=>[`Vencer ${n} jogos em casa`,d+', na mesma temporada',['casa',n]],
jov:(n,g)=>[`Dar ${g} jogos a ${G(n)}`,'Até 21 anos. Conta pelos jogos em Estatísticas',['jov',n,g]],
evo:(n)=>[`Um garoto subir ${n} pontos de OVR`,'Desde a chegada à carreira, até 23 anos',['evo',n]],
art:()=>['Um garoto ser o artilheiro do time','Até 21 anos, somando a temporada',['art',21]],
gol:(nome,n,d='Somando a temporada')=>[`${nome} fazer ${n} gols`,d,['gol',nome,n]],
vende:(i,n=1,d='')=>[n>1?`Vender ${V(n).replace('duas','dois')} jogadores de até ${i} anos`:`Vender um jogador de até ${i} anos`,d||(n>1?'Na mesma temporada, com valor':'Transferência com valor'),['vende',i,n]],
lucro:(d='Vendas maiores que compras')=>['Fechar uma temporada no lucro',d,['lucro']],
fora:(d='Libertadores ou Sul-Americana, como visitante')=>['Vencer fora do Brasil',d,['fora']],
arg:(d='Em qualquer competição')=>['Vencer um time argentino',d,['arg']],
mun:(d='Intercontinental ou Mundial de Clubes')=>['Disputar um Mundial',d,['joga','Copa do Mundo de Clubes|Copa Intercontinental']],
munt:(d='Intercontinental ou Mundial de Clubes')=>['Ser campeão do mundo',d,['tit','Copa do Mundo de Clubes|Copa Intercontinental']],
joga:(k,d='',t)=>[t||'Disputar a '+DA[k].slice(3),d,['joga',NOME[k]]],
sul:(d='Libertadores ou Sul-Americana')=>['Disputar uma copa continental',d,['joga',LB+'|'+SU]],
ou:(a,b,t,d='')=>[t,d,['ou',a[2],b[2]]]};
module.exports=P;
