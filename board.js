/* 페이지: 보드(index.html)   만든 사람: 이름(GitHub 아이디)
   맡은 기능: 필수 1 실시간 목록, 2 요청을 바꾸는 검색, 3 정렬 2가지, 5 찜과 찜 모두 지우기
   수업 밖 문법: 없음(있으면 그 줄 위에 // 출처: 주석)
   생성형 AI 사용 기록: 없음 / 있으면 README.md의 생성형 AI 사용 내역에 */

let movies = [];
const liked = loadLiked();


async function loadNowPlaying() {
  const board = document.getElementById("board");
  if (!board) return;
  setState(board, "loading", "영화 목록을 불러오는 중입니다.");
  try {
    const data = await fetchJSON(tmdbUrl("movie/now_playing", { region: "KR" }));
    setState(board, "done", "");
    movies = data.results.map(toMovie);
    renderCards(getView());   // 0건이면 #3의 빈 결과 문구
  } catch (err) {
    setState(board, "error", "목록을 불러오지 못했습니다(" + err.message + ")");
  }
}
loadNowPlaying();

function sortBy(list, key, desc) {
  const sign = desc ? -1 : 1;
  return [...list].sort((a, b) => {
    if (typeof a[key] === "string") {
      return a[key].localeCompare(b[key]) * sign;
    }
    return (a[key] - b[key]) * sign;
  });
}

function getView() {
  const sortEl = document.getElementById("sort");
  const key = sortEl ? sortEl.value : "rating";
  return sortBy(movies, key, key !== "title");
}


function renderCards(list) {
  const board = document.getElementById("board");
  if (!board) return;
  board.innerHTML = "";
  for (const m of list) {
    const card = document.createElement("article");
    card.className = "card";
    card.setAttribute("data-id", m.id);
    if (m.rating >= 8) {
      card.classList.add("hot");
    }
  
    let poster = `<div class="poster-fallback">${escapeHTML(m.title[0])}</div>`;
    if (m.poster !== null) {
      poster = `<img class="poster" src="${posterUrl(m.poster, "w342")}" alt="${escapeHTML(m.title)} 포스터">`;
    }
 
    let rating = "평점 없음";
    if (m.rating > 0) {
      rating = m.rating.toFixed(1);
    }
    const likeClass = liked.includes(Number(m.id)) ? "like liked" : "like";
  
    card.innerHTML = `
      ${poster}
      <span class="badge">${rating}</span>
      <div class="info">
        <h3>${escapeHTML(m.title)}</h3>
        <p class="year">${m.year || "개봉일 미정"}</p>
        <button class="${likeClass}" type="button">♥</button>
      </div>`;
    board.appendChild(card);
  }
  const count = document.getElementById("count");
  const likeCount = document.getElementById("likeCount");
  if (count) count.textContent = list.length + "편";
  if (likeCount) likeCount.textContent = liked.length;
  if (list.length === 0) {
    setState(board, "empty", "조건에 맞는 영화가 없습니다.");
  }
}


const searchInput = document.getElementById("q");
if (searchInput) {
  searchInput.addEventListener("keydown", async (e) => {
    if (e.key !== "Enter") return;
    const keyword = e.target.value.trim();
    const board = document.getElementById("board");
    if (!board) return;
    setState(board, "loading", "영화 목록을 불러오는 중입니다.");
    try {
      const url = keyword
        ? tmdbUrl("search/movie", { query: keyword })
        : tmdbUrl("movie/now_playing", { region: "KR" });
      const data = await fetchJSON(url);
      setState(board, "done", "");
      movies = data.results.map(toMovie);
      renderCards(getView());
    } catch (err) {
      setState(board, "error", "목록을 불러오지 못했습니다(" + err.message + ")");
    }
  });
}


const sortSelect = document.getElementById("sort");
if (sortSelect) {
  sortSelect.addEventListener("change", () => {
    renderCards(getView());
  });
}


const clearLikedBtn = document.getElementById("clearLiked");
if (clearLikedBtn) {
  clearLikedBtn.addEventListener("click", () => {
    liked.splice(0, liked.length);
    saveLiked(liked);
    renderCards(getView());
  });
}

const boardEl = document.getElementById("board");
if (boardEl) {
  boardEl.addEventListener("click", (e) => {
    const card = e.target.closest(".card");
    if (!card) return;
    const id = Number(card.getAttribute("data-id"));
    if (e.target.closest(".like")) {
      const i = liked.indexOf(id);
      if (i === -1) {
        liked.push(id);
      } else {
        liked.splice(i, 1);
      }
      saveLiked(liked);
      renderCards(getView());
      return;
    }
    location.href = `detail.html?id=${id}`;
  });
}

/* 과제 #3 코드를 재사용할 때, 바꿔야 하는 4 곳(STARTER.md 7절과 같음)
   1. 데이터: movies 대신 data.results.map(toMovie)로 만든 배열
   2. 찜 키: "liked" 대신 loadLiked, saveLiked(키 final-liked, web-hw3의 찜과 섞이지 않게)
   3. 찜 기준: 제목 대신 id(data-title ⇒ data-id). 속성값은 문자열이라 Number()로 바꿔 m.id와 비교합니다.
   4. 상세: <dialog> 대신 detail.html?id=영화번호로 이동(카드 안의 링크나 location.href).
      openDetail의 그리기 코드는 detail.js로 가져와 movie/{id} 응답으로 채웁니다.
   #3 renderCards의 평점 배지를 그대로 쓰면 평점 0이 "0"으로 보이니 위 카드처럼 "평점 없음"으로 바꿉니다. */
