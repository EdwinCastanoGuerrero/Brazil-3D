// Janelas de leitura: "O que são os três poderes?" e "Sobre".
import { ABERTURA, PODERES, EXEMPLO, CONTROLES, CONSTITUICAO } from './poderes.js';

const externo = (criar, href, textContent) => criar('a', { href, target: '_blank', rel: 'noopener', textContent });

function janela(criar, id, titulo, ...corpo) {
  const fechar = criar('button', { type: 'button', className: 'fechar', textContent: 'Fechar' });
  const d = criar('dialog', { id, className: 'janela' },
    criar('div', { className: 'janela-topo' }, criar('h2', { id: `${id}-titulo`, textContent: titulo }), fechar),
    criar('div', { className: 'janela-corpo' }, ...corpo));
  d.setAttribute('aria-labelledby', `${id}-titulo`);
  fechar.onclick = () => d.close();
  d.onclick = (ev) => { if (ev.target === d) d.close(); }; // clique fora da caixa
  document.body.append(d);
  return d;
}

export function montarGuia(criar) {
  const passos = criar('ol', { className: 'passos' }, ...EXEMPLO.passos.map(([quando, quem, texto]) => criar('li', {},
    criar('span', { className: 'quando', textContent: quando }), criar('p', {}, criar('b', { textContent: `${quem} ` }), texto))));
  const resumo = criar('dl', { className: 'resumo' }, ...Object.values(PODERES).map((p) => criar('div', {},
    criar('dt', { textContent: p.nome }), criar('dd', { textContent: p.curto }))));
  const verbetes = Object.entries(PODERES).map(([id, p]) => criar('article', { id: `guia-${id}`, tabIndex: -1 },
    criar('h3', { textContent: p.nome }),
    criar('div', {},
      criar('p', { textContent: p.faz }),
      criar('p', { textContent: p.chega }),
      criar('table', {}, ...Object.entries(p.quem).map(([onde, quem]) => criar('tr', {},
        Object.assign(criar('th', { textContent: onde }), { scope: 'row' }), criar('td', { textContent: quem })))),
      criar('p', { className: 'miudo', textContent: `Constituição, ${p.artigos}` }))));

  const guia = janela(criar, 'guia', 'O que são os três poderes?',
    criar('p', { className: 'abertura', textContent: ABERTURA }), resumo,
    criar('h3', { textContent: EXEMPLO.titulo }), passos,
    criar('p', { className: 'miudo' }, 'Fontes: ', ...EXEMPLO.fontes.flatMap(([n, u], i) => [i ? ', ' : '', externo(criar, u, n)]), '.'),
    ...verbetes,
    criar('h3', { textContent: 'Quando um poder segura o outro' }),
    criar('ul', { className: 'controles' }, ...CONTROLES.map((t) => criar('li', { textContent: t }))),
    criar('p', { className: 'miudo' }, 'O Ministério Público e os Tribunais de Contas têm autonomia, mas não são um quarto poder. Fonte: ',
      externo(criar, CONSTITUICAO, 'Constituição Federal de 1988, texto atualizado'), ', arts. 2º, 52, 66, 71, 101, 102 e 127.'));

  return (poder) => {
    guia.showModal();
    const corpo = guia.querySelector('.janela-corpo');
    const alvo = poder && document.getElementById(`guia-${poder}`);
    corpo.scrollTop = alvo ? alvo.offsetTop : 0;
    alvo?.focus({ preventScroll: true });
  };
}

export function montarSobre(criar, atualizado) {
  const sobre = janela(criar, 'sobre', 'Sobre',
    criar('p', { className: 'abertura', textContent: 'Brasil em 3D é um projeto de Edwin.' }),
    criar('p', { textContent: 'É um mapa para estudo: mostra quem governa o país e cada estado, quem faz as leis e quem julga.' }),
    criar('p', { textContent: `Os dados foram consultados em ${atualizado}. As malhas do mapa são do IBGE. Os nomes e as fotos vêm da Câmara, do Senado, do TSE, dos tribunais e do Wikimedia Commons; cada lista mostra a própria fonte.` }),
    criar('p', { textContent: 'O mapa usa uma projeção que mantém a proporção entre as áreas. A altura dos estados é só visual e não representa relevo.' }));
  return () => sobre.showModal();
}
