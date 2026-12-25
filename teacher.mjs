// 선생님 화면. 수업을 열고(시작), 넘기고(조종석), 보여 준다(큰 화면은 teacher-stage.mjs).
// 수업 기록은 이 브라우저에도 간직한다. 서버가 꺼졌다 켜져도 room.mjs가 그 기록으로 같은 번호를 다시 연다.
import { CLIMATES, DEFAULT_PICKS, IDS, ISLANDS, JOYS, climateOf, productOf, totalHappy } from './engine.mjs';
import { LESSONS, SCRIPT, STEP, firstOf, reviveSession, stepOf } from './lesson.mjs';
import { DAY, josa } from './ko.mjs';
import { createTeacherRoom, openTeacherRoom, whereToJoin } from './room.mjs';
import { createStage, revealsOf } from './teacher-stage.mjs';
import { art, color, esc, flap, groupNo, iconOf, land, landPic, leftOf, mmss, nextStep, patch, progressOf, stillWorking, writings } from './teacher-kit.mjs';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const AT_HOME = /^(localhost|127\.|\[::1\])/.test(location.hostname); // 이 컴퓨터에서 켠 서버인가, 인터넷에 올린 서버인가
const page = (name) => (document.body.dataset.page = name);
const stamp = (t) => new Date(t).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// ── 이 브라우저에 간직하기 ──────────────────────────────────────────────
const SHELF = 'happy-trade-classes';
const shelf = {
  list() {
    try {
      return (JSON.parse(localStorage.getItem(SHELF)) ?? []).filter((x) => x.code && x.key && x.session);
    } catch {
      return [];
    }
  },
  put(item) {
    const list = [item, ...this.list().filter((x) => x.key !== item.key)].slice(0, 12);
    while (list.length) {
      try {
        localStorage.setItem(SHELF, JSON.stringify(list));
        return true;
      } catch {
        list.pop(); // 자리가 모자라면 가장 오래된 기록부터 비운다
      }
    }
    return false;
  },
};

// 되묻기. 고른 값을 돌려준다
function ask(text, choices) {
  const box = $('ask');
  box.querySelector('p').textContent = text;
  box.querySelector('div').innerHTML = choices.map((c, i) => `<button type="button" class="${i ? 'ticket' : 'soft'}" value="${i}">${c}</button>`).join('');
  return new Promise((done) => {
    const end = (n) => {
      box.onclick = box.oncancel = null;
      box.close();
      done(n);
    };
    box.oncancel = () => end(0);
    box.onclick = (e) => e.target.value && end(Number(e.target.value));
    box.showModal();
  });
}

