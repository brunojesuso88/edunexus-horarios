// Relatório do horário em texto, para colar numa conversa com o Claude (sem custo além da assinatura).
// Sem tela; funciona no navegador e no Node (recebe Gerador e Distribuicao).
(function (raiz) {
  function gerar(h, { Gerador, Distribuicao }) {
    const L = [];
    const turma = id => h.turmas.find(t => t.id === id);
    const disc = id => h.disciplinas[id] || {};
    const prof = id => h.professores[id] || {};
    const nomeAula = a => `${disc(a.disciplina).nome} (${a.turmas.map(t => turma(t)?.curto).join(', ')}) – ${a.professores.map(p => prof(p).nome).join(', ') || 'sem professor'}`;
    const dia = d => h.dias.find(x => x.posicao === d)?.nome || d;

    L.push('Você é um especialista em horários escolares. Abaixo está o horário da minha escola, montado num programa parecido com o aSc Timetables.',
      'Analise as pendências e os desequilíbrios listados no fim e proponha mudanças concretas para resolvê-los.',
      'Regras para as propostas:',
      '- diga exatamente qual aula sai de qual dia/horário e para onde vai;',
      '- não crie choque: um professor ou uma turma não pode ter duas aulas no mesmo horário;',
      '- respeite os horários indisponíveis de cada professor e não mova as aulas travadas (*);',
      '- diga o efeito de cada proposta (o que melhora e se algo piora);',
      '- se algo não tiver solução sem mudar as regras da escola, explique o motivo.',
      '');

    L.push(`# ${h.escola || 'Escola'} – ${h.ano || ''}`, '');
    L.push('## Dias e horários', `Dias: ${h.dias.map(d => d.nome).join(', ')}`,
      'Horários: ' + h.periodos.map(p => `${p.nome || p.numero}${p.inicio ? ` (${p.inicio}–${p.fim})` : ''}`).join(', '), '');

    L.push('## Professores (aulas por semana e horários indisponíveis)');
    Object.values(h.professores).forEach(p => {
      const total = h.cartoes.filter(c => h.aulas[c.idAula]?.professores.includes(p.id)).length;
      const exigidas = Object.values(h.aulas).filter(a => a.professores.includes(p.id)).reduce((s, a) => s + a.porSemana, 0);
      if (!exigidas) return;
      const fora = h.dias.map(d => {
        const ns = h.periodos.filter(q => (p.tempoLivre || {})[`${d.posicao}-${q.numero}`] === 2).map(q => q.numero);
        if (!ns.length) return null;
        return ns.length === h.periodos.length ? `${d.nome} (dia todo)` : `${d.nome} ${ns.join(',')}`;
      }).filter(Boolean);
      L.push(`- ${p.nome} (${p.curto}): ${exigidas} aulas${total !== exigidas ? `, ${total} colocadas` : ''}; indisponível: ${fora.join('; ') || 'nenhum horário'}`);
    });
    L.push('');

    L.push('## Aulas (turma, disciplina, professor, por semana)');
    Object.values(h.aulas).forEach(a => L.push(`- ${nomeAula(a)}: ${a.porSemana}x`));
    L.push('');

    L.push('## Horário atual por turma (Disciplina/Professor; * = travada; – = vago)');
    h.turmas.forEach(t => {
      L.push(`### ${t.nome} (${t.curto})`, `| Dia | ${h.periodos.map(p => p.nome || p.numero).join(' | ')} |`, `|---|${h.periodos.map(() => '---').join('|')}|`);
      h.dias.forEach(d => {
        const celulas = h.periodos.map(p => {
          const cs = h.cartoes.filter(c => c.dia === d.posicao && c.aula === p.numero && h.aulas[c.idAula]?.turmas.includes(t.id));
          return cs.map(c => { const a = h.aulas[c.idAula]; return `${disc(a.disciplina).curto}/${a.professores.map(x => prof(x).curto).join('+')}${c.bloqueado ? '*' : ''}`; }).join(' + ') || '–';
        });
        L.push(`| ${d.curto || d.nome} | ${celulas.join(' | ')} |`);
      });
      L.push('');
    });

    L.push('## Pendências');
    const fora = Object.values(h.aulas).map(a => [a, a.porSemana - h.cartoes.filter(c => c.idAula === a.id).length]).filter(([, n]) => n > 0);
    L.push('### Aulas não colocadas', ...(fora.length ? fora.map(([a, n]) => `- ${nomeAula(a)}: falta${n > 1 ? 'm' : ''} ${n}`) : ['- nenhuma']), '');
    const quebradas = Gerador.verificar(h);
    L.push('### Condições quebradas (Verificação)', ...(quebradas.length ? quebradas.map(x => `- ${x.objeto}: ${x.descricao}`) : ['- nenhuma']), '');
    const dist = Distribuicao.analisar(h).filter(r => r.avisos.length);
    L.push('### Distribuição dos professores (janelas, aula isolada, dia sobrecarregado, dia disponível sem uso)',
      ...(dist.length ? dist.map(r => `- ${r.nome}: ${r.avisos.map(a => a.texto).join('; ')} (aulas por dia: ${r.dias.map(d => `${d.aulas}`).join('/')})`) : ['- nenhum aviso']), '');
    const disp = Distribuicao.disponibilidade(h);
    L.push('### Professores disponíveis por dia', disp.dias.map(d => `${d.nome}: ${d.total}`).join(' · '), '');
    return L.join('\n');
  }

  const api = { gerar };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Relatorio = { gerar: h => gerar(h, { Gerador: raiz.Gerador, Distribuicao: raiz.Distribuicao }) };
})(typeof window !== 'undefined' ? window : globalThis);
