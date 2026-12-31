// 체험(손으로 해 보는 일): 일터 문 앞에 작은 무대를 차리고 카메라를 바짝 당긴다.
// 잡아서 끌어다 놓는다(반찬은 도시락에, 과일은 바구니에, 물건은 상자에). 그냥 누르면 끄는 법을 알려 주고, 두 번째부터는 대신 해 준다.
// 여기서는 장면과 손끝만 맡는다. 글과 단추는 ui/hands.mjs. 동전이나 주민 수 같은 게임의 숫자는 건드리지 않는다.
// shear 양털 깎기, pick 과일 따기, lunch 도시락 싸기, care 곰 인형 진찰, pack 네 상자에 담기(표에 없는 옛 특산물). 나머지 열두 가지는 hands-more.mjs
import * as THREE from 'three';
import { CENTER, SIDE, heightAt } from './geo.mjs';
import * as H from './models/hands.mjs';
import { MORE } from './hands-more.mjs';

const ease = (t) => t * t * (3 - 2 * t);
const back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const STILL = new THREE.Quaternion();
const FRONT = new THREE.Vector3(0, 0, 1);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const RIPE = [[-1.12, 1.22], [-0.74, 1.8], [-0.5, 1.02], [-0.08, 1.52], [0.34, 2.14], [0.52, 1.2], [0.96, 1.7], [1.14, 1.06]];
const GREEN = [[-0.3, 2.2], [0.08, 0.82], [0.72, 2.0]];
const LEAF = { cold: ['#6E9A72', '#557F5E', '#A9C6A4', '#41664B'], dry: ['#8C9A4E', '#7A8A46', '#A5B062', '#66763C'], hot: ['#3E8E45', '#2F7A3C', '#63AE4B', '#235C31'] };

