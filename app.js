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
    { id: 1, title: "Death Stranding", platform: "PlayStation 4", genres: ["Aventura"], status: "finished", rating: 9, image: "images/death-stranding.jpg" },
    { id: 2, title: "The Last of Us", platform: "PlayStation 3", genres: ["Acción"], status: "finished", rating: 10, image: "images/the-last-of-us.jpg" },
    { id: 3, title: "Metal Gear Solid", platform: "PlayStation", genres: ["Sigilo"], status: "pending", rating: null, image: "images/metal-gear-solid.jpg" }
];

// Géneros disponibles; cada juego puede tener hasta MAX_GENRES
const GENRES = ["Acción", "Aventura", "Rol", "Shooter", "Sigilo", "Plataformas", "Estrategia", "Deportes", "Carreras", "Lucha", "Puzle", "Terror", "Simulación"];
const MAX_GENRES = 3;

// Texto del género en el listado: el género si hay uno, "N géneros" si hay varios
function genreLabel(genres = []) {
    if (genres.length === 0) return "—";
    if (genres.length === 1) return genres[0];
    return `${genres.length} géneros`;
}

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
//   genres: hasta 3 de GENRES,
//   image: ruta de images/ | imagen subida (data URL) | "",
//   notes: [{ id, date (ISO), text }] — las más recientes primero }
let games = loadGames();

// Preferencias que se recuerdan en el navegador
const VIEW_KEY = "gamelog.view";
const TAB_KEY = "gamelog.tab";

function readPref(key, allowed, fallback) {
    try {
        const value = localStorage.getItem(key);
        return allowed.includes(value) ? value : fallback;
    } catch (error) {
        return fallback;
    }
}

function writePref(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (error) {
        // Sin almacenamiento: la preferencia solo dura esta visita
    }
}

// Vista de la colección: "list" | "cards"
let view = readPref(VIEW_KEY, ["list", "cards"], "list");

// Pestaña y filtros activos
const filters = {
    tab: readPref(TAB_KEY, ["pending", "played"], "played"),  // Pendientes / Jugados
    platform: "all",    // "all" | nombre de plataforma
    genre: "all",       // "all" | un género
    minRating: 0,       // 0 = cualquiera; 7, 8 o 9 = esa nota o más
    status: "all",      // solo en Jugados: "all" | "playing" | "finished" | "dropped"
    query: ""
};

const RATING_FILTERS = [0, 7, 8, 9];
// En Jugados se filtra entre terminados y a medias; "Jugando" se ve siempre aparte
const PLAYED_STATUSES = ["finished", "dropped"];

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
        genres: example ? [...example.genres] : [],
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

const collection = document.getElementById("collection");
const emptyMessage = document.getElementById("empty");

const tabButtons = document.querySelectorAll("[data-tab]");
const countPending = document.getElementById("count-pending");
const countPlayed = document.getElementById("count-played");

const filtersButton = document.getElementById("filters-button");
const filtersPopover = document.getElementById("filters");
const filtersCount = document.getElementById("filters-count");
const platformSelect = document.getElementById("filter-platform");
const ratingChips = document.getElementById("filter-rating");
const genreChips = document.getElementById("filter-genre");
const genreFilterField = document.getElementById("filter-genre-field");
const statusChips = document.getElementById("filter-status");
const statusFilterField = document.getElementById("filter-status-field");
const filtersClear = document.getElementById("filters-clear");
const filtersDone = document.getElementById("filters-done");

const viewButtons = document.querySelectorAll("[data-view]");

const searchBox = document.getElementById("search-box");
const searchToggle = document.getElementById("search-toggle");
const searchInput = document.getElementById("search");
const searchClose = document.getElementById("search-close");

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

// Pestaña a la que pertenece un juego ("Jugando" se muestra en las dos)
function isPlayed(game) {
    return game.status === "finished" || game.status === "dropped";
}

function activeFilterCount() {
    return (filters.platform !== "all" ? 1 : 0)
        + (filters.genre !== "all" ? 1 : 0)
        + (filters.minRating ? 1 : 0)
        + (filters.tab === "played" && filters.status !== "all" ? 1 : 0);
}

function passesFilters(game) {
    const query = filters.query.trim().toLowerCase();
    return (filters.platform === "all" || game.platform === filters.platform)
        && (filters.genre === "all" || (game.genres || []).includes(filters.genre))
        && (!filters.minRating || (game.rating !== null && game.rating >= filters.minRating))
        && (!query || game.title.toLowerCase().includes(query));
}

