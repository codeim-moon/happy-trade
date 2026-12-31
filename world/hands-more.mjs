// 특산물마다 하나씩 있는 체험 열두 가지의 장면. 틀과 도구(ctx)는 hands.mjs의 KINDS와 같다. 모형은 models/hands-*.mjs
// 손짓이 저마다 다르다: 쓸기(꽃밭), 아무 데나 찍기(티셔츠), 이어 긋기(별자리), 던지기(튜브, 진돗개), 돌리기(페달, 운전대), 두드리기(실로폰, 못), 끌어 놓기(쉼터, 등, 책).
// 할 때마다 바로 달라지고, 틀리거나 늦어도 벌이 없다
import { THREE, ease } from './kit.mjs';
import * as H from './models/hands.mjs';
import { TUNE } from './models/hands-plan.mjs';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { sin, cos, PI, abs } = Math;
const isLite = (made) => { // 가벼운 화면은 add가 재질을 갈아 끼운다. 그때는 잔 조각을 덜 놓는다
  let lite = false;
  made.traverse((o) => (lite ||= !!o.material?.isMeshLambertMaterial));
  return lite;
};
// 살짝 눌렸다 돌아온다
const squash = (job, o, k = 0.12, dur = 0.3) => { const s = o.scale.x; job(dur, (t) => o.scale.set(s * (1 + k * 0.6 * sin(t * PI)), s * (1 - k * sin(t * PI)), s * (1 + k * 0.6 * sin(t * PI)))); };

// 물건을 둥글게 옮겨 놓으며 정해진 쪽으로 돌린다(던지는 toss는 빙글 돌고, 이것은 자리에 맞춰 놓인다)
const glide = (job, o, to, { rot = [0, 0, 0], up = 0.4, dur = 0.42, size = o.scale.x, end } = {}) => {
  const [from, r0, s0] = [o.position.clone(), o.rotation.toArray(), o.scale.x];
  job(dur, (t) => {
    const k = ease(t);
    o.position.lerpVectors(from, to, k).y += sin(t * PI) * up;
    o.rotation.set(...rot.map((r, i) => r0[i] + (r - r0[i]) * k));
    o.scale.setScalar(s0 + (size - s0) * k);
  }, end);
};

// 돌리기: 손끝이 center 둘레를 돈 만큼(라디안)을 spin에 알린다. 어디를 잡아도, 어느 쪽으로 돌려도 된다. 자전거 발판과 버스 운전대가 함께 쓴다
const turner = (center, spin) => {
  const wall = new THREE.Plane(V(0, 0, 1), -center.z);
  let was = null;
  return (ray, phase) => {
    const hit = phase !== 'up' && ray.intersectPlane(wall, V());
    if (!hit || Math.hypot(hit.x - center.x, hit.y - center.y) < 0.05) return void (was = null);
    const a = Math.atan2(hit.y - center.y, hit.x - center.x);
    const d = was == null || phase === 'down' ? 0 : ((a - was + PI * 3) % (PI * 2)) - PI;
    was = a;
    if (d) spin(d);
  };
};
// 둘레를 도는 길(손가락 안내와 시험이 따라간다)
const arc = (center, r, from, to, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return V(center.x + cos(a) * r, center.y + sin(a) * r, center.z); });