// ── 시작 화면 ───────────────────────────────────────────────────────
function start() {
  page('start');
  const form = { worlds: 1, quake: 'C', picks: structuredClone(DEFAULT_PICKS), fresh: { goods: 'B', person: 'D' } };
  const say = (text) => ($('start-say').textContent = text);
  const slots = { goods: ['A', 'B'], person: ['C', 'D'] };

  function draw() {
    patch($('groups'), [1, 2, 3].map((n) => `<button type="button" role="radio" aria-checked="${n === form.worlds}" value="${n}"><b>${n * 4}</b>모둠</button>`).join(''));
    patch($('quakes'), IDS.map((id) => `<button type="button" role="radio" aria-checked="${id === form.quake}" value="${id}" style="--c:${color(id)}">${landPic(id)}${land(id)}</button>`).join(''));
    patch($('picked'), IDS.map((id) => {
      const p = productOf(form.picks[id]);
      return `<div style="--c:${color(id)}">${art(iconOf(p))}<span><small>${land(id)}</small><b>${p.name}</b></span></div>`;
    }).join(''));
    patch($('climates'), IDS.map((id) => `<div role="radiogroup" aria-label="${land(id)}의 기후" style="--c:${color(id)}">${CLIMATES.map((c) => `<button type="button" role="radio" aria-checked="${c.id === climateOf(form.picks[id]).id}" data-island="${id}" value="${c.id}" title="${c.name}. ${c.hint}">${c.term}</button>`).join('')}</div>`).join(''));
    const by = Object.fromEntries(IDS.map((id) => [`${form.picks[id].as} ${form.picks[id].joy}`, id]));
    const tile = (joy, as) => {
      const p = productOf({ joy: joy.id, as });
      const mine = by[`${as} ${joy.id}`];
      return `<button type="button" data-joy="${joy.id}" data-as="${as}" aria-pressed="${!!mine}" ${mine ? `style="--c:${color(mine)}"` : ''}>${art(iconOf(p))}<span>${p.name}</span></button>`;
    };
    patch($('joys'), JOYS.map((j) => `<div><b>${j.name}</b>${tile(j, 'goods')}${tile(j, 'person')}</div>`).join(''));
  }
  $('groups').onclick = (e) => {
    const n = Number(e.target.closest('button')?.value);
    if (n) form.worlds = n;
    draw();
  };
  $('quakes').onclick = (e) => {
    form.quake = e.target.closest('button')?.value ?? form.quake;
    draw();
  };
  // 새로 누른 것이 들어오면, 같은 쪽에서 먼저 고른 것이 나간다.
  $('joys').onclick = (e) => {
    const { joy, as } = e.target.closest('button')?.dataset ?? {};
    if (!joy || slots[as].some((id) => form.picks[id].joy === joy)) return;
    const id = slots[as].find((k) => k !== form.fresh[as]);
    form.picks[id] = { ...form.picks[id], joy, as }; // 그 섬의 기후는 그대로 둔다
    form.fresh[as] = id;
    draw();
  };
  $('climates').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    form.picks[b.dataset.island] = { ...form.picks[b.dataset.island], climate: b.value };
    draw();
  };
  draw();

  const kept = shelf.list();
  patch($('kept'), kept.length ? kept.map((x, i) => {
    const step = SCRIPT[x.session.at];
    return `<button type="button" value="${i}"><b>${esc(x.code)}</b><span>${stamp(x.savedAt)}<small>${step.lesson}차시, ${step.title}</small></span></button>`;
  }).join('') : '<p>아직 간직한 수업이 없어요.</p>');

  async function enter(make, was) {
    say('');
    document.body.classList.add('busy');
    try {
      openDesk(await make(), was);
    } catch (e) {
      say(e.code === 'noserver' ? '이 주소에는 반을 여는 서버가 없어요. 교실 서버를 켠 주소로 들어오거나, 가짜 반으로 미리 볼 수 있어요.' : e.message);
    } finally {
      document.body.classList.remove('busy');
    }
  }
  $('go').onclick = () => enter(() => createTeacherRoom({ worlds: form.worlds, picks: form.picks, quakeIsland: form.quake }));
  $('kept').onclick = (e) => {
    const x = kept[e.target.closest('button')?.value];
    if (x) enter(() => openTeacherRoom({ code: x.code, key: x.key, session: x.session, savedAt: x.savedAt }), x.code);
  };
  $('load').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const data = await file.text().then(JSON.parse).catch(() => null);
    const session = reviveSession(data?.session);
    if (!session) return say('이 게임의 저장 파일이 아니거나 망가졌어요. 다른 파일을 골라 주세요.');
    enter(() => createTeacherRoom({ snapshot: session, savedAt: data.savedAt, code: data.code }), data.code);
  };
}

