// Number 1 of the podium: light rays, a golden plinth, an open treasure chest running over, a crown of tokens and a bag and a
// pile at each side. See "V1.8.0: a grander podium" in notes/Art Brief.md. Drawn from back to front.
import { Bag, Coins, Heap, hexagon, LINE, Sparkle } from './TokenArt';
import { loose, pile, type Peak } from './token-piles';

const SIDES: Peak[][] = [[{ x: -104, h: 104, half: 56 }], [{ x: 106, h: 92, half: 54 }]];
const HOARD: Peak[] = [{ x: 0, h: 62, half: 64 }];
const SIDE_COINS = SIDES.map((p, i) => pile(p, 101 + i));
const HOARD_COINS = pile(HOARD, 7);
const OVERFLOW = loose([
  [-52, -82, 14], [-36, -79, -18], [-45, -68, 62, true], [-30, -62, -40], [-50, -52, 24], [-38, -40, -12, true], [-54, -30, 8], [-32, -26, 36], [-46, -16, -8], [-58, -4, 20], [-34, -2, -22, true], [-48, 8, 5],
  [34, -81, -16], [52, -76, 30, true], [42, -62, -34], [55, -30, 12], [46, 6, -6],
]);
const FOOT = loose([[-145, 8, 7], [-112, 10, -5], [-76, 11, 4], [-22, 10, -9], [20, 11, 6], [72, 10, -6], [118, 9, 8], [145, 7, -4], [-92, 4, 14, true], [96, 4, -18, true]]);

/** A wedge of light from behind the crown, `at` degrees from straight up. */
function ray(at: number, long: number, wide: number): string {
  const tip = (deg: number): string => `${(long * Math.sin((deg * Math.PI) / 180)).toFixed(1)} ${(-116 - long * Math.cos((deg * Math.PI) / 180)).toFixed(1)}`;
  return `M0 -116L${tip(at - wide / 2)}L${tip(at + wide / 2)}Z`;
}

const CROWN_POINTS: Array<[number, number]> = [[-27, -168], [-14, -163], [0, -178], [14, -163], [27, -168]];

export function TokenChest() {
  return (
    <svg className="token-art" viewBox="-160 -236 320 254" aria-hidden="true">
      <g className="ray-in">
        {Array.from({ length: 9 }, (_, i) => <path key={i} d={ray(-84 + i * 21, i % 2 ? 96 : 116, i % 2 ? 6 : 10)} fill={`url(#tok-ray${i % 2 ? 96 : 116})`} />)}
      </g>
      {SIDES.map((p, i) => <g key={i}><Heap peaks={p} /><Coins coins={SIDE_COINS[i]!} /></g>)}
      <g className="rise-in">
        {[[112, -14, 4], [92, -30, -14]].map(([half, top, bottom]) => (
          <g key={half}>
            <rect x={-half!} y={top} width={half! * 2} height={bottom! - top!} fill="url(#tok-gold)" stroke={LINE} strokeWidth="1.5" />
            <rect x={-half!} y={top} width={half! * 2} height="3" fill="#fff0a8" />
          </g>
        ))}
        <path d="M-70 -84V-108Q-70 -150 0 -150Q70 -150 70 -108V-84Z" fill="#2a1200" stroke="#8a4f1c" strokeWidth="13" strokeLinejoin="round" />
        <path d="M-70 -84V-108Q-70 -150 0 -150Q70 -150 70 -108V-84Z" fill="none" stroke="#ffd95e" strokeWidth="5" strokeLinejoin="round" />
      </g>
      <g transform="translate(0 -84)"><Heap peaks={HOARD} /><Coins coins={HOARD_COINS} wait={300} /></g>
      <g className="rise-in">
        <rect x="-66" y="-84" width="132" height="54" fill="url(#tok-wood)" stroke={LINE} strokeWidth="2" />
        <path d="M-66 -66H66M-66 -48H66" stroke={LINE} strokeOpacity="0.55" strokeWidth="1.5" />
        {[[-66, -84, 132, 8], [-66, -38, 132, 8], [-48, -84, 8, 54], [40, -84, 8, 54]].map(([x, y, w, h]) => <rect key={`${x} ${y}`} x={x} y={y} width={w} height={h} fill="url(#tok-band)" stroke={LINE} strokeWidth="1" />)}
        <polygon points={hexagon(13)} transform="translate(0 -57)" fill="url(#tok-band)" stroke={LINE} strokeWidth="1.5" strokeLinejoin="round" />
        <polygon points={hexagon(6)} transform="translate(0 -57)" fill="#4a2408" />
      </g>
      <Coins coins={OVERFLOW} wait={560} />
      <g className="bag-in" style={{ animationDelay: '1000ms' }}>
        <path d="M-32 -138V-148L-27 -168L-20 -154L-14 -163L-7 -154L0 -178L7 -154L14 -163L20 -154L27 -168L32 -148V-138Z" fill="url(#tok-band)" stroke={LINE} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M-32 -148H32" stroke={LINE} strokeWidth="1.2" />
        {[-18, 0, 18].map((x) => <polygon key={x} points={hexagon(3.5)} transform={`translate(${x} -143)`} fill="#4a2408" />)}
        {CROWN_POINTS.map(([x, y]) => <use key={x} href="#tok-face0" transform={`translate(${x} ${y}) scale(0.52)`} />)}
      </g>
      <Bag x={-118} size={0.95} wait={750} />
      <Bag x={118} size={0.95} wait={800} />
      <Coins coins={FOOT} wait={640} />
      <Sparkle x={24} y={-180} r={10} /><Sparkle x={-30} y={-128} r={8} /><Sparkle x={-108} y={-92} r={7} /><Sparkle x={112} y={-78} r={7} />
    </svg>
  );
}
