// Lê o arquivo .roz (somente leitura). Formato descoberto comparando o arquivo
// com a exportação XML do mesmo horário; o que não foi mapeado é ignorado.
(function (raiz) {
  // início comum de cada objeto: três inteiros, identificador (8 bytes), 7 zeros e um byte
  // que quase sempre vale 02 (num professor do horário CETRG Brejinho Noite ele vale 00)
  const MARCA = [2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 1, 0];
  // bloco de tempo livre do professor: 10 dias de 32 posições
  const MARCA_TEMPO = [10, 0, 0, 0, 10, 0, 0, 0, 0, 0, 0, 0, 1];
  const NOMES_DIAS = [['Segunda', 'Seg'], ['Terça', 'Ter'], ['Quarta', 'Qua'], ['Quinta', 'Qui'], ['Sexta', 'Sex'], ['Sábado', 'Sáb'], ['Domingo', 'Dom']];

  function ler(bytes) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const visao = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const texto = new TextDecoder('windows-1252');
    const falha = () => { throw new Error('Este arquivo .roz tem um formato que o programa ainda não reconhece.'); };
    const I = o => (o >= 0 && o + 4 <= b.length ? visao.getInt32(o, true) : falha());
    const confere = (o, marca) => marca.every((v, i) => b[o + i] === v);
    const cadeia = o => ({ t: texto.decode(b.subarray(o + 1, o + 1 + b[o])), fim: o + 1 + b[o] });
    const procurar = (marca, de, ate) => {
      for (let i = b.indexOf(marca[0], de); i >= 0 && i < ate; i = b.indexOf(marca[0], i + 1)) if (confere(i, marca)) return i;
      return -1;
    };

    if (texto.decode(b.subarray(5, 10)) !== 'ASCTT') falha();

    const objetos = [];
    for (let s = procurar(MARCA, 0, b.length); s >= 0; s = procurar(MARCA, s + 12, b.length)) {
      if (b[s + 27] > 2 || b.subarray(s + 20, s + 27).some(x => x)) continue;
      const nome = cadeia(s + 28);
      const curto = cadeia(nome.fim);
      const hex = x => x.toString(16).padStart(2, '0');
      objetos.push({
        s, e: s + 28, nome: nome.t, curto: curto.t, depoisNome: nome.fim, depois: curto.fim,
        id: [...b.subarray(s + 12, s + 20)].reverse().map(hex).join('').toUpperCase(),
        cor: '#' + [...b.subarray(s - 3, s)].map(hex).join('').toUpperCase(),
      });
    }
    objetos.forEach((o, i) => { o.fim = objetos[i + 1]?.s ?? b.length; });

    // dias: primeira sequência de objetos "um dia só" numerados 0, 1, 2...
    const dias = [];
    for (const o of objetos) {
      if (I(o.e) === 1 && I(o.e + 4) === dias.length && dias.length < 7) {
        const [nome, curto] = NOMES_DIAS[dias.length];
        dias.push({ posicao: dias.length, nome, curto });
      } else if (dias.length) break;
    }

    // períodos: número, hora e minuto de início e de fim
    const periodos = [];
    const hora = (h, m) => `${h}:${String(m).padStart(2, '0')}`;
    for (const o of objetos) {
      if (o.e + 25 > o.fim) continue;
      const [n, h1, m1, h2, m2] = [I(o.e), I(o.e + 9), I(o.e + 13), I(o.e + 17), I(o.e + 21)];
      const valido = I(o.e + 4) === 0 && b[o.e + 8] === 0 && h1 >= 0 && h2 < 24 && m1 >= 0 && m1 < 60 && m2 >= 0 && m2 < 60 && h2 * 60 + m2 > h1 * 60 + m1;
      const segue = periodos.length ? n === periodos[periodos.length - 1].numero + 1 : n === 0 || n === 1;
      if (valido && segue) periodos.push({ numero: n, nome: String(n), inicio: hora(h1, m1), fim: hora(h2, m2) });
    }
    if (!dias.length || !periodos.length) falha();

    const turmasObj = objetos.filter(o => o.nome === 'CLASSTT');
    if (!turmasObj.length) falha();
    const iPrimeiraTurma = objetos.indexOf(turmasObj[0]);

    // turmas: nome, abreviatura e a lista dos seus grupos
    let totalGrupos = 0;
    const turmas = turmasObj.map(o => {
      const curto = cadeia(o.depois);
      let p = curto.fim + 5;
      const n = I(p);
      if (n < 0 || n > 200) falha();
      const grupos = Array.from({ length: n }, (_, i) => I(p + 4 + i * 4));
      totalGrupos += n;
      return { id: o.id, nome: o.curto, curto: curto.t, cor: o.cor, coordenador: '', indices: grupos };
    });

    const gruposObj = objetos.slice(iPrimeiraTurma - totalGrupos, iPrimeiraTurma);
    const grupos = {};
    gruposObj.forEach((g, i) => {
      const turma = turmas.find(t => t.indices.includes(i)) || falha();
      grupos[g.id] = { id: g.id, turma: turma.id, inteira: I(g.depoisNome) === 1, divisao: String(I(g.depoisNome + 4)) };
    });
    turmas.forEach(t => { delete t.indices; });

    // disciplinas e professores, na ordem do arquivo (é assim que as aulas apontam para eles)
    const antes = objetos.slice(0, iPrimeiraTurma - totalGrupos);
    const ehDisciplina = o => confere(o.depois, [0, 255, 255, 255, 255, 0, 0, 0, 0, 255, 255, 255, 255]);
    const listaDisciplinas = antes.filter(ehDisciplina);
    const listaProfessores = [];
    const professores = {};
    antes.filter(o => !ehDisciplina(o)).forEach(o => {
      const m = procurar(MARCA_TEMPO, o.depois, o.fim);
      if (m < 0) return;
      const tempoLivre = {};
      const base = m + MARCA_TEMPO.length;
      dias.forEach(d => periodos.forEach(p => {
        const v = I(base + (d.posicao * 32 + p.numero) * 4);
        if (v === 0) tempoLivre[`${d.posicao}-${p.numero}`] = 2; // inadequado
        else if (v === 2) tempoLivre[`${d.posicao}-${p.numero}`] = 1; // condicional (ainda não conferido)
      }));
      listaProfessores.push(o);
      professores[o.id] = { id: o.id, nome: o.nome, curto: o.curto, cor: o.cor, primeiro: '', sobrenome: o.nome, homem: false, email: '', telefone: '', tempoLivre };
    });
    const disciplinas = {};
    listaDisciplinas.forEach(o => { disciplinas[o.id] = { id: o.id, nome: o.nome, curto: o.curto, cor: o.cor }; });

    // aulas
    const listaAulas = [];
    for (const o of objetos.slice(objetos.indexOf(turmasObj[turmasObj.length - 1]) + 1)) {
      if (o.nome === '' && o.curto === '') listaAulas.push(o); else break;
    }
    if (!listaAulas.length && !listaDisciplinas.length) falha();
    const aulas = {};
    listaAulas.forEach(o => {
      const id = o.s + 12;
      let p = id + 54;
      const lista = (itens) => {
        const n = I(p);
        if (n < 0 || n > 100) falha();
        const r = Array.from({ length: n }, (_, i) => itens[I(p + 4 + i * 4)] || falha());
        p += 4 + n * 4;
        return r;
      };
      const gs = lista(gruposObj);
      const ps = lista(listaProfessores);
      const disciplina = listaDisciplinas[I(id + 50)] || falha();
      aulas[o.id] = {
        id: o.id, disciplina: disciplina.id, grupos: gs.map(g => g.id), turmas: [...new Set(gs.map(g => grupos[g.id].turma))],
        professores: ps.map(x => x.id), porSemana: I(id + 33), sala: '',
      };
    });

    // cartões: ficam depois da última aula; cada um tem duas marcas FFFFFFFF separadas por 25 bytes
    const cartoes = [];
    let lidos = 0;
    if (listaAulas.length) {
      const ultima = listaAulas[listaAulas.length - 1];
      const FFFF = [255, 255, 255, 255];
      const inicios = [];
      for (let i = procurar(FFFF, ultima.e, ultima.fim); i >= 0; i = procurar(FFFF, i + 1, ultima.fim)) {
        if (b[i - 1] === 255 || b[i + 4] === 255) continue;
        const temPar = confere(i + 25, FFFF);
        // o último cartão não tem a segunda marca; os não colocados só têm zeros
        const ultimoColocado = i + 24 <= b.length && I(i - 4) === 1 && I(i + 20) === 1 && I(i + 16) > 0 && I(i + 16) < 128;
        const naoColocado = b[i - 1] === 0 && b.subarray(i + 4, i + 25).every(x => !x);
        if (temPar || ultimoColocado || naoColocado) inicios.push(i);
        if (temPar) i += 25;
      }
      inicios.forEach(p => {
        const aula = I(p + 4);
        const colocado = aula > 0 && I(p - 4) === 1;
        const indice = colocado ? I(p - 8) : I(p - 5);
        const alvo = listaAulas[indice];
        if (!alvo) return;
        lidos++;
        const mascara = I(p + 16);
        if (colocado && mascara > 0) cartoes.push({ idAula: alvo.id, dia: Math.log2(mascara & -mascara), aula, bloqueado: b[p - 12] === 1 });
      });
    }

    const rotulo = codigo => {
      const m = [codigo.length, ...[...codigo].map(c => c.charCodeAt(0))];
      const i = procurar(m, 0, b.length);
      return i < 0 ? '' : cadeia(i + m.length).t;
    };
    const titulo = procurar([6, 0, 0, 0, 1, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0], 0, b.length);
    const escola = (titulo >= 0 && cadeia(titulo + 16).t.replace(/\0/g, '').trim()) || rotulo('#1166');

    const h = { escola, ano: rotulo('#1167'), dias, periodos, disciplinas, professores, turmas, salas: {}, grupos, aulas, cartoes, relacoes: [] };

    const previstos = Object.values(aulas).reduce((s, a) => s + a.porSemana, 0);
    const avisos = [];
    if (lidos !== previstos) avisos.push(`Foram lidos ${lidos} cartões, mas as aulas somam ${previstos}. Confira o horário.`);
    return { horario: h, avisos };
  }

  const api = { ler };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Roz = api;
})(typeof window !== 'undefined' ? window : globalThis);
