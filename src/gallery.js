// ?gallery : every food on a grid, for looking at models up close
import * as THREE from 'three';
import { FoodView } from './gfx/platforms.js'; import { KINDS } from './core/kinds.js';
export function gallery(scene, only) {
  const list = only ? only.split(',').map((s) => s.split(':')) : Object.keys(KINDS).map((k) => [k]); const v = [], n = Math.ceil(Math.sqrt(list.length * 1.6));
  list.forEach(([k, skin], i) => { const o = { skin: +(skin || 0) }, def = KINDS[k](o), pos = new THREE.Vector3((i % n - (n - 1) / 2) * 5, def.bot + 0.3, (Math.floor(i / n) - (Math.ceil(list.length / n) - 1) / 2) * 6); const p = { i, kind: k, def, opt: o, pos, quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.5 + (k === 'corgi' ? 3 : 0)), inv: new THREE.Quaternion(), off: 0, dead: 0 }; v.push(new FoodView(p, scene)); });
  return { views: v, w: n * 5, d: Math.ceil(list.length / n) * 6 };
}
