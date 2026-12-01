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

// Imágenes de Steam para los juegos de ejemplo.
// "focus" indica qué parte de la imagen se ve dentro de la card,
// "zoom" y "origin" permiten acercarla para dejar fuera el logo.
const STEAM_HERO = id => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${id}/library_hero.jpg`;

// Juegos de ejemplo para la primera vez que se abre la app
const DEFAULT_GAMES = [
    { id: 1, title: "Death Stranding", platform: "PlayStation 4", played: true, rating: 9, image: STEAM_HERO(1190460), focus: "53% 50%" },
    { id: 2, title: "The Last of Us", platform: "PlayStation 3", played: true, rating: 10, image: STEAM_HERO(1888930), focus: "45% 50%" },
    { id: 3, title: "Metal Gear Solid", platform: "PlayStation", played: false, rating: null, image: STEAM_HERO(2131630), focus: "88% 50%", zoom: 1.24, origin: "100% 100%" }
];

// Cada juego tiene esta forma:
// { id, title, platform, played, rating (1-10 | null), image (URL | ""), focus? }
let games = loadGames();

// Filtros activos
const filters = {
    status: "all",     // "all" | "played" | "pending"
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

// Los juegos guardados con la versión anterior no tenían plataforma ni imagen
function upgradeGame(game) {
    const example = DEFAULT_GAMES.find(d => d.id === game.id && d.title === game.title);

    return {
        platform: example ? example.platform : "",
        image: example ? example.image : "",
        focus: example ? example.focus : undefined,
        zoom: example ? example.zoom : undefined,
        origin: example ? example.origin : undefined,
        ...game
    };
}

function saveGames() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
}


/* =================================
   3. LOCALIZAR ELEMENTOS HTML
================================= */

const grid = document.getElementById("game-grid");
const emptyMessage = document.getElementById("empty");
const statsList = document.getElementById("stats");
const insightsList = document.getElementById("insights");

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
const fieldPlayed = document.getElementById("field-played");

const appMenuButton = document.getElementById("app-menu-button");
const appMenu = document.getElementById("app-menu");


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

function togglePlayed(id) {
    const game = findGame(id);
    updateGame(id, { played: !game.played });
}

function deleteGame(id) {
    const game = findGame(id);

    if (!confirm(`¿Eliminar "${game.title}" de tu colección?`)) {
        return;
    }

    games = games.filter(g => g.id !== id);
    saveGames();
    render();
}


/* =================================
   5. FILTRAR
================================= */

function getVisibleGames() {
    const query = filters.query.trim().toLowerCase();

    return games
        .filter(g => filters.status === "all" || (filters.status === "played" ? g.played : !g.played))
        .filter(g => filters.platform === "all" || g.platform === filters.platform)
        .filter(g => !query || g.title.toLowerCase().includes(query));
}


/* =================================
   6. PINTAR LA INTERFAZ
================================= */

const STAR_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>';
const CLOCK_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const DOTS_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
const PLUS_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

// Color de fondo suave para juegos sin imagen, siempre el mismo para cada título
function tintFor(title) {
    let hash = 0;
    for (const char of title) hash = (hash * 31 + char.charCodeAt(0)) % 360;
    return `hsl(${hash} 40% 90%)`;
}

function formatAverage(value) {
    return value.toFixed(1).replace(".", ",");
}

function renderStats() {
    const played = games.filter(g => g.played).length;
    const rated = games.filter(g => g.rating !== null);
    const average = rated.length
        ? formatAverage(rated.reduce((sum, g) => sum + g.rating, 0) / rated.length)
        : "—";

    const items = [
        ["Juegos", games.length],
        ["Jugados", played],
        ["Pendientes", games.length - played],
        ["Nota media", average]
    ];

    statsList.innerHTML = "";
    items.forEach(([label, value]) => {
        const wrapper = document.createElement("div");
        wrapper.className = "stat";

        const dt = document.createElement("dt");
        dt.textContent = label;
        const dd = document.createElement("dd");
        dd.textContent = value;

        wrapper.append(dt, dd);
        statsList.appendChild(wrapper);
    });
}

function renderInsights() {
    const rated = games.filter(g => g.rating !== null);
    const pending = games.filter(g => !g.played);

    let bestText = "Aún no has puntuado ningún juego";
    if (rated.length) {
        const best = rated.reduce((a, b) => (b.rating > a.rating ? b : a));
        bestText = `${best.title} es tu mejor valorado, con un ${best.rating}`;
    }

    let pendingText = "No tienes juegos pendientes";
    if (pending.length === 1) pendingText = `${pending[0].title} es tu único juego pendiente`;
    if (pending.length > 1) pendingText = `Tienes ${pending.length} juegos pendientes`;

    insightsList.innerHTML = "";
    [
        { icon: STAR_ICON, className: "is-gold", text: bestText },
        { icon: CLOCK_ICON, className: "is-accent", text: pendingText }
    ].forEach(item => {
        const li = document.createElement("li");
        li.className = "insight";

        const icon = document.createElement("span");
        icon.className = `insight-icon ${item.className}`;
        icon.innerHTML = item.icon;

        const text = document.createElement("span");
        text.textContent = item.text;

        li.append(icon, text);
        insightsList.appendChild(li);
    });
}

function renderFilterOptions() {
    const played = games.filter(g => g.played).length;

    statusSelect.innerHTML = "";
    statusSelect.add(new Option(`Todos (${games.length})`, "all"));
    statusSelect.add(new Option(`Jugados (${played})`, "played"));
    statusSelect.add(new Option(`Pendientes (${games.length - played})`, "pending"));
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
        if (game.focus) img.style.objectPosition = game.focus;
        if (game.zoom) img.style.setProperty("--zoom", game.zoom);
        if (game.origin) img.style.transformOrigin = game.origin;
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

    const actions = [
        { label: "Editar", run: () => openDialog(game.id) },
        { label: game.played ? "Marcar como pendiente" : "Marcar como jugado", run: () => togglePlayed(game.id) },
        { label: "Eliminar", run: () => deleteGame(game.id), danger: true }
    ];

    actions.forEach(action => {
        const item = document.createElement("button");
        item.type = "button";
        item.setAttribute("role", "menuitem");
        item.textContent = action.label;
        if (action.danger) item.className = "danger";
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
    const status = game.played ? "jugado" : "pendiente";
    detail.textContent = game.rating === null ? `(${status})` : `/10 (${status})`;

    rating.append(score, detail);
    body.append(title, platform, rating);
    card.append(media, createCardMenu(game), body);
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
    renderInsights();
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
    document.querySelectorAll("[aria-expanded='true']").forEach(button => {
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
    if (event.key === "Escape") closeMenus();
});

appMenuButton.addEventListener("click", event => {
    event.stopPropagation();
    toggleMenu(appMenuButton, appMenu);
});

appMenu.addEventListener("click", event => {
    const action = event.target.dataset.appAction;
    if (!action) return;
    closeMenus();

    if (action === "export") {
        const blob = new Blob([JSON.stringify(games, null, 2)], { type: "application/json" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "gamelog.json";
        link.click();
        URL.revokeObjectURL(link.href);
    }

    if (action === "clear" && confirm("¿Borrar todos los juegos de tu colección?")) {
        games = [];
        saveGames();
        render();
    }
});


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
    fieldImage.value = game ? game.image : "";
    fieldPlayed.checked = game ? game.played : false;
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

    const image = fieldImage.value.trim();
    const data = {
        title,
        platform: fieldPlatform.value,
        rating: fieldRating.value === "" ? null : Number(fieldRating.value),
        played: fieldPlayed.checked,
        image
    };

    if (editingId) {
        const previous = findGame(editingId);
        // Si cambia la imagen, el encuadre anterior ya no sirve
        if (previous.image !== image) {
            data.focus = undefined;
            data.zoom = undefined;
            data.origin = undefined;
        }
        updateGame(editingId, data);
    } else {
        addGame(data);
    }

    dialog.close();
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
   10. INICIAR APLICACIÓN
================================= */

fillDialogOptions();
render();