export function createHands(W) {
  let on = null;

  function open(kind, { island, icon, colors = [], tell = () => {} }) {
    close();
    const isle = W.isles[island];
    const house = isle.workshop;
    const [sx, sz] = isle.target('workshop').stand;
    const g = new THREE.Group();
    g.position.set(CENTER[island][0] + sx, heightAt(island, sx, sz), CENTER[island][1] + sz);
    W.scene.add(g);
    const s = (on = { g, kind, count: 0, total: 1, spots: [], jobs: [], folk: [], time: 0, ending: false, update: () => {}, reach: 0.25, plane: 0.6 });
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
      job(0.02, () => {}, encore, s.rest ?? 1.2);
    };
    // 무대에 서는 사람. 움직임은 update가 돌린다(speed: 걷는 빠르기 0~1)
    const person = (type, x = 0, z = 0) => {
      const one = W.M.createPerson({ type, island, look: 'high' });
      one.group.position.set(x, 0, z);
      g.add(one.group);
      W.dress(one.group);
      one.group.traverse((o) => (o.userData.keep = true)); // 여러 사람이 함께 쓰는 도형
      const who = { person: one, group: one.group, speed: 0 };
      s.folk.push(who);
      return who;
    };
    // 카메라 [자리, 보는 곳, 화각]. 납작한 폰에서는 위아래 글 상자가 장면을 덮어서 조금 물러난다. k: 지금 카메라에서 그쪽으로 가는 정도
    const aim = ([px, py, pz, tx, ty, tz, fov], k = 1) => {
      const far = innerHeight <= 430 && innerWidth > innerHeight * 1.5 ? 1.2 : 1;
      const tgt = V(tx, ty, tz).add(g.position);
      const pos = V(px - tx, py - ty, pz - tz).multiplyScalar(far).add(tgt);
      const now = W.rig.focus;
      W.rig.focus = now && k < 1 ? { pos: now.pos.clone().lerp(pos, k), tgt: now.tgt.clone().lerp(tgt, k), fov: now.fov + (fov - now.fov) * k } : { pos, tgt, fov };
    };
    // 마무리: 그 일을 하는 사람(물건이면 일터 이모)이 건물에서 걸어 나와, 만든 것을 들어 품에 안고 인사한다. 3초 안쪽
    // s.take: { to: 설 자리 [x, z], way: 돌아서 지나올 자리들, things(): 안을 것들, lift: 그만큼 더 높이 안기, seat: 앉을 높이(오른쪽을 보고 앉는다), cam: 이때의 카메라 }. false면 이미 나와 있다(버스 기사)
    const encore = () => (s.take === false ? tellNow({ done: true }) : enter(s.take ?? {}, () => tellNow({ done: true })));
    const enter = ({ to = [0.95, 0.1], way = [], things = () => [], lift = 0, seat, cam: view = [0, 1.7, 4.9, 0, 1.0, 0, 40] }, done) => {
      const who = person(W.M.JOB_NAMES?.includes(icon) ? icon : 'auntie');
      const { group, person: one } = who;
      const goal = V(to[0], 0, to[1]);
      const door = house.userData?.door ?? V(0, 0, 3.4);
      const from = house.localToWorld(V(door.x, 0, door.z - 1.3)).sub(g.position); // 문 앞에 서는 자리에서 한 걸음 안쪽
      from.set(from.x, 0, Math.min(from.z, -1.2));
      if (W.reduced) from.copy(goal);
      const end = () => job(0.02, () => {}, done, 1.05);
      const greet = () => {
        if (W.reduced) return end();
        if (seat) return one.play('wave', { duration: 1.3 }), end();
        job(0.5, (t) => (group.rotation.x = Math.sin(t * Math.PI) * 0.26), () => (one.play('wave', { duration: 1.3 }), end())); // 꾸벅, 그리고 손을 흔든다
      };
      const hug = () => {
        const list = things();
        one.setHold(list.length ? 'crate' : null); // 두 팔을 앞으로 내민 모습을 빌리고, 빈 상자 대신 만든 것을 안긴다
        let arms = null;
        group.traverse((o) => o.userData.name === 'crate' && (arms = o.parent));
        if (!arms) return greet();
        arms.clear();
        const box = new THREE.Box3();
        for (const o of list) box.expandByObject(o);
        const [wide, pivot] = [box.getSize(V()), new THREE.Group()];
        g.add(pivot);
        pivot.position.copy(box.getCenter(V()).setY(box.min.y).sub(g.position));
        pivot.updateMatrixWorld(true);
        for (const o of list) pivot.attach(o);
        arms.attach(pivot);
        const size = Math.min(1, 0.8 / Math.max(wide.x, wide.z), 0.6 / wide.y);
        const [p0, q0, k0, home] = [pivot.position.clone(), pivot.quaternion.clone(), pivot.scale.x, V(0, lift, Math.max(0, (wide.z * size) / 2 - 0.16))];
        job(0.45, (t) => {
          pivot.position.lerpVectors(p0, home, ease(t)).y += Math.sin(t * Math.PI) * 0.25;
          pivot.quaternion.slerpQuaternions(q0, STILL, ease(t));
          pivot.scale.setScalar(k0 + (size - k0) * ease(t));
        }, greet);
      };
      group.position.copy(from);
      one.setMood?.('happy');
      const road = [from, ...way.map(([x, z]) => V(x, 0, z)), goal];
      const legs = road.slice(1).map((b, i) => b.distanceTo(road[i]));
      const all = legs.reduce((a, b) => a + b, 0);
      who.speed = 1;
      let was = 0;
      job(0.8, (t) => {
        const [a, b] = [ease(was), ease(t)];
        aim(view, b < 1 ? (b - a) / (1 - a) : 1);
        was = t;
      });
      job(Math.max(0.05, all / (way.length ? 3 : 2.4)), (t) => {
        let [i, left] = [0, all * t];
        while (i < legs.length - 1 && left > legs[i]) left -= legs[i++];
        group.position.lerpVectors(road[i], road[i + 1], legs[i] ? Math.min(1, left / legs[i]) : 1);
        one.face(Math.atan2(road[i + 1].x - road[i].x, road[i + 1].z - road[i].z), !t);
      }, () => {
        who.speed = 0;
        if (seat) {
          one.sit?.();
          one.turn?.(-0.95); // 앞을 보고 앉아 고개만 이쪽으로
          group.scale.setScalar(0.6);
          job(0.25, (t) => (group.position.y = (seat - one.hip * 0.6) * ease(t)));
        }
        one.face(seat ? Math.PI / 2 : 0);
        hug();
      });
    };
    Object.assign(s, { job, tellNow });
    const ctx = { s, g, add, job, toss, pop, hop, glitter, plus, tell, tellNow, calm: W.reduced, person, enter, icon, colors, climate: isle.climate, side: SIDE[island], item: W.item };
    const cam = (KINDS[kind] ?? KINDS.pack)(ctx);

    // 카메라와 무대 사이에 선 주민은 잠깐 비켜 준다
    s.hidden = isle.residents.filter((r) => r.person && Math.abs(r.spot.x - sx) < 3.6 && r.spot.z > sz - 1.6 && r.spot.z < sz + 6.5);
    for (const r of s.hidden) {
      r.person.group.visible = false;
      r.wasCheer = r.cheerUntil;
      r.cheerUntil = Infinity; // 말풍선도 감춘다
    }
    s.back = [W.hero.island, W.hero.x, W.hero.z];
    W.placeHero(island, sx, sz + 6.2); // 주인공은 카메라 뒤에 선다(가위를 쥔 손이 곧 나다)
    aim(cam);
    W.shadowsDirty();
    tellNow();
    return { total: s.total, step: next, close, path };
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
    if (on.held) drop(); // 끌던 것이 있으면 제자리에 두고
    if (on.tool) {
      on.aim = spot.at.clone();
      on.snip = 1;
    }
    spot.act();
  }
  // 끌던 것을 놓는다. 담을 곳 위가 아니면 제자리로 돌아간다
  function drop(ray) {
    const s = on;
    const { q, obj, from, size, moved, trail } = s.held;
    s.held = null;
    if (s.tool) s.tool.visible = true;
    const near = (t) => ray.distanceToPoint(t.at) / t.r;
    const box = ray && moved && q.into().filter((t) => near(t) <= 1).sort((a, b) => near(a) - near(b))[0];
    // 던지기(q.fling): 손을 떼기 바로 전에 휙 움직인 쪽으로 날아간다. 천천히 끌다 중간에 놓아도 끌던 쪽으로 던져 준다
    if (ray && moved && q.fling) {
      const recent = trail.filter((x) => performance.now() - x.t < 160);
      const quick = recent.length > 1 ? recent.at(-1).p.clone().sub(recent[0].p).multiplyScalar(1000 / Math.max(16, recent.at(-1).t - recent[0].t)) : null;
      const slow = !box && obj.position.distanceTo(from) > 0.4 ? obj.position.clone().sub(from).multiplyScalar(2) : null;
      const v = quick?.length() > 1 ? quick : slow;
      if (v && q.fling(v, obj)) return;
    }
    if (box) return q.act(box, obj, ray);
    if (ray && !moved && (s.taps = (s.taps ?? 0) + 1) > 1) return q.act(undefined, obj);
    if (ray && !moved) s.tellNow({ note: 'drag' });
    const at = obj.position.clone();
    s.job(0.28, (t) => (obj.position.lerpVectors(at, from, ease(t)), obj.scale.setScalar(size)), () => q.back?.(obj));
  }
  // 손끝: 'down' 누름, 'drag' 누른 채 문지르거나 끎, 'up' 뗌, 'hover' 마우스만 지나감
  const v = new THREE.Vector3();
  const wall = new THREE.Plane();
  function point(ray, phase) {
    if (!on || on.ending) return;
    on.down = phase === 'down' || phase === 'drag';
    const local = ray.clone();
    local.origin.sub(on.g.position);
    if (on.tool) {
      on.aim = local.intersectPlane(on.face ?? wall.set(FRONT, -on.plane), V(0, 0, 0)) ?? on.aim; // face: 도구가 미끄러지는 면(꽃밭 바닥, 비스듬한 지붕)
    }
    if (on.grip) return phase === 'hover' ? undefined : on.grip(local, phase); // 긋기, 돌리기, 아무 데나 찍기는 장면이 손끝을 바로 받는다
    if (on.held) {
      const { obj, from, far, size, start, trail } = on.held;
      if (phase === 'down') return;
      if (phase === 'up') return drop(local);
      const at = local.at(far, V(0, 0, 0));
      if (!on.held.moved && at.distanceTo(start) < 0.09) return;
      on.held.moved = true;
      obj.position.copy(from).add(at.sub(start));
      obj.scale.setScalar(size * 1.12);
      trail.push({ t: performance.now(), p: obj.position.clone() });
      return;
    }
    if (phase === 'hover' || phase === 'up' || (phase === 'drag' && !on.rub)) return;
    let best = null;
    let score = Infinity;
    for (const q of on.spots) {
      if (!q.ok()) continue;
      const d = Math.min(...[q.at, ...(q.also?.() ?? [])].map((p) => local.distanceToPoint(p))); // also: 긴 물건은 어디를 잡아도 끌린다
      const r = q.r ?? on.reach;
      if (d > r || d / r + q.at.distanceTo(local.origin) * 0.1 >= score) continue;
      score = d / r + q.at.distanceTo(local.origin) * 0.1;
      best = q;
    }
    if (!best?.lift) return best && touch(best);
    const obj = best.lift();
    const far = obj.position.distanceTo(local.origin) * 0.86; // 놓인 것들보다 조금 앞에서 끌려 온다
    on.held = { q: best, obj, from: obj.position.clone(), size: obj.scale.x, far, start: local.at(far, V(0, 0, 0)), moved: false, trail: [] };
    if (on.tool) on.tool.visible = false;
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
    for (const f of s.folk) f.person.update(dt, { speed: f.speed });
    s.update(dt, s.time);
  }

  const first = () => !on?.ending && !on?.held && on?.spots.find((x) => x.ok() && !x.trap);
  // 던지는 길: 끌 것에서 목표 쪽으로 반 넘게만 휙
  const toward = (q) => [0, 0.08, 0.2, 0.34, 0.48, 0.62].map((t) => q.at.clone().lerp(q.into()[0].at, t));
  // 손가락 안내가 지나갈 길: 화면의 [가로, 세로](0~1). 자리가 하나면 톡톡 누르는 곳. 카메라가 아직 다가가거나 끌고 있을 때는 null
  // 긋기와 돌리기는 장면이 길(s.way)을 알려 준다. quick이면 휙 지나간다(던지기)
  function path() {
    const q = W.rig.focusK > 0.97 && first();
    if (!q) return null;
    const list = on.way?.() ?? (on.rub ? on.rub() : q.fling ? toward(q) : q.lift ? [q.at, q.into()[0].at] : [q.at]);
    return Object.assign(list.map((p) => p.clone().add(on.g.position).project(W.camera)).map((p) => [(p.x + 1) / 2, (1 - p.y) / 2]), { quick: !!q.fling });
  }

  // 시험용: 지금 눌러야 할 자리들(세계 좌표). 긋기, 돌리기, 던지기는 손끝이 지나갈 길
  const spots = () => {
    const q = first();
    const list = q && (on.way?.() ?? (q.fling ? toward(q) : on.spots.filter((x) => x.ok() && !x.trap).map((x) => x.at)));
    return list ? list.map((p) => p.clone().add(on.g.position)) : [];
  };

  // 시험용: 다음 것을 어디서 어디로 끌면 되나
  const haul = () => {
    const q = !on?.way?.() && !on?.ending && !on?.held && on?.spots.find((x) => x.ok() && !x.trap && x.lift);
    return q && !q.fling ? [q.at, q.into()[0].at].map((p) => p.clone().add(on.g.position)) : null;
  };

  return { open, point, update, close, spots, haul, reskin: () => on && W.skin(on.g), get on() { return !!on; } };
}

