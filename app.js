/* =================================
   1. DATOS DE LA APLICACIÓN
================================= */

// Clave con la que guardamos los juegos en el navegador (localStorage)
const STORAGE_KEY = "gamelog.games";

// Juegos de ejemplo para la primera vez que se abre la app
const DEFAULT_GAMES = [
    { id: 1, title: "Death Stranding", played: true, rating: 9 },
    { id: 2, title: "The Last of Us", played: true, rating: 10 },
    { id: 3, title: "Metal Gear Solid", played: false, rating: null }
];

// Cada juego tiene esta forma:
// { id: number, title: string, played: boolean, rating: number (1-10) | null }
let games = loadGames();

// Filtro activo: "all" | "played" | "pending"
let currentFilter = "all";


/* =================================
   2. GUARDAR Y CARGAR (localStorage)
================================= */

function loadGames() {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) {
        return DEFAULT_GAMES;
    }

    try {
        return JSON.parse(saved);
    } catch (error) {
        console.error("No se pudieron leer los juegos guardados:", error);
        return DEFAULT_GAMES;
    }
}

function saveGames() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
}


/* =================================
   3. LOCALIZAR ELEMENTOS HTML
================================= */

const gameList = document.getElementById("game-list");
const gameForm = document.getElementById("game-form");
const titleInput = document.getElementById("game-title");
const stats = document.getElementById("stats");
const filterButtons = document.querySelectorAll("[data-filter]");


/* =================================
   4. ACCIONES SOBRE LOS JUEGOS
================================= */

function addGame(title) {
    const newGame = {
        id: Date.now(),
        title: title,
        played: false,
        rating: null
    };

    games.push(newGame);
    saveGames();
    renderGames();
}

function togglePlayed(id) {
    const game = games.find(g => g.id === id);
    game.played = !game.played;

    saveGames();
    renderGames();
}

function setRating(id, rating) {
    const game = games.find(g => g.id === id);
    game.rating = rating;

    saveGames();
    renderGames();
}

function deleteGame(id) {
    const game = games.find(g => g.id === id);

    if (!confirm(`¿Eliminar "${game.title}" de tu colección?`)) {
        return;
    }

    games = games.filter(g => g.id !== id);
    saveGames();
    renderGames();
}


/* =================================
   5. MOSTRAR LOS VIDEOJUEGOS
================================= */

function getVisibleGames() {
    if (currentFilter === "played") return games.filter(g => g.played);
    if (currentFilter === "pending") return games.filter(g => !g.played);
    return games;
}

function createRatingSelect(game) {
    const select = document.createElement("select");
    select.className = "rating";
    select.setAttribute("aria-label", `Puntuación de ${game.title}`);

    // Opción "sin puntuar" + del 1 al 10
    select.add(new Option("—", ""));
    for (let i = 1; i <= 10; i++) {
        select.add(new Option(i, i));
    }

    select.value = game.rating ?? "";

    select.addEventListener("change", function () {
        const value = select.value === "" ? null : Number(select.value);
        setRating(game.id, value);
    });

    return select;
}

function createGameElement(game) {
    const item = document.createElement("li");
    item.className = "game" + (game.played ? " is-played" : "");

    // Checkbox: jugado / no jugado
    const label = document.createElement("label");
    label.className = "game-played";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = game.played;
    checkbox.addEventListener("change", () => togglePlayed(game.id));

    const title = document.createElement("span");
    title.className = "game-title";
    title.textContent = game.title;

    label.append(checkbox, title);

    // Puntuación
    const ratingWrapper = document.createElement("div");
    ratingWrapper.className = "game-rating";
    ratingWrapper.append(createRatingSelect(game), " / 10");

    // Botón eliminar
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete";
    deleteButton.type = "button";
    deleteButton.textContent = "✕";
    deleteButton.title = "Eliminar";
    deleteButton.addEventListener("click", () => deleteGame(game.id));

    item.append(label, ratingWrapper, deleteButton);
    return item;
}

function renderStats() {
    const played = games.filter(g => g.played).length;
    const rated = games.filter(g => g.rating !== null);
    const average = rated.length
        ? (rated.reduce((sum, g) => sum + g.rating, 0) / rated.length).toFixed(1)
        : "—";

    stats.textContent =
        `${games.length} juegos · ${played} jugados · ` +
        `${games.length - played} pendientes · nota media ${average}`;
}

function renderGames() {
    gameList.innerHTML = "";

    const visibleGames = getVisibleGames();

    if (visibleGames.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty";
        empty.textContent = "No hay juegos en esta vista.";
        gameList.appendChild(empty);
    }

    visibleGames.forEach(function (game) {
        gameList.appendChild(createGameElement(game));
    });

    renderStats();
}


/* =================================
   6. EVENTOS
================================= */

gameForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const title = titleInput.value.trim();
    if (!title) return;

    addGame(title);
    gameForm.reset();
    titleInput.focus();
});

filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
        currentFilter = button.dataset.filter;

        filterButtons.forEach(b => b.classList.toggle("active", b === button));
        renderGames();
    });
});


/* =================================
   7. INICIAR APLICACIÓN
================================= */

renderGames();
