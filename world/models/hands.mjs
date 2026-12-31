// 체험(손으로 해 보는 일)에 쓰는 모형을 모아 내보낸다. 상자·고리·발판은 여기에 있다.
import { PAL, MAT, torus, rbox, drum, at } from '../kit.mjs';
import { cbox } from './parts.mjs';
import { p, flat, mesh, bar } from './hands-kit.mjs';
export * from './hands-farm.mjs';
export * from './hands-lunch.mjs';
export * from './hands-care.mjs';
export * from './hands-dog.mjs';
export * from './hands-fest.mjs';
export * from './hands-ride.mjs';
export * from './hands-sky.mjs';
export * from './hands-bloom.mjs';
export * from './hands-wood.mjs';
export * from './hands-sea.mjs';
export * from './hands-doll.mjs';

// ── 네 지역으로 보낼 상자(그 밖의 특산물) ─────────────────────────────
export function openCrate(color) {
  const l = [p(at(rbox(0.86, 0.05, 0.66, 0.02), 0, 0.03, 0), PAL.wood[2], 0.1)];
  for (const y of [0.12, 0.29]) {
    for (const z of [-0.32, 0.32]) l.push(p(at(rbox(0.88, 0.14, 0.045, 0.014), 0, y, z), PAL.wood[y > 0.2 ? 0 : 1], 0.12, 0.04, y * 10));
    for (const x of [-0.42, 0.42]) l.push(p(at(rbox(0.045, 0.14, 0.62, 0.014), x, y, 0), PAL.wood[1], 0.12, 0.04, x * 9 + 9));
  }
  l.push(p(at(rbox(0.34, 0.2, 0.02, 0.008), 0, 0.2, 0.35), color, 0.08), flat(at(cbox(0.24, 0.025, 0.006, 0.002), 0, 0.2, 0.363), '#FFF9EC'));
  return mesh(l);
}
// 다음에 할 곳을 알려 주는 빛나는 고리(카메라를 본다)
export const ring = (r = 0.2, thick = 0.13) => mesh([flat(torus(r, r * thick, 34, 8), '#FFD75A'), flat(torus(r * 1.32, r * thick * 0.4, 34, 6), '#FFF3C2')], MAT.glow);
export const stool = () => mesh([p(at(drum(0.42, 0.42, 0.09, { bevel: 0.03, seg: 20 }), 0, 0.37, 0), PAL.wood[0], 0.1), ...[0.5, 2.6, 4.7].map((a) => p(bar([Math.cos(a) * 0.2, 0.34, Math.sin(a) * 0.2], [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32], 0.04), PAL.wood[1]))]);
export const toy = () => MAT.toy;