const KINDS = {
  ...MORE,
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
    s.rub = () => { // 손가락 안내: 남은 털의 이 끝에서 저 끝까지 문지른다
      const left = s.spots.filter((q) => q.ok()).map((q) => q.at);
      return [left[0], left.at(-1), left[0], left.at(-1)];
    };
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
      s.take = { to: [1.25, 0.15], things: () => [quilt] };
    };
    s.rest = 1.6;
    return [0.12, 1.72, 4.35, 0.12, 0.86, 0, 38];
  },

  // 잘 익은 것만 잡아 바구니로 끌어 온다. 덜 익은 것은 흔들리기만 한다
  pick({ s, add, job, toss, glitter, plus, tellNow, climate, side }) {
    const apple = climate === 'cold';
    const tree = add(H.fruitTree(LEAF[climate]));
    const sprig = H.fruitSprig(LEAF[climate]);
    const box = V(1.12 * side, 0, 1.45); // 등불이 선 쪽의 반대편
    const basket = add(H.bigBasket(0.44, 0.38), ...box);
    const halo = add(H.ring(0.46));
    halo.rotation.x = -Math.PI / 2;
    const hang = (list, color, trap) => list.map(([x, y], i) => {
      const fruit = add(H.fruitOn(color, { apple, green: trap }), x, y + 0.1, H.onTree(x, y) + 0.1);
      // 과일을 따도 남는 잔가지. 하나 걸러 좌우를 뒤집는다
      const twig = add(sprig.clone(), ...fruit.position);
      twig.rotation.z = Math.sin(i * 1.7 + x) * 0.35;
      twig.scale.x = i % 2 ? -1 : 1;
      fruit.rotation.z = Math.sin(i * 2.1) * 0.14;
      const at = V(x, y - 0.04, fruit.position.z);
      const q = { at, trap, r: 0.26, fruit, ok: () => !q.gone, into: () => [{ at: V(box.x, 0.45, box.z), r: 0.62 }] };
      if (!trap) q.lift = () => fruit;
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
      halo.visible = !!s.held;
      halo.position.set(box.x, 0.62 + Math.sin(t * 4) * 0.03, box.z);
      for (const q of s.spots) if (!q.gone && !q.trap) q.fruit.rotation.x = Math.sin(t * 1.6 + q.at.x * 5) * 0.05;
    };
    s.finish = () => {
      job(0.7, () => {}, () => {
        glitter(box.x, 0.8, box.z, 16);
        for (const o of [basket, ...s.spots.filter((q) => q.gone).map((q) => q.fruit)]) {
          const y0 = o.position.y;
          job(0.5, (t) => (o.position.y = y0 + Math.abs(Math.sin(t * Math.PI * 2)) * 0.22));
        }
      });
    };
    s.rest = 1.35;
    s.take = { to: [box.x, 0.75], things: () => [basket, ...s.spots.filter((q) => q.gone).map((q) => q.fruit)] };
    return [0, 1.85, 5.0, 0, 0.93, 0, 41];
  },

  // 반찬은 여덟 가지인데 칸은 다섯 개. 접시에서 끌어다 도시락에 놓으면 다음 빈칸에 담긴다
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
    s.reach = 0.34; // 폰에서는 접시가 손톱만 하다. 빗나가도 가까운 접시가 집힌다
    H.DISHES.forEach(([name], i) => {
      const x = (i - 3.5) * 0.385;
      const bowl = add(H.dishBowl(name, lite), x, 0.8, -0.52);
      const lift = () => {
        const big = H.SLOTS[s.count][2] > 1; // 큰 칸에는 늘리지 않고 같은 것을 더 많이 담는다
        const bite = add(H.food(name, lite, big), x, 0.86, -0.52);
        if (big) bite.scale.setScalar(0.6);
        return bite;
      };
      s.spots.push({
        at: V(x, 0.9, -0.52), ok: () => s.count < s.total, name, lift, back: (bite) => bite.removeFromParent(), into: () => [{ at: V(O.x, O.y + 0.1, O.z), r: 0.62 }],
        act(_, bite = lift()) {
          const k = s.count;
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
    s.rest = 1.75;
    s.take = { to: [0, -1.15], lift: 0.24, things: () => [box, lid, ...placed], cam: [0, 2.1, 3.6, 0, 1.05, -0.3, 40] };
    return [0, 3.5, 2.75, 0, 0.72, 0.1, 38];
  },

  // 옆에 놓인 도구를 끌어다 빛나는 고리에 댄다: 가슴에 청진기 → 뜨거운 이마에 수건 → 긁힌 무릎에 반창고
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
    const plan = ['heart', 'head', 'foot'];
    const rest = V(1.12, 0.92, 1.0); // 도구가 기다리는 자리
    s.total = plan.length;
    const spotOf = (k) => V(...H.TEDDY[k]);
    const lay = (k) => {
      const tool = tools[k];
      tool.visible = true;
      if (k === 'head') tool.rotation.x = -0.55;
      job(0.3, (t) => tool.position.copy(rest).x += (1 - ease(t)) * 1.2);
    };
    lay(plan[0]);
    const now = { at: rest, r: 0.42, ok: () => s.count < s.total && !s.wait, lift: () => tools[plan[s.count]], into: () => [{ at: spotOf(plan[s.count]), r: 0.5 }] };
    now.act = () => {
      const k = plan[s.count];
      const tool = tools[k];
      const to = spotOf(k);
      const from = tool.position.clone();
      s.wait = true; // 다음 도구가 나올 때까지
      job(0.28, (t) => tool.position.lerpVectors(from, to, ease(t)), () => k !== 'heart' && bear.bear.attach(tool)); // 붙인 것은 곰이 뛸 때 함께 움직인다
      if (k === 'heart') {
        // 두근 두근: 몸이 살짝 부풀고 고리 빛이 튄다
        for (const wait of [0.3, 0.85, 1.4]) job(0.45, (t) => bear.bear.scale.set(1 + 0.03 * Math.sin(t * Math.PI * 2), 1 + 0.025 * Math.sin(t * Math.PI * 2), 1 + 0.05 * Math.sin(t * Math.PI * 2)), () => glitter(to.x, to.y, to.z + 0.1, 4, '#ff9db0'), wait);
        job(0.3, (t) => tool.position.set(to.x + ease(t) * 2.6, to.y + ease(t) * 0.8, to.z + 0.6), () => (tool.visible = false), 1.95);
      } else {
        job(0.05, () => {}, () => {
          (k === 'head' ? bear.fever : bear.scratch).visible = false;
          glitter(to.x, to.y, to.z + 0.1, 9, '#bfe6ff');
        }, 0.3);
      }
      job(0.05, () => {}, () => {
        s.wait = false;
        plus({ stage: plan[Math.min(s.count + 1, s.total - 1)] });
        if (s.count < s.total) lay(plan[s.count]);
      }, k === 'heart' ? 2.2 : 0.75);
    };
    s.spots = [now];
    s.update = (dt, t) => {
      halo.visible = !s.ending && !s.wait;
      halo.position.copy(spotOf(plan[Math.min(s.count, s.total - 1)])).z += 0.16;
      halo.scale.setScalar(1 + 0.12 * Math.sin(t * 5));
      bear.bear.rotation.z = s.ending ? Math.sin(t * 7) * 0.06 : Math.sin(t * 1.3) * 0.02;
    };
    s.finish = () => job(0.05, () => {}, () => {
      bear.sad.visible = false;
      bear.smile.visible = true;
      job(1.0, (t) => (bear.bear.position.y = Math.abs(Math.sin(t * Math.PI * 3)) * 0.22));
      glitter(0, 1.9, 0.4, 16, '#ff9db0');
    }, 0.5);
    s.rest = 1.6;
    s.take = { to: [-1.45, 0.3], cam: [-0.25, 1.75, 4.6, -0.25, 1.0, 0.1, 40] };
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
    const empty = () => crates.flatMap((c, i) => (c.userData.full ? [] : [i])); // 아직 빈 상자
    const into = () => empty().map((i) => ({ i, at: V(crates[i].position.x, 0.3, crates[i].position.z), r: 0.55 }));
    const act = (box) => {
      const c = crates[box?.i ?? empty()[0]];
      const o = one;
      c.userData.full = o;
      toss(o, V(c.position.x, 0.12, c.position.z), { up: 0.9, spin: Math.PI * 2, dur: 0.62, size: 1.0, end: () => job(0.3, (t) => c.scale.set(1 + 0.07 * Math.sin(t * Math.PI), 1 - 0.12 * Math.sin(t * Math.PI), 1 + 0.07 * Math.sin(t * Math.PI)), () => glitter(c.position.x, 0.6, c.position.z, 6)) });
      if (empty().length) one = fresh();
      plus();
    };
    const ok = () => s.count < s.total;
    s.spots = [{ at: V(home.x, home.y + 0.25, home.z), r: 0.5, ok, lift: () => one, into, act }];
    s.update = (dt, t) => {
      const next = crates[empty()[0]];
      halo.visible = !!next;
      if (next) halo.position.set(next.position.x, 0.5 + Math.sin(t * 4) * 0.03, next.position.z);
      if (one && next) one.rotation.y = t * 0.9;
    };
    s.finish = () => crates.forEach((c, i) => job(0.5, (t) => (c.position.y = Math.abs(Math.sin(t * Math.PI)) * 0.2), null, 0.5 + i * 0.12));
    s.rest = 1.4;
    s.take = { to: [crates[1].position.x, 0.45], things: () => [crates[1], crates[1].userData.full], cam: [0, 2.0, 4.9, 0, 0.95, 0, 40] };
    return [0, 3.15, 4.3, 0, 0.32, 0.3, 38];
  },
};
