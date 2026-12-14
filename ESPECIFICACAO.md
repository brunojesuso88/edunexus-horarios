# Especificação do Edunexus - Horários

Referência: aSc TimeTables instalado neste computador, observado em 14/12/2026 pelas telas,
sem ler o código do programa. Regra do projeto: não inventar funções. Nome, ícones e código são próprios.

Situação: `[x]` feito, `[ ]` falta.

## Tela principal
- [x] Grade: uma linha por turma; dias em colunas, divididos em aulas
- [x] Cartão com a abreviatura da disciplina, na cor do professor
- [x] Faixa inferior com as aulas não colocadas
- [x] Painel do cartão: disciplina, turma, professor

## Mover aulas (comportamento observado)
- [x] Clicar num cartão o "pega"; o topo de cada aula fica verde (professor livre e turma vaga),
      vermelho (professor ocupado), cinza (turma ocupada) ou verde também quando a troca com a posição
      de origem não cria conflito (regra deduzida das telas; confirmar com mais casos)
- [x] Soltar no cinza: troca, e o cartão retirado fica na mão
- [x] Soltar no vermelho: menu "Conflitos encontrados" (remover conflitos e colocar / cancelar /
      ignorar conflitos e colocar)
- [x] Botão direito larga o cartão (observado; Esc não larga)
- [x] Menu do botão direito: Bloquear, Remover, Apagar linha
- [ ] Menu do botão direito: Sala, Editar aula, Grade de aulas, Visualizar, Procurar, Tempo livre,
      Teste, Quick changes

## Abas
| Aba | Botões no original |
|---|---|
| Principal | Novo, Abrir, Salvar, Imprimir, Visualizar impressão, Disciplinas, Turmas, Salas, Professores, Seminários, Relações, Teste, Criar novo, Generate in cloud, Verificação, Escola, Horário Online |
| Arquivo | Novo, Abrir, Fechar, demonstrações, Salvar, Imprimir, Visualizar impressão, Importar, Exportar, Comparar, Enviar, Horário Online |
| Especificações | Assistente, Escola, Disciplinas, Turmas, Salas, Professores, Seminários, Relações, Lista de restrições, Alterar |
| Visualizar | Desfazer, Refazer, Definir, Aumentar, Semana, Mostrar tabulações, Horários relacionados |
| Horário | Teste, Criar novo, Generate in cloud, Otimizar, Analisar, Parâmetros, Lista de restrições, Verificação, Advisor, Estatísticas, Designar salas, Bloquear, Desbloquear, Remover horário |
| Opções | Escola, Personalizar, Avançado, Aspecto, Fonte, Traduzir, barras |
| Ajuda | Tutorial, Dica do dia, Sobre, Suporte etc. |

## Cadastros
- [x] Disciplinas, turmas, professores e salas: listar, novo, editar, remover
- [x] Aulas (contrato): nova, editar, remover; vários professores e turmas reunidas
- [x] Remover um professor apaga também as aulas dele (observado). Para turma e disciplina foi
      feito igual, por analogia (conferir)
- [ ] Importar, campos personalizados, coordenador no editor de professor, etapa
- [ ] Aulas duplas, mais semanas/durações, divisões de turma, grupos, seminários
- [ ] Opções de sala na aula: sala fixa, compartilhada, salas do professor/disciplina

## Tempo livre e restrições
- [x] Grade dia x aula: esquerdo avança Adequado > Condicional > Inadequado; direito volta;
      clicar no dia ou no número muda a linha/coluna inteira; "Aplicar a todos"; fundo cinza = horário atual
- [x] Mover à mão para um horário inadequado não gera aviso (observado)
- [x] Restrições de professor, turma e disciplina: guardadas (ainda sem efeito)
- [x] Relações entre cartões: as 14 condições; importância Baixa, Normal, Alta, Rigoroso, Otimizar
- [ ] Sub-opções das relações (ordem, configurações de distribuição, botão Avançado)
- [ ] Níveis intermediários de "Distribuição pela semana" (só foram vistos dois)
- [ ] Trânsitos entre prédios

## Escola
- [x] Nome da escola
- [x] Ano letivo, aulas por dia (padrão 7), horários e nomes das aulas, número e nomes dos dias
- [x] Novo: horário em branco (o assistente de 7 passos do original foi removido a pedido do usuário)
- [x] Duplo clique em disciplina, turma ou professor abre o Contrato; na aula, abre "Editar aula"
- [ ] Fim de semana, várias semanas, intervalos impressos, sinais por turma, combinar dias

