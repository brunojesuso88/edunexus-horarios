// Distribuição dos professores pela semana. Sem tela; funciona no navegador e no Node.
// Critérios combinados com a escola:
//   1. janelas (horários vagos entre aulas no mesmo dia)
//   2. aula isolada (o professor vem só para 1 aula no dia)
//   3. dia sobrecarregado (comparado com os outros dias em que ele dá aula)
//   4. dia disponível sem uso (só informação)
(function (raiz) {
  const SOBRECARGA = 3; // diferença de aulas entre o dia mais cheio e o mais leve
  const LIMITE_JANELAS = 4; // por semana, como na Verificação

  function analisar(h) {
    const nomeDia = d => h.dias.find(x => x.posicao === d)?.nome || '';
    const resultado = [];

    for (const p of Object.values(h.professores)) {
      const cartoes = h.cartoes.filter(c => h.aulas[c.idAula]?.professores.includes(p.id));
      if (!cartoes.length) continue;

      const dias = h.dias.map(d => {
        const daqui = cartoes.filter(c => c.dia === d.posicao);
        const aulas = [...new Set(daqui.map(c => c.aula))].sort((a, b) => a - b);
        const janelas = aulas.length ? aulas[aulas.length - 1] - aulas[0] + 1 - aulas.length : 0;
        // disponível: pelo menos um horário que não está marcado como inadequado
        const disponivel = h.periodos.some(q => (p.tempoLivre || {})[`${d.posicao}-${q.numero}`] !== 2);
        return { dia: d.posicao, aulas: daqui.length, janelas, disponivel };
      });

      const avisos = [];
      const totalJanelas = dias.reduce((s, d) => s + d.janelas, 0);
      dias.filter(d => d.janelas).forEach(d => avisos.push({
        criterio: 'janelas', dia: d.dia, gravidade: totalJanelas > LIMITE_JANELAS ? 'alta' : 'media',
        texto: `${d.janelas} janela${d.janelas > 1 ? 's' : ''} na ${nomeDia(d.dia)}`,
      }));
      dias.filter(d => d.aulas === 1).forEach(d => avisos.push({
        criterio: 'isolada', dia: d.dia, gravidade: 'media', texto: `vem só para 1 aula na ${nomeDia(d.dia)}`,
      }));
      const usados = dias.filter(d => d.aulas);
      if (usados.length > 1) {
        const cheio = usados.reduce((a, b) => (b.aulas > a.aulas ? b : a));
        const leve = usados.reduce((a, b) => (b.aulas < a.aulas ? b : a));
        if (cheio.aulas - leve.aulas >= SOBRECARGA) avisos.push({
          criterio: 'sobrecarga', dia: cheio.dia, gravidade: 'media',
          texto: `${nomeDia(cheio.dia)} com ${cheio.aulas} aulas e ${nomeDia(leve.dia)} com ${leve.aulas}`,
        });
      }
      dias.filter(d => d.disponivel && !d.aulas).forEach(d => avisos.push({
        criterio: 'semUso', dia: d.dia, gravidade: 'info', texto: `disponível na ${nomeDia(d.dia)}, sem aulas`,
      }));

      resultado.push({ id: p.id, nome: p.nome, curto: p.curto, total: cartoes.length, totalJanelas, dias, avisos });
    }

    const peso = r => r.avisos.reduce((s, a) => s + ({ alta: 100, media: 10, info: 1 }[a.gravidade]), 0);
    return resultado.sort((a, b) => peso(b) - peso(a) || a.nome.localeCompare(b.nome));
  }

  // Quantos professores podem dar aula em cada dia (e em cada horário do dia).
  // nivel: 'pouco' (vermelho), 'medio' (amarelo), 'muito' (verde), dividindo em três
  // faixas iguais o intervalo entre o dia com menos e o dia com mais professores.
  function nivel(n, min, max) {
    if (max === min) return 'medio';
    const t = (n - min) / (max - min);
    return t < 1 / 3 ? 'pouco' : t > 2 / 3 ? 'muito' : 'medio';
  }

  function disponibilidade(h) {
    const pode = (p, d, q) => (p.tempoLivre || {})[`${d}-${q}`] !== 2;
    const profs = Object.values(h.professores).filter(p => Object.values(h.aulas).some(a => a.professores.includes(p.id)));
    const dias = h.dias.map(d => ({
      dia: d.posicao, nome: d.nome, curto: d.curto,
      professores: profs.filter(p => h.periodos.some(q => pode(p, d.posicao, q.numero))).map(p => p.id),
      porPeriodo: h.periodos.map(q => profs.filter(p => pode(p, d.posicao, q.numero)).length),
    }));
    dias.forEach(d => { d.total = d.professores.length; });
    const totais = dias.map(d => d.total), min = Math.min(...totais), max = Math.max(...totais);
    dias.forEach(d => { d.nivel = nivel(d.total, min, max); });
    const todos = dias.flatMap(d => d.porPeriodo), pmin = Math.min(...todos), pmax = Math.max(...todos);
    dias.forEach(d => { d.niveisPeriodo = d.porPeriodo.map(n => nivel(n, pmin, pmax)); });
    return { dias, professores: profs.length, min, max };
  }

  // professores com algum aviso que não seja só informação
  const comProblema = lista => lista.filter(r => r.avisos.some(a => a.gravidade !== 'info'));

  const api = { analisar, comProblema, disponibilidade, nivel, SOBRECARGA, LIMITE_JANELAS };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Distribuicao = api;
})(typeof window !== 'undefined' ? window : globalThis);