// ── 조종석 ─────────────────────────────────────────────────────────
// was: 이어서 할 때 전에 쓰던 번호. 다른 번호를 받았으면 알려 준다
function openDesk(room, was) {
  page('desk');
  const ui = { step: stepOf(room.session).id, open: [], world: 0, pick: '', plays: 0 };
  const channel = params.get('ch') ?? `${sessionTag()}-${room.code}`; // 탭을 복제해 다른 반을 열어도 TV 화면이 섞이지 않게
  const air = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(channel);
  let join = '';
  let stage = null;
  let first = was ?? room.code;
  let savedAt = 0;
  let blocked = false;
  let failed = '';

  if (!room.demo) {
    if (AT_HOME) whereToJoin().then((list) => ((join = short(list[0] ?? '')), draw())).catch(() => {});
    else join = short(location.origin);
  }

  const view = () => ({ session: room.session, presence: room.presence, code: room.code, join, demo: !!room.demo, ui, ahead: room.serverNow() - Date.now() });
  const helper = () => {
    const v = view();
    const world = v.session.worlds[ui.world];
    return { ...v, w: ui.world, world, g: world.game, step: stepOf(v.session), open: (id) => ui.open.includes(id), answers: (id) => world.answers[id] ?? {} };
  };

  async function send(msg) {
    try {
      failed = '';
      await room.send(msg);
    } catch (e) {
      failed = e.message;
      draw();
      setTimeout(() => {
        failed = '';
        draw();
      }, 5000);
    }
  }
  let asking = false;
  async function next() {
    if (asking || !nextStep(room.session)) return;
    const from = room.session.at;
    const rest = stillWorking(room.session);
    if (rest.length) {
      asking = true;
      const names = rest.slice(0, 4).map(({ w, id }) => (room.session.worlds.length > 1 ? `${groupNo(w, id)}모둠` : `${land(id)}`)).join(', ');
      const go = await ask(`아직 ${josa(rest.length > 4 ? `${names} 말고도 여러 모둠` : names, '이')} 하고 있어요.`, ['기다릴게요', '그래도 다음으로']);
      asking = false;
      if (!go || room.session.at !== from) return;
    }
    try {
      await room.next();
    } catch (e) {
      failed = e.message;
      draw();
    }
  }

  // 큰 화면에서도, 조종석에서도 같은 일을 한다
  const doing = {
    next,
    undo: () => send({ type: 'undo' }),
    add: () => send({ type: 'timer', op: 'add', ms: 60000 }),
    pause: () => send({ type: 'timer', op: room.session.timer.paused ? 'resume' : 'pause' }),
    desk: () => screen(false),
    screen: () => screen(true),
    popup() {
      const win = window.open(`./teacher.html?view=stage&ch=${channel}`, 'happy-trade-stage', 'popup,width=1280,height=720');
      blocked = !win;
      win?.focus();
      draw();
    },
    save,
    print,
    open(id) {
      const r = revealsOf(helper()).find((x) => x.id === id);
      if (!r || r.lock) return;
      if (r.again) {
        ui.plays += 1;
        if (!r.on) ui.open.push(id);
      } else ui.open = r.on ? ui.open.filter((x) => x !== id) : [...ui.open, id];
      draw();
    },
    world(n) {
      ui.world = Number(n);
      ui.pick = '';
      draw();
    },
    pick(id) {
      ui.pick = id;
      draw();
    },
  };
  const run = ({ type, id }) => doing[type]?.(id);

  function screen(on) {
    $('screen').hidden = !on;
    document.body.classList.toggle('showing', on);
    if (on) stage ??= createStage($('screen'), { send: run, bar: true });
    draw();
  }

  // ── 저장 ──
  function keep() {
    if (room.demo) return;
    savedAt = Date.now();
    shelf.put({ code: room.code, key: room.key, savedAt: room.serverNow(), session: { ...room.session, undo: null } });
  }
  function save() {
    // 열쇠는 넣지 않는다. 파일을 나누어 주어도 지금 반을 움직일 수 없게.
    const data = { app: 'happy-trade-islands', code: room.code, savedAt: room.serverNow(), session: { ...room.session, undo: null } };
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    link.download = `경제교류-${new Date().toLocaleDateString('sv-SE')}-${room.code}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  // 바다 하나를 A4 가로 한 장에. 글이 많으면 한 장에 들어갈 때까지 조금씩 줄인다
  function print() {
    const one = room.session.worlds.length < 2;
    $('paper').innerHTML = room.session.worlds.map((world, w) => {
      const rows = IDS.flatMap((id) => writings(world, id).map((r) => ({ ...r, id })));
      const lessons = LESSONS.map((l) => {
        const labels = [...new Set(rows.filter((r) => r.lesson === l.n).sort((a, b) => a.n - b.n).map((r) => r.label))];
        if (!labels.length) return '';
        return `<tbody><tr class="lesson"><th colspan="5">${l.n}차시 ${l.title}</th></tr>${labels.map((label) => {
          const said = rows.filter((r) => r.label === label);
          const cells = said.length === 1 ? `<td colspan="4"><b>${land(said[0].id)}</b> ${esc(said[0].text)}</td>` : IDS.map((id) => `<td>${esc(said.find((r) => r.id === id)?.text)}</td>`).join('');
          return `<tr><th>${label}</th>${cells}</tr>`;
        }).join('')}</tbody>`;
      }).join('');
      const names = IDS.map((id) => `<th style="--c:${color(id)}">${art(iconOf(world.game.islands[id].product))}<span>${groupNo(w, id)}모둠<br>${land(id)}</span></th>`).join('');
      return `<section><header><h1>행복한 사람을 만드는 경제교류${one ? '' : `, 바다 ${w + 1}`}</h1><p>${new Date().toLocaleDateString('ko-KR', { dateStyle: 'long' })}${room.demo ? ', 미리 보기(가짜 반)' : ''}. 네 지역이 함께 행복하게 한 주민 ${totalHappy(world.game)}명</p></header>
        <table><thead><tr><th></th>${names}</tr></thead>${lessons || '<tbody><tr><td colspan="5">아직 아이들이 쓴 글이 없어요.</td></tr></tbody>'}</table></section>`;
    }).join('');
    Promise.all([...$('paper').querySelectorAll('img')].map((i) => i.decode().catch(() => {}))).then(() => {
      const page = ($('paper').offsetWidth / 277) * 186; // 277mm 너비에 맞춘 종이 높이
      for (const s of $('paper').children) for (let k = 100; k >= 58 && s.getBoundingClientRect().height > page; k -= 3) s.style.zoom = k / 100;
      window.print();
    });
  }

  // ── 그리기 ──
  function draw() {
    const s = room.session;
    const step = stepOf(s);
    if (ui.step !== step.id) Object.assign(ui, { step: step.id, open: [], pick: '', plays: 0 });
    ui.world = Math.min(ui.world, s.worlds.length - 1);
    const v = helper();

    flap($('code'), room.code);
    patch($('join'), room.demo ? '미리 보기(가짜 반)' : esc(join || '찾고 있어요'));
    patch($('note'), room.demo ? '아이들이 쓴 글도 모두 지어낸 거예요' : '태블릿에서 이 주소를 열고 번호를 넣어요');
    flap($('total'), String(s.worlds.reduce((n, w) => n + totalHappy(w.game), 0)));
    $('pause').textContent = s.timer.paused ? '이어 가기' : '멈춤';
    $('undo').disabled = !s.canUndo;

    patch($('route'), LESSONS.map((l) => {
      const here = l.n === step.lesson;
      const past = l.n < step.lesson;
      const stops = !here ? '' : `<ol>${SCRIPT.map((x, i) => ({ x, i })).filter(({ x, i }) => x.lesson === l.n && (!x.skip || i === s.at || (i > s.at ? !x.skip(s) : false))).map(({ x, i }) => `<li class="${i < s.at ? 'past' : i === s.at ? 'here' : ''}" ${i === s.at ? 'aria-current="step"' : ''}>${x.title}${x.id === 'quake' && i > s.at ? quakePicker(s) : ''}</li>`).join('')}</ol>`;
      return `<li class="${here ? 'now' : past ? 'past' : ''}"><b>${l.n}차시</b><span>${l.title}</span>${stops}</li>`;
    }).join(''));

    const t = step.teacher;
    const row = (label, body) => `<div><dt>${label}</dt><dd>${body}</dd></div>`;
    const opens = revealsOf(v);
    patch($('guide'), `<h1>${step.kind === 'day' ? DAY[v.g.turn] : step.title}</h1><dl>${row('할 일', t.do)}${row('물어볼 말', t.ask.map((q) => `<p>“${q.replace(/ \(/, '” (').replace(/([^)])$/, '$1”')}</p>`).join(''))}${row('살펴볼 것', t.watch)}${t.rubric ? row('평가', t.rubric.map((r) => `<p>${r.replace(/^(.):/, '<b>$1</b>')}</p>`).join('')) : ''}</dl>
      ${opens.length ? `<div class="opens"><h2>큰 화면에서 열기</h2>${opens.map((r) => `<button type="button" data-do="open" value="${r.id}" aria-pressed="${r.on && !r.again}" ${r.lock ? 'disabled' : ''}>${r.lock || r.label}</button>`).join('')}</div>` : ''}`);

    fit();

    const rest = stillWorking(s);
    patch($('seas'), s.worlds.length < 2 ? '' : s.worlds.map((_, i) => {
      const n = rest.filter((x) => x.w === i).length;
      return `<button type="button" data-do="world" value="${i}" aria-pressed="${i === ui.world}">바다 ${i + 1}<small>${n ? `${n}모둠이 하는 중` : '모두 마침'}</small></button>`;
    }).join(''));
    patch($('isles'), ['C', 'D', 'A', 'B'].map((id) => tag(v, id)).join(''));

    const after = nextStep(s);
    patch($('next'), after ? `<span>다음</span><b>${after.lesson !== step.lesson ? `${after.lesson}차시, ` : ''}${after.kind === 'day' ? DAY[v.g.turn + 1] ?? after.title : after.title}</b>` : '<span>끝</span><b>수업을 모두 마쳤어요</b>');
    $('next').disabled = !after;
    $('next').classList.toggle('ready', !!after && !rest.length);
    patch($('wait'), failed ? `<em>${esc(failed)}</em>` : !after ? '저장 파일을 받아 두면 아이들 글을 다시 볼 수 있어요.' : rest.length ? `아직 하고 있는 ${s.worlds.length > 1 ? '모둠' : '지역'}: ${rest.map(({ w, id }) => `<b style="--c:${color(id)}">${s.worlds.length > 1 ? `${groupNo(w, id)}모둠` : land(id)}</b>`).join(' ')}` : '모두 마쳤어요. 다음으로 넘어가도 돼요.');

    const { state, tries } = room.status;
    const alarm = state === 'retry' ? `서버와 끊겨서 다시 잇고 있어요${tries > 1 ? ` (${tries}번째)` : ''}. ${tries > 3 ? `${AT_HOME ? '교실 서버 창이 꺼졌으면 다시 켜 주세요.' : '쉬던 서버가 깨어나는 데 1분쯤 걸려요.'} 수업 기록은 이 컴퓨터에 있어서 그대로 이어져요.` : ''}`
      : first !== room.code ? `반 번호가 ${first}에서 ${josa(room.code, '으로')} 바뀌었어요. 태블릿에서 새 번호로 다시 들어오게 해 주세요.`
        : blocked ? '새 창이 막혔어요. 주소 칸 오른쪽의 팝업 표시를 눌러 허용한 다음 다시 눌러 주세요.' : '';
    $('alarm').hidden = !alarm;
    patch($('alarm'), `${alarm}${alarm && state !== 'retry' ? '<button type="button" data-do="hush">알겠어요</button>' : ''}`);

    if (stage && !$('screen').hidden) stage.show(view());
    air?.postMessage(view());
    tickClock();
    if (Date.now() - savedAt > 2000) keep();
  }
  doing.hush = () => {
    first = room.code;
    blocked = false;
    draw();
  };

  // 선생님 말은 칸에 들어가는 만큼 크게 쓴다. 서서 노트북을 내려다보기 때문이다
  let fitted = '';
  function fit() {
    const now = [ui.step, ui.world, innerWidth, innerHeight, $('alarm').hidden].join();
    if (now === fitted) return;
    fitted = now;
    const dl = $('guide').querySelector('dl');
    for (const size of ['1.5rem', '1.35rem', '1.2rem', '']) {
      $('guide').style.setProperty('--say', size);
      if (dl.scrollHeight <= dl.clientHeight) break;
    }
  }
  addEventListener('resize', draw);

  function tickClock() {
    const { timer } = room.session;
    const left = leftOf(timer, room.serverNow());
    flap($('clock'), mmss(left));
    $('clock').classList.toggle('late', left === 0);
    patch($('clock-say'), timer.paused ? '시계를 멈췄어요' : left === 0 ? '시간이 다 됐어요' : '남은 시간');
  }

  // 단추는 모두 여기서 받는다
  const press = (e) => {
    const b = e.target.closest('[data-do]');
    if (b && b.tagName === 'BUTTON') run({ type: b.dataset.do, id: b.value });
  };
  $('desk').addEventListener('click', press);
  $('desk').addEventListener('change', (e) => e.target.matches('[data-do="quake"]') && send({ type: 'quakeIsland', island: e.target.value }));
  air?.addEventListener('message', ({ data }) => (data?.hello ? air.postMessage(view()) : data?.press && run(data.press)));
  room.on('change', draw);
  room.on('status', draw);
  setInterval(tickClock, 250);
  setInterval(() => Date.now() - savedAt > 15_000 && keep(), 5000);
  addEventListener('pagehide', keep);
  draw();
  if (params.get('view') === 'screen') screen(true);
  window.__desk = { room, ui, draw, run, view }; // 시험할 때 들여다본다
}

const short = (url) => url.replace(/^https?:\/\//, '');
const quakePicker = (s) => `<label>지진이 날 지역<select data-do="quake">${IDS.map((id) => `<option value="${id}" ${id === s.quakeIsland ? 'selected' : ''}>${land(id)}</option>`).join('')}</select></label>`;
function sessionTag() {
  let tag = null;
  try {
    tag = sessionStorage.getItem('happy-trade-screen');
    if (!tag) sessionStorage.setItem('happy-trade-screen', (tag = `screen-${crypto.randomUUID()}`));
  } catch {
    tag = `screen-${Math.random().toString(36).slice(2)}`;
  }
  return tag;
}

// 섬 하나의 꼬리표
function tag(v, id) {
  const p = progressOf(v.session, v.w, id);
  const n = v.presence[v.w]?.[id] ?? 0;
  const who = p.bot ? '컴퓨터가 맡았어요' : n ? `기기 ${n}대` : '잠깐 끊겼어요';
  return `<article class="${p.bot ? 'bot' : p.done ? 'done' : ''}" style="--c:${color(id)}"><header>${art(iconOf(v.g.islands[id].product))}<b>${groupNo(v.w, id)}모둠 ${land(id)}</b><small class="${!p.bot && !n ? 'gone' : ''}">${who}</small></header>
    ${p.dots.length ? `<div class="dots">${p.dots.map((d) => `<span class="${d.on ? 'on' : ''}">${art(d.art)}${d.label ? `<small>${d.label}</small>` : ''}</span>`).join('')}</div>` : ''}
    ${p.say ? `<p class="say">${p.say}</p>` : ''}${p.pick ? `<p class="pick">${p.pick.art ? art(p.pick.art) : ''}${esc(p.pick.text)}</p>` : ''}${p.text ? `<p class="hand">${esc(p.text)}</p>` : ''}</article>`;
}

// ── 새 창에 띄운 큰 화면 ────────────────────────────────────────────────
function mirror() {
  page('mirror');
  $('screen').hidden = false;
  $('screen').innerHTML = '<p class="hold">조종석을 기다리고 있어요. 이 창은 TV로 옮기고, 조종석 창은 닫지 말아 주세요.</p>';
  const air = new BroadcastChannel(params.get('ch'));
  let stage = null;
  air.addEventListener('message', ({ data }) => {
    if (!data?.session) return;
    stage ??= createStage($('screen'), { send: (msg) => air.postMessage({ press: msg }) });
    stage.show(data);
  });
  air.postMessage({ hello: true });
  const full = Object.assign(document.createElement('button'), { type: 'button', className: 'full', textContent: '화면 가득 채우기' });
  full.onclick = () => document.documentElement.requestFullscreen?.();
  document.addEventListener('fullscreenchange', () => (full.hidden = !!document.fullscreenElement));
  document.body.append(full);
}

if (params.get('view') === 'stage') mirror();
else if (params.get('demo') === '1' || document.documentElement.dataset.only === 'solo') {
  const { createDemoRoom } = await import('./teacher-demo.mjs');
  const step = params.get('step');
  openDesk(createDemoRoom({ step: step && STEP[step] ? step : SCRIPT[firstOf(Number(params.get('lesson')) || 1)].id, worlds: Math.min(3, Number(params.get('worlds')) || 1), quakeIsland: ISLANDS[params.get('quake')] ? params.get('quake') : 'C' }));
} else start();
