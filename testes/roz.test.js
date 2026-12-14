// usa o arquivo do usuário na pasta do projeto, se existir
const fs = require('fs'), path = require('path'), assert = require('assert');
const Roz = require('../roz.js');
assert.throws(() => Roz.ler(new Uint8Array(100)), /formato/);
const arq = path.join(__dirname, '../../Horário Teste.roz');
if (fs.existsSync(arq)) {
  const { horario: h, avisos } = Roz.ler(fs.readFileSync(arq));
  assert.ok(h.cartoes.some(c => c.bloqueado));
  assert.deepStrictEqual([h.dias.length, h.periodos.length, h.turmas.length, Object.keys(h.professores).length, Object.keys(h.aulas).length, h.cartoes.length, avisos.length], [5, 6, 7, 24, 115, 206, 0]);
}
console.log('roz: todos os testes passaram');
