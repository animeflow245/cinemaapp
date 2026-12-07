const STORAGE_HISTORY = "sensei.history.v1";
const STORAGE_PLANNED = "sensei.planned.v1";

const state = {
  catalog: [],
  kodik: [],
  heroIndex: 0,
  activeList: null,
  player: null,
  pendingSeek: null,
  progressTimer: null,
  searchRequest: 0,
};

const popularGrid = document.querySelector("#popularGrid");
const kodikGrid = document.querySelector("#kodikGrid");
const continueGrid = document.querySelector("#continueGrid");
const continueSection = document.querySelector("#continueSection");
const releaseList = document.querySelector("#releaseList");
const releaseFeature = document.querySelector("#releaseFeature");
const releaseCover = document.querySelector("#releaseCover");
const releaseTag = document.querySelector("#releaseTag");
const releaseTitle = document.querySelector("#releaseTitle");
const releaseMeta = document.querySelector("#releaseMeta");
const searchInput = document.querySelector("#searchInput");
const toast = document.querySelector("#toast");
const toastText = document.querySelector("#toastText");
const sidebar = document.querySelector("#sidebar");
const breadcrumbTitle = document.querySelector("#breadcrumbTitle");
const playerBackdrop = document.querySelector("#playerBackdrop");
const playerFrame = document.querySelector("#playerFrame");
const playerTitle = document.querySelector("#playerTitle");
const playerMeta = document.querySelector("#playerMeta");
const playerExternal = document.querySelector("#playerExternal");
const heroTitle = document.querySelector("#heroTitle");
const heroDescription = document.querySelector("#heroDescription");
const heroMeta = document.querySelector("#heroMeta");
const heroSource = document.querySelector("#heroSource");
const heroArt = document.querySelector("#heroArt");
const heroPlay = document.querySelector("#heroPlay");
const heroAdd = document.querySelector("#heroAdd");
const heroNumber = document.querySelector("#heroNumber");
const heroIndexLabel = document.querySelector("#heroIndex");
const heroTotal = document.querySelector("#heroTotal");
const heroNext = document.querySelector("#heroNext");
const seasonLabel = document.querySelector("#seasonLabel");
const footerYear = document.querySelector("#footerYear");
const playableCount = document.querySelector("#playableCount");
const watchingCount = document.querySelector("#watchingCount");
const plannedCount = document.querySelector("#plannedCount");
const watchedCount = document.querySelector("#watchedCount");
const kodikStatus = document.querySelector("#kodikStatus");
const searchStatus = document.querySelector("#searchStatus");
const searchBox = document.querySelector(".search-box");

let history = readStorage(STORAGE_HISTORY, {});
let planned = readStorage(STORAGE_PLANNED, []);
if (!Array.isArray(planned)) planned = [];
if (!history || typeof history !== "object" || Array.isArray(history)) history = {};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* приватный режим или переполнение — просто не сохраняем */
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}

function safePoster(value) {
  const url = String(value || "").trim();
  return /^https?:\/\//i.test(url) ? url.replace(/["'\\\s]/g, "") : "";
}

