// 방 하나에 이어지는 창구. 학생 화면과 선생님 화면은 여기서 받은 방 객체만 쓴다.
//
//   const room = createLocalRoom({ island: 'A' });                         혼자 해 보기(서버 없이)
//   const room = await joinRoom({ code: '4821', world: 0, island: 'A' });   반 번호로 들어가기
//   const room = await createTeacherRoom({ worlds: 2 });                    선생님이 새 반 열기
//   const room = await openTeacherRoom({ code, key, session, savedAt });    선생님이 하던 반 잇기
//
//   room.session        지금 상태. lesson.mjs의 session 그대로(학생은 자기 바다만 자세히)
//   room.me             { role: 'team' | 'teacher', world, island }  서버에 이어진 모둠의 island는 처음 앉은 자리다(지역은 lesson.mjs의 islandOf)
//   room.presence       [{ A: 2, B: 0, C: 1, D: 1 }, …]  바다마다, 섬마다 들어온 기기 수
//   room.serverNow()    session.timer.endsAt과 견줄 지금 시각
//   room.send(msg)      { type:'act', action } 또는 { type:'answer', key, value }.
//                       끝나면 session에 이미 들어 있다. 안 되면 까닭을 우리말로 던지고 'error'로도 알린다
//   room.next?.()       다음 걸음. 혼자 해 보기와 선생님에게만 있다
//   room.on('change' | 'status' | 'error', fn) → 그만 듣는 함수
//   room.status         { state: 'online' | 'retry' | 'closed', tries, wait }
//   room.close()
import { makePlain } from './engine.mjs';
import { SCRIPT, STEP, apply, createSession, fastForward, firstOf, reviveSession, stepOf, tick, viewFor } from './lesson.mjs';

export class RoomError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'RoomError';
    this.code = code;
  }
}

const HERE = typeof document === 'undefined' ? 'http://localhost:4176/' : document.baseURI;
const WAITS = [1000, 2000, 4000]; // 끊기면 이만큼 쉬었다가 다시 잇는다
const SILENT = 40_000; // 서버는 15초마다 소식을 보낸다. 이만큼 조용하면 끊긴 것이다
// 이만큼 아무도 안 만진 창은 끊겨도 저절로 다시 잇지 않는다. 무료 서버는 깨어 있는 시간을 달마다 세서, 켜 둔 창 하나가 밤새 깨우면 안 된다.
const IDLE = 2 * 60 * 60_000;
const FAR = '서버에 닿지 않아요. 와이파이를 보고, 1분 뒤에 다시 눌러 주세요.'; // 쉬던 무료 서버는 깨어나는 데 1분쯤 걸린다

// 저장소가 막힌 브라우저에서도 게임은 되게 한다.
const box = {
  get(key) {
    try {
      return JSON.parse(sessionStorage.getItem(key));
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 새로고침하면 처음부터 할 뿐, 지금 하는 데는 문제가 없다
    }
  },
};

const newDevice = () => [...crypto.getRandomValues(new Uint8Array(12))].map((n) => n.toString(16).padStart(2, '0')).join('');
function deviceId() {
  const id = box.get('happy-trade-device') ?? newDevice();
  box.set('happy-trade-device', id);
  return id;
}

function shell(me) {
  const ears = { change: new Set(), status: new Set(), error: new Set() };
  return {
    me,
    session: null,
    presence: [],
    status: { state: 'online', tries: 0, wait: 0 },
    on(name, fn) {
      ears[name].add(fn);
      return () => ears[name].delete(fn);
    },
    emit(name, value) {
      for (const fn of [...ears[name]]) fn(value);
    },
  };
}

// ── 서버 없이 이 기기 안에서 도는 방 ─────────────────────────────────────
// startAt: 걸음 id나 순서. 앞의 날들은 컴퓨터가 대신 해 둔다.
// fresh: true면 간직한 것을 버리고 처음부터 한다.
export function createLocalRoom({ island = 'A', world = 0, worlds = 1, role = 'team', seed, picks, quakeIsland, startAt, session, village, fresh = false, store = role === 'team' ? 'happy-trade-solo' : null } = {}) {
  const team = role === 'team';
  const me = team ? { role, world, island } : { role: 'teacher', world: null, island: null };
  const room = shell(me);
  const seated = (s) => (team ? apply(s, { type: 'seat', world, island, who: 'team' }, Date.now(), { role: 'system' }) : s);

  const kept = store && !fresh && !session && startAt == null ? box.get(store) : null;
  let now = kept?.island === island ? reviveSession(kept.session) : null;
  room.resumed = !!now;
  if (!now) {
    now = session ?? seated(createSession({ worlds, picks, quakeIsland, seed: seed ?? 1 + Math.floor(Math.random() * 2 ** 31), now: Date.now() }));
    if (team) for (const w of now.worlds) makePlain(w.game); // 혼자 해 보기는 성질과 별 붙이기를 쓰지 않는다
    if (village) for (const w of now.worlds) w.game.towns = { [island]: village }; // 1차시 마을 만들기에서 지은 것과 포기한 것
    const index = Math.max(typeof startAt === 'string' ? (STEP[startAt]?.index ?? 0) : (startAt ?? 0), team ? firstOf(1) : 0); // 혼자 판에는 별 붙이기 걸음이 없어서 가장 앞이 1차시 낱말이다
    if (index > 0) now = fastForward(now, Math.min(index, SCRIPT.length - 1), Date.now());
  }

  function take(next) {
    now = next;
    room.session = viewFor(now, team ? world : null);
    if (store) box.set(store, { island, session: { ...now, undo: null } });
    room.emit('change', room);
  }
  async function run(msg, who) {
    try {
      take(apply(now, msg, Date.now(), who));
      return { ok: true };
    } catch (e) {
      room.emit('error', e);
      throw e;
    }
  }
  room.presence = now.worlds.map((_, w) => ({ A: 0, B: 0, C: 0, D: 0, ...(team && w === world ? { [island]: 1 } : {}) }));
  room.serverNow = () => Date.now();
  room.send = (msg) => run(msg, me);
  room.next = () => run({ type: 'next' }, { role: 'teacher' });
  room.as = (w, id, msg) => run(msg, { role: 'team', world: w, island: id }); // 가짜 반이 모둠 대신 움직일 때
  const clock = setInterval(() => {
    const next = tick(now, Date.now());
    if (next !== now) take(next);
  }, 1000);
  room.close = () => {
    clearInterval(clock);
    room.status = { state: 'closed', tries: 0, wait: 0 };
  };
  take(now);
  return room;
}

