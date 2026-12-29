/* ===========================================================
   My Planner — 섹션별 할 일 + 10분 단위 타임테이블 + 월간 달력
   데이터는 브라우저 localStorage 에 저장됩니다.
   =========================================================== */

const EMOJI_CDN = "https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/";
const STORE_KEY = "planner.v2";
const OLD_KEY = "planner.v1";
const DAY_START_HOUR = 5; // 하루는 새벽 5시에 시작 (밤샘 공부도 같은 날로 기록)
const HOUR = 3600000;
const SLOT = 10 * 60000;   // 타임테이블 한 칸 = 10분

/* ❄️ 겨울 팔레트 */
const PALETTE = [
  "#1f3a5f", // 미드나잇 네이비
  "#3b6ea5", // 서리 블루
  "#6fa8dc", // 아이스 블루
  "#a9c8e8", // 옅은 얼음
  "#4f8a9a", // 빙하 청록
  "#2f5d50", // 소나무
  "#7a9e83", // 세이지 그린
  "#9b2335", // 베리 레드
  "#c94c4c", // 호랑가시 레드
  "#d99a9a", // 서리 장미
  "#7a5c4e", // 코코아
  "#b08968", // 라떼
  "#8e8aa8", // 라벤더 황혼
  "#5e5873", // 겨울 밤
  "#9aa5b1", // 눈 회색
  "#3d4451", // 슬레이트
];
/* 섹션에 겨울 색을 차례로 입힐 때 순서 (서로 잘 구분되게) */
const WINTER_ORDER = ["#3b6ea5", "#9b2335", "#2f5d50", "#7a5c4e", "#6fa8dc", "#8e8aa8", "#c94c4c", "#4f8a9a", "#1f3a5f", "#b08968", "#7a9e83", "#5e5873", "#d99a9a", "#a9c8e8", "#9aa5b1", "#3d4451"];

const EMOJI_CHOICES = [
  "❄️", "⛄", "☃️", "🧣", "🧤", "🎄", "🎁", "🕯️",
  "🎿", "⛸️", "🛷", "🌨️", "🍵", "🫖", "🍫", "🍠",
  "🧦", "🐧",
  "📚", "📖", "📝", "✏️", "💻", "💼", "⚖️", "🚓",
  "🧮", "🔬", "🌏", "🗣️", "🎯", "🔥", "⭐", "💡",
  "🏃", "💪", "🧘", "🚴", "🍽️", "☕", "😴", "💊",
  "🏠", "🧹", "🛒", "💰", "📞", "📧", "🚗", "✈️",
  "🎨", "🎵", "🎮", "🎬", "📷", "🐶", "🌱", "❤️",
];

const CHECK_SVG = `<svg viewBox="0 0 12 12" fill="none"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ---------- 🍀 네잎클로버 표시 ----------
   완료한 할 일의 섹션 색으로 잎을 칠하고, 다 끝내면 체크 / 남으면 남은 개수 */
function clover(colors, content) {
  const lobes = [[11, 11], [21, 11], [21, 21], [11, 21]]; // 왼위, 오위, 오아래, 왼아래
  const n = colors.length;
  const fill = (i) => (n ? colors[Math.floor((i * n) / 4)] : "#d6d7db");
  let svg = `<svg class="clover" viewBox="0 0 32 32" aria-hidden="true">`;
  // 잎은 살짝 투명하게: 겹치는 가운데가 더 진하게 보여요
  lobes.forEach(([x, y], i) => { svg += `<circle cx="${x}" cy="${y}" r="9" fill="${fill(i)}" fill-opacity="${n ? 0.72 : 1}"/>`; });
  if (content === "check") {
    svg += `<path d="M10.5 16.3l3.8 3.8 7.4-7.6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else if (content) {
    svg += `<text x="16" y="16" text-anchor="middle" dominant-baseline="central" fill="#fff" font-size="12" font-weight="800" font-family="Pretendard, -apple-system, sans-serif">${content}</text>`;
  }
  return svg + `</svg>`;
}

/* ---------- 이모지 → 애플 이모지 이미지 ---------- */
function emo(ch) {
  const code = [...ch].map((c) => c.codePointAt(0).toString(16)).join("-");
  return `<img class="emo" src="${EMOJI_CDN}${code}.png" alt="${ch}" draggable="false" onerror="this.replaceWith(document.createTextNode(this.alt))">`;
}

/* ---------- 유틸 ---------- */
const $ = (s) => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = (n) => String(n).padStart(2, "0");
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const todayKey = () => dateKey(new Date(Date.now() - DAY_START_HOUR * HOUR));
const dayWindow = (k) => { const s = fromKey(k).getTime() + DAY_START_HOUR * HOUR; return [s, s + 24 * HOUR]; };
const hm = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
const hmShort = (ms) => { const m = Math.floor(ms / 60000); return `${Math.floor(m / 60)}H ${pad(m % 60)}M`; };
const korDur = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); const h = Math.floor(m / 60); return h ? `${h}시간 ${m % 60}분` : `${m}분`; };
const soft = (hex, a = 0.14) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const overlap = (a1, a2, b1, b2) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));

/* ---- 두 기기의 데이터를 항목별로 합치기 (Code.gs 와 같은 코드) ----
   - 항목마다 u(수정 시각)가 있고, 같은 id 면 더 최근 것을 사용
   - 지운 항목은 del[id] = 지운 시각 으로 기억해서 다시 살아나지 않게 함 */
function mergeStates(a, b) {
  if (!a) return b;
  if (!b) return a;
  var del = {}, k;
  [a.del || {}, b.del || {}].forEach(function (d) {
    for (k in d) del[k] = Math.max(del[k] || 0, d[k]);
  });
  var cutoff = Date.now() - 90 * 86400000; // 오래된 삭제 기록은 정리
  for (k in del) if (del[k] < cutoff) delete del[k];
  function alive(x) { return !(del[x.id] >= (x.u || 0)); }
  function pick(xs, ys) {
    var m = {}, order = [];
    (xs || []).concat(ys || []).forEach(function (x) {
      if (!x || !x.id) return;
      if (!m[x.id]) order.push(x.id);
      if (!m[x.id] || (x.u || 0) > (m[x.id].u || 0)) m[x.id] = x;
    });
    return order.map(function (id) { return m[id]; }).filter(alive);
  }
  var newer = (a.orderU || 0) >= (b.orderU || 0) ? a : b;
  var rank = {};
  (newer.sections || []).forEach(function (s, i) { rank[s.id] = i; });
  var sections = pick(a.sections, b.sections).sort(function (x, y) {
    var rx = x.id in rank ? rank[x.id] : 1e9, ry = y.id in rank ? rank[y.id] : 1e9;
    return rx - ry;
  });
  var todos = {};
  Object.keys(a.todos || {}).concat(Object.keys(b.todos || {})).forEach(function (day) {
    if (todos[day]) return;
    var list = pick((a.todos || {})[day], (b.todos || {})[day]);
    if (list.length) todos[day] = list;
  });
  var logs = pick(a.logs, b.logs).sort(function (x, y) { return x.start - y.start; });
  var goals = pick(a.goals, b.goals).sort(function (x, y) { return (x.o || 0) - (y.o || 0); });
  // Daily Move: 날짜별 진로 관련 작은 행동 (todos 와 같은 방식, 예전 파일에 없어도 됨)
  var careerActions = {};
  Object.keys(a.careerActions || {}).concat(Object.keys(b.careerActions || {})).forEach(function (day) {
    if (careerActions[day]) return;
    var list = pick((a.careerActions || {})[day], (b.careerActions || {})[day]);
    if (list.length) careerActions[day] = list;
  });
  var runA = a.runningU || 0, runB = b.runningU || 0;
  return {
    v: 3,
    sections: sections,
    todos: todos,
    logs: logs,
    goals: goals,
    careerActions: careerActions,
    running: runA >= runB ? (a.running || null) : (b.running || null),
    runningU: Math.max(runA, runB),
    orderU: Math.max(a.orderU || 0, b.orderU || 0),
    del: del,
    updatedAt: Math.max(a.updatedAt || 0, b.updatedAt || 0),
  };
}

/** 비교용: 키 순서와 상관없이 같은 내용이면 같은 문자열 */
function canon(v) {
  if (Array.isArray(v)) return "[" + v.map(canon).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}";
  return JSON.stringify(v);
}
const normalize = (s) => mergeStates(s && typeof s === "object" ? s : {}, {});

/* ---------- 상태 ---------- */
function defaultState() {
  return {
    sections: [
      { id: uid(), emoji: "📚", name: "공부", color: "#3b6ea5" },
      { id: uid(), emoji: "💼", name: "업무", color: "#2f5d50" },
      { id: uid(), emoji: "⛸️", name: "운동", color: "#9b2335" },
      { id: uid(), emoji: "☕", name: "개인", color: "#7a5c4e" },
    ],
    todos: {},     // { "YYYY-MM-DD": [{ id, sectionId, text, done, u }] }
    logs: [],      // [{ id, sectionId, start, end, u }]
    running: null, // { sectionId, start }
    runningU: 0,   // running 이 바뀐 시각
    orderU: 0,     // 섹션 순서가 바뀐 시각
    del: {},       // { id: 지운 시각 }
  };
}

function load() {
  try {
    const v2 = JSON.parse(localStorage.getItem(STORE_KEY));
    if (v2) return normalize(v2);
    const v1 = JSON.parse(localStorage.getItem(OLD_KEY));
    if (v1) { // 이전 버전 데이터 옮기기 (섹션·할 일 유지, 같은 이름의 활동 기록은 섹션으로 연결)
      const s = defaultState();
      s.sections = v1.sections.map((x, i) => ({ ...x, color: PALETTE[i % PALETTE.length] }));
      s.todos = v1.todos || {};
      const byName = Object.fromEntries(s.sections.map((x) => [x.name, x.id]));
      for (const list of Object.values(v1.logs || {})) {
        for (const l of list) {
          const act = (v1.activities || []).find((a) => a.id === l.activityId);
          if (act && byName[act.name]) s.logs.push({ id: l.id, sectionId: byName[act.name], start: l.start, end: l.end });
        }
      }
      return normalize(s);
    }
  } catch {}
  return defaultState();
}

let state = load();
function save(touch = true) {
  if (touch) {
    state.updatedAt = Date.now();
    if (typeof mergeAdjacentLogs === "function") mergeAdjacentLogs();
  }
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {}
  if (touch && typeof schedulePush === "function") schedulePush();
}
save(false);

/* 수정 시각 기록 도우미 (동기화 때 어느 쪽이 최신인지 판단) */
const touch = (o) => { o.u = Date.now(); return o; };
const tomb = (id) => { state.del[id] = Date.now(); };

/* ❄️ 예전 팔레트 색 → 겨울 색 (한 번만 바뀌고, 이미 겨울 색이면 그대로) */
const OLD_TO_WINTER = {
  "#a24bd1": "#3b6ea5", "#14a5b5": "#2f5d50", "#f07d12": "#9b2335", "#e8467c": "#7a5c4e",
  "#6b5cc4": "#5e5873", "#4a7cf0": "#6fa8dc", "#2fb36b": "#7a9e83", "#8bbf3f": "#4f8a9a",
  "#e3b021": "#b08968", "#e85d3f": "#c94c4c", "#d77fb4": "#d99a9a", "#8a5a3c": "#8e8aa8",
  "#c8a27a": "#a9c8e8", "#7b8794": "#9aa5b1", "#191919": "#1f3a5f",
};
const OLD_TO_WINTER_EMOJI = { "🏃": "⛸️", "🏠": "☕" };
function winterize() {
  let changed = false;
  for (const sec of state.sections) {
    const c = OLD_TO_WINTER[(sec.color || "").toLowerCase()];
    if (c) {
      sec.color = c;
      if (OLD_TO_WINTER_EMOJI[sec.emoji]) sec.emoji = OLD_TO_WINTER_EMOJI[sec.emoji];
      touch(sec);
      changed = true;
    }
  }
  return changed;
}
if (winterize()) save(false);

/* 🍽️ 칼로리 섹션(식단): 시간 기록·구글 캘린더 없이 음식과 칼로리만 */
const isKcalSec = (id) => (state.sections.find((x) => x.id === id) || {}).kind === "kcal";
const DIET_ID = "sec-diet"; // 기기마다 같은 id → 동기화해도 하나만 생김
if (!state.sections.some((x) => x.id === DIET_ID || x.name === "식단") && !state.del[DIET_ID]) {
  state.sections.push({ id: DIET_ID, emoji: "🍽️", name: "식단", color: "#b08968", kind: "kcal", calId: null, u: 1 });
  save(false);
}

/* 같은 섹션 기록이 거의 붙어 있으면(3분 이하 간격·겹침) 하나로 합치기
   → 구글 캘린더에도 쪼개진 일정 대신 하나의 일정으로 들어감 */
const MERGE_GAP = 3 * 60000;
function mergeAdjacentLogs() {
  const logs = state.logs.slice().sort((a, b) => a.start - b.start);
  const out = [];
  let merged = false;
  for (const l of logs) {
    // 같은 섹션의 가장 최근 기록 (사이에 다른 섹션 기록이 끼어 있으면 합치지 않음)
    const prev = out[out.length - 1];
    if (prev && prev.sectionId === l.sectionId && (prev.todoId || null) === (l.todoId || null) && l.start - prev.end <= MERGE_GAP) {
      if (l.end > prev.end) prev.end = l.end;
      if (l.memo && l.memo !== prev.memo) prev.memo = prev.memo ? `${prev.memo} · ${l.memo}`.slice(0, 60) : l.memo;
      touch(prev);
      tomb(l.id);
      merged = true;
      continue;
    }
    out.push(l);
  }
  if (merged) state.logs = out;
  return merged;
}
if (mergeAdjacentLogs()) save(false); // 동기화되면 서버에도 올라감


/* 기기별 화면 설정 (동기화하지 않음) */
const UI_KEY = "planner.ui";
const ui = (() => { try { return { calOpen: true, ...JSON.parse(localStorage.getItem(UI_KEY)) }; } catch { return { calOpen: true }; } })();
const saveUi = () => { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch {} };

let current = todayKey();
let viewMonth = fromKey(current); viewMonth.setDate(1);
let editing = false;
let openAdd = null;          // 할 일 입력창이 열린 섹션 id
let justAdded = false;       // 방금 할 일을 추가했으면 입력창 비우기
let focusAdd = false;        // 입력창에 포커스 주기

const todosOf = (k) => (state.todos[k] ||= []);
const secById = (id) => state.sections.find((s) => s.id === id) || { id, emoji: "❓", name: "삭제된 섹션", color: "#b8b8b8" };

/** 선택한 날의 기록(진행 중 포함), 하루 범위로 잘라서 */
function entriesFor(k) {
  const [ws, we] = dayWindow(k);
  const list = state.logs.slice();
  if (state.running) list.push({ id: "live", sectionId: state.running.sectionId, start: state.running.start, end: Date.now(), live: true });
  return list
    .filter((e) => overlap(e.start, e.end, ws, we) > 0)
    .map((e) => ({ ...e, s: Math.max(e.start, ws), e: Math.min(e.end, we) }))
    .sort((a, b) => a.s - b.s);
}

/* ===========================================================
   타이머
   =========================================================== */
function toggleTimer(sectionId, todoId = null) {
  if (isKcalSec(sectionId)) return;
  const now = Date.now();
  const r = state.running;
  if (r) {
    stopTimer(now);
    // 같은 섹션(할 일로 시작했으면 같은 할 일)을 다시 누르면 종료
    if (r.sectionId === sectionId && (r.todoId || null) === todoId) { save(); renderDay(); return; }
  }
  state.running = todoId ? { sectionId, start: now, todoId } : { sectionId, start: now }; // 다른 섹션/할 일 → 전환
  state.runningU = now;
  save();
  renderDay();
}
function stopTimer(end = Date.now()) {
  const r = state.running;
  if (!r) return;
  state.running = null;
  state.runningU = Date.now();
  if (end - r.start >= 1000) {
    const log = { id: uid(), sectionId: r.sectionId, start: r.start, end, u: Date.now() };
    if (r.todoId) {
      log.todoId = r.todoId;
      const t = findTodo(r.todoId);
      if (t) log.memo = t.text; // 할 일 이름이 기록 태그로
    }
    state.logs.push(log);
    trimOverlaps(log); // 타이머 도중 사후기록한 다른 섹션과 겹치면 정리
  }
}

/* ===========================================================
   상단 / 달력
   =========================================================== */
function renderTop() {
  $("#brand").innerHTML = `<span class="logo-b">MY</span><span class="logo-l">PLANNER</span>`;
  $("#winterBtn").innerHTML = `${emo("❄️")} 겨울 색`;
  $("#refreshBtn").innerHTML = `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4.5h-4.5"/></svg>`;
  $("#settingsBtn").innerHTML = `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.56 1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.56-1.1 1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1z"/></svg>`;
  $("#tsEdit").innerHTML = `${emo("✏️")} 수정`;
  $("#tsDelete").innerHTML = `${emo("🗑️")} 삭제`;
  $("#calToggle").innerHTML = `${emo("📅")}<span class="lbl">${ui.calOpen ? "달력 접기" : "달력"}</span>`;
  $("#calCard").classList.remove("hidden"); // 달력은 항상 표시
}

function renderCalendar() {
  const y = viewMonth.getFullYear(), m = viewMonth.getMonth();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  $("#calTitle").textContent = `${months[m]} ${y}`;
  loadMonthEvents(viewMonth);

  const wds = ["S", "M", "T", "W", "T", "F", "S"];
  let html = wds.map((w, i) => `<div class="cal-wd ${i === 0 ? "sun" : i === 6 ? "sat" : ""}">${w}</div>`).join("");

  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  for (let i = 0; i < first; i++) html += `<div class="cal-day other"></div>`;

  const tk = todayKey();
  for (let d = 1; d <= days; d++) {
    const k = dateKey(new Date(y, m, d));
    const dow = (first + d - 1) % 7;
    const list = (state.todos[k] || []).filter((t) => !isKcalSec(t.sectionId));
    const done = list.filter((t) => t.done);
    const left = list.length - done.length;

    const colors = [...new Set(done.map((t) => secById(t.sectionId).color))];
    const content = list.length && !left ? "check" : left ? String(left) : "";
    const hasEv = eventsOn(k).length > 0;

    html += `
      <button class="cal-day ${dow === 0 ? "sun" : dow === 6 ? "sat" : ""} ${k === tk ? "today" : ""} ${k === current ? "selected" : ""}" data-k="${k}">
        ${clover(colors, content)}
        <span class="num">${d}</span>
        <span class="ev-dot ${hasEv ? "" : "off"}"></span>
      </button>`;
  }
  $("#calGrid").innerHTML = html;
}

