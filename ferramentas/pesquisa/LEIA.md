# Pesquisa de um clube

A pesquisa é feita só quando o treinador começa uma carreira e manda o pedido que o app gera (Início ou Clube > Pesquisa do clube).
O resultado é um arquivo por clube, `pesquisa/<id do clube no patch>.json`. O app busca o arquivo da carreira aberta e o usa por cima
do que já sabia. Carreiras criadas antes disso só passam a usar se o treinador tocar em "Usar nesta carreira".

`exemplo-csa.json` é um exemplo curto, feito para testar o formato. Não está no app. Uma pesquisa de verdade é bem maior.

## Passo a passo

1. Ler o pedido, a memória do projeto e a versão do app que está no ar (outra conversa pode ter publicado).
2. Pesquisar. Buscar em português, com o ano atual, e abrir as matérias. A Wikipédia serve para começar, não para fechar um fato: ela costuma listar vice como título.
3. Anotar cada fato com o link. Data, placar, título e capacidade precisam de duas fontes que concordem.
4. Escrever o arquivo. Primeiro os fatos, depois as falas, que nascem dos fatos.
5. `node ferramentas/pesquisa/confere.cjs pesquisa/<id>.json` até não sobrar erro, e resolver os avisos.
   Se o estadual do clube ainda não tem os campeões desde 2010 no mural (`MCR`, `MVR` e `MSR` no `index.html`), incluir com duas fontes.
6. Abrir uma carreira do clube no app, ler 15 posts com comentários e 5 coletivas. Trocar o que serviria para qualquer clube.
7. Rodar `testes/`, publicar o arquivo ao lado do `index.html` (só os arquivos que mudaram) e abrir o pull request.

## Onde pesquisar

- Portais e rádios da cidade são a melhor fonte do dia a dia e do jeito de falar. Depois ge, Lance, Gazeta Esportiva, Trivela, Placar e o site do clube.
- Transfermarkt (jogos e gols por jogador) e Instagram (legendas reais) podem estar bloqueados na nuvem. Nesse caso, o caminho é o navegador embutido no computador do treinador, com o app do Claude aberto. Só vale pedir se o clube não tem recordes em `hist/clubes.json`.

## Campos

| Campo | O que é |
|---|---|
| `v`, `id`, `clube`, `em` | 1, id no patch, nome igual ao do patch, data da pesquisa (AAAA-MM-DD) |
| `apelido` | `[apelido com artigo, nome do torcedor no masculino, # sem o sinal, fundação MM-DD]`. Se o clube não usa # nos posts, deixar `""`: as legendas saem sem nenhuma |
| `nome` | nome completo com artigo: `"o Centro Sportivo Alagoano"` |
| `cidade` | cidade |
| `rivais` | nomes iguais aos do patch, o maior primeiro |
| `femininos` | clubes que pedem "a" e que o app ainda trata por "o", com o nome do patch (`["URT"]`). Vale só nas carreiras deste clube |
| `estadio` | `[nome, capacidade, segundo estádio, capacidade]` (os dois últimos são opcionais) |
| `socios` | número de sócios publicado na imprensa; sem fonte, não colocar |
| `sociosIni` | número baixo para começar a carreira, quando não há número publicado. O app avisa que não é oficial |
| `sem` | assunto que ele não usa no jogo: `["base"]` tira dos comentários prontos as falas sobre base |
| `visual` | `e` emoji do mascote, `s` listras do perfil (`l` verticais, `h` horizontais), `l` lema em duas linhas curtas, `c` duas cores se as do patch estiverem erradas, `h` corações do time se os do patch não baterem com as cores do clube (`"💙🖤"`) |
| `datas` | `[AAAA-MM-DD, manchete, complemento, texto, competição da taça]`. O texto completa "Há 9 anos, ..." e começa em minúscula. Só coisa boa de lembrar |
| `imprensa` | `[tipo, nome do veículo]`, com tipo rádio, TV, site ou jornal |
| `falas` | comentários da torcida, abaixo |
| `legendas` | frases da casa que entram no fim da legenda, por tipo de post |
| `perguntas` | perguntas da coletiva, abaixo |
| `resumo` | `[título, texto]`: o que o treinador lê sobre o clube. De 4 a 7 blocos |
| `fontes` | `[título, link https]` |

