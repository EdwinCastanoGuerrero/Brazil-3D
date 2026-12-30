# Brasil em 3D

**Acesse o site: https://edwincastanoguerrero.github.io/Brazil-3D/**

Mapa 3D do Brasil para uso acadêmico e estudo. Ao clicar em um estado, o site mostra quem ocupa o Executivo, o Legislativo e o Judiciário, com foto e cargo.

## Apresentação do sistema

![Demonstração do Brasil em 3D: escolha de um estado, troca entre os três poderes e janela de explicação](public/fotos/video3d.gif)

- **Mapa 3D por região:** clique em um estado, ou escolha pelo nome em "Ir para", e o mapa se aproxima dele.
- **Três poderes:** abas do Executivo, do Legislativo e do Judiciário, para o país e para cada estado.
- **Dois mandatos:** 2023 a 2026 e 2027 a 2030. O site abre no que está em vigor.
- **Explicação:** a janela "O que são os três poderes?" resume cada poder e mostra o caminho de uma lei real, a Ficha Limpa.
- **Fontes:** cada lista informa de onde veio o dado e quando foi consultado.

## Tecnologias

| Tecnologia | Uso no projeto |
| --- | --- |
| [Three.js](https://threejs.org/) | desenha o mapa 3D e trata os cliques nos estados |
| [GSAP](https://gsap.com/) | anima a câmera, os estados e o painel |
| GLTF (`.glb`) | formato do modelo do mapa, em `public/models/brasil.glb` |
| HTML, CSS e JavaScript | página e painel, sem framework |
| [Vite](https://vite.dev/) | servidor de desenvolvimento e geração do site |
| [Node.js](https://nodejs.org/) | scripts que atualizam os dados, geram o modelo e publicam |
| sharp, TopoJSON e polylabel | tratam as fotos, a malha do IBGE e a posição das siglas |
| GitHub Pages | hospedagem do site |

## Rodar em outro computador

Você precisa de:

- [Node.js](https://nodejs.org/) 20.19 ou mais novo na versão 20, ou 22.12 em diante (o npm vem junto);
- [Git](https://git-scm.com/);
- um navegador com WebGL, como Chrome, Edge ou Firefox atualizados.

No terminal, rode:

```bash
git clone https://github.com/EdwinCastanoGuerrero/Brazil-3D.git
cd Brazil-3D
npm install
npm run dev
```

Depois abra http://127.0.0.1:5173. Para parar, use `Ctrl + C` no terminal. O modelo 3D, os dados e as fotos já vêm no repositório, então não é preciso rodar mais nada.

Sem Git, use **Code > Download ZIP** no GitHub, extraia a pasta e rode os dois últimos comandos dentro dela.

Se o PowerShell do Windows recusar o `npm` com a mensagem de que a execução de scripts está desabilitada, use `npm.cmd` no lugar de `npm` ou abra o Prompt de Comando.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | abre o site no seu computador |
| `npm run build` | gera o site em `dist/` |
| `npm run preview` | mostra o site gerado em `dist/` |
| `npm run dados` | atualiza as pessoas e as fotos |
| `npm run modelo` | recria o modelo 3D |
| `npm run publicar` | envia o site para o GitHub Pages |

## Pastas

| Pasta | Conteúdo |
| --- | --- |
| `src/` | código do site |
| `scripts/` | atualização dos dados, modelo 3D e publicação |
| `data/manual/` | dados conferidos à mão, com fonte |
| `data/geo/` | malha dos estados do IBGE |
| `public/` | modelo, dados e fotos usados pelo site |

## Publicar

```powershell
npm run publicar
```

O comando gera o site e envia o resultado para o branch `gh-pages`, que o GitHub Pages publica. Enviar mudanças só para a `main` não atualiza o site. É preciso ter permissão de escrita no repositório.

## Atualizar os dados

```powershell
npm run dados
```

O comando busca de novo a Câmara e o Senado, relê os eleitos no TSE, baixa as fotos que faltam e grava `public/data/`. Com `node scripts/atualizar-dados.mjs --baixar`, ele também baixa de novo os arquivos do TSE. Na primeira vez em cada computador, eles são baixados sozinhos e ocupam cerca de 64 MB em `data/cache/`.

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
- Em alguns Tribunais de Justiça, a data de posse da nova direção não foi localizada. Neles, o site muda de direção em 01/03/2027.
- Os presidentes dos tribunais superiores são os de setembro de 2026.
- O arquivo do TSE contém CPF e e-mail. Ele fica só em `data/cache/`, que não deve ser publicado.

## Fontes

Malha: IBGE. Pessoas: Câmara, Senado, TSE, Consepre, Unale e páginas oficiais. Fotos: TSE, Câmara, Senado, Consepre e Wikimedia Commons, com crédito em cada lista. As do Commons têm licença própria; mantenha o crédito ao reutilizar.

## Modelo 3D

`npm run modelo` recria o `.glb` a partir da malha do IBGE em `data/geo/`.

## Explicação dos três poderes

O texto da janela "O que são os três poderes?" e o resumo no alto de cada aba ficam em `src/poderes.js`, com os artigos da Constituição em que se baseiam.

As cores das regiões ficam em `src/regioes.js`. As janelas "O que são os três poderes?" e "Sobre" são montadas em `src/janelas.js`.
