// 체험 모형 파일들이 함께 쓰는 짧은 도구
import { THREE, MAT, paint, merge } from '../kit.mjs';
import { rod } from './parts.mjs';

export const p = (geo, color, shade = 0.12, jitter = 0.014, seed = 1) => paint(geo, color, { shade, jitter, seed });
export const flat = (geo, color) => paint(geo, color, { shade: 0, jitter: 0 });
export const mesh = (list, material = MAT.toy) => new THREE.Mesh(merge(list), material);
export const group = (...kids) => new THREE.Group().add(...kids);
export const bar = (a, b, r, o) => rod(new THREE.Vector3(...a), new THREE.Vector3(...b), r, o);
