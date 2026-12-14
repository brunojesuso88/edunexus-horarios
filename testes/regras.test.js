// Executar: node testes/regras.test.js
const assert = require('assert');
const R = require('../regras.js');

const aula = (id, turma, prof, porSemana = 2) =>
  ({ id, turmas: [turma], professores: [prof], grupos: [], porSemana });
const h = {
  grupos: {},
  aulas: { mat1: aula('mat1', 't1', 'p1'), mat2: aula('mat2', 't2', 'p1'), por1: aula('por1', 't1', 'p2') },
  cartoes: [{ idAula: 'mat2', dia: 0, aula: 0 }, { idAula: 'por1', dia: 0, aula: 1 }],
};

assert.strictEqual(R.situacao(h, 'mat1', 0, 0), 'vermelho', 'professor em outra turma');
assert.strictEqual(R.situacao(h, 'mat1', 0, 1), 'cinza', 'turma ocupada por outro professor');
assert.strictEqual(R.situacao(h, 'mat1', 0, 2), 'verde', 'livre');
assert.strictEqual(R.situacao(h, 'mat1', 0, 1, { dia: 0, aula: 3 }), 'verde', 'troca possível com a origem');
assert.strictEqual(R.conflitos(h, 'mat1', 0, 0).length, 1);
assert.deepStrictEqual(R.naoColocadas(h), { mat1: 2, mat2: 1, por1: 1 });
console.log('regras: todos os testes passaram');
