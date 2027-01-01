import * as S from './store.js';
import { draw, ensureFonts, toBlob, W, H } from './render.js';

const APP_VERSION = 'v1.5';
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = {
  pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L9 19z"/></svg>',
  cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  set: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
  goal: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12h.01"/></svg>',
  minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 12v8h14v-8"/></svg>',
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 20h14"/></svg>',
  img: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

// ── 날짜 ──
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const move = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const wd = s => '일월화수목금토'[parse(s).getDay()];
const longDate = s => { const d = parse(s); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${wd(s)})`; };
const shortDate = s => { const d = parse(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${wd(s)})`; };
const dotDate = s => `${s.replaceAll('-', '.')} (${wd(s)})`;
const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && ymd(parse(s)) === s;

let toastTimer;
function toast(msg, label, fn) {
  const t = $('#toast');
  t.textContent = msg;
  if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.hidden = true; fn(); }; t.append(b); }
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, label ? 6000 : 2600);
}

// ── 설치 안내 ──
const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
const isKakao = /KAKAOTALK/i.test(ua);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let installEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (route().name === 'w' && !document.activeElement?.matches(FIELDS)) render(); });

function hintHtml() {
  if (isKakao) return `<div class="card"><p class="note" style="margin:0">카톡 안에서 쓰면 기록이 폰 앱에 남지 않아요. 먼저 ${isIOS ? 'Safari' : '인터넷 브라우저'}로 열어 주세요.</p>
    <button class="btn pri wide" data-act="external">브라우저로 열기</button></div>`;
  if (standalone || S.getOpt('hint') || !(isIOS || installEvent)) return '';
  return `<div class="card hint"><p>${isIOS
    ? '<b>쓰기 전에 홈 화면에 추가해 주세요.</b><br>Safari 공유 버튼 → 홈 화면에 추가. Safari와 홈 화면 앱은 기록이 따로 저장돼요.'
    : '<b>홈 화면에 추가하면 앱처럼 열려요.</b><br><button class="btn sec" data-act="install" style="margin-top:8px">홈 화면에 추가</button>'}</p>
    <button class="x" data-act="hint-off" aria-label="안내 닫기">${ic.x}</button></div>`;
}

// ── 화면 주소: #w/날짜  #goal  #log/연-월  #view/날짜  #set ──
function route() {
  const [name, arg] = location.hash.slice(1).split('/');
  if (name === 'log') return { name, month: /^\d{4}-(0[1-9]|1[0-2])$/.test(arg || '') ? arg : today().slice(0, 7) };
  if (name === 'view' && okDate(arg) && (S.getDay(arg) || !S.goalsEmpty(S.getGoals()))) return { name, date: arg };
  if (name === 'view') return { name: 'log', month: today().slice(0, 7) };
  if (name === 'set' || name === 'goal') return { name };
  return { name: 'w', date: okDate(arg) ? arg : today() };
}
let openedOn = today();   // 자정이 지나면 오늘로 넘기기 위해 기억

function render() {
  const r = route();
  ({ w: writePage, log: logPage, view: viewPage, set: setPage, goal: goalPage })[r.name](r);
  const on = r.name === 'view' ? 'log' : r.name;
  $('#nav').innerHTML = [['w', '#w', ic.pen, '매일 적기'], ['goal', '#goal', ic.goal, '목표'], ['log', '#log', ic.cal, '지난 기록'], ['set', '#set', ic.set, '설정']]
    .map(([k, h, i, t]) => `<a href="${h}" ${k === on ? 'class="on" aria-current="page"' : ''}>${i}${t}</a>`).join('');
}

