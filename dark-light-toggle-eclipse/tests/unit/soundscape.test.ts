import { expect, test } from 'vitest';
import { soundAt } from '../../src/core/soundscape';

test('con la escena quieta no suena nada', () => {
  for (const burst of [0, 0.5, 1]) {
    expect(soundAt(burst, 0, 0)).toMatchObject({ roll: 0, rush: 0, rumble: 0, shimmer: 0 });
  }
});

test('cada voz suena en su momento, y ninguna pasa de 1', () => {
  expect(soundAt(0, 1, 0).roll).toBeGreaterThan(0.2);
  expect(soundAt(0.1, 0, 0.4).rumble).toBeGreaterThan(soundAt(0.6, 0, 0.4).rumble * 10);
  expect(soundAt(0.8, 0, 0.4).shimmer).toBeGreaterThan(soundAt(0.2, 0, 0.4).shimmer * 10);
  expect(soundAt(0.05, 0, 0.4).rushPitch).toBeGreaterThan(soundAt(0.6, 0, 0.4).rushPitch * 2);
  for (let b = 0; b <= 1; b += 0.05) for (const v of [-50, 50]) {
    const { roll, rush, rumble, shimmer } = soundAt(b, v, v);
    for (const level of [roll, rush, rumble, shimmer]) expect(level).toBeLessThanOrEqual(1);
  }
});

test('la vuelta suena igual que la ida, en orden inverso', () => {
  expect(soundAt(0.3, 0, -0.4)).toEqual(soundAt(0.3, 0, 0.4));
});
