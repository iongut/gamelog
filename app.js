/* =================================
   1. DATOS DE LA APLICACIÓN
================================= */

// Clave con la que guardamos los juegos en el navegador (localStorage)
const STORAGE_KEY = "gamelog.games";

// Plataformas disponibles al añadir un juego
const PLATFORMS = [
    "PlayStation 5",
    "PlayStation 4",
    "PlayStation 3",
    "PlayStation 2",
    "PlayStation",
    "Nintendo Switch",
    "Xbox Series X|S",
    "Xbox One",
    "PC",
    "Otra"
];

// Juegos de ejemplo para la primera vez que se abre la app.
// Sus imágenes están en la carpeta images/ del proyecto, ya recortadas a 16:9.
const DEFAULT_GAMES = [
    { id: 1, title: "Death Stranding", platform: "PlayStation 4", status: "finished", rating: 9, image: "images/death-stranding.jpg" },
    { id: 2, title: "The Last of Us", platform: "PlayStation 3", status: "finished", rating: 10, image: "images/the-last-of-us.jpg" },
    { id: 3, title: "Metal Gear Solid", platform: "PlayStation", status: "pending", rating: null, image: "images/metal-gear-solid.jpg" }
];

// Estados de un juego, en el orden en que se muestran
const RING = "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z";
const STATUSES = {
    pending:  { label: "Pendiente", plural: "Pendientes", desc: "Aún no lo has empezado.",    icon: RING + "M12 7.5v4.5l3 2" },
    playing:  { label: "Jugando",   plural: "Jugando",    desc: "Lo estás jugando ahora.",    icon: RING + "M10 8.5v7l5.5-3.5z" },
    finished: { label: "Terminado", plural: "Terminados", desc: "Lo has terminado.",          icon: RING + "M8.5 12.5l2.5 2.5 4.5-5" },
    dropped:  { label: "A medias",  plural: "A medias",   desc: "Lo empezaste y lo dejaste.", icon: RING + "M8.5 12h7" }
};
const STATUS_ORDER = ["pending", "playing", "finished", "dropped"];

function statusIcon(key, size = 16) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${STATUSES[key].icon}"/></svg>`;
}

// Tamaño al que se reducen las imágenes que se suben desde la app
const UPLOAD_WIDTH = 960;
const UPLOAD_HEIGHT = 540;

// Cada juego tiene esta forma:
// { id, title, platform, status ("pending" | "playing" | "finished" | "dropped"), rating (1-10 | null),
//   image: ruta de images/ | imagen subida (data URL) | "" }
let games = loadGames();

// Filtros activos
const filters = {
    status: "all",     // "all" | "pending" | "playing" | "finished" | "dropped"
    platform: "all",   // "all" | nombre de plataforma
    query: ""
};

// Juego que se está editando (null = añadiendo uno nuevo)
let editingId = null;


/* =================================
   2. GUARDAR Y CARGAR (localStorage)
================================= */

function loadGames() {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) {
        return structuredClone(DEFAULT_GAMES);
    }

    try {
        return JSON.parse(saved).map(upgradeGame);
    } catch (error) {
        console.error("No se pudieron leer los juegos guardados:", error);
        return structuredClone(DEFAULT_GAMES);
    }
}

// Adapta los juegos guardados con versiones anteriores:
// la primera no tenía plataforma ni imagen, la segunda cargaba
// las imágenes de ejemplo desde Steam con un encuadre propio, y hasta
// ahora el estado era "played" (true = terminado, false = no jugado).
function upgradeGame(game) {
    const example = DEFAULT_GAMES.find(d => d.id === game.id && d.title === game.title);
    const { focus, zoom, origin, played, ...rest } = game;
    const upgraded = {
        platform: example ? example.platform : "",
        image: example ? example.image : "",
        ...rest
    };

    if (!STATUSES[upgraded.status]) {
        upgraded.status = played ? "finished" : "pending";
    }

    if (example && upgraded.image.includes("steamstatic.com")) {
        upgraded.image = example.image;
    }

    return upgraded;
}