$("#calGrid").addEventListener("click", (e) => {
  const b = e.target.closest(".cal-day[data-k]");
  if (!b) return;
  current = b.dataset.k;
  renderCalendar();
  renderDay();
  showDayCard();
});
/** 고른 날짜의 하루 카드를 보여줌: 화면 밖이면 스크롤, 바뀐 날짜는 잠깐 깜빡임 */
/* ---------- 탭: TODAY / CALENDAR / GOALS / MOVE ---------- */
const TABS = ["today", "goals", "move"];
function setTab(t, { scroll = true } = {}) {
  if (t === "cal") t = "goals"; // 예전 CALENDAR 탭은 GOALS 탭으로 합침
  if (!TABS.includes(t)) t = "today";
  const prev = ui.tab;
  ui.tab = t;
  saveUi();
  const dir = TABS.indexOf(t) - TABS.indexOf(prev);
  document.querySelectorAll("[data-pane]").forEach((el) => {
    const on = el.dataset.pane === t;
    el.classList.toggle("pane-off", !on);
    el.classList.remove("pane-in-r", "pane-in-l");
    if (on && prev && prev !== t) { void el.offsetWidth; el.classList.add(dir > 0 ? "pane-in-r" : "pane-in-l"); }
  });
  document.querySelectorAll("#tabs .tab").forEach((b) => {
    b.classList.toggle("on", b.dataset.tab === t);
    b.setAttribute("aria-selected", b.dataset.tab === t);
  });
  if (scroll) window.scrollTo({ top: 0 });
}
document.querySelectorAll("#tabs .tab").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
setTab(ui.tab || "today", { scroll: false });

function showDayCard() {
  if (ui.tab !== "today") setTab("today");
  const head = document.querySelector(".day-head");
  if (!head) return;
  const r = head.getBoundingClientRect();
  if (r.top < 0 || r.top > window.innerHeight - 160) {
    window.scrollTo({ top: window.scrollY + r.top - 12, behavior: "smooth" });
  }
  head.classList.remove("flash");
  void head.offsetWidth; // 애니메이션 다시 시작
  head.classList.add("flash");
}
function slideCal(dir) {
  const el = $(".cal-grid");
  if (!el) return;
  el.classList.remove("cal-in-l", "cal-in-r"); void el.offsetWidth;
  el.classList.add(dir > 0 ? "cal-in-r" : "cal-in-l");
}
$("#prevMonth").onclick = () => { viewMonth.setMonth(viewMonth.getMonth() - 1); renderCalendar(); slideCal(-1); };
$("#nextMonth").onclick = () => { viewMonth.setMonth(viewMonth.getMonth() + 1); renderCalendar(); slideCal(1); };
$("#calToggle").onclick = () => { ui.calOpen = !ui.calOpen; saveUi(); renderTop(); renderCalendar(); };
$("#todayBtn").onclick = () => goTo(todayKey());
$("#refreshBtn").onclick = () => {
  $("#refreshBtn").classList.add("spin");
  // 저장 대기 중인 변경이 있으면 먼저 올리고 새로고침
  const go = () => location.reload();
  if (typeof pendingPush !== "undefined" && pendingPush && typeof push === "function") push().finally(go);
  else setTimeout(go, 250);
};

function goTo(k) {
  current = k;
  pickStart = null;
  if (typeof setPickHint === "function") setPickHint();
  viewMonth = fromKey(k); viewMonth.setDate(1);
  openAdd = null;
  renderCalendar();
  renderDay();
}
function shiftDay(n) { const d = fromKey(current); d.setDate(d.getDate() + n); goTo(dateKey(d)); }
$("#prevDay").onclick = () => shiftDay(-1);
$("#nextDay").onclick = () => shiftDay(1);

/* ===========================================================
   하루 카드
   =========================================================== */
function renderDayHead(entries) {
  const d = fromKey(current);
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  $("#dayDate").textContent = `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()} (${days[d.getDay()]})`;
  const total = entries.reduce((s, e) => s + (e.e - e.s), 0);
  $("#dayTotal").textContent = hmShort(total);
}

function renderFab() {
  const fab = $("#fab");
  const r = state.running;
  if (r) {
    const sec = secById(r.sectionId);
    fab.classList.add("running");
    fab.style.setProperty("--c", sec.color);
    fab.innerHTML = emo(sec.emoji);
    fab.title = `${sec.name} 기록 중`;
  } else {
    fab.classList.remove("running");
    fab.innerHTML = `<span class="fab-logo">MY</span>`;
    fab.title = "오늘로 이동";
  }
}
$("#fab").onclick = () => {
  if (current !== todayKey()) goTo(todayKey());
  setTab("today");
  document.querySelector(".day-card").scrollIntoView({ behavior: "smooth", block: "start" });
};

function renderNowBar() {
  const bar = $("#nowBar");
  const r = state.running;
  renderFab();
  setPickHint();
  if (!r) { bar.classList.add("hidden"); return; }
  const sec = secById(r.sectionId);
  bar.classList.remove("hidden");
  bar.style.setProperty("--c", sec.color);
  bar.style.setProperty("--cbg", soft(sec.color));
  bar.innerHTML = `
    <span class="dot"></span>
    <span class="what">${emo(sec.emoji)} ${esc(sec.name)}${r.todoId && findTodo(r.todoId) ? ` · ${esc(findTodo(r.todoId).text)}` : ""}<span class="since">${hm(r.start)}부터</span></span>
    <span class="clock" id="nowClock">${clock(Date.now() - r.start)}</span>
    <button class="stop" id="stopBtn">종료</button>`;
  $("#stopBtn").onclick = () => { stopTimer(); save(); renderDay(); };
}

function sectionTotals(entries) {
  const t = {};
  for (const e of entries) t[e.sectionId] = (t[e.sectionId] || 0) + (e.e - e.s);
  return t;
}

function renderSections(entries) {
  const totals = sectionTotals(entries);
  const list = todosOf(current);
  const wrap = $("#sections");
  wrap.parentElement.classList.toggle("editing", editing);
  $("#editToggle").classList.toggle("on", editing);
  $("#editToggle").textContent = editing ? "완료" : "편집";
  $("#winterBtn").classList.toggle("hidden", !editing);

  // 다시 그려도 입력 중이던 글자는 유지
  const typing = wrap.querySelector(".add-todo input");
  const typed = typing ? typing.value : "";
  const hadFocus = typing && document.activeElement === typing;

  if (!state.sections.length) {
    wrap.innerHTML = `<p class="empty-sec">${emo("🌱")} ＋ 섹션으로 시작해 보세요</p>`;
    return;
  }

  wrap.innerHTML = state.sections.map((sec) => {
    const items = sortTodos(list).filter((t) => t.sectionId === sec.id);
    const running = state.running?.sectionId === sec.id;
    const kcalSec = sec.kind === "kcal";
    const kcalSum = kcalSec ? items.reduce((n, t) => n + (Number(t.kcal) || 0), 0) : 0;
    return `
      <div class="section ${running ? "running" : ""} ${kcalSec ? "kcal-sec" : ""}" data-sec="${sec.id}" style="--c:${sec.color}">
        <div class="sec-head">
          <button class="sec-main" data-act="${kcalSec ? "open-add" : "timer"}" title="${kcalSec ? "눌러서 음식 추가" : "눌러서 시간 기록 시작/종료"}">
            <span class="sec-bar"></span>
            ${emo(sec.emoji)}
            <span class="sec-name">${esc(sec.name)}</span>
            ${kcalSec
              ? `<span class="sec-time kcal-sum">${kcalSum.toLocaleString()}<small> kcal</small></span>`
              : `<span class="sec-time" data-time="${sec.id}">${clock(totals[sec.id] || 0)}</span>`}
          </button>
          <button class="sec-add" data-act="open-add" aria-label="${kcalSec ? "음식 추가" : "할 일 추가"}">＋</button>
          <span class="sec-tools">
            <button class="tool arrow-tool" data-act="up" title="위로">↑</button>
            <button class="tool arrow-tool" data-act="down" title="아래로">↓</button>
            <button class="tool" data-act="settings" title="섹션 설정">${emo("⚙️")}</button>
          </span>
        </div>
        <ul class="todo-list">
          ${items.map((t) => kcalSec ? `
            <li class="todo kcal-item" data-id="${t.id}">
              <span class="food-dot"></span>
              <span class="todo-text" data-act="edittodo">${esc(t.text)}${t.note ? `<small class="food-note">${esc(t.note)}</small>` : ""}</span>
              <button class="kcal-val ${kcalPending.has(t.id) ? "pending" : ""}" data-act="editkcal" title="눌러서 칼로리 직접 입력">${
                kcalPending.has(t.id) ? "계산 중…" : Number.isFinite(t.kcal) ? `${t.kcal.toLocaleString()}<small> kcal</small>` : "입력"}</button>
              <button class="del" data-act="deltodo" aria-label="삭제">${emo("❌")}</button>
            </li>` : `
            <li class="todo ${t.done ? "done" : ""} ${state.running?.todoId === t.id ? "doing" : ""}" data-id="${t.id}">
              <button class="check" data-act="toggle" aria-label="완료">${CHECK_SVG}</button>
              <span class="todo-text" data-act="edittodo">${esc(t.text)}${t.routineId ? ` <span class="todo-badge">${emo("🔁")}</span>` : ""}${t.goalRef && goalById(t.goalRef.g) ? `<small class="todo-goal">${emo("🎯")} ${esc(goalById(t.goalRef.g).title)}</small>` : ""}${t.memo ? `<small class="todo-memo">${esc(t.memo)}</small>` : ""}</span>
              ${todoTime(t.id) ? `<span class="todo-time">${korDur(todoTime(t.id))}</span>` : ""}
              <button class="del" data-act="deltodo" aria-label="삭제">${emo("❌")}</button>
            </li>`).join("")}
        </ul>
        ${openAdd === sec.id ? `
          <form class="add-todo" autocomplete="off">
            <input name="text" placeholder="${kcalSec ? "음식 칼로리 입력 후 Enter (예: 샐러드 350)" : "할 일 입력 후 Enter"}" maxlength="120" />
            ${!kcalSec && goalsList().some((g) => g.status !== "done") ? `<select name="goal" class="add-goal">
              <option value="">목표 없음</option>
              ${goalsList().filter((g) => g.status !== "done").map((g) => `<option value="${g.id}" ${(ui.addGoal || {})[sec.id] === g.id ? "selected" : ""}>${esc(g.title)}</option>`).join("")}
            </select>` : ""}
          </form>` : ""}
      </div>`;
  }).join("");

  const gsel = openAdd && wrap.querySelector(`.section[data-sec="${openAdd}"] .add-goal`);
  if (gsel) {
    attachSelect(gsel);
    gsel.addEventListener("change", () => {
      ui.addGoal = { ...(ui.addGoal || {}), [openAdd]: gsel.value }; // 섹션마다 마지막 목표 기억
      saveUi();
      wrap.querySelector(`.section[data-sec="${openAdd}"] .add-todo input`)?.focus();
    });
  }
  const input = openAdd && wrap.querySelector(`.section[data-sec="${openAdd}"] .add-todo input`);
  if (input) {
    if (!justAdded) input.value = typed;
    if (hadFocus || focusAdd) input.focus();
  }
  justAdded = false;
  focusAdd = false;
}

$("#sections").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const secId = btn.closest(".section")?.dataset.sec;
  const sec = state.sections.find((s) => s.id === secId);
  const todoId = btn.closest(".todo")?.dataset.id;
  const list = todosOf(current);

  switch (btn.dataset.act) {
    case "timer":
      if (editing) { openSheet(secId); return; }
      toggleTimer(secId);
      return;
    case "settings":
      openSheet(secId);
      return;
    case "up":
    case "down": {
      const i = state.sections.indexOf(sec);
      const j = btn.dataset.act === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= state.sections.length) return;
      [state.sections[i], state.sections[j]] = [state.sections[j], state.sections[i]];
      state.orderU = Date.now();
      break;
    }
    case "open-add":
      // 입력창이 열려 있다가 ＋를 누르는 순간 닫힌 경우엔 다시 열지 않음
      if (lastAddClose.id === secId && Date.now() - lastAddClose.t < 400) return;
      openAdd = openAdd === secId ? null : secId;
      focusAdd = !!openAdd;
      break;
    case "toggle": {
      const t = list.find((x) => x.id === todoId);
      if (t) { t.done = !t.done; touch(t); syncSubFromTodo(t); }
      break;
    }
    case "edittodo": {
      if (!editing) {
        // 일반 모드: 할 일 메뉴 (식단 항목 제외)
        const t0 = list.find((x) => x.id === todoId);
        if (t0 && !isKcalSec(t0.sectionId)) openTodoSheet(t0.id);
        return;
      }
      const t = list.find((x) => x.id === todoId);
      const kcalItem = t && isKcalSec(t.sectionId);
      const text = t && prompt(kcalItem ? "음식 수정" : "할 일 수정", t.text);
      if (!text || !text.trim() || text.trim() === t.text) return;
      t.text = text.trim().slice(0, 120);
      touch(t);
      break;
    }
    case "editkcal": {
      const t = list.find((x) => x.id === todoId);
      if (!t) return;
      const v = prompt(`'${t.text}' 칼로리 (kcal)`, Number.isFinite(t.kcal) ? t.kcal : "");
      if (v === null) return;
      const n = v.trim() === "" ? null : Math.round(Number(v.replace(/[^\d.]/g, "")));
      if (n !== null && !Number.isFinite(n)) return;
      t.kcal = n;
      delete t.note;
      touch(t);
      break;
    }
    case "deltodo":
      unlinkSub(list.find((x) => x.id === todoId));
      state.todos[current] = list.filter((x) => x.id !== todoId);
      tomb(todoId);
      break;
    default:
      return;
  }
  save();
  renderCalendar();
  renderDay();
});

$("#sections").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = e.target.elements.text;
  const text = input.value.trim();
  if (!text) { openAdd = null; renderDay(); return; }
  const item = { id: uid(), sectionId: openAdd, text, done: false, u: Date.now() };
  if (isKcalSec(openAdd)) {
    // "샐러드 350" 처럼 숫자를 직접 적으면 AI 없이 그 칼로리로
    const m = text.match(/^(.*?)[\s,]*(\d{1,5})\s*(kcal|칼로리|cal)?$/i);
    if (m && m[1].trim()) { item.text = m[1].trim(); item.kcal = Number(m[2]); }
  }
  todosOf(current).push(item);
  // 🎯 목표를 골랐으면 그 목표의 하위 태스크로도 넣고 연결
  const goalId = e.target.elements.goal?.value;
  const g = goalId && goalById(goalId);
  if (g) linkTodoToGoal(item, g);
  justAdded = true;
  focusAdd = true;
  save();
  renderCalendar();
  renderDay(); // 입력창은 열린 채로 다시 포커스
});
$("#sections").addEventListener("keydown", (e) => {
  if (e.key === "Escape" && e.target.closest(".add-todo")) { openAdd = null; renderDay(); }
});
/** 다른 섹션 기록과 겹치면, 방금 저장한 기록(keep)을 우선하고 겹친 부분을 잘라냄. 잘린 기록 수를 돌려줌 */
function trimOverlaps(keep) {
  let n = 0;
  const cut = new Set(); // 이번에 잘린 기록만 (원래 짧은 기록은 건드리지 않음)
  for (const o of state.logs.slice()) {
    if (o === keep || o.sectionId === keep.sectionId) continue; // 같은 섹션은 '붙은 기록 합치기'가 처리
    if (o.end <= keep.start || o.start >= keep.end) continue;
    n++;
    if (o.start >= keep.start && o.end <= keep.end) {          // 완전히 덮임 → 삭제
      state.logs = state.logs.filter((x) => x !== o);
      tomb(o.id);
    } else if (o.start < keep.start && o.end > keep.end) {     // 가운데가 겹침 → 둘로 나눔
      const rest = { id: uid(), sectionId: o.sectionId, start: keep.end, end: o.end, u: Date.now() };
      state.logs.push(rest);
      o.end = keep.start;
      touch(o);
      cut.add(o); cut.add(rest);
    } else if (o.start < keep.start) {                          // 뒷부분이 겹침
      o.end = keep.start;
      touch(o);
      cut.add(o);
    } else {                                                    // 앞부분이 겹침
      o.start = keep.end;
      touch(o);
      cut.add(o);
    }
  }
  // 잘리고 나서 너무 짧아진(1분 미만) 조각은 정리
  for (const o of cut) {
    if (o.end - o.start < 60000) { state.logs = state.logs.filter((x) => x !== o); tomb(o.id); }
  }
  return n;
}

const kcalPending = new Set(); // (자동 계산 없음 — 화면 표시용으로만 남김)

/* 할 일 순서: o(순서 값)가 있으면 그 순서, 없으면 추가한 순서 */
function sortTodos(list) {
  return list
    .map((t, i) => [t, t.o ?? i * 1000])
    .sort((a, b) => a[1] - b[1])
    .map(([t]) => t);
}

/* ===========================================================
   할 일 꾹 눌러서 옮기기 (섹션 사이 이동 / 순서 바꾸기)
   =========================================================== */
const drag = { timer: null, id: null, x0: 0, y0: 0, ghost: null, active: false, target: null, before: null, suppressClick: false };