// ── 목표 설정 ──
let goals = null;   // 고치고 있는 목표
function targetRow(key, i) {
  const it = goals[key][i], [name, , unit] = S.ITEMS[key][i];
  return `<div class="row" data-key="${key}" data-i="${i}"><b>${i + 1}.</b>
    <label><span>${name}</span><input inputmode="${S.isMan(key, i) ? 'decimal' : 'numeric'}" autocomplete="off" maxlength="9" value="${S.comma(it.n)}" aria-label="${name} 목표 숫자(${unit})"><span>${unit}</span></label></div>`;
}
function goalPage() {
  goals = S.getGoals();
  const rows = key => S.ITEMS[key].map((_, i) => targetRow(key, i)).join('');
  app.innerHTML = `<h1>목표 설정</h1>
    <p class="note">한 번 정하면 매일 같은 목표가 나와요. 바꾸면 오늘부터 새 목표로 나오고, 지난 기록은 그대로예요.</p>
    ${hintHtml()}
    <section class="card"><h2><i>1</i>이번 회계연도 내가 반드시 만들고 싶은 결과</h2>
      <textarea rows="1" maxlength="90" data-goal aria-label="만들고 싶은 결과" placeholder="올해 꼭 이룰 결과 하나">${esc(goals.goal)}</textarea></section>
    <section class="card"><h2><i>2</i>행동목표 3가지 (일 단위)</h2>${rows('acts')}</section>
    <section class="card"><h2><i>3</i>결과목표 4가지 (일 단위)</h2>${rows('nums')}</section>
    <button class="btn pri wide" data-act="goal-done">목표 정하기 완료</button>`;
  app.querySelectorAll('textarea').forEach(grow);
}
const saved = ok => { if (!ok) toast('저장 공간이 없어 저장하지 못했어요'); };
const saveGoals = () => saved(S.saveGoals(goals, today()));

// ── 매일 적기 ──
let form = null;   // 지금 화면에 있는 하루
// 이름 칸: 한 칸에 한 명, 기본 세 칸. PV만 숫자 한 칸
const cell = (name, n, v = '') => `<input class="cell" maxlength="20" autocomplete="off" placeholder="이름" aria-label="${name} 이름 ${n}" value="${esc(v)}">`;
function entryHtml(key, i) {
  const name = S.ITEMS[key][i][0], v = form[key][i];
  let body;
  if (S.isMan(key, i)) {
    const num = S.entryText(key, i, v) !== v.trim();   // 전에 글로 적은 것은 그대로 둔다
    body = `<div class="pv"><input class="cell" maxlength="30" autocomplete="off" inputmode="decimal" placeholder="숫자" aria-label="이날 PV" value="${esc(num ? v.replace(/[^\d.,]/g, '') : v)}"><span>만PV</span></div>`;
  } else {
    const names = S.toNames(v);
    while (names.length < 3) names.push('');
    body = `<div class="names"><div>${names.map((x, n) => cell(name, n + 1, x)).join('')}</div>
      <div><button data-act="less" aria-label="${name} 이름 칸 줄이기" ${names.length > 3 ? '' : 'hidden'}>${ic.minus}</button>
      <button data-act="more" aria-label="${name} 이름 칸 늘리기">${ic.plus}</button></div></div>`;
  }
  return `<div class="entry" data-key="${key}" data-i="${i}"><span>${i + 1}. <em>${esc(S.targetText(key, i, form.goals[key][i]))}</em></span>${body}</div>`;
}
function writePage({ date }) {
  if (S.goalsEmpty(S.getGoals()) && !S.getDay(date)) return goalPage();
  form = S.openDay(date);
  const rows = key => S.ITEMS[key].map((_, i) => entryHtml(key, i)).join('');
  app.innerHTML = `
    <div class="datebar" style="margin:0">
      <button data-act="day" data-n="-1" aria-label="전날">${ic.prev}</button>
      <label class="pick"><span>${longDate(date)}${date === today() ? ' <span class="today">오늘</span>' : ''}</span>
        <input type="date" value="${date}" aria-label="날짜 고르기" data-pick></label>
      <button data-act="day" data-n="1" aria-label="다음 날">${ic.next}</button>
    </div>
    ${hintHtml()}
    ${S.oldGoals() ? `<div class="card"><p class="note" style="margin:0">장스오와 SOP가 따로 나뉘었어요. 전에 정한 숫자는 장스오에 들어 있으니 목표를 다시 확인해 주세요.</p>
      <a class="btn sec wide" href="#goal" style="text-decoration:none">목표 확인하기</a></div>` : ''}
    <section class="card"><h2><i>1</i>이번 회계연도 내가 반드시 만들고 싶은 결과</h2>
      <p class="goal">${esc(form.goals.goal.trim()) || '아직 정하지 않았어요'}</p></section>
    <section class="card"><h2><i>2</i>행동목표 3가지 (일 단위)</h2>${rows('acts')}</section>
    <section class="card"><h2><i>3</i>결과목표 4가지 (일 단위)</h2>${rows('nums')}</section>
    <button class="btn pri wide" data-act="image">${ic.img}이미지로 보기</button>
    <p class="note saved">쓰는 대로 이 폰에 저장돼요</p>`;
}
function grow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }

const FIELDS = 'textarea, .row input, .cell';
app.addEventListener('input', e => {
  const t = e.target;
  if (!t.matches(FIELDS)) return;
  if (t.matches('textarea')) grow(t);
  if ('goal' in t.dataset) { goals.goal = t.value; saveGoals(); return; }
  const { key, i } = t.closest('[data-key]').dataset;
  const entry = t.closest('.entry');
  if (entry) {
    form[key][i] = S.isMan(key, i) ? t.value : S.fromNames([...entry.querySelectorAll('.cell')].map(c => c.value));
    saved(S.saveDay(route().date, form));
    return;
  }
  const n = S.digits(t.value, S.isMan(key, i)), shown = S.comma(n);
  goals[key][i].n = n;
  if (t.value !== shown) t.value = shown;
  saveGoals();
});
// Enter는 줄바꿈 대신 다음 칸으로
app.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || !e.target.matches(FIELDS)) return;
  e.preventDefault();
  const all = [...app.querySelectorAll(FIELDS)], next = all[all.indexOf(e.target) + 1];
  next ? next.focus() : e.target.blur();
});
app.addEventListener('change', e => {
  if (e.target.matches('[data-pick]') && okDate(e.target.value)) location.hash = `#w/${e.target.value}`;
  if (e.target.matches('[data-file]') && e.target.files[0]) {
    e.target.files[0].text().then(t => { const n = S.importJson(t); toast(n ? `${n}일 기록을 불러왔어요` : '새로 불러올 기록이 없어요'); render(); })
      .catch(er => toast(er.message));
  }
});

