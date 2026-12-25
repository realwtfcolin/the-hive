// V1.9.11: the suggestion-count button is HTML above the map canvas, so bees crossing it are drawn once more on a small
// click-through canvas lying exactly on top of it.

/** Lay `over` on the button at (x, y) and run `draw` in map coordinates; only what falls on the button shows. */
export function drawOverMark(over: HTMLCanvasElement, mark: HTMLElement, x: number, y: number, dpr: number, draw: (g: CanvasRenderingContext2D) => void): void {
  const [w, h] = [mark.offsetWidth, mark.offsetHeight];
  const [pw, ph] = [Math.ceil(w * dpr), Math.ceil(h * dpr)];
  if (over.width !== pw || over.height !== ph) {
    over.width = pw;
    over.height = ph;
    over.style.width = `${pw / dpr}px`;
    over.style.height = `${ph / dpr}px`;
  }
  const to = `translate(${x}px, ${y}px)`;
  if (over.style.transform !== to) over.style.transform = to;
  const g = over.getContext('2d');
  if (!g) return;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, pw, ph);
  g.setTransform(dpr, 0, 0, dpr, -x * dpr, -y * dpr);
  draw(g);
}
