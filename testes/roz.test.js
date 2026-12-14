// usa o arquivo do usuário na pasta do projeto, se existir
const fs = require('fs'), path = require('path'), assert = require('assert');
const Roz = require('../roz.js');
assert.throws(() => Roz.ler(new Uint8Array(100)), /formato/);
const arq = path.join(__dirname, '../../Horário Teste.roz');
if (fs.existsSync(arq)) {
  const { horario: h, avisos } = Roz.ler(fs.readFileSync(arq));
  assert.ok(h.cartoes.some(c => c.bloqueado));
  assert.deepStrictEqual([h.dias.length, h.periodos.length, h.turmas.length, Object.keys(h.professores).length, Object.keys(h.aulas).length, h.cartoes.length, avisos.length], [5, 6, 7, 24, 115, 206, 0]);

  // um professor com 00 no byte que costuma ser 02 (caso do horário CETRG Brejinho Noite)
  const copia = new Uint8Array(fs.readFileSync(arq));
  const marca = Buffer.from([2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 1, 0]);
  const nome = Buffer.from(Object.values(h.professores)[0].nome, 'latin1');
  let s = -1;
  for (let i = Buffer.from(copia).indexOf(marca); i >= 0; i = Buffer.from(copia).indexOf(marca, i + 1)) {
    if (Buffer.from(copia.subarray(i + 29, i + 29 + nome.length)).equals(nome)) { s = i; break; }
  }
  assert.ok(s > 0 && copia[s + 27] === 2);
  copia[s + 27] = 0;
  const outro = Roz.ler(copia).horario;
  assert.strictEqual(Object.keys(outro.professores).length, 24);
  assert.strictEqual(outro.cartoes.length, 206);
}
console.log('roz: todos os testes passaram');
