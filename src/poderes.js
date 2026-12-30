// Textos sobre os três poderes. Os artigos citados são da Constituição Federal de 1988.
export const CONSTITUICAO = 'https://www2.camara.leg.br/legin/fed/consti/1988/constituicao-1988-5-outubro-1988-322142-normaatualizada-pl.html';

export const ABERTURA = 'São as três partes em que se divide o poder do Estado brasileiro: uma governa, outra faz as leis e a terceira julga. A divisão existe para que ninguém concentre todo o poder.';

export const PODERES = {
  executivo: {
    nome: 'Executivo',
    resumo: 'Governa: põe as leis em prática e administra os serviços públicos.',
    curto: 'Governa. Cumpre as leis, cuida do dinheiro público e mantém serviços como saúde, educação e segurança. É o trabalho do presidente, dos governadores e dos prefeitos.',
    faz: 'Além de administrar, pode propor leis e vetar as que o Legislativo aprova.',
    quem: {
      País: 'Presidente, vice e ministros',
      Estado: 'Governador, vice e secretários',
      Município: 'Prefeito, vice e secretários',
    },
    chega: 'Presidente, governadores e prefeitos são eleitos para 4 anos e podem ser reeleitos uma vez seguida. Ministros e secretários são escolhidos por quem governa.',
    artigos: 'arts. 14, 28, 29 e 76 a 84',
  },
  legislativo: {
    nome: 'Legislativo',
    resumo: 'Faz as leis e fiscaliza o governo.',
    curto: 'Faz as leis e vigia o governo. Também aprova o orçamento, que define onde o dinheiro será gasto. É o trabalho de deputados, senadores e vereadores.',
    faz: 'Discute e vota cada projeto de lei. Para fiscalizar os gastos do governo, conta com a ajuda dos Tribunais de Contas.',
    quem: {
      País: '513 deputados federais, que representam o povo, e 81 senadores, que representam os estados e o DF',
      Estado: 'Deputados estaduais. No DF, deputados distritais',
      Município: 'Vereadores',
    },
    chega: 'Todos são eleitos. O mandato é de 4 anos, menos para senador, que fica 8. Cada estado e o DF têm 3 senadores, seja qual for o tamanho da população.',
    artigos: 'arts. 27, 29, 32, 44 a 46, 70 e 71',
  },
  judiciario: {
    nome: 'Judiciário',
    resumo: 'Julga conflitos com base nas leis e protege a Constituição.',
    curto: 'Julga. Resolve conflitos aplicando as leis e garante que a Constituição seja respeitada. É o trabalho de juízes, desembargadores e ministros dos tribunais.',
    faz: 'Julga conflitos entre pessoas, empresas e governos. O Supremo Tribunal Federal (STF) dá a palavra final sobre o que a Constituição permite.',
    quem: {
      País: 'STF, com 11 ministros, tribunais superiores e juízes federais, do trabalho, eleitorais e militares',
      Estado: 'Desembargadores do Tribunal de Justiça e juízes de direito',
      Município: 'Não tem Judiciário próprio; a Justiça estadual e a federal atendem as cidades',
    },
    chega: 'Aqui ninguém é eleito pelo povo. Juízes entram por concurso, e um quinto das vagas dos Tribunais de Justiça vem da advocacia e do Ministério Público. Ministros do STF são indicados pelo presidente da República e aprovados pelo Senado.',
    artigos: 'arts. 92 a 94, 101, 102 e 125',
  },
};

export const EXEMPLO = {
  titulo: 'Uma lei que passou pelos três: a Ficha Limpa',
  passos: [
    ['2009', 'A população', 'entrega à Câmara um projeto com mais de 1,5 milhão de assinaturas, para barrar candidatos condenados.'],
    ['Maio de 2010', 'O Legislativo', 'vota: a Câmara e depois o Senado aprovam o texto.'],
    ['4 de junho de 2010', 'O Executivo', 'sanciona, e o projeto vira a Lei Complementar 135.'],
    ['Março de 2011', 'O Judiciário', 'decide que a lei não vale para a eleição de 2010, porque foi feita no mesmo ano.'],
    ['Fevereiro de 2012', 'O Judiciário', 'confirma que a lei respeita a Constituição e pode ser usada na eleição daquele ano.'],
  ],
  fontes: [
    ['Senado', 'https://www12.senado.leg.br/noticias/materias/2025/06/02/lei-da-ficha-limpa-completa-15-anos'],
    ['STF', 'https://noticias.stf.jus.br/postsnoticias/direto-do-plenario-lei-da-ficha-limpa-e-constitucional-define-stf/'],
  ],
};

export const CONTROLES = [
  'O presidente pode vetar um projeto que o Congresso aprovou. O Congresso pode derrubar o veto.',
  'O STF pode anular uma lei ou um ato do governo que contrarie a Constituição.',
  'O presidente indica os ministros do STF, o Senado aprova, e o mesmo Senado pode julgá-los por crime de responsabilidade.',
];