$("#sections").addEventListener("pointerdown", (e) => {
  const li = e.target.closest(".todo");
  if (!li || e.button > 0 || e.target.closest(".check, .del, .kcal-val")) return;
  if (editing && e.target.closest(".todo-text")) return; // 편집 모드에선 눌러서 수정
  drag.id = li.dataset.id;
  drag.li = li;
  drag.mouse = e.pointerType === "mouse"; // 마우스는 누르고 바로 끌기, 터치는 꾹 누르기
  drag.x0 = e.clientX; drag.y0 = e.clientY;
  clearTimeout(drag.timer);
  if (!drag.mouse) drag.timer = setTimeout(() => startDrag(li, e.clientX, e.clientY), 400);
});

function startDrag(li, x, y) {
  drag.active = true;
  const r = li.getBoundingClientRect();
  const g = li.cloneNode(true);
  g.classList.add("drag-ghost");
  g.style.width = `${r.width}px`;
  g.style.setProperty("--c", getComputedStyle(li).getPropertyValue("--c"));
  drag.dx = x - r.left; drag.dy = y - r.top;
  document.body.appendChild(g);
  drag.ghost = g;
  li.classList.add("drag-src");
  document.body.classList.add("dragging");
  if (navigator.vibrate) navigator.vibrate(15);
  moveDrag(x, y);
}

function moveDrag(x, y) {
  const g = drag.ghost;
  g.style.transform = `translate(${x - drag.dx}px, ${y - drag.dy}px) rotate(-1.5deg)`;
  // 손가락 아래 섹션 / 들어갈 자리 찾기
  document.querySelectorAll(".section.drop-target").forEach((el) => el.classList.remove("drop-target"));
  document.querySelectorAll(".drop-line").forEach((el) => el.remove());
  const el = document.elementFromPoint(x, y);
  const sec = el && el.closest(".section");
  drag.target = sec ? sec.dataset.sec : null;
  drag.before = null;
  if (!sec) return;
  sec.classList.add("drop-target");
  const ul = sec.querySelector(".todo-list");
  const rows = [...ul.querySelectorAll(".todo:not(.drag-src)")];
  const next = rows.find((row) => { const b = row.getBoundingClientRect(); return y < b.top + b.height / 2; });
  drag.before = next ? next.dataset.id : null;
  const line = document.createElement("li");
  line.className = "drop-line";
  ul.insertBefore(line, next || null);
  // 화면 끝에 가까우면 자동 스크롤
  if (y < 70) window.scrollBy(0, -12);
  else if (y > window.innerHeight - 70) window.scrollBy(0, 12);
}

function endDrag(cancel) {
  clearTimeout(drag.timer);
  if (!drag.active) { drag.id = null; return; }
  drag.active = false;
  drag.suppressClick = true;
  setTimeout(() => { drag.suppressClick = false; }, 300);
  drag.ghost?.remove();
  drag.ghost = null;
  document.body.classList.remove("dragging");
  document.querySelectorAll(".drag-src").forEach((el) => el.classList.remove("drag-src"));
  document.querySelectorAll(".section.drop-target").forEach((el) => el.classList.remove("drop-target"));
  document.querySelectorAll(".drop-line").forEach((el) => el.remove());
  const list = todosOf(current);
  const t = list.find((x) => x.id === drag.id);
  const target = drag.target;
  drag.id = null;
  if (cancel || !t || !target) return;
  // 옮긴 섹션 안의 순서를 다시 매김
  const ordered = sortTodos(list).filter((x) => x.sectionId === target && x.id !== t.id);
  const at = drag.before ? ordered.findIndex((x) => x.id === drag.before) : ordered.length;
  ordered.splice(at < 0 ? ordered.length : at, 0, t);
  t.sectionId = target;
  ordered.forEach((x, i) => { x.o = (i + 1) * 1000; touch(x); });
  save();
  renderCalendar();
  renderDay();
}

document.addEventListener("pointermove", (e) => {
  if (drag.active) { moveDrag(e.clientX, e.clientY); return; }
  if (!drag.id) return;
  const moved = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0);
  if (drag.mouse && moved > 5 && drag.li?.isConnected) { startDrag(drag.li, e.clientX, e.clientY); return; }
  if (!drag.mouse && moved > 8) { clearTimeout(drag.timer); drag.id = null; } // 터치: 스크롤로 판단
});
document.addEventListener("pointerup", () => endDrag(false));
document.addEventListener("pointercancel", () => endDrag(!drag.active));
// 끄는 동안 화면이 스크롤되지 않게 (iOS)
document.addEventListener("touchmove", (e) => { if (drag.active) e.preventDefault(); }, { passive: false });
// 끌고 난 직후 클릭(완료 체크 등)은 무시
document.addEventListener("click", (e) => { if (drag.suppressClick) { e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener("contextmenu", (e) => { if (e.target.closest(".todo")) e.preventDefault(); });

/* 입력창 밖을 누르면 닫기 (＋를 눌렀을 때만 보이게) */
let lastAddClose = { id: null, t: 0 };
$("#sections").addEventListener("focusout", (e) => {
  if (!e.target.closest(".add-todo")) return;
  setTimeout(() => {
    const a = document.activeElement;
    if (a && a.closest && a.closest(".add-todo")) return; // 할 일 추가 후 다시 그려진 입력창
    if (typeof pickPop !== "undefined" && pickPop) return;  // 목표 고르는 목록이 열려 있으면 유지
    if (!openAdd) return;
    lastAddClose = { id: openAdd, t: Date.now() };
    openAdd = null;
    renderDay();
  }, 120);
});

/* ===========================================================
   섹션 설정 시트 (추가 / 수정)
   =========================================================== */
let sheetFor = null;               // 수정 중인 섹션 id (null 이면 새 섹션)
let draft = { emoji: "📚", color: PALETTE[0] };

function openSheet(secId = null) {
  sheetFor = secId;
  const sec = secId && state.sections.find((s) => s.id === secId);
  if (sec) {
    draft = { emoji: sec.emoji, color: sec.color, kind: sec.kind || "" };
    $("#sheetName").value = sec.name;
  } else {
    const used = new Set(state.sections.map((s) => s.color));
    draft = { emoji: "❄️", color: WINTER_ORDER.find((c) => !used.has(c)) || PALETTE[0], kind: "" };
    $("#sheetName").value = "";
  }
  $("#sheetTitle").textContent = sec ? "섹션 설정" : "새 섹션";
  paintSheetCal(sec ? sec.calId : "");

  $("#sheetDelete").classList.toggle("hidden", !sec);
  paintSheet();
  $("#sheet").classList.remove("hidden");
  requestAnimationFrame(() => $("#sheet").classList.add("show"));
  if (!sec) setTimeout(() => $("#sheetName").focus(), 150);
}
function paintSheetCal(selected) {
  const wrap = $("#sheetCalWrap");
  $("#sheetKcal").checked = draft.kind === "kcal";
  wrap.classList.add("hidden"); // 시간 기록을 캘린더에 넣지 않으므로 숨김
  $("#sheetCal").innerHTML = calOptions(selected || "", { none: true });
  $("#sheetCalMsg").textContent = calListError ? `캘린더 목록을 못 불러왔어요: ${calListError}` : (calList.length ? "" : "캘린더 목록 불러오는 중…");
}

function closeSheet() {
  $("#sheet").classList.remove("show");
  setTimeout(() => $("#sheet").classList.add("hidden"), 200);
}

function paintSheet() {
  const name = $("#sheetName").value.trim() || "섹션 이름";
  const sheet = $("#sheetForm");
  sheet.style.setProperty("--c", draft.color);
  sheet.style.setProperty("--cbg", soft(draft.color, 0.12));
  $("#sheetPreview").innerHTML = `
    <span class="sec-bar"></span>${emo(draft.emoji)}
    <span class="pv-name">${esc(name)}</span>
    <span class="pv-time">0:00:00</span>
    <span class="pv-check"></span>`;
  $("#sheetEmojis").innerHTML = EMOJI_CHOICES.map((c) =>
    `<button type="button" class="${c === draft.emoji ? "on" : ""}" data-e="${c}">${emo(c)}</button>`).join("");
  const custom = !PALETTE.includes(draft.color);
  $("#sheetColors").innerHTML = PALETTE.map((c) =>
    `<button type="button" class="sw ${c === draft.color ? "on" : ""}" data-c="${c}" style="--sw:${c}" aria-label="${c}"></button>`).join("") +
    `<label class="sw custom ${custom ? "on" : ""}" style="--sw:${custom ? draft.color : "#ffffff"}" title="직접 고르기">
       <input type="color" id="customColor" value="${draft.color}" />
       <span>${custom ? "" : "＋"}</span>
     </label>`;
}

$("#sheetName").addEventListener("input", () => {
  $("#sheetPreview .pv-name").textContent = $("#sheetName").value.trim() || "섹션 이름";
});
$("#sheetEmojis").addEventListener("click", (e) => {
  const b = e.target.closest("[data-e]");
  if (b) { draft.emoji = b.dataset.e; paintSheet(); }
});
$("#sheetColors").addEventListener("click", (e) => {
  const b = e.target.closest("[data-c]");
  if (b) { draft.color = b.dataset.c; paintSheet(); }
});
$("#sheetColors").addEventListener("input", (e) => {
  if (e.target.id !== "customColor") return;
  draft.color = e.target.value;
  const sheet = $("#sheetForm");
  sheet.style.setProperty("--c", draft.color);
  sheet.style.setProperty("--cbg", soft(draft.color, 0.12));
  const lab = e.target.closest(".custom");
  lab.style.setProperty("--sw", draft.color);
  lab.querySelector("span").textContent = "";
  $("#sheetColors").querySelectorAll(".sw").forEach((x) => x.classList.toggle("on", x === lab));
});

$("#sheetForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("#sheetName").value.trim();
  if (!name) { $("#sheetName").focus(); return; }
  const sec = sheetFor && state.sections.find((s) => s.id === sheetFor);
  const kind = $("#sheetKcal").checked ? "kcal" : "";
  const calId = undefined; // 섹션의 캘린더 연결은 더 이상 바꾸지 않음
  const calPart = calId === undefined ? {} : { calId };
  if (sec) touch(Object.assign(sec, { name, emoji: draft.emoji, color: draft.color, kind }, calPart));
  else {
    state.sections.push({ id: uid(), name, emoji: draft.emoji, color: draft.color, kind, ...calPart, u: Date.now() });
    state.orderU = Date.now();
  }
  save();
  closeSheet();
  renderCalendar();
  renderDay();
});
$("#sheetDelete").onclick = () => {
  const sec = state.sections.find((s) => s.id === sheetFor);
  if (!sec || !confirm(`'${sec.name}' 섹션을 삭제할까요?\n모든 날짜의 이 섹션 할 일도 함께 지워져요. (시간 기록은 남아요)`)) return;
  if (state.running?.sectionId === sec.id) stopTimer();
  state.sections = state.sections.filter((s) => s.id !== sec.id);
  tomb(sec.id);
  state.orderU = Date.now();
  for (const k in state.todos) {
    state.todos[k].filter((t) => t.sectionId === sec.id).forEach((t) => tomb(t.id));
    state.todos[k] = state.todos[k].filter((t) => t.sectionId !== sec.id);
  }
  save();
  closeSheet();
  renderCalendar();
  renderDay();
};
$("#sheetCancel").onclick = closeSheet;
$("#sheet").addEventListener("click", (e) => { if (e.target.id === "sheet") closeSheet(); });
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!$("#sheet").classList.contains("hidden")) closeSheet();
  if (!$("#syncSheet").classList.contains("hidden")) closeSyncSheet();
  if (!$("#logSheet").classList.contains("hidden")) closeLogSheet();
  if (!$("#evSheet").classList.contains("hidden")) closeEvSheet();
  if (!$("#todoSheet").classList.contains("hidden")) closeTodoSheet();
  if (!$("#goalSheet").classList.contains("hidden")) closeGoalSheet();
  closeStatusMenu();
});
$("#showAddSection").onclick = () => openSheet();

$("#editToggle").onclick = () => { editing = !editing; openAdd = null; renderDay(); };

/* ❄️ 모든 섹션에 겨울 색 입히기 (편집 모드에서) */
$("#winterBtn").onclick = () => {
  if (!state.sections.length) return;
  if (!confirm("모든 섹션의 색을 겨울 색으로 바꿀까요?\n(나중에 섹션마다 다시 바꿀 수 있어요)")) return;
  state.sections.forEach((sec, i) => { sec.color = WINTER_ORDER[i % WINTER_ORDER.length]; touch(sec); });
  save();
  renderCalendar();
  renderDay();
};

/* ===========================================================
   10분 단위 타임테이블
   =========================================================== */
/**
 * 한 칸 [a, b) 의 칠하기 계산
 * - 겹치는 기록은 나중에 시작한 것이 위에 보임
 * - 섹션 전환 때 생기는 몇 초짜리 빈틈은 메워서 흰 줄이 보이지 않게
 */
function cellPaint(entries, a, b) {
  const segs = [];
  for (const e of entries) {
    const x = Math.max(e.s, a), y = Math.min(e.e, b);
    if (y > x) segs.push({ x, y, start: e.start, color: secById(e.sectionId).color, name: secById(e.sectionId).name, live: !!e.live });
  }
  if (!segs.length) return { bg: "", live: false, names: [] };
  const cuts = [...new Set([a, b, ...segs.flatMap((g) => [g.x, g.y])])].sort((p, q) => p - q);
  let parts = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const p = cuts[i], q = cuts[i + 1];
    const top = segs.filter((g) => g.x <= p && g.y >= q).sort((m, n) => n.start - m.start)[0];
    const color = top ? top.color : null;
    const last = parts[parts.length - 1];
    if (last && last.color === color) last.q = q;
    else parts.push({ p, q, color });
  }
  const GAP = 30000; // 30초 이하 빈틈은 메우기
  parts.forEach((part, i) => {
    if (part.color || part.q - part.p > GAP) return;
    const prev = parts[i - 1], next = parts[i + 1];
    if (prev && prev.color) part.color = prev.color;
    else if (next && next.color) part.color = next.color;
  });
  const pct = (t) => (((t - a) / SLOT) * 100).toFixed(3) + "%";
  const stops = parts.map((part) => `${part.color || "transparent"} ${pct(part.p)} ${pct(part.q)}`);
  return {
    bg: `linear-gradient(90deg, ${stops.join(", ")})`,
    live: segs.some((g) => g.live),
    names: [...new Set(segs.map((g) => g.name))],
  };
}

function renderTimetable(entries) {
  const [ws, we] = dayWindow(current);
  const now = Date.now();
  // 시간이 정해진 구글 캘린더 일정: 칸 안에 직접 그려서 기록 칸과 정확히 같은 위치
  const gevs = calendarOn() ? timedEventsBetween(ws, we) : [];
  let html = "";
  for (let h = 0; h < 24; h++) {
    const hour = (DAY_START_HOUR + h) % 24;
    const label = hour % 12 === 0 ? 12 : hour % 12;
    const first = h === 0 ? "first" : "";
    html += `<div class="tt-h ${first}">${label}</div>`;
    for (let s = 0; s < 6; s++) {
      const a = ws + (h * 6 + s) * SLOT, b = a + SLOT;
      // 한 칸(10분)을 한 장의 그라데이션으로 칠함 → 섹션이 바뀌는 지점에 틈(흰 줄)이 생기지 않음
      const { bg, live, names } = cellPaint(entries, a, b);
      let inner = bg ? `<i class="${live ? "lv" : ""}" style="background:${bg}"></i>` : "";
      for (const ev of gevs) {
        const x = Math.max(ev.start, a), y = Math.min(ev.end, b);
        if (y <= x) continue;
        const left = ((x - a) / SLOT) * 100, width = ((y - x) / SLOT) * 100;
        inner += `<b class="tt-evf" style="left:${left.toFixed(2)}%;width:${width.toFixed(2)}%"></b>`;
        // 라벨: 일정이 시작하는 칸 (하루 시작 전에 시작한 일정은 첫 칸)
        if ((ev.start >= a && ev.start < b) || (ev.start < ws && a === ws)) {
          const rowEnd = ws + (h + 1) * HOUR;
          const span = ((Math.min(ev.end, rowEnd) - x) / SLOT) * 100;
          inner += `<span class="tt-evl" style="left:${left.toFixed(2)}%;max-width:${Math.max(span, 60).toFixed(2)}%" title="${esc(ev.title || "")} ${hm(ev.start)}–${hm(ev.end)}">${esc(ev.title || "(제목 없음)")}</span>`;
        }
      }
      // 🏷 이 칸에서 시작하는 기록의 태그: 칸 안에서 시작 위치에 맞춰 라벨 (오른쪽 칸들 위로 이어짐)
      for (const e of entries) {
        if (!e.memo || e.s < a || e.s >= b) continue;
        const pct = ((e.s - a) / SLOT) * 100;
        const color = secById(e.sectionId).color;
        // 구글 캘린더처럼: 배경 없이 글자만, 그 줄에서 일정이 칠해진 범위 안에서만 (넘치면 …)
        const rowEnd = ws + (h + 1) * HOUR;
        const span = ((Math.min(e.e, rowEnd) - e.s) / SLOT) * 100;
        inner += `<span class="tt-tag ${isLight(color) ? "light" : ""}" style="left:${pct.toFixed(2)}%;max-width:${Math.max(span, 60).toFixed(2)}%">${esc(e.memo)}</span>`;
      }
      const best = names.length;
      const isNow = now >= a && now < b;
      const idx = h * 6 + s;
      const picked = pickStart !== null && idx === pickStart;
      html += `<div class="tt-c ${first} ${isNow ? "now" : ""} ${live && isNow ? "live" : ""} ${picked ? "pick" : ""}" data-i="${idx}" ${best ? `title="${esc(names.join(" · "))}"` : ""}>${inner}</div>`;
    }
  }
  $("#timetable").innerHTML = html;
}

/** 구글 캘린더 일정이 바뀌면 타임테이블 다시 그리기 (일정은 칸 안에 그려짐) */
function drawTimedEvents() { renderTimetable(entriesFor(current)); }

/** 밝은 색이면 글자를 검정으로 */
function isLight(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 170;
}

