// "Escola": dados da escola, períodos e dias. "Novo": horário em branco.
(function () {
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const H = () => App.h();
  const alterar = f => { App.mudar(f); App.desenhar(); };
  const opcoes = (ate, atual) => Array.from({ length: Math.max(ate, atual) }, (_, i) => `<option ${i + 1 === atual ? 'selected' : ''}>${i + 1}</option>`).join('');

  // janela com uma linha por período ou por dia, para renomear
  function renomear(titulo, itens, colunas) {
    const d = Cadastros.janela(titulo, '<table><tr>' + colunas.map(([, nome]) => `<th>${nome}</th>`).join('') + '</tr>'
      + itens().map((x, i) => '<tr>' + colunas.map(([chave]) => `<td><input type="text" data-i="${i}" data-chave="${chave}" value="${esc(x[chave])}"></td>`).join('') + '</tr>').join('') + '</table>', [
      ['OK', janela => alterar(() => janela.querySelectorAll('input').forEach(e => { itens()[e.dataset.i][e.dataset.chave] = e.value.trim(); }))],
      ['Cancelar'],
    ]);
    d.classList.add('periodos');
  }

  function dadosDaEscola(corpo) {
    function montar() {
      const h = H();
      corpo.innerHTML = `<label class="campo">Nome da escola: <input type="text" name="escola" size="40" value="${esc(h.escola)}"></label>`
        + `<label class="campo">Ano letivo: <input type="text" name="ano" value="${esc(h.ano)}"></label>`
        + `<p><label>Aulas/dia: <select name="aulas">${opcoes(16, h.periodos.length)}</select></label> <button data-periodos>Sinal / Renomear os períodos</button></p>`
        + `<p><label>Número de dias: <select name="dias">${opcoes(7, h.dias.length)}</select></label> <button data-dias>Renomear os dias</button></p>`
        + '<p><label>Fim de semana: <select disabled><option>Sábado - Domingo</option></select></label></p>'
        + '<p><label><input type="checkbox" disabled> Quero criar a grade com várias durações ou várias semanas (ainda não disponível)</label></p>';
    }
    corpo.onchange = e => {
      const { name, value } = e.target;
      if (name === 'escola' || name === 'ano') return alterar(() => { H()[name] = value.trim(); });
      const aulas = name === 'aulas' ? Number(value) : H().periodos.length;
      const dias = name === 'dias' ? Number(value) : H().dias.length;
      const fora = H().cartoes.filter(c => c.aula > aulas || c.dia >= dias).length;
      if (fora && !confirm(`${fora} cartão(ões) ficam fora da nova grade e saem do horário. Continuar?`)) return montar();
      alterar(() => Modelo.ajustarGrade(H(), aulas, dias));
    };
    corpo.onclick = e => {
      if (e.target.closest('[data-periodos]')) renomear('Períodos', () => H().periodos, [['nome', 'Nome'], ['inicio', 'Iniciar'], ['fim', 'Fim']]);
      if (e.target.closest('[data-dias]')) renomear('Dias', () => H().dias, [['nome', 'Nome'], ['curto', 'Abreviatura']]);
    };
    montar();
  }

  function novo() {
    if (H() && !confirm('O horário aberto será substituído por um novo, vazio. Se ainda não o salvou, clique em Cancelar e use Salvar. Continuar?')) return;
    App.substituir(Modelo.novoHorario(new Date().getFullYear()));
  }

  function escola() {
    const d = Cadastros.janela('Escola', '', [['Fechar']]);
    dadosDaEscola(d.querySelector('.corpo'));
  }

  window.Escola = { novo, abrir: escola };
})();
