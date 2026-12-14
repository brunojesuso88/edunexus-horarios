// Alterações nos cadastros, sem tela. Funciona no navegador e no Node.
(function (raiz) {
  const novoId = () => 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // Completa horários salvos por versões anteriores
  function completar(h) {
    h.salas = h.salas || {};
    h.relacoes = h.relacoes || [];
    return h;
  }

  function apagarAulas(h, criterio) {
    const fora = Object.values(h.aulas).filter(criterio).map(a => a.id);
    fora.forEach(id => delete h.aulas[id]);
    h.cartoes = h.cartoes.filter(c => !fora.includes(c.idAula));
  }

  const sem = (lista, id) => lista.filter(x => x !== id);

  // Como no original: remover um professor leva junto as aulas dele
  function removerProfessor(h, id) {
    apagarAulas(h, a => a.professores.length === 1 && a.professores[0] === id);
    Object.values(h.aulas).forEach(a => { a.professores = sem(a.professores, id); });
    h.turmas.forEach(t => { if (t.coordenador === id) t.coordenador = ''; });
    delete h.professores[id];
  }

  function removerDisciplina(h, id) {
    apagarAulas(h, a => a.disciplina === id);
    h.relacoes.forEach(r => { r.disciplinas = sem(r.disciplinas, id); });
    delete h.disciplinas[id];
  }

  function removerTurma(h, id) {
    apagarAulas(h, a => a.turmas.length === 1 && a.turmas[0] === id);
    Object.values(h.aulas).forEach(a => {
      a.turmas = sem(a.turmas, id);
      a.grupos = a.grupos.filter(g => h.grupos[g]?.turma !== id);
    });
    Object.values(h.grupos).filter(g => g.turma === id).forEach(g => delete h.grupos[g.id]);
    h.relacoes.forEach(r => { r.turmas = sem(r.turmas, id); });
    h.turmas = h.turmas.filter(t => t.id !== id);
  }

  function removerSala(h, id) {
    Object.values(h.aulas).forEach(a => { if (a.sala === id) a.sala = ''; });
    delete h.salas[id];
  }

  function grupoInteiro(h, turma) {
    let g = Object.values(h.grupos).find(x => x.turma === turma && x.inteira);
    if (!g) {
      g = { id: novoId(), turma, inteira: true, divisao: '0' };
      h.grupos[g.id] = g;
    }
    return g.id;
  }

  // Grava uma aula nova ou editada e tira os cartões que passaram da quantidade
  function salvarAula(h, aula) {
    const antiga = h.aulas[aula.id];
    const mesmasTurmas = antiga && antiga.turmas.join() === aula.turmas.join();
    aula.grupos = mesmasTurmas ? antiga.grupos : aula.turmas.map(t => grupoInteiro(h, t));
    h.aulas[aula.id] = aula;
    const cartoes = h.cartoes.filter(c => c.idAula === aula.id).sort((x, y) => y.bloqueado - x.bloqueado);
    const fora = cartoes.slice(aula.porSemana);
    h.cartoes = h.cartoes.filter(c => !fora.includes(c));
  }

  function removerAula(h, id) {
    apagarAulas(h, a => a.id === id);
  }

  const NOMES_DIAS = [['Segunda', 'Seg'], ['Terça', 'Ter'], ['Quarta', 'Qua'], ['Quinta', 'Qui'], ['Sexta', 'Sex'], ['Sábado', 'Sáb'], ['Domingo', 'Dom']];
  const novoDia = i => ({ posicao: i, nome: NOMES_DIAS[i][0], curto: NOMES_DIAS[i][1] });
  // como no original: aulas de 45 minutos, uma a cada hora a partir das 8:00
  const novoPeriodo = i => ({ numero: i + 1, nome: String(i + 1), inicio: `${(8 + i) % 24}:00`, fim: `${(8 + i) % 24}:45` });

  // Muda a quantidade de aulas por dia e de dias; cartões que ficam fora da grade saem
  function ajustarGrade(h, aulas, dias) {
    h.periodos = Array.from({ length: aulas }, (_, i) => h.periodos[i] || novoPeriodo(i));
    h.dias = Array.from({ length: dias }, (_, i) => h.dias[i] || novoDia(i));
    h.cartoes = h.cartoes.filter(c => h.dias.some(d => d.posicao === c.dia) && h.periodos.some(p => p.numero === c.aula));
  }

  function novoHorario(ano) {
    const h = { escola: '', ano: `${ano}/${ano + 1}`, dias: [], periodos: [], disciplinas: {}, professores: {}, turmas: [], salas: {}, grupos: {}, aulas: {}, cartoes: [], relacoes: [] };
    ajustarGrade(h, 7, 5);
    return h;
  }

  const api = { ajustarGrade, novoHorario, novoId, completar, removerProfessor, removerDisciplina, removerTurma, removerSala, salvarAula, removerAula, grupoInteiro };
  if (typeof module !== 'undefined') module.exports = api;
  else raiz.Modelo = api;
})(this);
