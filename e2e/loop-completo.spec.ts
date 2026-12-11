import { expect, test } from '@playwright/test';
import {
  analyzeTranscript,
  createProject,
  addStakeholder,
  reviewAndApplyProposals,
  startSessionWithTranscript,
} from './helpers';

/**
 * Fluxo 1 — o loop completo do Discovery ao Done, 100% offline:
 * projeto → stakeholder → sessão → transcrição → análise → revisão guiada →
 * propostas → backlog com histórias.
 */
test('loop completo: entrevista vira histórias no backlog', async ({ page }) => {
  await createProject(page);
  await addStakeholder(page);
  await startSessionWithTranscript(page);

  // A análise offline encontra dores e monta o mapa mental.
  await analyzeTranscript(page);
  await expect(page.locator('text=/\\d+ dores/').first()).toBeVisible();

  // Encerra a reunião: a ata é gerada e a revisão guiada abre sozinha.
  await page.getByRole('button', { name: 'Encerrar reunião' }).click();
  await expect(
    page.getByRole('region', { name: 'Revisão guiada' }),
  ).toBeVisible();

  // Confirma dores/JTBDs, gera propostas, aceita e aplica no backlog.
  await reviewAndApplyProposals(page);

  // O backlog agora tem histórias geradas a partir da entrevista.
  await expect(page.getByText('4 histórias').first()).toBeVisible();
  await expect(
    page
      .getByRole('heading', {
        name: /Eu gasto quase uma hora por paciente/,
      })
      .first(),
  ).toBeVisible();
});
