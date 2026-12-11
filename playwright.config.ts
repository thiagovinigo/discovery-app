import { defineConfig, devices } from '@playwright/test';

/**
 * Suíte E2E mínima do Discovery ao Done (correção nº 4 do Top 5 da auditoria).
 *
 * - 3 fluxos reais contra o app rodando em Chromium, sem mocks da aplicação.
 * - A IA roda em modo offline (sem chave): as heurísticas locais do app geram
 *   mapa mental, propostas de backlog e protótipo.
 * - Nada aqui depende de rede externa nem de chave de IA.
 * - O webServer reusa o dev server da porta 5173 se já estiver no ar.
 *
 * Rodar: `npx playwright test` (tudo) ou `npx playwright test e2e/loop-completo.spec.ts`.
 */
export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.spec.ts',
  timeout: 180_000,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