function saveGames() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
        return true;
    } catch (error) {
        console.error("No se pudo guardar la colección:", error);
        alert("No queda espacio en el navegador para guardar más imágenes. Prueba a quitar alguna.");
        return false;
    }
}


/* =================================
   3. LOCALIZAR ELEMENTOS HTML
================================= */

const grid = document.getElementById("game-grid");
const emptyMessage = document.getElementById("empty");
const summaryTotal = document.getElementById("summary-total");
const summaryTiles = document.getElementById("summary-tiles");

const statusSelect = document.getElementById("filter-status");
const platformSelect = document.getElementById("filter-platform");
const searchInput = document.getElementById("search");

const dialog = document.getElementById("game-dialog");
const form = document.getElementById("game-form");
const dialogTitle = document.getElementById("dialog-title");
const dialogSubmit = document.getElementById("dialog-submit");
const fieldTitle = document.getElementById("field-title");
const fieldPlatform = document.getElementById("field-platform");
const fieldRating = document.getElementById("field-rating");
const fieldImage = document.getElementById("field-image");
const uploadBox = document.getElementById("upload");
const uploadPreview = document.getElementById("upload-preview");
const uploadRemove = document.getElementById("upload-remove");
const fieldStatus = document.getElementById("field-status");
let dialogStatus = null;   // se crea más abajo, con buildStatusControl



/* =================================
   4. ACCIONES SOBRE LOS JUEGOS
================================= */

function findGame(id) {
    return games.find(g => g.id === id);
}

function addGame(data) {
    games.push({ id: Date.now(), ...data });
    saveGames();
    render();
}

function updateGame(id, data) {
    Object.assign(findGame(id), data);
    saveGames();
    render(id);
}

function setStatus(id, status) {
    updateGame(id, { status });
}

function deleteGame(id) {
    const game = findGame(id);

    if (!confirm(`¿Eliminar "${game.title}" de tu colección?`)) {
        return false;
    }

    games = games.filter(g => g.id !== id);
    saveGames();
    render();
    return true;
}


/* =================================
   5. FILTRAR
================================= */

function getVisibleGames() {
    const query = filters.query.trim().toLowerCase();

    return games
        .filter(g => filters.status === "all" || g.status === filters.status)
        .filter(g => filters.platform === "all" || g.platform === filters.platform)
        .filter(g => !query || g.title.toLowerCase().includes(query));
}


/* =================================
   6. PINTAR LA INTERFAZ
================================= */

const STAR_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>';
const DOTS_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
const PLUS_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

// Color de fondo suave para juegos sin imagen, siempre el mismo para cada título
function tintFor(title) {
    let hash = 0;
    for (const char of title) hash = (hash * 31 + char.charCodeAt(0)) % 360;
    return `hsl(${hash} 40% 90%)`;
}

function countStatus(key) {
    return games.filter(g => g.status === key).length;
}

// Resumen: el total de juegos y, separados, los tres estados
function renderStats() {
    summaryTotal.textContent = games.length;

    summaryTiles.innerHTML = "";
    STATUS_ORDER.forEach(key => {
        const tile = document.createElement("div");
        tile.className = `summary-tile is-${key}`;

        const label = document.createElement("span");
        label.className = "summary-tile-label";
        label.innerHTML = statusIcon(key, 18);
        label.append(STATUSES[key].plural);

        const value = document.createElement("span");
        value.className = "summary-tile-value";
        value.textContent = countStatus(key);

        tile.append(label, value);
        summaryTiles.appendChild(tile);
    });
}

function renderFilterOptions() {
    statusSelect.innerHTML = "";
    statusSelect.add(new Option(`Todos (${games.length})`, "all"));
    STATUS_ORDER.forEach(key => {
        statusSelect.add(new Option(`${STATUSES[key].plural} (${countStatus(key)})`, key));
    });
    statusSelect.value = filters.status;

    // Solo las plataformas que hay en la colección
    const platforms = [...new Set(games.map(g => g.platform).filter(Boolean))].sort();
    if (filters.platform !== "all" && !platforms.includes(filters.platform)) {
        filters.platform = "all";
    }

    platformSelect.innerHTML = "";
    platformSelect.add(new Option("Todas las plataformas", "all"));
    platforms.forEach(p => platformSelect.add(new Option(p, p)));
    platformSelect.value = filters.platform;

    statusSelect.classList.toggle("is-active", filters.status !== "all");
    platformSelect.classList.toggle("is-active", filters.platform !== "all");
}

