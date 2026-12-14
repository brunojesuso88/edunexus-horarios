// Regras do horário, sem tela. Funciona no navegador e no Node.
(function (raiz) {
  // Cartões que ocupam a posição (dia, aula)
  const noHorario = (h, dia, aula) => h.cartoes.filter(c => c.dia === dia && c.aula === aula);

  const intersecta = (a, b) => a.some(x => b.includes(x));

  // Dois grupos da mesma turma só convivem se forem partes diferentes da mesma divisão
  function gruposChocam(h, a, b) {
    return a.grupos.some(ga => b.grupos.some(gb => {
      const x = h.grupos[ga], y = h.grupos[gb];
      if (!x || !y) return true;
      if (x.turma !== y.turma) return false;
      return x.inteira || y.inteira || x.id === y.id || x.divisao !== y.divisao;
    }));
  }

  function choqueDeTurma(h, a, b) {
    if (!intersecta(a.turmas, b.turmas)) return false;
    return !a.grupos.length || !b.grupos.length || gruposChocam(h, a, b);
  }

  const choqueDeProfessor = (a, b) => intersecta(a.professores, b.professores);

  const choqueDeSala = (a, b) => !!a.sala && a.sala === b.sala;

  function conflitos(h, idAula, dia, aula) {
    const a = h.aulas[idAula];
    return noHorario(h, dia, aula).filter(c => {
      const b = h.aulas[c.idAula];
      return choqueDeProfessor(a, b) || choqueDeTurma(h, a, b) || choqueDeSala(a, b);
    });
  }

  // 'vermelho': professor ocupado; 'verde': livre, ou a troca com a origem não gera conflito;
  // 'cinza': turma ocupada por cartão que não pode ir para a origem
  function situacao(h, idAula, dia, aula, origem) {
    const a = h.aulas[idAula];
    const lista = conflitos(h, idAula, dia, aula);
    if (lista.some(c => choqueDeProfessor(a, h.aulas[c.idAula]))) return 'vermelho';
    if (!lista.length) return 'verde';
    const trocavel = origem && lista.every(c => conflitos(h, c.idAula, origem.dia, origem.aula).every(o => o === c));
    return trocavel ? 'verde' : 'cinza';
  }

  // Aulas que ainda faltam colocar: { idAula: quantidade }
  function naoColocadas(h) {
    const usados = {};
    h.cartoes.forEach(c => { usados[c.idAula] = (usados[c.idAula] || 0) + 1; });
    const falta = {};
    Object.values(h.aulas).forEach(a => {
      const n = a.porSemana - (usados[a.id] || 0);
      if (n > 0) falta[a.id] = n;
    });
    return falta;
  }

  const api = { noHorario, conflitos, situacao, naoColocadas };
  if (typeof module !== 'undefined') module.exports = api;
  else raiz.Regras = api;
})(this);
