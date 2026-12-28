/* =========================================================
   관리자 페이지 (admin.html)
   - 비밀번호와 메뉴 설정은 구글 Apps Script(MENU_API)가 확인하고 저장한다
   - 토글을 바꾸면 바로 저장되고, 학생 화면은 30초마다 설정을 다시 읽는다
   ========================================================= */
const API = (typeof MENU_API !== "undefined") ? String(MENU_API).trim() : "";
const AUTH = "prompt-admin-pw";   /* 로그인 상태 (브라우저 탭을 닫으면 사라짐) */

const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $ = id => document.getElementById(id);

/* 알림 */
let toastTimer;
function toast(msg){
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2000);
}

/* Apps Script에 요청 보내기 (text/plain으로 보내야 브라우저가 막지 않는다) */
async function call(body){
  const r = await fetch(API, { method:"POST", body: JSON.stringify(body) });
  return r.json();
}

let password = "";
let hidden = [];

/* ---------- 로그인 ---------- */
function showPanel(on){
  $("login").hidden = on;
  $("panel").hidden = !on;
  if(on) render(); else $("pw").focus();
}

async function login(pw, silent){
  try{
    const d = await call({ action:"check", password: pw });
    if(d.ok){
      password = pw;
      hidden = Array.isArray(d.hidden) ? d.hidden : [];
      try{ sessionStorage.setItem(AUTH, pw); }catch(_){}
      setStatus("ok", "현재 설정을 불러왔습니다.");
      showPanel(true);
      return true;
    }
    if(!silent) $("loginMsg").textContent = "비밀번호가 맞지 않습니다.";
  }catch(_){
    if(!silent) $("loginMsg").textContent = "설정 저장소에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.";
  }
  return false;
}

$("login").addEventListener("submit", async e => {
  e.preventDefault();
  if(!API) return;
  const btn = $("login").querySelector("button");
  btn.disabled = true; btn.textContent = "확인 중…";
  $("loginMsg").textContent = "";
  const ok = await login($("pw").value);
  btn.disabled = false; btn.textContent = "들어가기";
  if(ok) $("pw").value = ""; else $("pw").select();
});

$("logout").addEventListener("click", () => {
  password = "";
  try{ sessionStorage.removeItem(AUTH); }catch(_){}
  showPanel(false);
});

/* ---------- 메뉴 설정 ---------- */
function render(){
  $("toggles").innerHTML = PRACTICE.map((p, i) => {
    const on = !hidden.includes(p.id);
    return `<li class="${on ? "" : "off"}">
      <span class="num">${i + 1}</span>
      <span class="tname">${esc(p.name)}</span>
      <span class="state">${on ? "보임" : "감춤"}</span>
      <button class="switch" type="button" role="switch" aria-checked="${on}" aria-label="${esc(p.name)} 보이기" data-id="${p.id}"><i></i></button>
    </li>`;
  }).join("");
  $("count").textContent = `${PRACTICE.length}개 중 ${PRACTICE.length - hidden.length}개 보임`;
}

function setStatus(kind, msg){
  const el = $("saveStatus");
  el.className = "save-status " + kind;
  el.textContent = msg;
}

/* 바꿀 때마다 전체 목록을 저장한다. 빠르게 여러 번 누르면 마지막 요청의 결과만 반영한다. */
let seq = 0;
async function saveHidden(next, before){
  hidden = next; render();
  const my = ++seq;
  setStatus("saving", "저장하는 중…");
  try{
    const d = await call({ action:"save", password, hidden: next });
    if(my !== seq) return;
    if(!d.ok) throw new Error(d.error || "fail");
    hidden = d.hidden; render();
    const t = new Date().toLocaleTimeString("ko-KR");
    setStatus("ok", `저장했습니다 (${t}). 학생 화면에는 30초 안에 반영됩니다.`);
  }catch(err){
    if(my !== seq) return;
    hidden = before; render();
    setStatus("error", err.message === "password"
      ? "비밀번호가 바뀌었습니다. 나가기를 누르고 다시 로그인해 주세요."
      : "저장하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.");
  }
}

$("toggles").addEventListener("click", e => {
  const b = e.target.closest(".switch");
  if(!b) return;
  const id = b.dataset.id;
  const before = hidden.slice();
  let next;
  if(hidden.includes(id)){
    next = hidden.filter(x => x !== id);
  }else{
    if(PRACTICE.length - hidden.length <= 1){ toast("메뉴는 하나 이상 보여야 합니다"); return; }
    next = hidden.concat(id);
  }
  saveHidden(next, before);
  document.querySelector(`.switch[data-id="${id}"]`).focus();
});

$("showAll").addEventListener("click", () => saveHidden([], hidden.slice()));
$("hideAll").addEventListener("click", () => {
  /* 자유 연습 하나만 남긴다 */
  const keep = PRACTICE.some(p => p.id === "free") ? "free" : PRACTICE[PRACTICE.length - 1].id;
  saveHidden(PRACTICE.map(p => p.id).filter(id => id !== keep), hidden.slice());
});

/* ---------- 처음 열 때 ---------- */
if(!API){
  $("setupMsg").hidden = false;
  $("pw").disabled = true;
  $("login").querySelector("button").disabled = true;
  showPanel(false);
}else{
  let saved = "";
  try{ saved = sessionStorage.getItem(AUTH) || ""; }catch(_){}
  showPanel(false);
  if(saved) login(saved, true);
}
