/* 페이지: 플러스원(pages/030-4aud/index.html)   만든 사람: 허은서(030-4aud)
   맡은 기능: 그날의 영화표(쓰는 API: TMDB 영화 검색과 상세 정보, TMDB_KEY)
   수업 밖 문법: Canvas API, Date, Blob URL (사용하는 부분 위에 출처 주석)
   생성형 AI 사용 기록: 있음 / 내 사이트 README.md의 생성형 AI 사용 내역에 */

// app.js : 키가 필요한 API를 불러와 결과 칸에 넣기(4단계).
const result = document.getElementById("result");
const search = document.getElementById("movie-search");
const watchedDate = document.getElementById("watched-date");
const releaseDate = document.getElementById("release-date");
const director = document.getElementById("director");
const story = document.getElementById("story");
const rating = document.getElementById("rating");
const runtime = document.getElementById("runtime");
const detailStatus = document.getElementById("movie-detail-status");
const autoFields = [releaseDate, director, story];
const editedFields = new Set();
const review = document.getElementById("short-review");
const ticket = document.getElementById("ticket");
const preview = ticket.closest(".ticket-preview");
const saveButton = document.getElementById("save-ticket");
const status = document.getElementById("ticket-status");
const posterBase = "https://image.tmdb.org/t/p/";
const ticketFont = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans CJK KR", sans-serif';
const searchStatus = document.getElementById("movie-search-status");
const dateDisplay = document.getElementById("date-display");
const exportScale = 3;
const ticketWidth = ticket.width / exportScale;
const ticketHeight = ticket.height / exportScale;

// 출처: MDN CanvasRenderingContext2D, MDN Date
const ctx = ticket.getContext("2d");
ctx.scale(exportScale, exportScale);
const today = new Date();
const month = ("0" + (today.getMonth() + 1)).slice(-2);
const day = ("0" + today.getDate()).slice(-2);
watchedDate.value = today.getFullYear() + "-" + month + "-" + day;

let selectedMovie = null;
let poster = null;
let posterLoading = false;
let exporting = false;
let detailsLoading = false;
let selectionId = 0;

function getTmdbKey() {
  return typeof getKey === "function"
    ? getKey("TMDB_KEY")
    : (typeof KEYS !== "undefined" ? KEYS.TMDB_KEY : "");
}

async function requestTmdb(path, params, key) {
  if (typeof tmdbUrl === "function" && typeof fetchJSON === "function") {
    return fetchJSON(tmdbUrl(path, params));
  }
  const query = new URLSearchParams({ ...params, api_key: key, language: "ko-KR" });
  const response = await fetch("https://api.themoviedb.org/3/" + path + "?" + query);
  if (!response.ok) throw new Error("TMDB " + response.status);
  return response.json();
}

function showSearchStatus(message) {
  searchStatus.textContent = message;
  searchStatus.hidden = !message;
}

async function loadPlusOne(event) {
  event.preventDefault();
  const query = document.getElementById("q").value.trim();
  if (query === "") {
    showSearchStatus("영화 제목을 입력해 주세요.");
    return;
  }

  const key = getTmdbKey();
  result.replaceChildren();
  result.hidden = true;
  if (!key || !key.trim()) {
    showSearchStatus("이 폴더의 keys.js에 TMDB_KEY를 넣어 주세요.");
    return;
  }

  const submit = search.querySelector("button");
  submit.disabled = true;
  showSearchStatus("불러오는 중입니다.");
  try {
    const data = await requestTmdb("search/movie", { query, include_adult: "false" }, key);
    // 3. 응답 경로 찾기
    const movies = data.results;
    if (movies.length === 0) {
      showSearchStatus("찾은 영화가 없습니다.");
      return;
    }

    // 4. 화면에 넣기: textContent로 제목을 넣습니다.
    showSearchStatus("");
    movies.slice(0, 8).forEach(addMovieButton);
    result.hidden = false;
  } catch (err) {
    showSearchStatus("불러오지 못했습니다(" + err.message + ")");
  } finally {
    submit.disabled = false;
  }
}