export const MORE = {
  // 물뿌리개를 누른 채 꽃밭 위를 쓸고 지나가면 지나간 자리마다 코스모스가 핀다
  plant({ s, add, job, pop, glitter, plus }) {
    const bed = add(H.flowerBed(), 0, 0, 0.1);
    const lite = isLite(bed);
    const [COLS, ROWS] = [8, 3];
    const Y = H.BED.y;
    // 같은 꽃은 도형 하나를 함께 쓴다
    const kinds = [0, 1, 2, 3, 4, 5].map((i) => H.cosmos(i, 0.5 + (i % 3) * 0.06, lite));
    const bud = H.sprout();
    let n = 0;
    const flower = (x, y, z, wait = 0) => {
      const o = add(kinds[n++ % kinds.length].clone(), x, y, z);
      o.rotation.y = sin(n * 2.3) * 0.3;
      o.userData.wave = x * 2;
      pop(o, 0.92 + 0.14 * sin(n * 1.7), wait);
      return o;
    };
    const grown = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const [x, z] = [(c - (COLS - 1) / 2) * 0.4 + (r % 2 ? 0.1 : -0.1), 0.1 + (r - 1) * 0.47];
      const young = add(bud.clone(), x, Y + 0.02, z);
      young.rotation.y = c * 1.9 + r;
      const q = {
        at: V(x, Y + 0.16, z), row: r, ok: () => !q.done,
        act() {
          q.done = true;
          job(0.2, (t) => young.scale.setScalar(Math.max(0.001, 1 - t)));
          grown.push(flower(x, Y, z, 0.12));
          glitter(x, Y + 0.3, z, 3, '#cdeffb');
          s.pour = 0.5;
          plus();
        },
      };
      s.spots.push(q);
    }
    s.total = s.spots.length;
    s.reach = 0.25;
    s.rub = () => [0, 1, 2].flatMap((r) => { // 손가락 안내: 남은 새싹을 지그재그로 쓴다
      const row = s.spots.filter((q) => q.ok() && q.row === r).map((q) => q.at);
      return r % 2 ? row.reverse() : row;
    });
    s.face = new THREE.Plane(V(0, 1, 0), -(Y + 0.16));
    s.hold = V(0.56, 0.5, 0);
    s.tool = add(H.wateringCan(), 1.2, 1.1, 0.9);
    const drops = Array.from({ length: lite ? 6 : 12 }, (_, i) => Object.assign(add(H.waterDrop()), { k: i / (lite ? 6 : 12) }));
    s.update = (dt, t) => {
      s.pour = s.down ? 0.25 : Math.max(0, (s.pour ?? 0) - dt);
      const lean = s.pour > 0 ? 0.5 : 0.06;
      s.tool.rotation.z += (lean - s.tool.rotation.z) * Math.min(1, dt * 12);
      const rose = s.tool.localToWorld(V(...H.ROSE)).sub(s.g.position);
      drops.forEach((o, i) => {
        o.k += dt * 2.6;
        if (o.k > 1) (o.k %= 1, o.userData.from = rose.clone().add(V(sin(i * 5) * 0.06, -0.03, cos(i * 5) * 0.06)));
        const from = o.userData.from;
        o.visible = !!from && s.pour > 0 && s.tool.visible;
        if (from) o.position.set(from.x + (from.x - rose.x + sin(i * 5) * 0.08 - 0.06) * o.k, from.y - (0.12 * o.k + 0.4 * o.k * o.k), from.z + cos(i * 5) * 0.08 * o.k);
      });
      for (const o of grown) o.rotation.z = sin(t * 1.7 + o.userData.wave) * 0.05;
    };
    s.finish = () => {
      // 울타리 너머 들길에도 줄지어 핀다
      for (let i = 0; i < (lite ? 8 : 16); i++) grown.push(flower((i % 8 - 3.5) * 0.46 + (i > 7 ? 0.2 : 0), 0, -0.9 - (i > 7 ? 0.3 : 0), 0.2 + i * 0.05));
      const pot = add(H.cosmosPot(lite), 0.75, 0, 1.25);
      pot.scale.setScalar(0.001);
      job(0.05, () => {}, () => (pop(pot, 0.95), glitter(0.75, 0.7, 1.4, 14)), 0.7);
      s.take = { to: [1.15, 1.0], way: [[2.1, -0.4]], things: () => [pot], cam: [0.1, 1.95, 5.3, 0.15, 0.85, 0.2, 40] };
    };
    s.rest = 1.5;
    return [0, 2.75, 4.15, 0, 0.2, 0.32, 38];
  },

  // 도장을 고르고 티셔츠의 마음에 드는 곳을 톡 누르면 그 자리에 무늬가 찍힌다. 정해진 자리가 없다
  stamp({ s, add, job, glitter, plus, tell, tellNow, calm }) {
    add(H.clothRack(), 0, 0, -0.1);
    const shirt = add(new THREE.Group(), 0, H.RACK, -0.1);
    shirt.add(add(H.teeShirt()));
    const lite = isLite(shirt);
    const front = H.SHIRT.z - 0.1;
    const Y = 0.62;
    add(H.stampShelf(), 0, 0, 1.1);
    const pads = H.MOTIFS.map((name, i) => {
      const x = (i - 1.5) * 0.58;
      const o = add(H.stamper(name), x, Y, 1.08);
      o.rotation.x = -0.3;
      return { name, o, at: V(x, Y, 1.1) };
    });
    const halo = add(H.ring(0.3, 0.032));
    let pick = 0;
    let sent = 0; // 찍으러 떠난 도장의 수. 세는 것(plus)은 옷에 닿을 때 한다
    s.total = 8;
    // 도와줘요로 찍을 때와 손가락 안내가 가리킬 자리
    const PLACES = [[-0.2, 0.18], [0.22, 0.24], [0.02, -0.1], [-0.27, -0.32], [0.28, -0.3], [0.3, -0.02], [-0.3, -0.06], [0.02, -0.42]];
    const print = (x, y) => {
      if (sent >= s.total) return;
      const n = sent++;
      const { name, o } = pads[pick];
      const [W, T] = H.SHIRT.body;
      const spot = V(Math.max(-W + 0.1, Math.min(W - 0.1, x)), Math.max(-T - 0.02, Math.min(T - 0.18, y)), H.SHIRT.z + 0.004 + n * 0.0012);
      const turn = sin(n * 2.7) * 0.22;
      const flying = add(H.stamper(name), ...o.position); // 고른 도장이 날아가 꾹 찍고 돌아온다
      const goal = V(spot.x, H.RACK + spot.y, front + 0.02);
      flying.rotation.copy(o.rotation);
      glide(job, flying, goal, { rot: [0, PI, turn], up: 0.1, dur: 0.2, end: () => {
        const ink = H.motif(name);
        ink.position.copy(spot);
        ink.rotation.z = -turn;
        shirt.add(ink);
        if (lite) add(ink, ...spot), shirt.add(ink);
        job(0.22, (t) => (shirt.position.z = -0.1 - 0.05 * sin(t * PI), shirt.rotation.x = -0.05 * sin(t * PI)));
        job(0.25, (t) => ink.scale.setScalar(1.25 - 0.13 * t));
        glitter(goal.x, goal.y, front + 0.15, 7, '#fff3c8');
        tell({ thud: 'thud' });
        plus();
        // 꾹 눌린 채로 아주 짧게 멈췄다가 돌아간다
        job(calm ? 0.01 : 0.07, () => {}, () => glide(job, flying, V(goal.x, goal.y - 0.1, 0.9), { rot: [0, PI, 0], up: 0, dur: 0.22, size: 0.001, end: () => flying.removeFromParent() }));
      } });
    };
    const wall = new THREE.Plane(V(0, 0, 1), -front);
    const onShirt = (ray) => {
      const hit = ray.intersectPlane(wall, V());
      return hit && abs(hit.x) < 0.95 && abs(hit.y - H.RACK) < 0.8 ? [hit.x, hit.y - H.RACK] : null;
    };
    let from = false;
    s.grip = (ray, phase) => {
      if (phase === 'down') {
        const pad = pads.findIndex((q) => ray.distanceToPoint(q.at) < 0.27);
        from = pad >= 0;
        if (from) return void ((pick = pad), squash(job, pads[pad].o, 0.14, 0.25));
        const hit = onShirt(ray);
        return hit ? print(...hit) : tellNow({ note: 'drag' });
      }
      if (phase !== 'up' || !from) return;
      from = false; // 도장을 끌어다 옷 위에서 놓아도 찍힌다
      const hit = onShirt(ray);
      if (hit) print(...hit);
    };
    s.spots = [{ get at() { const [x, y] = PLACES[sent % PLACES.length]; return V(x, H.RACK + y, front); }, ok: () => sent < s.total, act: () => ((pick = sent % 4), print(...PLACES[sent % PLACES.length])) }];
    s.update = (dt, t) => {
      pads.forEach(({ o }, i) => (o.position.y += (Y + (i === pick ? 0.07 : 0) - o.position.y) * Math.min(1, dt * 14)));
      halo.visible = !s.ending;
      halo.position.set(pads[pick].at.x, Y + 0.05, 1.0);
      halo.scale.setScalar(1 + 0.05 * sin(t * 5));
      shirt.rotation.z = sin(t * 1.3) * 0.012;
    };
    s.finish = () => job(1, (t) => (shirt.rotation.y = sin(t * PI * 2) * 0.3), () => glitter(0, 1.5, 0.3, 16), 0.45);
    s.rest = 1.5;
    s.take = { to: [1.0, 0.55], way: [[1.75, -0.4]], things: () => [shirt], cam: [0.1, 1.9, 5.0, 0.2, 0.95, 0.2, 40] };
    return [0, 1.8, 4.9, 0, 0.98, 0.1, 40];
  },

  // 별에서 별로 손을 떼지 않고 이어 그으면 별자리가 된다. 선이 손끝을 따라온다
  stars({ s, add, job, glitter, plus, tellNow }) {
    const board = add(H.skyBoard(), 0, H.SKY.y, H.SKY.z);
    const lite = isLite(add(H.cabbageHill(false), 0, 0, 0.85));
    const Z = H.SKY.z + 0.05;
    const signs = H.SIGNS.map(({ stars, path }) => ({ path, stars: stars.map(([x, y]) => add(H.skyStar(), x, y, Z + 0.01)) }));
    const todo = signs.flatMap(({ stars, path }, k) => path.slice(1).map((b, i) => ({ k, last: i === path.length - 2, a: stars[path[i]].position, b: stars[b].position, stars })));
    s.total = todo.length;
    const halo = add(H.ring(0.13, 0.07));
    const line = add(H.beam('#FFF3C2'), 0, 0, Z);
    const draw = (o, a, b) => {
      o.position.set(a.x, a.y, Z);
      o.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
      o.scale.set(Math.max(0.001, Math.hypot(b.x - a.x, b.y - a.y)), 1, 1);
    };
    const link = () => {
      const { a, b, last, stars } = todo[s.count];
      draw(add(H.beam(), 0, 0, Z), a, b);
      glitter(b.x, b.y, Z + 0.1, 4, '#fff0b0');
      if (last) stars.forEach((o, i) => job(0.6, (t) => o.scale.setScalar(1 + 0.6 * sin(t * PI)), () => glitter(o.position.x, o.position.y, Z + 0.1, 4, '#fff0b0'), i * 0.06));
      if (last) tip = null; // 다음 별자리는 새로 짚는다
      plus();
    };
    const wall = new THREE.Plane(V(0, 0, 1), -Z);
    let tip = null; // 지금 손끝이 있는 자리(긋는 동안)
    let slid = false;
    s.grip = (ray, phase) => {
      const hit = ray.intersectPlane(wall, V());
      if (phase === 'up' || !hit) {
        if (tip && !slid) tellNow({ note: 'drag' });
        return void (tip = null);
      }
      if (phase === 'down') slid = false;
      if (!tip) return void (hit.distanceTo(V(todo[s.count].a.x, todo[s.count].a.y, Z)) < 0.24 ? (tip = hit) : phase === 'down' && tellNow({ note: 'drag' }));
      const sweep = new THREE.Line3(tip, hit); // 빠르게 그어도 지나친 별을 놓치지 않는다
      tip = hit;
      while (s.count < s.total && tip) {
        const { x, y } = todo[s.count].b;
        const star = V(x, y, Z);
        if (sweep.closestPointToPoint(star, true, V()).distanceTo(star) > 0.17) break;
        slid = true;
        link();
      }
    };
    s.way = () => todo.slice(s.count).filter((q) => q.k === todo[s.count].k).flatMap((q, i) => (i ? [q.b] : [q.a, q.b])).map((q) => V(q.x, q.y, Z));
    s.spots = [{ get at() { return todo[Math.min(s.count, s.total - 1)].a; }, r: 0.24, ok: () => s.count < s.total, act: link }];
    s.update = (dt, t) => {
      const next = todo[s.count];
      halo.visible = !!next;
      line.visible = !!next && !!tip;
      signs.forEach(({ stars }, k) => stars.forEach((o, i) => {
        o.rotation.z = sin(t * 0.8 + i) * 0.12;
        o.visible = next ? k <= next.k : true; // 두 번째 별자리는 첫 번째를 다 이은 다음에 뜬다
      }));
      if (!next) return;
      const goal = tip ? next.b : next.a;
      halo.position.set(goal.x, goal.y, Z + 0.02);
      halo.scale.setScalar(1 + 0.16 * sin(t * 5));
      if (tip) draw(line, next.a, tip);
    };
    s.finish = () => signs.forEach(({ stars }) => stars.forEach((o, i) => job(1.2, (t) => o.scale.setScalar(1 + 0.45 * abs(sin(t * PI * 2))), null, 0.3 + i * 0.05)));
    s.rest = 1.3;
    s.take = { to: [1.25, 0.95], way: [[2.5, -0.5]], cam: [0.1, 1.75, 5.2, 0.15, 1.12, 0, 40] };
    return [0, 1.55, 4.4, 0, 1.08, 0, 38];
  },

  // 튜브를 휙 던져 물에 뜬 인형에게 준다. 던진 쪽에서 가장 가까운 인형에게 저절로 맞는다
  ring({ s, add, job, toss, glitter, plus, side }) {
    const lite = isLite(add(H.beachMat(), 0, 0, 1.5));
    const cove = add(H.cove(lite), 0, 0, -0.1);
    const friends = [['rabbit', -1.3, 0.12], ['bear', -0.66, -0.42], ['duck', 0.02, 0.2], ['pig', 0.68, -0.4], ['cat', 1.32, 0.1]].map(([name, x, z], i) => {
      const o = add(H.doll(name, { arms: 'up', lite }), x, 0, z - 0.1);
      return { o, i, at: V(x, 0.42, z - 0.1), a: Math.atan2(z, x) };
    });
    const alone = () => friends.filter((f) => !f.ring);
    const halo = add(H.ring(0.34, 0.055));
    halo.rotation.x = -PI / 2;
    s.total = friends.length;
    ['#EF6A5A', '#F4B63C', '#4FA9D8', '#6BBE7A', '#C583D1'].forEach((color, i) => {
      const o = add(H.swimRing(color, { lite }), (i - 2) * 0.54, 0.03, 1.5);
      const q = {
        at: V((i - 2) * 0.54, 0.12, 1.5), r: 0.32, ok: () => !q.gone, lift: () => o,
        into: () => alone().map((f) => ({ f, at: f.at, r: 0.42 })),
        fling(v, obj) {
          if (v.y < 0.2) return false;
          const off = (f) => abs(Math.atan2(f.at.x - obj.position.x, 1.5) - Math.atan2(v.x, v.y));
          q.act({ f: alone().sort((a, b) => off(a) - off(b))[0] });
          return true;
        },
        act(box = q.into()[0]) {
          const { f } = box;
          q.gone = true;
          f.ring = o;
          toss(o, V(f.at.x, 0.62, f.at.z), { up: 0.75, spin: 0, dur: 0.55, size: 1, end: () => {
            f.o.attach(o);
            const y = o.position.y;
            job(0.28, (t) => (o.position.y = y + (0.1 - y) * ease(t)), () => {
              glitter(f.o.position.x, 0.3, f.o.position.z + 0.15, 9, '#ffffff');
              f.joy = 1;
            });
          } });
          plus();
        },
      };
      s.spots.push(q);
    });
    s.update = (dt, t) => {
      for (const { o, i, a, ...f } of friends) {
        const me = friends[i];
        me.joy = Math.max(0, (me.joy ?? 0) - dt * 0.9);
        o.position.y = (me.ring ? 0.0 : -0.09) + sin(t * 1.8 + i * 1.3) * 0.022 + abs(sin(t * 9)) * 0.14 * me.joy;
        o.rotation.set(0, sin(t * 0.7 + i) * 0.22, sin(t * 1.5 + i) * (me.ring ? 0.05 : 0.09));
        if (!s.ending) continue;
        s.swim = (s.swim ?? 0) + dt / friends.length;
        const k = a + ease(Math.min(1, s.swim / 1.2)) * 0.5; // 튜브를 타고 한 바퀴 돌 듯 떠다닌다
        o.position.x = f.at.x + (cos(k) - cos(a)) * 0.6;
        o.position.z = f.at.z + (sin(k) - sin(a)) * 0.3;
      }
      cove.userData.water.position.y = sin(t * 1.4) * 0.008;
      const next = alone()[0];
      halo.visible = !!next;
      if (next) halo.position.set(next.at.x, 0.13 + sin(t * 4) * 0.01, next.at.z);
    };
    s.finish = () => friends.forEach((f, i) => job(0.02, () => {}, () => (f.joy = 1.2), 0.5 + i * 0.08));
    s.rest = 1.6;
    const big = add(H.swimRing('#E8432F', { rope: true, lite }), 1.5 * side, 0, -1.25); // 안전 요원의 구조 튜브
    s.take = { to: [1.0 * side, -1.35], things: () => [big], cam: [0, 2.1, 4.7, 0, 0.55, -0.3, 40] };
    return [0, 2.6, 4.6, 0, 0.1, 0.42, 38];
  },

  // 운전대를 좌우로 돌리면 버스가 바닷가 길을 달린다. 정류장마다 저절로 서고 손님이 폴짝 탄다
  bus({ s, add, job, toss, glitter, plus, enter }) {
    const bus = add(H.seaBus(), 0.05, 0, -0.35);
    const lite = isLite(bus);
    const sea = add(H.seaView(lite), 1.6, 0, -1.2);
    const road = [[H.dolhareubang(lite), -2.4], [H.roadTree(1, lite), -0.4], [H.roadTree(2, lite), 2.2]].map(([o, x]) => ({ o: add(o, x, 0, -1.0), x }));
    const sign = add(H.busSign(), 9, 0, 0.42);
    const wheel = add(H.steerWheel(), 0, 0.5, 1.75);
    wheel.rotation.x = -0.32;
    const hub = V(0, 0.54, 1.8);
    const guests = ['rabbit', 'pig', 'frog', 'bear'].map((name, i) => ({ o: add(H.doll(name, { lite, arms: 'up' }), 9, 0.02, 0.5), seat: H.SEATS[i] + 0.07 }));
    s.total = guests.length;
    const GAP = 3.1; // 정류장에서 정류장까지
    const LAP = 7.2; // 길가의 것이 한 바퀴 돌아 제자리로 오는 거리
    const DOOR = 0.75; // 손님이 기다리는 자리
    let far = 0;
    let lean = 0;
    s.wait = true;
    const drive = (d) => { // 운전대를 돌린 만큼 달린다
      lean = Math.max(-1.7, Math.min(1.7, lean + d));
      if (s.wait || s.count >= s.total) return;
      far = Math.min(far + abs(d) * 0.7, GAP * (s.count + 1));
      if (far < GAP * (s.count + 1)) return;
      s.wait = true;
      const { o, seat } = guests[s.count];
      toss(o, V(seat, 0.6, -0.33), { up: 0.8, spin: 0, dur: 0.55, size: 0.86, end: () => {
        bus.attach(o);
        job(0.35, (t) => (bus.position.y = -0.035 * sin(t * PI))); // 무게에 살짝 내려앉는다
        glitter(seat, 1.3, 0.1, 7);
        s.wait = false;
        plus();
      } });
    };
    s.grip = turner(hub, drive);
    s.way = () => (s.wait || s.ending ? null : [...arc(hub, 0.34, 2.5, 0.64, 10), ...arc(hub, 0.34, 0.64, 2.5, 10), ...arc(hub, 0.34, 2.5, 0.64, 10)]);
    s.spots = [{ at: hub, ok: () => !s.wait && s.count < s.total, act: () => { let was = 0; job(1.1, (t) => (drive(sin(t * PI * 2) * 0.25 + (t - was) * 4.6), (was = t))); } }];
    s.update = (dt, t) => {
      if (s.ending) far += dt * 3.4;
      if (!s.down) lean *= Math.exp(-dt * 5); // 손을 놓으면 운전대가 가운데로 돌아온다
      wheel.rotation.z = lean;
      const speed = (far - (s.was ?? 0)) / Math.max(dt, 1e-3);
      s.was = far;
      bus.rotation.z = sin(t * 13) * 0.004 * Math.min(1, speed);
      bus.rotation.y = lean * 0.05;
      for (const w of bus.userData.wheels) w.rotation.z = -far / 0.226;
      sea.position.x = 1.6 - far * 0.17;
      for (const { o, x } of road) o.position.x = ((((x - far * 0.8 + LAP / 2) % LAP) + LAP) % LAP) - LAP / 2;
      const next = GAP * (s.count + 1) - far;
      sign.position.x = (s.count < s.total ? next : -(far - GAP * s.count)) + DOOR + 0.42;
      if (!s.wait && s.count < s.total) guests[s.count].o.position.set(DOOR + next, 0.02 + abs(sin(t * 5)) * 0.05, 0.5);
      guests.forEach(({ o }, i) => i < s.count && (o.rotation.z = sin(t * 5 + i) * 0.05));
    };
    enter({ to: [1.08, -0.4], seat: 0.62, cam: [0, 1.85, 5.1, 0, 0.62, 0.1, 38] }, () => (s.wait = false)); // 기사가 먼저 탄다
    s.finish = () => { job(0.3, (t) => wheel.scale.setScalar(Math.max(0.001, 1 - t))); s.folk[0]?.person.play('wave', { duration: 2 }); };
    s.rest = 2.2;
    s.take = false;
    return [0, 1.85, 5.1, 0, 0.62, 0.1, 38];
  },

  // 소나무 판자 두 장을 빈 곳에 맞추고, 못 네 개를 망치로 세 번씩 두드려 박는다. 다 되면 기술자가 나와 연장 상자를 챙긴다
  roof({ s, add, job, glitter, plus, tell, calm, side }) {
    const { angle } = H.ROOF;
    const bench = add(H.sawBench(2.1), -0.3 * side, 0, 1.5);
    const lite = isLite(bench);
    add(H.oldRoof(lite));
    add(H.stump(), 1.6 * side, 0, 1.2);
    const box = add(H.toolBox(lite), 1.6 * side, 0.3, 1.2);
    box.rotation.y = -0.25 * side;
    const [home, tilt] = [V(1.52 * side, 0.72, 1.24), [0, 0, -0.35 * side]];
    const tool = add(H.clawHammer(), ...home);
    tool.rotation.set(...tilt);
    const halo = add(H.ring(0.2, 0.09));
    halo.rotation.x = angle - PI / 2;
    const gaps = H.GAPS.map(([x, v]) => ({ x, v, at: H.onRoof(x, v, 0.08) }));
    const open = () => gaps.filter((q) => !q.plank);
    const HITS = 3;
    s.total = gaps.length + gaps.length * 2 * HITS;
    s.spots = gaps.map((_, i) => {
      const x = (i - 0.5) * 0.9 - 0.3 * side;
      const o = add(H.pinePlank(i + 1, lite), x, 0.37, 1.5);
      const q = {
        at: V(x, 0.42, 1.5), r: 0.4, ok: () => !q.gone, lift: () => o, obj: o,
        into: () => open().map((gap) => ({ gap, at: gap.at, r: 0.46 })),
        act({ gap } = q.into()[0]) {
          q.gone = true;
          gap.plank = o;
          glide(job, o, H.onRoof(gap.x, gap.v, 0.05), { rot: [angle, 0, 0], up: 0.3, size: 1, end: () => {
            glitter(gap.at.x, gap.at.y + 0.1, gap.at.z + 0.1, 6, '#ffe2a8');
            [-1, 1].forEach((k) => nail(gap, gap.x + k * 0.23));
            if (open().length) return;
            tool.rotation.set(angle, 0, tool.rotation.z);
            Object.assign(s, { tool, aim: s.spots.find((n) => n.nail).at.clone() }); // 망치가 손에 들어온다
          } });
          plus();
        },
      };
      return q;
    });
    function nail(gap, x) {
      const o = add(H.ironNail(), ...H.onRoof(x, gap.v, 0.075));
      o.rotation.x = angle;
      o.scale.setScalar(1.7);
      let hits = 0;
      const n = {
        nail: true, at: H.onRoof(x, gap.v, 0.16), r: 0.24, ok: () => !open().length && s.tool === tool && hits < HITS,
        act() {
          hits++;
          const deep = hits === HITS; // 못이 다 들어가는 한 번
          const final = s.count + 1 >= s.total; // 맨 마지막 한 번만 크게 들었다가 느리게 친다
          const mine = ++beat;
          big = final && !calm;
          if (big) s.snip = 1 + LIFT * 5; // 틀이 1초에 5씩 줄인다: LIFT초 동안 더 든다
          job(0.07, () => {}, () => { // 망치가 닿는 때: 못 · 판자 · 낮은 소리 · 나무 조각을 여기에 모은다
            o.position.copy(H.onRoof(x, gap.v, 0.075 - 0.047 * hits));
            job(deep ? 0.24 : 0.14, (t) => gap.plank.position.copy(H.onRoof(gap.x, gap.v, 0.05 - (deep ? 0.03 : 0.014) * sin(t * PI))));
            glitter(n.at.x, n.at.y, n.at.z + 0.08, deep ? 9 : 3, '#fff0b8');
            glitter(n.at.x, n.at.y, n.at.z + 0.08, final ? 12 : deep ? 7 : 4, CHIPS[hits % CHIPS.length]);
            tell({ thud: final ? 'slam' : 'thud' });
            // 닿은 채로 아주 짧게 멈춘다. 맨 마지막은 멈춘 뒤에 센다(먼저 세면 치기도 전에 망치가 상자로 돌아간다)
            job(calm ? 0.01 : final ? 0.19 : 0.07, () => { if (beat === mine) s.snip = 0.73; }, final ? plus : null);
          }, big ? LIFT : 0);
          if (!final) plus();
        },
      };
      s.spots.push(n);
    }
    const [LIFT, CHIPS] = [0.26, ['#c98d4e', '#a86a36', '#f0cf94']]; // 크게 드는 시간(초), 튀는 나무 조각의 색
    let [beat, big] = [0, false];
    tool.userData.open = (k) => { // 톡 내려쳤다가 든다. k가 0보다 작은 동안은 더 높이 든다(마지막 한 번)
      const high = big ? 1.3 : 0.75;
      tool.rotation.z = PI / 2 - (k < 0 ? 0.75 + (high - 0.75) * (1 + k / (LIFT * 5)) : k < 0.35 ? high * (1 - k / 0.35) : (0.75 * (k - 0.35)) / 0.65);
    };
    s.face = new THREE.Plane().setFromNormalAndCoplanarPoint(V(0, cos(angle), sin(angle)), H.onRoof(0, 0, 0.14));
    s.hold = V(0.29, 0, 0).add(H.onRoof(0, 0, 0.17)).sub(H.onRoof(0, 0, 0));
    s.update = (dt, t) => {
      const next = open()[0] ?? s.spots.find((n) => n.nail && n.ok());
      halo.visible = !!next;
      if (next) (halo.position.copy(next.at), halo.scale.setScalar((next.nail ? 0.75 : 1) * (1 + 0.1 * sin(t * 5))));
      for (const { gone, obj } of s.spots) if (obj && !gone) obj.rotation.x += ((obj === s.held?.obj ? angle : 0) - obj.rotation.x) * Math.min(1, dt * 9); // 들면 지붕 기울기로 눕는다
    };
    s.finish = () => {
      s.tool = null; // 손에서 놓아 상자로 돌려보낸다
      glide(job, tool, home, { rot: tilt, up: 0.8, dur: 0.6, end: () => glitter(home.x, 0.9, 1.3, 10) });
    };
    s.rest = 0.9;
    s.take = { to: [1.75 * side, 0.45], way: [[2.15 * side, -0.75]], things: () => [box, tool], cam: [0.35 * side, 2.0, 5.7, 0.4 * side, 0.92, 0.2, 40] };
    return [0, 2.5, 5.05, 0, 0.6, 0.42, 38];
  },

  // 빛나는 건반을 차례로 두드리면 '작은 별'이 된다. 다른 건반을 쳐도 소리가 난다
  music({ s, add, job, glitter, plus, tellNow, side }) {
    const Z = 0.42;
    const frame = add(H.xyloFrame(), 0, 0, Z);
    const lite = isLite(frame);
    add(H.pineTree(2.3, 1, lite), -2.05, 0, -0.75);
    add(H.pineTree(2.0, 3, lite), 2.1, 0, -0.85);
    const crowd = ['rabbit', 'bear', 'frog'].map((name, i) => add(H.doll(name, { lite, arms: 'up' }), (i - 1) * 0.82 - 0.3 * side, 0.36, -0.72));
    const halo = add(H.ring(0.12, 0.09));
    halo.rotation.x = -PI / 2;
    s.total = TUNE.length;
    H.KEYS.forEach((k, i) => {
      const o = add(H.toneBar(i, lite), k.x, 0.71, Z);
      const hit = () => {
        job(0.22, (t) => (o.position.y = 0.71 - 0.035 * sin(t * PI)));
        const mark = add(H.noteMark(H.keyColor(i)), k.x, 0.9, Z);
        job(1.1, (t) => {
          mark.position.set(k.x + 0.12 * sin(t * 5 + i), 0.9 + t * 1.0, Z - t * 0.5);
          mark.scale.setScalar(t < 0.2 ? t * 5 : 1 - ((t - 0.2) / 0.8) ** 3);
        }, () => (mark.visible = false));
        const friend = crowd[s.count % 3];
        job(0.4, (t) => (friend.position.y = 0.36 + sin(t * PI) * 0.12));
      };
      const spot = (dz) => ({
        at: V(k.x, 0.75, Z + dz), r: 0.18, ok: () => true,
        get trap() { return dz !== 0 || TUNE[s.count] !== i; },
        act() {
          hit();
          if (TUNE[s.count] !== i) return tellNow({ tone: i });
          s.beat = 0;
          plus({ tone: i });
        },
      });
      s.spots.push(spot(0), spot(0.3), spot(-0.3));
    });
    s.plane = Z;
    s.hold = V(0, 0.1, 0.08);
    s.tool = add(new THREE.Group().add(H.mallet()), 0.6 * side, 1.0, Z + 0.4);
    s.tool.userData.open = (k) => (s.tool.children[0].position.y = 0.2 * k);
    s.beat = 0;
    s.update = (dt, t) => {
      s.beat += dt;
      const k = H.KEYS[TUNE[s.count]];
      halo.visible = !!k && s.beat > 0.16; // 같은 건반을 두 번 칠 때도 다시 빛난다
      if (k) (halo.position.set(k.x, 0.77, Z), halo.scale.setScalar(1 + 0.14 * sin(t * 6)));
      crowd.forEach((o, i) => (o.rotation.z = sin(t * 2.4 + i) * 0.06));
    };
    s.finish = () => crowd.forEach((o, i) => job(1.3, (t) => (o.position.y = 0.36 + abs(sin(t * PI * 3)) * 0.2), () => glitter(o.position.x, 1.0, -0.5, 6), 0.3 + i * 0.1));
    s.rest = 1.2;
    s.take = { to: [1.3 * side, -0.35], cam: [0.1 * side, 1.9, 4.9, 0.1 * side, 0.92, 0, 40] };
    return [0, 2.75, 3.75, 0, 0.6, 0.16, 38];
  },

  // 바퀴 두 개를 끼운 다음, 발판을 빙글빙글 돌리면 자전거가 들길을 달린다
  bike({ s, add, job, hop, glitter, plus }) {
    const X = -0.05;
    const UP = 0.13; // 받침대에 올린 높이
    const stand = add(H.bikeStand(), X - 0.06, 0, -0.1);
    const lite = isLite(stand);
    const mat = add(H.workMat(2.5, 0.95), 0, 0, 1.02);
    const bike = add(new THREE.Group(), X, UP, -0.1);
    const crank = add(H.bikeCrank(), ...H.BIKE.crank, 0);
    bike.add(add(H.bikeFrame(lite)), crank);
    const rider = add(H.doll('rabbit', { lite }), -1.95, 0, 0.35);
    rider.scale.setScalar(0.8);
    const ROUNDS = 5;
    s.total = 2 + ROUNDS;
    const slots = ['rear', 'front'].map((k) => ({ x: H.BIKE[k][0], y: H.BIKE[k][1], at: V(X + H.BIKE[k][0], UP + H.BIKE[k][1], 0) }));
    const open = () => slots.filter((q) => !q.wheel);
    const halo = add(H.ring(0.46, 0.026));
    // 들길: 코스모스와 울타리가 뒤로 지나간다
    const [LAP, field] = [6.6, []];
    const flowers = [0, 1, 2].map((i) => H.cosmos(i, 0.55, true));
    const pole = H.fieldPost();
    for (let i = 0; i < 12; i++) field.push({ o: add((i % 4 ? flowers[i % 3] : pole).clone(), 0, 0, i % 4 ? -1.0 - (i % 2) * 0.16 : -1.25), x: i * (LAP / 12) });
    s.spots = [0, 1].map((i) => {
      const o = add(H.bikeWheel(lite), (i - 0.5) * 1.15, 0.13, 1.02);
      o.rotation.x = -1.2; // 눕혀 놓은 바퀴
      const q = {
        at: V((i - 0.5) * 1.15, 0.13, 1.02), r: 0.48, ok: () => !q.gone, lift: () => o, obj: o,
        into: () => open().map((slot) => ({ slot, at: slot.at, r: 0.55 })),
        act({ slot } = q.into()[0]) {
          q.gone = true;
          slot.wheel = o;
          glide(job, o, V(slot.at.x, slot.at.y, -0.1), { up: 0.1, size: 1, dur: 0.35, end: () => {
            bike.attach(o);
            glitter(slot.at.x, slot.at.y, 0.2, 8);
            if (!open().length) ready();
          } });
          plus();
        },
      };
      return q;
    });
    const hub = V(X + H.BIKE.crank[0], H.BIKE.crank[1], 0.15);
    let [far, coast, turned] = [0, 0, 0];
    const pedal = (d) => {
      crank.rotation.z += d;
      far += abs(d) * 0.36;
      coast = 1.6;
      turned += abs(d);
      if (turned < PI * 2) return;
      turned -= PI * 2;
      if (s.count < s.total) (plus(), glitter(hub.x + 0.9, 0.5, 0.2, 5, '#ffe9a8'));
    };
    // 받침대가 내려가고 토끼가 올라타면 달릴 준비 끝
    function ready() {
      s.wait = true;
      job(0.4, (t) => (stand.position.y = -0.7 * ease(t), mat.position.y = -0.1 * t, bike.position.y = UP * (1 - ease(t))), null, 0.2);
      rider.rotation.y = 0;
      glide(job, rider, V(X + H.BIKE.seat[0] - 0.02, H.BIKE.seat[1] + 0.02, -0.1), { rot: [0, PI / 2 - 0.45, 0], up: 0.9, dur: 0.7, end: () => {
        bike.attach(rider);
        s.wait = false;
        s.spots = [{ at: hub, ok: () => !s.wait && s.count < s.total, act: () => { let was = 0; s.wait = true; job(0.9, (t) => (pedal(-(t - was) * (PI * 2 + 0.01)), (was = t)), () => (s.wait = false)); } }];
        s.grip = turner(hub, pedal);
        s.way = () => arc(hub, 0.42, PI / 2, PI / 2 - PI * 2.12, 20);
      } });
    }
    s.update = (dt, t) => {
      const next = open()[0];
      halo.visible = !!next || (!!s.way && !s.ending);
      const at = next?.at ?? hub;
      halo.position.set(at.x, at.y, next ? 0 : 0.3);
      halo.scale.setScalar((next ? 1 : 0.86) * (1 + 0.04 * sin(t * 5)));
      for (const { obj, gone } of s.spots) if (obj && !gone) obj.rotation.x += ((obj === s.held?.obj ? 0 : -1.2) - obj.rotation.x) * Math.min(1, dt * 9); // 들면 바로 선다
      if (s.ending) (coast = 5, crank.rotation.z -= dt * 7);
      far += coast * dt;
      coast *= Math.exp(-dt * 2.4);
      for (const { wheel } of slots) if (wheel?.parent === bike) wheel.rotation.z = -far / H.BIKE.r;
      for (const { o, x } of field) o.position.x = ((((x - far) % LAP) + LAP) % LAP) - LAP / 2;
      if (s.way) bike.position.y = abs(sin(far * 2.4)) * 0.018;
    };
    s.finish = () => { hop(bike, 2, 0.12); glitter(X + 0.4, 1.55, 0.2, 14); };
    s.rest = 1.9;
    s.take = { to: [1.75, -0.35], cam: [0.15, 1.75, 5.2, 0.2, 0.92, 0, 40] };
    return [0, 1.95, 4.9, 0, 0.5, 0.15, 40];
  },

  // 접힌 의자에 천을 걸고, 끝을 옆으로 당겨 활짝 편 다음 바닷가에 놓는다
  camp({ s, add, job, glitter, plus, side }) {
    const shore = add(H.beach(), 0, 0, 0.1);
    const lite = isLite(shore);
    const { shut, open: wide, seat, back } = H.CHAIR;
    const chair = add(new THREE.Group(), -0.75 * side, 0.06, 0.55);
    const [right, left, bars, sit, lean] = [H.chairSide(1), H.chairSide(-1), H.chairBars(), H.seatCloth(lite), H.backCloth(lite)].map((o) => add(o));
    chair.add(right, left, bars, sit, lean);
    sit.visible = lean.visible = false;
    let gap = shut;
    const cloths = [0, 1].map((i) => add(H.foldedCloth(), (0.55 + i * 0.72) * side, 0.06, 1.05));
    const shade = add(H.parasol(lite), 1.55 * side, 0.03, -0.35);
    shade.rotation.z = -0.9 * side;
    shade.visible = false;
    const gulls = [0, 1, 2].map((i) => Object.assign(add(H.gull(), 0, 2, -1.2), { k: i }));
    const halo = add(H.ring(0.24, 0.08));
    const handle = add(new THREE.Group());
    s.total = 5;
    const at = (x, y, z) => chair.position.clone().add(V(x, y, z));
    const HOME = V(0.05 * side, 0.06, 0.15); // 파도가 보이는 자리
    const hang = (o, cloth) => { o.visible = false; cloth.visible = true; job(0.4, (t) => (cloth.scale.y = 1 + 0.25 * sin(t * PI))); };
    const steps = [
      { from: () => cloths[0].position, obj: cloths[0], to: () => at(0, seat, 0.15), do: () => hang(cloths[0], sit) },
      { from: () => cloths[1].position, obj: cloths[1], to: () => at(0, back, -0.2), do: () => hang(cloths[1], lean) },
      { from: () => at(gap * side, 0.8, 0.2), obj: handle, to: () => at(1.15 * side, 0.8, 0.2), do: () => { const g0 = gap; job(0.5, (t) => (gap = g0 + (wide - g0) * (1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2))); } },
      { from: () => at(0, 0.62, 0.1), obj: chair, to: () => HOME.clone().add(V(0, 0.62, 0.1)), do: () => glide(job, chair, HOME, { rot: [0, 0.16 * side, 0], up: 0.25, size: 1, end: () => { shade.visible = true; } }) },
      { from: () => V(1.2 * side, 0.55, -0.1), also: () => [0.3, 0.9, 1.5, 2.1].map((k) => V((1.55 + 0.783 * k) * side, 0.03 + 0.622 * k, -0.35)), obj: shade, to: () => V(0.78 * side, 1.3, -0.35), do: () => glide(job, shade, V(0.72 * side, 0.04, -0.42), { rot: [0, 0, -0.08 * side], up: 0.5, dur: 0.5, size: 1 }) },
    ];
    steps.forEach((q, i) => {
      const spot = {
        get at() { return q.from(); }, also: q.also, r: i > 2 ? 0.62 : 0.42, ok: () => s.count === i && !s.wait, lift: () => q.obj,
        into: () => [{ at: q.to(), r: i === 2 ? 0.75 : 0.62 }],
        act() {
          s.wait = true;
          const p = spot.into()[0].at;
          if (i < 2) glide(job, q.obj, p, { up: 0.15, dur: 0.22, size: 1, end: q.do });
          else q.do();
          job(0.02, () => {}, () => { glitter(p.x, p.y, p.z + 0.2, 9); s.wait = false; }, 0.55);
          plus();
        },
      };
      s.spots.push(spot);
    });
    s.update = (dt, t) => {
      const q = steps[s.count];
      if (s.held?.obj === handle) gap = Math.max(shut, Math.min(wide, shut + abs(handle.position.x - s.held.from.x) * 0.36)); // 당기는 만큼 펴진다
      else if (s.count === 2 && !s.wait) gap += (shut - gap) * Math.min(1, dt * 8);
      if (q && s.count === 2 && s.held?.obj !== handle) handle.position.copy(q.from());
      right.position.x = gap;
      left.position.x = -gap;
      for (const o of [bars, sit, lean]) o.scale.x = gap * 2;
      halo.visible = !!q && !s.wait;
      if (q) halo.position.copy(q.to()).z += 0.25;
      halo.scale.setScalar(1 + 0.1 * sin(t * 5));
      shore.userData.water.position.z = sin(t * 0.9) * 0.05;
      gulls.forEach((o) => {
        const a = t * 0.55 + o.k * 2.1;
        o.position.set(sin(a) * 1.9, 2.0 + 0.2 * o.k + 0.12 * sin(t * 1.3 + o.k), -1.1 - 0.35 * cos(a));
        o.rotation.y = cos(a) > 0 ? 0.25 : PI - 0.25;
        o.userData.wings.forEach((w, k) => (w.rotation.x = (k ? 1 : -1) * 0.45 * sin(t * 7 + o.k)));
      });
    };
    s.finish = () => { // 토끼 손님이 폴짝 앉아 쉰다
      const guest = add(H.doll('rabbit', { lite, arms: 'up' }), -1.7 * side, 0.05, 0.6);
      guest.scale.setScalar(0.001);
      job(0.2, (t) => guest.scale.setScalar(Math.max(0.001, 0.95 * t)), () => glide(job, guest, V(HOME.x, seat + 0.0, HOME.z + 0.12), { rot: [-0.12, 0.16 * side, 0], up: 0.8, dur: 0.55, end: () => glitter(HOME.x, 1.4, 0.5, 12) }), 0.55);
    };
    s.rest = 1.9;
    s.take = { to: [-1.05 * side, 0.1], cam: [0, 1.85, 5.2, 0, 1.0, 0, 40] };
    return [0, 2.05, 4.75, 0, 0.52, 0.15, 40];
  },

  // 색색 등을 줄에 끌어다 걸면 하나씩 불이 켜지고, 다 켜지면 인형 행렬이 지나간다
  lamps({ s, add, job, glitter, plus }) {
    add(H.lampLine());
    const bench = add(H.lampBench(), 0, 0, 1.1);
    const lite = isLite(bench);
    const hooks = H.HOOKS.map(([x, y, z]) => ({ x, y, z, at: V(x, y - 0.3, z) }));
    const free = () => hooks.filter((q) => !q.lamp);
    const halo = add(H.ring(0.2, 0.08));
    s.total = hooks.length;
    s.spots = H.LAMP_NAMES.map((name, i) => {
      const x = (i - 2.5) * 0.5;
      const o = add(H.festLamp(name), x, 0.98, 1.1);
      const q = {
        at: V(x, 0.62, 1.1), r: 0.32, ok: () => !q.gone, lift: () => o,
        into: () => free().map((hook) => ({ hook, at: hook.at, r: 0.4 })),
        act({ hook } = q.into()[0]) {
          q.gone = true;
          hook.lamp = o;
          glide(job, o, V(hook.x, hook.y - 0.03, hook.z), { up: 0.12, dur: 0.35, size: 1, end: () => {
            o.userData.light(true);
            o.userData.swing = 1;
            glitter(hook.x, hook.y - 0.3, hook.z + 0.2, 12, '#ffe08a');
          } });
          plus();
        },
      };
      return q;
    });
    const parade = [];
    s.update = (dt, t) => {
      const next = free()[0];
      halo.visible = !!next;
      if (next) (halo.position.copy(next.at), halo.scale.setScalar(1 + 0.1 * sin(t * 5)));
      hooks.forEach(({ lamp }, i) => {
        if (!lamp) return;
        lamp.userData.swing = Math.max(0.12, (lamp.userData.swing ?? 1) - dt * 0.6);
        lamp.rotation.z = sin(t * 3.4 + i) * 0.22 * lamp.userData.swing;
      });
      parade.forEach(({ o, k }) => {
        o.position.x += dt * 0.95;
        o.position.y = 0.32 + abs(sin(t * 6 + k)) * 0.1;
        o.rotation.z = sin(t * 6 + k) * 0.06;
      });
    };
    s.finish = () => { // 칠십리축제처럼 깃발을 든 행렬이 줄 뒤로 지나간다
      ['duck', 'rabbit', 'pig', 'bear', 'frog', 'cat'].forEach((name, i) => {
        const o = add(H.doll(name, { lite, arms: 'up' }), -1.3 - i * 0.66, 0.32, -0.72);
        o.rotation.y = 0.5;
        const flag = add(H.paradeFlag(['#E4473B', '#F6C445', '#2F62B5', '#2B9A8C', '#E8568C', '#F0873E'][i], i), 0.27, 0.24, 0.08);
        o.add(flag);
        parade.push({ o, k: i * 0.9 });
      });
      for (let i = 0; i < 5; i++) job(0.02, () => {}, () => glitter((i - 2) * 0.7, 1.9 + (i % 2) * 0.3, 0.1, 10, ['#ff9a8a', '#ffe08a', '#9ad4ff', '#a8e6a0', '#f7b0d8'][i]), 0.3 + i * 0.35);
    };
    s.rest = 2.4;
    s.take = { to: [1.0, 0.35], way: [[2.1, -0.5]], cam: [0, 1.85, 5.2, 0, 1.12, 0, 40] };
    return [0, 2.0, 4.95, 0, 1.02, 0.1, 40];
  },

  // 이야기 글에 맞는 그림을 골라 그 쪽에 놓는다. 다른 쪽 그림이면 제자리로 톡 돌아온다
  book({ s, add, job, pop, glitter, plus, tellNow }) {
    const lite = isLite(add(H.lunchTable(false)));
    const Y = 0.82;
    const pages = [0, 1, 2, 3].map((i) => add(H.storyPage(i), (i - 1.5) * 0.83, Y, -0.24));
    const halo = add(H.ring(0.2, 0.09));
    halo.rotation.x = -PI / 2;
    const placed = [];
    s.total = 4;
    [2, 0, 3, 1].forEach((story, k) => { // 그림은 섞어 놓는다
      const home = V((k - 1.5) * 0.83, Y + 0.01, 0.52);
      const o = add(H.storyCard(story), ...home);
      o.rotation.y = [0.08, -0.06, 0.05, -0.09][k];
      const q = {
        at: home.clone(), r: 0.36, ok: () => !q.gone, lift: () => o,
        get trap() { return story !== s.count; }, // 도와줘요와 손가락 안내는 맞는 그림을 가리킨다
        into: () => [{ at: pages[Math.min(3, s.count)].position, r: 0.5 }],
        act() {
          if (story !== s.count) {
            glide(job, o, home, { rot: [0, o.rotation.y, 0], up: 0.35, size: 1 });
            job(0.5, (t) => (o.rotation.z = sin(t * 22) * 0.12 * (1 - t)), null, 0.4);
            return tellNow({ note: 'order' });
          }
          q.gone = true;
          placed.push(o);
          const p = pages[story].position;
          glide(job, o, V(p.x, Y + 0.02, p.z - 0.045), { up: 0.25, size: 1, end: () => glitter(p.x, Y + 0.15, p.z, 9) });
          plus();
        },
      };
      s.spots.push(q);
    });
    s.update = (dt, t) => {
      halo.visible = s.count < s.total;
      if (halo.visible) halo.position.copy(pages[s.count].position).y += 0.05 + 0.01 * sin(t * 4);
      halo.scale.setScalar(1 + 0.08 * sin(t * 5));
    };
    s.finish = () => { // 네 쪽이 한데 모여 책이 된다
      const O = V(-0.5, Y, -0.1);
      [...pages, ...placed].forEach((o, i) => glide(job, o, O.clone().add(V(0, (i % 4) * 0.012, 0)), { up: 0.3, dur: 0.5, end: () => (o.visible = false) }));
      const made = add(H.storyBook(), -0.5, Y, -0.1);
      made.scale.setScalar(0.001);
      s.take = { to: [0.1, -1.0], lift: 0.02, things: () => [made], cam: [0, 2.1, 3.6, 0, 1.05, -0.3, 40] };
      job(0.02, () => {}, () => (pop(made, 0.95), glitter(-0.5, Y + 0.6, 0.2, 16)), lite ? 0.45 : 0.5);
    };
    s.rest = 1.5;
    return [0, 3.55, 2.95, 0, 0.72, 0.16, 38];
  },

  // 장난감을 휙 던지면 진돗개가 달려가 물어 온다. 장난감마다 노는 모습이 다르다
  dog({ s, add, job, glitter, plus }) {
    const mat = add(H.workMat(2.5, 0.6), 0, 0, 1.25);
    const lite = isLite(mat);
    const dog = add(H.jindo(undefined, { lite }), 0.1, 0, -0.35);
    const pal = add(H.jindo('#FBF1DC', { lite }), 1.35, 0, -0.75);
    dog.scale.setScalar(0.95);
    pal.scale.setScalar(0.82);
    pal.rotation.y = -0.45;
    const home = V(0.1, 0, -0.35);
    s.total = 6;
    let run = 0; // 달리는 정도(0~1)
    let joy = 0;
    const go = (to, dur, end) => { // 그쪽을 보고 달려간다
      const from = dog.position.clone();
      const [a0, a1] = [dog.rotation.y, Math.atan2(to.x - from.x, to.z - from.z)];
      const turn = ((a1 - a0 + PI * 3) % (PI * 2)) - PI;
      run = 1;
      job(dur, (t) => {
        dog.rotation.y = a0 + turn * ease(Math.min(1, t * 4));
        dog.position.lerpVectors(from, to, ease(t));
      }, () => ((run = 0), end()));
    };
    const { mouth, head, body } = dog.userData;
    // 장난감마다 노는 모습: 공은 톡톡 튀기고, 뼈는 엎드려 씹고, 밧줄은 흔들고, 원반은 뛰어올라 문다
    const PLAY = {
      ball: (t) => (dog.position.y = abs(sin(t * PI * 2)) * 0.16),
      bone: (t) => ((body.position.y = -0.24 * sin(t * PI)), (head.rotation.x = 0.35 * sin(t * PI) + 0.12 * sin(t * 30))),
      rope: (t) => (head.rotation.y = 0.55 * sin(t * PI * 6) * (1 - t * 0.4)),
      disc: (t) => ((dog.position.y = sin(t * PI) * 0.55), (dog.rotation.x = -0.35 * sin(t * PI))),
    };
    const halo = add(H.ring(0.24, 0.07));
    halo.rotation.x = -PI / 2;
    s.spots = H.TOYS.map((name, i) => {
      const nest = V((i - 1.5) * 0.64, 0.15, 1.25);
      const o = add(H.dogToy(name), ...nest);
      if (name === 'disc') o.rotation.x = 0.35;
      const [r0, size] = [o.rotation.toArray().slice(0, 3), 1];
      const q = {
        at: nest, r: 0.32, ok: () => !s.wait, lift: () => o, uses: 0,
        into: () => [{ at: V(-0.75 + i * 0.35, 0.3, -0.7), r: 0.7 }],
        fling(v, obj) {
          if (v.y < 0.2) return false;
          const power = Math.min(1, v.length() / 7); // 세게 던질수록 멀리
          const a = Math.max(-0.8, Math.min(0.8, Math.atan2(v.x, v.y)));
          q.act({ at: V(obj.position.x * 0.6 + sin(a) * (1.1 + power), 0, 0.2 - 0.75 * power - 0.35 * cos(a)) });
          return true;
        },
        act({ at } = { at: V(-0.9 + i * 0.6, 0, -0.55) }) {
          s.wait = true;
          q.uses++;
          const x = Math.max(-1.6, Math.min(1.5, at.x));
          // 개 바로 앞에 떨어지면 달려갈 거리가 없어서 던진 쪽으로 조금 더 굴러간다
          const land = V(abs(x - home.x) < 1 ? home.x + (x > home.x ? 1.05 : -1.15) : x, name === 'disc' ? 0.95 : 0.15, Math.max(-0.75, Math.min(0.3, at.z)));
          glide(job, o, land, { rot: name === 'disc' ? [0, 14, 0] : [9, 0, 3], up: 1.0, dur: 0.6, size });
          const bite = land.clone().setY(0);
          const off = bite.clone().sub(dog.position).setLength(0.5);
          job(0.02, () => {}, () => go(bite.clone().sub(off), 0.5, () => {
            job(0.12, (t) => (head.rotation.x = 0.8 * sin(t * PI / 2)), () => {
              mouth.attach(o);
              job(0.15, (t) => (o.position.multiplyScalar(1 - t), (head.rotation.x = 0.8 * (1 - t))), () => {
                o.rotation.set(0, 0, 0);
                job(0.7, PLAY[name], () => {
                  head.rotation.set(0, 0, 0);
                  dog.rotation.x = 0;
                  go(V(nest.x * 0.55, 0, 0.55), 0.55, () => { // 물어다 준다
                    s.g.attach(o);
                    glide(job, o, nest, { rot: r0, up: 0.25, dur: 0.3, size });
                    const turn = dog.rotation.y;
                    job(0.2, (t) => (dog.rotation.y = turn * (1 - t)));
                    joy = 1;
                    glitter(dog.position.x, 1.15, 0.8, 8, '#ffb3c6');
                    plus();
                    if (s.count >= s.total) return;
                    job(0.45, (t) => (dog.position.z = 0.55 + (home.z - 0.55) * ease(t)), () => (s.wait = false), 0.25);
                  });
                });
              });
            });
          }), 0.35);
        },
      };
      return q;
    });
    s.update = (dt, t) => {
      joy = Math.max(0, joy - dt * 0.6);
      [[dog, run], [pal, 0]].forEach(([d, k], n) => {
        d.userData.legs.forEach((leg, i) => (leg.rotation.x = k ? sin(t * 19 + (i % 3 ? PI : 0)) * 0.75 : 0));
        d.userData.tail.rotation.z = sin(t * (n ? 6 : 11) + n) * (0.3 + 0.25 * joy);
        if (!s.wait || n) d.userData.head.rotation.z = sin(t * 1.5 + n * 2) * 0.12;
      });
      if (run) dog.position.y = abs(sin(t * 19)) * 0.07;
      // 덜 던진 장난감부터 차례로 권한다
      if (!s.held) s.spots.sort((a, b) => a.uses - b.uses);
      halo.visible = !s.wait && !s.ending && !s.held;
      halo.position.set(s.spots[0].at.x, 0.05, 1.25);
    };
    s.finish = () => job(1.3, (t) => ((dog.position.y = abs(sin(t * PI * 3)) * 0.2), (pal.position.y = abs(sin(t * PI * 3 + 1)) * 0.14 * (1 - t))), null, 0.3);
    s.rest = 1.7;
    s.take = { to: [-1.05, 0.0], cam: [0, 1.75, 5.1, 0, 0.9, 0, 40] };
    return [0, 2.0, 4.5, 0, 0.4, 0.15, 38];
  },
};
