/* =========================================================
   관리자 페이지 (admin.html)
   - 비밀번호를 확인한 뒤 '프롬프트 만들기' 메뉴를 보이기/감추기로 설정한다
   - 깃허브 페이지에는 서버가 없으므로, 설정은 menu-config.js 파일로 내려받아 저장소에 올린다
   ========================================================= */

/* 비밀번호는 그대로 적지 않고 SHA-256 값으로만 저장한다 */
const PW_HASH = "416ea11d24d3b49a8105553c8016352dd381163e2c75182aedc7112689fee20e";
const AUTH = "prompt-admin-auth";      /* 로그인 상태 (브라우저 탭을 닫으면 사라짐) */
const DRAFT = "prompt-admin-hidden";   /* 미리보기용 설정 */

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

async function sha256(text){
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

/* ---------- 로그인 ---------- */
function showPanel(on){
  $("login").hidden = on;
  $("panel").hidden = !on;
  if(on) render(); else $("pw").focus();
}

$("login").addEventListener("submit", async e => {
  e.preventDefault();
  if(!window.crypto || !crypto.subtle){
    $("loginMsg").textContent = "이 주소에서는 비밀번호를 확인할 수 없습니다. https 주소로 열어 주세요.";
    return;
  }
  if(await sha256($("pw").value) === PW_HASH){
    try{ sessionStorage.setItem(AUTH, "1"); }catch(_){}
    $("pw").value = "";
    $("loginMsg").textContent = "";
    showPanel(true);
  }else{
    $("loginMsg").textContent = "비밀번호가 맞지 않습니다.";
    $("pw").select();
  }
});

$("logout").addEventListener("click", () => {
  try{ sessionStorage.removeItem(AUTH); }catch(_){}
  showPanel(false);
});

/* ---------- 메뉴 설정 ---------- */
const PUBLISHED = (typeof MENU_HIDDEN !== "undefined") ? MENU_HIDDEN.slice() : [];
let hidden = PUBLISHED.slice();
try{
  const d = JSON.parse(localStorage.getItem(DRAFT) || "null");
  if(Array.isArray(d)) hidden = d;
}catch(_){}
hidden = hidden.filter(id => PRACTICE.some(p => p.id === id));

function saveDraft(){ try{ localStorage.setItem(DRAFT, JSON.stringify(hidden)); }catch(_){} }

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
  const n = PRACTICE.length - hidden.length;
  $("count").textContent = `${PRACTICE.length}개 중 ${n}개 보임`;
  const same = hidden.length === PUBLISHED.length && hidden.every(id => PUBLISHED.includes(id));
  $("diffNote").textContent = same
    ? "지금 설정은 사이트에 올라가 있는 설정과 같습니다."
    : "아직 사이트에 적용되지 않은 변경이 있습니다. 설정 파일을 내려받아 깃허브에 올려 주세요.";
  $("diffNote").classList.toggle("changed", !same);
}

$("toggles").addEventListener("click", e => {
  const b = e.target.closest(".switch");
  if(!b) return;
  const id = b.dataset.id;
  if(hidden.includes(id)){
    hidden = hidden.filter(x => x !== id);
  }else{
    if(PRACTICE.length - hidden.length <= 1){ toast("메뉴는 하나 이상 보여야 합니다"); return; }
    hidden.push(id);
  }
  saveDraft(); render();
  document.querySelector(`.switch[data-id="${id}"]`).focus();
});

$("showAll").addEventListener("click", () => { hidden = []; saveDraft(); render(); toast("모든 메뉴를 보이게 했습니다"); });
$("hideAll").addEventListener("click", () => {
  /* 자유 연습 하나만 남긴다 */
  const keep = PRACTICE.some(p => p.id === "free") ? "free" : PRACTICE[PRACTICE.length - 1].id;
  hidden = PRACTICE.map(p => p.id).filter(id => id !== keep);
  saveDraft(); render(); toast("자유 연습만 남기고 감췄습니다");
});

$("download").addEventListener("click", () => {
  const order = PRACTICE.map(p => p.id).filter(id => hidden.includes(id));
  const lines = order.map(id => `  "${id}",   // ${PRACTICE.find(p => p.id === id).name}`);
  const text = `/* =========================================================
   프롬프트 만들기 메뉴 설정
   - 관리자 페이지(admin.html)에서 만든 파일로 바꿔 올리면 적용된다
   - MENU_HIDDEN에 들어 있는 메뉴는 학생 화면에서 보이지 않는다
   ========================================================= */
const MENU_HIDDEN = [${lines.length ? "\n" + lines.join("\n") + "\n" : ""}];
`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], {type:"text/javascript"}));
  a.download = "menu-config.js";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast("menu-config.js 파일을 내려받았습니다");
});

/* 처음 열 때: 이미 로그인했으면 바로 설정 화면 */
let authed = false;
try{ authed = sessionStorage.getItem(AUTH) === "1"; }catch(_){}
showPanel(authed);
