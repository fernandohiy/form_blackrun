/* Estrutura padrão dos dois formulários (fonte: documento "Pesquisa pós-campanha Black Run") */
const DEFAULT_FORMS = (function () {
  let n = 0;
  const oid = () => 'o' + (++n).toString(36);
  const O = (labels, extra) => labels.map((l) => {
    const o = { id: oid(), label: l };
    if (extra && extra[l]) Object.assign(o, extra[l]);
    return o;
  });
  const EX = { exclusive: true };
  const L = (labels) => labels.map((l) => ({ id: oid(), label: l }));
  const q = (id, type, title, more) => Object.assign({
    id, code: id.toUpperCase(), type, title, description: '', required: true,
  }, more || {});
  const single = (id, title, opts, more) => q(id, 'single', title, Object.assign({ options: O(opts), other: false }, more));
  const multi = (id, title, opts, more) => q(id, 'multi', title, Object.assign({ options: O(opts), other: false, max: null }, more));
  const scale = (id, title, minLabel, maxLabel, more) => q(id, 'scale', title, Object.assign({ scale: { min: 1, max: 5, minLabel, maxLabel } }, more));
  const nps = (id, title, more) => q(id, 'nps', title, Object.assign({ scale: { min: 0, max: 10, minLabel: 'Nada provável', maxLabel: 'Extremamente provável' } }, more));
  const para = (id, title, more) => q(id, 'paragraph', title, Object.assign({ required: false }, more));
  const emailQ = (desc) => q('email', 'email', 'Qual é o email cadastrado na sua conta B4You?', { code: 'ID', description: desc });

  const CONFIRM = 'Resposta registrada! Obrigado por correr com a gente. Suas respostas vão moldar as próximas campanhas da B4You.';
  const growth = ['Cresceu muito', 'Cresceu um pouco', 'Ficou parecido', 'Caiu'];
  const counterfactual = ['Muito menor', 'Um pouco menor', 'Igual', 'Maior', 'Não sei dizer'];
  const rankingClear = ['Sim, totalmente claro', 'Sim, mas poderia melhorar', 'Entendia parcialmente', 'Não acompanhava o ranking'];
  const missionsLevel = ['Fáceis demais', 'Equilibradas', 'Difíceis demais', 'Muito desiguais entre si'];

  /* ---------------- CREATORS ---------------- */
  const c13 = single('c13', 'Você participou do Running Club?', ['Sim, e entrei em um pelotão', 'Não'], { branching: true });
  const creators = {
    title: 'Pesquisa | Black Run B4You — Creators',
    eyebrow: 'Creators',
    description: 'A Black Run cruzou a linha de chegada! Queremos entender como foi a sua corrida: o que te motivou, o que funcionou e o que a gente pode melhorar na próxima. São cerca de 6 minutos, e suas respostas vão moldar as próximas campanhas da B4You.',
    settings: { onePerEmail: true, restrictToList: false, confirmation: CONFIRM },
    sections: [
      { id: 's0', title: 'Identificação', description: 'Use o mesmo email da sua conta na plataforma B4You.', next: 'next', questions: [
        emailQ('Apenas emails válidos (com @).'),
      ] },
      { id: 's1', title: 'Seu negócio no período', description: '', next: 'next', questions: [
        single('c1', 'Comparado com os meses anteriores, como foi o seu faturamento na B4You entre outubro e o início de dezembro?', growth),
        multi('c2', 'Entre 05/10 e 05/12, o que você fez de diferente no seu trabalho como creator?', [
          'Comecei a rodar tráfego pago ou aumentei o investimento',
          'Postei com mais frequência (stories, reels, lives)',
          'Comecei a divulgar produtos novos ou de outras marcas',
          'Fiz ações específicas de Black Friday (cupons, contagem regressiva, ofertas)',
          'Criei ou passei a usar um canal de vendas (grupo de WhatsApp, Telegram, Close Friends)',
          'Usei materiais e roteiros enviados pela marca',
          'Melhorei minha bio, link ou forma de abordar o público',
          'Fiz parcerias ou collabs com outras creators',
          'Dediquei mais horas por semana às vendas',
          'Não mudei nada em relação a antes',
        ], { other: true }),
        single('c4', 'Na sua opinião, o que mais explica o seu resultado no período?', [
          'A Black Run (meta, prêmios, rankings, missões)',
          'A Black Friday e o movimento de fim de ano',
          'Tráfego pago',
          'Mais dedicação e frequência de conteúdo',
          'Apoio, ofertas ou comissão extra das marcas',
          'Produtos novos que comecei a vender',
        ], { other: true }),
        single('c5', 'Se a Black Run não tivesse acontecido, seu faturamento nesse período teria sido...', counterfactual),
      ] },
      { id: 's2', title: 'Motivação e meta', description: '', next: 'next', questions: [
        multi('c6', 'O que mais te motivou durante a Black Run? Escolha até 3.', [
          'Ter uma meta só minha, baseada no meu histórico',
          'Ver meu progresso no percurso até a linha de chegada',
          'O prêmio por bater a meta',
          'Disputar o ranking semanal e o pódio',
          'A chance de ganhar a viagem do Top 3 geral',
          'Medalhas e conquistas',
          'Missões e pontos do Running Club',
          'Correr junto com o pelotão da marca',
          'Compartilhar meu progresso no Instagram',
          'Superar o meu próprio resultado',
          'Reconhecimento da B4You e das marcas',
          'Nada em especial',
        ], { max: 3 }),
        single('c9', 'Em que fase da campanha você esteve mais engajada?', [
          'Início (outubro)', 'Meio (novembro, antes da Black Friday)', 'Reta final (Black Friday até 13/12)', 'Não me engajei',
        ]),
        multi('c10', 'Em algum momento você desacelerou ou parou de acompanhar a campanha? Por quê?', [
          'Não, acompanhei até o fim', 'Ganhei 1 prêmio semanal e relaxei', 'Fiquei longe do pódio', 'A campanha ficou repetitiva',
          'Falta de tempo', 'Esqueci da campanha', 'Não entendi a campanha',
        ], { other: true }),
        single('c11', 'Qual foi sua maior dificuldade para vender mais durante a Black Run?', [
          'Não tive dificuldade', 'Não sabia quais produtos divulgar', 'Falta de material pronto para postar', 'Audiência pequena',
          'Não sabia acompanhar meu desempenho', 'Creators maiores têm muita vantagem', 'Falta de tempo',
        ], { other: true }),
        scale('c12', 'O quanto você entendeu as regras, a meta e as premiações da Black Run?', 'Não entendi bem', 'Entendi totalmente'),
      ] },
      { id: 's3', title: 'Running Club', description: '', next: 'next', questions: [c13] },
      { id: 's3b', title: 'Running Club — por que não?', description: '', next: 's6', questions: [
        multi('c14', 'Por que você não entrou no Running Club?', [
          'Não sabia que existia', 'Não entendi como funcionava', 'Pareceu dar trabalho demais', 'Não gosto de competir',
          'A marca que eu vendo não tinha pelotão', 'Só a meta da Black Run já bastava', 'Falta de tempo',
        ], { other: true }),
      ] },
      { id: 's4', title: 'Pelotão', description: 'Perguntas sobre o pelotão em que você correu.', next: 'next', questions: [
        single('c15', 'Como você entrou no pelotão?', ['Convite do produtor ou da marca', 'Procurei por conta própria', 'Outra creator me chamou', 'Não lembro']),
        scale('c16', 'O quanto você se sentiu parte de um time?', 'Nada', 'Totalmente'),
        multi('c17', 'O que a marca fez pelo pelotão durante a campanha?', [
          'Criou um grupo para o pelotão', 'Enviou materiais, roteiros ou ofertas exclusivas', 'Fez lives, calls ou encontros',
          'Ofereceu comissão ou prêmio extra próprio', 'Lembrava e cobrava as missões', 'Compartilhava a posição no ranking de pelotões',
          'Só convidou, sem outras ações',
        ], { other: true }),
        single('c18', 'Estar no pelotão mudou a forma como você vendeu?', ['Sim, mudou muito', 'Mudou um pouco', 'Não mudou']),
        single('c19', 'O ranking de pelotões era claro e fácil de acompanhar?', rankingClear),
      ] },
      { id: 's5', title: 'Missões, progressão e ranking semanal', description: '', next: 'next', questions: [
        single('c22', 'No geral, as missões estavam...', missionsLevel),
        scale('c23', 'O quanto a progressão por pontos (battle pass) e as medalhas te motivaram?', 'Nada', 'Muito'),
      ] },
      { id: 's6', title: 'Compartilhamento e próxima corrida', description: '', next: 'next', questions: [
        single('c26', 'Você compartilhou seu progresso no Instagram pelo botão da Black Run?', [
          'Sim, mais de uma vez', 'Sim, uma vez', 'Não, não sabia que dava', 'Não, não quis expor meus números', 'Não, não gostei do visual', 'Não, não vi vantagem',
        ]),
        multi('c27', 'Se compartilhou, o que aconteceu depois?', ['Recebi mensagens ou perguntas', 'Ganhei seguidores', 'Fiz vendas a partir do post', 'Nada perceptível'], { required: false }),
        multi('c28', 'O que você mudaria primeiro na próxima campanha? Escolha até 2.', [
          'Metas mais realistas', 'Rankings separados por tamanho de creator', 'Prêmios menores e mais frequentes',
          'Prêmios maiores, mesmo que menos frequentes', 'Missões mais simples', 'Mais materiais prontos para divulgar',
          'Campanha mais curta', 'Mais lembretes e notificações', 'Mais apoio das marcas',
        ], { other: true, max: 2 }),
        para('c29', 'Qual premiação você gostaria de ganhar numa próxima campanha?'),
        nps('c30', 'O quanto você recomendaria a Black Run para outras creators?'),
        para('c31', 'Que críticas, sugestões ou melhorias você gostaria de deixar?'),
        para('c32', 'Possui uma sugestão de ideia para a nossa próxima campanha?'),
      ] },
    ],
  };
  c13.options[0].goTo = 's4';
  c13.options[1].goTo = 's3b';
  creators.sections[1].questions[1].options[9].exclusive = true; // Não mudei nada
  creators.sections[2].questions[0].options[11].exclusive = true; // Nada em especial
  creators.sections[2].questions[2].options[0].exclusive = true; // Não, acompanhei até o fim
  creators.sections[5].questions[2].options[6].exclusive = true; // Só convidou
  creators.sections[7].questions[1].options[3].exclusive = true; // Nada perceptível

  /* ---------------- PRODUTORES ---------------- */
  const p2actions = [
    'Começou a rodar tráfego pago ou aumentou o investimento',
    'Fez um lançamento',
    'Lançou produtos ou ofertas novas',
    'Fez promoções de Black Friday (descontos, kits, bônus)',
    'Melhorou página de vendas, oferta ou checkout',
    'Ampliou a equipe comercial ou de atendimento',
    'Recrutou novas creators/afiliadas',
    'Reativou afiliadas que estavam paradas',
    'Aumentou a comissão das afiliadas',
    'Criou premiação ou incentivo próprio para afiliadas',
    'Passou a enviar materiais e roteiros para afiliadas',
  ];
  const p7opts = [
    'Ter uma meta própria, baseada no nosso histórico',
    'Acompanhar o progresso até a linha de chegada',
    'O prêmio por bater a meta',
    'Competir com outras marcas no ranking de pelotões',
    'Engajar e aproximar nossas afiliadas',
    'Atrair novas creators',
    'Visibilidade da marca dentro da B4You',
    'Medalhas e conquistas',
    'Superar nosso próprio resultado',
    'Nada em especial',
  ];
  const p14 = single('p14', 'Sua marca participou do Running Club?', ['Sim, e criamos um pelotão', 'Sim, mas sem pelotão', 'Não'], { branching: true });
  const produtores = {
    title: 'Pesquisa | Black Run B4You — Produtores',
    eyebrow: 'Produtores',
    description: 'A Black Run chegou ao fim e queremos ouvir sua marca. Como foi correr esses dois meses, o que realmente fez diferença nas suas vendas e o que podemos melhorar para a próxima? São cerca de 6 minutos.',
    settings: { onePerEmail: true, restrictToList: false, confirmation: CONFIRM },
    sections: [
      { id: 's0', title: 'Identificação', description: 'Use o mesmo email da conta da sua marca na plataforma B4You.', next: 'next', questions: [
        emailQ('Apenas emails válidos (com @).'),
        q('p0', 'text', 'Qual o nome da sua marca?'),
      ] },
      { id: 's1', title: 'Seu negócio no período', description: '', next: 'next', questions: [
        single('p1', 'Comparado com os meses anteriores, como foi o faturamento da sua marca na B4You entre outubro e o início de dezembro?', growth),
        multi('p2', 'Entre 13/10 e 13/12, o que sua marca fez de diferente?', p2actions.concat(['Não mudou nada em relação a antes']), { other: true }),
        q('p3', 'grid', 'Para cada ação abaixo, o que levou sua marca a fazê-la?', {
          rows: L(p2actions),
          cols: L(['Fizemos por causa da Black Run', 'A Black Run nos fez antecipar ou intensificar', 'Já faríamos de qualquer jeito', 'Não fizemos']),
        }),
        single('p4', 'Na sua opinião, o que mais explica o resultado da sua marca no período?', [
          'A Black Run (meta, rankings, Running Club)', 'A Black Friday e o movimento de fim de ano', 'Tráfego pago',
          'Lançamento ou produto novo', 'Melhorias na estrutura de vendas', 'Mais creators vendendo meus produtos',
        ], { other: true }),
        single('p5', 'Se a Black Run não tivesse acontecido, o faturamento da sua marca nesse período teria sido...', counterfactual),
        single('p6', 'A Black Run ajudou sua marca a atrair novas creators ou reativar afiliadas paradas?', [
          'Sim, claramente', 'Sim, de forma moderada', 'Não percebi isso', 'Não ajudou', 'Não sei avaliar',
        ]),
      ] },
      { id: 's2', title: 'Motivação e meta', description: '', next: 'next', questions: [
        multi('p7', 'O que mais motivou sua marca a participar? Escolha até 3.', p7opts, { max: 3 }),
        single('p8', 'E qual desses foi o mais importante?', p7opts),
        single('p9', 'A meta individual da sua marca estava...', ['Fácil demais', 'Desafiadora, mas possível', 'Difícil demais', 'Não sei qual era a nossa meta']),
        single('p10', 'Em que fase da campanha sua marca esteve mais engajada?', [
          'Início (outubro)', 'Meio (novembro, antes da Black Friday)', 'Reta final (Black Friday até 05/12)', 'Igual do início ao fim', 'Não nos engajamos',
        ]),
        multi('p11', 'Em algum momento sua marca desacelerou ou parou de acompanhar a campanha? Por quê?', [
          'Não, acompanhamos até o fim', 'Percebemos que não íamos bater a meta', 'Batemos a meta e relaxamos',
          'Ficamos longe do topo do ranking', 'O foco foi para a operação de Black Friday', 'Falta de tempo ou de equipe',
        ], { other: true }),
        scale('p12', 'O quanto você entendeu as regras, a meta e as premiações da Black Run?', 'Não entendi bem', 'Entendi totalmente'),
        scale('p13', 'Durante a Black Run, sua marca teve visibilidade suficiente dentro da campanha?', 'Pouca ou nenhuma', 'Ótima visibilidade'),
      ] },
      { id: 's3', title: 'Running Club', description: '', next: 'next', questions: [p14] },
      { id: 's3b', title: 'Running Club — por que não?', description: '', next: 's6', questions: [
        multi('p15', 'Por que sua marca não participou ou não criou um pelotão?', [
          'Não sabíamos que existia', 'Não entendemos como funcionava', 'Pareceu dar trabalho demais', 'Temos poucas afiliadas ativas',
          'Não vimos benefício para a marca', 'Falta de tempo ou de equipe',
        ], { other: true }),
      ] },
      { id: 's4', title: 'Pelotão', description: 'Perguntas sobre o pelotão que sua marca criou.', next: 'next', questions: [
        single('p16', 'Quantas creators você convidou para o pelotão?', ['Nenhuma, entraram por conta própria', '1 a 5', '6 a 20', '21 a 50', 'Mais de 50']),
        multi('p17', 'O que sua marca fez para engajar o pelotão?', [
          'Criou um grupo para o pelotão', 'Enviou materiais, roteiros ou ofertas exclusivas', 'Fez lives, calls ou encontros',
          'Lembrava e cobrava as missões', 'Compartilhava a posição no ranking de pelotões', 'Só convidou, sem outras ações',
        ], { other: true }),
        single('p18', 'Sua marca ofereceu algum incentivo próprio ao pelotão, além dos prêmios da B4You?', ['Sim, comissão maior', 'Sim, premiação própria', 'Sim, os dois', 'Não']),
        scale('p19', 'Qual o nível de dificuldade para engajar suas afiliadas no pelotão?', 'Muito fácil', 'Muito difícil'),
        multi('p20', 'O que o pelotão trouxe para a sua marca?', [
          'Creators novas começaram a vender', 'Afiliadas paradas voltaram a vender', 'Afiliadas ativas venderam mais',
          'Mais proximidade e troca com as creators', 'Nenhuma mudança percebida',
        ]),
        single('p21', 'Você pretende manter o grupo ou a relação com o pelotão depois da campanha?', ['Sim', 'Talvez', 'Não']),
        single('p22', 'O ranking de pelotões era claro e fácil de acompanhar?', rankingClear),
        single('p23', 'Um ranking interno entre as creators do seu pelotão ajudaria a engajá-las?', ['Sim', 'Não, criaria competição interna', 'Tanto faz'], { required: false }),
      ] },
      { id: 's5', title: 'Missões e progressão', description: '', next: 'next', questions: [
        q('p24', 'grid', 'Para cada tipo de missão, como ela afetou o que sua marca fez?', {
          rows: L(['Faturar R$ X', 'Vender Y vezes', 'Postar stories sobre a campanha', 'Convidar Z usuários', 'Missões especiais temporárias']),
          cols: L(['Nos fez fazer algo que não faríamos', 'Fizemos algo que já faríamos', 'Tentamos e não conseguimos', 'Não tentamos']),
        }),
        single('p25', 'No geral, as missões estavam...', missionsLevel),
        scale('p26', 'O quanto a progressão por pontos (battle pass) e as medalhas motivaram sua marca?', 'Nada', 'Muito'),
        multi('p27', 'Que tipos de missão você gostaria de ver na próxima campanha?', [
          'Recrutar ou ativar afiliadas', 'Metas coletivas do pelotão (soma das vendas do time)', 'Conteúdo e divulgação',
          'Conversão e ticket médio', 'Recompra e retenção de clientes', 'Faturamento individual', 'Número de vendas',
        ], { other: true, required: false }),
      ] },
      { id: 's6', title: 'Compartilhamento e próxima corrida', description: '', next: 'next', questions: [
        single('p28', 'Sua marca compartilhou o progresso no Instagram pelo botão da Black Run?', [
          'Sim, mais de uma vez', 'Sim, uma vez', 'Não, não sabíamos que dava', 'Não, não quisemos expor nossos números', 'Não, não vimos vantagem',
        ]),
        multi('p29', 'O que você mudaria primeiro na próxima campanha? Escolha até 2.', [
          'Metas mais realistas', 'Ranking separado por tamanho de marca', 'Mais visibilidade da marca nos canais da B4You',
          'Materiais prontos para ativar afiliadas', 'Orientação prática de como engajar o pelotão', 'Missões mais simples',
          'Premiações para a marca, não só para as creators', 'Campanha mais curta',
        ], { other: true, max: 2 }),
        single('p30', 'Sua marca participaria de outra Black Run?', ['Sim, e criaríamos (ou manteríamos) um pelotão', 'Sim, mas sem o Running Club', 'Talvez', 'Não']),
        nps('p31', 'O quanto você recomendaria a Black Run para outras marcas?'),
        para('p32', 'Que críticas, sugestões ou melhorias você gostaria de deixar? Pode falar de meta, ranking, pelotões, missões, comunicação, suporte ou premiações.'),
        single('p33', 'Topa uma conversa de 20 minutos com o time da B4You para aprofundar a experiência da sua marca?', ['Sim', 'Não'], { required: false }),
      ] },
    ],
  };
  p14.options[0].goTo = 's4';
  p14.options[1].goTo = 's5';
  p14.options[2].goTo = 's3b';
  produtores.sections[1].questions[1].options[11].exclusive = true; // Não mudou nada
  produtores.sections[2].questions[0].options[9].exclusive = true; // Nada em especial
  produtores.sections[2].questions[4].options[0].exclusive = true; // acompanhamos até o fim
  produtores.sections[5].questions[1].options[5].exclusive = true; // Só convidou
  produtores.sections[5].questions[4].options[4].exclusive = true; // Nenhuma mudança percebida

  return { creators, produtores };
})();