// Lo que estás jugando: visible en las dos pestañas
function getPlayingGames() {
    return games.filter(g => g.status === "playing" && passesFilters(g));
}

// Juegos de la pestaña actual (sin los de "Jugando") que pasan los filtros
function getVisibleGames() {
    return games
        .filter(g => (filters.tab === "played" ? isPlayed(g) : g.status === "pending"))
        .filter(g => filters.tab !== "played" || filters.status === "all" || g.status === filters.status)
        .filter(passesFilters);
}


/* =================================
   6. PINTAR LA INTERFAZ
================================= */

const STAR_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>';
const DOTS_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';

// Color de fondo suave para juegos sin imagen, siempre el mismo para cada título
function tintFor(title) {
    let hash = 0;
    for (const char of title) hash = (hash * 31 + char.charCodeAt(0)) % 360;
    return `hsl(${hash} 40% 90%)`;
}

function countStatus(key) {
    return games.filter(g => g.status === key).length;
}

// Pestañas, filtros, vista y contadores
function renderControls() {
    countPending.textContent = countStatus("pending");
    countPlayed.textContent = countStatus("finished") + countStatus("dropped");

    tabButtons.forEach(button => {
        const on = button.dataset.tab === filters.tab;
        button.classList.toggle("is-selected", on);
        button.setAttribute("aria-selected", String(on));
    });

    viewButtons.forEach(button => {
        const on = button.dataset.view === view;
        button.classList.toggle("is-selected", on);
        button.setAttribute("aria-checked", String(on));
    });

    // Solo las plataformas que hay en la colección
    const platforms = [...new Set(games.map(g => g.platform).filter(Boolean))].sort();
    if (filters.platform !== "all" && !platforms.includes(filters.platform)) {
        filters.platform = "all";
    }
    platformSelect.innerHTML = "";
    platformSelect.add(new Option("Todas", "all"));
    platforms.forEach(p => platformSelect.add(new Option(p, p)));
    platformSelect.value = filters.platform;

    // Solo los géneros que hay en la colección
    const usedGenres = GENRES.filter(g => games.some(game => (game.genres || []).includes(g)));
    if (filters.genre !== "all" && !usedGenres.includes(filters.genre)) {
        filters.genre = "all";
    }
    genreFilterField.hidden = usedGenres.length === 0;
    renderChips(genreChips, ["all", ...usedGenres].map(g => ({
        label: g === "all" ? "Todos" : g,
        on: filters.genre === g,
        pick: () => { filters.genre = g; render(); }
    })));

    renderChips(ratingChips, RATING_FILTERS.map(r => ({
        label: r === 0 ? "Cualquiera" : `${r} o más`,
        on: filters.minRating === r,
        pick: () => { filters.minRating = r; render(); }
    })));

    statusFilterField.hidden = filters.tab !== "played";
    renderChips(statusChips, ["all", ...PLAYED_STATUSES].map(key => ({
        label: key === "all" ? "Todos" : STATUSES[key].plural,
        on: filters.status === key,
        pick: () => { filters.status = key; render(); }
    })));

    const active = activeFilterCount();
    filtersCount.hidden = active === 0;
    filtersCount.textContent = active;
    filtersButton.classList.toggle("is-active", active > 0);

    const visible = getVisibleGames().length + getPlayingGames().length;
    filtersDone.textContent = `Ver ${visible} ${visible === 1 ? "juego" : "juegos"}`;
}

function renderChips(container, chips) {
    container.innerHTML = "";
    chips.forEach(chip => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "chip";
        button.textContent = chip.label;
        button.classList.toggle("is-selected", chip.on);
        button.setAttribute("aria-pressed", String(chip.on));
        button.addEventListener("click", chip.pick);
        container.appendChild(button);
    });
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
    card.className = "card game-item";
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

