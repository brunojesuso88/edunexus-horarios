// Janelas do "Criar novo": parâmetros, andamento e resultado.
(function () {
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TEMPOS = { Normal: 8000, Grande: 20000, Enorme: 60000 };
  const PADRAO = 'Grande';

  function abrir() {
    const d = Cadastros.janela('Criação de horário',
      '<p><b>Deve-se testar o horário antes da sua criação!</b><br>Não tem sentido criar-se um horário que tenha passado no teste.</p>'
      + '<p><button disabled title="Ainda não disponível">Testar o horário</button></p>'
      + '<h4>Complexidade da criação</h4>'
      + Object.keys(TEMPOS).map(n => `<label><input type="radio" name="complexidade" value="${n}" ${n === PADRAO ? 'checked' : ''}> ${n}</label> `).join('')
      + '<h4>Restrições</h4>'
      + '<label class="campo"><input type="radio" disabled> Rascunho</label>'
      + '<label class="campo"><input type="radio" checked> Permitir relaxamento de condições</label>'
      + '<label class="campo"><input type="radio" disabled> Rigoroso</label>'
      + '<label class="campo">Por favor, escolha o que você deseja gerar: <select><option>Todo o horário</option></select></label>', [
      ['Iniciar criação de horário', janela => { gerar(TEMPOS[janela.querySelector('[name="complexidade"]:checked').value]); }],
      ['Retornar ao padrão', janela => { janela.querySelector(`[value="${PADRAO}"]`).checked = true; return false; }],
      ['Cancelar'],
    ]);
  }

  // Otimizar: os três modos do original
  function otimizar() {
    const modos = [
      ['Gerar de novo', 'Na maioria dos casos, até a menor condição acrescentada ao horário pode mudar muito a forma como ele precisa ser montado. Por isso, gerar novamente desde o início costuma ser a melhor solução.', () => abrir()],
      ['Só adicionar os cartões não colocados', 'O programa tenta colocar no horário os cartões que ainda estão de fora. Se houver condições relaxadas nos cartões já colocados, ele não tenta corrigi-las: concentra-se apenas em colocar os que faltam.', () => gerar(TEMPOS[PADRAO], { partida: true, soEncaixar: true })],
      ['Geração segura, mas limitada', 'O programa só remodela o horário mantendo-o completo a cada passo. Essa forma nunca termina em falha, mas tem menos liberdade para achar boas soluções. Use-a quando não puder fazer uma nova geração e quiser acrescentar poucas condições a um horário já gerado.', () => gerar(TEMPOS[PADRAO], { partida: true })],
    ];
    const d = Cadastros.janela('Otimizar', '<h4>Melhorar seu horário pode ser feito de três modos:</h4>'
      + modos.map(([n, t], i) => `<button class="modo" data-modo="${i}"><b>→ ${esc(n)}</b><small>${esc(t)}</small></button>`).join(''), [['Cancelar']]);
    d.querySelectorAll('[data-modo]').forEach(b => { b.onclick = () => { d.close(); modos[b.dataset.modo][2](); }; });
  }

  function gerar(limite, opcoes = {}) {
    const busca = Gerador.criar(App.h(), { limite, ...opcoes });
    let parar = false;
    const d = Cadastros.janela('Criando o horário', '<p class="andamento"></p><progress></progress>', [['Cancelar']]);
    d.addEventListener('close', () => { parar = true; });
    const texto = d.querySelector('.andamento'), barra = d.querySelector('progress');

    (function seguir() {
      if (parar) return;
      const e = busca.passo(80);
      barra.max = e.total;
      barra.value = e.colocados;
      texto.textContent = `Cartões colocados: ${e.colocados} de ${e.total} · ${Math.floor(e.segundos)} s · Horários verificados: ${e.verificados}`;
      if (!e.terminado) return setTimeout(seguir, 0);
      d.close();
      concluir(busca.resultado());
    })();
  }

  function concluir(r) {
    App.mudar(() => { App.h().cartoes = r.cartoes; });
    App.desenhar();
    const tempo = new Date(Math.round(r.segundos) * 1000).toISOString().slice(11, 19);
    const linhas = [['Período', tempo], ['Horários verificados', r.verificados], ['Professor mais complicado', r.professor],
      ['Turma mais complicada', r.turma], ['Condições quebradas', r.quebradas], ['Cartões ainda não colocados', r.naoColocados]];
    Cadastros.janela(r.naoColocados ? 'Falha - Criação não completada' : 'Criação completada',
      '<table>' + linhas.map(([n, v]) => `<tr><td>${n}:</td><td>${esc(v)}</td></tr>`).join('') + '</table>'
      + (r.ignoradas ? `<p class="nota">${r.ignoradas} relação(ões) entre cartões ainda não são atendidas pela geração.</p>` : ''),
      [['OK']]);
  }

  window.Gerar = { abrir, otimizar };
})();
