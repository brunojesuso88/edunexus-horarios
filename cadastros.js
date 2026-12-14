// Telas de cadastro, tempo livre, restrições e relações, com os mesmos campos do original.
(function () {
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const H = () => App.h();
  const alterar = f => { App.mudar(f); App.desenhar(); };
  const copia = o => JSON.parse(JSON.stringify(o));

  // Abre uma janela; botoes = [texto, ação]. A ação que devolve false mantém a janela aberta.
  function janela(titulo, corpo, botoes) {
    const d = document.createElement('dialog');
    d.innerHTML = `<h3>${esc(titulo)}</h3><div class="corpo">${corpo}</div><div class="botoes"></div>`;
    botoes.forEach(([texto, acao]) => {
      const b = document.createElement('button');
      b.textContent = texto;
      b.onclick = () => { if (!acao || acao(d) !== false) d.close(); };
      d.querySelector('.botoes').appendChild(b);
    });
    d.onclose = () => d.remove();
    d.oncontextmenu = e => e.preventDefault();
    document.body.appendChild(d);
    d.showModal();
    return d;
  }

  // ---------- formulários ----------
  // campo = [chave, rótulo, tipo, extra]
  function formulario(campos, valores) {
    return campos.map(([chave, rotulo, tipo, extra]) => {
      const v = valores[chave];
      if (tipo === 'titulo') return `<h4>${esc(rotulo)}</h4>`;
      if (tipo === 'marca') return `<label class="campo"><input type="checkbox" name="${chave}" ${v ? 'checked' : ''}> ${esc(rotulo)}</label>`;
      if (tipo === 'escolha' || tipo === 'varios') {
        const escolhidos = [].concat(v ?? []).map(String);
        return `<label class="campo">${esc(rotulo)} <select name="${chave}" ${tipo === 'varios' ? 'multiple size="7"' : ''}>`
          + extra.map(([valor, texto]) => `<option value="${esc(valor)}" ${escolhidos.includes(String(valor)) ? 'selected' : ''}>${esc(texto)}</option>`).join('') + '</select></label>';
      }
      return `<label class="campo">${esc(rotulo)} <input type="${tipo || 'text'}" name="${chave}" value="${esc(v ?? extra ?? (tipo === 'color' ? '#ffffff' : ''))}"></label>`;
    }).join('');
  }

  function ler(d, campos) {
    const r = {};
    campos.forEach(([chave, , tipo]) => {
      const e = d.querySelector(`[name="${chave}"]`);
      if (!e) return;
      if (tipo === 'marca') r[chave] = e.checked;
      else if (tipo === 'varios') r[chave] = [...e.selectedOptions].map(o => o.value);
      else if (tipo === 'number') r[chave] = e.value === '' ? '' : Number(e.value);
      else r[chave] = e.value.trim();
    });
    return r;
  }

  // ---------- entidades ----------
  const TIPOS = {
    disciplina: {
      titulo: 'Disciplinas', um: 'Disciplina', genero: 'a disciplina', novo: 'Nova',
      itens: () => Object.values(H().disciplinas),
      campos: () => [['nome', 'Nome da disciplina:'], ['curto', 'Abreviatura:'], ['cor', 'Cor:', 'color'], ['numero', 'Número:']],
      gravar: o => { H().disciplinas[o.id] = o; },
      remover: id => Modelo.removerDisciplina(H(), id),
      usa: (aula, id) => aula.disciplina === id,
    },
    turma: {
      titulo: 'Turmas', um: 'Turma', genero: 'a turma', novo: 'Nova',
      itens: () => H().turmas,
      campos: () => [['nome', 'Nome da turma:'], ['curto', 'Abreviatura:'], ['cor', 'Cor:', 'color'],
        ['coordenador', 'Professor coordenador:', 'escolha', [['', '']].concat(opcoes('professor'))], ['numero', 'Número:']],
      gravar: o => {
        const i = H().turmas.findIndex(t => t.id === o.id);
        if (i < 0) { H().turmas.push(o); Modelo.grupoInteiro(H(), o.id); } else H().turmas[i] = o;
      },
      remover: id => Modelo.removerTurma(H(), id),
      usa: (aula, id) => aula.turmas.includes(id),
    },
    sala: {
      titulo: 'Salas', um: 'Sala', genero: 'a sala', novo: 'Nova',
      itens: () => Object.values(H().salas),
      campos: () => [['nome', 'Nome da sala:'], ['curto', 'Abreviatura:'], ['compartilhada', 'Sala compartilhada', 'marca'],
        ['supervisao', 'Esta aula requer supervisão', 'marca'], ['cor', 'Cor:', 'color']],
      gravar: o => { H().salas[o.id] = o; },
      remover: id => Modelo.removerSala(H(), id),
      usa: (aula, id) => aula.sala === id,
    },
    professor: {
      titulo: 'Professores', um: 'Professor', genero: 'o professor', novo: 'Novo',
      itens: () => Object.values(H().professores),
      campos: () => [['sobrenome', 'Sobrenome:'], ['primeiro', 'Primeiro nome:'], ['curto', 'Abreviatura:'], ['homem', 'Homem', 'marca'],
        ['contrato', 'Contrato do professor (opcional):', 'number'], ['email', 'E-mail:'], ['telefone', 'Telefone:'],
        ['titulo', 'Título:'], ['numero', 'Número:'], ['cor', 'Cor:', 'color']],
      preparar: o => ({ ...o, sobrenome: o.sobrenome || o.nome }),
      concluir: o => ({ ...o, nome: [o.primeiro, o.sobrenome].filter(Boolean).join(' ') }),
      gravar: o => { H().professores[o.id] = o; },
      remover: id => Modelo.removerProfessor(H(), id),
      usa: (aula, id) => aula.professores.includes(id),
    },
  };

  function opcoes(tipo) {
    return TIPOS[tipo].itens().map(i => [i.id, i.nome]);
  }
  const achar = (tipo, id) => TIPOS[tipo].itens().find(i => i.id === id);
  const aulasDe = (tipo, id) => Object.values(H().aulas).filter(a => TIPOS[tipo].usa(a, id));

  function editar(tipo, id, depois) {
    const t = TIPOS[tipo];
    const atual = id ? achar(tipo, id) : { id: Modelo.novoId() };
    const campos = t.campos();
    const valores = t.preparar && id ? t.preparar(atual) : atual;
    janela(t.um, formulario(campos, valores), [
      ['OK', d => {
        let o = { ...atual, ...ler(d, campos) };
        if (t.concluir) o = t.concluir(o);
        if (!o.nome || !o.curto) { alert('Preencha o nome e a abreviatura.'); return false; }
        alterar(() => t.gravar(o));
        depois();
      }],
      ['Cancelar'],
    ]);
  }

  // Lista com os botões do original
  function painelLista(tipo, elemento) {
    const t = TIPOS[tipo];
    let sel = null;
    elemento.innerHTML = '<div class="painel-lista"><div class="itens"></div><div class="acoes"></div></div>';
    const itens = elemento.querySelector('.itens');
    const botao = (texto, acao) => {
      const b = document.createElement('button');
      b.textContent = texto;
      b.onclick = acao;
      elemento.querySelector('.acoes').appendChild(b);
    };
    const comSelecao = f => () => { if (sel) f(sel); };
    botao(t.novo, () => editar(tipo, null, atualizar));
    botao('Editar', comSelecao(id => editar(tipo, id, atualizar)));
    botao('Remover', comSelecao(id => {
      if (!confirm(`Tem certeza de que quer remover ${t.genero}?`)) return;
      alterar(() => t.remover(id));
      sel = null;
      atualizar();
    }));
    botao('Aulas', comSelecao(id => aulas(tipo, id, atualizar)));
    if (tipo !== 'sala') {
      botao('Tempo livre', comSelecao(id => tempoLivre(tipo, id, atualizar)));
      botao('Restrições', comSelecao(id => restricoes(tipo, id)));
    }

    function atualizar() {
      itens.innerHTML = '<table class="selecionavel"><tr><th></th><th>Nome</th><th>Abreviatura</th><th>Quantidade</th><th>Tempo livre</th></tr>'
        + t.itens().map(i => {
          const total = aulasDe(tipo, i.id).reduce((s, a) => s + a.porSemana, 0);
          const marcados = Object.keys(i.tempoLivre || {}).length;
          return `<tr data-id="${esc(i.id)}" class="${i.id === sel ? 'sel' : ''}"><td><span class="amostra" style="background:${esc(i.cor || 'transparent')}"></span></td>`
            + `<td>${esc(i.nome)}</td><td>${esc(i.curto)}</td><td>${total}</td><td>${marcados ? marcados + ' marcados' : ''}</td></tr>`;
        }).join('') + '</table>';
    }
    itens.onclick = e => {
      const tr = e.target.closest('tr[data-id]');
      if (!tr) return;
      sel = tr.dataset.id;
      // só marca a linha: redesenhar no primeiro clique atrapalha o duplo clique
      itens.querySelectorAll('tr[data-id]').forEach(x => x.classList.toggle('sel', x === tr));
    };
    // como no original: o duplo clique abre o contrato (as aulas) do item
    itens.ondblclick = e => {
      if (!e.target.closest('tr[data-id]')) return;
      if (tipo === 'sala') editar(tipo, sel, atualizar); else aulas(tipo, sel, atualizar);
    };
    atualizar();
  }

  function lista(tipo) {
    const d = janela(TIPOS[tipo].titulo, '', [['Fechar']]);
    painelLista(tipo, d.querySelector('.corpo'));
  }

  // ---------- aulas (contrato) ----------
  const ICONE = { disciplina: 'Disciplinas', turma: 'Turmas', sala: 'Salas', professor: 'Professores' };

  function aulas(tipo, id, depois) {
    let sel = null;
    const item = achar(tipo, id);
    const nomes = (mapa, ids) => ids.map(x => mapa[x]?.nome).filter(Boolean).join(', ');
    const turmas = ids => H().turmas.filter(t => ids.includes(t.id)).map(t => t.curto).join(', ');
    const d = janela('Contrato', '', [
      ['Nova aula', () => { editarAula(null, { [tipo]: id }, atualizar); return false; }],
      ['Editar aula', () => { if (sel) editarAula(sel, {}, atualizar); return false; }],
      ['Remover', () => {
        if (sel && confirm('Tem certeza de que quer remover a aula?')) {
          alterar(() => Modelo.removerAula(H(), sel));
          sel = null;
          atualizar();
        }
        return false;
      }],
      ['Copiar para', () => false],
      ['Adicionar mais', () => false],
      ['Fechar', () => { depois(); }],
    ]);
    d.classList.add('contrato');
    d.querySelectorAll('.botoes button').forEach(b => {
      if (b.textContent === 'Copiar para' || b.textContent === 'Adicionar mais') { b.disabled = true; b.title = 'Ainda não disponível'; }
    });

    // etiqueta da disciplina na cor do professor, como nos cartões
    const etiqueta = a => {
      const cor = H().professores[a.professores[0]]?.cor || '#FFFFFF';
      const [r, g, b] = [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16));
      return `<span class="sigla" style="background:${esc(cor)};color:${r * 0.299 + g * 0.587 + b * 0.114 < 110 ? '#fff' : '#000'}">${esc(H().disciplinas[a.disciplina]?.curto)}</span>`;
    };

    function atualizar() {
      d.querySelector('.corpo').innerHTML = `<div class="cabeca-contrato">${Icones(ICONE[tipo])}<div><b>${esc(item.nome)}</b>${esc(item.curto)}</div></div>`
        + '<table class="selecionavel"><tr><th>Disciplina</th><th>Professor</th><th>Turma</th><th>Quantidade</th><th>Duração</th><th>Salas</th><th>Semana</th></tr>'
        + aulasDe(tipo, id).map(a => `<tr data-id="${esc(a.id)}" class="${a.id === sel ? 'sel' : ''}"><td>${etiqueta(a)}${esc(H().disciplinas[a.disciplina]?.nome)}</td>`
          + `<td>${esc(nomes(H().professores, a.professores))}</td><td>${esc(turmas(a.turmas))}</td><td>${a.porSemana}</td><td>1</td><td>${esc(H().salas[a.sala]?.curto)}</td><td></td></tr>`).join('') + '</table>';
    }
    const corpo = d.querySelector('.corpo');
    corpo.onclick = e => {
      const tr = e.target.closest('tr[data-id]');
      if (!tr) return;
      sel = tr.dataset.id;
      corpo.querySelectorAll('tr[data-id]').forEach(x => x.classList.toggle('sel', x === tr));
    };
    corpo.ondblclick = e => { if (e.target.closest('tr[data-id]')) editarAula(sel, {}, atualizar); };
    atualizar();
  }

  function editarAula(id, padrao, depois) {
    const atual = id ? H().aulas[id] : {
      id: Modelo.novoId(), porSemana: 1, sala: padrao.sala || '', disciplina: padrao.disciplina,
      professores: padrao.professor ? [padrao.professor] : [], turmas: padrao.turma ? [padrao.turma] : [],
    };
    const campos = [
      ['professores', 'Professor (Ctrl para mais professores):', 'varios', opcoes('professor')],
      ['disciplina', 'Disciplina:', 'escolha', opcoes('disciplina')],
      ['turmas', 'Turma (Ctrl para turmas reunidas):', 'varios', opcoes('turma')],
      ['porSemana', 'Aulas/semana:', 'number'],
      ['sala', 'Sala:', 'escolha', [['', '']].concat(opcoes('sala'))],
    ];
    janela('Aula', formulario(campos, atual), [
      ['OK', d => {
        const o = { ...atual, ...ler(d, campos) };
        if (!o.disciplina || !o.turmas.length || !o.professores.length || !(o.porSemana >= 1)) {
          alert('Escolha professor, disciplina, turma e a quantidade de aulas.');
          return false;
        }
        o.porSemana = Math.floor(o.porSemana);
        alterar(() => Modelo.salvarAula(H(), o));
        depois();
      }],
      ['Cancelar'],
    ]);
  }

  // ---------- tempo livre ----------
  // 0 adequado, 1 condicional, 2 inadequado. Botão esquerdo avança; direito volta.
  function tempoLivre(tipo, id, depois) {
    const alvo = achar(tipo, id);
    const marcas = copia(alvo.tempoLivre || {});
    const simbolo = ['<span class="ok">✔</span>', '<span class="talvez">?</span>', '<span class="nao">✘</span>'];
    const atual = chave => marcas[chave] || 0;
    const por = (chave, v) => { if (v) marcas[chave] = v; else delete marcas[chave]; };
    const ocupado = new Set(H().cartoes.filter(c => TIPOS[tipo].usa(H().aulas[c.idAula], id)).map(c => `${c.dia}-${c.aula}`));
    const gravar = itens => alterar(() => itens.forEach(x => { TIPOS[tipo].gravar({ ...x, tempoLivre: copia(marcas) }); }));
    const d = janela(`Tempo livre - ${alvo.nome}`, '', [
      ['Aplicar a todos', () => {
        if (confirm('Aplicar este tempo livre a todos?')) gravar(TIPOS[tipo].itens());
        return false;
      }],
      ['OK', () => { gravar([achar(tipo, id)]); depois(); }],
      ['Cancelar'],
    ]);
    const corpo = d.querySelector('.corpo');

    function atualizar() {
      corpo.innerHTML = '<table class="tempo"><tr><th></th>' + H().periodos.map(p => `<th data-aula="${p.numero}">${esc(p.nome)}</th>`).join('') + '</tr>'
        + H().dias.map(dia => `<tr><th data-dia="${dia.posicao}">${esc(dia.curto)}</th>`
          + H().periodos.map(p => {
            const k = `${dia.posicao}-${p.numero}`;
            return `<td data-k="${k}" class="${ocupado.has(k) ? 'ocupado' : ''}">${simbolo[atual(k)]}</td>`;
          }).join('') + '</tr>').join('')
        + '</table><p><span class="ok">✔</span> Adequado <span class="talvez">?</span> Condicional <span class="nao">✘</span> Inadequado</p>'
        + '<p>Use o botão direito ou esquerdo do mouse para definir. O fundo cinza mostra o horário atual.</p>';
    }
    function clicar(e, passo) {
      const celula = e.target.closest('[data-k],[data-dia],[data-aula]');
      if (!celula) return;
      const { k, dia, aula } = celula.dataset;
      const chaves = k ? [k]
        : dia !== undefined ? H().periodos.map(p => `${dia}-${p.numero}`)
          : H().dias.map(x => `${x.posicao}-${aula}`);
      // linha e coluna inteiras seguem a primeira célula
      const novo = (atual(chaves[0]) + passo) % 3;
      chaves.forEach(c => por(c, novo));
      atualizar();
    }
    corpo.onclick = e => clicar(e, 1);
    corpo.oncontextmenu = e => { e.preventDefault(); clicar(e, 2); };
    atualizar();
  }

  // ---------- restrições ----------
  const interrogacao = [['', 'Arbitrário'], ...[0, 1, 2, 3, 4, 5].map(n => [n, String(n)])];
  const RESTRICOES = {
    professor: [
      ['limiteJanelas', 'Número limite de janelas no horário', 'marca'], ['maxJanelas', 'Número máximo de janelas:', 'number', 10],
      ['limiteDias', 'Número limite de dias', 'marca'], ['maxDias', 'Número de dias que o professor:', 'number', 10],
      ['semTresJanelas', 'O professor não pode ter 3 janelas no dia', 'marca'],
      ['minMax', 'Definir número mín./máx. de aulas por dia', 'marca'], ['minDia', 'Mínimo:', 'number', 0], ['maxDia', 'Máximo:', 'number', 20],
      ['ignorarFimDeSemana', 'Não verificar mín. e máx. em finais de semana', 'marca'],
      ['limiteConsecutivas', 'Número limite de aulas consecutivas', 'marca'], ['maxConsecutivas', 'Número máximo de períodos:', 'number', 7],
      ['maxInterrogacao', 'Máx. na posição de interrogação:', 'escolha', interrogacao],
    ],
    turma: [
      ['entraNaSegunda', 'Permitir a entrada na 2ª aula do dia', 'marca'],
      ['maxInterrogacao', 'Máx. na posição de interrogação:', 'escolha', interrogacao],
      ['preparacao', 'Preparação', 'marca'], ['maxPreparo', 'Número máximo de aulas por dia que necessitam de preparo:', 'number', 3],
      ['terminamJuntos', 'Os grupos de alunos têm que terminar o dia ao mesmo tempo', 'marca'],
      ['almoco', 'Almoço', 'marca'], ['almocoDe', 'O almoço deve ser no intervalo de:', 'number', 5], ['almocoAte', 'até:', 'number', 7],
      ['semAulaAposAlmoco', 'Proibir outras aulas após o almoço quando ele cair na última hora do intervalo', 'marca'],
      ['coordenadorDiario', 'Professor Coordenador deve lecionar para esta turma diariamente em uma hora específica', 'marca'],
    ],
    disciplina: [
      ['deverDeCasa', 'É necessário o preparo de dever de casa', 'marca'],
      ['maxInterrogacao', 'Máx. na posição de interrogação:', 'escolha', interrogacao],
      ['duplasNoIntervalo', 'Aulas duplas podem ultrapassar o intervalo', 'marca'],
      ['passaIntervalo', 'Pode ultrapassar o intervalo', 'marca'],
      ['tamanhoContrato', 'Tamanho para contrato do professor:', 'number', 1],
      ['maxEstudantes', 'Máximo de estudantes na aula desta disciplina:', 'number'],
      ['distribuicao', 'Distribuição de cartões pela semana:', 'escolha', [['baixa', 'Distribuição baixa (pode ser mais vezes por dia)'], ['ideal', 'Distribuição ideal']]],
      ['temporaria', 'Disciplina temporária', 'marca'],
    ],
  };

  function restricoes(tipo, id) {
    const alvo = achar(tipo, id);
    const campos = RESTRICOES[tipo];
    const gravar = (d, itens) => {
      const r = ler(d, campos);
      alterar(() => itens.forEach(x => TIPOS[tipo].gravar({ ...x, restricoes: { ...r } })));
    };
    janela(`Restrições - ${alvo.nome}`, formulario(campos, alvo.restricoes || {})
      + '<p class="nota">Usadas pelo Criar novo. Almoço, preparação, coordenador diário e opções de aulas duplas ainda não são atendidos.</p>', [
      ['Aplicar a todos', d => { if (confirm('Aplicar estas restrições a todos?')) gravar(d, TIPOS[tipo].itens()); return false; }],
      ['OK', d => gravar(d, [achar(tipo, id)])],
      ['Cancelar'],
    ]);
  }

  // ---------- relações entre cartões ----------
  const CONDICOES = [
    'Não podem ser colocadas no mesmo dia.',
    'Não podem ser colocadas consecutivamente no mesmo dia.',
    'Distribuição de cartões pela semana',
    'As duas disciplinas devem ser dadas em um dia.',
    'As duas disciplinas devem ser lecionadas seguidas',
    'O intervalo não pode ser entre um grupo de aulas.',
    'Grupo de cartões de diferentes turmas devem estar em um dia.',
    'Os cartões divididos de uma disciplina devem estar em um dia.',
    'Estas disciplinas para os grupos de turmas listadas devem começar ao mesmo tempo.',
    'As disciplinas selecionadas têm que estar ao mesmo tempo em todas as turmas selecionadas.',
    'Esta disciplina deve estar no mesmo período a cada dia',
    'Reservar espaços para disciplinas selecionadas',
    'Disciplina deve ser primeira ou última',
    'As disciplinas selecionadas podem estar no turno da tarde (fora do bloco de ensino)',
  ].map(c => [c, c]);
  const IMPORTANCIA = ['Baixa', 'Normal', 'Alta', 'Rigoroso', 'Otimizar'].map(x => [x, x]);

  function relacoes() {
    let sel = null;
    const achada = () => H().relacoes.find(r => r.id === sel);
    const d = janela('Relações entre cartões', '', [
      ['Adicionar', () => { editarRelacao(null, atualizar); return false; }],
      ['Editar', () => { if (achada()) editarRelacao(sel, atualizar); return false; }],
      ['Remover', () => {
        if (achada() && confirm('Tem certeza de que quer remover a relação?')) {
          alterar(() => { H().relacoes = H().relacoes.filter(r => r.id !== sel); });
          atualizar();
        }
        return false;
      }],
      ['Ativar/Desativar', () => {
        if (achada()) { alterar(() => { achada().inativa = !achada().inativa; }); atualizar(); }
        return false;
      }],
      ['OK'],
    ]);
    function atualizar() {
      const nomes = r => r.disciplinas.map(x => H().disciplinas[x]?.curto).filter(Boolean).join(', ');
      const turmas = r => r.todas ? 'Todas as turmas' : H().turmas.filter(t => r.turmas.includes(t.id)).map(t => t.curto).join(', ');
      d.querySelector('.corpo').innerHTML = H().relacoes.length
        ? '<table class="selecionavel"><tr><th>Disciplinas</th><th>Aplicar para</th><th>Descrição</th><th>Importância</th><th>Observação</th></tr>'
          + H().relacoes.map(r => `<tr data-id="${esc(r.id)}" class="${r.id === sel ? 'sel' : ''} ${r.inativa ? 'inativa' : ''}"><td>${esc(nomes(r))}</td><td>${esc(turmas(r))}</td>`
            + `<td>${esc(r.condicao)}</td><td>${esc(r.importancia)}</td><td>${esc(r.observacao)}</td></tr>`).join('') + '</table>'
        : '<p>Não há itens para mostrar.</p>';
    }
    d.querySelector('.corpo').onclick = e => {
      const tr = e.target.closest('tr[data-id]');
      if (!tr) return;
      sel = tr.dataset.id;
      atualizar();
    };
    atualizar();
  }

  function editarRelacao(id, depois) {
    const atual = id ? H().relacoes.find(r => r.id === id)
      : { id: Modelo.novoId(), disciplinas: [], todas: true, turmas: [], condicao: CONDICOES[0][0], importancia: 'Normal', observacao: '' };
    const campos = [
      ['disciplinas', '1. Disciplinas:', 'varios', opcoes('disciplina')],
      ['todas', '2. Todas as turmas', 'marca'],
      ['turmas', 'Ou seleção de turmas:', 'varios', opcoes('turma')],
      ['condicao', '3. Condição:', 'escolha', CONDICOES],
      ['importancia', 'Importância desta relação de cartões:', 'escolha', IMPORTANCIA],
      ['observacao', 'Observação:'],
    ];
    janela(id ? 'Editar relacionamento' : 'Novo relacionamento', formulario(campos, atual), [
      ['OK', d => {
        const o = { ...atual, ...ler(d, campos) };
        if (!o.disciplinas.length) { alert('Selecione as disciplinas.'); return false; }
        alterar(() => {
          const i = H().relacoes.findIndex(r => r.id === o.id);
          if (i < 0) H().relacoes.push(o); else H().relacoes[i] = o;
        });
        depois();
      }],
      ['Cancelar'],
    ]);
  }

  window.Cadastros = { lista, painelLista, relacoes, editarAula, janela };
})();
