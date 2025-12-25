/* =========================
   YHCT App (Duy Hồ)
   - Tự nhận diện: phone/tablet/desktop (gắn class vào body)
   - Lọc chương theo số tăng dần
   - Tìm triệu chứng KHỚP SÁT (whole-word/whole-phrase) chỉ trong mục symptoms
   - Xếp hạng theo số cụm triệu chứng khớp
========================= */

(function(){
  const $ = (id) => document.getElementById(id);

  function escapeHtml(s){
    return String(s ?? "")
      .replaceAll("&","&amp;")
      .replaceAll("<","&lt;")
      .replaceAll(">","&gt;")
      .replaceAll('"',"&quot;")
      .replaceAll("'","&#39;");
  }

  function stripAccents(str){
    return String(str ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g,"d")
      .replace(/Đ/g,"D");
  }

  function chapterNumber(ch){
    const m = String(ch||"").match(/Chương\s*(\d+)/i);
    return m ? parseInt(m[1],10) : 9999;
  }

  // =========================
  // AUTO DEVICE DETECT + CLASS
  // =========================
  function detectDeviceClass(){
    const w = window.innerWidth || document.documentElement.clientWidth || 9999;

    const isTouch =
      (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
      (window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches);

    let cls = "device-desktop";
    if(isTouch && w <= 720) cls = "device-phone";
    else if(isTouch && w <= 1100) cls = "device-tablet";

    document.body.classList.remove("device-phone","device-tablet","device-desktop");
    document.body.classList.add(cls);

    if(cls !== "device-phone"){
      document.body.classList.remove("show-detail");
    }
  }

  window.addEventListener("load", detectDeviceClass);
  window.addEventListener("resize", detectDeviceClass);
  window.addEventListener("orientationchange", detectDeviceClass);

  function isPhone(){
    return document.body.classList.contains("device-phone");
  }

  // =========================
  // LẤY DỮ LIỆU (FIX mất chương)
  // =========================
  let DATA = [];
  try{
    if (Array.isArray(globalThis.FORMULAS)) DATA = globalThis.FORMULAS;
    else if (typeof FORMULAS !== "undefined" && Array.isArray(FORMULAS)) DATA = FORMULAS;
  }catch(_e){
    DATA = [];
  }

  // =========================
  // Search: tách cụm theo , ; hoặc xuống dòng
  // =========================
  function tokenizeQuery(q){
    const raw = String(q||"").trim();
    if(!raw) return [];
    return raw
      .split(/[;,\n]+/g)
      .map(s => stripAccents(s).trim())
      .filter(Boolean)
      .map(s => s.replace(/\s+/g," "));
  }

  // Index chỉ symptoms (pad 2 đầu để match sát)
  function indexSymptoms(x){
    const s = stripAccents(String(x.symptoms || ""))
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return ` ${s} `;
  }

  const state = { q:"", chapter:"", activeId:null };

  function filtered(){
    const phrases = tokenizeQuery(state.q);

    if(!phrases.length){
      return DATA
        .filter(x => !state.chapter || x.chapter === state.chapter)
        .map(x => ({...x, _matchCount:0, _matchTotal:0}))
        .sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"vi"));
    }

    return DATA
      .filter(x => !state.chapter || x.chapter === state.chapter)
      .map(x => {
        const hay = indexSymptoms(x);
        let matchCount = 0;

        for(const ph of phrases){
          const p = ` ${ph.toLowerCase().replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim()} `;
          // Match theo CỤM (whole-phrase) để tránh "ho" dính "kho"
          if(p.trim().length >= 2 && hay.includes(p)) matchCount++;
        }

        return {...x, _matchCount: matchCount, _matchTotal: phrases.length};
      })
      .filter(x => x._matchCount > 0)
      .sort((a,b)=>{
        if(b._matchCount !== a._matchCount) return b._matchCount - a._matchCount;
        return String(a.name||"").localeCompare(String(b.name||""),"vi");
      });
  }

  // =========================
  // Render selectors
  // =========================
  function renderSelectors(){
    const sel = $("chapterSel");
    if(!sel) return;

    const chapters = Array.from(new Set(DATA.map(x => x.chapter).filter(Boolean)));
    chapters.sort((a,b)=>chapterNumber(a)-chapterNumber(b));

    sel.innerHTML =
      `<option value="">(Tất cả chương)</option>` +
      chapters.map(ch => `<option value="${escapeHtml(ch)}">${escapeHtml(ch)}</option>`).join("");

    sel.value = state.chapter || "";
  }

  // =========================
  // Render list
  // =========================
  function renderList(){
    const list = $("list");
    const countText = $("countText");
    if(!list) return;

    const arr = filtered();
    if(countText) countText.textContent = `${arr.length} bài thuốc`;

    if(!arr.length){
      list.innerHTML = `<div class="item">
        <div class="item-name">Không tìm thấy</div>
        <div class="item-meta">Hãy thử nhập triệu chứng khác (tách bằng dấu phẩy).</div>
      </div>`;
      return;
    }

    list.innerHTML = arr.map((x, idx)=>{
      const id = x.id ?? `${x.chapter||""}__${x.name||""}__${idx}`;
      const active = (state.activeId === id) ? "active" : "";
      const showScore = (x._matchTotal > 0) ? ` • Khớp ${x._matchCount}/${x._matchTotal}` : "";
      return `
        <div class="item ${active}" data-id="${escapeHtml(id)}">
          <div class="item-name">${escapeHtml(x.name||"")}</div>
          <div class="item-meta">${escapeHtml(x.chapter||"")}${showScore}</div>
        </div>
      `;
    }).join("");

    list.querySelectorAll(".item").forEach(el=>{
      el.addEventListener("click", ()=>{
        const id = el.getAttribute("data-id");

        const found = arr.find((x, idx)=>{
          const xid = x.id ?? `${x.chapter||""}__${x.name||""}__${idx}`;
          return String(xid) === String(id);
        });

        if(!found) return;
        state.activeId = id;
        renderList();
        renderDetail(found);

        // Phone: chuyển sang màn chi tiết
        if(isPhone()){
          document.body.classList.add("show-detail");
        }
      });
    });
  }

  // =========================
  // Render detail
  // =========================
  function renderDetail(d){
    const detail = $("detail");
    if(!detail) return;

    const chapter = d.chapter || "";
    const name = d.name || "";
    const treatment = d.treatment || d.effect || d.use || "";
    const ingredients = d.ingredients || d.composition || "";
    const usage = d.usage || d.howToUse || "";
    const indication = d.indication || "";
    const symptoms = d.symptoms || "";
    const analysis = d.analysis || "";

    detail.innerHTML = `
      <div class="card">
        <div class="head">
          <div>
            <div class="title">${escapeHtml(name)}</div>
            <div class="meta">${escapeHtml(chapter)}</div>
          </div>
          <div class="badge">YHCT</div>
        </div>

        <div class="section"><h3>Công dụng / Điều trị</h3>
          <p class="p">${escapeHtml(treatment || "Chưa có dữ liệu.")}</p>
        </div>

        <div class="section"><h3>Thành phần và khối lượng</h3>
          <p class="p">${escapeHtml(ingredients || "Chưa có dữ liệu.")}</p>
        </div>

        <div class="section"><h3>Triệu chứng</h3>
          <p class="p">${escapeHtml(symptoms || "Chưa có dữ liệu.")}</p>
        </div>

        <div class="section"><h3>Cách dùng</h3>
          <p class="p">${escapeHtml(usage || "Chưa có dữ liệu.")}</p>
        </div>

        <div class="section"><h3>Chỉ định</h3>
          <p class="p">${escapeHtml(indication || "Chưa có dữ liệu.")}</p>
        </div>

        <div class="section"><h3>Phân tích (Quân – Thần – Tá – Sứ / vai trò vị thuốc)</h3>
          <p class="p">${escapeHtml((analysis||"").trim() || "Chưa có dữ liệu phân tích cho bài thuốc này.")}</p>
        </div>
      </div>
    `;
  }

  // =========================
  // Bind events
  // =========================
  function bind(){
    const q = $("q");
    const sel = $("chapterSel");
    const clearBtn = $("clearBtn");
    const backBtn = $("backBtn");

    if(q){
      q.addEventListener("input", ()=>{
        state.q = q.value || "";
        state.activeId = null;
        renderList();
      });
    }

    if(sel){
      sel.addEventListener("change", ()=>{
        state.chapter = sel.value || "";
        state.activeId = null;
        renderList();
      });
    }

    if(clearBtn){
      clearBtn.addEventListener("click", ()=>{
        state.q = "";
        state.chapter = "";
        state.activeId = null;

        if(q) q.value = "";
        if(sel) sel.value = "";

        renderSelectors();
        renderList();
        document.body.classList.remove("show-detail");
      });
    }

    if(backBtn){
      backBtn.addEventListener("click", ()=>{
        document.body.classList.remove("show-detail");
      });
    }
  }

  // =========================
  // Init
  // =========================
  function init(){
    detectDeviceClass();
    renderSelectors();
    bind();
    renderList();
  }

  init();
})();