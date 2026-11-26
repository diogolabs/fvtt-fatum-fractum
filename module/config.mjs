export const SYSTEM_ID = "fatum-fractum";

export const FATUM_CONFIG = {
  ID: SYSTEM_ID,

  /**
   * Os 4 Atributos ligados aos Naipes e seus Naipes Opostos (Falha Crítica)
   */
  attributes: {
    physical: {
      key: "physical",
      label: "FATUM.Attributes.Physical",
      suit: "clubs",
      suitLabel: "Paus",
      symbol: "♣",
      emoji: "♣️",
      isRed: false,
      oppositeSuit: "diamonds",
      oppositeSymbol: "♦",
      oppositeLabel: "Ouros"
    },
    social: {
      key: "social",
      label: "FATUM.Attributes.Social",
      suit: "hearts",
      suitLabel: "Copas",
      symbol: "♥",
      emoji: "♥️",
      isRed: true,
      oppositeSuit: "spades",
      oppositeSymbol: "♠",
      oppositeLabel: "Espadas"
    },
    mental: {
      key: "mental",
      label: "FATUM.Attributes.Mental",
      suit: "diamonds",
      suitLabel: "Ouros",
      symbol: "♦",
      emoji: "♦️",
      isRed: true,
      oppositeSuit: "clubs",
      oppositeSymbol: "♣",
      oppositeLabel: "Paus"
    },
    spiritual: {
      key: "spiritual",
      label: "FATUM.Attributes.Spiritual",
      suit: "spades",
      suitLabel: "Espadas",
      symbol: "♠",
      emoji: "♠️",
      isRed: false,
      oppositeSuit: "hearts",
      oppositeSymbol: "♥",
      oppositeLabel: "Copas"
    }
  },

  suits: {
    clubs: { key: "clubs", label: "Paus", symbol: "♣", isRed: false, opposite: "diamonds", attribute: "physical" },
    hearts: { key: "hearts", label: "Copas", symbol: "♥", isRed: true, opposite: "spades", attribute: "social" },
    diamonds: { key: "diamonds", label: "Ouros", symbol: "♦", isRed: true, opposite: "clubs", attribute: "mental" },
    spades: { key: "spades", label: "Espadas", symbol: "♠", isRed: false, opposite: "hearts", attribute: "spiritual" }
  },

  /**
   * Escala de Atributos (1 a 5)
   */
  attributeScale: {
    1: { level: 1, label: "Frágil", description: "Abaixo da média humana, vulnerável ou debilitado." },
    2: { level: 2, label: "Comum", description: "O padrão de uma pessoa comum no dia a dia." },
    3: { level: 3, label: "Notável", description: "Acima da média, treinado ou naturalmente talentoso." },
    4: { level: 4, label: "Excepcional", description: "O ápice do condicionamento e da capacidade humana." },
    5: { level: 5, label: "Incrível", description: "No limite sobre-humano, lendário ou tocado pelo Véu." }
  },

  /**
   * Escala de Especializações (O Funil: 0 a 3 Sucessos Automáticos)
   */
  specializationRanks: {
    0: { rank: 0, label: "Ignorante", bonus: 0, description: "+0 Sucessos Automáticos." },
    1: { rank: 1, label: "Treinado", bonus: 1, description: "+1 Sucesso Automático: Domínio amplo da área base." },
    2: { rank: 2, label: "Especialista", bonus: 2, description: "+2 Sucessos Automáticos: Afunilamento tático ou profissional." },
    3: { rank: 3, label: "Mestre", bonus: 3, description: "+3 Sucessos Automáticos: Domínio cirúrgico extremo de um nicho." }
  },

  /**
   * Tabela oficial das 12 Especializações do SRD (Treinado -> Especialista -> Mestre)
   */
  coreSpecializations: [
    {
      key: "animais",
      name: "Animais",
      defaultAttribute: "spiritual",
      specialistExamples: ["Adestramento e Guarda", "Veterinária de Campo", "Montaria e Tração"],
      masterExamples: ["Controle de Matilhas e Feras Hostis", "Cirurgia e Toxicologia Animal", "Leitura de Instinto e Rastreio Vivo"]
    },
    {
      key: "artes",
      name: "Artes",
      defaultAttribute: "social",
      specialistExamples: ["Falsificação e Restauração", "Música e Performance", "Artes Visuais e Cenografia"],
      masterExamples: ["Falsificação Indetectável de Relíquias e Documentos", "Hipnose Acústica e Ressonância Sonora", "Ilusionismo Arquitetônico e Camuflagem"]
    },
    {
      key: "atletismo",
      name: "Atletismo",
      defaultAttribute: "physical",
      specialistExamples: ["Parkour e Escalada Urbana", "Natação e Mergulho", "Corrida e Resistência Extrema"],
      masterExamples: ["Acrobacia Letal em Queda Livre", "Apneia Tática e Combate Subaquático", "Fuga Implacável (Sem Exaustão)"]
    },
    {
      key: "conhecimento",
      name: "Conhecimento",
      defaultAttribute: "mental",
      specialistExamples: ["Ocultismo e Demonologia", "História e Teologia", "Ciências Forenses e Direito"],
      masterExamples: ["Cartografia do Véu e Nomes Verdadeiros", "Arquivos Proibidos da Cúria e dos Círculos", "Reconstrução Criminal e Brechas Legais"]
    },
    {
      key: "luta",
      name: "Luta",
      defaultAttribute: "physical",
      specialistExamples: ["Boxe e Briga de Rua", "Armas Brancas e Lâminas", "Imobilização e Krav Maga"],
      masterExamples: ["Nocaute Letal em Ponto Vital", "Esgrima Urbana e Desarme Instantâneo", "Submissão Silenciosa e Quebra de Membros"]
    },
    {
      key: "medicina",
      name: "Medicina",
      defaultAttribute: "mental",
      specialistExamples: ["Trauma e Cirurgia de Emergência", "Toxicologia e Farmacologia", "Psiquiatria e Trauma Mental"],
      masterExamples: ["Reanimação em Campo sob Fogo", "Síntese de Venenos e Antídotos Raros", "Blindagem Psíquica e Interrogatório Clínico"]
    },
    {
      key: "percepcao",
      name: "Percepção",
      defaultAttribute: "mental",
      specialistExamples: ["Investigação de Cena de Crime", "Vigilância e Contra-Vigilância", "Leitura Corporal e Microexpressões"],
      masterExamples: ["Detecção de Anomalias do Véu e Rastros Ocultos", "Rastreamento Urbano Invisível", "Detector Humano de Mentiras e Intenções"]
    },
    {
      key: "persuasao",
      name: "Persuasão",
      defaultAttribute: "social",
      specialistExamples: ["Negociação e Suborno", "Interrogatório e Intimidação", "Sedução e Infiltração Social"],
      masterExamples: ["Coerção Psicológica e Quebra de Vontade", "Extorsão Fria sob Pressão Mortal", "Engenharia Social e Identidade Falsa"]
    },
    {
      key: "pontaria",
      name: "Pontaria",
      defaultAttribute: "physical",
      specialistExamples: ["Pistolas e Combate Curto (CQB)", "Rifles de Precisão", "Armas Improvisadas e Arremesso"],
      masterExamples: ["Tiro Instintivo em Movimento (Duplo Disparo)", "Disparo Cirúrgico a Longa Distância", "Arremesso Letal com Qualquer Objeto"]
    },
    {
      key: "sobrevivencia",
      name: "Sobrevivência",
      defaultAttribute: "spiritual",
      specialistExamples: ["Rastreamento e Caça Urbana", "Furtividade e Emboscada", "Orientação e Abrigo Hostil"],
      masterExamples: ["Caçador de Sombras e Entidades", "Fantasma Urbano (Invisibilidade em Multidão)", "Sobrevivência em Zonas Contaminadas pelo Véu"]
    },
    {
      key: "tecnologia",
      name: "Tecnologia",
      defaultAttribute: "mental",
      specialistExamples: ["Invasão de Sistemas (Hacking)", "Eletrônica e Vigilância", "Explosivos e Demolição"],
      masterExamples: ["Guerra Cibernética e Apagão de Redes", "Engenharia Reversa de Dispositivos Ocultos", "Detonação Controlada e Armadilhas Táticas"]
    },
    {
      key: "veiculos",
      name: "Veículos",
      defaultAttribute: "physical",
      specialistExamples: ["Condução Evasiva (Carros)", "Motocicletas e Becos", "Embarcações e Aeronaves Leves"],
      masterExamples: ["Perseguição em Alta Velocidade e Manobra Letal", "Acrobacia Urbana em Duas Rodas", "Pilotagem Cega sob Condições Extremas"]
    }
  ],

  /**
   * Dificuldades de Teste (0 a 4)
   */
  difficulties: {
    0: { value: 0, label: "0 - Trivial (Apenas Narra)" },
    1: { value: 1, label: "1 - Fácil" },
    2: { value: 2, label: "2 - Comum" },
    3: { value: 3, label: "3 - Difícil" },
    4: { value: 4, label: "4 - Impossível" }
  },

  /**
   * Façanhas (Excesso de Sucessos)
   */
  stunts: [
    { key: "letalidade", label: "Letalidade", description: "Aumenta o dano ou impacto da ação." },
    { key: "rapidez", label: "Rapidez", description: "Executa o feito na metade do tempo." },
    { key: "info", label: "Informação Oculta", description: "O Arauto revela um detalhe extra secreto da cena." },
    { key: "vantagem", label: "Vantagem Tática", description: "O próximo aliado a agir ganha +1 Sucesso automático." },
    { key: "desarmar", label: "Desarmar / Destruir", description: "Quebra a arma do alvo, fechadura ou prova além do sucesso." }
  ],

  /**
   * Estrela de Sete Pontas de São Tomás de Aquino (Vícios ↔ Virtudes)
   */
  aquinasStar: [
    { index: 1, key: "ponta1", vice: "Soberba", virtue: "Humildade", label: "1. Soberba ↔ Humildade" },
    { index: 2, key: "ponta2", vice: "Ira", virtue: "Paciência", label: "2. Ira ↔ Paciência" },
    { index: 3, key: "ponta3", vice: "Avareza", virtue: "Caridade / Generosidade", label: "3. Avareza ↔ Caridade" },
    { index: 4, key: "ponta4", vice: "Acedia (Preguiça)", virtue: "Diligência", label: "4. Acedia ↔ Diligência" },
    { index: 5, key: "ponta5", vice: "Gula", virtue: "Temperança", label: "5. Gula ↔ Temperança" },
    { index: 6, key: "ponta6", vice: "Inveja", virtue: "Benevolência", label: "6. Inveja ↔ Benevolência" },
    { index: 7, key: "ponta7", vice: "Luxúria", virtue: "Castidade", label: "7. Luxúria ↔ Castidade" }
  ],

  /**
   * Graus de Dobra da Realidade no Showdown Cósmico
   */
  showdownDegrees: {
    1: {
      chips: 1,
      key: "logical",
      label: "1 Ficha — Lógico",
      description: "Improvável, no limite da sorte humana, mas fisicamente plausível."
    },
    2: {
      chips: 2,
      key: "illogical",
      label: "2 Fichas — Ilógico",
      description: "Desafia a probabilidade comum e exige sincronia absurda do ambiente."
    },
    3: {
      chips: 3,
      key: "impossible",
      label: "3 Fichas — Impossível",
      description: "Rasga as leis da física, do espaço ou da causalidade na marra."
    }
  },

  /**
   * Os 22 Arcanos Maiores (Epifanias)
   */
  epiphanies: [
    {
      number: "0",
      key: "0-louco",
      name: "0. O Louco",
      passive: "Imprevisível para entidades.",
      active: "Ações suicidas dão certo por acaso.",
      angelicInversion: "Paralisia dogmática diante de qualquer risco não calculado.",
      demonicInversion: "Impulso suicida cego que arrasta aliados para o abismo."
    },
    {
      number: "I",
      key: "I-mago",
      name: "I. O Mago",
      passive: "Sempre acha ferramentas improvisadas.",
      active: "Objetos comuns ferem o sobrenatural.",
      angelicInversion: "As ferramentas exigem ritual geométrico perfeito antes de funcionar.",
      demonicInversion: "A ferramenta improvisada explode ou se volta violentamente contra o usuário."
    },
    {
      number: "II",
      key: "II-sacerdotisa",
      name: "II. A Sacerdotisa",
      passive: "Enxerga rastros do sobrenatural e possuídos.",
      active: "Uma pergunta Sim/Não infalível.",
      angelicInversion: "Silêncio absoluto forçado: incapaz de comunicar o segredo revelado.",
      demonicInversion: "As visões do Véu inundam os olhos com verdades enlouquecedoras e sangrentas."
    },
    {
      number: "III",
      key: "III-imperatriz",
      name: "III. A Imperatriz",
      passive: "Afasta hostilidade instintiva e corrupção.",
      active: "O cenário oferece a salvação material.",
      angelicInversion: "Superproteção sufocante que impede aliados de agir ou atacar.",
      demonicInversion: "O ambiente cobra sangue ou decadência imediata em troca do abrigo."
    },
    {
      number: "IV",
      key: "IV-imperador",
      name: "IV. O Imperador",
      passive: "Autoridade mundana inquestionável.",
      active: "Impõe uma lei verbal temporária (fisicamente impossível de quebrar).",
      angelicInversion: "Impede o próprio Arcano de recuar, mentir ou quebrar protocolo.",
      demonicInversion: "Tirania brutal: a ordem esmaga inocentes ou aliados que hesitarem."
    },
    {
      number: "V",
      key: "V-papa",
      name: "V. O Papa",
      passive: "Pertencimento imediato em qualquer sistema.",
      active: "Força um colapso emocional para confissão.",
      angelicInversion: "Obriga o próprio Arcano a confessar seus pecados em voz alta.",
      demonicInversion: "O alvo confessa, mas entra em histeria violenta ou fanatismo suicida."
    },
    {
      number: "VI",
      key: "VI-enamorados",
      name: "VI. Os Enamorados",
      passive: "Lê perfeitamente dinâmicas e relações.",
      active: "Amarra o próprio dano físico a um inimigo.",
      angelicInversion: "Amarra o destino a um aliado: se um falhar, ambos falham.",
      demonicInversion: "Obsessão destrutiva: todo dano recebido pelo inimigo também fere um aliado próximo."
    },
    {
      number: "VII",
      key: "VII-carro",
      name: "VII. O Carro",
      passive: "Obstáculos não o atrasam.",
      active: "Cria uma via de fuga milagrosa.",
      angelicInversion: "Trajetória linear implacável: impossível desviar ou parar até o fim.",
      demonicInversion: "A rota de fuga atropela e destrói tudo ao redor sem controle de freio."
    },
    {
      number: "VIII",
      key: "VIII-justica",
      name: "VIII. A Justiça",
      passive: "Sente dor perante ilusões/mentiras.",
      active: "O universo retalia imediatamente agressões na mesma moeda.",
      angelicInversion: "Obriga a punir imediatamente um aliado por qualquer mentira ou delito menor.",
      demonicInversion: "A balança pesa para a vingança: o revide causa dano colateral desproporcional."
    },
    {
      number: "IX",
      key: "IX-eremita",
      name: "IX. O Eremita",
      passive: "Invisível digitalmente e fantasma social.",
      active: "Apaga o grupo do radar cósmico por uma cena.",
      angelicInversion: "Isolamento total: aliados não conseguem ouvir, ver ou ajudar o Arcano.",
      demonicInversion: "Apaga temporariamente a memória ou identidade de um vínculo humano querido."
    },
    {
      number: "X",
      key: "X-roda",
      name: "X. A Roda da Fortuna",
      passive: "Balas e destroços desviam dele.",
      active: "Reverte a pior situação possível por puro e ilógico 'acaso'.",
      angelicInversion: "Causalidade congelada: nenhuma sorte ou bônus aleatório funciona na cena.",
      demonicInversion: "A bala ou desastre desviado atinge diretamente um inocente ou aliado."
    },
    {
      number: "XI",
      key: "XI-forca",
      name: "XI. A Força",
      passive: "Imune a pânico, acalma aliados.",
      active: "Força física/resistência sobre-humana via adrenalina.",
      angelicInversion: "Insensibilidade marmórea à dor que oculta ferimentos mortais até o colapso.",
      demonicInversion: "Fúria berserker incontrolável: não distingue portas de pessoas no caminho."
    },
    {
      number: "XII",
      key: "XII-enforcado",
      name: "XII. O Enforcado",
      passive: "Impossível matá-lo 'por acidente' se estiver rendido.",
      active: "Absorve dano letal de um aliado em troca de revelação cósmica.",
      angelicInversion: "Martírio compulsório: fica fisicamente incapaz de se defender na rodada.",
      demonicInversion: "O sangue derramado no sacrifício atrai predadores dos Círculos."
    },
    {
      number: "XIII",
      key: "XIII-morte",
      name: "XIII. A Morte",
      passive: "Causa falhas mecânicas, identifica estado letal.",
      active: "Encerra irreversivelmente um ciclo (mata um ferido, destrói motor).",
      angelicInversion: "Stasis fria: equipamentos médicos e motores do próprio grupo param de funcionar.",
      demonicInversion: "Entropia contagiosa: armas, celulares e veículos aliados entram em pane simultânea."
    },
    {
      number: "XIV",
      key: "XIV-temperanca",
      name: "XIV. A Temperança",
      passive: "Resiste a venenos, estabiliza hemorragias mortais na mão.",
      active: "Mistura elementos lixo em curas/explosivos perfeitos.",
      angelicInversion: "Equilíbrio forçado: transfere metade da vitalidade do curandeiro para o paciente.",
      demonicInversion: "A mistura torna-se volátil e tóxica, cobrando febre e alucinação."
    },
    {
      number: "XV",
      key: "XV-diabo",
      name: "XV. O Diabo",
      passive: "Fareja o pior vício e a fraqueza alheia.",
      active: "Força o alvo a ceder ao seu instinto mais baixo na hora.",
      angelicInversion: "Grilhões de contrato: qualquer promessa dita em cena vira obrigação literal.",
      demonicInversion: "A tentação ricocheteia e desperta o Vício de todos os presentes na sala."
    },
    {
      number: "XVI",
      key: "XVI-torre",
      name: "XVI. A Torre",
      passive: "Enxerga falhas estruturais em prédios ou mentiras.",
      active: "Inicia colapso de estrutura ou equipe com um empurrão.",
      angelicInversion: "Rigidez arquitetônica: portas e saídas trancam-se até o conflito terminar.",
      demonicInversion: "O desabamento foge do controle e soterra a rota de saída do próprio grupo."
    },
    {
      number: "XVII",
      key: "XVII-estrela",
      name: "XVII. A Estrela",
      passive: "Bússola perfeita no escuro.",
      active: "Milagre extremo que salva de execução iminente.",
      angelicInversion: "Farol celeste: a posição do Arcano brilha no Véu para todos os Executores.",
      demonicInversion: "Falsa esperança: o milagre salva a vida, mas entrega a prova ou refém ao inimigo."
    },
    {
      number: "XVIII",
      key: "XVIII-lua",
      name: "XVIII. A Lua",
      passive: "Imune a enganos sobrenaturais e ilusões.",
      active: "Projeta o pior medo do alvo de forma alucinatória no ambiente.",
      angelicInversion: "Luz fria da verdade: expõe os segredos e disfarces do próprio grupo.",
      demonicInversion: "O pesadelo projetado ganha massa sombria e passa a assombrar os aliados também."
    },
    {
      number: "XIX",
      key: "XIX-sol",
      name: "XIX. O Sol",
      passive: "Força a honestidade mundana, ignora escuridão.",
      active: "Destrói o segredo/álibi com provas incontestáveis instantâneas.",
      angelicInversion: "Incapaz de agir nas sombras, mentir ou usar furtividade durante a cena.",
      demonicInversion: "Clarão abrasador que queima evidências frágeis e atrai todas as atenções policiais."
    },
    {
      number: "XX",
      key: "XX-julgamento",
      name: "XX. O Julgamento",
      passive: "Desperta mentes de controle/possessão com um grito.",
      active: "Evoca o carma atrasado/inimigo passado do alvo na cena.",
      angelicInversion: "Tribunal imediato: uma dívida antiga do próprio Arcano bate à porta.",
      demonicInversion: "O inimigo invocado chega em frenesi letal contra todos na cena."
    },
    {
      number: "XXI",
      key: "XXI-mundo",
      name: "XXI. O Mundo",
      passive: "100% protegido enquanto pacífico no meio do caos.",
      active: "Pula a cena para a segurança (Fade to Black).",
      angelicInversion: "Clausura pacífica: qualquer ato agressivo de um aliado quebra a proteção com choque.",
      demonicInversion: "O salto para a segurança deixa algo ou alguém vital para trás nas mãos da Banca."
    }
  ]
};
