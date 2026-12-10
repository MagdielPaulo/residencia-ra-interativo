// Conteúdo usado pelo tour, pelo simulador e pelo visualizador 3D.
// Os textos dos passos, montagens, modelos e instrumentos são os mesmos do app.

export const STEPS = [
  {
    n: 1, title: 'Suporte e base', parts: ['base', 'suporte_c'], img: 'assets/guia/passo-01.jpg',
    text: 'Encaixe o suporte em C nos dois pinos da base e rosqueie as duas porcas de fixação da base.',
  },
  {
    n: 2, title: 'Engrenagem', parts: ['engrenagem'], img: 'assets/guia/passo-02.jpg',
    text: 'Coloque a engrenagem no alojamento circular do suporte em C.',
  },
  {
    n: 3, title: 'Cremalheira', parts: ['cremalheira'], img: 'assets/guia/passo-03.jpg',
    text: 'Insira a cremalheira na guia vertical com os dentes encaixados na engrenagem.',
  },
  {
    n: 4, title: 'Tampa frontal', parts: ['tampa_frontal'], img: 'assets/guia/passo-04.jpg',
    text: 'Coloque a tampa frontal e prenda-a usando os quatro parafusos da tampa frontal.',
  },
  {
    n: 5, title: 'Manivela', parts: ['manivela'], img: 'assets/guia/passo-05.jpg',
    text: 'Encaixe a manivela no eixo da engrenagem e prenda-a com o parafuso central da manivela.',
  },
  {
    n: 6, title: 'Pegador', parts: ['pegador'], img: 'assets/guia/passo-06.jpg',
    text: 'Encaixe o pegador na extremidade da manivela e prenda-o com o último parafuso.',
  },
];

export const PART_INFO = {
  base: { name: 'Base', desc: 'Apoio retangular onde tudo é montado.' },
  suporte_c: { name: 'Suporte em C', desc: 'Corpo da prensa. Encaixa nos dois pinos da base.' },
  engrenagem: { name: 'Engrenagem', desc: 'Fica no alojamento circular do suporte e move a cremalheira.' },
  cremalheira: { name: 'Cremalheira', desc: 'Barra dentada que sobe e desce na guia vertical.' },
  tampa_frontal: { name: 'Tampa frontal', desc: 'Fecha a engrenagem. Presa com quatro parafusos.' },
  manivela: { name: 'Manivela', desc: 'Gira a engrenagem. Presa no eixo com o parafuso central.' },
  pegador: { name: 'Pegador', desc: 'Onde a mão segura para girar a manivela.' },
};

// Ordem das montagens no app (ordenadas pelo nome). Os testes repetem os passos da Mini Prensa.
export const SEQUENCES = [
  { name: 'Mini Arbor Press', steps: [1, 2, 3, 4, 5, 6] },
  { name: 'Teste 11 Passos', steps: [1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5] },
  { name: 'Teste 4 Passos', steps: [1, 2, 3, 4] },
];

export const MODELS = ['GPT-6 Luna Decisions', 'GPT-5.6 Luna'];

export const INSTRUMENTS = {
  caneca: {
    name: 'Caneca', id: 'Inst_Caneca_01', spec: '~300 mL', aliases: ['caneca', 'mostrar caneca'],
    desc: 'Caneca cilíndrica utilizada como instrumento de teste para validação de rastreamento',
  },
  gasvent: {
    name: 'Gas Vent', id: 'Inst_GasVent_01', spec: 'Aplicação em separação de gás, escala física reduzida', aliases: ['válvula', 'selecionar válvula'],
    desc: 'Componente de ventilação e separação de gás da indústria',
  },
};

// Mensagens da faixa de avisos da montagem (iguais às do app).
export const MSG = {
  capture: 'Captura disponível. Clique no analógico direito.',
  offline: 'VLM desligada · B avança · X repete · Y opções',
  validating: 'Validando a montagem…',
  approved: 'Ação aprovada! Execute o próximo passo.',
  rejected: 'Reprovado — capture novamente ou avance com B.',
  uncertain: 'Mostre o encaixe por outro ângulo ou avance manualmente se ele estiver correto.',
  failed: 'Falha na validação. Tente uma nova captura.',
  completed: 'Montagem concluída!',
};
