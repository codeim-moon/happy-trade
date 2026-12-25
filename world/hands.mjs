// 체험(손으로 해 보는 일): 일터 문 앞에 작은 무대를 차리고 카메라를 바짝 당긴다.
// 여기서는 장면과 손끝만 맡는다. 글과 단추는 ui/hands.mjs. 동전이나 주민 수 같은 게임의 숫자는 건드리지 않는다.
// shear 양털 깎기, pick 과일 따기, lunch 도시락 싸기, care 곰 인형 진찰, pack 네 상자에 담기(그 밖의 특산물)
import * as THREE from 'three';
import { CENTER, SIDE, heightAt } from './geo.mjs';
import * as H from './models/hands.mjs';

const ease = (t) => t * t * (3 - 2 * t);
const back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const RIPE = [[-1.12, 1.22], [-0.74, 1.8], [-0.5, 1.02], [-0.08, 1.52], [0.34, 2.14], [0.52, 1.2], [0.96, 1.7], [1.14, 1.06]];
const GREEN = [[-0.3, 2.2], [0.08, 0.82], [0.72, 2.0]];
const LEAF = { cold: ['#6E9A72', '#557F5E', '#A9C6A4', '#41664B'], dry: ['#8C9A4E', '#7A8A46', '#A5B062', '#66763C'], hot: ['#3E8E45', '#2F7A3C', '#63AE4B', '#235C31'] };