function addMovieButton(movie) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ticket-movie";
  button.setAttribute("aria-pressed", String(selectedMovie !== null && movie.id === selectedMovie.id));
  if (movie.poster_path) {
    const thumb = document.createElement("img");
    thumb.src = posterBase + "w92" + movie.poster_path;
    thumb.alt = "";
    thumb.addEventListener("error", function () { thumb.remove(); });
    button.append(thumb);
  }

  const title = document.createElement("span");
  const movieTitle = movie.title || movie.original_title || "";
  const year = (movie.release_date || "").slice(0, 4);
  title.textContent = movieTitle + (year ? " (" + year + ")" : "");
  button.append(title);
  button.addEventListener("click", function () {
    result.querySelectorAll("button").forEach(function (item) {
      item.setAttribute("aria-pressed", String(item === button));
    });
    document.getElementById("q").value = movieTitle;
    selectMovie(movie);
  });
  result.append(button);
}

function selectMovie(movie) {
  const currentSelection = ++selectionId;
  if (selectedMovie && selectedMovie.id !== movie.id) runtime.value = "";
  selectedMovie = movie;
  releaseDate.value = movie.release_date || "";
  director.value = "";
  story.value = fitOverview(movie.overview);
  editedFields.clear();
  poster = null;
  posterLoading = Boolean(movie.poster_path);
  detailsLoading = true;
  detailStatus.textContent = "영화 정보를 불러오는 중입니다.";
  detailStatus.hidden = false;
  status.textContent = posterLoading ? "포스터 불러오는 중…" : "";
  drawTicket();
  loadMovieDetails(movie, currentSelection);

  if (!posterLoading) return;

  // 출처: MDN Use cross-origin images in a canvas
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.onload = function () {
    if (selectionId !== currentSelection) return;
    poster = image;
    posterLoading = false;
    status.textContent = "";
    drawTicket();
  };
  image.onerror = function () {
    if (selectionId !== currentSelection) return;
    posterLoading = false;
    status.textContent = "포스터를 불러오지 못해 기본 배경을 사용합니다.";
    drawTicket();
  };
  image.src = posterBase + "w500" + movie.poster_path;
}

function fitOverview(overview) {
  const text = (overview || "").trim().replace(/\s+/g, " ");
  const limit = story.maxLength;
  if (text.length <= limit) return text;

  const excerpt = text.slice(0, limit - 1).replace(/[\uD800-\uDBFF]$/, "");
  const lastSpace = excerpt.lastIndexOf(" ");
  return (lastSpace >= limit / 2 ? excerpt.slice(0, lastSpace) : excerpt) + "…";
}

async function loadMovieDetails(movie, currentSelection) {
  try {
    // 출처: TMDB Append To Response, Movie Credits
    const info = await requestTmdb("movie/" + movie.id, { append_to_response: "credits" }, getTmdbKey());
    if (selectionId !== currentSelection) return;
    const crew = info.credits ? info.credits.crew || [] : [];
    const directors = crew.filter(function (person) {
      return person.job === "Director" && person.name;
    }).map(function (person) { return person.name; });
    if (!editedFields.has(releaseDate) && info.release_date) releaseDate.value = info.release_date;
    if (!editedFields.has(director)) director.value = [...new Set(directors)].join(", ");
    if (!editedFields.has(story) && info.overview && info.overview.trim()) {
      story.value = fitOverview(info.overview);
    }
    detailStatus.hidden = true;
  } catch (error) {
    if (selectionId !== currentSelection) return;
    detailStatus.textContent = "영화 상세 정보를 불러오지 못했습니다. 개봉 날짜, 감독과 스토리를 직접 입력할 수 있어요.";
  } finally {
    if (selectionId === currentSelection) {
      detailsLoading = false;
      drawTicket();
    }
  }
}

