import path from 'node:path';
import { expect, type Page } from '@playwright/test';

/** Transcrição de entrevista em pt-BR usada pelos fluxos E2E. */
export const TRANSCRIPT_PATH = path.resolve(
  import.meta.dirname,
  'fixtures/transcricao-demo.txt',
);

export const PROJECT_NAME = 'Nutrivvo E2E';
export const PROJECT_PROBLEM =
  'Entender por que pacientes abandonam o plano alimentar';
export const STAKEHOLDER_NAME = 'Camila Souza';

/**
 * Cria um projeto novo a partir do portal (estado vazio) e aguarda o Hub abrir.
 * Cada teste do Playwright roda num contexto de navegador novo, então o portal
 * sempre começa sem projetos.
 */
export async function createProject(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Novo Projeto' }).first().click();
  await page.getByPlaceholder(/Checkout One-Click/).fill(PROJECT_NAME);
  await page.getByPlaceholder(/Entender gargalos/).fill(PROJECT_PROBLEM);
  await page.getByRole('button', { name: 'Criar e Iniciar Jornada' }).click();
  await expect(
    page.getByRole('heading', { name: PROJECT_NAME }).first(),
  ).toBeVisible();
}

/** Cadastra um stakeholder (usuário entrevistado) no projeto ativo. */
export async function addStakeholder(page: Page): Promise<void> {
  await page
    .getByRole('button', { name: 'Stakeholders', exact: true })
    .click();
  await page.getByLabel('Nome').fill(STAKEHOLDER_NAME);
  await page.getByLabel('Organização').fill('Clínica NutriVida');
  await page.getByLabel('Cargo').fill('Nutricionista');
  await page.getByRole('button', { name: 'Adicionar stakeholder' }).click();
  await expect(page.getByText(STAKEHOLDER_NAME).first()).toBeVisible();
}

/**
 * Abre a sala ao vivo, cria a primeira sessão e importa a transcrição de
 * exemplo pelo seletor de arquivo (sem gravar microfone e sem Whisper).
 */
export async function startSessionWithTranscript(page: Page): Promise<void> {
  await page
    .getByRole('button', { name: 'Gravação & Sala ao Vivo', exact: true })
    .click();
  await page.getByRole('button', { name: 'Iniciar primeira sessão' }).click();
  await expect(
    page.getByRole('button', { name: /Importar Arquivo/ }),
  ).toBeVisible();

  const chooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Importar Arquivo/ }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles(TRANSCRIPT_PATH);

  // 22 falas no arquivo de exemplo.
  await expect(page.locator('text=22 falas').first()).toBeVisible();
}

/**
 * Roda a análise offline (sem chave de IA) e aguarda o mapa mental aparecer.
 */
export async function analyzeTranscript(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Analisar com IA' }).click();
  await expect(page.locator('text=/\\d+ nós no mapa mental/').first()).toBeVisible();
}

/** Setup completo compartilhado: projeto + stakeholder + sessão + análise. */
export async function setupAnalyzedSession(page: Page): Promise<void> {
  await createProject(page);
  await addStakeholder(page);
  await startSessionWithTranscript(page);
  await analyzeTranscript(page);
}

/**
 * Percorre a revisão guiada pós-encerramento: confirma dores/JTBDs e gera as
 * propostas para o backlog. A geração (offline) navega para o backlog, onde a
 * revisão estática mostra o pacote — lá, aceita tudo e aplica no backlog.
 */
export async function reviewAndApplyProposals(page: Page): Promise<void> {
  const review = page.getByRole('region', { name: 'Revisão guiada' });
  await expect(review).toBeVisible();

  // Dores e JTBDs: confirmar um a um (o painel avança sozinho a cada decisão).
  for (let i = 0; i < 10; i++) {
    const confirm = review.getByRole('button', { name: 'Confirmar', exact: true });
    if ((await confirm.count()) === 0) break;
    await confirm.click();
  }

  // Gera o pacote de propostas a partir do que foi confirmado. O app navega
  // para o backlog com o pacote pendente na revisão estática.
  await review
    .getByRole('button', { name: 'Gerar propostas para o backlog' })
    .click();
  await expect(page).toHaveURL(/#\/backlog/);

  const backlogReview = page.getByRole('region', { name: 'Revisão do backlog' });
  await expect(backlogReview).toBeVisible();
  await backlogReview
    .getByRole('button', { name: 'Aceitar tudo' })
    .click();
  await expect(backlogReview).toBeHidden();
}

/** Vai para a tela de backlog pelo menu lateral. */
export async function goToBacklog(page: Page): Promise<void> {
  await page
    .getByRole('button', { name: 'Backlog & Histórias BDD', exact: true })
    .click();
  await expect(page).toHaveURL(/#\/backlog/);
}
