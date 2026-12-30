const MISSIONS = [
  { id: "target", text: "Robohkan 5 target", goal: 5 },
  { id: "sg", text: "Robohkan 3 target dengan SG", goal: 3 },
  { id: "crystal", text: "Ambil 5 kristal energi", goal: 5 },
  { id: "reload", text: "Isi ulang 3 kali", goal: 3 },
  { id: "survive", text: "Bertahan hidup 60 detik", goal: 60 }
];

export const menu = { paused: false, muted: false };
let progress = {};
try { progress = JSON.parse(localStorage.getItem("skyfallMissions")) || {}; } catch {}

const $ = s => document.querySelector(s);
function save() { try { localStorage.setItem("skyfallMissions", JSON.stringify(progress)); } catch {} }

function render() {
  $("#missionList").innerHTML = MISSIONS.map(m => {
    const v = Math.floor(progress[m.id] || 0);
    return `<li class="${v >= m.goal ? "done" : ""}">${v >= m.goal ? "✔ " : ""}${m.text}<b>${v}/${m.goal}</b></li>`;
  }).join("");
  const next = MISSIONS.find(m => (progress[m.id] || 0) < m.goal);
  $("#tracker").textContent = next
    ? `🎯 ${next.text} (${Math.floor(progress[next.id] || 0)}/${next.goal})`
    : "🏆 Semua misi selesai!";
}

export function track(id, amount = 1) {
  const m = MISSIONS.find(x => x.id === id), before = progress[id] || 0;
  if (before >= m.goal) return;
  progress[id] = Math.min(m.goal, before + amount);
  if (progress[id] >= m.goal) $("#feed").textContent = "Misi selesai: " + m.text + " ✔";
  if (Math.floor(progress[id]) !== Math.floor(before)) { save(); render(); }
}

export function resetSurvival() {
  if ((progress.survive || 0) < 60) { progress.survive = 0; save(); render(); }
}

export function setupMenu(isStarted) {
  const tabs = document.querySelectorAll("[data-tab]");
  function show(name) {
    tabs.forEach(b => b.classList.toggle("selected", b.dataset.tab === name));
    document.querySelectorAll(".page").forEach(p => p.hidden = p.id !== "page-" + name);
  }
  function open() {
    if (!isStarted() || !$("#gameover").hidden) return;
    menu.paused = true; $("#play").textContent = "LANJUTKAN"; $("#overlay").style.display = "";
    show("main");
  }
  function close() { menu.paused = false; $("#overlay").style.display = "none"; }

  tabs.forEach(b => b.onclick = () => show(b.dataset.tab));
  $("#menuBtn").onclick = e => { e.currentTarget.blur(); open(); };
  $("#sound").onclick = e => { menu.muted = !menu.muted; e.currentTarget.textContent = "SUARA: " + (menu.muted ? "MATI" : "NYALA"); };
  $("#resetMission").onclick = () => { progress = {}; save(); render(); };
  addEventListener("keydown", e => { if (e.key === "Escape") menu.paused ? close() : open(); });
  show("main"); render();
  return { close };
}
