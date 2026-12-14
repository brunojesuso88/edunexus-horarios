# Edunexus - Horários

Programa para montar horários escolares no navegador. Funciona sem instalação e sem servidor: os dados ficam só no computador de quem usa.

**Abrir online:** https://brunojesuso88.github.io/Edunexus-Horarios/

Para usar sem internet, baixe os arquivos e abra `index.html` com dois cliques.

## O que ele faz
- Cadastros de disciplinas, turmas, salas e professores, com tempo livre e restrições.
- Montagem automática do horário (**Criar novo**) e melhoria do horário atual (**Otimizar**).
- **Verificação** das condições quebradas.
- Arrastar e soltar cartões na grade.
- **Distribuição**: janelas, aulas isoladas, dias sobrecarregados e professores disponíveis por dia.
- **Assistente**: sugere trocas testadas que resolvem pendências sem piorar o resto, e gera um relatório para colar numa conversa com o Claude.
- Abre arquivos `.roz` (somente leitura), exportações XML e arquivos `.json` do próprio programa.

## Testes
Com o Node.js instalado:

```
for f in testes/*.js; do node $f; done
```

Alguns testes usam um horário de exemplo (`Horário Teste.roz`) que não faz parte do repositório; sem ele, esses testes são pulados.
