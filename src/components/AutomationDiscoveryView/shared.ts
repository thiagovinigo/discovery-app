/** Formatação em reais e guia de calibração de notas 1–5 — compartilhados pelas abas do E13. */
export const brl = (v: number): string =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

export const SCORE_SCALES_GUIDE: { title: string; items: string[] }[] = [
  {
    title: 'Impacto (40% do score)',
    items: [
      '1 = menos de 10 h/mês liberadas, dor baixa',
      '2 = 10 a 25 h/mês ou melhoria local',
      '3 = 25 a 60 h/mês ou redução visível de retrabalho',
      '4 = 60 a 120 h/mês ou impacto direto em indicador da área',
      '5 = mais de 120 h/mês ou impacto direto em receita, margem, perda ou risco crítico'
    ]
  },
  {
    title: 'Esforço (25%, invertido: menor é melhor)',
    items: [
      '1 = até 1 semana; 1 sistema ou planilha; regra pronta',
      '2 = 1 a 2 semanas; integração simples; pouca mudança de rotina',
      '3 = 3 a 4 semanas; 2 sistemas; exige validação e treino',
      '4 = 1 a 2 meses; múltiplos sistemas ou TI externa',
      '5 = mais de 2 meses; mudança profunda de sistema ou processo'
    ]
  },
  {
    title: 'Risco (15%, invertido: menor é melhor)',
    items: [
      '1 = interno, reversível, sem dado pessoal nem dinheiro',
      '2 = erro fácil de detectar antes de sair para fora',
      '3 = afeta operação interna se falhar, mas há revisão humana',
      '4 = envolve cliente, fornecedor, preço ou dado pessoal',
      '5 = risco fiscal, jurídico, financeiro alto ou imagem da marca'
    ]
  },
  {
    title: 'Dados prontos (20% do score)',
    items: [
      '1 = dado em papel, áudio ou conversa sem registro',
      '2 = PDF, imagem ou WhatsApp sem padrão',
      '3 = planilhas com padrão razoável',
      '4 = sistema com exportação ou relatório confiável',
      '5 = sistema com API ou banco acessível e dado limpo'
    ]
  }
];
