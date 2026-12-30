# Brasil em 3D

**Acesse o site: https://edwincastanoguerrero.github.io/Brazil-3D/**

Mapa 3D do Brasil para estudo. Ao clicar em um estado, o site mostra quem ocupa o Executivo, o Legislativo e o Judiciário, com foto e cargo. Feito com Three.js, GSAP e um modelo GLTF (`public/models/brasil.glb`).

## Abrir no computador

```powershell
npm install
npm run dev
```

Depois abra http://127.0.0.1:5173. Para gerar a versão de publicação, use `npm run build` (sai em `dist/`).

## Publicar

```powershell
npm run publicar
```

O comando gera o site e envia o resultado para o branch `gh-pages`, que o GitHub Pages publica. Enviar mudanças só para a `main` não atualiza o site.

## Atualizar os dados

```powershell
npm run dados
```

O comando busca de novo a Câmara e o Senado, relê os eleitos no TSE, baixa as fotos que faltam e grava `public/data/`. Com `node scripts/atualizar-dados.mjs --baixar`, ele também baixa de novo os arquivos do TSE.

O que não tem fonte automática fica em `data/manual/`, com fonte e data de consulta:

| Arquivo | Conteúdo | Quando trocar |
| --- | --- | --- |
| `governadores-hoje.json` | governadores e vices do mandato 2023 a 2026 | até a posse de 06/01/2027 |
| `federal.json` | presidente, ministros, STF e tribunais superiores | ministros de 2027 (`proximo`) e trocas no STF |
| `assembleias.json` | presidentes das Assembleias | depois da eleição das Mesas, em geral em fevereiro de 2027: criar `proximo` com o mesmo formato de `estados` |
| `tribunais.json` | direção dos Tribunais de Justiça, atual e eleita | janeiro e fevereiro de 2027 |
| `posses.json` | datas de posse, que definem quando o site muda de mandato | próxima eleição |
| `fotos.json` | fotos fora do TSE, com crédito | quando trocar a pessoa |

- `"tse": "2026/123"` liga a pessoa à candidatura no TSE; dela vêm a foto e, se faltar, o partido.
- Ao trocar quem preside um tribunal, atualize também a foto em `fotos.json` e apague o arquivo antigo em `public/fotos/oficiais/`.
- As duas opções do painel são os mandatos 2023 a 2026 (`hoje` nos arquivos) e 2027 a 2030 (`proximo`). O site abre sozinho no que está em vigor para cada poder. Para simular outro dia em desenvolvimento, use `?data=2027-02-01` no endereço.
- Rode `npm run dados` uma última vez em janeiro de 2027. A partir de 01/02/2027, o comando mantém 2023 a 2026 como estava e grava a nova composição da Câmara e do Senado em 2027 a 2030.
- Quem não tem foto aparece com as iniciais.

## Limites conhecidos

- A lista de deputados estaduais em exercício é a dos eleitos em 2022. Licenças, trocas e suplentes não aparecem.
- Alguns governos e Assembleias foram conferidos por imprensa ou Wikipédia; a fonte aparece no site.
- Os presidentes dos tribunais superiores são os de setembro de 2026.
- O arquivo do TSE contém CPF e e-mail. Ele fica só em `data/cache/`, que não deve ser publicado.

## Fontes

Malha: IBGE. Pessoas: Câmara, Senado, TSE, Consepre, Unale e páginas oficiais. Fotos: TSE, Câmara, Senado, Consepre e Wikimedia Commons, com crédito em cada lista. As do Commons têm licença própria; mantenha o crédito ao reutilizar.

## Modelo 3D

`npm run modelo` recria o `.glb` a partir da malha do IBGE em `data/geo/`.

## Explicação dos três poderes

O texto da janela "O que são os três poderes?" e o resumo no alto de cada aba ficam em `src/poderes.js`, com os artigos da Constituição em que se baseiam.

As cores das regiões ficam em `src/regioes.js`. As janelas "O que são os três poderes?" e "Sobre" são montadas em `src/janelas.js`.
