import { expect, test } from '@playwright/test';
import { setupAnalyzedSession } from './helpers';

/**
 * Fluxo 2 — protótipo vivo, 100% offline:
 * sessão analisada → wireframe v1 → chat offline renomeia uma tela (v2) →
 * comparação v2 × v1 → chat adiciona uma tela (v3) → proposta ao backlog →
 * revisão → história nova no backlog.
 *
 * O renome sozinho não gera proposta (não há história correspondente num
 * backlog vazio), por isso a proposta ao backlog usa a tela adicionada.
 */
test('protótipo vivo: chat renomeia tela, compara versões e propõe ao backlog', async ({
  page,
}) => {
  await setupAnalyzedSession(page);

  // Aba Protótipo da sala ao vivo.
  await page.getByRole('tab', { name: /Protótipo/ }).click();
  await expect(
    page.getByRole('button', { name: 'Atualizar wireframe (sem IA)' }),
  ).toBeVisible();

  // Gera a v1 do protótipo vivo (wireframe offline, sem IA).
  await page
    .getByRole('button', { name: 'Atualizar wireframe (sem IA)' })
    .click();
  await expect(page.getByText(/v1 · offline/).first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Tela 1: Gasto Quase Hora Paciente' }),
  ).toBeVisible();

  const chatInput = page.getByPlaceholder(/renomeie a tela/);
  await chatInput.scrollIntoViewIfNeeded();

  // Chat offline: renomear a primeira tela.
  await chatInput.fill(
    'renomeie a tela Gasto Quase Hora Paciente para Radar de abandono',
  );
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Aplicar alteração' }),
  ).toBeVisible();

  // Aplicar cria a v2 com a tela renomeada.
  await page.getByRole('button', { name: 'Aplicar alteração' }).click();
  await expect(page.getByText(/v2 · offline · chat/).first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Tela 1: Radar de abandono' }),
  ).toBeVisible();

  // Comparação lado a lado v2 × v1: o diff mostra o antes e o depois.
  await page.getByRole('button', { name: 'Comparar versões' }).click();
  const compare = page.getByRole('region', {
    name: 'Comparação de versões do protótipo',
  });
  await expect(compare).toBeVisible();
  await expect(compare.getByText('Radar de abandono').first()).toBeVisible();
  await expect(
    compare.getByText('Gasto Quase Hora Paciente').first(),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Voltar ao protótipo' }).click();
  await expect(
    page.getByRole('button', { name: 'Comparar versões' }),
  ).toBeVisible();

  // Chat offline: adicionar uma tela nova — é ela que gera proposta ao backlog.
  await chatInput.fill(
    'adiciona uma tela de Acompanhamento semanal antes de finalizar',
  );
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Aplicar alteração' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Aplicar alteração' }).click();
  await expect(page.getByText(/v3 · offline · chat/).first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Acompanhamento semanal/ }),
  ).toBeVisible();

  // Propor as mudanças ao backlog: cai na revisão do backlog.
  await page.getByRole('button', { name: /Propor ao backlog \(\d+\)/ }).click();
  await expect(page).toHaveURL(/#\/backlog/);
  const review = page.getByRole('region', { name: 'Revisão do backlog' });
  await expect(review).toBeVisible();
  await expect(
    review.getByText('Acompanhamento semanal').first(),
  ).toBeVisible();

  // Aceita a proposta e confirma que a história entrou no backlog. O épico
  // nasce recolhido quando a tela já estava montada, então expande antes.
  await page.getByRole('button', { name: 'Aceitar tudo' }).click();
  await page
    .getByRole('heading', { name: 'Story Map: Sessão de Discovery #1' })
    .click();
  // A tela virou a feature "Etapa 2: Acompanhamento semanal" e o backlog
  // passou a ter 1 história.
  await expect(
    page.getByRole('heading', { name: 'Etapa 2: Acompanhamento semanal' }),
  ).toBeVisible();
  await expect(page.getByText('1 história').first()).toBeVisible();
});
