// Katılımcı denemesi: kayıtlar yalnızca bu tarayıcıda saklanır
(() => {
    const style = document.createElement("style");
    style.textContent = `
    #trial{position:fixed;inset:0;overflow:auto;background:#0b1018;z-index:10;padding:28px 20px}
    #trial .box{max-width:900px;margin:auto}
    #trial p{color:#a3afbf;margin:10px 0 18px}
    #trial .row{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}
    #trial label{display:block;margin-bottom:16px;border-bottom:1px solid #273346;padding-bottom:12px}
    #trial input[type=range]{width:100%;margin-top:8px}
    #trial input[type=text]{font:inherit;padding:8px;border-radius:6px;margin-left:8px}
    #trial .ends{display:flex;justify-content:space-between;color:#a3afbf;font-size:13px}
    .start-trial{margin-left:10px}`;
    document.head.appendChild(style);

    const root = document.createElement("div");
    root.id = "trial";
    root.hidden = true;
    document.body.appendChild(root);

    const KEY = "arhud-records";
    const NAMES = { dash: "Gösterge paneli", classic: "Klasik HUD", arhud: "AR-HUD" };
    let run = 0, onKey = null, current = "", code = "";

    function load() {
        try { return JSON.parse(localStorage.getItem(KEY)) || []; }
        catch (e) { return []; }
    }

    function save(record) {
        try {
            localStorage.setItem(KEY, JSON.stringify([...load(), record]));
            return true;
        } catch (e) { return false; }
    }

    function download() {
        const head = "katilimci;tarih;arayuz;tepki_ms;erken_basma;raw_tlx";
        const rows = load().map(r =>
            [r.code, r.date, r.ui, r.reaction, r.early, r.score].join(";"));
        const blob = new Blob(["\ufeff" + [head, ...rows].join("\n")], { type: "text/csv" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "arhud-deneme.csv";
        link.click();
        URL.revokeObjectURL(link.href);
    }

    function page(html) {
        root.innerHTML = `<div class="box">${html}
            <div class="row"><button class="btn ghost" data-exit>Denemeden çık</button></div></div>`;
        root.querySelector("[data-exit]").onclick = close;
        root.scrollTop = 0;
    }

    function close() {
        run++;
        onKey = null;
        root.innerHTML = "";
        root.hidden = true;
    }

    function intro() {
        run++;
        onKey = null;
        root.hidden = false;
        page(`<h1>Katılımcı denemesi</h1>
            <p>Sürücü koltuğunda olduğunuzu düşünün. Yavaşlamanızı veya durmanızı gerektiren
            bir durum fark ettiğiniz anda <b>boşluk tuşuna</b> basın.</p>
            <p>Katılımcı kodu (isim yazmayın): <input type="text" id="code" placeholder="K01"></p>
            <div class="row">
                <button class="btn" data-ui="dash">Gösterge paneli</button>
                <button class="btn" data-ui="classic">Klasik HUD</button>
                <button class="btn" data-ui="arhud">AR-HUD</button>
            </div>
            <p id="warn"></p>
            <div class="row"><button class="btn ghost" id="csv">Kayıtları indir (CSV)</button></div>`);

        const input = root.querySelector("#code");
        input.value = code;
        root.querySelector("#csv").onclick = download;
        root.querySelectorAll("[data-ui]").forEach(b => b.onclick = () => {
            code = input.value.trim().replace(/[^\w-]/g, "");
            if (!code) {
                root.querySelector("#warn").textContent = "Önce katılımcı kodunu yazın.";
                return;
            }
            drive(b.dataset.ui);
        });
    }

    function drive(ui) {
        const id = ++run;
        current = ui;
        page(`<p id="status">Hazır olun...</p><div id="stage"></div>`);
        const stage = root.querySelector("#stage");
        document.querySelectorAll(`#${ui} > .scene, #${ui} > .panel`)
            .forEach(el => stage.appendChild(el.cloneNode(true)));
        document.activeElement.blur();

        const video = stage.querySelector("video");
        const box = stage.querySelector(".target");
        if (box) box.removeAttribute("id");
        video.loop = false;
        video.pause();

        let onset = null, result = null, early = false;

        onKey = () => {
            if (result !== null) return;
            if (onset === null) early = true;
            else {
                result = Math.round(performance.now() - onset);
                root.querySelector("#status").textContent = "Tepkiniz alındı.";
            }
        };

        function frame() {
            if (id !== run) return;
            const t = video.currentTime;
            const on = t >= HAZARD.start && t <= HAZARD.end;
            if (onset === null && t >= HAZARD.start) onset = performance.now();
            stage.querySelectorAll(".hazard, .target").forEach(el => el.classList.toggle("on", on));
            if (box) {
                placeTarget(t);
                box.style.cssText = document.getElementById("target").style.cssText;
            }
            if (t >= CLIP.end || video.ended) {
                video.pause();
                onKey = null;
                survey(result, early);
            } else requestAnimationFrame(frame);
        }

        setTimeout(() => {
            if (id !== run) return;
            root.querySelector("#status").textContent = "Tehlikeyi fark edince boşluk tuşuna basın.";
            video.currentTime = 0;
            video.playbackRate = CLIP.speed;
            video.play()
                .then(() => requestAnimationFrame(frame))
                .catch(() => root.querySelector("#status").textContent = "Video oynatılamadı.");
        }, 1500);
    }

    function survey(reaction, early) {
        const items = [
            ["Zihinsel talep", "Ne kadar düşünmeniz ve dikkat etmeniz gerekti?", "Düşük", "Yüksek"],
            ["Fiziksel talep", "Ne kadar bedensel çaba gerekti?", "Düşük", "Yüksek"],
            ["Zamansal talep", "Ne kadar zaman baskısı hissettiniz?", "Düşük", "Yüksek"],
            ["Performans", "Görevde ne kadar başarılı oldunuz?", "Başarılı", "Başarısız"],
            ["Çaba", "Bu başarı için ne kadar uğraştınız?", "Az", "Çok"],
            ["Hayal kırıklığı", "Ne kadar gergin veya rahatsız hissettiniz?", "Az", "Çok"]
        ];
        page(`<h1>Kısa anket (NASA-TLX)</h1>
            <p>Her kaydırıcıya en az bir kez dokunun.</p>
            ${items.map(([title, q, low, high]) => `<label><b>${title}</b><br>${q}
                <input type="range" min="0" max="100" step="5" value="50">
                <span class="ends"><span>${low}</span><span>${high}</span></span></label>`).join("")}
            <div class="row"><button class="btn" id="finish">Kaydet ve bitir</button></div>
            <p id="warn"></p>`);

        const inputs = [...root.querySelectorAll("input")];
        inputs.forEach(i => ["input", "pointerdown"].forEach(type =>
            i.addEventListener(type, () => i.dataset.used = "1")));

        root.querySelector("#finish").onclick = () => {
            if (inputs.some(i => !i.dataset.used)) {
                root.querySelector("#warn").textContent = "Yanıtlamadığınız soru var.";
                return;
            }
            const score = inputs.reduce((sum, i) => sum + Number(i.value), 0) / inputs.length;
            finish(reaction, early, score);
        };
    }

    function finish(reaction, early, score) {
        const saved = save({
            code,
            date: new Date().toLocaleString("tr-TR"),
            ui: NAMES[current],
            reaction: reaction === null ? "" : reaction,
            early: early ? "evet" : "hayir",
            score: score.toFixed(1).replace(".", ",")
        });
        page(`<h1>Deneme tamamlandı</h1>
            <p>Tepki süresi: <b>${reaction === null ? "Tepki verilmedi" : reaction + " ms"}</b></p>
            <p>Raw TLX puanı: <b>${score.toFixed(1)} / 100</b></p>
            <p>${saved ? "Kayıt bu tarayıcıya eklendi." : "Kayıt yapılamadı."}</p>
            <div class="row">
                <button class="btn" id="again">Başka arayüz dene</button>
                <button class="btn ghost" id="csv">Kayıtları indir (CSV)</button>
            </div>`);
        root.querySelector("#again").onclick = intro;
        root.querySelector("#csv").onclick = download;
    }

    document.addEventListener("keydown", e => {
        if (e.code !== "Space" || !onKey) return;
        e.preventDefault();
        if (!e.repeat) onKey();
    });

    const button = document.createElement("button");
    button.className = "btn ghost start-trial";
    button.textContent = "Katılımcı denemesi";
    button.onclick = intro;
    document.querySelector('#welcome [data-screen="select"]').after(button);
})();