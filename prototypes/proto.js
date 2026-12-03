/* Comportamiento compartido por los prototipos de navegación:
   datos de ejemplo, drawer de ficha, modal de "Añadir" y toast.
   Los datos viven en memoria: recargar la página los restablece. */

const STATUSES = {
    pending:  { label: "Pendiente", plural: "Pendientes", glyph: "P", desc: "Aún no lo has empezado" },
    playing:  { label: "Jugando",   plural: "Jugando",    glyph: "J", desc: "Lo estás jugando ahora" },
    finished: { label: "Terminado", plural: "Terminados", glyph: "T", desc: "Lo has terminado" },
    dropped:  { label: "A medias",  plural: "A medias",   glyph: "M", desc: "Lo empezaste y lo dejaste" }
};
const STATUS_ORDER = ["pending", "playing", "finished", "dropped"];

// queue: solo en pendientes ("next" = Siguiente, "someday" = Algún día). order: posición en Siguiente.
const games = [
    { id: 1,  title: "Death Stranding 2",        platform: "PlayStation 5",   genres: ["Aventura"],          status: "playing",  rating: 8,    note: "Capítulo 4. El sistema de rutas engancha más que en el primero." },
    { id: 2,  title: "Hollow Knight: Silksong",  platform: "Nintendo Switch", genres: ["Plataformas"],       status: "playing",  rating: null, note: "Atascado en el segundo jefe." },
    { id: 3,  title: "Metal Gear Solid",         platform: "PlayStation",     genres: ["Sigilo"],            status: "pending",  queue: "next", order: 1 },
    { id: 4,  title: "Clair Obscur: Expedition 33", platform: "PC",           genres: ["Rol"],               status: "pending",  queue: "next", order: 2 },
    { id: 5,  title: "Hades II",                 platform: "PC",              genres: ["Acción", "Rol"],     status: "pending",  queue: "next", order: 3 },
    { id: 6,  title: "Outer Wilds",              platform: "Xbox One",        genres: ["Aventura", "Puzle"], status: "pending",  queue: "someday" },
    { id: 7,  title: "Disco Elysium",            platform: "PC",              genres: ["Rol"],               status: "pending",  queue: "someday" },
    { id: 8,  title: "Persona 5 Royal",          platform: "PlayStation 4",   genres: ["Rol"],               status: "pending",  queue: "someday" },
    { id: 9,  title: "Alan Wake 2",              platform: "PlayStation 5",   genres: ["Terror"],            status: "pending",  queue: "someday" },
    { id: 10, title: "The Last of Us",           platform: "PlayStation 3",   genres: ["Acción"],            status: "finished", rating: 10,  note: "De mis favoritos de siempre." },
    { id: 11, title: "Death Stranding",          platform: "PlayStation 4",   genres: ["Aventura"],          status: "finished", rating: 9 },
    { id: 12, title: "Celeste",                  platform: "Nintendo Switch", genres: ["Plataformas"],       status: "finished", rating: 9 },
    { id: 13, title: "Elden Ring",               platform: "PC",              genres: ["Rol", "Acción"],     status: "dropped",  rating: 7,   note: "Lo dejé en Leyndell. Volver con calma." },
    { id: 14, title: "Starfield",                platform: "Xbox Series X|S", genres: ["Rol"],               status: "dropped",  rating: 5 }
];
let nextId = 100;

const $ = (sel, root = document) => root.querySelector(sel);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const byId = id => games.find(g => g.id === id);
const glyph = key => `<span class="ux-glyph" aria-hidden="true">${STATUSES[key].glyph}</span>`;
const statusTag = g => `<span class="ux-tag">${glyph(g.status)}${STATUSES[g.status].label}</span>`;
const ratingText = g => g.rating ? `${g.rating}/10` : "";

/* La cola "Siguiente" ordenada */
function nextQueue() {
    return games.filter(g => g.status === "pending" && g.queue === "next").sort((a, b) => a.order - b.order);
}
function renumberQueue() {
    nextQueue().forEach((g, i) => { g.order = i + 1; });
}

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("is-open");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-open"), 2600);
}

/* ---------- Drawer de ficha ---------- */
const Proto = { render: () => {}, useQueue: false };
let draft = null;
let lastTrigger = null;

function openDrawer(id) {
    const g = byId(id);
    draft = { ...g };
    lastTrigger = document.activeElement;
    renderDrawer();
    $("#scrim").classList.add("is-open");
    const drawer = $("#drawer");
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    setTimeout(() => $("#drawer-title").focus(), 50);
}

function closeDrawer() {
    $("#scrim").classList.remove("is-open");
    const drawer = $("#drawer");
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastTrigger) lastTrigger.focus();
}

