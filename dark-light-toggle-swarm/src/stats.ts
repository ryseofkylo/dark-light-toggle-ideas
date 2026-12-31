/** Medidor opcional (`?stats=1`). Va por fuera de la escena. */
export function createStats(describe: () => string): (seconds: number) => void {
  const box = document.createElement('output');
  box.id = 'stats';
  document.body.append(box);
  let times: number[] = [];
  let total = 0;
  return (seconds) => {
    times.push(seconds * 1000);
    total += seconds;
    if (total < 1) return;
    const sorted = times.toSorted((a, b) => a - b);
    const at = (q: number): string => (sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0).toFixed(1);
    box.textContent = `${Math.round(times.length / total)} cuadros/s\nmediana ${at(0.5)} ms\npeor 5 % ${at(0.95)} ms\n${describe()}`;
    times = [];
    total = 0;
  };
}
