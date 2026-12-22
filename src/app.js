// Videonun kullanılan bölümü ve oynatma hızı
const CLIP = { end: 2.1, speed: 0.35 };
const HAZARD = { start: 0.25, end: 1.35 };

// Bisikletlinin videodaki yeri: [saniye, x, y, genişlik, yükseklik] (%)
const TRACK = [
    [0.00, 71.4, 48, 3.8, 15],
    [0.25, 71.8, 46.5, 3.6, 14],
    [0.50, 72.6, 52, 4, 15.5],
    [0.75, 78, 56, 4.8, 15],
    [1.00, 81.5, 56.5, 6, 15.5],
    [1.25, 87, 51.5, 9.6, 26]
];

const screens = document.querySelectorAll(".screen");
const target = document.getElementById("target");

function show(id) {
    screens.forEach(s => s.classList.toggle("hidden", s.id !== id));
    document.querySelectorAll("video").forEach(v => v.pause());
    replay(document.getElementById(id));
}

function replay(screen) {
    const video = screen.querySelector("video");
    if (!video) return;
    video.currentTime = 0;
    video.playbackRate = CLIP.speed;
    video.play().catch(e => console.log("Video oynatılamadı:", e));
}

function placeTarget(time) {
    let i = TRACK.findIndex(k => k[0] > time);
    if (i < 0) i = TRACK.length - 1;
    const a = TRACK[Math.max(0, i - 1)], b = TRACK[i];
    const p = Math.min(1, Math.max(0, (time - a[0]) / (b[0] - a[0] || 1)));
    const mix = n => a[n] + (b[n] - a[n]) * p + "%";
    Object.assign(target.style, { left: mix(1), top: mix(2), width: mix(3), height: mix(4) });
}

// Uyarı üç arayüzde de aynı anda görünür
function update() {
    const screen = document.querySelector(".screen:not(.hidden)");
    const video = screen.querySelector("video");
    if (video) {
        if (video.currentTime >= CLIP.end) video.currentTime = 0;
        const time = video.currentTime;
        const on = time >= HAZARD.start && time <= HAZARD.end;
        screen.querySelectorAll(".hazard, .target").forEach(el => el.classList.toggle("on", on));
        placeTarget(time);
    }
    requestAnimationFrame(update);
}

document.querySelectorAll("[data-screen]").forEach(el =>
    el.addEventListener("click", () => show(el.dataset.screen)));
document.querySelectorAll(".back").forEach(el =>
    el.addEventListener("click", () => show("select")));
document.querySelectorAll(".replay").forEach(el =>
    el.addEventListener("click", () => replay(el.closest(".screen"))));

update();