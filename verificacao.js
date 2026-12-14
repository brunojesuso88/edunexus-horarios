// Painel "Verificação": condições quebradas pelo horário atual, agrupadas por regra.
(function () {
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const painel = document.querySelector('#verificacao');
  const rodape = document.querySelector('#rodape');
  const abertos = new Set();
  let aberto = false, escolhido = null, grupos = [];

  function fechar() {
    if (!aberto) return;
    aberto = false;
    escolhido = null;
    painel.hidden = true;
    rodape.hidden = false;
    grupos = [];
    marcarGrade();
  }

  function alternar() {
    if (!aberto) { window.PainelDistribuicao?.fechar(); window.PainelAssistente?.fechar(); }
    aberto = !aberto;
    escolhido = null;
    painel.hidden = !aberto;
    rodape.hidden = aberto;
    App.desenhar();
  }

  function marcarGrade() {
    const item = grupos.flatMap(([, itens]) => itens).find(x => x.regra + x.objeto === escolhido);
    const h = App.h();
    document.querySelectorAll('.grade tbody tr').forEach(tr => {
      tr.classList.toggle('verificada', !!item && item.turmas.includes(tr.querySelector('td')?.dataset.turma));
    });
    document.querySelectorAll('.grade .cartao').forEach(c => {
      c.classList.toggle('apagado', !!item && !item.aulas.includes(h.cartoes[c.dataset.i]?.idAula));
    });
  }

  function montar() {
    let linhas = '';
    grupos.forEach(([regra, itens]) => {
      const expandido = abertos.has(regra);
      linhas += `<tr data-grupo="${esc(regra)}"><td>${expandido ? '⊟' : '⊞'} ${itens.length}x</td><td><span class="nao">✘</span>${esc(regra)}</td></tr>`;
      if (expandido) {
        linhas += itens.map(x => `<tr data-item="${esc(x.regra + x.objeto)}" class="${x.regra + x.objeto === escolhido ? 'escolhido' : ''}">`
          + `<td>${esc(x.objeto)}</td><td><span class="nao">✘</span>${esc(x.descricao)}</td></tr>`).join('');
      }
    });
    painel.innerHTML = '<aside><b>Verificação do horário</b><p><button data-todos>Expandir/Retrair</button></p></aside>'
      + `<div class="lista"><table><thead><tr><th>Objeto</th><th>Descrição</th></tr></thead><tbody>${linhas}</tbody></table></div>`;
    marcarGrade();
  }

  function desenhar() {
    if (!aberto || !App.h()) return;
    const porRegra = new Map();
    Gerador.verificar(App.h()).forEach(x => porRegra.set(x.regra, [...(porRegra.get(x.regra) || []), x]));
    grupos = [...porRegra];
    montar();
  }

  painel.onclick = e => {
    const rolagem = painel.querySelector('.lista').scrollTop;
    if (e.target.closest('[data-todos]')) {
      const abrirTodos = abertos.size < grupos.length;
      abertos.clear();
      if (abrirTodos) grupos.forEach(([r]) => abertos.add(r));
    } else {
      const grupo = e.target.closest('[data-grupo]'), item = e.target.closest('[data-item]');
      if (grupo) {
        const r = grupo.dataset.grupo;
        if (!abertos.delete(r)) abertos.add(r);
      } else if (item) escolhido = escolhido === item.dataset.item ? null : item.dataset.item;
      else return;
    }
    montar();
    painel.querySelector('.lista').scrollTop = rolagem;
  };

  window.Verificacao = { alternar, fechar, desenhar, aberto: () => aberto };
})();