function createMedia(game) {
    const media = document.createElement("div");
    media.className = "card-media";
    media.style.setProperty("--tint", tintFor(game.title));

    const placeholder = document.createElement("span");
    placeholder.className = "card-placeholder";
    placeholder.setAttribute("aria-hidden", "true");
    placeholder.textContent = game.title.charAt(0).toUpperCase();

    if (game.image) {
        const img = document.createElement("img");
        img.src = game.image;
        img.alt = "";
        img.loading = "lazy";
        // Si la imagen no carga, mostramos la inicial
        img.addEventListener("error", () => img.replaceWith(placeholder));
        media.appendChild(img);
    } else {
        media.appendChild(placeholder);
    }

    return media;
}

function createCardMenu(game) {
    const wrap = document.createElement("div");
    wrap.className = "card-menu menu-wrap";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "icon-btn";
    button.setAttribute("aria-label", `Opciones de ${game.title}`);
    button.setAttribute("aria-haspopup", "true");
    button.setAttribute("aria-expanded", "false");
    button.innerHTML = DOTS_ICON;

    const menu = document.createElement("div");
    menu.className = "menu";
    menu.setAttribute("role", "menu");
    menu.hidden = true;

    // Editar, cambiar a cualquiera de los otros estados y eliminar
    const actions = [
        { label: "Editar", run: () => openPanel(game.id) },
        ...STATUS_ORDER
            .filter(key => key !== game.status)
            .map(key => ({ label: `Marcar como ${STATUSES[key].label.toLowerCase()}`, icon: key, run: () => setStatus(game.id, key) })),
        { label: "Eliminar", run: () => deleteGame(game.id), danger: true }
    ];

    actions.forEach(action => {
        const item = document.createElement("button");
        item.type = "button";
        item.setAttribute("role", "menuitem");
        if (action.icon) {
            item.innerHTML = statusIcon(action.icon);
            item.classList.add(`is-${action.icon}`);
        }
        item.append(action.label);
        if (action.danger) item.classList.add("danger");
        item.addEventListener("click", () => {
            closeMenus();
            action.run();
        });
        menu.appendChild(item);
    });

    button.addEventListener("click", event => {
        event.stopPropagation();
        toggleMenu(button, menu);
    });

    wrap.append(button, menu);
    return wrap;
}

function createCard(game, index) {
    const card = document.createElement("article");
    card.className = "card";
    card.style.setProperty("--i", index);
    card.dataset.id = game.id;

    const media = createMedia(game);

    // Etiqueta con el estado, abajo a la derecha junto a la nota
    const chip = document.createElement("span");
    chip.className = `status-chip is-${game.status}`;
    chip.innerHTML = statusIcon(game.status, 15);
    chip.append(STATUSES[game.status].label);

    // Botón invisible que cubre la card: al pulsarla se abre el panel
    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.className = "card-open";
    openButton.setAttribute("aria-label", `Ver detalles de ${game.title}`);
    openButton.addEventListener("click", () => openPanel(game.id));

    const body = document.createElement("div");
    body.className = "card-body";

    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = game.title;
    title.title = game.title;

    const platform = document.createElement("p");
    platform.className = "card-platform";
    platform.textContent = game.platform || "Sin plataforma";

    const rating = document.createElement("div");
    rating.className = "card-rating";
    rating.innerHTML = STAR_ICON;

    const score = document.createElement("span");
    score.className = "score";
    score.textContent = game.rating === null ? "Sin nota" : game.rating;

    const detail = document.createElement("span");
    detail.className = "detail";
    detail.textContent = game.rating === null ? "" : "/10";

    rating.append(score, detail, chip);
    body.append(title, platform, rating);
    if (game.id === panelGameId) card.classList.add("is-selected");
    card.append(media, body, openButton, createCardMenu(game));
    return card;
}

