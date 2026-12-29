import { test as base, expect } from '@playwright/test';

/** Toda prueba falla si la página escribe un error o una advertencia en consola, o lanza una excepción. */
export const test = base.extend<{ consoleGuard: undefined; allowedConsole: { patterns: RegExp[] } }>({
  /** Mensajes que una prueba provoca a propósito. */
  allowedConsole: [{ patterns: [] }, { option: true }],
  consoleGuard: [
    async ({ page, allowedConsole }, use) => {
      const problems: string[] = [];
      page.on('console', (m) => {
        if (m.type() !== 'error' && m.type() !== 'warning') return;
        // Aviso de Chromium, no de la página: aparece siempre que se pregunta por una placa y no hay.
        if (m.type() === 'warning' && m.text() === 'No available adapters.') return;
        // Aviso de rendimiento del driver por software cuando Chromium compone el canvas sin placa.
        if (m.type() === 'warning' && /GL Driver Message \(OpenGL, Performance, .*GPU stall due to ReadPixels/.test(m.text())) return;
        if (allowedConsole.patterns.some((r) => r.test(m.text()))) return;
        problems.push(`${m.type()}: ${m.text()}`);
      });
      page.on('pageerror', (e) => problems.push(`excepción: ${e.message}`));
      await use(undefined);
      // Un error puede llegar tarde: se deja correr la animación antes de juzgar.
      if (!page.isClosed()) await page.waitForTimeout(1200);
      expect(problems, 'errores en consola').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
