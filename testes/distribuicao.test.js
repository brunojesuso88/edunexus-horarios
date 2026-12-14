const assert = require('assert');
const { analisar, comProblema } = require('../distribuicao.js');

const dias = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'].map((nome, posicao) => ({ posicao, nome, curto: nome.slice(0, 3) }));
const periodos = [1, 2, 3, 4, 5, 6].map(numero => ({ numero, nome: String(numero) }));
const h = {
  dias, periodos, turmas: [], disciplinas: {},
  professores: {
    a: { id: 'a', nome: 'Ana', curto: 'A', tempoLivre: {} },
    b: { id: 'b', nome: 'Beto', curto: 'B', tempoLivre: {} },
    c: { id: 'c', nome: 'Caio', curto: 'C', tempoLivre: {} },
    d: { id: 'd', nome: 'Duda', curto: 'D', tempoLivre: {} },
  },
  aulas: { xa: { professores: ['a'] }, xb: { professores: ['b'] }, xc: { professores: ['c'] }, xd: { professores: ['d'] } },
  cartoes: [],
};
// todos os dias inadequados, menos os indicados
const soNosDias = (p, livres) => dias.forEach(d => { if (!livres.includes(d.posicao)) periodos.forEach(q => { h.professores[p].tempoLivre[`${d.posicao}-${q.numero}`] = 2; }); });
const poe = (aula, dia, ...horas) => horas.forEach(n => h.cartoes.push({ idAula: aula, dia, aula: n }));

soNosDias('a', [0]); poe('xa', 0, 1, 2, 3, 4, 5, 6); // tudo num dia que é o único possível: nenhum aviso
soNosDias('b', [1, 2]); poe('xb', 1, 1, 4); poe('xb', 2, 2); // 2 janelas na terça e aula isolada na quarta
soNosDias('c', [0, 1, 2]); poe('xc', 0, 1, 2, 3, 4, 5); poe('xc', 1, 1, 2); // sobrecarga, quarta sem uso
// Duda: 5 janelas na semana passa do limite
poe('xd', 0, 1, 6); poe('xd', 3, 1, 3);

const r = Object.fromEntries(analisar(h).map(x => [x.id, x]));
assert.deepStrictEqual(r.a.avisos, []);
assert.deepStrictEqual(r.b.avisos.map(a => a.texto), ['2 janelas na Terça', 'vem só para 1 aula na Quarta']);
assert.deepStrictEqual(r.c.avisos.map(a => [a.criterio, a.gravidade]), [['sobrecarga', 'media'], ['semUso', 'info']]);
assert.strictEqual(r.d.totalJanelas, 5);
assert.ok(r.d.avisos.filter(a => a.criterio === 'janelas').every(a => a.gravidade === 'alta'));
assert.strictEqual(analisar(h)[0].id, 'd'); // o mais grave primeiro
assert.deepStrictEqual(comProblema(analisar(h)).map(x => x.id).sort(), ['b', 'c', 'd']);
// disponibilidade: Ana só segunda, Beto terça e quarta, Caio seg-qua, Duda todos
const disp = require('../distribuicao.js').disponibilidade(h);
assert.deepStrictEqual(disp.dias.map(d => d.total), [3, 3, 3, 1, 1]);
assert.deepStrictEqual(disp.dias.map(d => d.nivel), ['muito', 'muito', 'muito', 'pouco', 'pouco']);
const { nivel } = require('../distribuicao.js');
assert.deepStrictEqual([8, 9, 10].map(n => nivel(n, 8, 10)), ['pouco', 'medio', 'muito']);
assert.strictEqual(nivel(5, 5, 5), 'medio');
console.log('distribuição: todos os testes passaram');
