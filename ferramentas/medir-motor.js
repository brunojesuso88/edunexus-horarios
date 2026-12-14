// Mede o motor de geração: várias tentativas com sorteio fixo, para comparar versões.
// Uso: node ferramentas/medir-motor.js <arquivo.roz> [tentativas] [segundos]
const fs = require('fs');
global.Regras = require('../regras.js');
const Roz = require('../roz.js'), Gerador = require('../gerador.js'), Dist = require('../distribuicao.js');

const [arquivo, tentativas = 5, segundos = 15] = process.argv.slice(2);
const h0 = Roz.ler(fs.readFileSync(arquivo)).horario;
const total = Object.values(h0.aulas).reduce((s, a) => s + a.porSemana, 0);

function sorteioFixo(semente) { // mulberry32
  return () => {
    semente = (semente + 0x6D2B79F5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function medir(h) {
  const l = Dist.analisar(h), conta = c => l.reduce((s, x) => s + x.avisos.filter(a => a.criterio === c).length, 0);
  return { colocadas: h.cartoes.length, verificacao: Gerador.verificar(h).length, janelas: l.reduce((s, x) => s + x.totalJanelas, 0), isoladas: conta('isolada'), sobrecarga: conta('sobrecarga') };
}
const linhas = [{ quem: 'original', ...medir(h0) }];
for (let k = 1; k <= tentativas; k++) {
  const g = Gerador.criar(h0, { limite: segundos * 1000, sorteio: sorteioFixo(k) });
  let e; do e = g.passo(500); while (!e.terminado);
  linhas.push({ quem: 'nosso #' + k, ...medir({ ...h0, cartoes: g.resultado().cartoes }), segundos: e.segundos });
}
const media = {};
['colocadas', 'verificacao', 'janelas', 'isoladas', 'sobrecarga'].forEach(c => { media[c] = +(linhas.slice(1).reduce((s, x) => s + x[c], 0) / tentativas).toFixed(1); });
linhas.push({ quem: 'média nosso', ...media });
console.log(`${arquivo} — ${total} aulas`);
console.table(linhas);
