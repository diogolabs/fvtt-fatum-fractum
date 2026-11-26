# Fatum Fractum — O Destino Partido (Foundry VTT v13 & v14 Game System)

Game System oficial de **Fatum Fractum (SRD)** para **Foundry VTT v13 e v14**, com motor de cartas integrado e janela **A Mesa da Banca** baseada em [`diogolabs/fvtt-card-table`](https://github.com/diogolabs/fvtt-card-table).

## Funcionalidades Implementadas (100% Fiéis ao SRD)

1. **Criação de Personagem (`Arcano` em 5 Passos):**
   - **Passo 1 — Atributos (A Mão Inicial):** ♣️ Físico (Paus ↔ Ouros), ♥️ Social (Copas ↔ Espadas), ♦️ Mental (Ouros ↔ Paus) e ♠️ Espiritual (Espadas ↔ Copas), escala de 1 (*Frágil*) a 5 (*Incrível*), contador automático dos 6 pontos de criação.
   - **Passo 2 — Especializações (O Funil):** Níveis 0 (*Ignorante*), 1 (*Treinado* +1), 2 (*Especialista* +2) e 3 (*Mestre* +3 sucessos automáticos), com botão para carregar instantaneamente as **12 Especializações da tabela do SRD**.
   - **Passo 3 — O Conceito:** Identidade, Acesso e Problemão, com botões integrados de **A Carteirada** (Jogador ➡️ Banca: troca 1 carta de um teste falho) e **A Cobrança** (Arauto ➡️ Saco: força o Problemão em cena).
   - **Passo 4 — O Vício e a Virtude (A Estrela de Sete Pontas de São Tomás de Aquino):** Ressonância coletiva das 7 pontas, ganho de +1 ficha imediata no Saco quando a característica pessoal é acionada em cena (Vermelha p/ Vício, Preta p/ Virtude) e evolução permanente de +1 Livre-Arbítrio ao completar o ciclo de 7 pontas.
   - **Passo 5 — A Epifania (22 Arcanos Maiores):** Sorteio de 3 cartas dentre os 22 Arcanos Maiores para escolher 1, com Dons Passivo e Ativo, controle de Abuso na mesma cena (que gera Estigma) e as Inversões Angelical, Demoníaca e Fogo Cruzado.

2. **Resolução de Testes e Fluxo do Baralho (Sem Dados, 52 Cartas):**
   - Saque do topo do **Baralho do Destino** igual ao nível do Atributo.
   - Cálculo automático de sucessos (Cartas do Naipe Exato + Grau da Especialização) e **Façanhas** por sucesso excedente.
   - **O Olho da Banca (Falha Crítica):** Detecta quando 0 cartas do Naipe Exato são sacadas e a maior carta da mão pertence ao **Naipe Oposto**. Se os sucessos automáticos já alcançavam a Dificuldade, exibe no Chat os botões interativos do dilema: **1. Fracasso Miserável** ou **2. Intrusão da Banca** (+1 Ficha da Banca para o Saco).
   - **Fluxo do Baralho:** Apenas as cartas do Naipe Exato vão para o **Descarte**; todas as demais retornam automaticamente para o **fundo do baralho**.
   - **Relógio do Apocalipse:** Quando a 52ª carta é sacada, a Banca recebe automaticamente **+1 ficha por personagem vivo na cena** e o descarte é reembaralhado.

3. **A Mesa da Banca (`Ctrl+B` / Botão nos Controles de Cena / Aba de Cartas):**
   - Baseada em `fvtt-card-table` (`ApplicationV2`).
   - **Saco do Livre-Arbítrio às Cegas** (`1 + nº de jogadores`) e **Reserva da Banca**.
   - **Showdown Cósmico (Texas Hold'em 1x por sessão):**
     - Escolha do Grau de Dobra: **1 Ficha (Lógico)**, **2 Fichas (Ilógico)** ou **3 Fichas (Impossível)** puxadas às cegas do Saco, calculando o Matiz de Ordem (Maioria Preta) ou Entropia (Maioria Vermelha).
     - Distribui 2 cartas secretas para o Jogador, 2 cartas secretas para a Banca e abre as **3 cartas do Flop** no centro da mesa.
     - Fluxo dramático completo de **Flerte da Banca** ➡️ **Decisão do Jogador (Fold, Call ou Contra-Flerte canalizando Epifania)** ➡️ **Decisão obrigatória da Banca (Fold ou Call)** ➡️ **Avaliador de Poker e aplicação automática de Estigmas** se a Banca vencer.