// ── 지난 기록 ──
// 그날 적은 것만 한 줄로: "Call 10 김OO · STP 1"
const summary = r => ['acts', 'nums'].flatMap(k => r[k].map((v, i) => v.trim() && `${S.ITEMS[k][i][0]} ${S.entryText(k, i, v)}`)).filter(Boolean).join(' · ');
function logPage({ month }) {
  const [y, m] = month.split('-').map(Number);
  const dates = S.allDates().filter(d => d.startsWith(month));
  const has = new Set(dates);
  const shift = n => { const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  let cells = '<span></span>'.repeat(new Date(y, m - 1, 1).getDay());
  for (let i = 1; i <= new Date(y, m, 0).getDate(); i++) {
    const d = `${month}-${pad(i)}`;
    cells += `<button class="${has.has(d) ? 'has' : ''} ${d === today() ? 'now' : ''}" data-act="cell" data-d="${d}" aria-label="${shortDate(d)}${has.has(d) ? ' 기록 보기' : ' 작성하기'}"><em>${i}</em></button>`;
  }
  app.innerHTML = `<h1>지난 기록</h1>
    <section class="card">
      <div class="datebar" style="margin:0 0 4px"><button data-act="month" data-m="${shift(-1)}" aria-label="이전 달">${ic.prev}</button>
        <div class="pick">${y}년 ${m}월</div><button data-act="month" data-m="${shift(1)}" aria-label="다음 달">${ic.next}</button></div>
      <div class="cal">${[...'일월화수목금토'].map(d => `<span>${d}</span>`).join('')}${cells}</div>
    </section>
    <p class="note">${dates.length ? `이 달에 ${dates.length}일 썼어요. 노란 날짜를 누르면 이미지로 볼 수 있어요.` : '이 달에는 기록이 없어요. 날짜를 누르면 그날 기록을 쓸 수 있어요.'}</p>
    ${dates.reverse().map(d => { const r = S.getDay(d); return `<button class="card item" data-act="cell" data-d="${d}"><strong>${shortDate(d)}</strong><span>${esc(summary(r))}</span></button>`; }).join('')}`;
}

// ── 이미지 보기 ──
let shot = null;   // { date, blob, url }
async function viewPage({ date }) {
  app.innerHTML = `<h1>${longDate(date)}</h1>
    <img class="shot" width="${W}" height="${H}" alt="${longDate(date)} 작성 내용 이미지">
    <div class="btns">
      ${canShare ? `<button class="btn pri" data-act="share" disabled>${ic.share}공유하기</button>` : ''}
      <button class="btn ${canShare ? 'sec' : 'pri'}" data-act="save" disabled>${ic.down}저장하기</button></div>
    ${canShare ? '' : '<p class="note">이 브라우저에는 공유 창이 없어요. 저장한 뒤 카톡에서 사진을 보내 주세요.</p>'}
    <div class="btns"><button class="btn sec" data-act="edit" data-d="${date}">${ic.pen}고치기</button>
    ${S.getDay(date) ? `<button class="btn bad" data-act="del" data-d="${date}">삭제</button>` : ''}</div>`;
  const img = $('.shot');
  await ensureFonts();
  try {
    const blob = await toBlob(draw(S.openDay(date), dotDate(date)));
    if (!img.isConnected) return;
    if (shot) URL.revokeObjectURL(shot.url);
    shot = { date, blob, url: URL.createObjectURL(blob) };
    img.src = shot.url;
    app.querySelectorAll('[data-act="share"], [data-act="save"]').forEach(b => { b.disabled = false; });
  } catch (e) { toast(e.message); }
}

// 이 기기에서 이미지 파일을 공유 창으로 보낼 수 있는지
const canShare = (() => {
  try { return !!navigator.share && navigator.canShare({ files: [new File(['x'], 'a.png', { type: 'image/png' })] }); } catch { return false; }
})();
async function share(blob, name) {
  try { await navigator.share({ files: [new File([blob], name, { type: blob.type })] }); }
  catch (e) { if (e.name !== 'AbortError') toast('공유 창을 열지 못했어요. 저장한 뒤 보내 주세요'); }
}
function download(blob, name) {
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast(isIOS ? '파일 앱에 저장돼요' : '내려받기 폴더에 저장했어요');
}
const shotName = () => `목표를행동으로_${shot.date}.png`;

// ── 설정 ──
function setPage() {
  const n = S.allDates().length;
  app.innerHTML = `<h1>설정</h1>
    <section class="card"><h2>백업</h2>
      <p class="note">기록 ${n}일이 이 폰에만 저장돼 있어요. 폰을 바꾸거나 앱을 지우면 사라지니 가끔 백업해 두세요.</p>
      <div class="btns"><button class="btn pri" data-act="export" ${n ? '' : 'disabled style="opacity:.45"'}>백업하기</button>
      <button class="btn sec" data-act="import">불러오기</button></div>
      <input type="file" accept=".json,application/json" hidden data-file>
      <p class="note">불러오면 지금 기록과 합쳐져요. 같은 날짜는 나중에 쓴 것이 남아요.</p></section>
    <p class="note saved">목표를 행동으로 ${APP_VERSION}</p>`;
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) { if (e.target.matches('[data-pick]')) try { e.target.showPicker(); } catch { /* 기본 동작 */ } return; }
  const d = b.dataset;
  switch (d.act) {
    case 'day': location.hash = `#w/${move(route().date, +d.n)}`; break;
    case 'more': {
      const box = b.closest('.names').firstElementChild, { key, i } = b.closest('.entry').dataset;
      box.insertAdjacentHTML('beforeend', cell(S.ITEMS[key][i][0], box.children.length + 1));
      box.lastElementChild.focus();
      b.previousElementSibling.hidden = false;
      break;
    }
    // 빈칸부터 뒤에서 하나 줄인다. 다 찼으면 마지막 이름을 지우고 되돌릴 수 있게 한다
    case 'less': {
      const box = b.closest('.names').firstElementChild, { key, i } = b.closest('.entry').dataset, { date } = route();
      const cells = [...box.children], c = cells.findLast(x => !x.value.trim()) || cells.at(-1), name = c.value.trim();
      c.remove();
      [...box.children].forEach((x, n) => x.setAttribute('aria-label', `${S.ITEMS[key][i][0]} 이름 ${n + 1}`));
      b.hidden = box.children.length <= 3;
      if (!name) break;
      form[key][i] = S.fromNames([...box.children].map(x => x.value));
      saved(S.saveDay(date, form));
      toast(`${name} 칸을 지웠어요`, '되돌리기', () => {
        const d = S.openDay(date);
        d[key][i] = S.fromNames([d[key][i], name]);
        saved(S.saveDay(date, d));
        render();
      });
      break;
    }
    case 'goal-done':
      if (S.goalsEmpty(goals)) { toast('목표를 하나라도 적어 주세요'); break; }
      saveGoals();
      if (route().name === 'w') { render(); scrollTo(0, 0); } else location.hash = '#w';
      break;
    case 'image':
      location.hash = `#view/${route().date}`; break;
    case 'month': location.replace(`#log/${d.m}`); break;
    case 'cell': location.hash = S.getDay(d.d) ? `#view/${d.d}` : `#w/${d.d}`; break;
    case 'share': if (shot) share(shot.blob, shotName()); break;
    // 아이폰 웹앱은 사진첩에 바로 넣을 수 없어, 공유 창의 '이미지 저장'으로 넣는다
    case 'save':
      if (!shot) break;
      if (isIOS && canShare) { toast("열린 창에서 '이미지 저장'을 누르세요"); share(shot.blob, shotName()); } else download(shot.blob, shotName());
      break;
    case 'edit': location.hash = `#w/${d.d}`; break;
    case 'del': {
      const old = S.getDay(d.d);
      S.removeDay(d.d);
      location.replace(`#log/${d.d.slice(0, 7)}`);
      toast(`${shortDate(d.d)} 기록을 지웠어요`, '되돌리기', () => { S.saveDay(d.d, old); render(); });
      break;
    }
    case 'export': (isIOS && canShare ? share : download)(new Blob([S.exportJson()], { type: 'application/json' }), `목표를행동으로_백업_${today()}.json`); break;
    case 'import': $('[data-file]').click(); break;
    case 'install': installEvent?.prompt(); installEvent = null; break;
    case 'hint-off': S.setOpt('hint', '1'); render(); break;
    case 'external': location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href); break;
  }
});

addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
// 어제 열어 둔 앱을 다시 켜면 오늘 날짜로
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || openedOn === today()) return;
  const r = route(), was = openedOn;
  openedOn = today();
  if (r.name !== 'w' || r.date === was || r.date === openedOn) { if (r.name === 'w') location.hash = '#w'; render(); }
});

render();
ensureFonts().then(() => app.querySelectorAll('textarea').forEach(grow));
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) navigator.serviceWorker.register('sw.js');