function createAddTile(index) {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "add-tile";
    tile.style.setProperty("--i", index);
    tile.innerHTML = `<span>${PLUS_ICON}</span>Añadir juego`;
    tile.addEventListener("click", () => openDialog());
    return tile;
}

// updatedId: juego recién modificado, para animar su nota
function render(updatedId = null) {
    renderStats();
    renderFilterOptions();

    const visible = getVisibleGames();
    grid.innerHTML = "";
    emptyMessage.hidden = visible.length > 0;

    visible.forEach((game, index) => {
        const card = createCard(game, index);
        if (game.id === updatedId) {
            card.classList.add("is-updated");
            card.style.animation = "none";
        }
        grid.appendChild(card);
    });

    grid.appendChild(createAddTile(visible.length));
}


/* =================================
   7. MENÚS
================================= */

function closeMenus() {
    document.querySelectorAll(".menu").forEach(menu => {
        menu.hidden = true;
    });
    document.querySelectorAll(".menu-wrap [aria-expanded='true']").forEach(button => {
        button.setAttribute("aria-expanded", "false");
    });
}

function toggleMenu(button, menu) {
    const willOpen = menu.hidden;
    closeMenus();
    menu.hidden = !willOpen;
    button.setAttribute("aria-expanded", String(willOpen));
    if (willOpen) menu.querySelector("button").focus();
}

document.addEventListener("click", event => {
    if (!event.target.closest(".menu")) closeMenus();
});

document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    closeMenus();
    if (panel.classList.contains("is-open")) closePanel();
});

// La cabecera se queda fija arriba y muestra una sombra al hacer scroll
const topbar = document.getElementById("topbar");

function updateTopbarShadow() {
    topbar.classList.toggle("is-scrolled", window.scrollY > 4);
}

window.addEventListener("scroll", updateTopbarShadow, { passive: true });
updateTopbarShadow();


/* =================================
   7b. SELECTOR DE ESTADO
   Control segmentado que se usa en la ventana y en el panel.
================================= */

function buildStatusControl(container, onChange) {
    let value = "pending";
    const buttons = {};

    STATUS_ORDER.forEach((key, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `status-option is-${key}`;
        button.setAttribute("role", "radio");
        button.innerHTML = statusIcon(key);
        button.append(STATUSES[key].label);
        button.addEventListener("click", () => {
            set(key);
            onChange?.(key);
        });

        // Flechas para moverse entre opciones, como un grupo de radios
        button.addEventListener("keydown", event => {
            const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
            if (!step) return;
            event.preventDefault();
            const next = STATUS_ORDER[(index + step + STATUS_ORDER.length) % STATUS_ORDER.length];
            set(next);
            onChange?.(next);
            buttons[next].focus();
        });

        buttons[key] = button;
        container.appendChild(button);
    });

    function set(key) {
        value = key;
        STATUS_ORDER.forEach(k => {
            const on = k === key;
            buttons[k].classList.toggle("is-selected", on);
            buttons[k].setAttribute("aria-checked", String(on));
            buttons[k].tabIndex = on ? 0 : -1;
        });
    }

    set(value);
    return { set, get: () => value };
}

dialogStatus = buildStatusControl(fieldStatus);


/* =================================
   8. VENTANA AÑADIR / EDITAR
================================= */

function fillDialogOptions() {
    fieldPlatform.innerHTML = "";
    PLATFORMS.forEach(p => fieldPlatform.add(new Option(p, p)));

    fieldRating.innerHTML = "";
    fieldRating.add(new Option("Sin nota", ""));
    for (let i = 10; i >= 1; i--) {
        fieldRating.add(new Option(i, i));
    }
}

function openDialog(id = null) {
    editingId = id;
    const game = id ? findGame(id) : null;

    dialogTitle.textContent = game ? "Editar juego" : "Añadir juego";
    dialogSubmit.textContent = game ? "Guardar" : "Añadir";

    form.reset();
    fieldTitle.value = game ? game.title : "";
    setUploadImage(game ? game.image : "");
    dialogStatus.set(game ? game.status : "pending");
    fieldRating.value = game && game.rating !== null ? game.rating : "";

    // Si la plataforma guardada no está en la lista, la añadimos
    const platform = game && game.platform ? game.platform : PLATFORMS[0];
    if (![...fieldPlatform.options].some(o => o.value === platform)) {
        fieldPlatform.add(new Option(platform, platform));
    }
    fieldPlatform.value = platform;

    dialog.showModal();
    fieldTitle.focus();
}