function cleanText(value) {
  return String(value ?? "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&laquo;|&raquo;/gi, '"')
    .replace(/&mdash;/gi, "—")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(value, limit) {
  const text = String(value || "");
  return text.length > limit ? `${text.slice(0, limit - 1).trimEnd()}…` : text;
}

function formatRating(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number.toFixed(1) : "—";
}

function playerKey(item) {
  return item.playerUrl || item.shikimoriId || item.title || "";
}

function historyList() {
  return Object.values(history)
    .filter(entry => entry && entry.playerUrl)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

function percentOf(entry) {
  const time = Number(entry.time) || 0;
  const duration = Number(entry.duration) || 0;
  if (!duration || time <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((time / duration) * 100)));
}

function watchingEntries() {
  return historyList().filter(entry => (entry.time || 0) > 0 && percentOf(entry) < 90);
}

function watchedEntries() {
  return historyList().filter(entry => percentOf(entry) >= 90);
}

function historyToCard(entry) {
  const percent = percentOf(entry);
  return {
    title: entry.title,
    poster: entry.poster,
    playerUrl: entry.playerUrl,
    playerTitle: entry.playerTitle || entry.title,
    translation: entry.translation || "",
    quality: entry.quality || "",
    shikimoriId: entry.shikimoriId || "",
    source: "Kodik",
    type: percent ? `Просмотрено ${percent}%` : "Начато",
  };
}

function uniqueByPlayer(items) {
  const seen = new Set();
  return items.filter(item => {
    const key = playerKey(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function updateListCounts() {
  watchingCount.textContent = watchingEntries().length;
  plannedCount.textContent = planned.length;
  watchedCount.textContent = watchedEntries().length;
}

function renderContinuing() {
  const entries = historyList().filter(entry => (entry.time || 0) > 0).slice(0, 3);
  continueSection.hidden = entries.length === 0;
  if (!entries.length) {
    continueGrid.innerHTML = "";
    return;
  }
  continueGrid.innerHTML = entries.map(entry => {
    const percent = percentOf(entry);
    const subtitle = [entry.translation, entry.quality].filter(Boolean).join(" · ") || "Kodik";
    return `
      <article class="continue-card" data-player="${escapeHtml(entry.playerUrl)}" data-title="${escapeHtml(entry.title)}" data-player-title="${escapeHtml(entry.playerTitle || entry.title)}" data-poster="${escapeHtml(entry.poster || "")}" data-translation="${escapeHtml(entry.translation || "")}" data-quality="${escapeHtml(entry.quality || "")}" data-resume="${Math.round(Number(entry.time) || 0)}">
        <div class="continue-cover" style="background-image:url('${safePoster(entry.poster)}')"></div>
        <div class="continue-info">
          <h3>${escapeHtml(entry.title)}</h3><p>${escapeHtml(subtitle)}</p>
          <div class="progress-label"><span>Продолжить</span><span>${entry.duration ? `${percent}%` : "Kodik"}</span></div>
          <div class="progress"><span style="width:${percent}%"></span></div>
        </div>
        <button class="continue-play" aria-label="Продолжить просмотр">▶</button>
      </article>`;
  }).join("");
}

function animeCard(item) {
  const poster = safePoster(item.poster);
  const saved = item.playerUrl ? history[item.playerUrl] : null;
  const resume = saved && Number(saved.time) > 5 ? Math.round(Number(saved.time)) : "";
  return `
    <article class="anime-card ${item.playerUrl ? "playable" : ""}" data-title="${escapeHtml(item.title).toLowerCase()}" data-player="${escapeHtml(item.playerUrl || "")}" data-player-title="${escapeHtml(item.playerTitle || "")}" data-shikimori="${escapeHtml(item.shikimoriId || "")}" data-translation="${escapeHtml(item.translation || "")}" data-quality="${escapeHtml(item.quality || "")}" data-external-player="${escapeHtml(item.externalPlayer || item.pageUrl || "")}" data-poster="${escapeHtml(item.poster || "")}" data-resume="${resume}">
      <div class="poster" ${poster ? `style="background-image:linear-gradient(0deg,rgba(5,7,12,.75),transparent 60%),url('${poster}')"` : ""}><div class="poster-art ${poster ? "remote-poster" : ""}">${poster ? "" : escapeHtml(item.title || "Аниме")}</div><div class="card-tags"><span class="tag ${item.playerUrl ? "play" : item.ongoing ? "live" : ""}">${escapeHtml(item.playerUrl ? "ОНЛАЙН" : item.ongoing ? "ОНГОИНГ" : "КАТАЛОГ")}</span></div><span class="poster-rating">★ ${escapeHtml(formatRating(item.rating))}</span>${item.playerUrl ? `<span class="play-badge">▶</span>` : ""}</div>
      <h3>${escapeHtml(item.title)}</h3><div class="card-sub"><strong>${escapeHtml(item.type || item.year || "Аниме")}${item.episodes ? ` · ${escapeHtml(item.episodes)} эп.` : ""}</strong><span class="source-badge">${escapeHtml(item.source === "AniLiberty" ? "A" : item.source === "Kodik" ? "K" : item.source || "K")}</span></div>
    </article>`;
}

function renderPopular(items = state.catalog, emptyMessage = "Ничего не нашли. Попробуй другое название.") {
  popularGrid.innerHTML = items.map(animeCard).join("");
  if (!items.length) popularGrid.innerHTML = `<div class="empty-state">${escapeHtml(emptyMessage)}</div>`;
}

function renderKodik(items = []) {
  kodikGrid.innerHTML = items.map(animeCard).join("");
  if (!items.length) kodikGrid.innerHTML = `<div class="empty-state">Kodik временно недоступен. Поиск продолжит работать через AniLiberty.</div>`;
}

function heroItems() {
  const source = state.catalog.length ? state.catalog : state.kodik;
  return source.slice(0, 5);
}

function renderHero(index = 0) {
  const items = heroItems();
  if (!items.length) return;
  const total = items.length;
  state.heroIndex = ((Number(index) % total) + total) % total;
  const item = items[state.heroIndex];
  const poster = safePoster(item.poster);

  heroTitle.textContent = item.title || "Аниме";
  heroTitle.classList.toggle("long", String(item.title || "").length > 34);
  heroDescription.textContent = truncate(cleanText(item.description) || "Описание появится, когда источник его отдаст.", 250);
  heroMeta.innerHTML = [
    `<span class="rating-star">★</span><strong>${escapeHtml(formatRating(item.rating))}</strong>`,
    item.year ? `<span>${escapeHtml(item.year)}</span>` : "",
    item.episodes ? `<span>${escapeHtml(item.episodes)} эп.</span>` : "",
    item.age ? `<span class="age">${escapeHtml(item.age)}</span>` : "",
  ].filter(Boolean).join("");

  const sourceParts = [item.source, item.translation, item.quality].filter(Boolean);
  heroSource.innerHTML = sourceParts.length
    ? `<span class="source-logo source-a">A</span><span>${escapeHtml(sourceParts.join(" · "))}</span>`
    : "";

  heroArt.style.backgroundImage = poster
    ? `linear-gradient(105deg, #0a111c 0%, rgba(10,17,28,.9) 30%, rgba(10,17,28,.25) 62%, rgba(10,17,28,.6) 100%), url("${poster}")`
    : "";

  const padded = String(state.heroIndex + 1).padStart(2, "0");
  heroNumber.textContent = padded;
  heroIndexLabel.textContent = padded;
  heroTotal.textContent = String(total).padStart(2, "0");

  heroPlay.disabled = !item.playerUrl;
  heroAdd.disabled = false;
  heroNext.disabled = total < 2;
}

function togglePlanned(item) {
  if (!item) return;
  const key = playerKey(item);
  const index = planned.findIndex(entry => playerKey(entry) === key);
  if (index >= 0) {
    planned.splice(index, 1);
    showToast(`${item.title} — убрано из «Буду смотреть»`);
  } else {
    planned.unshift({
      title: item.title,
      poster: item.poster || "",
      playerUrl: item.playerUrl || "",
      playerTitle: item.playerTitle || item.title || "",
      translation: item.translation || "",
      quality: item.quality || "",
      shikimoriId: item.shikimoriId || "",
      source: item.source || "",
      type: item.type || "",
      year: item.year || "",
      episodes: item.episodes || "",
    });
    showToast(`${item.title} — в «Буду смотреть»`);
  }
  writeStorage(STORAGE_PLANNED, planned);
  updateListCounts();
}

function listFor(kind) {
  if (kind === "planned") return planned;
  if (kind === "watched") return watchedEntries().map(historyToCard);
  if (kind === "watching") return watchingEntries().map(historyToCard);
  const combined = [...planned, ...historyList().map(historyToCard)];
  return uniqueByPlayer(combined);
}

const LIST_LABELS = {
  watching: "Смотрю сейчас",
  planned: "Буду смотреть",
  watched: "Просмотрено",
  all: "Моя коллекция",
};

const LIST_EMPTY = {
  watching: "Вы ещё ничего не смотрели в этом браузере.",
  planned: "В «Буду смотреть» пока пусто — добавьте тайтл кнопкой в шапке.",
  watched: "Просмотренного пока нет.",
  all: "Коллекция пуста — добавьте тайтл или начните просмотр.",
};

function showList(kind) {
  state.activeList = kind;
  state.searchRequest += 1;
  clearTimeout(searchTimer);
  searchInput.value = "";
  setSearchStatus("");
  document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
  document.querySelector(`[data-list="${kind}"]`)?.classList.add("active");
  breadcrumbTitle.textContent = LIST_LABELS[kind] || "Моя коллекция";
  renderPopular(listFor(kind), LIST_EMPTY[kind] || LIST_EMPTY.all);
  popularGrid.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function searchRemote(query) {
  if (window.location.protocol === "file:") return null;
  const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
  if (!response.ok) throw new Error("Источник временно недоступен");
  return response.json();
}

async function searchKodikRemote(query) {
  if (window.location.protocol === "file:") return null;
  const response = await fetch(`/api/kodik/search?q=${encodeURIComponent(query)}`);
  if (!response.ok) throw new Error("Kodik временно недоступен");
  return response.json();
}

function mergeSearchResults(primary, secondary) {
  const seen = new Set();
  const merged = [];
  for (const item of [...primary, ...secondary]) {
    const key = String(item.title || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged;
}

function playerEmbedUrl(playerUrl) {
  if (!/^https:\/\//i.test(playerUrl || "")) return "";
  if (window.location.protocol === "file:") return playerUrl;
  return `/embed/kodik?u=${encodeURIComponent(playerUrl)}`;
}

function startProgressTracking() {
  stopProgressTracking();
  state.progressTimer = setInterval(captureProgress, 5000);
}

function stopProgressTracking() {
  if (state.progressTimer) clearInterval(state.progressTimer);
  state.progressTimer = null;
}

function readPlayerVideo() {
  try {
    const document = playerFrame.contentDocument;
    return document ? document.querySelector("video") : null;
  } catch {
    return null;
  }
}

function captureProgress() {
  if (!state.player) return;
  const video = readPlayerVideo();
  if (!video) return;

  if (state.pendingSeek !== null && video.readyState >= 1 && Number.isFinite(video.duration) && video.duration > 0) {
    const target = Math.min(state.pendingSeek, Math.max(0, video.duration - 3));
    if (target > 3 && Math.abs(video.currentTime - target) > 3) {
      try {
        video.currentTime = target;
      } catch {
        /* плеер может запретить перемотку до старта */
      }
    }
    state.pendingSeek = null;
  }

  const time = Number(video.currentTime);
  const duration = Number(video.duration);
  if (!Number.isFinite(time) || time <= 0) return;
  if (!Number.isFinite(duration) || duration <= 0) return;

  state.player.time = time;
  state.player.duration = duration;
  state.player.updatedAt = Date.now();
  history[state.player.key] = { ...(history[state.player.key] || {}), ...state.player, time, duration, updatedAt: Date.now() };
  writeStorage(STORAGE_HISTORY, history);
}

function openPlayerData({ title, playerUrl, translation, matchedTitle, poster, quality, shikimoriId, resumeAt }) {
  if (!/^https:\/\//i.test(playerUrl || "")) return;
  const saved = history[playerUrl] || {};
  const startAt = Number.isFinite(Number(resumeAt)) && Number(resumeAt) > 5 ? Number(resumeAt) : Number(saved.time) || 0;

  state.player = {
    key: playerUrl,
    title: title || "Аниме",
    playerUrl,
    playerTitle: matchedTitle || saved.playerTitle || title || "",
    translation: translation || "",
    quality: quality || "",
    shikimoriId: shikimoriId || "",
    poster: safePoster(poster) || saved.poster || "",
    time: Number(saved.time) || 0,
    duration: Number(saved.duration) || 0,
    updatedAt: Date.now(),
  };
  state.pendingSeek = startAt > 5 ? startAt : null;

  history[playerUrl] = { ...saved, ...state.player };
  writeStorage(STORAGE_HISTORY, history);
  renderContinuing();
  updateListCounts();

  playerTitle.textContent = state.player.title;
  const meta = [];
  if (translation) meta.push(`Озвучка: ${translation}`);
  if (matchedTitle && matchedTitle !== state.player.title) meta.push(`Kodik: ${matchedTitle}`);
  playerMeta.textContent = meta.join(" · ") || "Озвучку можно выбрать в плеере";
  playerFrame.src = playerEmbedUrl(playerUrl);
  playerExternal.dataset.url = playerUrl;
  playerBackdrop.classList.add("open");
  playerBackdrop.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  startProgressTracking();
}

function openPlayer(card) {
  playerRequest++;
  openPlayerData({
    title: card.querySelector("h3")?.textContent,
    playerUrl: card.dataset.player,
    matchedTitle: card.dataset.playerTitle,
    translation: card.dataset.translation,
    quality: card.dataset.quality,
    shikimoriId: card.dataset.shikimori,
    poster: card.dataset.poster,
    resumeAt: card.dataset.resume ? Number(card.dataset.resume) : undefined,
  });
}

function openExternal(card) {
  const externalPlayer = card.dataset.externalPlayer;
  const url = externalPlayer ? (externalPlayer.startsWith("//") ? `https:${externalPlayer}` : externalPlayer) : "";
  if (/^https?:\/\//i.test(url)) {
    showToast("Плеер Kodik не найден — открываем страницу источника");
    window.open(url, "_blank", "noopener,noreferrer");
  } else showToast(`${card.querySelector("h3").textContent} — плеер для этого тайтла не найден`);
}

let playerRequest = 0;
async function resolveKodikPlayer(card) {
  const shikimoriId = card.dataset.shikimori;
  if (!shikimoriId) { openExternal(card); return; }
  const requestId = ++playerRequest;
  card.classList.add("loading-player");
  showToast("Ищем этот тайтл в Kodik…");
  try {
    const response = await fetch(`/api/kodik/by-shikimori?id=${encodeURIComponent(shikimoriId)}&title=${encodeURIComponent(card.querySelector("h3")?.textContent || "")}`);
    const payload = await response.json();
    if (requestId !== playerRequest) return;
    if (payload.ok && payload.result?.playerUrl) {
      openPlayerData({
        title: card.querySelector("h3")?.textContent,
        playerUrl: payload.result.playerUrl,
        matchedTitle: payload.result.title,
        translation: payload.result.translation,
        quality: payload.result.quality,
        shikimoriId: payload.result.shikimoriId,
        poster: payload.result.poster || card.dataset.poster,
        resumeAt: card.dataset.resume ? Number(card.dataset.resume) : undefined,
      });
    } else {
      openExternal(card);
    }
  } catch {
    if (requestId === playerRequest) openExternal(card);
  } finally {
    card.classList.remove("loading-player");
  }
}

function closePlayer() {
  playerRequest++;
  captureProgress();
  stopProgressTracking();
  state.player = null;
  state.pendingSeek = null;
  playerFrame.src = "about:blank";
  playerBackdrop.classList.remove("open");
  playerBackdrop.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  renderContinuing();
  updateListCounts();
}

playerBackdrop.addEventListener("click", event => {
  if (event.target === playerBackdrop) closePlayer();
});
document.querySelector("#playerClose").addEventListener("click", closePlayer);
playerExternal.addEventListener("click", () => {
  const url = playerExternal.dataset.url;
  if (/^https:\/\//i.test(url)) window.open(url, "_blank", "noopener,noreferrer");
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && playerBackdrop.classList.contains("open")) closePlayer();
});

function renderReleases(items = []) {
  if (!items.length) {
    releaseFeature.hidden = true;
    releaseList.innerHTML = `<div class="empty-state">Kodik сейчас не отвечает — новинки появятся после восстановления связи.</div>`;
    return;
  }

  const ongoing = items.filter(item => item.ongoing);
  const featured = ongoing[0] || items[0];
  const rest = items.filter(item => item !== featured).slice(0, 3);
  const poster = safePoster(featured.poster);

  releaseFeature.hidden = false;
  releaseFeature.dataset.player = featured.playerUrl || "";
  releaseFeature.dataset.title = featured.title || "";
  releaseFeature.dataset.playerTitle = featured.playerTitle || featured.title || "";
  releaseFeature.dataset.translation = featured.translation || "";
  releaseFeature.dataset.quality = featured.quality || "";
  releaseFeature.dataset.poster = featured.poster || "";
  releaseCover.style.backgroundImage = poster ? `url("${poster}")` : "";
  releaseTag.textContent = featured.ongoing ? "Онгоинг" : "В каталоге";
  releaseTitle.textContent = featured.title || "Аниме";
  releaseTitle.title = featured.title || "";
  releaseMeta.textContent = [featured.type, featured.episodes ? `${featured.episodes} эп.` : "", featured.year].filter(Boolean).join(" · ");

  releaseList.innerHTML = rest.map(item => {
    const itemPoster = safePoster(item.poster);
    const meta = [item.ongoing ? "Онгоинг" : item.type, item.episodes ? `${item.episodes} эп.` : "", item.year].filter(Boolean).join(" · ");
    return `
      <article class="release-item" data-player="${escapeHtml(item.playerUrl || "")}" data-title="${escapeHtml(item.title || "")}" data-player-title="${escapeHtml(item.playerTitle || item.title || "")}" data-translation="${escapeHtml(item.translation || "")}" data-quality="${escapeHtml(item.quality || "")}" data-poster="${escapeHtml(item.poster || "")}">
        <div class="mini-poster" style="background-image:url('${itemPoster}')"></div>
        <div><h4>${escapeHtml(item.title)}</h4><p>${escapeHtml(meta)}</p></div>
      </article>`;
  }).join("");
}

function showToast(message) {
  toastText.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

const VIEW_LABELS = {
  home: "Главная",
  catalog: "Каталог",
  calendar: "Новинки",
  collections: "Моя коллекция",
};

function setView(view) {
  state.activeList = null;
  state.searchRequest += 1;
  clearTimeout(searchTimer);
  document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
  document.querySelector(`[data-view="${view}"]`)?.classList.add("active");
  breadcrumbTitle.textContent = VIEW_LABELS[view] || "Главная";
  searchInput.value = "";
  setSearchStatus("");

  if (view === "home") {
    renderPopular(state.catalog);
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  if (view === "calendar") {
    document.querySelector("#releaseSection").scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (view === "collections") {
    renderPopular(listFor("all"), LIST_EMPTY.all);
    popularGrid.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  renderPopular(state.catalog);
  popularGrid.scrollIntoView({ behavior: "smooth", block: "center" });
}

function setSearchStatus(message) {
  searchStatus.textContent = message || "";
  searchStatus.hidden = !message;
}

async function loadCatalog() {
  if (window.location.protocol === "file:") return;
  try {
    const response = await fetch("/api/catalog");
    if (!response.ok) throw new Error("Каталог недоступен");
    const payload = await response.json();
    if (!payload.ok || !payload.results?.length) throw new Error("Каталог пуст");
    state.catalog = payload.results;
    renderHero(0);
    if (!searchInput.value.trim() && !state.activeList) renderPopular(state.catalog);
    updateStats();
  } catch {
    state.catalog = [];
    if (!state.kodik.length) {
      heroTitle.textContent = "Каталог недоступен";
      heroDescription.textContent = "AniLiberty не ответил. Проверьте соединение и обновите страницу.";
      heroMeta.innerHTML = "";
      heroSource.textContent = "";
      heroPlay.disabled = true;
      heroAdd.disabled = true;
      heroNext.disabled = true;
      heroArt.style.backgroundImage = "";
      if (!searchInput.value.trim() && !state.activeList) renderPopular([], "Каталог не загрузился. Проверьте соединение и обновите страницу.");
      playableCount.textContent = "0";
    }
  }
}

async function loadKodikCatalog() {
  if (window.location.protocol === "file:") return;
  try {
    const response = await fetch("/api/kodik/catalog");
    const payload = await response.json();
    if (!response.ok || !payload.ok) throw new Error("Kodik недоступен");
    state.kodik = payload.results || [];
    renderKodik(state.kodik);
    renderReleases(state.kodik);
    if (!state.catalog.length) renderHero(0);
    updateStats();
  } catch {
    state.kodik = [];
    renderKodik([]);
    renderReleases([]);
    kodikStatus.textContent = "Каталог Kodik сейчас не отвечает — плеер появится после восстановления связи";
    kodikStatus.hidden = false;
    updateStats();
  }
}

function updateStats() {
  const all = [...state.catalog, ...state.kodik];
  const unique = new Set(all.map(item => item.playerUrl).filter(Boolean));
  playableCount.textContent = unique.size;
}

function updateSeason() {
  const now = new Date();
  const seasons = ["Зима", "Весна", "Лето", "Осень"];
  const season = seasons[Math.floor(now.getMonth() / 3)] || "Сезон";
  seasonLabel.textContent = `${season} ${now.getFullYear()}`;
  footerYear.textContent = now.getFullYear();
}

let searchTimer;
searchInput.addEventListener("input", event => {
  const query = event.target.value.trim().toLowerCase();
  const requestId = ++state.searchRequest;
  clearTimeout(searchTimer);
  setSearchStatus("");
  if (!query) {
    if (state.activeList) renderPopular(listFor(state.activeList), LIST_EMPTY[state.activeList] || LIST_EMPTY.all);
    else renderPopular(state.catalog);
    return;
  }
  const local = uniqueByPlayer([...state.catalog, ...state.kodik]).filter(item => item.title.toLowerCase().includes(query));
  renderPopular(local);
  if (query.length < 2) return;
  setSearchStatus("Ищем в Kodik и AniLiberty…");
  searchTimer = setTimeout(() => {
    if (requestId !== state.searchRequest) return;
    let libertyResults = [];
    let kodikResults = [];
    let libertyDone = false;
    let kodikDone = false;

    const update = () => {
      if (requestId !== state.searchRequest) return;
      const merged = mergeSearchResults(kodikResults, libertyResults);
      if (merged.length) renderPopular(merged);
      const parts = [];
      if (kodikResults.length) parts.push(`Kodik: ${kodikResults.length}`);
      if (libertyResults.length) parts.push(`AniLiberty: ${libertyResults.length}`);
      if (parts.length) {
        setSearchStatus(`Найдено · ${parts.join(" · ")}${kodikDone ? "" : " · ищем в Kodik…"}`);
      } else if (libertyDone && kodikDone) {
        renderPopular([], "Ничего не найдено в подключённых источниках");
        setSearchStatus("Ничего не найдено в подключённых источниках");
      }
    };

    searchRemote(query).then(payload => {
      libertyResults = payload?.ok ? payload.results || [] : [];
    }).catch(() => {
      libertyResults = [];
    }).finally(() => {
      libertyDone = true;
      update();
    });

    searchKodikRemote(query).then(payload => {
      kodikResults = payload?.ok ? payload.results || [] : [];
    }).catch(() => {
      kodikResults = [];
    }).finally(() => {
      kodikDone = true;
      update();
    });
  }, 400);
});

searchBox.addEventListener("click", () => {
  if (window.matchMedia("(max-width: 760px)").matches && !searchBox.classList.contains("open")) {
    searchBox.classList.add("open");
    searchInput.focus();
  }
});
searchInput.addEventListener("keydown", event => {
  if (event.key === "Escape") { searchBox.classList.remove("open"); searchInput.blur(); }
});

heroPlay.addEventListener("click", () => {
  const item = heroItems()[state.heroIndex];
  if (!item) return;
  openPlayerData({
    title: item.title,
    playerUrl: item.playerUrl,
    matchedTitle: item.playerTitle || item.title,
    translation: item.translation,
    quality: item.quality,
    shikimoriId: item.shikimoriId,
    poster: item.poster,
  });
});

heroAdd.addEventListener("click", () => {
  const item = heroItems()[state.heroIndex];
  if (item) togglePlanned(item);
});

heroNext.addEventListener("click", () => renderHero(state.heroIndex + 1));

document.addEventListener("click", event => {
  const viewButton = event.target.closest("[data-view]");
  const listButton = event.target.closest("[data-list]");
  const continueCard = event.target.closest(".continue-card");
  const releaseItem = event.target.closest(".release-item");
  const feature = event.target.closest("#releaseFeature");
  const card = event.target.closest(".anime-card");

  if (viewButton) { setView(viewButton.dataset.view); sidebar.classList.remove("open"); return; }
  if (listButton) { showList(listButton.dataset.list); sidebar.classList.remove("open"); return; }
  if (continueCard) {
    openPlayerData({
      title: continueCard.dataset.title,
      playerUrl: continueCard.dataset.player,
      matchedTitle: continueCard.dataset.playerTitle,
      translation: continueCard.dataset.translation,
      quality: continueCard.dataset.quality,
      poster: continueCard.dataset.poster,
      resumeAt: Number(continueCard.dataset.resume) || undefined,
    });
    return;
  }
  if (feature) {
    openPlayerData({
      title: feature.dataset.title,
      playerUrl: feature.dataset.player,
      matchedTitle: feature.dataset.playerTitle,
      translation: feature.dataset.translation,
      quality: feature.dataset.quality,
      poster: feature.dataset.poster,
    });
    return;
  }
  if (releaseItem) {
    openPlayerData({
      title: releaseItem.dataset.title,
      playerUrl: releaseItem.dataset.player,
      matchedTitle: releaseItem.dataset.playerTitle,
      translation: releaseItem.dataset.translation,
      quality: releaseItem.dataset.quality,
      poster: releaseItem.dataset.poster,
    });
    return;
  }
  if (card) {
    if (card.dataset.player) openPlayer(card);
    else resolveKodikPlayer(card);
  }
});

document.querySelector("#mobileMenu").addEventListener("click", () => sidebar.classList.toggle("open"));
document.addEventListener("keydown", event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); searchInput.focus(); }
});

updateSeason();
renderContinuing();
updateListCounts();
popularGrid.innerHTML = `<div class="empty-state">Загружаем каталог с AniLiberty…</div>`;
kodikGrid.innerHTML = `<div class="empty-state">Загружаем каталог Kodik…</div>`;
loadCatalog();
loadKodikCatalog();