## Geração
Observado no original: "Criar novo" abre "Criação de horário" (Testar o horário; Iniciar criação;
complexidade Normal/Grande/Enorme, padrão Grande; restrições Rascunho / Permitir relaxamento /
Rigoroso; o que gerar: Todo o horário). Ao não completar, abre "Falha - Criação não completada" com
Período, Horários verificados, Professor mais complicado, Turma mais complicada, Condições
quebradas e Cartões ainda não colocados. Com o Horário Teste o original deixou 5 cartões de fora
e 7 condições quebradas em 3 s (a contagem de condições dele não é comparável com a daqui).
Parâmetros: horários diferentes (ligado), esgotamento (desligado, 6), janelas dos professores (ligado, 4).

- [x] Criar novo: tempo livre, choques e cartões bloqueados são obrigatórios; no Horário Teste
      ficam 1 ou 2 cartões de fora
- [x] Restrições de professor; turma (2ª aula, interrogação); distribuição da disciplina
- [x] 4 relações: não no mesmo dia; não consecutivas; mesmo período a cada dia; primeira ou última
- [ ] Outras 10 relações; almoço, preparação, coordenador diário, aulas duplas
- [ ] Modos Rascunho e Rigoroso; tela de parâmetros; Testar o horário; Verificação
- [ ] Título da janela quando a criação completa (não foi visto no original)

### Regras que o original aplica ao Horário Teste (tela "Verificação")
Só as padrão; não há restrições nem relações inseridas:
dois cartões na mesma posição (turma e professor); posição proibida no tempo livre; máximo de 4
janelas por semana (professor); bloco didático (turma); cartão deve ser colocado; distribuição de
cartões pela semana. Distribuição: com 1 ou 2 aulas não há exigência; com 3 ou mais, máximo de
ceil(aulas / dias possíveis) por dia e mínimo de min(aulas, dias possíveis) dias. Deduzida das
115 aulas: no horário original a regra aponta as mesmas 6 quebras que ele mostra.
- [x] Botão Verificação: painel com as regras quebradas agrupadas (Objeto | Descrição); ao clicar
      num item, a turma é contornada de vermelho e os outros cartões ficam apagados. No Horário Teste
      os 6 itens saem com o mesmo texto do original. Os textos das outras regras só foram vistos em
      parte (nomes das regras padrão); os das restrições opcionais são nossos
- [ ] "Lista de restrições inseridas" (aba Horário), com as regras atendidas também

## Relatórios
- [x] Horário de cada turma
- [x] Horário de cada professor: 4 por folha, "Professor(a) Nome", disciplina no canto, turma no centro
- [x] Horário total dos professores: 10 por folha, turma em cada casa
- [x] Horário resumido das turmas: uma folha, disciplina em cada casa\n- [ ] De cada sala, cada disciplina; total das salas; cartazes.
      Filtro (turmas, professores, salas, disciplinas, dias, períodos), estilo, tamanhos, cores, colunas extras

## Arquivos
- [x] Importar o XML exportado pelo original; salvar e reabrir em `.json`
- O `.roz` não é lido: no original, use Arquivo > Exportar para gerar o XML.
- O XML não traz tempo livre, restrições nem relações; eles precisam ser cadastrados aqui.
  O tempo livre dos 24 professores do Horário Teste foi copiado para `../Horário Teste.json`.
  Abrir o XML de novo substitui o que foi cadastrado;
  use Salvar e reabra o `.json`.

## Arrastar cartões
- [x] Da grade para a parte de baixo (tira do horário), de baixo para a grade (coloca) e entre posições

## Abrir arquivo .roz (somente leitura)
- [x] Disciplinas, professores, turmas, grupos, aulas, cartões, aulas por dia e horários, ano e nome
- [x] Cartões travados (conferido com o original)
- [x] Tempo livre dos professores (inadequado conferido; "condicional" ainda não conferido)
- [ ] Salas, relações, coordenador, tempo livre de turmas e disciplinas,
      nomes de dias alterados, nome/e-mail/sexo do professor
- [ ] Gravar .roz (o programa salva em .json)

## Assistente (função própria, não existe no original)
- [x] Distribuição dos professores: janelas, aula isolada, dia sobrecarregado (diferença de 3 ou mais aulas
      entre os dias usados), dia disponível sem uso (informação); painel com destaque na grade
- [x] Aba Disponibilidade: professores disponíveis por dia e por horário (vermelho poucos, amarelo
      intermediário, verde muitos; três faixas iguais entre o menor e o maior valor)
- [x] Motor: preferências (janelas, aula isolada, dia sobrecarregado), troca em cadeia entre dois horários,
      acabamento focado nas condições quebradas, tabela de choques (cerca de 4x mais rápido);
      medição em ferramentas/medir-motor.js
- [x] Otimizar com os três modos do original: gerar de novo, só adicionar os não colocados, geração segura
- [x] Assistente (sem custo): para cada aula de fora, condição quebrada e aviso de distribuição, trocas
      testadas pelo motor (uma ou duas trocas em cadeia), com Ver e Aplicar (Desfazer funciona)
- [x] Copiar para o Claude: relatório completo do horário para colar numa conversa
- [ ] IA dentro do programa (chave de API): opcional, não feito
