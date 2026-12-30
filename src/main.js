import './estilo.css';
import gsap from 'gsap';
import { criarMapa } from './mapa.js';

const $ = (id) => document.getElementById(id);
const base = import.meta.env.BASE_URL;
const LIMITE = 12; // pessoas mostradas antes de "Mostrar todos"
const estado = { uf: 'BR', periodo: 'hoje', poder: 'executivo' };
const cache = new Map();
let mapa;

const carregar = (arq) => {
  if (!cache.has(arq)) {
    cache.set(arq, fetch(`${base}data/${arq}.json`).then((r) => {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).catch((e) => { cache.delete(arq); throw e; }));
  }
  return cache.get(arq);
};
const criar = (tag, props = {}, ...filhos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...filhos.filter(Boolean));
  return n;
};
const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const dataBr = (iso) => iso.split('-').reverse().join('/');
const link = (href, texto) => criar('a', { href, target: '_blank', rel: 'noopener', textContent: texto });

const PARTICULAS = /^(d[aeo]s?|e|dra?\.?)$/i;
function retrato(p) {
  const partes = p.nome.split(' ').filter((s) => !PARTICULAS.test(s));
  const iniciais = p.obs?.startsWith('Eleição interna') ? '?' : partes[0][0] + (partes.length > 1 ? partes.at(-1)[0] : '');
  const vazio = () => {
    const n = criar('span', { className: 'retrato iniciais', textContent: iniciais });
    n.setAttribute('aria-hidden', 'true');
    return n;
  };
  if (!p.foto) return vazio();
  const src = p.foto.startsWith('fotos/') ? base + p.foto : p.foto;
  const img = criar('img', { className: 'retrato', src, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer' });
  img.onerror = () => img.replaceWith(vazio());
  return img;
}

const PODERES = { executivo: 'Executivo', legislativo: 'Legislativo', judiciario: 'Judiciário' };
function chefes(dados) {
  $('chefes').replaceChildren(...Object.entries(PODERES).flatMap(([poder, rotulo]) => dados.chefes[poder].map((p) => {
    const b = criar('button', { type: 'button' }, retrato(p), criar('span', { className: 'texto' },
      criar('small', { textContent: rotulo }),
      criar('b', { textContent: p.nome }),
      criar('span', { textContent: [p.cargo, p.partido].filter(Boolean).join(', ') }),
      p.obs && criar('span', { textContent: p.obs })));
    b.dataset.chefe = poder;
    b.onclick = () => { estado.poder = poder; mostrar(); };
    return b;
  })));
}

function item(p, destaque) {
  const li = criar('li', { className: destaque ? 'destaque' : '' }, retrato(p));
  const nome = criar('b');
  nome.append(p.url ? link(p.url, p.nome) : p.nome);
  li.append(criar('div', {},
    p.cargo && criar('span', { textContent: p.cargo }),
    nome,
    p.completo && criar('span', { textContent: p.completo }),
    p.obs && criar('span', { textContent: p.obs })));
  const lado = [p.partido, estado.uf === 'BR' && p.uf].filter(Boolean).join(' · ');
  li.append(criar('span', { className: 'partido', textContent: lado }));
  return li;
}

function grupo(g) {
  const pessoas = g.pessoas ?? [];
  const sec = criar('section', {},
    criar('h3', {}, g.titulo, pessoas.length > 3 && criar('small', { textContent: pessoas.length })),
    g.nota && criar('p', { className: 'nota', textContent: g.nota }));
  if (!pessoas.length && !g.nota) sec.append(criar('p', { className: 'vazio', textContent: 'Ainda sem dado conferido em fonte oficial.' }));

  const ul = criar('ul');
  let tudo = pessoas.length <= LIMITE + 3;
  let busca = '';
  const mais = criar('button', { type: 'button', className: 'mais' });
  const desenhar = () => {
    const achados = busca ? pessoas.filter((p) => semAcento([p.nome, p.completo, p.partido, p.uf, p.cargo].join(' ')).includes(busca)) : pessoas;
    const visiveis = tudo || busca ? achados : achados.slice(0, LIMITE);
    ul.replaceChildren(...visiveis.map((p) => item(p, pessoas.length <= 3)));
    if (busca && !achados.length) ul.append(criar('p', { className: 'vazio', textContent: 'Ninguém encontrado com esse termo.' }));
    mais.hidden = tudo || !!busca;
    mais.textContent = `Mostrar todos (${pessoas.length})`;
  };
  mais.onclick = () => { tudo = true; desenhar(); };
  if (!tudo) {
    const campo = criar('input', { type: 'search', className: 'filtro', placeholder: 'Filtrar por nome, partido ou UF' });
    campo.setAttribute('aria-label', `Filtrar ${g.titulo}`);
    campo.oninput = () => { busca = semAcento(campo.value.trim()); desenhar(); };
    sec.append(campo);
  }
  desenhar();
  sec.append(ul, mais);
  const creditos = new Map(pessoas.filter((p) => p.credito).map((p) => [p.nome, p.credito]));
  const doTse = pessoas.some((p) => p.foto?.startsWith('fotos/tse/'));
  if (creditos.size || doTse) {
    const lista = criar('ul', {}, ...[...creditos].map(([nome, c]) => criar('li', {}, `${nome}: `, link(c.url, c.texto))));
    if (doTse) lista.append(criar('li', { textContent: `${creditos.size ? 'Demais fotos' : 'Fotos'}: registro de candidatura no TSE` }));
    sec.append(criar('details', { className: 'creditos' }, criar('summary', { textContent: 'Créditos das fotos' }), lista));
  }
  if (g.fonte) {
    sec.append(criar('p', { className: 'fonte' }, 'Fonte: ', link(g.fonte.url, g.fonte.nome), `, consulta em ${dataBr(g.fonte.consulta)}`));
  }
  return sec;
}

async function mostrar() {
  const { uf, periodo, poder } = estado;
  $('voltar').hidden = uf === 'BR';
  document.body.classList.toggle('no-estado', uf !== 'BR');
  $('estado').value = uf;
  for (const b of document.querySelectorAll('[data-periodo]')) b.setAttribute('aria-pressed', b.dataset.periodo === periodo);
  for (const b of document.querySelectorAll('[data-poder]')) {
    b.setAttribute('aria-selected', b.dataset.poder === poder);
    b.tabIndex = b.dataset.poder === poder ? 0 : -1;
  }
  const alvo = $('conteudo');
  alvo.setAttribute('aria-labelledby', `aba-${poder}`);
  let dados;
  try {
    dados = await carregar(uf);
  } catch {
    alvo.replaceChildren(criar('p', { className: 'vazio', textContent: 'Não foi possível carregar os dados. Verifique a conexão e escolha o estado de novo.' }));
    return;
  }
  if (uf !== estado.uf || periodo !== estado.periodo || poder !== estado.poder) return; // já mudou
  $('nome').textContent = dados.nome;
  $('sub').textContent = uf === 'BR' ? 'Governo federal' : `Região ${dados.regiao}`;
  chefes(dados[periodo]);
  for (const b of $('chefes').children) b.setAttribute('aria-pressed', b.dataset.chefe === poder);
  alvo.replaceChildren(...dados[periodo][poder].map(grupo));
  alvo.scrollTop = 0;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.fromTo(alvo, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3, clearProps: 'all' });
}

function escolher(uf, gravar = true) {
  if (gravar) history.pushState(null, '', uf === 'BR' ? location.pathname : `#${uf}`);
  estado.uf = uf;
  mapa?.escolher(uf);
  mostrar();
}
const doEndereco = () => {
  const uf = location.hash.slice(1).toUpperCase();
  return [...$('estado').options].some((o) => o.value === uf) ? uf : 'BR';
};

const { estados } = await carregar('indice');
$('estado').append(...estados.map((e) => criar('option', { value: e.uf, textContent: e.nome })));
$('estado').onchange = (ev) => escolher(ev.target.value);
$('voltar').onclick = () => escolher('BR');
document.querySelector('.periodo').onclick = (ev) => { if (ev.target.dataset.periodo) { estado.periodo = ev.target.dataset.periodo; mostrar(); } };
const abas = [...document.querySelectorAll('[data-poder]')];
const abrirAba = (b) => { estado.poder = b.dataset.poder; mostrar(); };
abas.forEach((b, i) => {
  b.onclick = () => abrirAba(b);
  b.onkeydown = (ev) => {
    const passo = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (!passo) return;
    const n = abas[(i + passo + 3) % 3];
    abrirAba(n);
    n.focus();
  };
});
addEventListener('popstate', () => escolher(doEndereco(), false));

estado.uf = doEndereco();
mostrar();
try {
  mapa = await criarMapa({ cena: $('cena'), rotulos: $('rotulos'), aoEscolher: escolher });
  if (estado.uf !== 'BR') mapa.escolher(estado.uf);
} catch (e) {
  console.error(e);
  $('dica').textContent = 'O mapa 3D não abriu neste navegador. Use a lista abaixo para escolher um estado.';
}