// 출처: MDN CanvasRenderingContext2D.measureText
function wrapText(text, width) {
  const words = text.trim().split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    if (!word) continue;
    const candidate = line ? line + " " + word : word;
    if (line && ctx.measureText(candidate).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawFittedText(text, x, centerY, width, maxLines, size, weight) {
  ctx.font = weight + " " + size + "px " + ticketFont;
  let lines = wrapText(text, width);
  while (size > 1 && (lines.length > maxLines || lines.some(line => ctx.measureText(line).width > width))) {
    size -= 1;
    ctx.font = weight + " " + size + "px " + ticketFont;
    lines = wrapText(text, width);
  }
  const lineHeight = size * 1.22;
  const firstLineY = centerY - (lines.length - 1) * lineHeight / 2;
  lines.forEach(function (line, index) {
    ctx.fillText(line, x, firstLineY + index * lineHeight, width);
  });
}

function traceTicket() {
  const right = ticketWidth - 2;
  const bottom = ticketHeight - 2;
  const notches = [34, 70, 106, 142, 178, 214, 250, 286, 322];
  ctx.beginPath();
  ctx.moveTo(2, 27);
  ctx.lineTo(27, 2);
  for (const x of notches) {
    ctx.lineTo(x - 5, 2);
    ctx.quadraticCurveTo(x, 8, x + 5, 2);
  }
  ctx.lineTo(right - 24, 2);
  ctx.lineTo(right, 24);
  ctx.lineTo(right, bottom - 23);
  ctx.lineTo(right - 22, bottom);
  for (const x of notches.slice().reverse()) {
    ctx.lineTo(x + 8, bottom);
    ctx.quadraticCurveTo(x + 4, bottom - 11, x, bottom - 11);
    ctx.quadraticCurveTo(x - 4, bottom - 11, x - 8, bottom);
  }
  ctx.lineTo(23, bottom);
  ctx.lineTo(2, bottom - 23);
  ctx.closePath();
}

function drawImageCover(image, x, y, width, height) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const imageWidth = image.naturalWidth * scale;
  const imageHeight = image.naturalHeight * scale;
  ctx.drawImage(image, x + (width - imageWidth) / 2, y + (height - imageHeight) / 2,
    imageWidth, imageHeight);
}

// 출처: MDN CanvasRenderingContext2D.globalCompositeOperation
function drawTicketBackground() {
  ctx.fillStyle = "#e9ebe1";
  ctx.fillRect(0, 0, ticketWidth, ticketHeight);
  const image = poster;
  if (!image || !image.complete || !image.naturalWidth) return;

  drawImageCover(image, 0, 0, ticketWidth, ticketHeight);
  ctx.save();
  ctx.globalCompositeOperation = "saturation";
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, ticketWidth, ticketHeight);
  ctx.restore();

  // 참고 이미지처럼 옅은 회녹색 종이 아래로 흑백 포스터가 은은하게 보이게 합니다.
  const veil = ctx.createLinearGradient(0, 0, 0, ticketHeight);
  veil.addColorStop(0, "rgba(247, 248, 239, 0.94)");
  veil.addColorStop(0.20, "rgba(247, 248, 239, 0.90)");
  veil.addColorStop(0.42, "rgba(247, 248, 239, 0.81)");
  veil.addColorStop(0.61, "rgba(247, 248, 239, 0.90)");
  veil.addColorStop(1, "rgba(247, 248, 239, 0.94)");
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, ticketWidth, ticketHeight);
}