/** 캐시된 모든 달에서 [from, to) 와 겹치는 시간 지정 일정 (중복 제거) */
function timedEventsBetween(from, to) {
  const seen = new Set(), out = [];
  for (const c of Object.values(evCache)) {
    for (const e of c.list) {
      if (e.allDay || !overlap(e.start, e.end, from, to)) continue;
      const key = e.id + "@" + e.start;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(e);
    }
  }
  return out.sort((a, b) => a.start - b.start);
}


/* ===========================================================
   기록 목록
   =========================================================== */
function renderLogs(entries) {
  $("#logsSummary").textContent = entries.length ? `기록 ${entries.length}개 보기` : "아직 기록이 없어요";
  $("#logList").innerHTML = entries.slice().reverse().map((e) => {
    const sec = secById(e.sectionId);
    return `
      <li class="log ${e.live ? "" : "editable"}" style="--c:${sec.color}" data-id="${e.id}" ${e.live ? "" : 'title="눌러서 시간 수정"'}>
        <span class="bar"></span>
        <span class="n">${emo(sec.emoji)} ${esc(sec.name)}${e.memo ? `<span class="memo">${esc(e.memo)}</span>` : ""}</span>
        <span class="t">${hm(e.start)} – ${e.live ? "진행 중" : hm(e.end)}</span>
        <span class="d">${korDur(e.e - e.s)}</span>
        ${e.live ? "" : `<button class="del" aria-label="삭제">${emo("🗑️")}</button>`}
      </li>`;
  }).join("");
}
$("#logList").addEventListener("click", (e) => {
  const row = e.target.closest(".log.editable");
  if (!row) return;
  const b = e.target.closest(".del");
  if (!b) { openLogSheet({ id: row.dataset.id }); return; }
  const id = row.dataset.id;
  if (!confirm("이 기록을 삭제할까요?")) return;
  state.logs = state.logs.filter((l) => l.id !== id);
  tomb(id);
  save();
  renderDay();
});

/* ===========================================================
   지난 시간 기록 (사후 기록 / 수정)
   =========================================================== */
let pickStart = null;   // 타임테이블에서 고른 시작 칸 (0~143)
let logEditId = null;   // 수정 중인 기록 id
let logSec = null;      // 고른 섹션

const toHHMM = (ts) => hm(ts);
/** "HH:MM" → 선택한 날의 시각 (새벽 5시 전이면 다음날 새벽) */
function fromHHMM(v, dayKey = current) {
  const [h, m] = v.split(":").map(Number);
  let ts = fromKey(dayKey).getTime() + h * HOUR + m * 60000;
  if (h < DAY_START_HOUR) ts += 24 * HOUR;
  return ts;
}

/** 타임테이블 위 상태: 칸 고르는 중 / 🏃 기록중.. / 🧍 기록 대기.. */
function setPickHint() {
  const el = $("#ttHint");
  if (!el) return;
  el.classList.toggle("on", pickStart !== null);
  const r = state.running;
  el.classList.toggle("is-running", !!r && pickStart === null);
  if (r) el.style.setProperty("--c", secById(r.sectionId).color);
  if (pickStart !== null) el.innerHTML = "끝 칸 선택";
  else if (r) el.innerHTML = `<span class="runner">${emo("🏃")}</span><span class="st-text">기록중<i class="dots"></i></span>`;
  else el.innerHTML = `<span class="idler">${emo("🧍")}</span><span class="st-text">기록 대기<i class="dots"></i></span>`;
}

$("#timetable").addEventListener("click", (e) => {
  const cell = e.target.closest(".tt-c");
  if (!cell) return;
  const i = Number(cell.dataset.i);
  if (pickStart === null) {
    pickStart = i;
    cell.classList.add("pick");
    setPickHint();
    return;
  }
  const [ws] = dayWindow(current);
  const a = Math.min(pickStart, i), b = Math.max(pickStart, i);
  pickStart = null;
  setPickHint();
  renderTimetable(entriesFor(current));
  openLogSheet({ start: ws + a * SLOT, end: ws + (b + 1) * SLOT });
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && pickStart !== null) { pickStart = null; setPickHint(); renderTimetable(entriesFor(current)); }
});

$("#addLogBtn").onclick = () => {
  pickStart = null;
  setPickHint();
  // 오늘이면 최근 1시간, 다른 날이면 오전 9~10시
  const [ws] = dayWindow(current);
  let end = current === todayKey() ? Math.floor(Date.now() / SLOT) * SLOT : fromHHMM("10:00");
  end = Math.max(end, ws + SLOT);
  openLogSheet({ start: Math.max(ws, end - HOUR), end });
};

function openLogSheet({ id = null, start, end }) {
  if (!state.sections.length) { alert("먼저 섹션을 만들어 주세요."); return; }
  logEditId = id;
  const log = id && state.logs.find((l) => l.id === id);
  if (log) { start = log.start; end = log.end; logSec = log.sectionId; }
  else if (!state.sections.some((s) => s.id === logSec)) {
    logSec = (state.logs[state.logs.length - 1] || {}).sectionId;
    if (!state.sections.some((s) => s.id === logSec && s.kind !== "kcal")) logSec = (state.sections.find((s) => s.kind !== "kcal") || state.sections[0]).id;
  }
  $("#logTitle").textContent = log ? "기록 수정" : "시간 기록 추가";
  $("#logDelete").classList.toggle("hidden", !log);
  // 기록이 속한 날(새벽 5시 기준)을 날짜 칸에: 수정해도 다른 날로 옮겨지지 않게
  $("#logDate").value = dateKey(new Date(start - DAY_START_HOUR * HOUR));
  $("#logMemo").value = log && log.memo ? log.memo : "";
  $("#logStart").value = toHHMM(start);
  $("#logEnd").value = toHHMM(end);
  $("#logMsg").textContent = "";
  paintLogSecs();
  $("#logSheet").classList.remove("hidden");
  requestAnimationFrame(() => $("#logSheet").classList.add("show"));
  if (log) setTimeout(() => $("#logMemo").focus(), 150); // 기록을 눌렀으면 바로 메모 입력
}
function closeLogSheet() {
  $("#logSheet").classList.remove("show");
  setTimeout(() => $("#logSheet").classList.add("hidden"), 200);
}
function paintLogSecs() {
  const sec = secById(logSec);
  $("#logForm").style.setProperty("--c", sec.color);
  $("#logSecs").innerHTML = state.sections.filter((s) => s.kind !== "kcal").map((s) => `
    <button type="button" class="sec-chip ${s.id === logSec ? "on" : ""}" data-id="${s.id}" style="--c:${s.color}">
      ${emo(s.emoji)}<span>${esc(s.name)}</span>
    </button>`).join("");
}
$("#logSecs").addEventListener("click", (e) => {
  const b = e.target.closest(".sec-chip");
  if (b) { logSec = b.dataset.id; paintLogSecs(); }
});

$("#logForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const sv = $("#logStart").value, ev = $("#logEnd").value;
  if (!sv || !ev) return;
  const day = $("#logDate").value || current;
  const start = fromHHMM(sv, day);
  let end = fromHHMM(ev, day);
  if (end <= start) { $("#logMsg").textContent = "끝나는 시간이 시작보다 늦어야 해요 (하루는 새벽 5시에 시작해요)"; return; }
  const memo = $("#logMemo").value.trim().slice(0, 60);
  let log = logEditId && state.logs.find((l) => l.id === logEditId);
  if (log) touch(Object.assign(log, { sectionId: logSec, start, end, memo }));
  else { log = { id: uid(), sectionId: logSec, start, end, memo, u: Date.now() }; state.logs.push(log); }
  if (!log.memo) delete log.memo;
  const trimmed = trimOverlaps(log);
  state.logs.sort((a, b) => a.start - b.start);
  save();
  closeLogSheet();
  if (day !== current) goTo(day); else renderDay();
  if (trimmed) setTimeout(() => alert(`겹치는 기록 ${trimmed}개를 방금 저장한 시간에 맞춰 잘랐어요.`), 250);
});
$("#logDelete").onclick = () => {
  if (!logEditId || !confirm("이 기록을 삭제할까요?")) return;
  state.logs = state.logs.filter((l) => l.id !== logEditId);
  tomb(logEditId);
  save();
  closeLogSheet();
  renderDay();
};
$("#logCancel").onclick = closeLogSheet;
$("#logSheet").addEventListener("click", (e) => { if (e.target.id === "logSheet") closeLogSheet(); });

function renderDay() {
  ensureRoutines(current);
  const entries = entriesFor(current);
  renderEvents();
  renderDayHead(entries);
  renderNowBar();
  renderSections(entries);
  renderTimetable(entries);
  renderLogs(entries);
  renderMoves();
}

/* ===========================================================
   구글 캘린더 일정
   =========================================================== */
const evCache = {};   // "YYYY-MM" → { t, list }
const evLoading = {};
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

function eventsOn(k) {
  const c = evCache[k.slice(0, 7)];
  if (!c) return [];
  const ds = fromKey(k).getTime(), de = ds + 24 * HOUR;
  return c.list
    .filter((e) => (e.allDay ? e.startDate <= k && k < e.endDate : overlap(e.start, e.end, ds, de) > 0))
    .sort((a, b) => (b.allDay - a.allDay) || a.start - b.start);
}

async function loadMonthEvents(d, force = false) {
  if (!calendarOn()) return;
  const mk = monthKey(d);
  const c = evCache[mk];
  if (evLoading[mk] || (!force && c && Date.now() - c.t < 5 * 60000)) return;
  evLoading[mk] = true;
  try {
    const from = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    const to = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
    const res = await api("events", { from, to });
    if (!res.ok) throw new Error(res.error);
    evCache[mk] = { t: Date.now(), list: res.events };
    renderCalendar();
    renderEvents();
    drawTimedEvents();
  } catch (e) {
    console.warn("캘린더 불러오기 실패", e);
  } finally {
    evLoading[mk] = false;
  }
}

function renderEvents() {
  const box = $("#events");
  if (!calendarOn()) { box.classList.add("hidden"); return; }
  loadMonthEvents(fromKey(current));
  const next = fromKey(current); next.setDate(next.getDate() + 1);
  if (next.getDate() === 1) loadMonthEvents(next); // 타임테이블은 다음날 새벽까지 보여줌
  const list = eventsOn(current);
  box.classList.remove("hidden");
  box.innerHTML = `
    <div class="ev-head ${current === todayKey() ? "is-today" : ""}">${emo("📅")} <span>${current === todayKey() ? "오늘 일정" : "일정"}</span><span class="ev-count">${list.length || ""}</span>
      <button class="sec-add ev-add" id="evAdd" aria-label="일정 추가">＋</button></div>
    ${list.length ? `<ul class="ev-list">${list.map((e) => `
      <li class="ev ${e.editable && !e.recurring ? "editable" : ""}" data-key="${esc(e.calendarId || "")}|${esc(e.id)}" ${e.recurring ? 'title="반복 일정은 구글 캘린더 앱에서 수정해 주세요"' : ""}>
        <span class="ev-time">${e.allDay ? "종일" : hm(e.start)}</span>
        <span class="ev-title">${esc(e.title || "(제목 없음)")}</span>
      </li>`).join("")}</ul>` : `<p class="ev-empty">일정이 없어요</p>`}`;
}

/* ===========================================================
   내 구글 캘린더 목록 / 섹션 ↔ 캘린더 연결
   =========================================================== */
const CALS_KEY = "planner.cals";
let calList = (() => { try { return JSON.parse(localStorage.getItem(CALS_KEY)) || []; } catch { return []; } })();
let calListError = "";
// 처음 연결할 때 섹션 이름 → 캘린더 이름 자동 연결
const AUTO_CAL = { "공부": "study", "업무": "근무일정", "개인": "개인일정" };
// 캘린더가 없으면 한 번 새로 만들어 연결할 섹션
const AUTO_CREATE = ["운동", "이동"];

async function loadCalendars() {
  if (!syncOn()) return;
  try {
    const res = await api("calendars");
    if (!res.ok) throw new Error(res.error === "unknown action" ? "앱스 스크립트를 새 버전으로 배포해 주세요" : res.error);
    calList = res.calendars || [];
    calListError = "";
    try { localStorage.setItem(CALS_KEY, JSON.stringify(calList)); } catch {}
    // (시간 기록을 캘린더에 넣지 않으므로 섹션 ↔ 캘린더 자동 연결은 하지 않음)
  } catch (e) {
    calListError = e.message;
  }
}

async function autoAssignCalendars() {
  let changed = false;
  const byName = (n) => calList.find((c) => c.name.trim().toLowerCase() === String(n).trim().toLowerCase());
  for (const sec of state.sections) {
    if (sec.calId !== undefined || sec.kind === "kcal") continue; // 직접 고른(또는 '안 넣기') 섹션, 식단은 그대로
    let cal = byName(AUTO_CAL[sec.name] || sec.name);
    if (!cal && AUTO_CREATE.includes(sec.name)) {
      try {
        const res = await api("createCalendar", { name: sec.name }, "POST");
        if (res.ok && res.calendar) { cal = res.calendar; calList.push(cal); }
      } catch {}
    }
    if (cal) { sec.calId = cal.id; touch(sec); changed = true; }
  }
  if (changed) {
    try { localStorage.setItem(CALS_KEY, JSON.stringify(calList)); } catch {}
    save();
    renderDay();
  }
}

function calOptions(selected, { none = false } = {}) {
  const opts = none ? [`<option value="">캘린더에 안 넣기</option>`] : [];
  for (const c of calList) {
    opts.push(`<option value="${esc(c.id)}" ${c.id === selected ? "selected" : ""}>${esc(c.name)}${c.primary ? " (기본)" : ""}</option>`);
  }
  return opts.join("");
}

/* ===========================================================
   플래너에서 구글 캘린더 일정 추가 / 수정 / 삭제
   =========================================================== */
let evEdit = null; // { id, calendarId } 수정 중인 일정

$("#events").addEventListener("click", (e) => {
  if (e.target.closest("#evAdd")) { openEvSheet(null); return; }
  const li = e.target.closest(".ev.editable");
  if (!li) return;
  const [calendarId, id] = li.dataset.key.split("|");
  const ev = eventsOn(current).find((x) => x.id === id && (x.calendarId || "") === calendarId);
  if (ev) openEvSheet(ev);
});

function openEvSheet(ev) {
  evEdit = ev ? { id: ev.id, calendarId: ev.calendarId } : null;
  $("#evTitleH").textContent = ev ? "일정 수정" : "일정 추가";
  $("#evDelete").classList.toggle("hidden", !ev);
  $("#evName").value = ev ? ev.title || "" : "";
  const primary = (calList.find((c) => c.primary) || {}).id;
  $("#evCal").innerHTML = calList.length ? calOptions(ev ? ev.calendarId : primary) : `<option value="">기본 캘린더</option>`;
  $("#evCal").disabled = !!ev; // 다른 캘린더로 옮기기는 구글 캘린더 앱에서
  $("#evAllDay").checked = ev ? !!ev.allDay : false;
  let start, end;
  if (ev && !ev.allDay) { start = ev.start; end = ev.end; }
  else {
    const base = current === todayKey() ? Math.ceil(Date.now() / (30 * 60000)) * 30 * 60000 : fromHHMM("10:00");
    start = base; end = base + HOUR;
  }
  $("#evStart").value = hm(start);
  $("#evEnd").value = hm(end);
  $("#evMsg").textContent = "";
  toggleEvTimes();
  $("#evSheet").classList.remove("hidden");
  requestAnimationFrame(() => $("#evSheet").classList.add("show"));
  if (!ev) setTimeout(() => $("#evName").focus(), 150);
}
function closeEvSheet() {
  $("#evSheet").classList.remove("show");
  setTimeout(() => $("#evSheet").classList.add("hidden"), 200);
}
function toggleEvTimes() { $("#evTimes").classList.toggle("hidden", $("#evAllDay").checked); }
$("#evAllDay").addEventListener("change", toggleEvTimes);
$("#evCancel").onclick = closeEvSheet;
$("#evSheet").addEventListener("click", (e) => { if (e.target.id === "evSheet") closeEvSheet(); });

async function afterEventChange() {
  const d = fromKey(current);
  delete evCache[monthKey(d)];
  await loadMonthEvents(d, true);
  renderEvents();
  drawTimedEvents();
}

$("#evForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = $("#evName").value.trim();
  if (!title) { $("#evName").focus(); return; }
  const allDay = $("#evAllDay").checked;
  const body = { title, allDay, date: current, calendarId: $("#evCal").value };
  if (!allDay) {
    body.start = fromHHMM($("#evStart").value);
    body.end = fromHHMM($("#evEnd").value);
    if (!(body.end > body.start)) { $("#evMsg").textContent = "끝나는 시간이 시작보다 늦어야 해요"; return; }
  }
  if (evEdit) { body.id = evEdit.id; body.calendarId = evEdit.calendarId; }
  $("#evMsg").textContent = "구글 캘린더에 저장 중…";
  $("#evSave").disabled = true;
  try {
    const res = await api(evEdit ? "updateEvent" : "addEvent", body, "POST");
    if (!res.ok) throw new Error(res.error === "unknown action" ? "앱스 스크립트를 새 버전으로 배포해 주세요" : res.error);
    closeEvSheet();
    await afterEventChange();
  } catch (err) {
    $("#evMsg").textContent = `저장 실패: ${err.message}`;
  } finally {
    $("#evSave").disabled = false;
  }
});
$("#evDelete").onclick = async () => {
  if (!evEdit || !confirm("구글 캘린더에서 이 일정을 삭제할까요?")) return;
  $("#evMsg").textContent = "삭제 중…";
  try {
    const res = await api("deleteEvent", { id: evEdit.id, calendarId: evEdit.calendarId }, "POST");
    if (!res.ok) throw new Error(res.error === "unknown action" ? "앱스 스크립트를 새 버전으로 배포해 주세요" : res.error);
    closeEvSheet();
    await afterEventChange();
  } catch (err) {
    $("#evMsg").textContent = `삭제 실패: ${err.message}`;
  }
};

/* ===========================================================
   여러 기기 동기화 (Google Apps Script + 구글 드라이브)
   =========================================================== */
const SYNC_KEY = "planner.sync";
let sync = (() => { try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch { return {}; } })();
let pushTimer = null;
let calSyncError = "";
let pendingPush = false;

