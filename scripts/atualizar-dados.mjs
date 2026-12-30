// Monta public/data/*.json a partir de fontes oficiais. Uso: npm run dados
//  - Câmara e Senado: APIs de dados abertos (quem está no exercício hoje)
//  - TSE: candidaturas com situação "eleito" em 2022 e 2026
//  - data/manual/*.json: o que não tem API (governadores hoje, ministros, tribunais, Assembleias, fotos)
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { baixarFotos, slug } from './fotos.mjs';

// Data em Brasília: o fuso UTC viraria o dia às 21h.
const HOJE = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const TSE = 'https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand';
const PORTAL_TSE = 'https://dadosabertos.tse.jus.br/dataset/candidatos-';
const cmp = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

async function obter(url) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: { Accept: 'application/json' } });
    if (r.ok) return r;
    if (i === 3) throw new Error(`${r.status} em ${url}`);
    await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)));
  }
}
const manual = async (nome) => JSON.parse(await readFile(`data/manual/${nome}.json`, 'utf8'));

// "MARIA DA SILVA" -> "Maria da Silva"
const MINUSC = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);
const SIGLA = /^(?!(dr|jr|sr|pr)$)[bcdfghjklmnpqrstvwxz]{2,4}$/; // "JHC"
const titulo = (s) => s.toLocaleLowerCase('pt-BR').split(/\s+/).filter(Boolean)
  .map((p, i) => (i && MINUSC.has(p) ? p : SIGLA.test(p) ? p.toUpperCase() : p.replace(/(^|[-'’.(])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('pt-BR'))))
  .join(' ');

const candidatos = new Map(); // "2026/123" -> candidatura, para achar foto e partido de quem está nos arquivos manuais
async function eleitos(ano) {
  const dir = `data/cache/tse${ano}`;
  const csv = `${dir}/consulta_cand_${ano}_BRASIL.csv`;
  if (!existsSync(csv) || process.argv.includes('--baixar')) {
    await mkdir(dir, { recursive: true });
    const zip = `data/cache/c${ano}.zip`;
    await writeFile(zip, Buffer.from(await (await obter(`${TSE}/consulta_cand_${ano}.zip`)).arrayBuffer()));
    // O tar do Windows e do macOS abre .zip; no Linux use unzip.
    if (process.platform === 'linux') execFileSync('unzip', ['-o', zip, '-d', dir]);
    else execFileSync(process.platform === 'win32' ? 'C:/Windows/System32/tar.exe' : 'tar', ['-xf', zip, '-C', dir]);
  }
  const linhas = new TextDecoder('latin1').decode(await readFile(csv)).split(/\r?\n/).filter(Boolean);
  const partir = (l) => l.split(';').map((s) => s.replace(/^"|"$/g, ''));
  const cab = partir(linhas[0]);
  // Só nome, cargo, partido e gênero (para flexionar o cargo) são lidos; o arquivo também traz CPF e e-mail.
  const [uf, cargo, urna, completo, partido, sit, coligacao, sq, genero] = ['SG_UF', 'DS_CARGO', 'NM_URNA_CANDIDATO', 'NM_CANDIDATO', 'SG_PARTIDO', 'DS_SIT_TOT_TURNO', 'SQ_COLIGACAO', 'SQ_CANDIDATO', 'DS_GENERO'].map((c) => cab.indexOf(c));
  const lista = [];
  for (const r of linhas.slice(1).map(partir)) {
    const c = {
      ano, uf: r[uf], cargo: r[cargo], nome: titulo(r[urna]), completo: titulo(r[completo]), partido: r[partido],
      chapa: r[coligacao], sq: r[sq], ela: r[genero] === 'FEMININO',
    };
    if (r[sit].startsWith('ELEITO')) lista.push(c);
    candidatos.set(`${ano}/${c.sq}`, c);
  }
  return lista;
}
const CARGOS = {
  'PRESIDENTE': ['Presidente da República', 'Presidenta da República'],
  'VICE-PRESIDENTE': ['Vice-presidente da República', 'Vice-presidenta da República'],
  'GOVERNADOR': ['Governador', 'Governadora'],
  'VICE-GOVERNADOR': ['Vice-governador', 'Vice-governadora'],
  'SENADOR': ['Senador', 'Senadora'],
  'DEPUTADO FEDERAL': ['Deputado federal', 'Deputada federal'],
  'DEPUTADO ESTADUAL': ['Deputado estadual', 'Deputada estadual'],
  'DEPUTADO DISTRITAL': ['Deputado distrital', 'Deputada distrital'],
};
const cargoDe = (cargo, ela) => CARGOS[cargo][ela ? 1 : 0];

const pedidos = new Map(); // fotos a baixar
const fotoTse = (c) => {
  const arq = `fotos/tse/${c.ano}-${c.sq}.webp`;
  pedidos.set(arq, { ano: c.ano, uf: c.uf, sq: c.sq });
  return arq;
};
const pessoa = (e) => ({
  nome: e.nome, ...(norm(e.nome) !== norm(e.completo) && { completo: e.completo }), partido: e.partido, cargo: cargoDe(e.cargo, e.ela), foto: fotoTse(e),
});

const estados = JSON.parse(await readFile('data/geo/estados.json', 'utf8'));
const [e26, e22, govHoje, tribunais, fed, posses, assembleias, fotos] = await Promise.all([
  eleitos(2026), eleitos(2022), ...['governadores-hoje', 'tribunais', 'federal', 'posses', 'assembleias', 'fotos'].map(manual),
]);

// Completa uma pessoa dos arquivos manuais: "tse" traz foto e partido; as demais fotos vêm de fotos.json.
function completar({ tse, fotoTribunal, ...p }) {
  const c = tse && candidatos.get(tse);
  if (tse && !c) throw new Error(`Candidatura ${tse} (${p.nome}) não existe no TSE`);
  if (c) {
    p.foto = fotoTse(c);
    p.partido ??= c.partido;
    const cargo = { 'Governo': 'GOVERNADOR', 'Vice-governo': 'VICE-GOVERNADOR' }[p.cargo];
    if (cargo) p.cargo = cargoDe(cargo, c.ela);
    return p;
  }
  const f = fotoTribunal ? fotos.tribunais[fotoTribunal] : fotos.pessoas[p.nome];
  if (!f) return p;
  const arq = `fotos/oficiais/${slug(fotoTribunal ? `tj-${fotoTribunal}` : p.nome)}.webp`;
  pedidos.set(arq, { url: f.url, corte: f.corte });
  return { ...p, foto: arq, credito: { texto: f.credito, url: f.pagina } };
}
const completarGrupo = (g) => ({ ...g, pessoas: g.pessoas.map(completar) });

// O site separa os mandatos 2023-2026 ("hoje") e 2027-2030 ("proximo").
// Depois da posse do Congresso, a Câmara e o Senado só devolvem a nova composição: ela vai
// para "proximo", e "hoje" fica como foi gravado na última atualização antes da posse.
const virou = HOJE >= posses.congresso.data;
const congelado = async (uf) => JSON.parse(await readFile(`public/data/${uf}.json`, 'utf8')).hoje;

const deputadas = new Set((await (await obter('https://dadosabertos.camara.leg.br/api/v2/deputados?siglaSexo=F&itens=200')).json()).dados.map((d) => d.id));
const deputados = [];
for (let url = 'https://dadosabertos.camara.leg.br/api/v2/deputados?itens=100&ordem=ASC&ordenarPor=nome'; url;) {
  const j = await (await obter(url)).json();
  deputados.push(...j.dados);
  url = j.links.find((l) => l.rel === 'next')?.href;
}
const senadores = (await (await obter('https://legis.senado.leg.br/dadosabertos/senador/lista/atual.json')).json())
  .ListaParlamentarEmExercicio.Parlamentares.Parlamentar.map(({ IdentificacaoParlamentar: i, Mandato: m }) => ({
    uf: m.UfParlamentar,
    ela: i.SexoParlamentar === 'Feminino',
    nome: i.NomeParlamentar,
    completo: i.NomeCompletoParlamentar,
    partido: i.SiglaPartidoParlamentar,
    foto: i.UrlFotoParlamentar?.replace('http:', 'https:'),
    url: i.UrlPaginaParlamentar?.replace('http:', 'https:'),
    fim: m.SegundaLegislaturaDoMandato.DataFim,
    suplente: m.DescricaoParticipacao !== 'Titular',
    primeiroSuplente: [m.Suplentes?.Suplente].flat().find((s) => s?.DescricaoParticipacao?.startsWith('1'))?.NomeParlamentar,
  }));

const F = {
  camara: { nome: 'Câmara dos Deputados, Dados Abertos', url: 'https://dadosabertos.camara.leg.br/', consulta: HOJE },
  senado: { nome: 'Senado Federal, Dados Abertos', url: 'https://legis.senado.leg.br/dadosabertos/', consulta: HOJE },
  tse26: { nome: 'TSE, candidatos eleitos em 2026', url: `${PORTAL_TSE}2026`, consulta: HOJE },
  tse22: { nome: 'TSE, candidatos eleitos em 2022', url: `${PORTAL_TSE}2022`, consulta: HOJE },
};

const mesaCamara = {
  titulo: 'Mesa Diretora da Câmara',
  pessoas: (await (await obter(`https://dadosabertos.camara.leg.br/api/v2/legislaturas/${virou ? 58 : 57}/mesa`)).json()).dados
    .filter((d) => !d.dataFim || d.dataFim > HOJE).sort((a, b) => a.codTitulo - b.codTitulo)
    .map((d) => ({ nome: d.nome, cargo: d.titulo, partido: d.siglaPartido, uf: d.siglaUf, foto: d.urlFoto })),
  fonte: F.camara,
};
const ordinal = (s) => s.charAt(0) + s.slice(1).toLowerCase().replace(/(^|[ -])(presidente|vice|secret|suplente)/g, (m, a, b) => a + b[0].toUpperCase() + b.slice(1));
const mesaSenado = {
  titulo: 'Mesa Diretora do Senado',
  pessoas: (await (await obter('https://legis.senado.leg.br/dadosabertos/composicao/mesaSF.json')).json())
    .MesaSenado.Colegiados.Colegiado[0].Cargos.Cargo.map((c) => {
      const nome = c.NomeParlamentar.replace(/^Senadora? /, '');
      const s = senadores.find((x) => x.nome === nome);
      return { nome, cargo: ordinal([c.Cargo].flat()[0]), partido: s?.partido, uf: s?.uf, foto: s?.foto };
    }),
  fonte: F.senado,
};
const depHoje = (d) => ({ nome: d.nome, cargo: cargoDe('DEPUTADO FEDERAL', deputadas.has(d.id)), partido: d.siglaPartido, uf: d.siglaUf, foto: d.urlFoto, url: `https://www.camara.leg.br/deputados/${d.id}` });
const senHoje = (s) => ({
  nome: s.nome, cargo: cargoDe('SENADOR', s.ela), partido: s.partido, uf: s.uf, foto: s.foto, url: s.url,
  obs: `${s.suplente ? 'Suplente em exercício. ' : ''}Mandato até ${s.fim.slice(8)}/${s.fim.slice(5, 7)}/${s.fim.slice(0, 4)}`,
});
// Quem segue no Senado até 2031, avisando quando foi eleito para outro cargo.
// O nome completo nem sempre é igual nas duas bases; o de urna com a UF cobre o resto.
const novoCargo = new Map(e26.filter((e) => /^(VICE-)?(GOVERNADOR|PRESIDENTE)$/.test(e.cargo)).flatMap((e) => [[norm(e.completo), e], [`${norm(e.nome)}/${e.uf}`, e]]));
const senContinua = (s) => {
  const n = novoCargo.get(norm(s.completo)) ?? novoCargo.get(`${norm(s.nome)}/${s.uf}`);
  const base = senHoje(s);
  if (n) base.obs = `${s.ela ? 'Eleita' : 'Eleito'} em 2026: ${cargoDe(n.cargo, n.ela).toLowerCase()} (${n.uf}). Se assumir, a vaga fica com a suplência${s.primeiroSuplente ? `: ${s.primeiroSuplente}` : ''}.`;
  return base;
};
const senEleito = (e) => ({ ...pessoa(e), uf: e.uf, obs: 'Mandato até 31/01/2035' });
const chapa = (lista, uf, titular) => ['', 'VICE-'].map((v) => lista.find((e) => e.uf === uf && e.cargo === v + titular)).filter(Boolean);

// Quem chefia cada poder: aparece nos cartões sobre o mapa.
const doGrupo = (g) => g.pessoas.slice(0, 1).map(({ nome, cargo, partido, foto }) => ({ nome, cargo, partido, foto }));
const aEscolher = (cargo) => ({ cargo, nome: 'A escolher', obs: 'Eleição interna após a posse' });

const saida = {};
const indice = [];
for (const { id, sigla: uf, nome, regiao } of estados) {
  const doUf = (l) => l.filter((x) => x.uf === uf);
  const distrital = uf === 'DF';
  const casa = distrital ? 'Câmara Legislativa' : 'Assembleia Legislativa';
  const depNome = distrital ? 'Deputados distritais' : 'Deputados estaduais';
  const cargoLocal = distrital ? 'DEPUTADO DISTRITAL' : 'DEPUTADO ESTADUAL';
  const governo = distrital ? 'Governo do Distrito Federal' : 'Governo do estado';
  const casaDe = distrital ? 'da Câmara Legislativa' : 'da Assembleia Legislativa';
  const g = completarGrupo(govHoje.estados[uf]);
  const mesa = completarGrupo(assembleias.estados[uf]);
  mesa.pessoas[0].cargo = `Presidente ${casaDe}`;
  const tj = structuredClone(tribunais.hoje[uf]);
  if (tribunais.proximo[uf]) tj.nota += ` Direção seguinte, já eleita: ${tribunais.proximo[uf].nota[0].toLowerCase()}${tribunais.proximo[uf].nota.slice(1)}`;
  tj.pessoas[0].fotoTribunal = uf; // a foto do Consepre é a de quem preside hoje
  const tribunal = ({ inicio, ...t }) => [completarGrupo({ titulo: 'Tribunal de Justiça', ...t })];
  const mesaNova = assembleias.proximo?.[uf] && completarGrupo(assembleias.proximo[uf]);
  if (mesaNova) mesaNova.pessoas[0].cargo = `Presidente ${casaDe}`;
  const locais = (l) => doUf(l).filter((e) => e.cargo === cargoLocal).map(pessoa).sort(cmp);
  const posseLocal = posses.assembleias[uf] ?? posses.assembleias.padrao;
  const dados = {
    uf, nome, regiao: regiao.nome, codigoIbge: id,
    inicio: { executivo: posses.governador.data, legislativo: posses.congresso.data, judiciario: tribunais.proximo[uf]?.inicio ?? posses.governador.data },
    hoje: {
      executivo: [{ titulo: governo, ...g }],
      legislativo: [
        { titulo: `Presidência ${casaDe}`, ...mesa },
        { titulo: 'Senadores', pessoas: doUf(senadores).map(senHoje).sort(cmp), fonte: F.senado },
        { titulo: 'Deputados federais', pessoas: doUf(deputados.map(depHoje)).sort(cmp), fonte: F.camara },
        { titulo: depNome, nota: `Eleitos em 2022 para a ${casa}. Licenças e suplentes em exercício não aparecem nesta lista.${posseLocal.data < posses.congresso.data ? ` Quem foi eleito em 2026 assume em ${posseLocal.data.split('-').reverse().join('/')}.` : ''}`, pessoas: locais(e22), fonte: F.tse22 },
      ],
      judiciario: tribunal(tj),
    },
    proximo: {
      executivo: [{
        titulo: governo, nota: posses.governador.texto,
        pessoas: chapa(e26, uf, 'GOVERNADOR').map(pessoa), fonte: F.tse26,
      }],
      legislativo: [
        ...(mesaNova ? [{ titulo: `Presidência ${casaDe}`, ...mesaNova }] : []),
        virou ? { titulo: 'Senadores', pessoas: doUf(senadores).map(senHoje).sort(cmp), fonte: F.senado } : { titulo: 'Senadores', nota: posses.congresso.texto, pessoas: [...doUf(e26).filter((e) => e.cargo === 'SENADOR').map(senEleito), ...doUf(senadores).filter((s) => s.fim > '2027-12-31').map(senContinua)].sort(cmp), fonte: F.tse26 },
        virou ? { titulo: 'Deputados federais', pessoas: doUf(deputados.map(depHoje)).sort(cmp), fonte: F.camara } : { titulo: 'Deputados federais', nota: posses.congresso.texto, pessoas: doUf(e26).filter((e) => e.cargo === 'DEPUTADO FEDERAL').map(pessoa).sort(cmp), fonte: F.tse26 },
        { titulo: depNome, nota: posseLocal.texto, pessoas: locais(e26), fonte: F.tse26 },
      ],
      judiciario: tribunal(tribunais.proximo[uf] ?? { ...tj, nota: `${tj.nota} A gestão atual continua em 2027.` }),
    },
  };
  const chefiaTj = (t) => doGrupo(t).map((p) => ({ ...p, cargo: 'Presidência do Tribunal de Justiça' }));
  dados.hoje.chefes = { executivo: doGrupo(g), legislativo: doGrupo(mesa), judiciario: chefiaTj(dados.hoje.judiciario[0]) };
  dados.proximo.chefes = {
    executivo: doGrupo(dados.proximo.executivo[0]), legislativo: mesaNova ? doGrupo(mesaNova) : [aEscolher(`Presidência ${casaDe}`)], judiciario: chefiaTj(dados.proximo.judiciario[0]),
  };
  if (virou) dados.hoje = await congelado(uf);
  saida[uf] = dados;
  indice.push({ uf, nome, regiao: regiao.nome });
}

const doCongresso = [
  mesaSenado,
  mesaCamara,
  { titulo: 'Senado Federal', pessoas: senadores.map(senHoje).sort(cmp), fonte: F.senado },
  { titulo: 'Câmara dos Deputados', pessoas: deputados.map(depHoje).sort(cmp), fonte: F.camara },
];
const br = {
  uf: 'BR', nome: 'Brasil',
  inicio: { executivo: posses.presidente.data, legislativo: posses.congresso.data, judiciario: posses.presidente.data },
  hoje: {
    executivo: fed.hoje.executivo.map(completarGrupo),
    legislativo: doCongresso,
    judiciario: fed.judiciario.map(completarGrupo),
  },
  proximo: {
    executivo: [
      { titulo: 'Presidência da República', nota: posses.presidente.texto, pessoas: chapa(e26, 'BR', 'PRESIDENTE').map(pessoa), fonte: F.tse26 },
      ...fed.proximo.executivo.map(completarGrupo),
    ],
    legislativo: virou ? doCongresso : [
      { titulo: 'Senado Federal', nota: posses.congresso.texto, pessoas: [...e26.filter((e) => e.cargo === 'SENADOR').map(senEleito), ...senadores.filter((s) => s.fim > '2027-12-31').map(senContinua)].sort(cmp), fonte: F.tse26 },
      { titulo: 'Câmara dos Deputados', nota: posses.congresso.texto, pessoas: e26.filter((e) => e.cargo === 'DEPUTADO FEDERAL').map((e) => ({ ...pessoa(e), uf: e.uf })).sort(cmp), fonte: F.tse26 },
    ],
    judiciario: fed.judiciario.map(completarGrupo),
  },
};
const stf = doGrupo(br.hoje.judiciario[0]).map((p) => ({ ...p, cargo: 'Presidente do Supremo Tribunal Federal' }));
const chefiaCongresso = [[mesaSenado, 'Presidente do Senado Federal'], [mesaCamara, 'Presidente da Câmara dos Deputados']].flatMap(([m, cargo]) => (m.pessoas.length ? doGrupo(m).map((p) => ({ ...p, cargo })) : [aEscolher(cargo.replace('Presidente', 'Presidência'))]));
br.hoje.chefes = {
  executivo: doGrupo(br.hoje.executivo[0]),
  legislativo: chefiaCongresso,
  judiciario: stf,
};
br.proximo.chefes = {
  executivo: doGrupo(br.proximo.executivo[0]), legislativo: virou ? chefiaCongresso : [aEscolher('Presidência do Senado Federal'), aEscolher('Presidência da Câmara dos Deputados')], judiciario: stf,
};
if (virou) br.hoje = await congelado('BR');
saida.BR = br;

const { baixadas, falhas } = await baixarFotos(pedidos);
if (falhas.length) console.warn(`Fotos que não vieram (${falhas.length}):\n  ${falhas.slice(0, 20).join('\n  ')}`);
await mkdir('public/data', { recursive: true });
for (const [uf, dados] of Object.entries(saida)) {
  // Referência a foto que não baixou sai do arquivo; o site mostra as iniciais.
  const texto = JSON.stringify(dados, (k, v) => (k === 'foto' && v?.startsWith('fotos/') && !existsSync(`public/${v}`) ? undefined : v));
  await writeFile(`public/data/${uf}.json`, texto);
}
await writeFile('public/data/indice.json', JSON.stringify({ atualizado: HOJE, estados: indice.sort(cmp) }));

console.log(`Atualizado em ${HOJE}: ${senadores.length} senadores e ${deputados.length} deputados em exercício; ${e26.length} eleitos em 2026; ${baixadas} fotos novas.`);
for (const { uf } of indice) {
  const faltam = [];
  if (!govHoje.estados[uf]?.pessoas?.length) faltam.push('governo hoje');
  if (!tribunais.hoje[uf]?.pessoas?.length) faltam.push('tribunal');
  if (faltam.length) console.warn(`  ${uf}: falta ${faltam.join(' e ')}`);
}
