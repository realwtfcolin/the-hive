// The token artwork of the podium, drawn in code: the treasure (TokenChest.tsx), two bags before a big pile, one bag before a
// pile; and the small piles and stacks of the panels below. The coins carry the hexagon of the hive.
import { TokenChest } from './TokenChest';
import { heightAt, loose, pile, pyramid, type Coin, type Peak } from './token-piles';

export const LINE = '#4a2902';
export const hexagon =(r: number, ry = r): string => Array.from({ length: 6 }, (_, i) => `${(r * Math.sin((i * Math.PI) / 3)).toFixed(2)},${(-ry * Math.cos((i * Math.PI) / 3)).toFixed(2)}`).join(' ');
const SHADES = [['#fff0a8', '#f7bf2e', '#b06a0c'], ['#ffe07a', '#f0a51a', '#9c5a08'], ['#f8c14a', '#d98a10', '#7f4705']];

/** Shapes that all the art shares; once per page. */
export function TokenDefs() {
  return (
    <svg className="token-defs" aria-hidden="true">
      <defs>
        {SHADES.map(([hi, mid], i) => (
          <linearGradient key={i} id={`tok-g${i}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={hi} /><stop offset="0.75" stopColor={mid} /></linearGradient>
        ))}
        <linearGradient id="tok-sack" x1="0" y1="0" x2="1" y2="0.35"><stop offset="0" stopColor="#d9a863" /><stop offset="0.5" stopColor="#b57b38" /><stop offset="1" stopColor="#7a4a1a" /></linearGradient>
        <linearGradient id="tok-heap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c37a0e" /><stop offset="1" stopColor="#5e3405" /></linearGradient>
        <linearGradient id="tok-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff0a8" /><stop offset="0.45" stopColor="#f0a51a" /><stop offset="1" stopColor="#9c5a08" /></linearGradient>
        <linearGradient id="tok-band" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd95e" /><stop offset="1" stopColor="#d8920f" /></linearGradient>
        <linearGradient id="tok-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a4f1c" /><stop offset="1" stopColor="#4a2408" /></linearGradient>
        {[116, 96].map((r) => (
          <radialGradient key={r} id={`tok-ray${r}`} gradientUnits="userSpaceOnUse" cx="0" cy="-116" r={r}><stop offset="0" stopColor="#ffd15c" stopOpacity="0.3" /><stop offset="1" stopColor="#ffd15c" stopOpacity="0" /></radialGradient>
        ))}
        {SHADES.map(([, , side], i) => (
          <g key={i} id={`tok-flat${i}`}>
            <path d="M-13 0v4.6a13 5.8 0 0 0 26 0V0Z" fill={side} stroke={LINE} strokeWidth="0.9" />
            <path d="M-8 5.2v4M-3 6.2v4M3 6.2v4M8 5.2v4" stroke={LINE} strokeOpacity="0.45" strokeWidth="0.8" />
            <ellipse rx="13" ry="5.8" fill={`url(#tok-g${i})`} stroke={LINE} strokeWidth="0.9" />
            <ellipse rx="9.8" ry="4" fill="none" stroke={side} strokeOpacity="0.75" strokeWidth="0.9" />
            <polygon points={hexagon(5.4, 2.4)} fill={side} fillOpacity="0.8" />
          </g>
        ))}
        {SHADES.map(([hi, , side], i) => (
          <g key={i} id={`tok-face${i}`}>
            <circle cx="1.8" cy="1.2" r="11.5" fill={side} stroke={LINE} strokeWidth="0.9" />
            <circle r="11.5" fill={`url(#tok-g${i})`} stroke={LINE} strokeWidth="0.9" />
            <circle r="8.9" fill="none" stroke={side} strokeWidth="1" />
            <polygon points={hexagon(5.6)} fill={side} />
            <path d="M-8.6 -4.6A9.8 9.8 0 0 1 -3 -9.3" fill="none" stroke={hi} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        ))}
      </defs>
    </svg>
  );
}

export function Coins({ coins, wait = 0 }: { coins: Coin[]; wait?: number }) {
  return (
    <>
      {coins.map((c, i) => (
        <g key={i} className="coin-in" style={{ animationDelay: `${wait + c.row * 26 + (i % 5) * 18}ms` }}>
          <use href={`#tok-${c.face ? 'face' : 'flat'}${c.shade}`} transform={`translate(${c.x.toFixed(1)} ${c.y.toFixed(1)}) rotate(${c.tilt.toFixed(1)})`} />
        </g>
      ))}
    </>
  );
}

/** The dark inside of a heap, so that no gap shows between its coins. */
export function Heap({ peaks }: { peaks: Peak[] }) {
  const [a, b] = [Math.min(...peaks.map((p) => p.x - p.half)), Math.max(...peaks.map((p) => p.x + p.half))];
  let d = `M${a} 4`;
  for (let x = a; x <= b; x += 6) d += `L${x} ${(4 - heightAt(peaks, x) * 0.97).toFixed(1)}`;
  return <path className="heap-in" d={`${d}L${b} 4Z`} fill="url(#tok-heap)" />;
}

export function Bag({ x, size, wait }: { x: number; size: number; wait: number }) {
  return (
    <g transform={`translate(${x} 5) scale(${size})`}>
      <g className="bag-in" style={{ animationDelay: `${wait}ms` }}>
        <g transform="translate(-7 -68) rotate(-24)"><use href="#tok-face0" /></g>
        <g transform="translate(9 -67) rotate(18)"><use href="#tok-face1" /></g>
        <path d="M-15 -66Q-7 -60 0 -63Q8 -60 16 -66L10 -52Q36 -36 37 -13Q37 2 20 2H-20Q-37 2 -37 -13Q-36 -36 -10 -52Z" fill="url(#tok-sack)" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
        <path d="M-27 -14Q-26 -33 -11 -44M25 -8Q26 -22 17 -34M-6 -50Q-9 -44 -14 -40M6 -50Q8 -43 13 -39" fill="none" stroke={LINE} strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M-12 -52.5Q0 -47.5 12 -52.5" fill="none" stroke={LINE} strokeWidth="6.5" strokeLinecap="round" />
        <path d="M-12 -52.5Q0 -47.5 12 -52.5" fill="none" stroke="#f5a800" strokeWidth="3.4" strokeLinecap="round" />
        <polygon points={hexagon(14)} transform="translate(0 -20)" fill="#f7bf2e" stroke={LINE} strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points={hexagon(7.5)} transform="translate(0 -20)" fill="#9c5a08" />
      </g>
    </g>
  );
}

const PILE: Peak[] = [{ x: -22, h: 64, half: 76 }, { x: 40, h: 30, half: 56 }];
const BIG: Peak[] = [{ x: -4, h: 124, half: 100 }, { x: 58, h: 76, half: 60 }];
const [PILE_COINS, BIG_COINS] = [pile(PILE, 3), pile(BIG, 22)];
const FRONT = loose([[-52, 9, 6], [2, 10, -8], [48, 9, 9], [12, 4, -20, true], [96, 6, 4]]);
const THIRD = loose([[-72, 8, 6], [-20, 10, -6], [70, 9, 8], [-44, 3, 16, true]]);
// places 4, 5 and 6; number 4 has one coin leaning at its right foot
const SMALL = {
  4: { box: '-49 -32 98 46', coins: [...pyramid([5, 4, 3, 2]), ...loose([[30, -1, 14, true]])] },
  5: { box: '-41 -24 82 36', coins: pyramid([4, 3, 2]) },
  6: { box: '-33 -16 66 28', coins: pyramid([3, 2, 1]) },
};

export const Sparkle =({ x, y, r }: { x: number; y: number; r: number }) => (
  <path className="sparkle-in" d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`} fill="#fff6d2" />
);

/** A small pile, for places 4 to 6. */
export function TokenPile({ place }: { place: 4 | 5 | 6 }) {
  return (
    <svg className={`token-pile token-pile-${place}`} viewBox={SMALL[place].box} aria-hidden="true">
      <Coins coins={SMALL[place].coins} />
    </svg>
  );
}

/** 1 = a treasure chest with a crown, 2 = two bags before a big pile, 3 = one bag before a pile. */
export function TokenArt({ place }: { place: 1 | 2 | 3 }) {
  if (place === 1) return <TokenChest />;
  if (place === 2) {
    return (
      <svg className="token-art" viewBox="-122 -142 244 160" aria-hidden="true">
        <Heap peaks={BIG} /><Coins coins={BIG_COINS} />
        <Bag x={-46} size={1.12} wait={420} /><Bag x={42} size={0.96} wait={520} /><Coins coins={FRONT} wait={640} />
      </svg>
    );
  }
  return (
    <svg className="token-art" viewBox="-100 -90 200 108" aria-hidden="true">
      <Heap peaks={PILE} /><Coins coins={PILE_COINS} /><Bag x={34} size={1.12} wait={420} /><Coins coins={THIRD} wait={540} />
    </svg>
  );
}

/** A stack of one to seven coins, for the places below the podium. */
export function TokenStack({ coins }: { coins: number }) {
  return (
    <svg className="token-stack" viewBox="-15 -42 30 54" aria-hidden="true">
      {Array.from({ length: coins }, (_, i) => <use key={i} href={`#tok-flat${(i * 2 + 1) % 3}`} transform={`translate(${((i * 7) % 5) * 0.7 - 1.4} ${-i * 5.4})`} />)}
    </svg>
  );
}
