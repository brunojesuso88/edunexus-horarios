// Painel "Assistente": para cada pendência ou desequilíbrio, trocas encontradas pelo próprio
// programa (sem custo), com Ver e Aplicar; e o botão "Copiar para o Claude".
(function () {
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const painel = document.querySelector('#assistente');
  const rodape = document.querySelector('#rodape');
  const CRITERIO = { janelas: 'janelas', isolada: 'isoladas', sobrecarga: 'sobrecarga' };
  let aberto = false, resultado = [], assinatura = '', vendo = null, buscando = false;

  function fechar() {
    if (!aberto) return;
    aberto = false;
    vendo = null;
    painel.hidden = true;
    rodape.hidden = false;
    marcarGrade();
  }

  function alternar() {
    if (aberto) { fechar(); App.desenhar(); return; }
    window.Verificacao?.fechar();
    window.PainelDistribuicao?.fechar();
    aberto = true;
    painel.hidden = false;
    rodape.hidden = true;
    App.desenhar();
    if (assinatura !== JSON.stringify(App.h()?.cartoes)) procurar();
  }

  // pendências e desequilíbrios, do mais grave ao mais leve
  function problemas(h) {
    const lista = [];
    Object.values(h.aulas).forEach(a => {
      const n = a.porSemana - h.cartoes.filter(c => c.idAula === a.id).length;
      for (let i = 0; i < n; i++) lista.push({ tipo: 'fora', aula: a.id, grupo: 'Aulas não colocadas', texto: `${nomeAula(h, a)}${n > 1 ? ` (${i + 1} de ${n})` : ''}` });
    });
    Gerador.verificar(h).forEach(x => lista.push({ tipo: 'condicao', aulas: x.aulas, grupo: 'Condições quebradas', texto: `${x.objeto}: ${x.descricao}` }));
    Distribuicao.analisar(h).forEach(r => {
      const vistos = new Set();
      r.avisos.filter(a => a.gravidade !== 'info').forEach(a => {
        if (vistos.has(a.criterio)) return; // uma busca por critério e professor
        vistos.add(a.criterio);
        const textos = r.avisos.filter(x => x.criterio === a.criterio).map(x => x.texto).join('; ');
        lista.push({ tipo: 'professor', id: r.id, criterio: CRITERIO[a.criterio], grupo: 'Distribuição dos professores', texto: `${r.nome}: ${textos}` });
      });
    });
    return lista;
  }

  const nomeAula = (h, a) => `${h.disciplinas[a.disciplina]?.nome || ''} – ${a.turmas.map(t => h.turmas.find(x => x.id === t)?.curto).join(', ')} (${a.professores.map(p => h.professores[p]?.nome).join(', ')})`;
  const posicao = (h, l) => l ? `${h.dias.find(d => d.posicao === l.dia)?.curto} ${l.aula}ª` : 'fora';

  function medir(h, cartoes) {
    const outro = { ...h, cartoes };
    const l = Distribuicao.analisar(outro);
    const conta = c => l.reduce((s, x) => s + x.avisos.filter(a => a.criterio === c).length, 0);
    return { janelas: l.reduce((s, x) => s + x.totalJanelas, 0), isoladas: conta('isolada'), sobrecarga: conta('sobrecarga') };
  }

  function procurar() {
    const h = App.h();
    if (!h || buscando) return;
    buscando = true;
    vendo = null;
    painel.innerHTML = '<aside><b>Assistente</b><p>Procurando trocas…</p></aside><div class="lista"></div>';
    setTimeout(() => { // deixa a tela mostrar o aviso antes da busca
      const lista = problemas(h);
      const antes = medir(h, h.cartoes);
      resultado = Gerador.sugestoes(h, lista).map(p => ({
        ...p, sugestoes: p.sugestoes.map(s => ({ ...s, depois: medir(h, s.cartoes) })),
      }));
      resultado.antes = antes;
      assinatura = JSON.stringify(h.cartoes);
      buscando = false;
      montar();
    }, 30);
  }

  function efeito(s, antes) {
    const partes = [];
    const dif = (n, um, varios) => { const d = s.depois[n] - antes[n]; if (d) partes.push(`${d > 0 ? '+' : '−'}${Math.abs(d)} ${Math.abs(d) > 1 ? varios : um}`); };
    if (s.efeito.fora < 0) partes.push(`coloca ${-s.efeito.fora} aula`);
    if (s.efeito.quebradas) partes.push(`${s.efeito.quebradas > 0 ? '+' : '−'}${Math.abs(s.efeito.quebradas)} condição quebrada`);
    dif('janelas', 'janela', 'janelas');
    dif('isoladas', 'aula isolada', 'aulas isoladas');
    dif('sobrecarga', 'dia sobrecarregado', 'dias sobrecarregados');
    return partes.join(' · ') || 'sem outro efeito';
  }

  function montar() {
    const h = App.h();
    if (!h) return;
    const mudou = assinatura !== JSON.stringify(h.cartoes);
    const resolvidos = resultado.filter(p => p.sugestoes.length).length;
    let html = '', grupo = '';
    resultado.forEach((p, i) => {
      if (p.grupo !== grupo) { grupo = p.grupo; html += `<h4>${esc(grupo)}</h4>`; }
      html += `<div class="problema"><div class="texto-problema">${esc(p.texto)}</div>`;
      if (!p.sugestoes.length) {
        html += `<p class="nota">Nenhuma troca simples resolve. ${p.tipo === 'fora' ? 'Experimente Otimizar › Só adicionar os cartões não colocados, ou' : 'Experimente o Otimizar, ou'} peça ajuda ao Claude.</p>`;
      }
      p.sugestoes.forEach((s, j) => {
        const id = `${i}-${j}`;
        html += `<div class="sugestao ${vendo === id ? 'vendo' : ''}"><div><b>Sugestão ${j + 1}</b> <span class="efeito">${esc(efeito(s, resultado.antes))}</span>`
          + `<ul>${s.movimentos.map(m => { const a = h.aulas[m.idAula]; return `<li>${esc(`${h.disciplinas[a.disciplina]?.curto} ${a.turmas.map(t => h.turmas.find(x => x.id === t)?.curto).join(',')} (${a.professores.map(x => h.professores[x]?.curto).join(',')})`)}: ${esc(posicao(h, m.de))} → ${esc(posicao(h, m.para))}</li>`; }).join('')}</ul></div>`
          + `<div class="acoes-sugestao"><button data-ver="${id}">${vendo === id ? 'Ocultar' : 'Ver'}</button><button data-aplicar="${id}" ${mudou ? 'disabled title="O horário mudou: procure de novo"' : ''}>Aplicar</button></div></div>`;
      });
      html += '</div>';
    });
    painel.innerHTML = '<aside><b>Assistente</b>'
      + `<p>${resultado.length ? `${resultado.length} problema(s); ${resolvidos} com sugestão.` : 'Nenhuma pendência ou desequilíbrio.'}</p>`
      + (mudou ? '<p class="aviso media">O horário mudou desde a busca.</p>' : '')
      + '<p><button data-procurar>Procurar de novo</button></p><p><button data-claude>Copiar para o Claude</button></p>'
      + '<p class="nota">As sugestões são trocas testadas pelo programa: nenhuma cria choque nem aumenta as condições quebradas.</p></aside>'
      + `<div class="lista assistente">${html || '<p>O horário não tem pendências nem avisos de distribuição.</p>'}</div>`;
    marcarGrade();
  }

  // Ver: acende os cartões que mudam e contorna os horários de destino
  function marcarGrade() {
    const h = App.h();
    document.querySelectorAll('.grade td.destino').forEach(td => td.classList.remove('destino'));
    const s = vendo && resultado[vendo.split('-')[0]]?.sugestoes[vendo.split('-')[1]];
    document.querySelectorAll('.grade .cartao').forEach(c => {
      const x = h?.cartoes[c.dataset.i];
      const move = s && x && s.movimentos.some(m => m.idAula === x.idAula && m.de && m.de.dia === x.dia && m.de.aula === x.aula);
      c.classList.toggle('apagado', !!s && !move);
    });
    if (!s) return;
    s.movimentos.forEach(m => h.aulas[m.idAula].turmas.forEach(t => {
      document.querySelector(`.grade td[data-turma="${t}"][data-dia="${m.para.dia}"][data-aula="${m.para.aula}"]`)?.classList.add('destino');
    }));
  }

  function copiar() {
    const texto = Relatorio.gerar(App.h());
    const d = Cadastros.janela('Copiar para o Claude',
      '<p>O relatório do horário foi copiado. Abra uma conversa no Claude, cole com <b>Ctrl+V</b> e envie.</p>'
      + '<p class="nota">Ele leva os nomes dos professores e turmas para a sua conta do Claude. Se o Claude sugerir trocas, aplique-as arrastando os cartões.</p>'
      + `<textarea class="relatorio" readonly>${esc(texto)}</textarea>`,
      [['Abrir o Claude', () => { window.open('https://claude.ai/new', '_blank'); return false; }], ['Fechar']]);
    const area = d.querySelector('textarea');
    navigator.clipboard?.writeText(texto).catch(() => { area.select(); document.execCommand('copy'); })
      ?? (area.select(), document.execCommand('copy'));
  }

  painel.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.procurar !== undefined) return procurar();
    if (b.dataset.claude !== undefined) return copiar();
    const rolagem = painel.querySelector('.lista')?.scrollTop;
    if (b.dataset.ver) { vendo = vendo === b.dataset.ver ? null : b.dataset.ver; montar(); }
    if (b.dataset.aplicar) {
      const [i, j] = b.dataset.aplicar.split('-');
      const s = resultado[i].sugestoes[j];
      App.mudar(() => { App.h().cartoes = s.cartoes.map(c => ({ ...c })); });
      App.desenhar();
      return procurar();
    }
    const lista = painel.querySelector('.lista');
    if (lista) lista.scrollTop = rolagem;
  };

  function desenhar() {
    if (!aberto || !App.h() || buscando) return;
    if (!resultado.length && assinatura !== JSON.stringify(App.h().cartoes)) return procurar();
    montar();
  }

  window.PainelAssistente = { alternar, fechar, desenhar, aberto: () => aberto };
})();