// Fila del modo lista
function createRow(game, index) {
    const row = document.createElement("article");
    row.className = "row game-item";
    row.style.setProperty("--i", index);
    row.dataset.id = game.id;

    const media = createMedia(game);
    media.className = "row-media";

    const info = document.createElement("div");
    info.className = "row-info";
    const title = document.createElement("h3");
    title.className = "row-title";
    title.textContent = game.title;
    title.title = game.title;
    const platform = document.createElement("p");
    platform.className = "row-platform";
    platform.textContent = game.platform || "Sin plataforma";
    info.append(title, platform);

    const rating = document.createElement("div");
    rating.className = "card-rating row-rating";
    rating.innerHTML = STAR_ICON;
    const score = document.createElement("span");
    score.className = "score";
    score.textContent = game.rating === null ? "Sin nota" : game.rating;
    const detail = document.createElement("span");
    detail.className = "detail";
    detail.textContent = game.rating === null ? "" : "/10";
    rating.append(score, detail);

    // Género: solo en el modo lista
    const genres = game.genres || [];
    const genre = document.createElement("span");
    genre.className = "row-genre" + (genres.length === 0 ? " is-empty" : "");
    genre.textContent = genreLabel(genres);
    if (genres.length > 1) genre.title = genres.join(", ");

    const chip = document.createElement("span");
    chip.className = `status-chip row-status is-${game.status}`;
    chip.innerHTML = statusIcon(game.status, 15);
    chip.append(STATUSES[game.status].label);

    // Botón invisible que cubre la fila: al pulsarla se abre el panel
    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.className = "card-open";
    openButton.setAttribute("aria-label", `Ver detalles de ${game.title}`);
    openButton.addEventListener("click", () => openPanel(game.id));

    const menu = createCardMenu(game);
    menu.classList.add("row-menu");

    if (game.id === panelGameId) row.classList.add("is-selected");
    row.append(media, info, genre, rating, chip, openButton, menu);
    return row;
}

// Un grupo de juegos (con título opcional) en modo lista o cards
function createGroup({ title, icon, tone, items, hint }, updatedId) {
    const section = document.createElement("section");
    section.className = "group";

    if (title) {
        section.setAttribute("aria-label", title);
        const heading = document.createElement("h2");
        heading.className = "group-title" + (tone ? ` is-${tone}` : "");
        if (icon) heading.innerHTML = statusIcon(icon, 18);
        heading.append(title);
        section.appendChild(heading);
    }

    if (hint && items.length === 0) {
        const note = document.createElement("p");
        note.className = "group-hint";
        note.innerHTML = "Nada en curso. Abre un juego y márcalo como <strong>Jugando</strong> para tenerlo siempre aquí arriba.";
        section.appendChild(note);
        return section;
    }

    const container = document.createElement("div");
    if (view === "cards") {
        container.className = "grid";
        items.forEach((game, index) => container.appendChild(markUpdated(createCard(game, index), game, updatedId)));
    } else {
        container.className = "list";
        const head = document.createElement("div");
        head.className = "list-head";
        head.setAttribute("aria-hidden", "true");
        head.innerHTML = "<span></span><span>Juego</span><span>Género</span><span>Nota</span><span>Estado</span><span></span>";
        container.appendChild(head);
        items.forEach((game, index) => container.appendChild(markUpdated(createRow(game, index), game, updatedId)));
    }
    section.appendChild(container);
    return section;
}

function markUpdated(element, game, updatedId) {
    if (game.id === updatedId) {
        element.classList.add("is-updated");
        element.style.animation = "none";
    }
    return element;
}

// updatedId: juego recién modificado, para animar su nota
function render(updatedId = null) {
    renderControls();

    const visible = getVisibleGames();
    const playing = getPlayingGames();
    const narrowed = filters.query.trim() !== "" || activeFilterCount() > 0;
    const groups = [];

    // "Jugando ahora" va siempre primero, en Pendientes y en Jugados
    if (playing.length || !narrowed) {
        groups.push({ title: "Jugando ahora", icon: "playing", tone: "playing", items: playing, hint: true });
    }
    if (visible.length) {
        groups.push({ title: filters.tab === "played" ? "Terminados y a medias" : "Pendientes", items: visible });
    }

    collection.innerHTML = "";
    groups.forEach(group => collection.appendChild(createGroup(group, updatedId)));

    // Mensaje cuando la pestaña no tiene juegos (además de "Jugando ahora")
    emptyMessage.hidden = visible.length > 0;
    if (narrowed) {
        emptyMessage.textContent = "No hay juegos que coincidan.";
    } else {
        emptyMessage.textContent = filters.tab === "pending" ? "No tienes juegos pendientes." : "Aún no has terminado ni dejado a medias ningún juego.";
    }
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
    setFiltersOpen(false);
});

document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    closeMenus();
    if (!filtersPopover.hidden) {
        setFiltersOpen(false);
        filtersButton.focus();
        return;
    }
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
    const select = document.createElement("select");
    select.className = "control";
    if (container.dataset.labelledby) {
        select.setAttribute("aria-labelledby", container.dataset.labelledby);
    } else {
        select.setAttribute("aria-label", container.dataset.label);
    }
    STATUS_ORDER.forEach(key => select.add(new Option(STATUSES[key].label, key)));

    // Icono del estado elegido, a la izquierda, con su color
    const icon = document.createElement("span");
    icon.className = "status-select-icon";

    container.append(icon, select);
    container.insertAdjacentHTML("beforeend", '<svg class="select-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>');

    function set(key) {
        select.value = key;
        icon.innerHTML = statusIcon(key, 18);
        container.className = `select-pill status-select is-${key}`;
    }

    select.addEventListener("change", () => {
        set(select.value);
        onChange?.(select.value);
    });

    set("pending");
    return { set, get: () => select.value };
}

