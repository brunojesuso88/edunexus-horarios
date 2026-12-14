// Painel "Distribuição": como cada professor está espalhado pela semana e o que chama atenção.
(function () {
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const painel = document.querySelector('#distribuicao');
  const rodape = document.querySelector('#rodape');
  const NOMES = { janelas: 'Janelas', isolada: 'Aula isolada', sobrecarga: 'Dia sobrecarregado', semUso: 'Dia disponível sem uso' };
  let aberto = false, escolhido = null, todos = false, lista = [], aba = 'professores', diaEscolhido = null;

  function fechar() {
    if (!aberto) return;
    aberto = false;
    escolhido = null;
    painel.hidden = true;
    rodape.hidden = false;
    marcarGrade();
  }

  function alternar() {
    if (aberto) { fechar(); App.desenhar(); return; }
    window.Verificacao?.fechar();
    window.PainelAssistente?.fechar();
    aberto = true;
    painel.hidden = false;
    rodape.hidden = true;
    App.desenhar();
  }

  // só os cartões do professor escolhido ficam acesos
  function marcarGrade() {
    const h = App.h();
    document.querySelectorAll('.grade .cartao').forEach(c => {
      const aula = h?.aulas[h.cartoes[c.dataset.i]?.idAula];
      c.classList.toggle('apagado', !!escolhido && !!aula && !aula.professores.includes(escolhido));
    });
  }

  function celula(r, d) {
    if (!d.disponivel && !d.aulas) return '<td class="fora" title="Indisponível">–</td>';
    const avisos = r.avisos.filter(a => a.dia === d.dia);
    const classe = avisos.some(a => a.gravidade === 'alta') ? 'alta' : avisos.some(a => a.gravidade === 'media') ? 'media' : avisos.length ? 'info' : '';
    const janelas = d.janelas ? `<small>${d.janelas}j</small>` : '';
    return `<td class="${classe}" title="${esc(avisos.map(a => a.texto).join('; '))}">${d.aulas}${janelas}</td>`;
  }

  const abas = () => '<div class="abas-painel">' + [['professores', 'Professores'], ['disponibilidade', 'Disponibilidade']]
    .map(([k, n]) => `<button data-aba="${k}" class="${aba === k ? 'ativa' : ''}">${n}</button>`).join('') + '</div>';

  // Aba Disponibilidade: quantos professores podem dar aula em cada dia.
  function montarDisponibilidade() {
    const h = App.h(), d = Distribuicao.disponibilidade(h);
    const NOME = { pouco: 'Poucos professores', medio: 'Quantidade intermediária', muito: 'Muitos professores' };
    const barras = d.dias.map(x => `<div class="coluna-disp ${x.dia === diaEscolhido ? 'escolhida' : ''}" data-dia="${x.dia}" title="${esc(NOME[x.nivel])}">`
      + `<b>${x.total}</b><div class="barra-disp ${x.nivel}" style="height:${Math.max(6, Math.round(100 * x.total / Math.max(1, d.max)))}%"></div>`
      + `<span>${esc(x.nome)}</span></div>`).join('');
    const mapa = `<table class="mapa-disp"><thead><tr><th></th>${h.periodos.map(q => `<th>${esc(q.nome || q.numero)}</th>`).join('')}</tr></thead><tbody>`
      + d.dias.map(x => `<tr><th>${esc(x.curto)}</th>${x.porPeriodo.map((n, i) => `<td class="${x.niveisPeriodo[i]}">${n}</td>`).join('')}</tr>`).join('')
      + '</tbody></table>';
    const dia = d.dias.find(x => x.dia === diaEscolhido);
    const nomes = dia ? `<p><b>${esc(dia.nome)}:</b> ${dia.professores.map(id => esc(h.professores[id].nome)).join(', ')}</p>` : '<p class="nota">Clique num dia para ver quem pode dar aula.</p>';
    painel.innerHTML = `<aside><b>Distribuição dos professores</b>${abas()}`
      + '<ul class="legenda-disp"><li><i class="muito"></i>Muitos professores</li><li><i class="medio"></i>Intermediário</li><li><i class="pouco"></i>Poucos professores</li></ul>'
      + `<p class="nota">${d.professores} professores com aulas. Conta quem não tem o dia todo marcado como indisponível.</p></aside>`
      + `<div class="lista disp"><div class="grafico-disp">${barras}</div><div class="detalhe-disp"><p class="nota">Por horário:</p>${mapa}${nomes}</div></div>`;
    marcarGrade();
  }

  function montar() {
    if (aba === 'disponibilidade') return montarDisponibilidade();
    const h = App.h();
    const visiveis = todos ? lista : lista.filter(r => r.avisos.length);
    const contar = c => lista.filter(r => r.avisos.some(a => a.criterio === c)).length;
    const resumo = Object.entries(NOMES).map(([c, n]) => `<li>${n}: <b>${contar(c)}</b></li>`).join('');
    const linhas = visiveis.map(r => `<tr data-prof="${esc(r.id)}" class="${r.id === escolhido ? 'escolhido' : ''}">`
      + `<td>${esc(r.nome)}</td>${r.dias.map(d => celula(r, d)).join('')}<td>${r.total}</td>`
      + `<td>${r.avisos.length ? r.avisos.map(a => `<span class="aviso ${a.gravidade}">${esc(a.texto)}</span>`).join('') : '<span class="ok">✔</span>'}</td></tr>`).join('')
      || `<tr><td colspan="${h.dias.length + 3}">Nenhum professor com aviso.</td></tr>`;
    painel.innerHTML = `<aside><b>Distribuição dos professores</b>${abas()}<ul>${resumo}</ul>`
      + `<label><input type="checkbox" data-todos ${todos ? 'checked' : ''}> Mostrar todos</label>`
      + '<p class="nota">Clique num professor para ver as aulas dele na grade.</p></aside>'
      + `<div class="lista"><table><thead><tr><th>Professor</th>${h.dias.map(d => `<th>${esc(d.curto)}</th>`).join('')}`
      + `<th>Total</th><th>Avisos</th></tr></thead><tbody>${linhas}</tbody></table></div>`;
    marcarGrade();
  }

  function desenhar() {
    if (!aberto || !App.h()) return;
    lista = Distribuicao.analisar(App.h());
    montar();
  }

  painel.onclick = e => {
    const botaoAba = e.target.closest('[data-aba]');
    if (botaoAba) { aba = botaoAba.dataset.aba; escolhido = null; return montar(); }
    const coluna = e.target.closest('[data-dia]');
    if (coluna) { const n = +coluna.dataset.dia; diaEscolhido = diaEscolhido === n ? null : n; return montar(); }
    if (e.target.closest('[data-todos]')) { todos = e.target.checked; return montar(); }
    const tr = e.target.closest('[data-prof]');
    if (!tr) return;
    const rolagem = painel.querySelector('.lista').scrollTop;
    escolhido = escolhido === tr.dataset.prof ? null : tr.dataset.prof;
    montar();
    painel.querySelector('.lista').scrollTop = rolagem;
  };

  window.PainelDistribuicao = { alternar, fechar, desenhar, aberto: () => aberto };
})();