### falas

`{tipo: {grupo: [falas]}}`

- Tipos: `V` `E` `D` (resultado), `claV` `claD` (classificou, caiu), `dia` (dia de jogo), `new` (reforço), `out` (saída), `ren` (renovação), `inj` (lesão), `cup` (título), `up` (acesso), `mar` (marco), `coach` (técnico novo), `mem` (datas e memórias).
- Grupos: `a` elogio, `b` crítica, `n` pergunta ou conversa, `z` zoeira com o adversário (só em V, E e D).
- Condição, se precisar, depois de dois pontos: `a:cl` clássico, `a:casa`, `a:fora`, `a:gol` (3 ou mais de diferença), `a:bom` e `a:mau` (fase do time).
- Resposta de outro torcedor: `fala ~ resposta > quem comentou volta ; outra resposta`.
- Campos: `{A}` autor do gol, `{gk}` goleiro, `{N}` adversário, `{O}` adversário com artigo, `{dO}` "do Fulano", `{f}` e `{g}` gols a favor e contra, `{k}` treinador, `{pn}` primeiro nome do jogador do post, `{H}` corações do time. Se o campo não existir no post, a fala não entra.
- Fala que só faz sentido no estádio (calor da cidade, setor, portão) vai em `a:casa`, `b:casa`, `n:casa` ou `z:casa`. Em `dia` o app não sabe se o jogo é em casa: fala e legenda servem para os dois.
- Não usar `|` nem `~` no texto.

Pelo menos 12 falas em V, E e D, com elogio e crítica, e 5 nos outros tipos que usar.

### legendas

Mesmos tipos, mais `V:cl`, `E:cl` e `D:cl`, `bday` (aniversário do clube) e `hist`. Uma frase curta, que o clube diria. Trecho curto de grito pode; letra inteira de música, não.

### perguntas

```json
{"q": "{k}, pergunta?", "quando": ["depois", "D"], "r": {"a": ["Resposta. *Trecho que vira manchete*."]}}
```

- `quando` (todas têm que valer): `antes`, `depois`, `V`, `E`, `D`, `casa`, `fora`, `classico`, `bom` (3 vitórias seguidas), `mau` (3 jogos sem vencer), `nunca` (pergunta aposentada: fica na lista para não mudar a posição das outras).
- `r`: pelo menos 4 tons por pergunta. a acalmar, e explicar, g agradecer, n desconversar, s assumir, l elogiar, t motivar, f prometer, z sonhar, j comemorar, w lamentar, u se emocionar, v desabafar, k pedir desculpa, c cobrar, r rebater, p provocar, x ser direto, b brincar, i ironizar.
- Campos: `{k}`, `{O}`, `{dO}`, `{aO}`, `{fan}` ("a torcida azulina").
- **A posição na lista é o que fica salvo na carreira. Depois de publicada, a lista só cresce no fim: nunca reordenar nem apagar.** O mesmo vale para as respostas de cada tom.
- O treinador ainda não sabe o que vai acontecer na carreira. A pergunta fala do clube, da cidade e do passado, não de algo que talvez não aconteça no jogo dele.

Pelo menos 12 perguntas, cobrindo antes, vitória, derrota e clássico.

## Regras de texto

- Teste de cada fala: se servir para outro clube trocando o nome, reescrever.
- Escrever como gente: frase curta, erro nenhum de propósito, sem discurso. O app já abrevia e troca maiúsculas sozinho.
- Veículo real pode. Jornalista real não, nem frase inventada na boca de pessoa real. O que alguém disse de verdade só entra em `resumo`, com fonte.
- Nada de ofensa, preconceito, violência de torcida ou tragédia como piada.
- Assunto que muda (presidente, técnico, dívida) fica em `resumo` com a data, não em fala que vai aparecer daqui a oito temporadas.

## Histórias, títulos e recordes

- Sem histórias em `historias.json`: escrever seis, de oito capítulos, com os tipos de conferência que a função `stOk` conhece. Ver `ferramentas/historias/`. O arquivo é de todos os clubes: juntar, nunca substituir.
- Sem entrada em `hist/clubes.json`: juntar títulos até 2025 e os maiores em jogos, gols e assistências, no formato dos outros clubes.
