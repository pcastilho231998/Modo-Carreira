/* atalhos de capítulo para clubes das Séries C e D (complementa pecas.js) */
const p=require('./pecas.js');
const CB='Copa do Brasil',PA='Campeonato Paulista',CA='Campeonato Carioca',MI='Campeonato Mineiro',SC='Campeonato Catarinense',PE='Campeonato Pernambucano',NE='Copa do Nordeste',VE='Copa Verde';
const s=(t,d,g,h,c,r,v)=>({t,d:{C:'Confortável',E:'Equilibrado',D:'Difícil'}[d],g,h,c,r,v});
const sb=(k,d='')=>[`Subir para a Série ${k}`,d,['sobe',k]];
const lg=(k,n,d='',x)=>[x||`Terminar no G-${n} da Série ${k}`,d,['liga',k,n]];
const mm=(d='')=>['Chegar ao mata-mata da Série D',d,['liga','D',8]];
const fica=(k,d='')=>[`Permanecer na Série ${k}`,d,['liga',k,k==='C'?20:16]];
const top=(k,n,d='')=>[`Terminar entre os ${n} primeiros da Série ${k}`,d,['liga',k,n]];
const cb=(n,d='')=>[{2:'Passar da segunda fase da Copa do Brasil',3:'Chegar às oitavas da Copa do Brasil',4:'Chegar às quartas da Copa do Brasil',5:'Chegar à semifinal da Copa do Brasil',6:'Chegar à final da Copa do Brasil'}[n],d,['copa',CB,n]];
const jcb=(d='')=>['Disputar a Copa do Brasil',d,['joga',CB]];
const est=(c,n,de,d='')=>[{4:'Chegar às quartas ',5:'Chegar à semifinal ',6:'Chegar à final '}[n]+de,d,['copa',c,n]];
const ti=(c,x,d='')=>[x,d,['tit',c]];
const taca=(d='Qualquer competição oficial')=>['Ganhar uma taça',d,['tit','']];
const div=(d='Série D, C ou B')=>['Ser campeão de uma divisão nacional',d,['ou',['cam','D'],['cam','C'],['cam','B']]];
const passa=(a,x)=>[`Terminar na frente ${x}`,'Na mesma liga ou em uma divisão acima',['ou',['fren',a],['acima',a]]];
const GSP='Corinthians|Palmeiras|Santos|São Paulo',GRJ='Flamengo|Fluminense|Vasco da Gama|Botafogo';
module.exports={...p,CB,PA,CA,MI,SC,PE,NE,VE,s,sb,lg,mm,fica,top,cb,jcb,est,ti,taca,div,passa,GSP,GRJ};
