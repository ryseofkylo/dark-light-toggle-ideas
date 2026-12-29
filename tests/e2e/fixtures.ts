import { test as base, expect } from '@playwright/test';

/** Toda prueba falla si la página escribe un error o una advertencia en consola, o lanza una excepción. */
export const test = base.extend<{ consoleGuard: undefined }>({
  consoleGuard: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('console', (m) => {
        if (m.type() !== 'error' && m.type() !== 'warning') return;
        // Aviso de Chromium, no de la página: aparece siempre que se pregunta por una placa y no hay.
        if (m.type() === 'warning' && m.text() === 'No available adapters.') return;
        // Aviso de rendimiento del driver por software cuando Chromium compone el canvas sin placa.
        if (m.type() === 'warning' && /GL Driver Message \(OpenGL, Performance, .*GPU stall due to ReadPixels/.test(m.text())) return;
        problems.push(`${m.type()}: ${m.text()}`);
      });
      page.on('pageerror', (e) => problems.push(`excepción: ${e.message}`));
      await use(undefined);
      expect(problems, 'errores en consola').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