// ── 서버에 묻기 ──────────────────────────────────────────────────────
async function call(base, path, body) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 8000);
  let res;
  let data = null;
  try {
    res = await fetch(new URL(path, base), {
      signal: stop.signal,
      cache: 'no-store',
      ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
    data = await res.json().catch(() => null);
  } catch {
    throw new RoomError('offline', FAR);
  } finally {
    clearTimeout(timer);
  }
  if (data?.error) throw new RoomError(data.error.code, data.error.message);
  if (!res.ok || !data) throw new RoomError('noserver', '이 주소에는 반을 여는 서버가 없어요. 혼자 해 보기로 들어와 주세요.');
  return data;
}

// 들어가기 전에 번호가 맞는지, 바다가 몇 개인지, 섬마다 몇 대가 있는지 본다.
export const findRoom = (code, { base = HERE } = {}) => call(base, `api/rooms/${encodeURIComponent(code)}`);
export const whereToJoin = async ({ base = HERE } = {}) => (await call(base, 'api/where')).join;

async function connect({ base = HERE, device, code, key = null, me, session = null, savedAt = 0, idle = IDLE }) {
  const room = shell(me);
  Object.assign(room, { code, key, session, rev: 0 });
  let id = device ?? deviceId();
  let closed = false;
  let plain = false; // 눌러 담은 소식을 못 푸는 기기면 그냥 받는다
  let stalled = false;
  let line = null; // 지금 이어진 줄
  let heard = 0;
  let opened = false; // 서버가 대답을 시작했나
  let got = false; // 이 줄로 첫 소식을 받았나
  let ahead = 0; // 서버 시계가 내 시계보다 앞선 만큼
  let wake = () => {};
  let touched = Date.now(); // 이 창을 마지막으로 만진 때
  let started = null;
  const waiting = new Set();

  room.serverNow = () => Date.now() + ahead;
  const setStatus = (state, tries = 0, wait = 0) => {
    const changed = room.status.state !== state || room.status.tries !== tries;
    room.status = { state, tries, wait };
    if (changed) room.emit('status', room.status);
  };
  const setClock = (now) => {
    const gap = now - Date.now();
    ahead = got ? Math.max(ahead, gap) : gap; // 늦게 온 소식은 시계를 뒤로 돌리지 않는다
  };

  function hear(text) {
    let name = 'message';
    let body = '';
    for (const row of text.split('\n')) {
      if (row.startsWith('event:')) name = row.slice(6).trim();
      else if (row.startsWith('data:')) body += row.slice(5);
    }
    if (name === 'replaced') {
      // 탭을 복사하면 같은 기기 이름이 둘이 된다. 새 이름으로 다시 잇는다.
      id = newDevice();
      box.set('happy-trade-device', id);
      return;
    }
    if (!body) return;
    const data = JSON.parse(body);
    setClock(data.now);
    if (name !== 'message') return;
    got = true;
    Object.assign(room, { rev: data.rev, session: data.session, presence: data.presence });
    setStatus('online');
    for (const w of [...waiting]) if (data.rev >= w.rev) w.done();
    room.emit('change', room);
    started?.ok();
    started = null;
  }

  async function listen() {
    line = new AbortController();
    opened = got = false;
    heard = Date.now();
    const query = new URLSearchParams({ device: id, ...(key ? {} : { world: me.world, island: me.island }), ...(plain ? { plain: 1 } : {}) });
    let res;
    try {
      res = await fetch(new URL(`api/rooms/${room.code}/events?${query}`, base), { headers: key ? { 'x-room-key': room.key } : {}, signal: line.signal, cache: 'no-store' });
    } catch {
      throw new RoomError('offline', FAR);
    }
    if (!res.ok || !/event-stream/.test(res.headers.get('content-type') ?? '')) {
      const e = (await res.json().catch(() => null))?.error;
      throw new RoomError(e?.code ?? 'noserver', e?.message ?? '이 주소에는 반을 여는 서버가 없어요. 혼자 해 보기로 들어와 주세요.');
    }
    opened = true;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      heard = Date.now();
      text += decoder.decode(value, { stream: true });
      for (let cut; (cut = text.indexOf('\n\n')) >= 0; text = text.slice(cut + 2)) hear(text.slice(0, cut));
    }
  }

  // 서버가 꺼졌다 켜지면 방이 사라진다. 선생님이 간직한 기록으로 같은 번호를 다시 연다.
  async function revive() {
    const made = await call(base, 'api/rooms', { snapshot: room.session, savedAt: savedAt || room.serverNow(), code: room.code, key: room.key });
    Object.assign(room, { code: made.code, key: made.key });
  }

  async function run() {
    let tries = 0;
    while (!closed) {
      let revived = false;
      try {
        await listen();
      } catch (e) {
        if (stalled) {
          stalled = false;
          continue;
        }
        if (!closed) {
          try {
            // 방이 없거나(서버가 다시 켜짐) 그 번호를 다른 반이 쓰고 있으면 간직한 기록으로 연다.
            if (!['room', 'key'].includes(e.code) || !key || !room.session) throw e;
            await revive();
            revived = true;
          } catch (why) {
            if (started) {
              started.no(why instanceof RoomError ? why : new RoomError('offline', FAR));
              return;
            }
          }
        }
      }
      if (closed) return;
      if (got) tries = 0;
      if (revived) continue;
      const wait = WAITS[Math.min(tries, WAITS.length - 1)];
      tries += 1;
      setStatus('retry', tries, wait);
      await new Promise((ok) => {
        const timer = Date.now() - touched < idle ? setTimeout(ok, wait) : null;
        wake = () => {
          clearTimeout(timer);
          ok();
        };
      });
      wake = () => {};
    }
  }

  const guard = setInterval(() => {
    const quiet = Date.now() - heard;
    if (got ? quiet > SILENT : quiet > 6000) {
      if (opened && !got) plain = stalled = true;
      line?.abort();
    }
  }, 2000);
  guard.unref?.();
  // 태블릿 화면을 다시 켜거나 와이파이가 돌아오면 기다리지 않고 바로 잇는다.
  const back = () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    touched = Date.now();
    if (got && Date.now() - heard > 20_000) line?.abort();
    wake();
  };
  const touch = () => {
    const rested = Date.now() - touched >= idle;
    touched = Date.now();
    if (rested) wake();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', back);
    window.addEventListener('pointerdown', touch);
    window.addEventListener('keydown', touch);
    document.addEventListener('visibilitychange', back);
  }

  let queue = Promise.resolve(); // 누른 차례대로 보낸다
  room.send = async (msg) => {
    const turn = queue.then(() => call(base, `api/rooms/${room.code}/send`, { msg, device: id, ...(key ? { key: room.key } : {}) }));
    queue = turn.catch(() => {});
    try {
      const { rev } = await turn;
      // 바뀐 session이 도착할 때까지 잠깐 기다린다.
      if (room.rev < rev) {
        await new Promise((ok) => {
          const w = { rev, done: () => (waiting.delete(w), clearTimeout(timer), ok()) };
          const timer = setTimeout(w.done, 1500);
          waiting.add(w);
        });
      }
      return { ok: true, rev };
    } catch (e) {
      const why = e.code === 'room' || e.code === 'join' ? new RoomError('away', '잠깐 끊겼어요. 다시 이어지면 한 번 더 눌러 주세요.') : e;
      room.emit('error', why);
      throw why;
    }
  };
  if (key) room.next = () => room.send({ type: 'next', from: stepOf(room.session).id });
  room.close = () => {
    closed = true;
    clearInterval(guard);
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', back);
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
      document.removeEventListener('visibilitychange', back);
    }
    setStatus('closed');
    line?.abort();
    wake();
  };

  await new Promise((ok, no) => {
    started = { ok, no };
    run();
  }).catch((e) => {
    room.close();
    throw e;
  });
  savedAt = 0;
  return room;
}

export const joinRoom = ({ code, world = 0, island, ...rest }) => connect({ ...rest, code: String(code), me: { role: 'team', world: Number(world), island } });

// session을 함께 주면, 방이 사라졌을 때 그 기록으로 같은 번호의 방을 다시 연다. savedAt은 간직한 때의 serverNow().
export const openTeacherRoom = ({ code, key, session, savedAt, ...rest }) => connect({ ...rest, code: String(code), key, session, savedAt, me: { role: 'teacher', world: null, island: null } });

export async function createTeacherRoom({ worlds = 1, seed, picks, quakeIsland, building, snapshot, savedAt, code, ...rest } = {}) {
  const made = await call(rest.base ?? HERE, 'api/rooms', { worlds, seed, picks, quakeIsland, building, snapshot, savedAt, code });
  return openTeacherRoom({ ...rest, ...made });
}
