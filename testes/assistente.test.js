// Toda sugestão do assistente: sem choque, sem posição proibida e sem aumentar as condições quebradas
const assert = require('assert');
const fs = require('fs');
global.Regras = require('../regras.js');
const Roz = require('../roz.js'), Gerador = require('../gerador.js'), Distribuicao = require('../distribuicao.js');

const arquivo = __dirname + '/../../Horário Teste.roz';
if (!fs.existsSync(arquivo)) { console.log('pulado: Horário Teste.roz não está na pasta de cima'); process.exit(0); }
const h = Roz.ler(fs.readFileSync(arquivo)).horario;
const problemas = [];
Distribuicao.analisar(h).forEach(r => r.avisos.filter(a => a.criterio === 'janelas' || a.criterio === 'isolada')
  .forEach(a => problemas.push({ tipo: 'professor', id: r.id, criterio: a.criterio === 'janelas' ? 'janelas' : 'isoladas' })));
Gerador.verificar(h).forEach(x => problemas.push({ tipo: 'condicao', aulas: x.aulas }));
const antes = Gerador.verificar(h).length;
const res = Gerador.sugestoes(h, problemas);
let n = 0;
res.forEach(p => p.sugestoes.forEach(s => {
  n++;
  const v = Gerador.verificar({ ...h, cartoes: s.cartoes });
  assert.ok(v.length <= antes, 'aumentou as condições quebradas');
  assert.ok(!v.some(x => /mesma posição|proibida/.test(x.regra)), 'criou choque');
  assert.strictEqual(s.cartoes.filter(c => c.bloqueado).length, h.cartoes.filter(c => c.bloqueado).length);
  s.cartoes.filter(c => c.bloqueado).forEach(c => assert.ok(h.cartoes.some(x => x.bloqueado && x.idAula === c.idAula && x.dia === c.dia && x.aula === c.aula)));
  if (p.tipo === 'professor') {
    const depois = Distribuicao.analisar({ ...h, cartoes: s.cartoes }).find(r => r.id === p.id);
    const conta = l => p.criterio === 'janelas' ? l.totalJanelas : l.avisos.filter(a => a.criterio === 'isolada').length;
    assert.ok(conta(depois) < conta(Distribuicao.analisar(h).find(r => r.id === p.id)), 'não resolveu');
  }
}));
assert.ok(n > 10);
console.log(`assistente: todos os testes passaram (${n} sugestões conferidas)`);