const syncOn = () => !!(sync.url && sync.token);
const calendarOn = () => syncOn() && sync.calendar !== false;
const saveSync = () => { try { localStorage.setItem(SYNC_KEY, JSON.stringify(sync)); } catch {} };

/** 이 브라우저가 데이터를 저장할 수 있는지 (앱 안 브라우저는 막혀 있는 경우가 많음) */
function storageWorks() {
  try {
    const k = "__planner_test__";
    localStorage.setItem(k, "1");
    const ok = localStorage.getItem(k) === "1";
    localStorage.removeItem(k);
    return ok;
  } catch { return false; }
}
const IN_APP = /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Line\/|; wv\)|DaumApps|everytimeApp|Bard|Gemini/i.test(navigator.userAgent);

async function api(action, extra = {}, method = "GET", cfg = sync) {
  try {
    return await apiRaw(action, extra, method, cfg);
  } catch (e) {
    // 브라우저가 응답을 못 읽은 경우 (Safari: "Load failed", Chrome: "Failed to fetch")
    if (e instanceof TypeError) {
      throw new Error("스크립트에 접속하지 못했어요. 웹 앱 URL 끝에 ?action=ping&token=비밀번호 를 붙여 새 탭에서 열어 보세요. {\"ok\":true} 가 나와야 정상이에요");
    }
    throw e;
  }
}
async function apiRaw(action, extra, method, cfg) {
  let r;
  // 응답이 20초 안에 없으면 멈춘 것으로 보고 오류 (앱 안 브라우저에서 생기기 쉬움)
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctrl && setTimeout(() => ctrl.abort(), 20000);
  try {
    if (method === "GET") {
      r = await fetch(`${cfg.url}?${new URLSearchParams({ action, token: cfg.token, ...extra })}`, ctrl ? { signal: ctrl.signal } : {});
    } else {
      // text/plain 으로 보내야 Apps Script 가 CORS 사전요청 없이 받아요
      r = await fetch(cfg.url, { method: "POST", body: JSON.stringify({ action, token: cfg.token, ...extra }), ...(ctrl ? { signal: ctrl.signal } : {}) });
    }
  } catch (e) {
    if (e && e.name === "AbortError") throw new Error("스크립트가 20초 동안 응답하지 않았어요. 앱 안 브라우저라면 Safari나 크롬에서 열어 주세요");
    throw e;
  } finally {
    if (timer) clearTimeout(timer);
  }
  const text = await r.text();
  try {
    return JSON.parse(text);
  } catch {
    // 로그인 페이지 같은 HTML 이 오면 배포 설정 문제
    throw new Error("스크립트 응답이 올바르지 않아요. 배포 시 '액세스 권한: 모든 사용자'로 했는지 확인해 주세요");
  }
}

function setStatus(st, msg = "") {
  const b = $("#syncBtn");
  b.dataset.status = syncOn() ? st : "off";
  b.title = { off: "동기화 설정", ok: "동기화됨", syncing: "저장 중…", error: `동기화 오류: ${msg}` }[b.dataset.status];
  const el = $("#syncState");
  if (el) el.textContent = syncOn()
    ? ({ ok: "✓ 연결됨", syncing: "저장 중…", error: `오류: ${msg}` }[st] || "") + (calSyncError && st === "ok" ? ` · 캘린더 기록 저장 실패: ${calSyncError}` : "")
    : "연결 안 됨";
}

function schedulePush() {
  if (!syncOn()) return;
  pendingPush = true;
  setStatus("syncing");
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, 1200);
}
async function push() {
  try {
    // 시간 기록은 구글 캘린더로 보내지 않음 (일정 보기·추가·수정만 연동)
    const res = await api("save", { data: state, logsToCalendar: false }, "POST");
    calSyncError = res.calendarError || "";
    if (calSyncError) console.warn("캘린더 기록 저장 실패:", calSyncError);
    if (!res.ok) throw new Error(res.error);
    pendingPush = false;
    if (res.data) applyMerged(res.data);
    setStatus("ok");
  } catch (e) {
    setStatus("error", e.message);
    pushTimer = setTimeout(push, 10000); // 잠시 후 다시 시도
  }
}
async function pull() {
  if (!syncOn() || pendingPush) return;
  try {
    const res = await api("load");
    if (!res.ok) throw new Error(res.error);
    if (!res.data) return setStatus("ok");
    const merged = applyMerged(res.data);
    if (canon(merged) !== canon(normalize(res.data))) schedulePush(); // 이 기기에만 있는 변경이 있으면 올리기
    else setStatus("ok");
  } catch (e) {
    setStatus("error", e.message);
  }
}
/** 서버 데이터와 이 기기 데이터를 항목별로 합치기 */
function applyMerged(remote) {
  const merged = mergeStates(state, normalize(remote));
  if (canon(merged) !== canon(state)) {
    state = merged;
    if (removeStrayDefaultSections()) schedulePush();
    save(false);
    renderGoals();
    renderCalendar();
    renderDay();
  }
  return merged;
}
/** 서버 데이터로 통째로 바꾸기 (처음 연결할 때만) */
function applyRemote(data) {
  state = normalize(data);
  save(false);
  if (typeof renderGoals === "function") setTimeout(renderGoals, 0);
  if (winterize()) save();
  renderTop();
  renderCalendar();
  renderDay();
}

/* ---------- 설정 창 ---------- */
function openSyncSheet() {
  $("#syncUrl").value = sync.url || "";
  $("#syncToken").value = sync.token || "";
  $("#syncCal").checked = sync.calendar !== false;

  $("#syncDisconnect").classList.toggle("hidden", !syncOn());
  $("#syncLinkBtn").classList.toggle("hidden", !syncOn());
  setStatus(syncOn() ? "ok" : "off");
  if (!storageWorks()) $("#syncState").textContent = "⚠️ 이 브라우저는 데이터를 저장할 수 없어요. 동기화는 Safari나 크롬에서 열어 주세요";
  else if (IN_APP) $("#syncState").textContent = "⚠️ 앱 안 브라우저에서는 동기화가 안 될 수 있어요. 가능하면 Safari나 크롬에서 열어 주세요";
  $("#syncSheet").classList.remove("hidden");
  requestAnimationFrame(() => $("#syncSheet").classList.add("show"));
}
function closeSyncSheet() {
  $("#syncSheet").classList.remove("show");
  setTimeout(() => $("#syncSheet").classList.add("hidden"), 200);
}

/** 이 기기에 할 일·기록·목표가 하나라도 있는지 */
function hasRealContent() {
  return Object.values(state.todos).some((l) => l && l.length) || state.logs.length > 0 || goalsList().length > 0
    || Object.values(state.careerActions || {}).some((l) => l && l.length);
}
/** 할 일·기록·목표·타이머가 하나도 연결되지 않은 섹션을 지움 (다른 기기와 합치기 전) */
function sectionUsed(id) {
  return Object.values(state.todos).some((l) => (l || []).some((t) => t.sectionId === id))
    || state.logs.some((l) => l.sectionId === id)
    || goalsList().some((g) => g.secId === id)
    || state.running?.sectionId === id;
}
function pruneUnusedSections() {
  state.sections = state.sections.filter((x) => x.id === DIET_ID || sectionUsed(x.id));
}

/** 다른 기기에서 손대지 않은 기본 섹션(공부·업무·운동·개인)이 합쳐져 들어온 경우 정리
    - 이름을 바꾸거나 고친 적 없는(u 없음) 기본 이름 섹션이고, 할 일이 없고, 기록은 1분 미만뿐일 때만 */
const DEFAULT_SEC_NAMES = ["공부", "업무", "운동", "개인"];
function removeStrayDefaultSections() {
  const real = state.sections.filter((x) => x.u && x.id !== DIET_ID); // 직접 손본 섹션이 있을 때만 (새로 시작한 기기는 건드리지 않음)
  if (!real.length) return false;
  let changed = false;
  for (const sec of state.sections.slice()) {
    if (sec.u || !DEFAULT_SEC_NAMES.includes(sec.name)) continue;
    const hasTodo = Object.values(state.todos).some((l) => (l || []).some((t) => t.sectionId === sec.id));
    const logs = state.logs.filter((l) => l.sectionId === sec.id);
    if (hasTodo || logs.some((l) => l.end - l.start >= 60000) || state.running?.sectionId === sec.id) continue;
    logs.forEach((l) => tomb(l.id));
    state.logs = state.logs.filter((l) => l.sectionId !== sec.id);
    state.sections = state.sections.filter((x) => x.id !== sec.id);
    tomb(sec.id);
    changed = true;
  }
  return changed;
}

async function connect(cfg, { askConflict = true } = {}) {
  const ping = await api("ping", {}, "GET", cfg);
  if (!ping.ok) throw new Error(ping.error === "unauthorized" ? "비밀번호가 맞지 않아요" : ping.error);
  const res = await api("load", {}, "GET", cfg);
  if (!res.ok) throw new Error(res.error);
  const prev = sync;
  sync = cfg;
  saveSync();
  const remote = res.data;
  // 이 기기에 실제로 쓴 내용(할 일·기록·목표)이 있을 때만 합침. 손대지 않은 기본 섹션이 끼어들지 않게
  const localUsed = hasRealContent();
  const sameAsBefore = prev.url === cfg.url && prev.token === cfg.token;
  if (remote && sameAsBefore) {
    // 이미 이 주소로 연결돼 있던 기기: 묻지 않고 항목별로 합치기
    applyMerged(remote);
    await push();
  } else if (remote && localUsed && askConflict) {
    // 이 기기에서 쓰던 데이터가 있으면 드라이브 데이터와 항목별로 합침 (아무것도 안 들어 있는 섹션은 빼고)
    pruneUnusedSections();
    // (확인창으로 고르게 하면, 확인창이 안 뜨는 브라우저에서 드라이브가 덮어써질 수 있어서 덮어쓰기는 없앰)
    applyMerged(remote);
    await push();
  } else if (remote) {
    applyRemote(remote);
  } else {
    state.updatedAt = state.updatedAt || Date.now();
    save(false);
    await push();
  }
  for (const k in evCache) delete evCache[k];
  setStatus("ok");
  renderCalendar();
  renderDay();
  loadCalendars();
}

$("#syncForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const cfg = {
    url: $("#syncUrl").value.trim(),
    token: $("#syncToken").value.trim(),
    calendar: $("#syncCal").checked,

  };
  if (!/^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[^/]+\/exec$/.test(cfg.url)) {
    $("#syncState").textContent = "웹 앱 URL 은 https://script.google.com/macros/s/…/exec 형식이에요";
    return;
  }
  if (!cfg.token) { $("#syncToken").focus(); return; }
  if (!storageWorks()) {
    $("#syncState").textContent = "이 브라우저는 데이터를 저장할 수 없어서 동기화를 쓸 수 없어요. Safari나 크롬에서 열어 주세요";
    return;
  }
  const btn = $("#syncForm .sheet-save");
  btn.disabled = true;
  $("#syncState").textContent = "연결 확인 중… (최대 20초)";
  try {
    await connect(cfg);
    $("#syncState").textContent = "✓ 연결됐어요";
    setTimeout(closeSyncSheet, 700);
  } catch (err) {
    $("#syncState").textContent = `연결 실패: ${err.message}`;
  } finally {
    btn.disabled = false;
  }
});
$("#syncDisconnect").onclick = () => {
  if (!confirm("이 기기에서 동기화를 끌까요? (드라이브 데이터는 그대로 남아요)")) return;
  sync = {};
  saveSync();
  for (const k in evCache) delete evCache[k];
  setStatus("off");
  closeSyncSheet();
  renderCalendar();
  renderDay();
};
$("#syncLinkBtn").onclick = async () => {
  const code = btoa(unescape(encodeURIComponent(JSON.stringify(sync))));
  const link = `${location.origin}${location.pathname}#connect=${code}`;
  try { await navigator.clipboard.writeText(link); $("#syncState").textContent = "✓ 링크를 복사했어요. 다른 기기 브라우저에서 열면 바로 연결돼요"; }
  catch { prompt("이 링크를 다른 기기에서 열어 주세요", link); }
};
$("#syncBtn").onclick = openSyncSheet;
$("#syncCancel").onclick = closeSyncSheet;
$("#syncSheet").addEventListener("click", (e) => { if (e.target.id === "syncSheet") closeSyncSheet(); });