export function createHands(W) {
  let on = null;

  function open(kind, { island, icon, colors = [], tell = () => {} }) {
    close();
    const isle = W.isles[island];
    const [sx, sz] = isle.target('workshop').stand;
    const g = new THREE.Group();
    g.position.set(CENTER[island][0] + sx, heightAt(island, sx, sz), CENTER[island][1] + sz);
    W.scene.add(g);
    const s = (on = { g, kind, count: 0, total: 1, spots: [], jobs: [], time: 0, ending: false, update: () => {}, reach: 0.25, plane: 0.6 });
    const add = (obj, x = 0, y = 0, z = 0) => {
      obj.position.set(x, y, z);
      g.add(obj);
      W.skin(obj);
      return obj;
    };
    // 작은 움직임 하나: run(0~1), 끝나면 end
    const job = (dur, run, end, wait = 0) => s.jobs.push({ t: -wait, dur: W.reduced ? Math.min(dur, 0.2) : dur, run, end });
    // 물건을 둥글게 던져 옮긴다
    const toss = (obj, to, { dur = 0.62, up = 0.5, spin = 5, size = obj.scale.x, end } = {}) => {
      const from = obj.position.clone();
      const [r0, s0] = [obj.rotation.clone(), obj.scale.x];
      job(dur, (t) => {
        obj.position.lerpVectors(from, to, t);
        obj.position.y += Math.sin(t * Math.PI) * up;
        obj.rotation.set(r0.x + spin * t * 0.6, r0.y + spin * t, r0.z);
        obj.scale.setScalar(s0 + (size - s0) * t);
      }, end);
    };
    const pop = (obj, size = 1, wait = 0) => {
      obj.scale.setScalar(0.001);
      job(0.42, (t) => obj.scale.setScalar(Math.max(0.001, size * back(t))), null, wait);
    };
    const hop = (obj, n = 2, high = 0.32) => job(0.42 * n, (t) => {
      const k = Math.abs(Math.sin(t * Math.PI * n));
      obj.position.y = k * high;
    });
    const glitter = (x, y, z, n = 8, color) => W.fx.sparks(g.position.x + x, g.position.y + y, g.position.z + z, n, color, 1.2, 0.42); // 가까이서 보므로 작게
    const tellNow = (more = {}) => tell({ count: s.count, total: s.total, ...more });
    // 하나 해낼 때마다 부른다. 다 하면 마무리 장면을 보여 주고 done을 알린다
    const plus = (more) => {
      s.count++;
      tellNow(more);
      if (s.count < s.total || s.ending) return;
      s.ending = true;
      s.finish?.();
      if (s.tool) s.tool.visible = false;
      job(1.7, () => {}, () => tellNow({ done: true }));
    };
    const ctx = { s, g, add, job, toss, pop, hop, glitter, plus, tellNow, icon, colors, climate: isle.climate, side: SIDE[island], item: W.item };
    const cam = KINDS[kind](ctx);

    // 카메라와 무대 사이에 선 주민은 잠깐 비켜 준다
    s.hidden = isle.residents.filter((r) => r.person && Math.abs(r.spot.x - sx) < 3.6 && r.spot.z > sz - 1.6 && r.spot.z < sz + 6.5);
    for (const r of s.hidden) {
      r.person.group.visible = false;
      r.wasCheer = r.cheerUntil;
      r.cheerUntil = Infinity; // 말풍선도 감춘다
    }
    s.back = [W.hero.island, W.hero.x, W.hero.z];
    W.placeHero(island, sx, sz + 6.2); // 주인공은 카메라 뒤에 선다(가위를 쥔 손이 곧 나다)
    const [px, py, pz, tx, ty, tz, fov] = cam;
    W.rig.focus = { pos: V(px, py, pz).add(g.position), tgt: V(tx, ty, tz).add(g.position), fov };
    W.shadowsDirty();
    tellNow();
    return { total: s.total, step: next, close };
  }

  function close() {
    if (!on) return;
    const s = on;
    on = null;
    W.scene.remove(s.g);
    s.g.traverse((o) => o.isMesh && !o.userData.keep && o.geometry.dispose());
    for (const r of s.hidden) {
      if (r.person) r.person.group.visible = true;
      r.cheerUntil = r.wasCheer;
    }
    W.rig.focus = null;
    W.placeHero(...s.back);
    W.shadowsDirty();
  }

  // 단추나 글쇠로 할 때: 남은 것 가운데 맨 앞의 것을 대신 해 준다
  function next() {
    const spot = !on?.ending && on?.spots.find((q) => q.ok() && !q.trap);
    if (spot) touch(spot);
  }
  function touch(spot) {
    if (on.tool) {
      on.aim = spot.at.clone();
      on.snip = 1;
    }
    spot.act();
  }
  // 손끝: 'down' 누름, 'drag' 누른 채 문지름, 'hover' 마우스만 지나감
  const v = new THREE.Vector3();
  function point(ray, phase) {
    if (!on || on.ending) return;
    const local = ray.clone();
    local.origin.sub(on.g.position);
    if (on.tool) {
      const t = (on.plane - local.origin.z) / local.direction.z;
      if (t > 0) on.aim = v.copy(local.direction).multiplyScalar(t).add(local.origin).clone();
    }
    if (phase === 'hover' || (phase === 'drag' && !on.rub)) return;
    let best = null;
    let score = Infinity;
    for (const q of on.spots) {
      if (!q.ok()) continue;
      const d = local.distanceToPoint(q.at);
      const r = q.r ?? on.reach;
      if (d > r || d / r + q.at.distanceTo(local.origin) * 0.1 >= score) continue;
      score = d / r + q.at.distanceTo(local.origin) * 0.1;
      best = q;
    }
    if (best) touch(best);
  }

  function update(dt) {
    if (!on) return;
    const s = on;
    s.time += dt;
    for (const j of [...s.jobs]) {
      j.t += dt;
      if (j.t < 0) continue;
      const t = Math.min(1, j.t / j.dur);
      j.run(t);
      if (t < 1) continue;
      s.jobs.splice(s.jobs.indexOf(j), 1);
      j.end?.();
      if (on !== s) return; // 마무리하며 닫혔다
    }
    if (s.tool) {
      if (s.aim) s.tool.position.lerp(v.copy(s.aim).add(s.hold), 1 - Math.exp(-dt * 22));
      s.snip = Math.max(0, (s.snip ?? 0) - dt * 5);
      s.tool.userData.open?.(1 - s.snip);
    }
    s.update(dt, s.time);
  }

  // 시험용: 지금 눌러야 할 자리들(세계 좌표)
  const spots = () => (on ? on.spots.filter((q) => q.ok() && !q.trap).map((q) => q.at.clone().add(on.g.position)) : []);

  return { open, point, update, close, spots, reskin: () => on && W.skin(on.g), get on() { return !!on; } };
}