form.addEventListener("submit", event => {
    event.preventDefault();

    const title = fieldTitle.value.trim();
    if (!title) return;

    const image = uploadImage;
    const data = {
        title,
        platform: fieldPlatform.value,
        rating: fieldRating.value === "" ? null : Number(fieldRating.value),
        status: dialogStatus.get(),
        image
    };

    if (editingId) {
        updateGame(editingId, data);
    } else {
        addGame(data);
    }

    dialog.close();
});

/* ---------- Subir imagen ---------- */

// Imagen elegida en la ventana (se guarda al pulsar Añadir / Guardar)
let uploadImage = "";

function setUploadImage(src) {
    uploadImage = src;
    uploadPreview.hidden = !src;
    uploadPreview.src = src || "";
    uploadBox.classList.toggle("has-image", Boolean(src));
    uploadRemove.hidden = !src;
}

// Recorta la imagen al centro en 16:9 y la reduce para que ocupe poco
function resizeImage(file) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement("canvas");
            canvas.width = UPLOAD_WIDTH;
            canvas.height = UPLOAD_HEIGHT;

            const scale = Math.max(UPLOAD_WIDTH / img.width, UPLOAD_HEIGHT / img.height);
            const width = img.width * scale;
            const height = img.height * scale;
            canvas.getContext("2d").drawImage(img, (UPLOAD_WIDTH - width) / 2, (UPLOAD_HEIGHT - height) / 2, width, height);

            URL.revokeObjectURL(img.src);
            resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = reject;
        img.src = URL.createObjectURL(file);
    });
}

async function handleImageFile(file) {
    if (!file || !file.type.startsWith("image/")) return;

    try {
        setUploadImage(await resizeImage(file));
    } catch (error) {
        alert("No se pudo leer esa imagen. Prueba con un JPG o PNG.");
    }
}

fieldImage.addEventListener("change", () => {
    handleImageFile(fieldImage.files[0]);
    fieldImage.value = "";
});

uploadRemove.addEventListener("click", () => setUploadImage(""));

// Arrastrar y soltar una imagen sobre la zona de subida
uploadBox.addEventListener("dragover", event => {
    event.preventDefault();
    uploadBox.classList.add("is-dragging");
});

uploadBox.addEventListener("dragleave", () => uploadBox.classList.remove("is-dragging"));

uploadBox.addEventListener("drop", event => {
    event.preventDefault();
    uploadBox.classList.remove("is-dragging");
    handleImageFile(event.dataTransfer.files[0]);
});

document.querySelectorAll("[data-close-dialog]").forEach(button => {
    button.addEventListener("click", () => dialog.close());
});

// Cerrar al pulsar fuera de la ventana
dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
});

document.querySelectorAll("[data-open-add]").forEach(button => {
    button.addEventListener("click", () => openDialog());
});


/* =================================
   9. EVENTOS DE LOS FILTROS
================================= */

statusSelect.addEventListener("change", () => {
    filters.status = statusSelect.value;
    render();
});

platformSelect.addEventListener("change", () => {
    filters.platform = platformSelect.value;
    render();
});

searchInput.addEventListener("input", () => {
    filters.query = searchInput.value;
    render();
});


/* =================================
   10. PANEL LATERAL DEL JUEGO
================================= */

const panel = document.getElementById("game-panel");
const panelBackdrop = document.getElementById("panel-backdrop");
const panelForm = document.getElementById("panel-form");
const panelMedia = document.getElementById("panel-media");
const panelImage = document.getElementById("panel-image");
const panelPlaceholder = document.getElementById("panel-placeholder");
const panelFile = document.getElementById("panel-file");
const panelUploadText = document.getElementById("panel-upload-text");
const panelTitle = document.getElementById("panel-title");
const panelPlatform = document.getElementById("panel-platform");
const panelStatusDesc = document.getElementById("panel-status-desc");
const panelStatus = buildStatusControl(document.getElementById("panel-status"), key => {
    draft.status = key;
    panelStatusDesc.textContent = STATUSES[key].desc;
});
const panelDelete = document.getElementById("panel-delete");