dialogStatus = buildStatusControl(fieldStatus, () => updateDialogRating());

// La nota solo se muestra si el juego no está pendiente
function updateDialogRating() {
    fieldRating.closest(".field").hidden = dialogStatus.get() === "pending";
}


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
    updateDialogRating();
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
        // Un juego pendiente todavía no se puede puntuar
        rating: dialogStatus.get() === "pending" || fieldRating.value === "" ? null : Number(fieldRating.value),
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
   9. PESTAÑAS, FILTROS, VISTA Y BUSCADOR
================================= */

tabButtons.forEach(button => {
    button.addEventListener("click", () => {
        filters.tab = button.dataset.tab;
        filters.status = "all";
        writePref(TAB_KEY, filters.tab);
        render();
    });
});

viewButtons.forEach(button => {
    button.addEventListener("click", () => {
        view = button.dataset.view;
        writePref(VIEW_KEY, view);
        render();
    });
});

function setFiltersOpen(open) {
    filtersPopover.hidden = !open;
    filtersButton.setAttribute("aria-expanded", String(open));
    filtersButton.classList.toggle("is-open", open);
}

filtersButton.addEventListener("click", event => {
    event.stopPropagation();
    closeMenus();
    setFiltersOpen(filtersPopover.hidden);
});

filtersPopover.addEventListener("click", event => event.stopPropagation());

platformSelect.addEventListener("change", () => {
    filters.platform = platformSelect.value;
    render();
});

filtersClear.addEventListener("click", () => {
    filters.platform = "all";
    filters.genre = "all";
    filters.minRating = 0;
    filters.status = "all";
    render();
});

filtersDone.addEventListener("click", () => {
    setFiltersOpen(false);
    filtersButton.focus();
});

// El buscador se despliega desde el icono
function setSearchOpen(open) {
    searchBox.classList.toggle("is-open", open);
    searchToggle.setAttribute("aria-expanded", String(open));
    searchInput.tabIndex = open ? 0 : -1;
    if (open) searchInput.focus();
}

function setQuery(value) {
    searchInput.value = value;
    filters.query = value;
    searchClose.hidden = value === "";
    render();
}

searchToggle.addEventListener("click", () => setSearchOpen(true));

// La X solo borra lo escrito; el buscador sigue abierto
searchClose.addEventListener("click", () => {
    setQuery("");
    searchInput.focus();
});

searchInput.addEventListener("input", () => setQuery(searchInput.value));

// Escape borra y cierra
searchInput.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        event.stopPropagation();
        setQuery("");
        setSearchOpen(false);
        searchToggle.focus();
    }
});

