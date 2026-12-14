// Executar: node testes/modelo.test.js
const assert = require('assert');
const M = require('../modelo.js');

const novo = () => M.completar({
  turmas: [{ id: 't1' }, { id: 't2' }], professores: { p1: {}, p2: {} }, disciplinas: { d1: {} },
  grupos: { g1: { id: 'g1', turma: 't1', inteira: true, divisao: '0' } },
  aulas: {
    a: { id: 'a', disciplina: 'd1', turmas: ['t1'], grupos: ['g1'], professores: ['p1'], porSemana: 3 },
    b: { id: 'b', disciplina: 'd1', turmas: ['t2'], grupos: [], professores: ['p2'], porSemana: 1 },
  },
  cartoes: [
    { idAula: 'a', dia: 0, aula: 1, bloqueado: false },
    { idAula: 'a', dia: 0, aula: 2, bloqueado: true },
    { idAula: 'b', dia: 0, aula: 1, bloqueado: false },
  ],
});

let h = novo();
M.removerProfessor(h, 'p1');
assert.deepStrictEqual(Object.keys(h.aulas), ['b']);
assert.strictEqual(h.cartoes.length, 1);

h = novo();
M.removerTurma(h, 't2');
assert.deepStrictEqual(Object.keys(h.aulas), ['a']);
assert.strictEqual(h.turmas.length, 1);

h = novo();
M.salvarAula(h, { id: 'a', disciplina: 'd1', turmas: ['t1'], professores: ['p1'], porSemana: 1 });
const restantes = h.cartoes.filter(c => c.idAula === 'a');
assert.strictEqual(restantes.length, 1, 'tira cartões a mais');
assert.strictEqual(restantes[0].bloqueado, true, 'mantém o bloqueado');

h = novo();
M.salvarAula(h, { id: 'c', disciplina: 'd1', turmas: ['t2'], professores: ['p1'], porSemana: 2 });
assert.strictEqual(h.aulas.c.grupos.length, 1, 'cria o grupo da turma inteira');
console.log('modelo: todos os testes passaram');

// horário novo e mudança do tamanho da grade
{
  const n = require('../modelo.js').novoHorario(2026);
  require('assert').deepStrictEqual([n.ano, n.periodos.length, n.dias.length, n.periodos[0].fim], ['2026/2027', 7, 5, '8:45']);
  n.cartoes = [{ idAula: 'x', dia: 0, aula: 7, bloqueado: false }, { idAula: 'x', dia: 4, aula: 1, bloqueado: false }, { idAula: 'x', dia: 1, aula: 2, bloqueado: false }];
  require('../modelo.js').ajustarGrade(n, 6, 4);
  require('assert').deepStrictEqual(n.cartoes.map(c => c.aula), [2]);
  console.log('horário novo: todos os testes passaram');
}