const ratingBox = document.getElementById("rating");
const ratingValue = document.getElementById("rating-value");
const ratingNumber = document.getElementById("rating-number");
const ratingSuffix = document.getElementById("rating-suffix");
const ratingEditText = document.getElementById("rating-edit-text");
const ratingEditIcon = document.getElementById("rating-edit-icon");

const PENCIL_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
const CANCEL_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const ratingSegments = document.getElementById("rating-segments");

// Juego abierto en el panel y copia con los cambios sin guardar
let panelGameId = null;
let draft = null;
let ratingPreview = null;   // nota bajo el ratón (vista previa)
let lastFocused = null;

// Crea los 10 segmentos de la barra una sola vez
for (let i = 1; i <= 10; i++) {
    const segment = document.createElement("button");
    segment.type = "button";
    segment.className = "rating-segment";
    segment.setAttribute("role", "radio");
    segment.setAttribute("aria-label", `Nota ${i}`);
    segment.dataset.value = i;

    segment.addEventListener("mouseenter", () => previewRating(i));
    segment.addEventListener("focus", () => previewRating(i));
    segment.addEventListener("click", () => pickRating(i));
    segment.addEventListener("keydown", event => {
        const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const next = Math.min(10, Math.max(1, i + step));
        ratingSegments.children[next - 1].focus();
    });

    ratingSegments.appendChild(segment);
}

function renderPanelImage() {
    const hasImage = Boolean(draft.image);
    panelImage.hidden = !hasImage;
    panelImage.src = hasImage ? draft.image : "";
    panelPlaceholder.hidden = hasImage;
    panelPlaceholder.textContent = (draft.title || "?").charAt(0).toUpperCase();
    panelMedia.style.setProperty("--tint", tintFor(draft.title || "?"));
    panelUploadText.textContent = hasImage ? "Cambiar imagen" : "Subir imagen";
}

function renderRating() {
    const shown = ratingPreview ?? draft.rating;
    const isPreview = ratingPreview !== null;

    ratingNumber.textContent = shown === null ? "Sin nota" : shown;
    ratingNumber.classList.toggle("is-empty", shown === null);
    ratingSuffix.hidden = shown === null;
    ratingValue.classList.toggle("is-preview", isPreview);
    // Cerrada: "Cambiar" (o "Puntuar") con un lápiz. Abierta: "Cancelar" con una X
    const isOpen = ratingBox.classList.contains("is-open");
    ratingEditText.textContent = isOpen ? "Cancelar" : (draft.rating === null ? "Puntuar" : "Cambiar");
    ratingEditIcon.innerHTML = isOpen ? CANCEL_ICON : PENCIL_ICON;

    [...ratingSegments.children].forEach((segment, index) => {
        const value = index + 1;
        segment.classList.toggle("is-filled", shown !== null && value <= shown);
        segment.classList.toggle("is-preview", isPreview);
        segment.classList.toggle("is-hovered", value === ratingPreview);
        segment.setAttribute("aria-checked", String(value === draft.rating));
        // Solo un segmento entra en el orden de tabulación
        segment.tabIndex = value === (draft.rating ?? 1) ? 0 : -1;
    });
}

function setRatingOpen(open) {
    ratingBox.classList.toggle("is-open", open);
    ratingValue.setAttribute("aria-expanded", String(open));
    if (!open) ratingPreview = null;
    renderRating();
}

function previewRating(value) {
    ratingPreview = value;
    renderRating();
}

function pickRating(value) {
    draft.rating = value;
    setRatingOpen(false);
    ratingValue.classList.remove("is-bumped");
    void ratingValue.offsetWidth;   // reinicia la animación
    ratingValue.classList.add("is-bumped");
}