/** 다른 기기 연결 링크(#connect=...)로 들어온 경우 */
async function handleConnectLink() {
  const m = location.hash.match(/^#connect=(.+)$/);
  if (!m) return;
  history.replaceState(null, "", location.pathname + location.search);
  try {
    const cfg = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
    await connect(cfg, { askConflict: !!state.updatedAt });
  } catch (err) {
    alert(`동기화 연결 실패: ${err.message}`);
  }
}

/** 가져오기 링크(#import=...): 목표(+하위 태스크)를 이 플래너에 추가. 이미 있는 목표(같은 id)는 건너뜀 */
function handleImportLink() {
  const m = location.hash.match(/^#import=(.+)$/);
  if (!m) return;
  history.replaceState(null, "", location.pathname + location.search);
  let data;
  try { data = JSON.parse(decodeURIComponent(escape(atob(m[1])))); } catch { alert("가져오기 링크가 올바르지 않아요"); return; }
  const incoming = Array.isArray(data.goals) ? data.goals : [];
  let added = 0;
  for (const g of incoming) {
    if (!g || !g.id || !g.title || goalById(g.id) || state.del[g.id]) continue;
    const o = Math.max(0, ...goalsList().map((x) => x.o || 0)) + 1000;
    goalsList().push({
      id: String(g.id), title: String(g.title).slice(0, 80), status: g.status || "todo",
      ...(g.due ? { due: g.due } : {}), ...(g.memo ? { memo: String(g.memo).slice(0, 120) } : {}),
      ...(g.secId && state.sections.some((y) => y.id === g.secId) ? { secId: g.secId } : {}),
      subs: (g.subs || []).map((x) => ({ id: String(x.id || uid()), text: String(x.text).slice(0, 80), done: !!x.done, ...(x.due ? { due: x.due } : {}), ...(x.todoId ? { todoId: String(x.todoId) } : {}) })),
      o, u: Date.now(),
    });
    // 이미 있는 할 일과 연결 (하위 태스크의 todoId → 그 할 일에 goalRef)
    const ng = goalById(String(g.id));
    for (const x of ng.subs) {
      if (!x.todoId) continue;
      const t = findTodo(x.todoId);
      if (!t) { delete x.todoId; continue; } // 이 기기에 그 할 일이 없으면 연결만 빼고 하위 태스크는 남김
      t.goalRef = { g: ng.id, s: x.id };
      x.done = !!t.done;
      touch(t);
    }
    ui.goalOpen[g.id] = true;
    added++;
  }
  // 할 일: [{ id, day: "YYYY-MM-DD", sectionId, text }]
  let addedTodos = 0, firstDay = null;
  for (const t of Array.isArray(data.todos) ? data.todos : []) {
    if (!t || !t.id || !t.text || !/^\d{4}-\d{2}-\d{2}$/.test(t.day || "") || findTodo(t.id) || state.del[t.id]) continue;
    const sec = state.sections.find((x) => x.id === t.sectionId && x.kind !== "kcal") || state.sections.find((x) => x.kind !== "kcal");
    if (!sec) continue;
    todosOf(t.day).push({ id: String(t.id), sectionId: sec.id, text: String(t.text).slice(0, 120), done: false, u: Date.now() });
    addedTodos++;
    firstDay = firstDay || t.day;
  }
  saveUi();
  save();
  renderGoals();
  renderCalendar();
  if (addedTodos && firstDay) { goTo(firstDay); showDayCard(); }
  else if (added) { setTab("goals"); const card = $("#goalsCard"); if (card) card.scrollIntoView({ behavior: "smooth", block: "start" }); }
  const msg = [added && `목표 ${added}개`, addedTodos && `할 일 ${addedTodos}개`].filter(Boolean).join(", ");
  setTimeout(() => alert(msg ? `${msg}를 가져왔어요` : "이미 가져온 항목이에요"), 300);
}
window.addEventListener("hashchange", handleImportLink);

async function initSync() {
  $("#syncBtn").innerHTML = `${emo("☁️")}<span class="lbl">동기화</span><span class="sync-dot"></span>`;
  await handleConnectLink();
  window.addEventListener("hashchange", handleConnectLink);
  setStatus(syncOn() ? "ok" : "off");
  if (!syncOn()) return;
  pull();
  loadCalendars();
  setInterval(() => { if (document.visibilityState === "visible") pull(); }, 20000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    pull();
    loadMonthEvents(fromKey(current), true);
  });
}

/* ===========================================================
   할 일 메뉴 (오늘 하기 / 다른 날 / 루틴 / 시작 / 메모 / 수정 / 삭제)
   =========================================================== */
/** id 로 할 일 찾기 (모든 날짜에서) */
function findTodo(id) {
  for (const k in state.todos) { const x = state.todos[k].find((y) => y.id === id); if (x) return x; }
  return null;
}
/** 이 할 일에 쓴 시간 (연결된 기록 + 지금 진행 중) */
function todoTime(id) {
  let ms = 0;
  for (const l of state.logs) if (l.todoId === id) ms += l.end - l.start;
  const r = state.running;
  if (r && r.todoId === id) ms += Date.now() - r.start;
  return ms;
}
/** 할 일이 들어 있는 날짜 */
function todoDay(id) {
  for (const k in state.todos) if (state.todos[k].some((x) => x.id === id)) return k;
  return null;
}
/** 할 일을 다른 날로 옮김 (동기화 때 예전 날에 다시 생기지 않도록 삭제 표시 후 더 새로운 시각으로) */
function moveTodo(id, toDay) {
  const from = todoDay(id);
  if (!from || from === toDay) return;
  const t = state.todos[from].find((x) => x.id === id);
  state.todos[from] = state.todos[from].filter((x) => x.id !== id);
  tomb(id);
  t.u = Date.now() + 1;
  delete t.o;
  todosOf(toDay).push(t);
}

/* 🔁 루틴: 섹션에 저장 (sec.routines) → 해당 요일 날짜를 열면 할 일이 자동으로 생김 */
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
function ensureRoutines(day) {
  const dow = fromKey(day).getDay();
  let added = false;
  for (const sec of state.sections) {
    for (const r of sec.routines || []) {
      if (day < r.start || (r.end && day > r.end) || !r.days.includes(dow)) continue;
      const list = todosOf(day);
      if (list.some((t) => t.routineId === r.id)) continue;
      const id = `${r.id}~${day}`; // 기기마다 같은 id → 동기화해도 하나만
      if (state.del[id]) continue;   // 그날 지운 루틴 할 일은 다시 만들지 않음
      list.push({ id, sectionId: sec.id, text: r.text, done: false, routineId: r.id, u: 1 });
      added = true;
    }
  }
  if (added) save(false);
}
const routineOf = (t) => {
  for (const sec of state.sections) for (const r of sec.routines || []) if (r.id === t.routineId) return { sec, r };
  return null;
};

let sheetTodo = null;
function openTodoSheet(id) {
  sheetTodo = id;
  paintTodoSheet();
  $("#todoSheet").classList.remove("hidden");
  requestAnimationFrame(() => $("#todoSheet").classList.add("show"));
}
function closeTodoSheet() {
  $("#todoSheet").classList.remove("show");
  setTimeout(() => $("#todoSheet").classList.add("hidden"), 200);
  $("#routinePick").classList.add("hidden");
}
function paintTodoSheet() {
  const t = findTodo(sheetTodo);
  if (!t) { closeTodoSheet(); return; }
  const sec = secById(t.sectionId);
  const day = todoDay(t.id);
  const ms = todoTime(t.id);
  const n = state.logs.filter((l) => l.todoId === t.id).length;
  const ro = t.routineId && routineOf(t);
  const doing = state.running?.todoId === t.id;
  $("#todoForm").style.setProperty("--c", sec.color);
  $("#tsTitle").textContent = t.text;
  $("#tsInfo").innerHTML = [
    `${emo(sec.emoji)} ${esc(sec.name)}`,
    `${fromKey(day).getMonth() + 1}/${fromKey(day).getDate()}`,
    ms ? `⏱ ${korDur(ms)}${n ? ` (${n}번)` : ""}` : "⏱ 아직 기록 없음",
    ro && !ro.r.end ? `🔁 ${ro.r.days.length === 7 ? "매일" : ro.r.days.map((d) => WEEK[d]).join("")}` : "",
  ].filter(Boolean).join(" · ");
  $("#tsMemoText").textContent = t.memo || "";
  const acts = [];
  if (day !== todayKey()) acts.push(["today", "📅", "오늘 하기"]);
  acts.push(["other", "↪️", "다른 날 하기"]);
  acts.push(["routine", "🔁", ro && !ro.r.end ? "루틴 해제" : "루틴으로 만들기"]);
  acts.push(["start", doing ? "⏹️" : "▶️", doing ? "멈추기" : "시작하기"]);
  acts.push(["memo", "📝", t.memo ? "메모 수정" : "메모"]);
  acts.push(["goal", "🎯", t.goalRef && goalById(t.goalRef.g) ? "목표 연결 해제" : "목표에 넣기"]);
  $("#tsActs").innerHTML = acts.map(([k, e, label]) => `<button type="button" class="ts-act" data-k="${k}"><span class="ts-ico">${emo(e)}</span>${label}</button>`).join("");
  $("#tsDate").value = day;
}

$("#tsActs").addEventListener("click", (e) => {
  const b = e.target.closest(".ts-act");
  if (!b) return;
  const t = findTodo(sheetTodo);
  if (!t) return;
  switch (b.dataset.k) {
    case "today":
      moveTodo(t.id, todayKey());
      break;
    case "other":
      // 숨겨둔 날짜 칸을 열어 고르게 함
      try { $("#tsDate").showPicker(); } catch { $("#tsDate").focus(); $("#tsDate").click(); }
      return;
    case "routine": {
      const ro = t.routineId && routineOf(t);
      if (ro && !ro.r.end) {
        if (!confirm("루틴을 해제할까요? (오늘까지의 할 일은 남아요)")) return;
        ro.r.end = todoDay(t.id);
        touch(ro.sec);
        break;
      }
      const dow = fromKey(todoDay(t.id)).getDay();
      routineDays = new Set([dow]);
      paintRoutinePick();
      $("#routinePick").classList.remove("hidden");
      return;
    }
    case "start":
      toggleTimer(t.sectionId, t.id);
      closeTodoSheet();
      return;
    case "goal": {
      if (t.goalRef && goalById(t.goalRef.g)) {
        // 연결 해제: 하위 태스크는 목표에 남김
        const r = subOfTodo(t);
        if (r) { delete r.x.todoId; touch(r.g); }
        delete t.goalRef;
        touch(t);
        renderGoals();
        break;
      }
      const open = goalsList().filter((g) => g.status !== "done");
      if (!open.length) { alert("먼저 GOALS에 목표를 만들어 주세요."); return; }
      // 목표 고르기 (사이트 디자인 목록)
      closePick();
      const pop = document.createElement("div");
      pop.className = "pk-pop pk-list";
      pop.innerHTML = open.map((g) => `<button type="button" class="pk-opt" data-g="${g.id}">${g.secId && state.sections.some((y) => y.id === g.secId) ? emo(secById(g.secId).emoji) : emo("🎯")}<span>${esc(g.title)}</span></button>`).join("");
      pop.addEventListener("click", (ev) => {
        const pb = ev.target.closest("[data-g]");
        if (!pb) return;
        linkTodoToGoal(t, goalById(pb.dataset.g));
        closePick();
        save();
        renderGoals();
        renderDay();
        paintTodoSheet();
      });
      placePop(pop, b);
      return;
    }
    case "memo": {
      const v = prompt("메모 (한 줄)", t.memo || "");
      if (v === null) return;
      if (v.trim()) t.memo = v.trim().slice(0, 80); else delete t.memo;
      touch(t);
      break;
    }
  }
  save();
  renderCalendar();
  renderDay();
  paintTodoSheet();
  if (b.dataset.k === "today") closeTodoSheet();
});
$("#tsDate").addEventListener("change", () => {
  const v = $("#tsDate").value;
  const t = findTodo(sheetTodo);
  if (!v || !t || v === todoDay(t.id)) return;
  moveTodo(t.id, v);
  save();
  closeTodoSheet();
  goTo(v); // 옮긴 날로 이동해서 보여줌
});

let routineDays = new Set();
function paintRoutinePick() {
  $("#rpDays").innerHTML = WEEK.map((w, i) => `<button type="button" class="rp-day ${routineDays.has(i) ? "on" : ""} ${i === 0 ? "sun" : i === 6 ? "sat" : ""}" data-d="${i}">${w}</button>`).join("");
  $("#rpAll").classList.toggle("on", routineDays.size === 7);
}
$("#rpDays").addEventListener("click", (e) => {
  const b = e.target.closest(".rp-day");
  if (!b) return;
  const d = Number(b.dataset.d);
  if (routineDays.has(d)) routineDays.delete(d); else routineDays.add(d);
  paintRoutinePick();
});
$("#rpAll").onclick = () => { routineDays = routineDays.size === 7 ? new Set() : new Set([0, 1, 2, 3, 4, 5, 6]); paintRoutinePick(); };
$("#rpSave").onclick = () => {
  const t = findTodo(sheetTodo);
  if (!t || !routineDays.size) return;
  const sec = state.sections.find((x) => x.id === t.sectionId);
  if (!sec) return;
  const r = { id: uid(), text: t.text, days: [...routineDays].sort(), start: todoDay(t.id) };
  sec.routines = [...(sec.routines || []), r];
  touch(sec);
  t.routineId = r.id; // 지금 할 일이 첫 번째 루틴 할 일
  touch(t);
  save();
  $("#routinePick").classList.add("hidden");
  renderDay();
  paintTodoSheet();
};

$("#tsEdit").onclick = () => {
  const t = findTodo(sheetTodo);
  if (!t) return;
  const v = prompt("할 일 수정", t.text);
  if (!v || !v.trim()) return;
  t.text = v.trim().slice(0, 120);
  touch(t);
  syncSubFromTodo(t);
  save();
  renderCalendar();
  renderDay();
  paintTodoSheet();
};
$("#tsDelete").onclick = () => {
  const t = findTodo(sheetTodo);
  if (!t || !confirm(`'${t.text}' 할 일을 삭제할까요?`)) return;
  const day = todoDay(t.id);
  state.todos[day] = state.todos[day].filter((x) => x.id !== t.id);
  tomb(t.id);
  unlinkSub(t);
  if (state.running?.todoId === t.id) state.running.todoId = undefined;
  save();
  closeTodoSheet();
  renderCalendar();
  renderDay();
};
$("#todoSheet").addEventListener("click", (e) => { if (e.target.id === "todoSheet") closeTodoSheet(); });
$("#tsClose").onclick = closeTodoSheet;

/* ===========================================================
   🎯 목표: 노션처럼 토글 + 하위 태스크 + 기한(~까지) + 상태
   state.goals = [{ id, title, status, due, memo, o, subs: [{ id, text, done, due }], u }]
   =========================================================== */
const GOAL_STATUS = [
  { k: "todo", label: "TO DO" },
  { k: "doing", label: "DOING" },
  { k: "done", label: "DONE" },
  { k: "hold", label: "HOLD" },
];
const statusLabel = (k) => (GOAL_STATUS.find((x) => x.k === k) || GOAL_STATUS[0]).label;
const goalsList = () => (state.goals ||= []);
const goalById = (id) => goalsList().find((g) => g.id === id);
ui.goalOpen ||= {};

/** "~12/15 · D-18" 형식, 지났으면 over */
function dueText(due, done) {
  if (!due) return null;
  const d = fromKey(due), t = fromKey(todayKey());
  const diff = Math.round((d - t) / 86400000);
  const dd = diff === 0 ? "D-day" : diff > 0 ? `D-${diff}` : `D+${-diff}`;
  return { text: `~${d.getMonth() + 1}/${d.getDate()}`, dd, over: !done && diff < 0, soon: !done && diff >= 0 && diff <= 3 };
}

function renderGoals() {
  const card = $("#goalsCard");
  if (!card) return;
  const goals = goalsList();
  const hideDone = !!ui.goalsHideDone;
  $("#goalsDoneToggle").innerHTML = `<span class="box">${hideDone ? "✓" : ""}</span>HIDE DONE`;
  $("#goalsDoneToggle").classList.toggle("on", hideDone);
  $("#goalsDoneToggle").setAttribute("aria-pressed", String(hideDone));
  const doing = goals.filter((g) => g.status === "doing").length;
  const done = goals.filter((g) => g.status === "done").length;
  $("#goalsSum").textContent = goals.length ? `${doing} DOING · ${done} DONE` : "";

  const shown = goals.filter((g) => !(hideDone && g.status === "done"));
  $("#goalList").innerHTML = shown.length ? shown.map((g) => {
    const subs = g.subs || [];
    const nDone = subs.filter((x) => x.done).length;
    const due = dueText(g.due, g.status === "done");
    const open = !!ui.goalOpen[g.id];
    return `
      <li class="goal st-${g.status || "todo"} ${open ? "open" : ""}" data-id="${g.id}">
        <div class="goal-row">
          <button class="g-tg" data-g="toggle" aria-label="펼치기"><svg viewBox="0 0 12 12" width="12" height="12"><path d="M4 2.2 8.2 6 4 9.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <button class="g-title" data-g="edit">${g.secId && state.sections.some((y) => y.id === g.secId) ? `<span class="g-sec">${emo(secById(g.secId).emoji)}</span>` : ""}${esc(g.title)}${subs.length ? `<span class="g-cnt">${nDone}/${subs.length}</span>` : ""}</button>
          ${due ? `<span class="g-due tag ${due.over ? "over" : due.soon ? "soon" : ""}">${due.text}<i>·</i>${due.dd}</span>` : ""}
          <button class="g-st st-${g.status || "todo"}" data-g="status"><i></i>${statusLabel(g.status)}</button>
        </div>
        ${open ? `
        <div class="goal-body">
          ${g.memo ? `<p class="g-memo">${esc(g.memo)}</p>` : ""}
          <ul class="subs">
            ${subs.map((x) => {
              const sd = dueText(x.due, x.done);
              const linkDay = x.todoId ? todoDay(x.todoId) : null;
              return `
              <li class="sub ${x.done ? "done" : x.doing ? "doing" : ""}" data-sub="${x.id}">
                <button class="check" data-g="subtoggle" aria-label="${x.done ? "완료" : x.doing ? "진행 중" : "할 일"}">${CHECK_SVG}</button>
                <button class="sub-text" data-g="subedit">${esc(x.text)}</button>
                ${linkDay ? `<span class="sub-link" title="${esc(secById(findTodo(x.todoId).sectionId).name)} 할 일과 연결됨">${emo(secById(findTodo(x.todoId).sectionId).emoji)}${fromKey(linkDay).getMonth() + 1}/${fromKey(linkDay).getDate()}</span>` : ""}
                ${sd ? `<span class="g-due tag ${sd.over ? "over" : sd.soon ? "soon" : ""}">${sd.text}<i>·</i>${sd.dd}</span>` : ""}
              </li>`;
            }).join("")}
          </ul>
          ${ui.subAddOpen === g.id
            ? `<form class="sub-add" autocomplete="off"><input name="text" placeholder="하위 태스크 입력 후 Enter" maxlength="80" /></form>`
            : `<button class="g-addbtn subadd" data-g="subadd">＋ 하위 태스크</button>`}
        </div>` : ""}
      </li>`;
  }).join("") : `<li class="goal-empty">${goals.length ? "ALL DONE" : "아직 목표가 없어요"}</li>`;
  if (ui.subAddOpen) document.querySelector(`.goal[data-id="${ui.subAddOpen}"] .sub-add input`)?.focus();
}

/* ===========================================================
   GOALS 끌어서 순서 바꾸기: 하위 태스크(다른 목표로도 이동) / 목표
   마우스는 바로 끌기, 터치는 꾹 누른 뒤 끌기
   =========================================================== */
const gdrag = { timer: null, kind: null, gid: null, sid: null, el: null, x0: 0, y0: 0, mouse: false, active: false, ghost: null, target: null, before: null, suppress: false };
$("#goalList").addEventListener("pointerdown", (e) => {
  if (e.button > 0 || e.target.closest(".check, .g-st, .g-tg, input, form")) return;
  const sub = e.target.closest(".sub");
  const row = !sub && e.target.closest(".goal-row");
  if (!sub && !row) return;
  const goal = e.target.closest(".goal");
  Object.assign(gdrag, { kind: sub ? "sub" : "goal", gid: goal.dataset.id, sid: sub ? sub.dataset.sub : null, el: sub || goal, x0: e.clientX, y0: e.clientY, mouse: e.pointerType === "mouse" });
  clearTimeout(gdrag.timer);
  if (!gdrag.mouse) gdrag.timer = setTimeout(() => gStart(e.clientX, e.clientY), 400);
});
function gStart(x, y) {
  if (!gdrag.el?.isConnected) return;
  gdrag.active = true;
  const src = gdrag.kind === "sub" ? gdrag.el : gdrag.el.querySelector(".goal-row");
  const r = src.getBoundingClientRect();
  const g = src.cloneNode(true);
  g.className += " drag-ghost";
  g.style.width = `${r.width}px`;
  g.style.listStyle = "none";
  gdrag.dx = x - r.left; gdrag.dy = y - r.top;
  document.body.appendChild(g);
  gdrag.ghost = g;
  gdrag.el.classList.add("drag-src");
  document.body.classList.add("dragging");
  if (navigator.vibrate) navigator.vibrate(15);
  gMove(x, y);
}
function gMove(x, y) {
  gdrag.ghost.style.transform = `translate(${x - gdrag.dx}px, ${y - gdrag.dy}px)`;
  document.querySelectorAll(".g-drop-line").forEach((el) => el.remove());
  gdrag.target = null; gdrag.before = null;
  const el = document.elementFromPoint(x, y);
  const goal = el && el.closest("#goalList .goal");
  if (!goal) return;
  const line = document.createElement(gdrag.kind === "sub" ? "li" : "div");
  line.className = "g-drop-line";
  if (gdrag.kind === "sub") {
    // 펼쳐진 목표 안에서만 하위 태스크 자리 찾기 (접힌 목표 위면 그 목표 맨 끝으로)
    gdrag.target = goal.dataset.id;
    const ul = goal.querySelector(".subs");
    if (ul) {
      const rows = [...ul.querySelectorAll(".sub:not(.drag-src)")];
      const next = rows.find((row) => { const b = row.getBoundingClientRect(); return y < b.top + b.height / 2; });
      gdrag.before = next ? next.dataset.sub : null;
      ul.insertBefore(line, next || null);
    } else {
      goal.querySelector(".goal-row").after(line);
    }
  } else {
    const goals = [...document.querySelectorAll("#goalList .goal:not(.drag-src)")];
    const next = goals.find((gl) => { const b = gl.getBoundingClientRect(); return y < b.top + b.height / 2; });
    gdrag.target = "list";
    gdrag.before = next ? next.dataset.id : null;
    if (next) next.before(line); else $("#goalList").appendChild(line);
  }
  if (y < 70) window.scrollBy(0, -12); else if (y > window.innerHeight - 70) window.scrollBy(0, 12);
}
function gEnd(cancel) {
  clearTimeout(gdrag.timer);
  if (!gdrag.active) { gdrag.el = null; return; }
  gdrag.active = false;
  gdrag.suppress = true;
  setTimeout(() => { gdrag.suppress = false; }, 300);
  gdrag.ghost?.remove();
  document.body.classList.remove("dragging");
  document.querySelectorAll(".drag-src").forEach((el) => el.classList.remove("drag-src"));
  document.querySelectorAll(".g-drop-line").forEach((el) => el.remove());
  if (cancel || !gdrag.target) return;
  if (gdrag.kind === "sub") {
    const from = goalById(gdrag.gid), to = goalById(gdrag.target);
    const x = from && (from.subs || []).find((y) => y.id === gdrag.sid);
    if (!x || !to) return;
    from.subs = from.subs.filter((y) => y.id !== x.id);
    const list = (to.subs || []).slice();
    const at = gdrag.before ? list.findIndex((y) => y.id === gdrag.before) : list.length;
    list.splice(at < 0 ? list.length : at, 0, x);
    to.subs = list;
    if (from !== to) {
      // 다른 목표로 옮기면 연결된 할 일의 목표 표시도 바꿈
      const t = x.todoId && findTodo(x.todoId);
      if (t) { t.goalRef = { g: to.id, s: x.id }; touch(t); renderDay(); }
      autoGoalStatus(from); touch(from);
      ui.goalOpen[to.id] = true; saveUi();
    }
    autoGoalStatus(to);
    touch(to);
  } else {
    const ordered = goalsList().filter((g) => g.id !== gdrag.gid);
    const at = gdrag.before ? ordered.findIndex((g) => g.id === gdrag.before) : ordered.length;
    ordered.splice(at < 0 ? ordered.length : at, 0, goalById(gdrag.gid));
    ordered.forEach((g, i) => { g.o = (i + 1) * 1000; touch(g); });
    state.goals = ordered;
  }
  save();
  renderGoals();
}
document.addEventListener("pointermove", (e) => {
  if (gdrag.active) { gMove(e.clientX, e.clientY); return; }
  if (!gdrag.el) return;
  const moved = Math.hypot(e.clientX - gdrag.x0, e.clientY - gdrag.y0);
  if (gdrag.mouse && moved > 5) gStart(e.clientX, e.clientY);
  else if (!gdrag.mouse && moved > 8) { clearTimeout(gdrag.timer); gdrag.el = null; }
});
document.addEventListener("pointerup", () => gEnd(false));
document.addEventListener("pointercancel", () => gEnd(!gdrag.active));
document.addEventListener("touchmove", (e) => { if (gdrag.active) e.preventDefault(); }, { passive: false });
document.addEventListener("click", (e) => { if (gdrag.suppress) { e.stopPropagation(); e.preventDefault(); } }, true);

/* 상태 고르기 작은 메뉴 */
function openStatusMenu(btn, gid) {
  closeStatusMenu();
  const m = document.createElement("div");
  m.className = "st-menu";
  m.innerHTML = GOAL_STATUS.map((x) => `<button type="button" class="g-st st-${x.k}" data-k="${x.k}"><i></i>${x.label}</button>`).join("");
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect();
  m.style.top = `${r.bottom + window.scrollY + 4}px`;
  m.style.left = `${Math.max(8, Math.min(r.right - m.offsetWidth, document.documentElement.clientWidth - m.offsetWidth - 8)) + window.scrollX}px`;
  m.addEventListener("click", (e) => {
    const b = e.target.closest("[data-k]");
    if (!b) return;
    const g = goalById(gid);
    if (g) { g.status = b.dataset.k; touch(g); save(); renderGoals(); }
    closeStatusMenu();
  });
  setTimeout(() => document.addEventListener("click", closeStatusMenuOutside), 0);
}
function closeStatusMenu() { document.querySelectorAll(".st-menu").forEach((m) => m.remove()); document.removeEventListener("click", closeStatusMenuOutside); }
function closeStatusMenuOutside(e) { if (!e.target.closest(".st-menu")) closeStatusMenu(); }

$("#goalList").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-g]");
  if (!btn) return;
  const li = btn.closest(".goal");
  const g = goalById(li.dataset.id);
  if (!g) return;
  const sid = btn.closest(".sub")?.dataset.sub;
  switch (btn.dataset.g) {
    case "toggle": {
      const opening = !ui.goalOpen[g.id];
      const finish = () => {
        ui.goalOpen[g.id] = opening;
        saveUi();
        renderGoals();
        const li = document.querySelector(`.goal[data-id="${g.id}"]`);
        if (!li) return;
        const svg = li.querySelector(".g-tg svg");
        if (svg) svg.animate([{ transform: `rotate(${opening ? 0 : 90}deg)` }, { transform: `rotate(${opening ? 90 : 0}deg)` }], { duration: 220, easing: "cubic-bezier(.4,0,.2,1)" });
        const body = li.querySelector(".goal-body");
        if (opening && body) {
          const h = body.scrollHeight;
          body.style.overflow = "hidden";
          body.animate([{ height: "0px", opacity: 0 }, { height: h + "px", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.4,0,.2,1)" }).onfinish = () => { body.style.overflow = ""; };
        }
      };
      // 닫을 때는 먼저 접히는 모습을 보여주고 나서 다시 그림
      const curBody = !opening && btn.closest(".goal").querySelector(".goal-body");
      if (curBody) {
        const svg = btn.querySelector("svg");
        if (svg) svg.animate([{ transform: "rotate(90deg)" }, { transform: "rotate(0deg)" }], { duration: 200, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
        curBody.style.overflow = "hidden";
        curBody.animate([{ height: curBody.offsetHeight + "px", opacity: 1 }, { height: "0px", opacity: 0 }], { duration: 200, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }).onfinish = () => {
          ui.goalOpen[g.id] = false; saveUi(); renderGoals();
        };
        return;
      }
      finish();
      return;
    }
    case "status":
      openStatusMenu(btn, g.id);
      return;
    case "edit":
      openGoalSheet(g.id, null);
      return;
    case "subedit":
      openGoalSheet(g.id, sid);
      return;
    case "subadd":
      openGoalSheet(g.id, "new");
      return;
    case "subtoggle": {
      const x = (g.subs || []).find((y) => y.id === sid);
      if (!x) return;
      // 누를 때마다: 빈 동그라미 → 반원(진행 중) → 체크(완료) → 빈 동그라미
      if (x.done) { x.done = false; delete x.doing; }
      else if (x.doing) { x.done = true; delete x.doing; }
      else x.doing = true;
      // 연결된 할 일도 같이 체크
      const t = x.todoId && findTodo(x.todoId);
      if (t) { t.done = x.done; touch(t); renderCalendar(); renderDay(); }
      // 하위 태스크를 다 끝내면 완료로, 하나라도 시작하면 진행 중으로 (보류는 그대로)
      autoGoalStatus(g);
      touch(g);
      save();
      renderGoals();
      return;
    }
  }
});
/** 하위 태스크 완료에 맞춰 목표 상태 자동 조정 (보류는 그대로) */
function autoGoalStatus(g) {
  const subs = g.subs || [];
  if (g.status === "hold" || !subs.length) return;
  if (subs.every((y) => y.done)) g.status = "done";
  else if (subs.some((y) => y.done || y.doing) && (g.status === "todo" || g.status === "done")) g.status = "doing";
  else if (g.status === "done") g.status = "doing";
}
$("#goalList").addEventListener("submit", (e) => {
  e.preventDefault();
  const li = e.target.closest(".goal");
  const g = goalById(li.dataset.id);
  const input = e.target.elements.text;
  const text = input.value.trim();
  if (!g || !text) return;
  g.subs = [...(g.subs || []), { id: uid(), text, done: false }];
  if (g.status === "done") g.status = "doing";
  touch(g);
  save();
  renderGoals();
});
$("#goalAddForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = e.target.elements.title;
  const title = input.value.trim();
  if (!title) return;
  const o = Math.max(0, ...goalsList().map((g) => g.o || 0)) + 1000;
  const g = { id: uid(), title, status: "todo", subs: [], o, u: Date.now() };
  goalsList().push(g);
  ui.goalOpen[g.id] = true; // 바로 펼쳐서 하위 태스크 입력
  ui.subAddOpen = null;
  saveUi();
  input.value = "";
  $("#goalAddForm").classList.add("hidden");
  $("#goalAddBtn").classList.remove("on");
  save();
  renderGoals();
});
$("#goalAddBtn").onclick = () => {
  const open = $("#goalAddForm").classList.contains("hidden");
  $("#goalAddForm").classList.toggle("hidden", !open);
  $("#goalAddBtn").classList.toggle("on", open);
  if (open) $("#goalAddForm input").focus();
};
$("#goalAddForm input").addEventListener("blur", () => {
  setTimeout(() => {
    if ($("#goalAddForm input").value.trim() || document.activeElement === $("#goalAddBtn")) return;
    $("#goalAddForm").classList.add("hidden");
    $("#goalAddBtn").classList.remove("on");
  }, 150);
});
$("#goalList").addEventListener("focusout", (e) => {
  if (!e.target.closest(".sub-add")) return;
  setTimeout(() => {
    if (document.activeElement?.closest?.(".sub-add")) return;
    ui.subAddOpen = null;
    renderGoals();
  }, 150);
});
$("#goalsDoneToggle").onclick = () => { ui.goalsHideDone = !ui.goalsHideDone; saveUi(); renderGoals(); };

/* 🎯 하위 태스크 ↔ 할 일 연결 */
/** 할 일을 목표의 하위 태스크로 넣고 서로 연결 */
function linkTodoToGoal(t, g) {
  if (!t || !g) return;
  const x = { id: uid(), text: t.text, done: !!t.done, todoId: t.id };
  g.subs = [...(g.subs || []), x];
  t.goalRef = { g: g.id, s: x.id };
  if (g.status === "done" && !t.done) g.status = "doing";
  touch(g);
  touch(t);
}
function subOfTodo(t) {
  if (!t || !t.goalRef) return null;
  const g = goalById(t.goalRef.g);
  const x = g && (g.subs || []).find((y) => y.id === t.goalRef.s);
  return x ? { g, x } : null;
}
/** 할 일을 체크/이름 변경하면 연결된 하위 태스크도 같이 */
function syncSubFromTodo(t) {
  const r = subOfTodo(t);
  if (!r) return;
  r.x.done = !!t.done;
  if (r.x.done) delete r.x.doing;
  r.x.text = t.text;
  autoGoalStatus(r.g);
  touch(r.g);
  renderGoals();
}
function unlinkSub(t) {
  const r = subOfTodo(t);
  if (!r) return;
  delete r.x.todoId;
  touch(r.g);
  renderGoals();
}
/** 하위 태스크를 그날 섹션 할 일로 보냄 (이미 연결돼 있으면 그 할 일을 그날로 옮김) */
function sendSubToTodo(g, x, day, secId) {
  const linked = x.todoId && findTodo(x.todoId);
  if (linked) {
    moveTodo(linked.id, day);
    if (linked.sectionId !== secId) { linked.sectionId = secId; touch(linked); }
  } else {
    const t = { id: uid(), sectionId: secId, text: x.text, done: !!x.done, goalRef: { g: g.id, s: x.id }, u: Date.now() };
    todosOf(day).push(t);
    x.todoId = t.id;
  }
  touch(g);
}

/* 목표 / 하위 태스크 편집 창 */
let gsGoal = null, gsSub = null, gsStatusPick = "todo";
function openGoalSheet(gid, sid) {
  const g = goalById(gid);
  if (!g) return;
  const isNew = sid === "new";
  gsGoal = gid; gsSub = sid || null;
  const x = sid && !isNew ? (g.subs || []).find((y) => y.id === sid) : null;
  const subMode = isNew || !!x;
  $("#gsTitle").textContent = isNew ? "NEW SUBTASK" : x ? "SUBTASK" : "GOAL";
  $("#gsName").value = x ? x.text : isNew ? "" : g.title;
  $("#gsName").placeholder = subMode ? "하위 태스크 이름" : "목표 이름";
  $("#gsDue").value = (x ? x.due : isNew ? "" : g.due) || "";
  $("#gsStatusWrap").classList.toggle("hidden", subMode);
  $("#gsLinkWrap").classList.toggle("hidden", !subMode);
  $("#gsDelete").classList.toggle("hidden", isNew);
  $("#gsMemo").value = g.memo || "";
  gsStatusPick = g.status || "todo";
  const secOpts = state.sections.filter((y) => y.kind !== "kcal");
  $("#gsSec").innerHTML = `<option value="">정하지 않음</option>` + secOpts.map((y) => `<option value="${y.id}" ${g.secId === y.id ? "selected" : ""}>${esc(y.name)}</option>`).join("");
  if (subMode) {
    const t = x && x.todoId && findTodo(x.todoId);
    const day = t && todoDay(t.id);
    $("#gsSendOn").checked = !!t;
    $("#gsLinked").innerHTML = t ? `${emo(secById(t.sectionId).emoji)} ${fromKey(day).getMonth() + 1}/${fromKey(day).getDate()} 연결됨` : "";
    $("#gsSendDate").value = day || current;
    const pickSec = t ? t.sectionId : g.secId;
    $("#gsSendSec").innerHTML = secOpts.map((y) => `<option value="${y.id}" ${pickSec === y.id ? "selected" : ""}>${esc(y.name)}</option>`).join("");
    $("#gsSendRow").classList.toggle("hidden", !t);
  }
  paintGsStatus();
  if (typeof refreshPickers === "function") refreshPickers($("#goalForm"));
  $("#goalSheet").classList.remove("hidden");
  requestAnimationFrame(() => $("#goalSheet").classList.add("show"));
  if (isNew) setTimeout(() => $("#gsName").focus(), 120);
}
$("#gsSendOn").addEventListener("change", () => $("#gsSendRow").classList.toggle("hidden", !$("#gsSendOn").checked));
function paintGsStatus() {
  $("#gsStatus").innerHTML = GOAL_STATUS.map((x) => `<button type="button" class="g-st chip st-${x.k} ${x.k === gsStatusPick ? "on" : ""}" data-k="${x.k}"><i></i>${x.label}</button>`).join("");
}
$("#gsStatus").addEventListener("click", (e) => {
  const b = e.target.closest("[data-k]");
  if (b) { gsStatusPick = b.dataset.k; paintGsStatus(); }
});
function closeGoalSheet() {
  if (typeof closePick === "function") closePick();
  $("#goalSheet").classList.remove("show");
  setTimeout(() => $("#goalSheet").classList.add("hidden"), 200);
}
$("#gsDueClear").onclick = () => { $("#gsDue").value = ""; refreshPickers($("#goalForm")); };
$("#gsCancel").onclick = closeGoalSheet;
$("#goalSheet").addEventListener("click", (e) => { if (e.target.id === "goalSheet") closeGoalSheet(); });
$("#goalForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const g = goalById(gsGoal);
  if (!g) return;
  const name = $("#gsName").value.trim();
  if (!name) { $("#gsName").focus(); return; }
  const due = $("#gsDue").value || undefined;
  let goDay = null;
  if (gsSub) {
    let x = gsSub === "new" ? null : (g.subs || []).find((y) => y.id === gsSub);
    if (gsSub === "new") {
      x = { id: uid(), text: name, done: false };
      g.subs = [...(g.subs || []), x];
      if (g.status === "done") g.status = "doing";
      ui.goalOpen[g.id] = true;
      saveUi();
    }
    if (x) {
      x.text = name;
      if (due) x.due = due; else delete x.due;
      const t = x.todoId && findTodo(x.todoId);
      if ($("#gsSendOn").checked) {
        // 할 일로 보내기 (이미 연결돼 있으면 날짜·섹션만 맞춤)
        const day = $("#gsSendDate").value || current, secId = $("#gsSendSec").value;
        if (t && t.text !== name) { t.text = name; touch(t); }
        if (secId) { sendSubToTodo(g, x, day, secId); if (!t || todoDay(t.id) !== day) goDay = day; }
      } else if (t) {
        // 체크를 끄면 연결만 해제 (할 일은 남김)
        delete t.goalRef; touch(t);
        delete x.todoId;
      }
      renderCalendar();
      renderDay();
    }
  } else {
    g.title = name;
    if (due) g.due = due; else delete g.due;
    g.status = gsStatusPick;
    if ($("#gsSec").value) g.secId = $("#gsSec").value; else delete g.secId;
    const memo = $("#gsMemo").value.trim();
    if (memo) g.memo = memo; else delete g.memo;
  }
  touch(g);
  save();
  closeGoalSheet();
  renderGoals();
  if (goDay && goDay !== current) goTo(goDay);
});
$("#gsDelete").onclick = () => {
  const g = goalById(gsGoal);
  if (!g) return;
  if (gsSub) {
    const x = (g.subs || []).find((y) => y.id === gsSub);
    const t = x && x.todoId && findTodo(x.todoId);
    if (t && confirm("연결된 할 일도 같이 삭제할까요?")) {
      const day = todoDay(t.id);
      state.todos[day] = state.todos[day].filter((y) => y.id !== t.id);
      tomb(t.id);
      renderCalendar();
      renderDay();
    } else if (t) { delete t.goalRef; touch(t); }
    g.subs = (g.subs || []).filter((y) => y.id !== gsSub);
    touch(g);
  } else {
    if (!confirm(`'${g.title}' 목표를 삭제할까요? (하위 태스크도 함께)`)) return;
    state.goals = goalsList().filter((y) => y.id !== g.id);
    tomb(g.id);
  }
  save();
  closeGoalSheet();
  renderGoals();
};

