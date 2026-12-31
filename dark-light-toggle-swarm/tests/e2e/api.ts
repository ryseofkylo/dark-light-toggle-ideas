import type { Page } from '@playwright/test';
import type { Layout } from '../../src/core/layout';
import type { ToggleState } from '../../src/core/toggle';
import { expect } from './fixtures';
import type { Frame } from './pixels';

export interface Memory { geometries: number; textures: number; programs: number; total: number }
export interface Api {
  __swarm: {
    state(): ToggleState & { settled: boolean }; layout(): Layout; count(): number; frames(): number; memory(): Memory | undefined; lose(): void; advance(seconds: number): void;
  };
}

export const state = (page: Page) => page.evaluate(() => (window as unknown as Api).__swarm.state());
export const layout = (page: Page) => page.evaluate(() => (window as unknown as Api).__swarm.layout());
export const count = (page: Page) => page.evaluate(() => (window as unknown as Api).__swarm.count());
export const advance = (page: Page, seconds: number) => page.evaluate((s) => { (window as unknown as Api).__swarm.advance(s); }, seconds);

/** `surface` dice con qué datos se armaron las esferas: con la máquina cargada, los de NASA pueden llegar después que la página. */
export async function open(page: Page, query = '&quality=low', surface = 'nasa'): Promise<void> {
  await page.goto(`/?test=1${query.includes('seconds') ? '' : '&seconds=0'}${query}`);
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 40_000 });
  await expect(page.locator('html')).toHaveAttribute('data-surface', surface, { timeout: 40_000 });
}

export const gray = (c: number[]): number => (c[0] ?? 0) * 0.299 + (c[1] ?? 0) * 0.587 + (c[2] ?? 0) * 0.114;

/** Lee la imagen en radios del astro, con el origen en el centro de la perilla y `y` hacia arriba. */
export function lens(frame: Frame, l: Layout, progress: number) {
  const scale = frame.width / l.width;
  const cx = (l.width / 2 + l.travel * (progress - 0.5)) * scale;
  const cy = (l.height / 2) * scale;
  const radius = l.bodyRadius * scale;
  return {
    radius,
    at: (x: number, y: number) => frame.at(Math.round(cx + x * radius - 0.5), Math.round(cy - y * radius - 0.5)),
    /** Todos los píxeles de un redondel. */
    disc(x: number, y: number, r: number): number[][] {
      const out: number[][] = [];
      for (let py = Math.ceil(cy - (y + r) * radius); py <= cy - (y - r) * radius; py++) {
        for (let px = Math.ceil(cx + (x - r) * radius); px <= cx + (x + r) * radius; px++) {
          if (Math.hypot((px - cx) / radius - x, (cy - py) / radius - y) <= r) out.push(frame.at(px, py));
        }
      }
      return out;
    },
  };
}

export const mean = (values: number[]): number => values.reduce((a, b) => a + b, 0) / values.length;
export const deviation = (values: number[]): number => {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
};