function drawTicketGrid() {
  const left = 27;
  const right = 333;
  ctx.strokeStyle = "#687059";
  ctx.lineWidth = 0.85;
  ctx.strokeRect(left, 62, right - left, 586);
  ctx.beginPath();
  for (const y of [201, 395, 445, 495, 546]) {
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
  }
  ctx.stroke();

  ctx.setLineDash([1.5, 2]);
  ctx.beginPath();
  ctx.moveTo(180, 501);
  ctx.lineTo(180, 540);
  for (const x of [127, 230]) {
    ctx.moveTo(x, 552);
    ctx.lineTo(x, 642);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function ticketLabel(text, x, y) {
  ctx.fillStyle = "#30382a";
  ctx.font = "bold 13px " + ticketFont;
  ctx.fillText(text, x, y);
}

function drawTicket() {
  const validDate = watchedDate.value !== "" && watchedDate.validity.valid;
  const date = validDate ? watchedDate.value.replaceAll("-", ".") : "";
  const release = releaseDate.validity.valid ? releaseDate.value.replaceAll("-", ".") : "";
  const duration = runtime.value && runtime.validity.valid ? runtime.value + "분" : "";
  const title = selectedMovie ? (selectedMovie.title || selectedMovie.original_title || "").trim() : "";
  const note = review.value.trim();
  const overview = story.value.trim();
  dateDisplay.textContent = date;
  preview.hidden = !selectedMovie;
  if (!selectedMovie) return;

  // 미리보기와 PNG에 같은 캔버스를 사용합니다. 티켓 바깥은 투명합니다.
  ctx.clearRect(0, 0, ticketWidth, ticketHeight);
  ctx.save();
  traceTicket();
  ctx.clip();
  drawTicketBackground();
  ctx.strokeStyle = "#a6ab9c";
  ctx.lineWidth = 1.2;
  traceTicket();
  ctx.stroke();
  drawTicketGrid();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ticketLabel("Title", 40, 83);
  drawFittedText(title, 40, 140, 280, 3, 26, "bold");
  ticketLabel("Release", 40, 225);
  drawFittedText(release, 124, 225, 196, 1, 12, "normal");
  ticketLabel("Director", 40, 252);
  drawFittedText(director.value, 124, 252, 196, 2, 12, "normal");
  ticketLabel("Story", 40, 283);
  drawFittedText(overview, 40, 338, 280, 5, 14, "normal");

  ticketLabel("Rating", 40, 420);
  drawFittedText(rating.value ? "★ " + rating.value + " / 5" : "", 124, 420, 196, 1, 14, "normal");
  ticketLabel("Review", 40, 470);
  drawFittedText(note, 124, 470, 196, 3, 12, "normal");
  ticketLabel("Date", 40, 522);
  drawFittedText(date, 108, 522, 66, 1, 12, "normal");
  ticketLabel("Time", 194, 522);
  drawFittedText(duration, 270, 522, 50, 1, 13, "normal");
  ctx.restore();

  ticket.setAttribute("aria-label", [
    "Title " + title, "Release " + release, "Director " + director.value, "Story " + overview,
    "Rating " + rating.value, "Review " + note, "Date " + date, "Time " + duration
  ].join(", "));
  saveButton.disabled = !title || !validDate || !releaseDate.validity.valid
    || !runtime.validity.valid || posterLoading || detailsLoading || exporting;
}

// 출처: MDN HTMLCanvasElement.toBlob, URL.createObjectURL
function saveTicket() {
  if (saveButton.disabled) return;
  exporting = true;
  saveButton.disabled = true;
  const filename = "그날의-영화표-" + watchedDate.value + ".png";
  ticket.toBlob(function (blob) {
    exporting = false;
    drawTicket();
    if (!blob) {
      status.textContent = "이미지를 저장하지 못했습니다. 다시 시도해 주세요.";
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    status.textContent = "PNG 이미지를 저장했습니다.";
  }, "image/png");
}

search.addEventListener("submit", loadPlusOne);
for (const field of [releaseDate, director, story, rating, review, watchedDate, runtime]) {
  field.addEventListener("input", function () {
    if (autoFields.includes(field)) editedFields.add(field);
    drawTicket();
  });
}
saveButton.addEventListener("click", saveTicket);
document.fonts.ready.then(drawTicket);
drawTicket();