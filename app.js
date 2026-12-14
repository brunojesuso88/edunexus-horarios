(function () {
  const $ = s => document.querySelector(s);
  const CHAVE = 'meu-horario';
  let h = null;          // horário aberto
  let mao = null;        // id da aula do cartão "na mão"
  let origem = null;     // posição de onde ele saiu
  let aba = 'Principal';
  const desfeitos = [], refeitos = [];

  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lista = t => (t ? t.split(',') : []);

  // ---------- leitura do XML exportado ----------
  function lerXml(texto) {
    const xml = new DOMParser().parseFromString(texto, 'application/xml');
    if (xml.querySelector('parsererror') || !xml.querySelector('timetable')) throw new Error('Este arquivo não é uma exportação XML de horário.');
    const todos = (grupo, item) => [...xml.querySelectorAll(`timetable > ${grupo} > ${item}`)];
    const porId = (itens, f) => Object.fromEntries(itens.map(e => [e.getAttribute('id'), f(e)]));
    const a = (e, n) => e.getAttribute(n) || '';
    const basico = e => ({ id: a(e, 'id'), nome: a(e, 'name'), curto: a(e, 'short') });
    const professor = e => ({ ...basico(e), cor: a(e, 'color') || '#FFFFFF', primeiro: a(e, 'firstname'), sobrenome: a(e, 'lastname') || a(e, 'name'),
      homem: a(e, 'gender') === 'M', email: a(e, 'email'), telefone: a(e, 'mobile') });

    const dias = todos('daysdefs', 'daysdef')
      .filter(e => /^0*10*$/.test(a(e, 'days')))
      .map(e => ({ posicao: a(e, 'days').indexOf('1'), nome: a(e, 'name'), curto: a(e, 'short') }))
      .sort((x, y) => x.posicao - y.posicao);

    return {
      escola: '',
      dias,
      periodos: todos('periods', 'period').map(e => ({ numero: Number(a(e, 'period')), nome: a(e, 'short'), inicio: a(e, 'starttime'), fim: a(e, 'endtime') })),
      disciplinas: porId(todos('subjects', 'subject'), basico),
      professores: porId(todos('teachers', 'teacher'), professor),
      turmas: todos('classes', 'class').map(e => ({ ...basico(e), coordenador: a(e, 'teacherid') })),
      salas: porId(todos('classrooms', 'classroom'), basico),
      relacoes: [],
      grupos: porId(todos('groups', 'group'), e => ({ id: a(e, 'id'), turma: a(e, 'classid'), inteira: a(e, 'entireclass') === '1', divisao: a(e, 'divisiontag') })),
      aulas: porId(todos('lessons', 'lesson'), e => ({
        id: a(e, 'id'), disciplina: a(e, 'subjectid'), turmas: lista(a(e, 'classids')), grupos: lista(a(e, 'groupids')),
        professores: lista(a(e, 'teacherids')), porSemana: Number(a(e, 'periodsperweek')), sala: lista(a(e, 'classroomids'))[0] || '',
      })),
      cartoes: todos('cards', 'card')
        .filter(e => a(e, 'days').includes('1') && a(e, 'period'))
        .map(e => ({ idAula: a(e, 'lessonid'), dia: a(e, 'days').indexOf('1'), aula: Number(a(e, 'period')), bloqueado: false })),
    };
  }

  // ---------- estado ----------
  function guardar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(h)); } catch { /* sem espaço: o botão Salvar continua valendo */ }
  }
  function mudar(f) {
    desfeitos.push(JSON.stringify(h));
    refeitos.length = 0;
    f();
    guardar();
  }
  function voltar(de, para) {
    if (!h || !de.length) return;
    para.push(JSON.stringify(h));
    h = JSON.parse(de.pop());
    mao = null;
    guardar();
    desenhar();
  }

  // ---------- textos e cores ----------
  const sigla = id => h.disciplinas[h.aulas[id].disciplina]?.curto || '?';
  const professoresDe = id => h.aulas[id].professores.map(p => h.professores[p]).filter(Boolean);
  const turmasDe = id => h.turmas.filter(t => h.aulas[id].turmas.includes(t.id));
  const nomeDia = posicao => h.dias.find(d => d.posicao === posicao)?.curto || '';
  function cores(id) {
    const cor = professoresDe(id)[0]?.cor || '#FFFFFF';
    const [r, g, b] = [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16));
    return `background:${cor};color:${r * 0.299 + g * 0.587 + b * 0.114 < 110 ? '#fff' : '#000'}`;
  }

  // ---------- mover aulas ----------
  const retirar = cartoes => { h.cartoes = h.cartoes.filter(c => !cartoes.includes(c)); };

  function colocar(dia, aula, retirados) {
    const id = mao;
    mudar(() => {
      retirar(retirados);
      h.cartoes.push({ idAula: id, dia, aula, bloqueado: false });
    });
    // como no original: o cartão que saiu passa para a mão
    mao = retirados.length ? retirados[0].idAula : null;
    origem = retirados.length ? { dia: retirados[0].dia, aula: retirados[0].aula } : null;
    desenhar();
  }

  function soltar(dia, aula, evento) {
    const conflitos = Regras.conflitos(h, mao, dia, aula);
    const situacao = Regras.situacao(h, mao, dia, aula);
    const travado = conflitos.some(c => c.bloqueado);
    if (situacao !== 'vermelho' && !travado) return colocar(dia, aula, conflitos);
    const itens = [{ cabecalho: 'Conflitos encontrados:' }];
    const daTurma = c => h.aulas[c.idAula].turmas.some(t => h.aulas[mao].turmas.includes(t));
    [...conflitos].sort((x, y) => daTurma(y) - daTurma(x)).forEach(c => itens.push({
      texto: `${sigla(c.idAula)} (${turmasDe(c.idAula).map(t => t.curto).join(', ')}) - ${nomeDia(c.dia)}:${c.aula}${c.bloqueado ? ' (bloqueado)' : ''}`,
    }));
    if (!travado) itens.push({ texto: 'Remover conflitos e colocar o cartão', acao: () => colocar(dia, aula, conflitos) });
    itens.push({ texto: 'Cancelar', acao: () => {} });
    itens.push({ texto: 'Ignorar conflitos e colocar o cartão', acao: () => colocar(dia, aula, []) });
    abrirMenu(evento, itens);
  }

  // ---------- arrastar e soltar ----------
  // da grade para a parte de baixo tira do horário; de baixo para a grade coloca
  let arrasto = null;
  let ignorarClique = false;

  document.addEventListener('mousedown', e => {
    if (!h || e.button !== 0 || mao || !$('#menu').hidden) return;
    const naGrade = e.target.closest('td [data-i]');
    const naFaixa = e.target.closest('#faixa [data-falta]');
    if (!naGrade && !naFaixa) return;
    const cartao = naGrade && h.cartoes[naGrade.dataset.i];
    if (cartao?.bloqueado) return;
    e.preventDefault(); // sem seleção de texto
    arrasto = { x: e.clientX, y: e.clientY, cartao, id: cartao ? cartao.idAula : naFaixa.dataset.falta, ativo: false };
  });

  function iniciarArrasto() {
    const { cartao, id } = arrasto;
    arrasto.ativo = true;
    arrasto.passos = desfeitos.length;
    mao = id;
    origem = cartao ? { dia: cartao.dia, aula: cartao.aula } : null;
    if (cartao) mudar(() => retirar([cartao]));
    desenhar();
    const sombra = document.createElement('div');
    sombra.className = 'cartao arrastando';
    sombra.style.cssText = cores(id);
    sombra.textContent = sigla(id);
    document.body.appendChild(sombra);
    arrasto.sombra = sombra;
  }

  document.addEventListener('mousemove', e => {
    if (!arrasto) return;
    if (!arrasto.ativo) {
      if (Math.hypot(e.clientX - arrasto.x, e.clientY - arrasto.y) < 5) return; // é só um clique
      iniciarArrasto();
    }
    arrasto.sombra.style.left = e.clientX - 26 + 'px';
    arrasto.sombra.style.top = e.clientY - 14 + 'px';
    $('#rodape').classList.toggle('alvo', !!e.target.closest('#rodape'));
  });

  // devolve o cartão para onde estava
  function desistir(passos) {
    if (desfeitos.length > passos) { h = JSON.parse(desfeitos.pop()); guardar(); }
    mao = null;
    desenhar();
  }

  function terminarArrasto() {
    const feito = arrasto;
    arrasto = null;
    feito?.sombra?.remove();
    $('#rodape').classList.remove('alvo');
    return feito?.ativo ? feito : null;
  }

  document.addEventListener('mouseup', e => {
    const feito = terminarArrasto();
    if (!feito) return;
    // o clique que o navegador gera depois de arrastar não conta
    ignorarClique = true;
    setTimeout(() => { ignorarClique = false; }, 0);
    const sob = document.elementFromPoint(e.clientX, e.clientY);
    const celula = sob?.closest('td[data-turma]');
    if (celula && h.aulas[mao].turmas.includes(celula.dataset.turma)) {
      soltar(Number(celula.dataset.dia), Number(celula.dataset.aula), e);
    } else if (sob?.closest('#rodape')) {
      mao = null;
      desenhar();
    } else {
      return desistir(feito.passos);
    }
    // um arrasto é um passo só no Desfazer
    if (feito.cartao && desfeitos.length > feito.passos + 1) desfeitos.splice(feito.passos + 1);
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !arrasto) return;
    const feito = terminarArrasto();
    if (feito) desistir(feito.passos);
  });

  window.addEventListener('click', e => { if (ignorarClique) { ignorarClique = false; e.stopPropagation(); } }, true);

  // ---------- menu ----------
  function abrirMenu(evento, itens) {
    const menu = $('#menu');
    menu.innerHTML = '';
    itens.forEach(i => {
      const d = document.createElement('div');
      d.textContent = i.cabecalho || i.texto;
      if (i.cabecalho) d.className = 'cabecalho';
      if (i.acao) { d.className = 'item'; d.onclick = () => { menu.hidden = true; i.acao(); }; }
      menu.appendChild(d);
    });
    menu.hidden = false;
    menu.style.left = Math.min(evento.clientX, innerWidth - menu.offsetWidth - 4) + 'px';
    menu.style.top = Math.min(evento.clientY, innerHeight - menu.offsetHeight - 4) + 'px';
  }

  function menuDoCartao(evento, cartao) {
    abrirMenu(evento, [
      { cabecalho: `${sigla(cartao.idAula)} - ${nomeDia(cartao.dia)}:${cartao.aula}` },
      { texto: cartao.bloqueado ? 'Desbloquear' : 'Bloquear', acao: () => { mudar(() => { cartao.bloqueado = !cartao.bloqueado; }); desenhar(); } },
      { texto: 'Remover', acao: () => { if (!cartao.bloqueado) mudar(() => retirar([cartao])); desenhar(); } },
      { texto: 'Editar aula', acao: () => Cadastros.editarAula(cartao.idAula, {}, () => {}) },
      { texto: 'Apagar linha', acao: () => {
        const turmas = h.aulas[cartao.idAula].turmas;
        mudar(() => retirar(h.cartoes.filter(c => !c.bloqueado && h.aulas[c.idAula].turmas.some(t => turmas.includes(t)))));
        desenhar();
      } },
    ]);
  }

  // ---------- desenho ----------
  function mostrarInfo(id) {
    if (!id) { $('#info').innerHTML = ''; return; }
    const d = h.disciplinas[h.aulas[id].disciplina];
    $('#info').innerHTML = `<i class="quadro" style="${cores(id)}">${esc(sigla(id))}</i><b>${esc(d.curto)} - ${esc(d.nome)}</b><br>${esc(turmasDe(id).map(t => t.curto).join(', '))}<br>`
      + esc(professoresDe(id).map(p => `${p.curto} - ${p.nome}`).join(', '));
  }

  function desenharGrade() {
    const area = $('#area');
    const n = h.periodos.length;
    let html = '<table class="grade"><thead><tr><th class="turma" rowspan="2"></th>';
    h.dias.forEach(d => { html += `<th class="inicio" colspan="${n}">${esc(d.nome)}</th>`; });
    html += '</tr><tr>';
    h.dias.forEach(d => h.periodos.forEach((p, i) => {
      const classe = mao ? Regras.situacao(h, mao, d.posicao, p.numero, origem) : '';
      html += `<th class="${i ? '' : 'inicio '}${classe === 'cinza' ? '' : classe}" data-col="${d.posicao}-${p.numero}">${esc(p.nome)}</th>`;
    }));
    html += '</tr></thead><tbody>';
    h.turmas.forEach(t => {
      const marcada = mao && h.aulas[mao].turmas.includes(t.id);
      html += `<tr><th class="turma ${marcada ? 'marcada' : ''}">${esc(t.curto)}</th>`;
      h.dias.forEach(d => h.periodos.forEach((p, i) => {
        const cartoes = Regras.noHorario(h, d.posicao, p.numero).filter(c => h.aulas[c.idAula].turmas.includes(t.id));
        html += `<td class="${i ? '' : 'inicio'}" data-turma="${t.id}" data-dia="${d.posicao}" data-aula="${p.numero}"><div class="cartoes">`
          + cartoes.map(c => `<div class="cartao ${c.bloqueado ? 'bloqueado' : ''}" data-i="${h.cartoes.indexOf(c)}" style="${cores(c.idAula)}">${esc(sigla(c.idAula))}</div>`).join('')
          + '</div></td>';
      }));
      html += '</tr>';
    });
    area.innerHTML = html + '</tbody></table>';
  }

  function desenharFaixa() {
    const falta = Regras.naoColocadas(h);
    $('#faixa').innerHTML = Object.entries(falta).map(([id, n]) =>
      `<div class="cartao ${id === mao ? 'na-mao' : ''}" data-falta="${id}" style="${cores(id)}" title="${n} aula(s)">${esc(sigla(id))}${n > 1 ? ' ×' + n : ''}</div>`).join('');
  }

  function desenhar() {
    desenharBarra();
    if (!h) return;
    desenharGrade();
    desenharFaixa();
    mostrarInfo(mao);
    desenharResumo();
    window.Verificacao?.desenhar();
    window.PainelDistribuicao?.desenhar();
    window.PainelAssistente?.desenhar();
    $('#nome').textContent = 'Edunexus - Horários' + (h.escola ? ' - ' + h.escola : '');
  }

  // ---------- altura dos painéis de baixo: arrastar a borda de cima ----------
  const PAINEL_ALTURA = 'meu-horario-altura-painel';
  const secoes = ['#verificacao', '#distribuicao', '#assistente'].map(s => $(s)).filter(Boolean);
  const aplicarAltura = px => secoes.forEach(s => { s.style.height = px + 'px'; });
  const alturaSalva = +localStorage.getItem(PAINEL_ALTURA);
  if (alturaSalva) aplicarAltura(alturaSalva);
  secoes.forEach(s => s.addEventListener('mousedown', e => {
    if (e.target !== s || e.clientY - s.getBoundingClientRect().top > 7) return;
    e.preventDefault();
    const inicioY = e.clientY, inicioAltura = s.offsetHeight;
    document.body.classList.add('redimensionando');
    const mover = ev => {
      const px = Math.round(Math.min(window.innerHeight - 160, Math.max(120, inicioAltura + inicioY - ev.clientY)));
      aplicarAltura(px);
    };
    const soltar = () => {
      document.removeEventListener('mousemove', mover);
      document.removeEventListener('mouseup', soltar);
      document.body.classList.remove('redimensionando');
      try { localStorage.setItem(PAINEL_ALTURA, String(s.offsetHeight)); } catch { /* sem espaço */ }
    };
    document.addEventListener('mousemove', mover);
    document.addEventListener('mouseup', soltar);
  }));

  // ---------- impressão ----------
  let relatorio = 'turma';
  // tabela dia x aula; celula(cartao) devolve o conteúdo de cada cartão que o filtro aceitar
  function tabela(filtro, celula, comHorarios) {
    return '<table><thead><tr><th></th>'
      + h.periodos.map(p => `<th>${esc(p.nome)}${comHorarios ? `<small>${esc(p.inicio)} - ${esc(p.fim)}</small>` : ''}</th>`).join('') + '</tr></thead>'
      + h.dias.map(d => `<tr><th>${esc(d.curto)}</th>` + h.periodos.map(p => '<td>'
        + Regras.noHorario(h, d.posicao, p.numero).filter(filtro).map(celula).join(' / ') + '</td>').join('') + '</tr>').join('') + '</table>';
  }

  const rodape = () => `<p class="rodape"><span>Horário criado:${new Date().toLocaleDateString('pt-BR')}</span><span>Edunexus - Horários</span></p>`;

  // quadros gerais: dias lado a lado, uma linha por turma ou professor
  const cabecaGeral = () => '<thead><tr><th class="nome" rowspan="2"></th>' + h.dias.map(d => `<th class="inicio" colspan="${h.periodos.length}">${esc(d.nome)}</th>`).join('') + '</tr><tr>'
    + h.dias.map(() => h.periodos.map((p, i) => `<th class="${i ? '' : 'inicio'}">${esc(p.nome)}</th>`).join('')).join('') + '</tr></thead>';
  const linhaGeral = (nome, filtro, celula) => `<tr><th class="nome">${esc(nome)}</th>`
    + h.dias.map(d => h.periodos.map((p, i) => `<td class="${i ? '' : 'inicio'}">`
      + Regras.noHorario(h, d.posicao, p.numero).filter(filtro).map(celula).join(' / ') + '</td>').join('')).join('') + '</tr>';

  const RELATORIOS = {
    turma: ['Horário de cada turma', () => h.turmas.map(t => `<section class="folha"><h2>${esc(h.escola)}</h2><h1>${esc(t.nome)}</h1>`
      + tabela(c => h.aulas[c.idAula].turmas.includes(t.id),
        c => `${esc(sigla(c.idAula))}<small>${esc(professoresDe(c.idAula).map(x => x.curto).join(', '))}</small>`, true)
      + rodape() + '</section>')],
    // como no original: quatro professores por folha
    professor: ['Horário de cada professor', () => {
      const blocos = Object.values(h.professores).map(prof => `<div class="bloco"><h2>${esc(h.escola)}</h2><h3>Professor(a) ${esc(prof.nome)}</h3>`
        + tabela(c => h.aulas[c.idAula].professores.includes(prof.id),
          c => `<small class="disciplina">${esc(sigla(c.idAula))}</small>${esc(turmasDe(c.idAula).map(x => x.curto).join(', '))}`)
        + rodape() + '</div>');
      const folhas = [];
      for (let i = 0; i < blocos.length; i += 4) folhas.push(`<section class="folha quatro">${blocos.slice(i, i + 4).join('')}</section>`);
      return folhas;
    }],
    resumoTurmas: ['Horário resumido das turmas', () => [`<section class="folha total resumo"><h2>${esc(h.escola)}</h2><h3>Horário resumido das turmas</h3><table>${cabecaGeral()}<tbody>`
      + h.turmas.map(x => linhaGeral(x.curto, c => h.aulas[c.idAula].turmas.includes(x.id), c => esc(sigla(c.idAula)))).join('')
      + `</tbody></table>${rodape()}</section>`]],
    // como no original: quadro geral, dez professores por folha, só a turma em cada casa
    totalProfessores: ['Horário total dos professores', () => {
      // a turma quebra entre o número e as letras quando não cabe na casa
      const turmas = c => turmasDe(c.idAula).map(t => esc(t.curto).replace(/(\d)(?=[A-Za-z])/, '$1<wbr>')).join(', ');
      const linhas = Object.values(h.professores).map(prof => linhaGeral(prof.nome, c => h.aulas[c.idAula].professores.includes(prof.id), turmas));
      const folhas = [];
      for (let i = 0; i < linhas.length; i += 10) {
        folhas.push(`<section class="folha total"><h1>${esc(h.escola)}</h1><table>${cabecaGeral()}<tbody>${linhas.slice(i, i + 10).join('')}</tbody></table>${rodape()}</section>`);
      }
      return folhas;
    }],
  };

  function visualizarImpressao() {
    const v = $('#impressao');
    v.innerHTML = '<div class="fechar"><button id="imprimir">Imprimir</button> <label>Selecionar seu relatório <select id="relatorio">'
      + Object.entries(RELATORIOS).map(([k, [nome]]) => `<option value="${k}" ${k === relatorio ? 'selected' : ''}>${nome}</option>`).join('')
      + '</select></label> <span id="paginas"></span> <button id="sair">Fechar visualização</button></div><div id="folhas"></div>';
    const montar = () => {
      const folhas = RELATORIOS[relatorio][1]();
      $('#folhas').innerHTML = folhas.join('');
      $('#paginas').textContent = `Páginas: ${folhas.length}`;
    };
    montar();
    $('#relatorio').onchange = e => { relatorio = e.target.value; montar(); };
    document.body.querySelectorAll(':scope > header, :scope > nav, :scope > #barra, :scope > main, :scope > footer').forEach(e => { e.hidden = true; });
    v.hidden = false;
    $('#imprimir').onclick = () => print();
    $('#sair').onclick = () => {
      v.hidden = true;
      document.body.querySelectorAll(':scope > [hidden]:not(#menu):not(#impressao):not(#arquivo)').forEach(e => { e.hidden = false; });
    };
  }

  // ---------- arquivos ----------
  function abrirTexto(nome, texto) {
    abrirHorario(nome.toLowerCase().endsWith('.json') ? JSON.parse(texto) : lerXml(texto));
  }

  function abrirHorario(novo) {
    if (!novo.cartoes || !novo.aulas) throw new Error('Arquivo sem horário.');
    h = Modelo.completar(novo);
    mao = null;
    desfeitos.length = refeitos.length = 0;
    guardar();
    desenhar();
  }

  function salvar() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(h)], { type: 'application/json' }));
    link.download = (h.escola || 'meu-horario') + '.json';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  $('#arquivo').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const bytes = await f.arrayBuffer();
      if (f.name.toLowerCase().endsWith('.roz')) {
        const { horario, avisos } = Roz.ler(new Uint8Array(bytes));
        abrirHorario(horario);
        if (avisos.length) alert(avisos.join('\n'));
        e.target.value = '';
        return;
      }
      const inicio = new TextDecoder().decode(bytes.slice(0, 100));
      const codificacao = /encoding="([^"]+)"/.exec(inicio)?.[1] || 'utf-8';
      abrirTexto(f.name, new TextDecoder(codificacao).decode(bytes));
    } catch (erro) {
      alert('Não foi possível abrir: ' + erro.message);
    }
    e.target.value = '';
  };

  // ---------- abas e botões (mesma ordem do original; cinza = ainda falta) ----------
  const acoes = {
    'Abrir': () => $('#arquivo').click(),
    'Salvar': salvar,
    'Visualizar impressão': visualizarImpressao,
    'Imprimir': visualizarImpressao,
    'Disciplinas': () => Cadastros.lista('disciplina'),
    'Turmas': () => Cadastros.lista('turma'),
    'Salas': () => Cadastros.lista('sala'),
    'Professores': () => Cadastros.lista('professor'),
    'Relações': () => Cadastros.relacoes(),
    'Criar novo': () => Gerar.abrir(),
    'Otimizar': () => Gerar.otimizar(),
    'Verificação': () => Verificacao.alternar(),
    'Distribuição': () => PainelDistribuicao.alternar(),
    'Assistente': () => PainelAssistente.alternar(),
    'Escola': () => Escola.abrir(),
    'Novo': () => Escola.novo(),
    'Desfazer': () => voltar(desfeitos, refeitos),
    'Refazer': () => voltar(refeitos, desfeitos),
    'Remover horário': () => { if (confirm('Remover todos os cartões não bloqueados?')) { mao = null; mudar(() => retirar(h.cartoes.filter(c => !c.bloqueado))); desenhar(); } },
  };
  // "|" separa botões; "||" separa grupos, como na faixa do original
  const abas = {
    'Principal': 'Novo|Abrir|Salvar|Imprimir|Visualizar impressão||Disciplinas|Turmas|Salas|Professores||Seminários|Relações||Teste|Criar novo|Verificação||Distribuição|Assistente||Escola',
    'Arquivo': 'Novo|Abrir|Fechar|Salvar||Imprimir|Visualizar impressão||Importar|Exportar|Comparar',
    'Especificações': 'Escola||Disciplinas|Turmas|Salas|Professores|Seminários||Relações|Lista de restrições|Alterar',
    'Visualizar': 'Desfazer|Refazer||Definir|Aumentar|Semana|Mostrar tabulações|Horários relacionados',
    'Horário': 'Teste|Criar novo|Otimizar||Analisar|Parâmetros|Lista de restrições|Verificação|Advisor|Estatísticas||Distribuição|Assistente||Designar salas|Bloquear|Desbloquear|Remover horário',
  };
  const ATALHOS = ['Escola', 'Turmas', 'Professores', 'Disciplinas', 'Salas'];

  const pronto = n => acoes[n] && (h || n === 'Abrir' || n === 'Novo');
  // botões de painel ficam marcados enquanto o painel está aberto
  const PAINEIS = { 'Verificação': () => window.Verificacao, 'Distribuição': () => window.PainelDistribuicao, 'Assistente': () => window.PainelAssistente };
  const ativo = n => !!PAINEIS[n]?.()?.aberto?.();
  const botao = n => `<button data-acao="${n}" class="${ativo(n) ? 'ativo' : ''}" ${PAINEIS[n] ? `aria-pressed="${ativo(n)}"` : ''} ${pronto(n) ? `title="${n}${ativo(n) ? ' (aberto: clique para fechar)' : ''}"` : `disabled title="${n}: ainda não disponível"`}>${Icones(n)}<span>${n}</span></button>`;

  function desenharBarra() {
    $('#abas').innerHTML = Object.keys(abas).map(n => `<button class="${n === aba ? 'ativa' : ''}">${n}</button>`).join('');
    $('#barra').innerHTML = abas[aba].split('||').map(g => `<div class="grupo">${g.split('|').map(botao).join('')}</div>`).join('');
    $('#atalhos').innerHTML = ATALHOS.map(n => `<button data-acao="${n}" title="${n}">${Icones(n)}</button>`).join('');
    if ($('#inicio')) $('#inicio').innerHTML = botao('Novo') + botao('Abrir');
  }

  function desenharResumo() {
    const colocadas = h.cartoes.length;
    const total = Object.values(h.aulas).reduce((s, a) => s + a.porSemana, 0);
    $('#resumo').textContent = `Turmas: ${h.turmas.length}   Professores: ${Object.keys(h.professores).length}   Disciplinas: ${Object.keys(h.disciplinas).length}   Aulas colocadas: ${colocadas} de ${total}`
      + (window.Distribuicao ? `   Professores com distribuição a rever: ${Distribuicao.comProblema(Distribuicao.analisar(h)).length}` : '');
  }

  // ---------- eventos ----------
  $('#abas').onclick = e => { if (e.target.tagName === 'BUTTON') { aba = e.target.textContent; desenharBarra(); } };
  const executar = e => {
    const alvo = e.target.closest('button[data-acao]');
    if (!alvo || alvo.disabled) return;
    if (mao) { mao = null; desenhar(); }
    acoes[alvo.dataset.acao]?.();
  };
  ['#barra', '#atalhos', '#area'].forEach(s => { $(s).addEventListener('click', executar); });

  document.addEventListener('click', e => {
    if (!$('#menu').hidden) { if (!e.target.closest('#menu')) $('#menu').hidden = true; return; }
    if (!h) return;
    const naFaixa = e.target.closest('[data-falta]');
    if (naFaixa) { mao = naFaixa.dataset.falta; origem = null; return desenhar(); }
    const celula = e.target.closest('td[data-turma]');
    if (!celula) return;
    const { turma, dia, aula } = celula.dataset;
    if (mao) {
      // o cartão só pode ir para a linha da própria turma
      if (h.aulas[mao].turmas.includes(turma)) { e.stopPropagation(); soltar(Number(dia), Number(aula), e); }
      return;
    }
    const alvo = e.target.closest('[data-i]');
    if (!alvo) return;
    const cartao = h.cartoes[alvo.dataset.i];
    if (cartao.bloqueado) return;
    mao = cartao.idAula;
    origem = { dia: cartao.dia, aula: cartao.aula };
    mudar(() => retirar([cartao]));
    desenhar();
  }, true);

  document.addEventListener('contextmenu', e => {
    if (!h || e.target.closest('dialog')) return;
    if (mao) { e.preventDefault(); mao = null; return desenhar(); }
    const alvo = e.target.closest('td [data-i]');
    if (alvo) { e.preventDefault(); menuDoCartao(e, h.cartoes[alvo.dataset.i]); }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') $('#menu').hidden = true;
  });

  document.addEventListener('mouseover', e => {
    if (!h) return;
    const celula = e.target.closest('td[data-turma]');
    document.querySelectorAll('.grade th.sobre').forEach(x => x.classList.remove('sobre'));
    if (!celula) return;
    document.querySelector(`th[data-col="${celula.dataset.dia}-${celula.dataset.aula}"]`)?.classList.add('sobre');
    const alvo = e.target.closest('[data-i]');
    mostrarInfo(mao || (alvo && h.cartoes[alvo.dataset.i]?.idAula));
  });

  // usado por cadastros.js
  // troca o horário aberto por outro; com um aberto, dá para voltar pelo Desfazer
  function substituir(novo) {
    if (h) mudar(() => { h = novo; });
    else { h = novo; guardar(); }
    mao = null;
    desenhar();
  }

  window.App = { h: () => h, mudar, salvar, substituir, desenhar: () => { mao = null; desenhar(); } };

  // permite abrir um horário por código (usado nos testes)
  window.abrirTexto = abrirTexto;

  try { h = JSON.parse(localStorage.getItem(CHAVE)); if (h) Modelo.completar(h); } catch { h = null; }
  desenhar();
})();