function openPanel(id) {
    const game = findGame(id);
    if (!game) return;

    closeMenus();
    lastFocused = document.activeElement;
    panelGameId = id;
    draft = { ...game };

    panelForm.reset();
    panelTitle.value = draft.title;
    panelStatus.set(draft.status);
    panelStatusDesc.textContent = STATUSES[draft.status].desc;

    panelPlatform.innerHTML = "";
    PLATFORMS.forEach(p => panelPlatform.add(new Option(p, p)));
    if (draft.platform && !PLATFORMS.includes(draft.platform)) {
        panelPlatform.add(new Option(draft.platform, draft.platform));
    }
    panelPlatform.value = draft.platform || PLATFORMS[0];

    renderPanelImage();
    setRatingOpen(false);

    // El resto de la página queda inactiva mientras el panel está abierto
    document.querySelector(".topbar").inert = true;
    document.querySelector("main").inert = true;
    document.body.classList.add("panel-open");
    panel.setAttribute("aria-hidden", "false");
    panel.classList.add("is-open");
    panelBackdrop.classList.add("is-open");

    document.querySelectorAll(".card.is-selected").forEach(c => c.classList.remove("is-selected"));
    document.querySelector(`.card[data-id="${id}"]`)?.classList.add("is-selected");

    panel.querySelector(".panel-close").focus({ preventScroll: true });
}

function closePanel() {
    panelGameId = null;
    document.querySelector(".topbar").inert = false;
    document.querySelector("main").inert = false;
    document.body.classList.remove("panel-open");
    panel.setAttribute("aria-hidden", "true");
    panel.classList.remove("is-open");
    panelBackdrop.classList.remove("is-open");
    document.querySelectorAll(".card.is-selected").forEach(c => c.classList.remove("is-selected"));

    if (lastFocused && document.contains(lastFocused)) lastFocused.focus({ preventScroll: true });
}

// La barra aparece al pasar el ratón por la nota o al pulsarla
// La barra se abre al pulsar la nota; volver a pulsarla ("Cancelar") la cierra
// sin cambiar la nota
ratingValue.addEventListener("click", event => {
    const open = !ratingBox.classList.contains("is-open");
    setRatingOpen(open);
    // Con teclado, el foco pasa directamente a la barra
    if (open && event.detail === 0) {
        ratingSegments.querySelector("[tabindex='0']").focus();
    }
});
ratingSegments.addEventListener("mouseleave", () => {
    ratingPreview = null;
    renderRating();
});
ratingBox.addEventListener("focusout", event => {
    if (!ratingBox.contains(event.relatedTarget)) setRatingOpen(false);
});

panelTitle.addEventListener("input", () => {
    draft.title = panelTitle.value;
    if (!draft.image) renderPanelImage();
});

panelPlatform.addEventListener("change", () => {
    draft.platform = panelPlatform.value;
});


panelFile.addEventListener("change", async () => {
    const file = panelFile.files[0];
    panelFile.value = "";
    if (!file || !file.type.startsWith("image/")) return;

    try {
        draft.image = await resizeImage(file);
        renderPanelImage();
    } catch (error) {
        alert("No se pudo leer esa imagen. Prueba con un JPG o PNG.");
    }
});

// También se puede soltar una imagen sobre la cabecera del panel
panelMedia.addEventListener("dragover", event => {
    event.preventDefault();
    panelMedia.classList.add("is-dragging");
});

panelMedia.addEventListener("dragleave", () => panelMedia.classList.remove("is-dragging"));

panelMedia.addEventListener("drop", async event => {
    event.preventDefault();
    panelMedia.classList.remove("is-dragging");
    const file = event.dataTransfer.files[0];
    if (!file || !file.type.startsWith("image/")) return;
    draft.image = await resizeImage(file);
    renderPanelImage();
});

panelForm.addEventListener("submit", event => {
    event.preventDefault();

    const id = panelGameId;
    const title = draft.title.trim();
    if (!title) {
        panelTitle.focus();
        return;
    }

    closePanel();
    updateGame(id, { ...draft, title });
});

panelDelete.addEventListener("click", () => {
    const id = panelGameId;
    if (deleteGame(id)) {
        lastFocused = null;
        closePanel();
    }
});

document.querySelectorAll("[data-close-panel]").forEach(element => {
    element.addEventListener("click", closePanel);
});


/* =================================
   11. INICIAR APLICACIÓN
================================= */

fillDialogOptions();
render();