// Al pulsar fuera se cierra, salvo que haya una búsqueda escrita
document.addEventListener("pointerdown", event => {
    if (searchBox.classList.contains("is-open") && !searchBox.contains(event.target) && !filters.query) {
        setSearchOpen(false);
    }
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
const panelGenres = document.getElementById("panel-genres");
const panelGenreHint = document.getElementById("panel-genre-hint");
const panelPendingHint = document.getElementById("panel-pending-hint");
const panelRated = document.getElementById("panel-rated");
const panelStatus = buildStatusControl(document.getElementById("panel-status"), key => {
    draft.status = key;
    updatePanelRated(true);
});

const notesCount = document.getElementById("notes-count");
const notesEmpty = document.getElementById("notes-empty");
const notesList = document.getElementById("notes-list");
const noteCompose = document.getElementById("note-compose");
const noteInput = document.getElementById("note-input");
const noteAdd = document.getElementById("note-add");

const NOTE_DATE = new Intl.DateTimeFormat("es-ES", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
});
const CALENDAR_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
const TRASH_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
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
    draft.notes = [...(game.notes || [])];
    draft.genres = [...(game.genres || [])];
    renderPanelGenres();
    panelStatus.set(draft.status);
    updatePanelRated(false);
    resetNoteCompose();
    renderNotes();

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

    document.querySelectorAll(".game-item.is-selected").forEach(c => c.classList.remove("is-selected"));
    document.querySelector(`.game-item[data-id="${id}"]`)?.classList.add("is-selected");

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
    document.querySelectorAll(".game-item.is-selected").forEach(c => c.classList.remove("is-selected"));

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

// Chips de género: se marcan y desmarcan con un toque, hasta 3
function renderPanelGenres() {
    const selected = draft.genres;
    const full = selected.length >= MAX_GENRES;
    panelGenreHint.textContent = full ? `Máximo ${MAX_GENRES}` : `Hasta ${MAX_GENRES}`;
    panelGenreHint.classList.toggle("is-full", full);

    panelGenres.innerHTML = "";
    GENRES.forEach(g => {
        const on = selected.includes(g);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "chip";
        button.textContent = g;
        button.classList.toggle("is-selected", on);
        button.setAttribute("aria-pressed", String(on));
        // Con 3 elegidos, el resto se desactiva hasta quitar alguno
        button.disabled = full && !on;
        button.addEventListener("click", () => {
            draft.genres = on ? selected.filter(x => x !== g) : [...selected, g];
            renderPanelGenres();
            panelGenres.querySelectorAll(".chip")[GENRES.indexOf(g)].focus();
        });
        panelGenres.appendChild(button);
    });
}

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

// Pendiente: solo el estado. El resto: puntuación y notas.
// (Si un juego vuelve a Pendiente, su nota y sus notas se ocultan, no se borran.)
function updatePanelRated(animate) {
    const canRate = draft.status !== "pending";
    panelRated.hidden = !canRate;
    panelPendingHint.hidden = canRate;
    const shown = canRate ? panelRated : panelPendingHint;
    shown.classList.remove("is-entering");
    if (animate) {
        void shown.offsetWidth;   // reinicia la animación
        shown.classList.add("is-entering");
    }
}

function renderNotes(newId = null) {
    const notes = draft.notes;
    notesCount.textContent = notes.length === 0 ? "" : notes.length === 1 ? "1 nota" : `${notes.length} notas`;
    notesEmpty.hidden = notes.length > 0;

    notesList.innerHTML = "";
    notes.forEach(note => {
        const item = document.createElement("li");
        item.className = "note" + (note.id === newId ? " is-new" : "");

        const head = document.createElement("div");
        head.className = "note-head";

        const date = document.createElement("time");
        date.className = "note-date";
        date.dateTime = note.date;
        date.innerHTML = CALENDAR_ICON;
        const label = NOTE_DATE.format(new Date(note.date));
        date.append(label);

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "note-delete";
        remove.setAttribute("aria-label", `Eliminar la nota del ${label}`);
        remove.innerHTML = TRASH_ICON;
        remove.addEventListener("click", () => deleteNote(note.id));

        const text = document.createElement("p");
        text.className = "note-text";
        text.textContent = note.text;

        head.append(date, remove);
        item.append(head, text);
        notesList.appendChild(item);
    });
}

// Las notas se guardan al momento, sin esperar a "Guardar"
function addNote() {
    const text = noteInput.value.trim();
    if (!text) return;

    const note = { id: Date.now(), date: new Date().toISOString(), text };
    const game = findGame(panelGameId);
    game.notes = [note, ...(game.notes || [])];
    draft.notes = [note, ...draft.notes];
    saveGames();

    noteInput.value = "";
    updateNoteCompose();
    renderNotes(note.id);
    noteInput.focus();
}

function deleteNote(id) {
    if (!confirm("¿Eliminar esta nota?")) return;

    const game = findGame(panelGameId);
    game.notes = (game.notes || []).filter(n => n.id !== id);
    draft.notes = draft.notes.filter(n => n.id !== id);
    saveGames();
    renderNotes();
}

// La caja se abre al pulsarla y el botón aparece al escribir
function updateNoteCompose() {
    const hasText = noteInput.value.trim() !== "";
    noteCompose.classList.toggle("is-open", document.activeElement === noteInput || noteInput.value !== "");
    noteCompose.classList.toggle("has-text", hasText);
    noteAdd.tabIndex = hasText ? 0 : -1;
}

function resetNoteCompose() {
    noteInput.value = "";
    noteCompose.classList.remove("is-open", "has-text");
    noteAdd.tabIndex = -1;
}

noteInput.addEventListener("focus", updateNoteCompose);
noteInput.addEventListener("input", updateNoteCompose);
noteInput.addEventListener("blur", () => setTimeout(updateNoteCompose, 0));
noteInput.addEventListener("keydown", event => {
    // Ctrl/⌘ + Enter añade la nota
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        addNote();
    }
});
noteAdd.addEventListener("click", addNote);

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
