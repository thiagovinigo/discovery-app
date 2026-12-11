import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import {
  PROJECT_NAME,
  STAKEHOLDER_NAME,
  createProject,
  addStakeholder,
  analyzeTranscript,
  reviewAndApplyProposals,
  startSessionWithTranscript,
} from './helpers';

/**
 * Fluxo 3 — exports, 100% offline:
 * loop completo até o backlog → baixa PRD.md e SPEC.md → baixa o backup JSON
 * do projeto → verifica que os conteúdos carregam os dados do projeto criado.
 */
test('exports: PRD, SPEC e backup JSON contêm os dados do projeto', async ({
  page,
}) => {
  await createProject(page);
  await addStakeholder(page);
  await startSessionWithTranscript(page);
  await analyzeTranscript(page);

  // Leva a entrevista até o backlog, para o PRD/SPEC terem histórias.
  await page.getByRole('button', { name: 'Encerrar reunião' }).click();
  await reviewAndApplyProposals(page);
  await expect(page.getByText(/histórias/i).first()).toBeVisible();

  // PRD Vivo & SPEC.md: baixa os dois documentos gerados.
  await page
    .getByRole('button', { name: 'PRD Vivo & SPEC.md (IA)', exact: true })
    .click();
  await expect(page).toHaveURL(/#\/documentation/);

  const prdDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar PRD.md' }).click();
  const prdDownload = await prdDownloadPromise;
  expect(prdDownload.suggestedFilename()).toBe('PRD.md');
  const prdPath = await prdDownload.path();
  const prd = fs.readFileSync(prdPath!, 'utf-8');
  expect(prd).toContain(PROJECT_NAME);
  // Dores da entrevista chegam ao PRD (o PRD não lista stakeholders por nome).
  expect(prd).toContain('Eu gasto quase uma hora por paciente');
  expect(prd).toMatch(/cardápio|paciente/i);

  await page
    .getByRole('button', { name: 'SPEC.md (Para IA)', exact: true })
    .click();
  const specDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar SPEC.md' }).click();
  const specDownload = await specDownloadPromise;
  expect(specDownload.suggestedFilename()).toBe('SPEC.md');
  const specPath = await specDownload.path();
  const spec = fs.readFileSync(specPath!, 'utf-8');
  expect(spec).toContain(PROJECT_NAME);
  expect(spec).toContain('Eu gasto quase uma hora por paciente');
  expect(spec).toMatch(/cardápio|paciente/i);

  // Backup JSON do projeto, no Hub (painel de armazenamento local).
  await page
    .getByRole('button', { name: 'Hub do Projeto (Visão)', exact: true })
    .click();
  const backupDownloadPromise = page.waitForEvent('download');
  await page
    .getByRole('button', { name: 'Exportar backup agora' })
    .first()
    .click();
  const backupDownload = await backupDownloadPromise;
  expect(backupDownload.suggestedFilename()).toMatch(
    /^discovery-done-backup-.*\.json$/,
  );
  const backupPath = await backupDownload.path();
  const backup = JSON.parse(fs.readFileSync(backupPath!, 'utf-8'));
  const backupText = JSON.stringify(backup);
  expect(backupText).toContain(PROJECT_NAME);
  expect(backupText).toContain(STAKEHOLDER_NAME);
  // A transcrição importada está no backup.
  expect(backupText).toMatch(/Camila|paciente/i);
  // O backup não vaza chave de API.
  expect(backupText).not.toMatch(/sk-[A-Za-z0-9]/);
});
