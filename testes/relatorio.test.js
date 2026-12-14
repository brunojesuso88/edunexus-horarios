const assert = require('assert');
const fs = require('fs');
global.Regras = require('../regras.js');
const Roz = require('../roz.js'), Gerador = require('../gerador.js'), Distribuicao = require('../distribuicao.js'), Relatorio = require('../relatorio.js');

const arquivo = __dirname + '/../../Horário Teste.roz';
if (!fs.existsSync(arquivo)) { console.log('pulado: Horário Teste.roz não está na pasta de cima'); process.exit(0); }
const h = Roz.ler(fs.readFileSync(arquivo)).horario;
const texto = Relatorio.gerar(h, { Gerador, Distribuicao });
assert.ok(texto.includes('## Pendências'));
assert.ok(texto.includes('### Aulas não colocadas'));
assert.strictEqual((texto.match(/^### /gm) || []).length, h.turmas.length + 4);
assert.ok(!texto.includes('undefined') && !texto.includes('NaN'));
console.log('relatório: todos os testes passaram (' + texto.length + ' caracteres)');