/* ===========================================================
   사이트 디자인 날짜 선택 / 선택 목록 (브라우저 기본 창 대신)
   - 원래 <input type="date"> / <select> 는 숨겨서 값 보관용으로만 쓰고, 옆에 버튼을 붙임
   =========================================================== */
const WD_EN = ["S", "M", "T", "W", "T", "F", "S"];
const WD_KO = ["일", "월", "화", "수", "목", "금", "토"];
let pickPop = null;
function closePick() {
  if (pickPop) { pickPop.remove(); pickPop = null; }
  document.removeEventListener("pointerdown", pickOutside, true);
}
function pickOutside(e) {
  if (pickPop && !pickPop.contains(e.target) && !e.target.closest(".pk-btn")) closePick();
}
function placePop(pop, anchor) {
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect();
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const w = pop.offsetWidth, h = pop.offsetHeight;
  let top = r.bottom + 6;
  if (top + h > vh - 8 && r.top - h - 6 > 8) top = r.top - h - 6; // 아래 공간이 없으면 위로
  const left = Math.max(8, Math.min(r.left, vw - w - 8));
  pop.style.top = `${top + window.scrollY}px`;
  pop.style.left = `${left + window.scrollX}px`;
  pickPop = pop;
  setTimeout(() => document.addEventListener("pointerdown", pickOutside, true), 0);
}

