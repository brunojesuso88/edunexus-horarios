// Ícones próprios do programa (SVG 32x32). Cada botão usa o ícone com o mesmo nome.
(function () {
  const svg = corpo => `<svg viewBox="0 0 32 32" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">${corpo}</svg>`;
  const p = (d, fill = 'none', stroke = '#33475f', w = 1.6) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const r = (x, y, w, h, fill, stroke = '#33475f', rx = 1.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`;
  const c = (x, y, raio, fill, stroke = '#33475f') => `<circle cx="${x}" cy="${y}" r="${raio}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`;

  const folha = p('M7 3h13l6 6v20H7z', '#fff') + p('M20 3v6h6', '#cfe0f5');
  const pessoa = (x, y, cor) => c(x, y, 4.5, '#f4c9a0') + p(`M${x - 8} ${y + 15}c0-6 3.500-9 8-9s8 3 8 9z`, cor);
  const grade = r(4, 6, 24, 21, '#fff') + r(4, 6, 24, 6, '#3f7fd0') + p('M4 19h24M12 12v15M20 12v15', 'none', '#8aa0bd', 1.2);
  const lupa = c(21, 21, 6, '#d9efff') + p('M25.500 25.500L30 30', 'none', '#7a5230', 3);
  const selo = (cor, desenho) => c(23, 23, 7.500, cor, '#fff') + p(desenho, 'none', '#fff', 2.2);
  const cadeado = aberto => r(7, 14, 18, 15, '#f2b632') + p(aberto ? 'M11 14V9a5 5 0 0 1 10-1' : 'M11 14V9a5 5 0 0 1 10 0v5', 'none', '#6b7a8c', 3) + c(16, 21, 2.200, '#33475f');
  const volta = p('M11 8L4 14l7 6', 'none', '#2f6fc4', 3) + p('M5 14h14a8 8 0 0 1 0 14h-6', 'none', '#2f6fc4', 3);
  const relogio = c(16, 16, 12, '#fff') + p('M16 9v7l5 3', 'none', '#2f6fc4', 2.4);
  const ajustes = p('M5 9h22M5 16h22M5 23h22', 'none', '#6b7a8c', 2) + c(12, 9, 3, '#f2b632') + c(21, 16, 3, '#3f7fd0') + c(10, 23, 3, '#3aa757');
  const barras = r(5, 17, 5, 11, '#3f7fd0') + r(13.500, 9, 5, 19, '#3aa757') + r(22, 4, 5, 24, '#e2702f');

  const ICONES = {
    'Novo': folha + selo('#3aa757', 'M23 19.500v7M19.500 23h7'),
    'Abrir': p('M3 8h9l3 3h12v5H3z', '#e0a52f') + p('M3 27l4-13h24l-4 13z', '#f8d26a'),
    'Salvar': p('M4 4h20l4 4v20H4z', '#3f7fd0') + r(9, 4, 13, 8, '#dbe8f7') + r(8, 17, 16, 11, '#fff'),
    'Imprimir': r(9, 3, 14, 9, '#fff') + r(3, 11, 26, 12, '#8d9bb0') + r(9, 19, 14, 10, '#fff') + c(24.500, 15, 1.300, '#3aa757', '#3aa757'),
    'Visualizar impressão': folha + lupa,
    'Disciplinas': p('M6 5h18a2 2 0 0 1 2 2v20H9a3 3 0 0 1-3-3z', '#3f7fd0') + p('M6 24a3 3 0 0 1 3-3h17', '#fff') + p('M11 10h10M11 14h7', 'none', '#fff', 1.8),
    'Turmas': pessoa(9, 9, '#e2702f') + pessoa(23, 9, '#3aa757') + pessoa(16, 13, '#3f7fd0'),
    'Salas': p('M3 29h26', 'none') + r(8, 3, 16, 26, '#c0703f') + r(11, 6, 10, 9, '#e8b48a') + c(20.500, 19, 1.500, '#ffe08a'),
    'Professores': pessoa(16, 10, '#33475f') + p('M16 19l-2 3 2 6 2-6z', '#d9413a', '#d9413a'),
    'Seminários': r(3, 4, 26, 17, '#2f6e54') + p('M9 10h14M9 14h9', 'none', '#fff', 1.8) + p('M11 28l3-7M21 28l-3-7', 'none', '#7a5230', 2),
    'Relações': p('M9 9l14 4M9 9l5 15M23 13l-9 11', 'none', '#6b7a8c', 2) + c(9, 9, 5, '#e2702f') + c(23, 13, 5, '#3f7fd0') + c(14, 24, 5, '#3aa757'),
    'Teste': p('M12 3h8M13 3v9L5 26a2 2 0 0 0 2 3h18a2 2 0 0 0 2-3l-8-14V3', '#fff') + p('M9 20h14l4 7H5z', '#8ed06c', '#3aa757'),
    'Criar novo': grade + selo('#2f6fc4', 'M20 19.500l7 3.500-7 3.500z'),
    'Verificação': grade + selo('#3aa757', 'M19.500 23l2.500 2.500 5-5'),
    'Escola': p('M2 13L16 4l14 9z', '#d9413a') + r(5, 13, 22, 16, '#f6e3b4') + r(13, 20, 6, 9, '#7a5230') + r(7.500, 17, 4, 4, '#9fd0f5') + r(20.500, 17, 4, 4, '#9fd0f5'),
    'Desfazer': volta,
    'Refazer': `<g transform="matrix(-1 0 0 1 32 0)">${volta}</g>`,
    'Remover horário': grade + selo('#d9413a', 'M20 20l6 6M26 20l-6 6'),
    'Fechar': folha + selo('#d9413a', 'M20 20l6 6M26 20l-6 6'),
    'Importar': folha + selo('#2f6fc4', 'M23 19v7M20 23l3 3 3-3'),
    'Exportar': folha + selo('#2f6fc4', 'M23 27v-7M20 23l3-3 3 3'),
    'Comparar': r(3, 5, 11, 22, '#fff') + r(18, 5, 11, 22, '#fff') + p('M6 11h5M6 16h5M21 11h5M21 21h5', 'none', '#2f6fc4', 1.8),
    'Lista de restrições': folha + p('M11 14l2 2 3-4M19 15h3M11 22l2 2 3-4M19 23h3', 'none', '#2f6fc4', 1.8),
    'Alterar': p('M5 27l2-7L21 6l5 5-14 14z', '#f8d26a') + p('M18 9l5 5', 'none'),
    'Definir': ajustes,
    'Parâmetros': ajustes,
    'Aumentar': c(13, 13, 9, '#d9efff') + p('M20 20l8 8', 'none', '#7a5230', 3.500) + p('M13 9v8M9 13h8', 'none', '#2f6fc4', 2),
    'Semana': grade,
    'Mostrar tabulações': r(3, 9, 26, 19, '#fff') + r(3, 4, 9, 6, '#3f7fd0') + r(13, 5, 9, 5, '#cfe0f5'),
    'Horários relacionados': r(3, 4, 18, 16, '#cfe0f5') + r(11, 12, 18, 16, '#fff') + p('M11 18h18M20 12v16', 'none', '#8aa0bd', 1.2),
    'Otimizar': p('M18 2L6 18h8l-2 12 14-18h-9z', '#ffd34d', '#c8930c'),
    'Analisar': barras + lupa,
    'Advisor': c(16, 12, 9, '#ffe680', '#c8930c') + r(12, 21, 8, 4, '#8d9bb0') + p('M13 28h6', 'none'),
    'Estatísticas': barras,
    'Designar salas': r(5, 3, 14, 26, '#c0703f') + c(15.500, 17, 1.300, '#ffe08a') + selo('#2f6fc4', 'M19 23h8M24 20l3 3-3 3'),
    'Distribuição': r(3, 5, 26, 23, '#fff') + r(3, 5, 26, 6, '#3f7fd0') + r(7, 20, 3, 5, '#3aa757', '#3aa757', 0.5) + r(12.500, 14, 3, 11, '#e2702f', '#e2702f', 0.5) + r(18, 18, 3, 7, '#3aa757', '#3aa757', 0.5) + r(23.500, 15, 3, 10, '#3aa757', '#3aa757', 0.5),
    'Assistente': p('M5 6h22a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H13l-6 5v-5H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z', '#e8f1ff', '#3f7fd0') + p('M16 9a4 4 0 0 0-2.5 7.1V18h5v-1.9A4 4 0 0 0 16 9z', '#ffd34d', '#c8930c'),
    'Bloquear': cadeado(false),
    'Desbloquear': cadeado(true),
    'Relógio': relogio,
  };

  window.Icones = nome => (ICONES[nome] ? svg(ICONES[nome]) : svg(relogio));
})();
