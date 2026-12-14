// Geração automática do horário, sem tela. Funciona no navegador e no Node.
// 1) encaixa os cartões um a um, tirando os que atrapalham e recolocando depois;
// 2) troca cartões de lugar para quebrar o menor número possível de condições.
(function (raiz) {
  const Regras = typeof module !== 'undefined' ? require('./regras.js') : raiz.Regras;

  const PESO_RELACAO = { Baixa: 2, Normal: 10, Alta: 30, Rigoroso: 100, Otimizar: 1 };
  // peso das preferências da escola (janelas, aula isolada, dia sobrecarregado)
  const PREFERENCIA = { janela: 1, isolada: 3, sobrecarga: 2 };
  const PESO_CONDICAO = 30; // condição quebrada pesa mais que qualquer preferência
  const CHANCE_CADEIA = 0.5; // parte das mudanças feitas com troca em cadeia
  const JANELAS_PADRAO = 4; // parâmetro "Verificar janelas dos professores" do original

  const CONDICOES_ATENDIDAS = [
    'Não podem ser colocadas no mesmo dia.',
    'Não podem ser colocadas consecutivamente no mesmo dia.',
    'Esta disciplina deve estar no mesmo período a cada dia',
    'Disciplina deve ser primeira ou última',
  ];

  const numero = (v, padrao) => (v === '' || v === undefined || v === null || isNaN(v) ? padrao : Number(v));

  function criar(h, opcoes = {}) {
    const sorteio = opcoes.sorteio || Math.random;
    const limite = opcoes.limite || 15000;
    const nDias = h.dias.length, nAulas = h.periodos.length, nPos = nDias * nAulas;
    const posDe = (d, a) => d * nAulas + a;
    const diaDe = p => Math.floor(p / nAulas);
    const aulaDe = p => p % nAulas;
    const chaves = Array.from({ length: nPos }, (_, p) => `${h.dias[diaDe(p)].posicao}-${h.periodos[aulaDe(p)].numero}`);
    const marca = (alvo, p) => alvo?.tempoLivre?.[chaves[p]] || 0;
    const turmaPorId = Object.fromEntries(h.turmas.map(t => [t.id, t]));

    // ---------- cartões ----------
    const cartoes = [];
    const usados = {};
    const horarios = {}; // por aula: onde pode entrar e onde é condicional
    Object.values(h.aulas).forEach(aula => {
      const donos = [h.disciplinas[aula.disciplina], h.salas?.[aula.sala],
        ...aula.professores.map(p => h.professores[p]), ...aula.turmas.map(t => turmaPorId[t])];
      const dominio = [], duvida = [];
      for (let p = 0; p < nPos; p++) {
        const m = donos.map(x => marca(x, p));
        if (!m.includes(2)) dominio.push(p);
        duvida[p] = m.includes(1) ? 1 : 0;
      }
      horarios[aula.id] = { dominio, duvida };
    });
    h.cartoes.filter(c => c.bloqueado).forEach(c => {
      const d = h.dias.findIndex(x => x.posicao === c.dia), a = h.periodos.findIndex(x => x.numero === c.aula);
      if (d < 0 || a < 0) return;
      usados[c.idAula] = (usados[c.idAula] || 0) + 1;
      cartoes.push({ aula: h.aulas[c.idAula], fixo: true, pos: posDe(d, a), ...horarios[c.idAula] });
    });
    Object.values(h.aulas).forEach(aula => {
      for (let i = usados[aula.id] || 0; i < aula.porSemana; i++) cartoes.push({ aula, fixo: false, pos: -1, ...horarios[aula.id] });
    });

    // quem choca com quem não depende da posição: tabela calculada uma vez (por cartão: c.ai)
    const listaAulas = Object.values(h.aulas), nA = listaAulas.length;
    const indice = new Map(listaAulas.map((a, i) => [a.id, i]));
    const par = { aulas: h.aulas, grupos: h.grupos, cartoes: [{ idAula: '', dia: 0, aula: 0 }] };
    const tabelaChoque = new Uint8Array(nA * nA);
    listaAulas.forEach((x, i) => listaAulas.forEach((y, j) => {
      par.cartoes[0].idAula = y.id;
      tabelaChoque[i * nA + j] = Regras.conflitos(par, x.id, 0, 0).length > 0 ? 1 : 0;
    }));
    const choca = (c, o) => tabelaChoque[c.ai * nA + o.ai] === 1;

    const grade = Array.from({ length: nPos }, () => new Set());
    const porProfessor = {}, porTurma = {}, porAula = {};
    cartoes.forEach((c, i) => {
      c.i = i;
      c.ai = indice.get(c.aula.id);
      c.tirado = 0;
      c.aula.professores.forEach(p => (porProfessor[p] = porProfessor[p] || []).push(c));
      c.aula.turmas.forEach(t => (porTurma[t] = porTurma[t] || []).push(c));
      (porAula[c.aula.id] = porAula[c.aula.id] || []).push(c);
      if (c.fixo) grade[c.pos].add(c);
    });
    const QUENTE = opcoes.partida ? 3 : 12; // temperatura inicial: no Otimizar mexe menos
    const por = (c, p) => { c.pos = p; grade[p].add(c); };
    const tirar = c => { grade[c.pos].delete(c); c.pos = -1; };
    const atrapalham = (c, p) => {
      const r = [];
      for (const o of grade[p]) if (o !== c && choca(c, o)) r.push(o);
      return r;
    };

    // Otimizar: parte do horário atual; os cartões não travados começam onde estão, mas podem sair
    if (opcoes.partida) {
      h.cartoes.filter(x => !x.bloqueado).forEach(x => {
        const d = h.dias.findIndex(y => y.posicao === x.dia), a = h.periodos.findIndex(y => y.numero === x.aula);
        const c = (porAula[x.idAula] || []).find(o => !o.fixo && o.pos < 0);
        if (c && d >= 0 && a >= 0) por(c, posDe(d, a));
      });
    }

    // ---------- condições ----------
    // cada função devolve [condições quebradas, peso]
    let anotar = null; // preenchido só durante a verificação
    const somar = (r, n, peso, texto) => {
      if (n <= 0) return;
      r[0] += n;
      r[1] += n * peso;
      if (anotar && texto) anotar(texto);
    };
    const nomeDia = i => h.dias[i].curto || h.dias[i].nome || '';

    // horários ocupados em cada dia, em ordem e sem repetir
    const ocupado = new Uint8Array(nPos);
    function porDia(lista) {
      for (const c of lista) if (c.pos >= 0) ocupado[c.pos] = 1;
      const dias = [];
      for (let d = 0, p = 0; d < nDias; d++) {
        const dia = [];
        for (let a = 0; a < nAulas; a++, p++) if (ocupado[p]) { dia.push(a); ocupado[p] = 0; }
        dias.push(dia);
      }
      return dias;
    }

    function custoProfessor(id) {
      const prof = h.professores[id], r = [0, 0];
      const res = prof?.restricoes || {};
      const dias = porDia(porProfessor[id] || []);
      let janelas = 0, usadosDias = 0, duvidas = 0;
      dias.forEach((d, dia) => {
        if (!d.length) return;
        usadosDias++;
        const noDia = d[d.length - 1] - d[0] + 1 - d.length;
        janelas += noDia;
        if (res.semTresJanelas) somar(r, noDia >= 3 ? 1 : 0, 10, `O professor não pode ter 3 janelas no dia (${nomeDia(dia)})`);
        if (res.minMax) {
          somar(r, numero(res.minDia, 0) - d.length, 10, `Mínimo de aulas por dia: ${nomeDia(dia)} ${d.length}<${res.minDia}`);
          somar(r, d.length - numero(res.maxDia, nAulas), 10, `Máximo de aulas por dia: ${nomeDia(dia)} ${d.length}>${res.maxDia}`);
        }
        if (res.limiteConsecutivas) {
          let seguidas = 1;
          for (let i = 1; i < d.length; i++) {
            seguidas = d[i] === d[i - 1] + 1 ? seguidas + 1 : 1;
            somar(r, seguidas > numero(res.maxConsecutivas, nAulas) ? 1 : 0, 10, `Número limite de aulas consecutivas: ${nomeDia(dia)} ${seguidas}>${res.maxConsecutivas}`);
          }
        }
      });
      const maxJanelas = res.limiteJanelas ? numero(res.maxJanelas, JANELAS_PADRAO) : JANELAS_PADRAO;
      somar(r, janelas - maxJanelas, 10, `Máximo de janelas por semana: ${maxJanelas} (${janelas}>${maxJanelas})`);
      if (res.limiteDias) somar(r, usadosDias - numero(res.maxDias, nDias), 10, `Número limite de dias: ${usadosDias}>${res.maxDias}`);
      (porProfessor[id] || []).forEach(c => { if (c.pos >= 0) duvidas += marca(prof, c.pos) === 1; });
      const maximo = numero(res.maxInterrogacao, -1);
      if (maximo >= 0) somar(r, duvidas - maximo, 10, `Máx. na posição de interrogação: ${duvidas}>${maximo}`);
      // preferências da escola (painel Distribuição): não contam como condição quebrada
      r[1] += janelas * PREFERENCIA.janela;
      const usados = dias.filter(d => d.length).map(d => d.length);
      r[1] += usados.filter(n => n === 1).length * PREFERENCIA.isolada;
      if (usados.length > 1) r[1] += Math.max(0, Math.max(...usados) - Math.min(...usados) - 2) * PREFERENCIA.sobrecarga;
      return r;
    }

    function custoTurma(id) {
      const turma = turmaPorId[id], r = [0, 0];
      const res = turma?.restricoes || {};
      // turma sem janelas: as aulas começam na primeira hora e seguem sem buraco
      porDia(porTurma[id] || []).forEach(d => {
        if (!d.length) return;
        let buracos = d[d.length - 1] + 1 - d.length;
        if (res.entraNaSegunda && d[0] > 0) buracos--;
        somar(r, buracos, 20);
      });
      r[0] = Math.max(0, r[0] - (porTurma[id] || []).filter(c => c.pos < 0).length);
      if (anotar && r[0]) anotar('Bloco didático');
      const maximo = numero(res.maxInterrogacao, -1);
      const duvidas = (porTurma[id] || []).filter(c => c.pos >= 0 && marca(turma, c.pos) === 1).length;
      if (maximo >= 0) somar(r, duvidas - maximo, 10, `Máx. na posição de interrogação: ${duvidas}>${maximo}`);
      return r;
    }

    const diasPossiveis = {};
    Object.entries(porAula).forEach(([id, lista]) => { diasPossiveis[id] = new Set(lista.flatMap(c => c.dominio.map(diaDe))).size || nDias; });

    // distribuição pela semana, como na "Verificação" do original: com 1 ou 2 aulas não há
    // exigência; com 3 ou mais há um máximo por dia e um mínimo de dias
    function custoAula(id) {
      const lista = porAula[id], r = [0, 0];
      if (!lista || h.disciplinas[lista[0].aula.disciplina]?.restricoes?.distribuicao === 'baixa') return r;
      const n = new Array(nDias).fill(0);
      lista.forEach(c => { if (c.pos >= 0) n[diaDe(c.pos)]++; });
      if (lista.length < 3) {
        n.forEach(x => { if (x > 1) r[1] += 0.5; }); // só preferência
        return r;
      }
      const possiveis = diasPossiveis[id];
      const porVez = Math.ceil(lista.length / possiveis);
      const colocadas = lista.filter(c => c.pos >= 0).length;
      const poucosDias = Math.min(colocadas, possiveis) > n.filter(Boolean).length;
      // cada aula conta uma vez, mesmo quebrando as duas exigências
      const partes = [];
      if (Math.max(...n) > porVez) partes.push(`Máximo de períodos por dia ${Math.max(...n)}>${porVez}`);
      if (poucosDias) partes.push(`Mínimo de dias por semana (Semana vaga é aceita) ${n.filter(Boolean).length}<${Math.min(colocadas, possiveis)}`);
      somar(r, partes.length ? 1 : 0, 5, 'Distribuição de cartões pela semana: ' + partes.join(', '));
      n.forEach(x => { r[1] += Math.max(0, x - porVez) * 5; });
      return r;
    }

    const relacoes = (h.relacoes || []).filter(x => CONDICOES_ATENDIDAS.includes(x.condicao));
    function custoRelacao(rel, turma) {
      const r = [0, 0], peso = PESO_RELACAO[rel.importancia] || 10;
      const acusar = (n) => somar(r, n, peso, rel.condicao);
      const lista = (porTurma[turma] || []).filter(c => c.pos >= 0 && rel.disciplinas.includes(c.aula.disciplina));
      if (rel.condicao === CONDICOES_ATENDIDAS[0]) porDia(lista).forEach(d => acusar(d.length - 1));
      else if (rel.condicao === CONDICOES_ATENDIDAS[1]) porDia(lista).forEach(d => acusar(d.filter((a, i) => i && a === d[i - 1] + 1).length));
      else if (rel.condicao === CONDICOES_ATENDIDAS[2]) {
        rel.disciplinas.forEach(x => acusar(new Set(lista.filter(c => c.aula.disciplina === x).map(c => aulaDe(c.pos))).size - 1));
      } else {
        const todos = porDia(porTurma[turma] || []);
        lista.forEach(c => {
          const d = todos[diaDe(c.pos)], a = aulaDe(c.pos);
          acusar(a !== d[0] && a !== d[d.length - 1] ? 1 : 0);
        });
      }
      return r;
    }
    const turmasDaRelacao = rel => (rel.todas ? h.turmas.map(t => t.id) : rel.turmas);

    // custo do que é afetado quando estes cartões mudam de lugar
    // contando = true: cada condição quebrada vale muito mais que as preferências
    function custoDe(lista, contando = false) {
      const profs = new Set(), turmas = new Set(), aulas = new Set();
      let peso = 0, duvida = 0;
      const soma = r => r[1] + r[0] * (contando ? 1000 : PESO_CONDICAO);
      lista.forEach(c => {
        c.aula.professores.forEach(p => profs.add(p));
        c.aula.turmas.forEach(t => turmas.add(t));
        aulas.add(c.aula.id);
        if (c.pos >= 0) duvida += c.duvida[c.pos] || 0;
      });
      profs.forEach(p => { peso += soma(custoProfessor(p)); });
      turmas.forEach(t => {
        peso += soma(custoTurma(t));
        relacoes.forEach(x => { if (turmasDaRelacao(x).includes(t)) peso += soma(custoRelacao(x, t)); });
      });
      aulas.forEach(a => { peso += soma(custoAula(a)); });
      return peso + duvida;
    }

    function quebradas() {
      let n = 0;
      Object.keys(porProfessor).forEach(p => { n += custoProfessor(p)[0]; });
      Object.keys(porTurma).forEach(t => { n += custoTurma(t)[0]; });
      Object.keys(porAula).forEach(a => { n += custoAula(a)[0]; });
      relacoes.forEach(x => turmasDaRelacao(x).forEach(t => { n += custoRelacao(x, t)[0]; }));
      return n;
    }

    // lista das condições quebradas: { regra, objeto, descricao, turmas, aulas }
    function detalhar() {
      const itens = [], vistos = new Set();
      let alvo;
      const incluir = (regra, descricao, quem = alvo) => {
        const k = regra + '|' + quem.objeto;
        if (!vistos.has(k)) itens.push({ regra, descricao, objeto: quem.objeto, turmas: quem.turmas, aulas: quem.aulas });
        vistos.add(k);
      };
      const distintos = x => [...new Set(x)];
      const deLista = (objeto, lista) => ({ objeto, turmas: distintos(lista.flatMap(c => c.aula.turmas)), aulas: distintos(lista.map(c => c.aula.id)) });
      const daAula = a => {
        const d = h.disciplinas[a.disciplina] || {};
        const ts = a.turmas.map(x => turmaPorId[x]).filter(Boolean);
        return `(${ts.map(x => x.curto).join(', ')}:${d.curto}) ${ts.map(x => x.nome).join(', ')}: ${d.nome}`;
      };

      cartoes.forEach(c => {
        if (c.pos < 0) return;
        const quem = () => deLista(daAula(c.aula), [c]);
        if (!c.dominio.includes(c.pos)) incluir('Posição proibida no tempo-livre', `Posição proibida no tempo-livre: ${nomeDia(diaDe(c.pos))} ${h.periodos[aulaDe(c.pos)].numero}`, quem());
        atrapalham(c, c.pos).forEach(o => {
          if (o.i < c.i) return;
          const onde = `${nomeDia(diaDe(c.pos))} ${h.periodos[aulaDe(c.pos)].numero}`;
          incluir('Dois cartões na mesma posição', `Dois cartões na mesma posição: ${onde}`, deLista(`${daAula(c.aula)} / ${daAula(o.aula)}`, [c, o]));
        });
      });

      // a regra do item é o começo do texto, antes dos números
      anotar = texto => incluir(texto.split(/:| \(/)[0], texto);
      Object.keys(porAula).forEach(a => {
        alvo = deLista(daAula(porAula[a][0].aula), porAula[a]);
        custoAula(a);
      });
      Object.keys(porProfessor).forEach(p => {
        alvo = deLista(h.professores[p]?.nome || '', porProfessor[p]);
        custoProfessor(p);
      });
      Object.keys(porTurma).forEach(x => {
        alvo = deLista(turmaPorId[x]?.nome || '', porTurma[x]);
        custoTurma(x);
      });
      relacoes.forEach(rel => turmasDaRelacao(rel).forEach(x => {
        alvo = deLista(turmaPorId[x]?.nome || '', (porTurma[x] || []).filter(c => rel.disciplinas.includes(c.aula.disciplina)));
        custoRelacao(rel, x);
      }));
      anotar = null;
      return itens.sort((x, y) => x.objeto.localeCompare(y.objeto, 'pt-BR', { numeric: true }));
    }

    // ---------- busca ----------
    const inicio = Date.now();
    let verificados = 0, passos = 0, fase = 1, melhor = null, semMelhora = 0, terminado = false;
    const livres = () => cartoes.filter(c => !c.fixo && c.pos < 0);
    const colocaveis = cartoes.filter(c => !c.fixo && c.dominio.length);

    const fotografar = () => cartoes.map(c => c.pos);
    function restaurar(foto) {
      grade.forEach(s => s.clear());
      cartoes.forEach((c, i) => { c.pos = foto[i]; if (c.pos >= 0) grade[c.pos].add(c); });
    }

    function encaixar() {
      const fora = livres().filter(c => c.dominio.length);
      if (!fora.length) return false;
      // os com menos horários possíveis primeiro
      let c = fora[Math.floor(sorteio() * fora.length)];
      for (let i = 0; i < 3; i++) {
        const outro = fora[Math.floor(sorteio() * fora.length)];
        if (outro.dominio.length < c.dominio.length) c = outro;
      }
      let escolha = null, menor = Infinity;
      for (const p of c.dominio) {
        verificados++;
        const fora2 = atrapalham(c, p);
        if (fora2.some(o => o.fixo)) continue;
        let custo = sorteio() * 4 + (p === c.ultima ? 6 : 0);
        fora2.forEach(o => { custo += 20 + Math.min(o.tirado, 200); });
        if (custo >= menor) continue;
        por(c, p);
        custo += custoDe([c]) * 0.15;
        tirar(c);
        if (custo < menor) { menor = custo; escolha = { p, fora2 }; }
      }
      if (!escolha) return true;
      escolha.fora2.forEach(o => { o.ultima = o.pos; o.tirado++; tirar(o); });
      por(c, escolha.p);
      return true;
    }

    // move um cartão para outro horário, empurrando quem atrapalha para o lugar antigo
    function melhorar(temperatura) {
      const c = colocaveis[Math.floor(sorteio() * colocaveis.length)];
      if (!c) return;
      const p = c.dominio[Math.floor(sorteio() * c.dominio.length)];
      const antes = c.pos;
      if (p === antes) return;
      verificados++;
      if (antes >= 0 && sorteio() < CHANCE_CADEIA) {
        const r = trocar(c, p);
        if (!r) return;
        r.desfazer();
        const custoAntes = custoDe(r.mexidos);
        trocar(c, p);
        const d = custoDe(r.mexidos) - custoAntes;
        if (d > 0 && sorteio() >= Math.exp(-d / temperatura)) r.desfazer();
        return;
      }
      const fora = atrapalham(c, p);
      // para trocar também dentro da linha cheia da turma
      if (!fora.length) {
        const vizinhos = [...grade[p]].filter(o => o !== c && !o.fixo && o.aula.turmas.some(t => c.aula.turmas.includes(t)));
        fora.push(...vizinhos);
      }
      if (fora.some(o => o.fixo)) return;
      if (antes < 0) {
        // entra um cartão que estava fora; só vale se sair no máximo um
        if (fora.length > 1) return;
        const custoAntes = custoDe([c, ...fora]);
        fora.forEach(tirar);
        por(c, p);
        const d = custoDe([c, ...fora]) - custoAntes;
        if (!fora.length || d < 0 || sorteio() < 0.3) return;
        tirar(c);
        fora.forEach(o => por(o, p));
        return;
      }
      if (fora.some(o => !o.dominio.includes(antes))) return;
      const mexidos = [c, ...fora];
      const custoAntes = custoDe(mexidos);
      tirar(c);
      fora.forEach(tirar);
      por(c, p);
      let valido = true;
      for (const o of fora) {
        if (atrapalham(o, antes).length) { valido = false; break; }
        por(o, antes);
      }
      const d = valido ? custoDe(mexidos) - custoAntes : Infinity;
      if (d <= 0 || sorteio() < Math.exp(-d / temperatura)) return;
      mexidos.forEach(o => { if (o.pos >= 0) tirar(o); });
      por(c, antes);
      fora.forEach(o => por(o, p));
    }

    // Acabamento: para cada cartão ligado a uma condição quebrada, testa todos os horários
    // possíveis (com a troca do cartão que estiver lá) e fica com a melhor mudança.
    // Troca em cadeia entre dois horários: c vai de q para p; quem atrapalha em p vai para q;
    // quem atrapalha esses em q vai para p, e assim por diante até fechar.
    function trocar(c, p) {
      const q = c.pos;
      if (q < 0 || q === p) return null;
      const vaoP = new Set([c]), vaoQ = new Set();
      let mudou = true;
      while (mudou) {
        mudou = false;
        for (const x of vaoP) for (const o of grade[p]) if (!vaoQ.has(o) && choca(x, o)) { vaoQ.add(o); mudou = true; }
        for (const y of vaoQ) for (const o of grade[q]) if (!vaoP.has(o) && choca(y, o)) { vaoP.add(o); mudou = true; }
        if (vaoP.size + vaoQ.size > 12) return null;
      }
      for (const x of vaoP) if (x.fixo || !x.dominio.includes(p)) return null;
      for (const y of vaoQ) if (y.fixo || !y.dominio.includes(q)) return null;
      vaoP.forEach(tirar); vaoQ.forEach(tirar);
      vaoP.forEach(x => por(x, p)); vaoQ.forEach(y => por(y, q));
      return { mexidos: [...vaoP, ...vaoQ], desfazer: () => { vaoP.forEach(tirar); vaoQ.forEach(tirar); vaoP.forEach(x => por(x, q)); vaoQ.forEach(y => por(y, p)); } };
    }
    function problematicos() {
      const lista = new Set();
      Object.keys(porAula).forEach(a => { if (custoAula(a)[0]) porAula[a].forEach(c => lista.add(c)); });
      Object.keys(porProfessor).forEach(p => { if (custoProfessor(p)[0]) porProfessor[p].forEach(c => lista.add(c)); });
      Object.keys(porTurma).forEach(x => { if (custoTurma(x)[0]) porTurma[x].forEach(c => lista.add(c)); });
      relacoes.forEach(rel => turmasDaRelacao(rel).forEach(x => {
        if (custoRelacao(rel, x)[0]) (porTurma[x] || []).filter(c => rel.disciplinas.includes(c.aula.disciplina)).forEach(c => lista.add(c));
      }));
      return [...lista].filter(c => !c.fixo && c.pos >= 0);
    }
    function acabamento(ms) {
      const ate = Date.now() + ms;
      let melhorou = true;
      while (melhorou && Date.now() < ate) {
        melhorou = false;
        for (const c of problematicos()) {
          let melhorP = -1, melhorD = -1e-9;
          for (const p of c.dominio) {
            if (p === c.pos) continue;
            verificados++;
            const r = trocar(c, p);
            if (!r) continue;
            r.desfazer();
            const antesCusto = custoDe(r.mexidos, true);
            trocar(c, p);
            const d = custoDe(r.mexidos, true) - antesCusto;
            r.desfazer();
            if (d < melhorD) { melhorD = d; melhorP = p; }
          }
          if (melhorP >= 0 && trocar(c, melhorP)) melhorou = true;
          if (Date.now() >= ate) break;
        }
      }
    }

    // várias tentativas do zero dentro do tempo; fica a que deixa menos cartões de fora e quebra menos
    let faltaMelhor, pesoMelhor, inicioRodada, fimFase1, final = null;
    const inicial = fotografar();
    if (opcoes.partida) { // o resultado nunca fica pior que o horário de partida
      final = { nota: [livres().length, quebradas(), custoDe(cartoes)], foto: inicial };
    }
    function novaRodada() {
      restaurar(inicial);
      cartoes.forEach(c => { c.tirado = 0; c.ultima = undefined; });
      fase = 1;
      melhor = null;
      semMelhora = 0;
      faltaMelhor = pesoMelhor = Infinity;
      inicioRodada = Date.now() - inicio;
    }
    function fecharRodada() {
      restaurar(melhor);
      acabamento(Math.min(2000, limite / 5));
      melhor = fotografar();
      const nota = [livres().length, quebradas(), custoDe(cartoes)];
      if (!final || nota[0] < final.nota[0] || (nota[0] === final.nota[0] && nota[2] < final.nota[2])) final = { nota, foto: melhor };
    }
    function avaliar() {
      const falta = livres().length;
      if (falta > faltaMelhor) return;
      const peso = fase === 2 ? custoDe(cartoes) : Infinity;
      if (falta < faltaMelhor || peso < pesoMelhor) {
        faltaMelhor = falta;
        pesoMelhor = peso;
        melhor = fotografar();
        semMelhora = 0;
      }
    }
    novaRodada();

    function passo(ms = 100) {
      const ate = Date.now() + ms;
      while (!terminado && Date.now() < ate) {
        const gasto = Date.now() - inicio;
        passos++;
        if (fase === 1) {
          const ainda = encaixar();
          semMelhora++;
          avaliar();
          if ((!ainda || semMelhora > 20000 || gasto >= limite) && opcoes.soEncaixar) {
            // Otimizar > só adicionar os cartões não colocados: termina aqui
            restaurar(melhor || fotografar());
            const nota = [livres().length, quebradas(), custoDe(cartoes)];
            if (!final || nota[0] < final.nota[0]) final = { nota, foto: fotografar() };
            restaurar(final.foto);
            melhor = final.foto;
            terminado = true;
          } else if (!ainda || semMelhora > 20000 || gasto >= limite) {
            restaurar(melhor || fotografar());
            fase = 2;
            fimFase1 = gasto;
            pesoMelhor = custoDe(cartoes);
            melhor = fotografar();
            semMelhora = 0;
          }
        } else {
          const duracao = Math.max(1000, (limite - inicioRodada) / 2);
          const parte = Math.min(1, (gasto - fimFase1) / duracao);
          melhorar(QUENTE * (1 - parte) + 0.3);
          semMelhora++;
          if (passos % 200 === 0) avaliar();
          const perfeito = !faltaMelhor && pesoMelhor < 1;
          if (gasto >= limite || semMelhora > 150000 || perfeito) {
            fecharRodada();
            if (gasto >= limite * 0.8 || perfeito) {
              restaurar(final.foto);
              melhor = final.foto;
              terminado = true;
            } else novaRodada();
          }
        }
      }
      const colocados = cartoes.length - (final ? final.nota[0] : livres().length);
      return { terminado, colocados, total: cartoes.length, verificados, segundos: (Date.now() - inicio) / 1000 };
    }

    function maisComplicado(mapa) {
      let nome = '', maior = 0;
      Object.entries(mapa).forEach(([id, lista]) => {
        const n = lista.filter(c => c.pos < 0).length;
        if (n > maior) { maior = n; nome = id; }
      });
      return nome;
    }

    function resultado() {
      if (final || melhor) restaurar(terminado || !melhor ? final.foto : melhor);
      return {
        cartoes: cartoes.filter(c => c.pos >= 0).map(c => ({
          idAula: c.aula.id, dia: h.dias[diaDe(c.pos)].posicao, aula: h.periodos[aulaDe(c.pos)].numero, bloqueado: c.fixo,
        })),
        segundos: (Date.now() - inicio) / 1000,
        verificados,
        quebradas: detalhar().length,
        naoColocados: cartoes.filter(c => c.pos < 0).length,
        professor: h.professores[maisComplicado(porProfessor)]?.nome || '',
        turma: turmaPorId[maisComplicado(porTurma)]?.nome || '',
        ignoradas: (h.relacoes || []).length - relacoes.length,
      };
    }

    // ---------- assistente: trocas que resolvem um problema sem piorar o resto ----------
    // os mesmos critérios do painel Distribuição, para um professor
    function estatProfessor(id) {
      const usados = porDia(porProfessor[id] || []).map(d => d.length ? d : null);
      let janelas = 0;
      usados.forEach(d => { if (d) janelas += d[d.length - 1] - d[0] + 1 - d.length; });
      const ns = usados.filter(Boolean).map(d => d.length);
      const sobrecarga = ns.length > 1 && Math.max(...ns) - Math.min(...ns) >= 3 ? 1 : 0;
      return { janelas, isoladas: ns.filter(n => n === 1).length, sobrecarga };
    }
    const pesoProfessor = e => e.janelas + 3 * e.isoladas + 2 * e.sobrecarga;
    function estado() {
      let preferencias = 0;
      Object.keys(porProfessor).forEach(p => { preferencias += pesoProfessor(estatProfessor(p)); });
      return { fora: livres().length, quebradas: quebradas(), preferencias };
    }
    const lugar = p => ({ dia: h.dias[diaDe(p)].posicao, aula: h.periodos[aulaDe(p)].numero });

    // problema: { tipo: 'professor', id, criterio } | { tipo: 'condicao', aulas: [ids] } | { tipo: 'fora', aula }
    function sugerir(problema, maximo = 3) {
      const base = estado();
      const medir = () => problema.tipo === 'professor' ? estatProfessor(problema.id)[problema.criterio] : problema.tipo === 'fora' ? base.fora - livres().length : 0;
      const alvoAntes = medir();
      let candidatos;
      if (problema.tipo === 'professor') candidatos = porProfessor[problema.id] || [];
      else if (problema.tipo === 'condicao') candidatos = cartoes.filter(c => problema.aulas.includes(c.aula.id));
      else candidatos = (porAula[problema.aula] || []).filter(c => c.pos < 0);
      const achadas = [], vistas = new Set();

      function avaliar(mexidos, antes) {
        const e = estado();
        let melhora;
        if (problema.tipo === 'professor') melhora = alvoAntes - medir();
        else if (problema.tipo === 'condicao') melhora = base.quebradas - e.quebradas;
        else melhora = base.fora - e.fora;
        // para colocar uma aula de fora, aceita relaxar uma condição (como no original)
        const folga = problema.tipo === 'fora' ? 1 : 0;
        if (melhora <= 0 || e.fora > base.fora || e.quebradas > base.quebradas + folga || e.preferencias > base.preferencias + (folga ? 99 : 0)) return;
        const movimentos = mexidos.filter(c => c.pos !== antes.get(c)).map(c => ({
          idAula: c.aula.id, de: antes.get(c) >= 0 ? lugar(antes.get(c)) : null, para: lugar(c.pos),
        }));
        const chave = movimentos.map(m => `${m.idAula}:${m.para.dia}-${m.para.aula}`).sort().join('|');
        if (vistas.has(chave)) return;
        vistas.add(chave);
        achadas.push({
          movimentos, melhora,
          efeito: { quebradas: e.quebradas - base.quebradas, fora: e.fora - base.fora, preferencias: e.preferencias - base.preferencias },
          nota: melhora * 100 + (base.preferencias - e.preferencias) * 5 + (base.quebradas - e.quebradas) * 50 - movimentos.length,
          cartoes: cartoes.filter(c => c.pos >= 0).map(c => ({ idAula: c.aula.id, ...lugar(c.pos), bloqueado: c.fixo })),
        });
      }

      // medida rápida, antes de calcular o estado inteiro
      const aulasAlvo = problema.tipo === 'condicao' ? problema.aulas : [];
      const profsAlvo = new Set(), turmasAlvo = new Set();
      aulasAlvo.forEach(id => (porAula[id] || []).forEach(c => { c.aula.professores.forEach(x => profsAlvo.add(x)); c.aula.turmas.forEach(x => turmasAlvo.add(x)); }));
      const local = () => {
        if (problema.tipo === 'professor') return medir();
        if (problema.tipo === 'fora') return -livres().length;
        let n = 0;
        aulasAlvo.forEach(id => { n += custoAula(id)[0]; });
        profsAlvo.forEach(x => { n += custoProfessor(x)[0]; });
        turmasAlvo.forEach(x => { n += custoTurma(x)[0]; });
        return n;
      };
      const localAntes = local();
      const melhorouLocal = () => (problema.tipo === 'fora' ? local() > localAntes : local() < localAntes);
      const tentar = (mexidos, antes) => { if (melhorouLocal()) avaliar(mexidos, antes); };

      // um movimento em cadeia; devolve como desfazer
      function mover(c, p, antes) {
        const r = trocar(c, p);
        if (!r) return null;
        r.desfazer();
        r.mexidos.forEach(o => { if (!antes.has(o)) antes.set(o, o.pos); });
        trocar(c, p);
        return r;
      }
      const relacionados = mexidos => {
        const ps = new Set(), ts = new Set();
        mexidos.forEach(c => { c.aula.professores.forEach(x => ps.add(x)); c.aula.turmas.forEach(x => ts.add(x)); });
        const r = new Set();
        ps.forEach(x => (porProfessor[x] || []).forEach(c => r.add(c)));
        ts.forEach(x => (porTurma[x] || []).forEach(c => r.add(c)));
        return [...r].filter(c => !c.fixo && c.pos >= 0);
      };
      const ate = Date.now() + 400;

      // 1) um movimento
      for (const c of candidatos) {
        if (c.fixo || c.pos < 0) continue;
        for (const p of c.dominio) {
          if (p === c.pos) continue;
          verificados++;
          const antes = new Map();
          const r = mover(c, p, antes);
          if (!r) continue;
          tentar(r.mexidos, antes);
          r.desfazer();
        }
      }
      // 2) dois movimentos seguidos, se um só não bastou
      if (!achadas.length) {
        for (const c of candidatos) {
          if (c.fixo || c.pos < 0 || Date.now() > ate) continue;
          for (const p of c.dominio) {
            if (p === c.pos || Date.now() > ate) continue;
            const antes = new Map();
            const r1 = mover(c, p, antes);
            if (!r1) continue;
            for (const c2 of relacionados(r1.mexidos)) {
              for (const p2 of c2.dominio) {
                if (p2 === c2.pos) continue;
                verificados++;
                const antes2 = new Map(antes);
                const r2 = mover(c2, p2, antes2);
                if (!r2) continue;
                tentar([...new Set([...r1.mexidos, ...r2.mexidos])], antes2);
                r2.desfazer();
              }
            }
            r1.desfazer();
          }
        }
      }
      // 3) cartão de fora: abre espaço movendo quem está no caminho (até dois cartões)
      for (const c of candidatos) {
        if (c.pos >= 0) continue;
        for (const p of c.dominio) {
          if (Date.now() > ate) break;
          const bloqueio = atrapalham(c, p);
          if (bloqueio.some(o => o.fixo) || bloqueio.length > 2) continue;
          if (!bloqueio.length) { por(c, p); tentar([c], new Map([[c, -1]])); tirar(c); continue; }
          const o = bloqueio[0];
          for (const q of o.dominio) {
            if (q === o.pos) continue;
            verificados++;
            const antes = new Map([[c, -1]]);
            const r = mover(o, q, antes);
            if (!r) continue;
            const resto = atrapalham(c, p);
            if (!resto.length) { por(c, p); tentar([c, ...r.mexidos], antes); tirar(c); }
            else if (resto.length === 1 && !resto[0].fixo) {
              const o2 = resto[0];
              for (const q2 of o2.dominio) {
                if (q2 === o2.pos) continue;
                const antes2 = new Map(antes);
                const r2 = mover(o2, q2, antes2);
                if (!r2) continue;
                if (!atrapalham(c, p).length) { por(c, p); tentar([c, ...r.mexidos, ...r2.mexidos], antes2); tirar(c); }
                r2.desfazer();
              }
            }
            r.desfazer();
          }
        }
      }
      return achadas.sort((x, y) => y.nota - x.nota).slice(0, maximo);
    }

    return { passo, resultado, detalhar, sugerir, estado };
  }

  // Assistente: sugestões para cada problema, partindo do horário como está
  function sugestoes(h, problemas, maximo = 3) {
    const g = criar(h, { partida: true });
    return problemas.map(p => ({ ...p, sugestoes: g.sugerir(p, maximo) }));
  }

  // confere o horário como está, sem mexer nos cartões
  const verificar = h => criar({ ...h, cartoes: h.cartoes.map(c => ({ ...c, bloqueado: true })) }).detalhar();

  const api = { criar, verificar, sugestoes, CONDICOES_ATENDIDAS };
  if (typeof module !== 'undefined') module.exports = api;
  else raiz.Gerador = api;
})(this);