/** 날짜 칸 꾸미기 */
function attachDate(input, { placeholder = "날짜 선택", clearable = false } = {}) {
  input.classList.add("pk-native");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "pk-btn pk-date";
  input.after(btn);
  const label = () => {
    const v = input.value;
    if (!v) { btn.innerHTML = `<span class="pk-ph">${placeholder}</span>`; return; }
    const d = fromKey(v);
    btn.innerHTML = `${d.getFullYear() !== fromKey(todayKey()).getFullYear() ? `${d.getFullYear()}. ` : ""}${d.getMonth() + 1}/${d.getDate()} <small>${WD_KO[d.getDay()]}</small>`;
  };
  input._pkRefresh = label;
  label();
  const set = (v) => { input.value = v; label(); input.dispatchEvent(new Event("change", { bubbles: true })); closePick(); };
  btn.addEventListener("click", () => {
    if (pickPop && pickPop._for === input) { closePick(); return; }
    closePick();
    let view = fromKey(input.value || current); view.setDate(1);
    const pop = document.createElement("div");
    pop.className = "pk-pop pk-cal";
    pop._for = input;
    const paint = () => {
      const y = view.getFullYear(), m = view.getMonth();
      const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
      const tk = todayKey();
      let cells = WD_EN.map((w, i) => `<span class="pk-wd ${i === 0 ? "sun" : i === 6 ? "sat" : ""}">${w}</span>`).join("");
      for (let i = 0; i < first; i++) cells += `<span></span>`;
      for (let d = 1; d <= days; d++) {
        const k = dateKey(new Date(y, m, d)), dow = (first + d - 1) % 7;
        cells += `<button type="button" class="pk-day ${dow === 0 ? "sun" : dow === 6 ? "sat" : ""} ${k === tk ? "today" : ""} ${k === input.value ? "on" : ""}" data-k="${k}">${d}</button>`;
      }
      const add = (n) => { const d = fromKey(tk); d.setDate(d.getDate() + n); return dateKey(d); };
      pop.innerHTML = `
        <div class="pk-head">
          <button type="button" class="pk-nav" data-nav="-1">‹</button>
          <b>${["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"][m]} ${y}</b>
          <button type="button" class="pk-nav" data-nav="1">›</button>
        </div>
        <div class="pk-grid">${cells}</div>
        <div class="pk-quick">
          <button type="button" data-k="${tk}">오늘</button>
          <button type="button" data-k="${add(1)}">내일</button>
          <button type="button" data-k="${add(7)}">다음 주</button>
          ${clearable ? `<button type="button" class="pk-clear" data-k="">지우기</button>` : ""}
        </div>`;
    };
    paint();
    pop.addEventListener("click", (e) => {
      const nav = e.target.closest("[data-nav]");
      if (nav) { view.setMonth(view.getMonth() + Number(nav.dataset.nav)); paint(); return; }
      const b = e.target.closest("[data-k]");
      if (b) set(b.dataset.k);
    });
    placePop(pop, btn);
  });
}

/** 선택 목록 꾸미기 (섹션이면 이모지·색 막대 표시) */
function attachSelect(select, { sections = false } = {}) {
  select.classList.add("pk-native");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "pk-btn pk-select";
  select.after(btn);
  const item = (opt) => {
    const sec = sections && opt.value ? state.sections.find((x) => x.id === opt.value) : null;
    return sec ? `<i class="pk-bar" style="--c:${sec.color}"></i>${emo(sec.emoji)}<span>${esc(opt.text)}</span>` : `<span class="${opt.value ? "" : "pk-ph"}">${esc(opt.text)}</span>`;
  };
  const label = () => {
    const opt = select.options[select.selectedIndex];
    btn.innerHTML = (opt ? item(opt) : `<span class="pk-ph">선택</span>`) + `<em class="pk-chev"></em>`;
  };
  select._pkRefresh = label;
  label();
  btn.addEventListener("click", () => {
    if (pickPop && pickPop._for === select) { closePick(); return; }
    closePick();
    const pop = document.createElement("div");
    pop.className = "pk-pop pk-list";
    pop._for = select;
    pop.style.minWidth = `${btn.offsetWidth}px`;
    pop.innerHTML = [...select.options].map((o, i) => `<button type="button" class="pk-opt ${i === select.selectedIndex ? "on" : ""}" data-i="${i}">${item(o)}<b class="pk-tick">✓</b></button>`).join("");
    pop.addEventListener("click", (e) => {
      const b = e.target.closest("[data-i]");
      if (!b) return;
      select.selectedIndex = Number(b.dataset.i);
      label();
      select.dispatchEvent(new Event("change", { bubbles: true }));
      closePick();
    });
    placePop(pop, btn);
  });
}
/** 값을 코드로 바꾼 뒤 버튼 글자 맞추기 */
function refreshPickers(root = document) {
  root.querySelectorAll(".pk-native").forEach((el) => el._pkRefresh && el._pkRefresh());
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePick(); });

attachDate($("#gsDue"), { placeholder: "기한 없음", clearable: true });
attachDate($("#gsSendDate"));
attachSelect($("#gsSec"), { sections: true });
attachSelect($("#gsSendSec"), { sections: true });

/* ===========================================================
   시작 & 실시간 갱신
   =========================================================== */
if (removeStrayDefaultSections()) save(); // 끼어든 기본 섹션 정리 후 드라이브에도 반영
renderTop();
renderGoals();
renderCalendar();
renderDay();
handleImportLink();
initSync();

let tick = 0;
let lastToday = todayKey();
setInterval(() => {
  tick++;
  if (tick % 30 === 0) {
    // 새벽 5시가 지나 하루가 바뀌면, 오늘을 보고 있던 경우 새 날로 이동
    const tk = todayKey();
    if (tk !== lastToday) {
      if (current === lastToday) goTo(tk);
      lastToday = tk;
    }
    if (!state.running) renderTimetable(entriesFor(current)); // 지금 시각 칸 이동
  }
  if (!state.running) return;
  const entries = entriesFor(current);
  const c = document.getElementById("nowClock");
  if (c) c.textContent = clock(Date.now() - state.running.start);
  const el = document.querySelector(`[data-time="${state.running.sectionId}"]`);
  if (el) el.textContent = clock(sectionTotals(entries)[state.running.sectionId] || 0);
  renderDayHead(entries);
  if (tick % 15 === 0) {
    renderTimetable(entries);
    if (state.running.todoId) {
      const el2 = document.querySelector(`.todo[data-id="${state.running.todoId}"] .todo-time`);
      if (el2) el2.textContent = korDur(todoTime(state.running.todoId));
    }
  }
}, 1000);

// 다른 탭에서 바뀐 내용 반영
window.addEventListener("storage", (e) => {
  if (e.key !== STORE_KEY || !e.newValue) return;
  try { state = normalize(JSON.parse(e.newValue)); } catch { return; }
  renderTop(); renderGoals(); renderCalendar(); renderDay();
});

$("#sheetKcal").addEventListener("change", () => {
  draft.kind = $("#sheetKcal").checked ? "kcal" : "";
  // (캘린더 선택칸은 사용하지 않음)
});


/* ===========================================================
   🌱 DAILY MOVE — 날짜별 진로 관련 작은 행동 한 줄 기록
   state.careerActions = { "YYYY-MM-DD": [{ id, text, u }] }
   (연속 기록 같은 압박 요소 없이, 한 날만 모아서 보여줌)
   =========================================================== */
const movesOf = (k) => ((state.careerActions ||= {})[k] ||= []);
const movesOn = (k) => ((state.careerActions || {})[k] || []);
const MV_MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MV_DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
let mvOffset = 0; // 선택한 날 기준으로 몇 주/몇 달 이동했는지

function mvPeriod() {
  const view = ui.moveView === "month" ? "month" : "week";
  const base = fromKey(current);
  let start, end;
  if (view === "week") {
    start = new Date(base); start.setDate(base.getDate() - ((base.getDay() + 6) % 7) + mvOffset * 7); // 월요일 시작
    end = new Date(start); end.setDate(start.getDate() + 7);
  } else {
    start = new Date(base.getFullYear(), base.getMonth() + mvOffset, 1);
    end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  }
  const days = [];
  for (const d = new Date(start); d < end; d.setDate(d.getDate() + 1)) days.push(dateKey(d));
  return { view, start, end, days };
}

const MV_KDOW = ["일", "월", "화", "수", "목", "금", "토"];
const MV_HDOW = ["日", "月", "火", "水", "木", "金", "土"];
function renderMoves() {
  if (!window.mvReady || !$("#moveCard")) return; // 파일 끝의 Daily Move 코드가 준비되기 전엔 건너뜀
  const d = fromKey(current);
  $("#mvDayLabel").textContent = `${d.getFullYear()}年 ${d.getMonth() + 1}月 ${d.getDate()}日 ${MV_KDOW[d.getDay()]}요일`;
  $("#mvDayLabel").textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 ${MV_KDOW[d.getDay()]}요일`;
  $("#mvDayList").innerHTML = movesOn(current).map((m) => `
    <li class="mv-item" data-id="${m.id}">
      <span class="mv-dot"></span><span class="mv-text">${esc(m.text)}</span>
      <button class="mv-del" aria-label="지우기">×</button>
    </li>`).join("");

  const { view, start, end, days } = mvPeriod();
  document.querySelectorAll(".mv-tab").forEach((b) => b.classList.toggle("on", b.dataset.view === view));
  const seg = $(".mv-seg");
  const switched = seg.dataset.view && seg.dataset.view !== view;
  seg.dataset.view = view;
  const last = new Date(end); last.setDate(end.getDate() - 1);
  $("#mvSumTitle").textContent = view === "week" ? "WEEKLY" : "MONTHLY";
  $("#mvRange").textContent = view === "week"
    ? `${start.getMonth() + 1}.${start.getDate()} – ${last.getMonth() + 1}.${last.getDate()}`
    : `${start.getFullYear()}.${start.getMonth() + 1}`;
  const did = days.filter((k) => movesOn(k).length);
  const total = did.reduce((n, k) => n + movesOn(k).length, 0);
  $("#mvCount").innerHTML = `
    <span class="mv-chip"><i class="c1"></i>DAYS<b>${did.length}</b></span>
    <span class="mv-chip"><i class="c2"></i>MOVES<b>${total}</b></span>`;
  // 주간: 7일 모두(못한 날은 비워 둠) / 월간: 기록한 날만
  const shown = view === "week" ? days : did;
  $("#mvDays").innerHTML = shown.length ? shown.map((k) => {
    const x = fromKey(k), list = movesOn(k), dow = x.getDay();
    return `<div class="mv-day${k === current ? " cur" : ""}${list.length ? "" : " empty"}" data-day="${k}">
      <div class="mv-dh">
        <span class="mv-num">${x.getDate()}</span><span class="mv-dow${dow === 0 ? " sun" : dow === 6 ? " sat" : ""}">${MV_HDOW[dow]}</span>
        ${list.length ? `<span class="mv-n">${list.length}개</span>` : ""}
      </div>
      ${list.length ? `<ul class="mv-acts">${list.map((m) => `<li><span class="mv-dot"></span>${esc(m.text)}</li>`).join("")}</ul>` : ""}
    </div>`;
  }).join("") : `<div class="mv-none">이 달에는 아직 기록이 없어요</div>`;
  if (switched) { // WEEK ↔ MONTH 바꿀 때 목록이 부드럽게 나타나게
    const el = $("#mvDays");
    el.classList.remove("mv-fade"); void el.offsetWidth; el.classList.add("mv-fade");
  }
}

$("#mvNewBtn").addEventListener("click", () => {
  $("#mvNewBtn").classList.add("hidden");
  $("#mvAddForm").classList.remove("hidden");
  $("#mvInput").focus();
});
$("#mvInput").addEventListener("blur", () => {
  if ($("#mvInput").value.trim()) return;
  $("#mvAddForm").classList.add("hidden");
  $("#mvNewBtn").classList.remove("hidden");
});

$("#mvAddForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = $("#mvInput").value.trim();
  if (!text) return;
  movesOf(current).push({ id: uid(), text: text.slice(0, 100), u: Date.now() });
  $("#mvInput").value = "";
  save();
  renderMoves();
});
$("#mvDayList").addEventListener("click", (e) => {
  const li = e.target.closest(".mv-item");
  if (!li) return;
  const list = movesOf(current);
  const m = list.find((x) => x.id === li.dataset.id);
  if (!m) return;
  if (e.target.closest(".mv-del")) {
    state.careerActions[current] = list.filter((x) => x !== m);
    if (!state.careerActions[current].length) delete state.careerActions[current];
    tomb(m.id);
    save();
    renderMoves();
    return;
  }
  // 글자를 누르면 그 자리에서 고치기 (비우면 지움)
  if (li.querySelector("input")) return;
  const span = li.querySelector(".mv-text");
  const inp = document.createElement("input");
  inp.className = "mv-edit"; inp.maxLength = 100; inp.value = m.text;
  span.replaceWith(inp);
  inp.focus();
  let done = false;
  const finish = (ok) => {
    if (done) return; done = true;
    const v = inp.value.trim();
    if (ok && v && v !== m.text) { m.text = v; m.u = Date.now(); save(); }
    else if (ok && !v) { state.careerActions[current] = list.filter((x) => x !== m); tomb(m.id); save(); }
    renderMoves();
  };
  inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); finish(true); } if (ev.key === "Escape") finish(false); });
  inp.addEventListener("blur", () => finish(true));
});
document.querySelectorAll(".mv-tab").forEach((b) => b.addEventListener("click", () => {
  ui.moveView = b.dataset.view; mvOffset = 0; saveUi(); renderMoves();
}));
function slideMoves(dir) {
  for (const el of [$("#mvDays"), $("#mvCount")]) {
    if (!el) continue;
    el.classList.remove("cal-in-l", "cal-in-r", "mv-fade"); void el.offsetWidth;
    el.classList.add(dir > 0 ? "cal-in-r" : "cal-in-l");
  }
}
$("#mvPrev").onclick = () => { mvOffset--; renderMoves(); slideMoves(-1); };
$("#mvNext").onclick = () => { mvOffset++; renderMoves(); slideMoves(1); };
$("#mvDays").addEventListener("click", (e) => {
  const li = e.target.closest(".mv-day");
  if (!li) return;
  mvOffset = 0;
  goTo(li.dataset.day);
  window.scrollTo({ top: 0, behavior: "smooth" });
});
window.mvReady = true;
renderMoves();


/* ===========================================================
   ⚙️ 설정: 완료 목표 숨기기 기본값 · 색상 테마 (이 기기에 저장)
   =========================================================== */
const THEMES = [
  { k: "brown", name: "브라운", main: "#4d332f", point: "#e8a7b8", light: "#f7dfe5" },
  { k: "charcoal", name: "차콜", main: "#2f3134", point: "#a9b3c1", light: "#e7eaee" },
  { k: "navy", name: "네이비", main: "#25344f", point: "#9db4e0", light: "#e3eaf7" },
  { k: "forest", name: "포레스트", main: "#2f4a3c", point: "#9cc5a8", light: "#e1eee4" },
  { k: "wine", name: "와인", main: "#5a2433", point: "#e39aa9", light: "#f6dde2" },
  { k: "mocha", name: "모카", main: "#6b5144", point: "#d9b48f", light: "#f4e8da" },
];
const settings = (ui.settings ||= {});
function mix(hex, pct) { // hex 색을 흰색과 섞기 (pct = 원래 색 비율)
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(c * pct + 255 * (1 - pct)).toString(16).padStart(2, "0");
  return `#${f(r)}${f(g)}${f(b)}`;
}
function themeColors() {
  if (settings.theme === "custom" && /^#[0-9a-f]{6}$/i.test(settings.custom || "")) {
    return { main: settings.custom, point: mix(settings.custom, .45), light: mix(settings.custom, .14) };
  }
  return THEMES.find((t) => t.k === settings.theme) || THEMES[0];
}
function applyTheme() {
  const c = themeColors(), st = document.documentElement.style;
  st.setProperty("--brown", c.main);
  st.setProperty("--pink2", c.point);
  st.setProperty("--pink", c.light);
}
function renderSettings() {
  $("#setHideDone").checked = !!settings.hideDoneDefault;
  const cur = settings.theme || "brown";
  $("#themeSwatches").innerHTML = THEMES.map((t) => `
    <button type="button" class="theme-sw${cur === t.k ? " on" : ""}" data-k="${t.k}">
      <span class="ts-dots"><i style="background:${t.main}"></i><i style="background:${t.point}"></i></span>${t.name}
    </button>`).join("");
  $("#setCustomColor").value = settings.custom || themeColors().main;
  $(".set-custom").classList.toggle("on", cur === "custom");
}
function openSettings() {
  renderSettings();
  $("#setSheet").classList.remove("hidden");
  requestAnimationFrame(() => $("#setSheet").classList.add("show"));
}
function closeSettings() {
  $("#setSheet").classList.remove("show");
  setTimeout(() => $("#setSheet").classList.add("hidden"), 200);
}
$("#settingsBtn").onclick = openSettings;
$("#setClose").onclick = closeSettings;
$("#setSheet").addEventListener("click", (e) => { if (e.target.id === "setSheet") closeSettings(); });
$("#setHideDone").addEventListener("change", (e) => {
  settings.hideDoneDefault = e.target.checked;
  ui.goalsHideDone = e.target.checked; // 바로 적용
  saveUi();
  renderGoals();
});
$("#themeSwatches").addEventListener("click", (e) => {
  const b = e.target.closest(".theme-sw");
  if (!b) return;
  settings.theme = b.dataset.k;
  saveUi(); applyTheme(); renderSettings();
});
$("#setCustomColor").addEventListener("input", (e) => {
  settings.theme = "custom";
  settings.custom = e.target.value;
  saveUi(); applyTheme(); renderSettings();
});
// 열 때: 기본값이 켜져 있으면 완료 목표를 숨긴 채로 시작
// 완료 목표 숨기기는 설정 값을 그대로 따름 (GOALS의 HIDE DONE 버튼은 없앰)
if (!!ui.goalsHideDone !== !!settings.hideDoneDefault) { ui.goalsHideDone = !!settings.hideDoneDefault; saveUi(); renderGoals(); }
applyTheme();
