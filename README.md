# Modo Carreira FC 27

Aplicativo para acompanhar o Modo Carreira (treinador) no EA FC 27 com o patch de clubes brasileiros.

## Como abrir

- **GitHub Pages:** em *Settings → Pages*, escolha a branch `main` e a pasta `/ (root)`. O app fica em `https://pcastilho231998.github.io/Modo-Carreira/`.
- **No computador:** sirva a pasta com um servidor local (por exemplo `python -m http.server`) e abra `http://localhost:8000`. Abrir o `index.html` direto do disco não carrega a base, porque o navegador bloqueia `fetch` em `file://`.

Fora do Claude, as carreiras ficam salvas no navegador (localStorage) e a leitura de fotos da tela do jogo não funciona. A sincronização com a conta só funciona dentro do Artifact no Claude.

## Arquivos

- `index.html`: o aplicativo inteiro.
- `base.json`: ligas, clubes e jogadores do patch. A coluna `nasc` é o nascimento em dias desde 01/01/1970.
- `img/`: escudos, fotos dos jogadores e bandeiras (data URIs em JSON).
  As fotos ficam em `img/fotos/`, um arquivo por clube brasileiro ou grande e os demais juntados por liga. `carreira.json` traz as da carreira atual e `indice.json` diz em que arquivo está cada clube; os dois são gerados por `ferramentas/montar_fotos.py`.
  `viagens.json` traz o mapa da América do Sul e a cidade de cada clube (coordenadas da Wikipédia), usado só na tela Viagens.
  Em `trofeus.json`, as taças da Libertadores ([foto de Phill ad](https://commons.wikimedia.org/wiki/File:Ta%C3%A7aLibertadores2024.jpg)) e da Sul-Americana ([foto de ChapeTerror](https://commons.wikimedia.org/wiki/File:Ta%C3%A7a_da_Copa_Sul-Americana_de_2016.jpg)) vêm do Wikimedia Commons, licença [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.pt), com o fundo retirado e a cor ajustada.
  `camisa.json` guarda só as dobras e a sombra de uma camisa (foto gratuita 673898607 do Adobe Stock); as cores e o desenho são feitos no app. `marcas.json` traz os logos dos patrocinadores, em cores e em uma cor só para a camisa. As marcas pertencem às empresas e os contratos do app são inventados.
- `historias.json`: histórias para começar uma carreira, por clube (gerado por `ferramentas/historias/gera.js`).
- `pesquisa/`: um arquivo por clube, com imprensa, torcida, datas e perguntas da coletiva. Nasce quando uma carreira começa e o pedido do app é enviado; formato e conferência em `ferramentas/pesquisa/`.
- `hist/`: títulos e maiores jogadores/artilheiros dos clubes das Séries A e B. As fotos deles ficam em `hist/fotos/`, um arquivo por clube (o número é o campo `tm` do clube em `clubes.json`).
- `ferramentas/`: scripts para regenerar a base e as imagens quando o patch for atualizado.
- `testes/`: abre o app num navegador e confere salvamento, contratos, idade, tabela, telas, fotos, menu, planejamento, escalação, coletiva, próximo jogo, pré-contrato e telas do clube, com uma carreira de exemplo.

## Testes

```
cd testes
npm install
npx playwright install chromium
npm test
```

Os testes criam uma carreira fictícia do zero e usam uma conta de mentira, então não leem nem gravam dados reais.