function renderDrawer() {
    const d = draft;
    const rated = d.status !== "pending";
    const segs = Array.from({ length: 10 }, (_, i) => i + 1)
        .map(n => `<button type="button" class="ux-rating__seg ${d.rating && n <= d.rating ? "is-on" : ""}" role="radio" aria-checked="${d.rating === n}" data-rate="${n}">${n}</button>`).join("");

    $("#drawer-body").innerHTML = `
        <div>
            <h2 class="ux-drawer__title" id="drawer-title" tabindex="-1">${esc(d.title)}</h2>
            <div class="ux-card__meta">${esc(d.platform)} · ${esc(d.genres.join(", "))}</div>
        </div>
        <div class="ux-field">
            <span class="ux-field__label" id="st-label">Estado</span>
            <div class="ux-segmented" role="radiogroup" aria-labelledby="st-label">
                ${STATUS_ORDER.map(k => `
                    <button type="button" class="ux-segmented__opt" role="radio" aria-checked="${d.status === k}" data-status="${k}">
                        <span>${glyph(k)} ${STATUSES[k].label}</span><small>${STATUSES[k].desc}</small>
                    </button>`).join("")}
            </div>
        </div>
        ${Proto.useQueue && d.status === "pending" ? `
        <div class="ux-field">
            <span class="ux-field__label" id="q-label">¿Cuándo?</span>
            <div class="ux-segmented" role="radiogroup" aria-labelledby="q-label">
                <button type="button" class="ux-segmented__opt" role="radio" aria-checked="${d.queue === "next"}" data-queue="next"><span>Siguiente</span><small>Entra en tu cola</small></button>
                <button type="button" class="ux-segmented__opt" role="radio" aria-checked="${d.queue !== "next"}" data-queue="someday"><span>Algún día</span><small>Se queda en el backlog</small></button>
            </div>
        </div>` : ""}
        ${rated ? `
        <div class="ux-field">
            <span class="ux-field__label" id="rt-label">Puntuación ${d.rating ? `· ${d.rating}/10` : ""}</span>
            <div class="ux-rating" role="radiogroup" aria-labelledby="rt-label">${segs}</div>
        </div>
        <div class="ux-field">
            <span class="ux-field__label">Última nota</span>
            ${d.note ? `<p class="ux-hero__note">${esc(d.note)}</p>` : `<p class="ux-field__hint">Aún no hay notas.</p>`}
        </div>` : `<p class="ux-field__hint">Cuando empieces a jugarlo podrás puntuarlo y añadir notas.</p>`}
    `;
}

function saveDrawer() {
    const g = byId(draft.id);
    const wasStatus = g.status;
    const wasQueue = g.queue;
    Object.assign(g, draft);
    if (g.status !== "pending") {
        g.queue = null;
    } else if (g.queue === "next" && (wasQueue !== "next" || wasStatus !== "pending")) {
        g.order = nextQueue().length + 1;
    } else if (!g.queue) {
        g.queue = "someday";
    }
    if (g.status === "pending") g.rating = null;
    renumberQueue();
    closeDrawer();
    Proto.render();
    toast(wasStatus !== g.status ? `${g.title} → ${STATUSES[g.status].label}` : "Cambios guardados");
}

/* ---------- Modal de añadir ---------- */
function openAdd() {
    const dlg = $("#add-dialog");
    $("#add-form").reset();
    dlg.showModal();
}

function readAdd() {
    const form = $("#add-form");
    const title = form.elements.title.value.trim();
    if (!title) return null;
    return { title, platform: form.elements.platform.value, choice: form.elements.when.value };
}

/* ---------- Eventos comunes ---------- */
document.addEventListener("click", e => {
    const open = e.target.closest("[data-open]");
    if (open) { openDrawer(Number(open.dataset.open)); return; }
    if (e.target.closest("[data-close-drawer]")) { closeDrawer(); return; }
    if (e.target.closest("[data-open-add]")) { openAdd(); return; }
    if (e.target.closest("[data-close-add]")) { $("#add-dialog").close(); return; }

    if (!draft) return;
    const st = e.target.closest("[data-status]");
    if (st) {
        draft.status = st.dataset.status;
        if (draft.status === "pending") draft.queue = draft.queue || "someday";
        renderDrawer();
        return;
    }
    const q = e.target.closest("[data-queue]");
    if (q) { draft.queue = q.dataset.queue; renderDrawer(); return; }
    const r = e.target.closest("[data-rate]");
    if (r) { draft.rating = Number(r.dataset.rate); renderDrawer(); }
});

document.addEventListener("keydown", e => {
    if (e.key === "Escape" && $("#drawer").classList.contains("is-open")) closeDrawer();
});

document.addEventListener("DOMContentLoaded", () => {
    $("#drawer-save").addEventListener("click", saveDrawer);
});
