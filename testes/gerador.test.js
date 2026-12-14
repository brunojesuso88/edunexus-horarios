const assert = require('assert');
const Gerador = require('../gerador.js');
const Regras = require('../regras.js');

// duas turmas, dois professores, 2 dias de 3 aulas
function base() {
  const aula = (id, turma, prof, n) => ({ id, disciplina: 'd' + prof, turmas: [turma], grupos: [], professores: [prof], porSemana: n, sala: '' });
  return {
    dias: [{ posicao: 0 }, { posicao: 1 }], periodos: [{ numero: 1 }, { numero: 2 }, { numero: 3 }],
    disciplinas: { dp: {}, dq: {} }, professores: { p: {}, q: {} }, turmas: [{ id: 'A' }, { id: 'B' }], salas: {}, grupos: {}, relacoes: [],
    aulas: { 1: aula('1', 'A', 'p', 3), 2: aula('2', 'A', 'q', 3), 3: aula('3', 'B', 'p', 3), 4: aula('4', 'B', 'q', 3) },
    cartoes: [],
  };
}
function gerar(h) {
  const g = Gerador.criar(h, { limite: 2000 });
  while (!g.passo(100).terminado);
  return g.resultado();
}
const semChoques = (h, r) => r.cartoes.forEach(c => assert.strictEqual(Regras.conflitos({ ...h, cartoes: r.cartoes }, c.idAula, c.dia, c.aula).length, 1));

let h = base();
let r = gerar(h);
assert.strictEqual(r.naoColocados, 0);
assert.strictEqual(r.cartoes.length, 12);
semChoques(h, r);

// tempo livre inadequado é respeitado e cartão bloqueado não sai do lugar
h = base();
h.professores.p.tempoLivre = { '0-1': 2 };
h.cartoes = [{ idAula: '2', dia: 0, aula: 1, bloqueado: true }];
r = gerar(h);
semChoques(h, r);
assert.ok(r.cartoes.some(c => c.bloqueado && c.idAula === '2' && c.dia === 0 && c.aula === 1));
assert.ok(!r.cartoes.some(c => ['1', '3'].includes(c.idAula) && c.dia === 0 && c.aula === 1));

// sem horário possível: os cartões ficam de fora
h = base();
h.professores.p.tempoLivre = Object.fromEntries(['0-1', '0-2', '0-3', '1-1', '1-2', '1-3'].map(k => [k, 2]));
r = gerar(h);
assert.strictEqual(r.naoColocados, 6);
semChoques(h, r);

console.log('gerador: todos os testes passaram');

// verificação: lista o que o horário atual quebra
h = base();
h.professores.p.tempoLivre = { '0-1': 2 };
h.cartoes = [{ idAula: '1', dia: 0, aula: 1, bloqueado: false }, { idAula: '3', dia: 0, aula: 1, bloqueado: false }];
const regras = Gerador.verificar(h).map(x => x.regra);
assert.ok(regras.includes('Posição proibida no tempo-livre'));
assert.ok(regras.includes('Dois cartões na mesma posição'));
assert.strictEqual(h.cartoes[0].bloqueado, false);
console.log('verificação: todos os testes passaram');

// Otimizar: parte do horário atual e nunca devolve um resultado pior
{
  global.Regras = Regras;
  const h = base();
  const primeiro = gerar(h);
  const custo = cs => Gerador.verificar({ ...h, cartoes: cs }).length;
  const g = Gerador.criar({ ...h, cartoes: primeiro.cartoes }, { limite: 1000, partida: true });
  while (!g.passo(100).terminado);
  const r2 = g.resultado();
  assert.strictEqual(r2.naoColocados, 0);
  assert.ok(custo(r2.cartoes) <= custo(primeiro.cartoes));
  semChoques(h, r2);
  console.log('otimizar: todos os testes passaram');
}

// Otimizar > só adicionar: coloca o que falta
{
  const h = base();
  const r = gerar(h);
  const parcial = r.cartoes.slice(2);
  const g = Gerador.criar({ ...h, cartoes: parcial }, { limite: 1000, partida: true, soEncaixar: true });
  while (!g.passo(100).terminado);
  const r2 = g.resultado();
  assert.strictEqual(r2.naoColocados, 0);
  semChoques(h, r2);
  console.log('só adicionar: todos os testes passaram');
}
