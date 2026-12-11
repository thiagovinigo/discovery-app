/** Formata valores em reais (R$), sem casas decimais. Uso interno do E13 (readout e ponte com o backlog). */
export const brl = (value: number): string =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