const KINDS = {
  // 문지르면 털 뭉치가 톡톡 떨어져 바구니로 간다. 카메라에서 보이는 쪽만 깎으면 나머지는 양이 몸을 털어 낸다
  shear({ s, add, job, toss, pop, hop, glitter, plus, item }) {
    const { s: size, y, wool } = H.SHEEP;
    const sheep = add(H.shearSheep());
    const yaw = -Math.PI / 2 + 0.44;
    sheep.rotation.y = yaw;
    const box = V(1.1, 0, 1.0);
    add(H.bigBasket(0.46, 0.42), ...box);
    const one = H.woolTuft();
    const up = V(0, 1, 0);
    const toCam = V(0.08, 0.34, 0.94).normalize();
    const N = 50;
    const rest = [];
    let piled = 0;
    sheep.userData.head.rotation.y = 0.5;
    s.g.updateWorldMatrix(true, true);
    const ears = [1, -1].map((k) => s.g.worldToLocal(sheep.userData.head.localToWorld(V(k * 0.23, 0.05, 0.16))));
    for (let i = 0; i < N; i++) {
      const dy = 0.98 - (1.66 * (i + 0.5)) / N;
      const c = Math.sqrt(1 - dy * dy);
      const a = i * 2.39996;
      const [dx, dz] = [Math.cos(a) * c, Math.sin(a) * c];
      if (dz > 0.74 && dy < 0.62) continue; // 얼굴 자리는 비운다
      const at = V(dx * wool[0], dy * wool[1], dz * wool[2]).multiplyScalar(size).applyAxisAngle(up, yaw).add(V(0, y * size, 0));
      const n = V(dx / wool[0], dy / wool[1], dz / wool[2]).normalize().applyAxisAngle(up, yaw);
      const ear = Math.min(...ears.map((e) => e.distanceTo(at)));
      if (ear < 0.62) at.addScaledVector(n, -0.3 * (1 - ear / 0.62)); // 귀 둘레의 털은 눌러서 귀가 털 위로 나온다
      const tuft = add(one.clone(), at.x, at.y, at.z);
      tuft.quaternion.setFromUnitVectors(V(0, 0, 1), n);
      tuft.rotateZ(i);
      tuft.scale.setScalar(size * 1.08);
      const cut = () => {
        tuft.userData.cut = true;
        const k = piled++;
        const high = Math.min(1, k / 44); // 바구니에 소복하게: 테두리까지는 넓어지고 그 위는 둥글게 좁아진다
        const wide = high < 0.45 ? 0.14 + 0.32 * high : 0.284 * Math.sqrt(1 - ((high - 0.45) / 0.56) ** 2); // 바구니 벽을 뚫지 않는 너비
        const r = wide * Math.sqrt((k * 0.618) % 1);
        const [x, z] = [Math.cos(k * 2.4) * r, Math.sin(k * 2.4) * r];
        // 내려앉으면 폭신한 쪽이 위로 온다
        toss(tuft, V(box.x + x, 0.24 + 0.38 * high, box.z + z), { up: 0.55, spin: 4, size: 0.92, dur: 0.6, end: () => tuft.quaternion.setFromUnitVectors(V(0, 0, 1), V(x * 2, 0.7, z * 2 + 0.35).normalize()) });
        s.shake = 0.35;
      };
      if (n.dot(toCam) > 0.12) s.spots.push({ at, ok: () => !tuft.userData.cut, act: () => (cut(), glitter(at.x, at.y, at.z, 2, '#ffffff'), plus()) });
      else rest.push(cut);
    }
    s.total = s.spots.length;
    s.spots.sort((a, b) => a.at.x - b.at.x);
    s.rub = true;
    s.reach = 0.27;
    s.plane = 0.75;
    s.hold = V(0, 0, 0.8);
    s.tool = add(H.scissors(), 0.5, 1.7, 1.4);
    s.tool.scale.setScalar(1.2);
    const head = sheep.userData.head;
    s.update = (dt, t) => {
      H.showFluff(s.g, sheep.children[0]);
      s.shake = Math.max(0, (s.shake ?? 0) - dt);
      sheep.rotation.z = Math.sin(t * 38) * 0.02 * Math.min(1, s.shake * 4);
      head.rotation.y = Math.sin(t * 0.9) * 0.14 + 0.5; // 얼굴이 보이게 이쪽으로 살짝 돌아본다
      head.rotation.x = Math.sin(t * 1.7) * 0.05 - (s.ending ? 0.12 : 0);
    };
    s.finish = () => {
      s.shake = 1;
      rest.forEach((cut, i) => job(0.02, () => {}, cut, i * 0.012));
      job(0.05, () => {}, () => hop(sheep, 3, 0.3), 0.5);
      const quilt = add(item('blanket'), 0.35, 1.0, 1.25);
      quilt.scale.setScalar(0.001);
      job(0.05, () => {}, () => (pop(quilt, 1.7), glitter(0.35, 1.4, 1.3, 14)), 0.8);
    };
    return [0.12, 1.72, 4.35, 0.12, 0.86, 0, 38];
  },

  // 잘 익은 것만 톡 눌러 가위로 딴다. 덜 익은 것은 흔들리기만 한다
  pick({ s, add, job, toss, glitter, plus, tellNow, climate, side }) {
    const apple = climate === 'cold';
    const tree = add(H.fruitTree(LEAF[climate]));
    const sprig = H.fruitSprig(LEAF[climate]);
    const box = V(1.12 * side, 0, 1.45); // 등불이 선 쪽의 반대편
    const basket = add(H.bigBasket(0.44, 0.38), ...box);
    const hang = (list, color, trap) => list.map(([x, y], i) => {
      const fruit = add(H.fruitOn(color, { apple, green: trap }), x, y + 0.1, H.onTree(x, y) + 0.1);
      // 과일을 따도 남는 잔가지. 하나 걸러 좌우를 뒤집는다
      const twig = add(sprig.clone(), ...fruit.position);
      twig.rotation.z = Math.sin(i * 1.7 + x) * 0.35;
      twig.scale.x = i % 2 ? -1 : 1;
      fruit.rotation.z = Math.sin(i * 2.1) * 0.14;
      const at = V(x, y - 0.04, fruit.position.z);
      const q = { at, trap, r: 0.26, fruit, ok: () => !q.gone };
      q.act = () => {
        if (trap) {
          job(0.5, (t) => (fruit.rotation.z = Math.sin(t * 26) * 0.35 * (1 - t)));
          return tellNow({ note: 'green' });
        }
        q.gone = true;
        const k = s.count;
        // 밑에 하나, 둘레에 다섯, 위에 둘. 한 바퀴 굴러 꼭지가 위로 온다
        const [r, high, a] = k > 5 ? [0.13, 0.62, k * Math.PI] : [k ? 0.235 : 0, 0.42, k * 1.257 + 0.3];
        toss(fruit, V(box.x + Math.cos(a) * r, high, box.z + Math.sin(a) * r), { up: 0.35, spin: 10.9 + Math.sin(k * 2.1) * 0.5, dur: 0.66 });
        job(0.3, (t) => (tree.rotation.z = Math.sin(t * 9) * 0.012 * (1 - t)));
        plus();
      };
      return q;
    });
    s.spots = [...hang(RIPE, apple ? '#D9372B' : '#F7901E', false), ...hang(GREEN, apple ? '#9DBB52' : '#7FA83F', true)];
    s.total = RIPE.length;
    s.plane = 1.05;
    s.hold = V(0.03, 0.16, 0.25);
    s.tool = add(H.scissors('#E8602C'), 0.7 * side, 1.0, 1.5);
    s.tool.scale.setScalar(1.05);
    s.update = (dt, t) => {
      H.showFluff(tree, tree.children[0]);
      for (const q of s.spots) if (!q.gone && !q.trap) q.fruit.rotation.x = Math.sin(t * 1.6 + q.at.x * 5) * 0.05;
    };
    s.finish = () => {
      job(0.7, () => {}, () => {
        glitter(box.x, 0.8, box.z, 16);
        for (const o of [basket, ...s.spots.filter((q) => q.gone).map((q) => q.fruit)]) {
          const y0 = o.position.y;
          job(0.8, (t) => (o.position.y = y0 + Math.abs(Math.sin(t * Math.PI * 2)) * 0.22));
        }
      });
    };
    return [0, 1.85, 4.75, 0, 1.12, 0, 40];
  },

  // 반찬은 여덟 가지인데 칸은 다섯 개. 누르면 다음 빈칸으로 날아가 담긴다
  lunch({ s, add, job, toss, glitter, plus }) {
    const lite = add(H.placemat()).material.isMeshLambertMaterial; // 가벼운 화면은 이 재질로 바뀌어 있다. 잔 조각을 덜 놓는다
    add(H.lunchTable(lite));
    const { box, lid } = H.bento(lite);
    const O = V(0, 0.81, 0.32);
    add(box, ...O);
    add(lid, O.x, O.y + 2.4, O.z).visible = false;
    const slot = (i) => V(O.x + H.SLOTS[i][0], O.y + 0.07, O.z + H.SLOTS[i][1]);
    const halo = add(H.ring(0.13));
    halo.rotation.x = -Math.PI / 2;
    const placed = [];
    s.total = H.SLOTS.length;
    s.reach = 0.24;
    H.DISHES.forEach(([name], i) => {
      const x = (i - 3.5) * 0.385;
      const bowl = add(H.dishBowl(name, lite), x, 0.8, -0.52);
      s.spots.push({
        at: V(x, 0.9, -0.52), ok: () => s.count < s.total, name,
        act() {
          const k = s.count;
          const big = H.SLOTS[k][2] > 1; // 큰 칸에는 늘리지 않고 같은 것을 더 많이 담는다
          const bite = add(H.food(name, lite, big), x, 0.86, -0.52);
          if (big) bite.scale.setScalar(0.6);
          toss(bite, slot(k), { up: 0.45, spin: 0, dur: 0.5, size: 1, end: () => {
            bite.rotation.set(0, 0, 0);
            job(0.28, (t) => bite.scale.set(1 + 0.1 * Math.sin(t * Math.PI), 1 - 0.25 * Math.sin(t * Math.PI), 1 + 0.1 * Math.sin(t * Math.PI)));
          } });
          job(0.3, (t) => bowl.scale.setScalar(1 - 0.12 * Math.sin(t * Math.PI)));
          placed.push(bite);
          plus({ dish: name });
        },
      });
    });
    let turn = 0;
    const choose = s.spots.slice();
    // 단추로만 담을 때도 같은 반찬이 되풀이되지 않게 차례로 돌려 고른다
    s.update = (dt, t) => {
      halo.visible = s.count < s.total;
      if (halo.visible) halo.position.copy(slot(s.count)).y += 0.09 + Math.sin(t * 4) * 0.015;
      if (turn !== s.count) s.spots = [...choose.slice((turn = s.count)), ...choose.slice(0, turn)];
    };
    s.finish = () => {
      job(0.05, () => {}, () => {
        lid.visible = true;
        const y0 = O.y + 1.5;
        job(0.55, (t) => (lid.position.y = y0 + (O.y + 0.17 - y0) * ease(t)), () => {
          glitter(O.x, O.y + 0.4, O.z, 16);
          job(0.5, (t) => [box, lid].forEach((o) => o.scale.set(1 + 0.05 * Math.sin(t * Math.PI), 1 - 0.1 * Math.sin(t * Math.PI), 1 + 0.05 * Math.sin(t * Math.PI))));
        });
      }, 0.6);
    };
    return [0, 3.5, 2.75, 0, 0.72, 0.1, 38];
  },

  // 빛나는 고리를 누른다: 가슴(세 번 듣기) → 뜨거운 이마 → 긁힌 무릎
  care({ s, add, job, glitter, plus }) {
    const tools = {};
    let lite = false; // 가벼운 화면은 재질이 바뀌어 있다. 털과 결을 덜 넣는다
    for (const k of ['head', 'heart', 'foot']) {
      tools[k] = add(H.careTool(k, lite), 2.4, 1.2, 1.2);
      tools[k].visible = false;
      lite = tools.head.material.isMeshLambertMaterial;
    }
    add(H.careBed(lite));
    const bear = H.teddy(lite);
    add(bear.bear);
    const halo = add(H.ring(0.17));
    const plan = ['heart', 'heart', 'heart', 'head', 'foot'];
    s.total = plan.length;
    const spotOf = (k) => V(...H.TEDDY[k]);
    const now = { at: spotOf('heart'), r: 0.42, ok: () => s.count < s.total };
    now.act = () => {
      const k = plan[s.count];
      const tool = tools[k];
      const to = spotOf(k);
      if (!tool.visible) {
        tool.visible = true;
        const from = V(to.x + 1.1, to.y + 0.5, to.z + 0.8);
        if (k === 'head') tool.rotation.x = -0.55;
        job(0.28, (t) => tool.position.lerpVectors(from, to, ease(t)), () => k !== 'heart' && bear.bear.attach(tool)); // 붙인 것은 곰이 뛸 때 함께 움직인다
      }
      if (k === 'heart') {
        // 두근: 몸이 살짝 부풀고 고리 빛이 튄다
        job(0.45, (t) => bear.bear.scale.set(1 + 0.03 * Math.sin(t * Math.PI * 2), 1 + 0.025 * Math.sin(t * Math.PI * 2), 1 + 0.05 * Math.sin(t * Math.PI * 2)), null, 0.15);
        glitter(to.x, to.y, to.z + 0.1, 4, '#ff9db0');
        if (s.count === 2) job(0.3, (t) => tool.position.set(to.x + ease(t) * 2.6, to.y + ease(t) * 0.8, to.z + 0.6), () => (tool.visible = false), 0.75);
      } else {
        job(0.05, () => {}, () => {
          (k === 'head' ? bear.fever : bear.scratch).visible = false;
          glitter(to.x, to.y, to.z + 0.1, 9, '#bfe6ff');
        }, 0.3);
      }
      plus({ stage: plan[Math.min(s.count + 1, s.total - 1)] });
      now.at = spotOf(plan[Math.min(s.count, s.total - 1)]);
    };
    s.spots = [now];
    s.update = (dt, t) => {
      halo.visible = !s.ending;
      halo.position.copy(now.at).z += 0.16;
      halo.scale.setScalar(1 + 0.12 * Math.sin(t * 5));
      bear.bear.rotation.z = s.ending ? Math.sin(t * 7) * 0.06 : Math.sin(t * 1.3) * 0.02;
    };
    s.finish = () => job(0.05, () => {}, () => {
      bear.sad.visible = false;
      bear.smile.visible = true;
      job(1.0, (t) => (bear.bear.position.y = Math.abs(Math.sin(t * Math.PI * 3)) * 0.22));
      glitter(0, 1.9, 0.4, 16, '#ff9db0');
    }, 0.5);
    return [0, 1.95, 4.0, 0, 0.93, 0.1, 38];
  },

  // 그 밖의 특산물: 하루에 만든 네 개를 우리 지역과 이웃 세 곳으로 갈 상자에 하나씩 담는다
  pack({ s, add, job, toss, pop, glitter, plus, icon, colors, item }) {
    const crates = colors.map((c, i) => add(H.openCrate(c), (i - 1.5) * 1.02, 0, -0.25));
    const halo = add(H.ring(0.3));
    halo.rotation.x = -Math.PI / 2;
    const home = V(0, 0.42, 1.05);
    add(H.stool(), home.x, 0, home.z);
    const fresh = () => {
      const o = add(item(icon), ...home);
      pop(o, 1.35);
      return o;
    };
    let one = fresh();
    s.total = crates.length;
    const act = () => {
      const k = s.count;
      const c = crates[k];
      const o = one;
      toss(o, V(c.position.x, 0.12, c.position.z), { up: 0.9, spin: Math.PI * 2, dur: 0.62, size: 1.0, end: () => job(0.3, (t) => c.scale.set(1 + 0.07 * Math.sin(t * Math.PI), 1 - 0.12 * Math.sin(t * Math.PI), 1 + 0.07 * Math.sin(t * Math.PI)), () => glitter(c.position.x, 0.6, c.position.z, 6)) });
      if (k + 1 < s.total) one = fresh();
      plus();
    };
    const ok = () => s.count < s.total;
    s.spots = [{ at: V(home.x, home.y + 0.25, home.z), r: 0.5, ok, act }, ...crates.map((c, i) => ({ at: V(c.position.x, 0.3, c.position.z), r: 0.5, ok: () => ok() && s.count === i, act }))];
    s.update = (dt, t) => {
      halo.visible = s.count < s.total;
      if (halo.visible) halo.position.set(crates[s.count].position.x, 0.5 + Math.sin(t * 4) * 0.03, crates[s.count].position.z);
      if (one && s.count < s.total) one.rotation.y = t * 0.9;
    };
    s.finish = () => crates.forEach((c, i) => job(0.5, (t) => (c.position.y = Math.abs(Math.sin(t * Math.PI)) * 0.2), null, 0.5 + i * 0.12));
    return [0, 3.15, 4.3, 0, 0.32, 0.3, 38];
  },
};
