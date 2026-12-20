/* app.js
   페이지: 플러스원 - 우리 동네 영화관 찾기
   검색 시 API의 모든 페이지를 불러온 뒤 전체 데이터에서 검색합니다.
*/

const resultElement = document.getElementById("result");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const resetSearchButton = document.getElementById("reset-search");
const pageSizeSelect = document.getElementById("page-size");
const reloadButton = document.getElementById("reload-button");
const prevButton = document.getElementById("prev-button");
const nextButton = document.getElementById("next-button");
const paginationLabel = document.getElementById("pagination-label");
const pageIndicator = document.getElementById("page-indicator");
const resultSummary = document.getElementById("result-summary");

const theaterState = {
  page: 1,
  pageSize: Number(pageSizeSelect.value),
  totalCount: 0,
  items: [],
  allItems: null,
  filteredItems: [],
  keyword: "",
  searchMode: false,
  loading: false
};

function displayValue(value) {
  return value ? escapeHTML(value) : "정보 없음";
}

function renderTheaters(items) {
  if (items.length === 0) {
    resultElement.innerHTML = "";
    setState(resultElement, "empty", "조건에 맞는 영화상영관이 없습니다.");
    return;
  }

  setState(resultElement, "done", "");
  resultElement.innerHTML = items.map(function (theater) {
    const address = theater.roadAddress || theater.lotAddress;
    return `
      <article class="theater-card">
        <div class="card-topline">
          <span class="card-label">MOVIE THEATER</span>
          <span class="status-code">영업상태 코드: ${displayValue(theater.statusCode)}</span>
        </div>
        <h3>${displayValue(theater.name)}</h3>
        <dl class="theater-info">
          <div><dt>도로명 주소</dt><dd>${displayValue(theater.roadAddress)}</dd></div>
          <div><dt>지번 주소</dt><dd>${displayValue(theater.lotAddress)}</dd></div>
          <div><dt>인허가 일자</dt><dd>${displayValue(theater.permitDate)}</dd></div>
          <div><dt>데이터 갱신 시점</dt><dd>${displayValue(theater.updatePoint)}</dd></div>
        </dl>
        ${address ? `<a class="map-search" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}" target="_blank" rel="noopener noreferrer">지도에서 주소 보기 ↗</a>` : ""}
      </article>
    `;
  }).join("");
}

function currentPageItems() {
  if (theaterState.searchMode) {
    const start = (theaterState.page - 1) * theaterState.pageSize;
    return theaterState.filteredItems.slice(start, start + theaterState.pageSize);
  }
  return theaterState.items;
}

function updatePagination() {
  const count = theaterState.searchMode
    ? theaterState.filteredItems.length
    : theaterState.totalCount;
  const totalPages = Math.max(1, Math.ceil(count / theaterState.pageSize));

  prevButton.disabled = theaterState.loading || theaterState.page <= 1;
  nextButton.disabled = theaterState.loading || theaterState.page >= totalPages;
  paginationLabel.textContent = theaterState.page + "페이지";
  pageIndicator.textContent = theaterState.page + " / " + totalPages + " 페이지";
}

function renderCurrentView() {
  const items = currentPageItems();
  renderTheaters(items);

  if (theaterState.searchMode) {
    const total = theaterState.filteredItems.length;
    const start = total === 0 ? 0 : (theaterState.page - 1) * theaterState.pageSize + 1;
    const end = Math.min(theaterState.page * theaterState.pageSize, total);
    resultSummary.textContent =
      '"' + theaterState.keyword + '" 검색 결과: 전체 ' +
      theaterState.allItems.length.toLocaleString("ko-KR") + "개 중 " +
      total.toLocaleString("ko-KR") + "개를 찾았습니다. " +
      (total ? start + "–" + end + "개 표시" : "");
  } else {
    const start = theaterState.totalCount === 0
      ? 0
      : (theaterState.page - 1) * theaterState.pageSize + 1;
    const end = Math.min(theaterState.page * theaterState.pageSize, theaterState.totalCount);
    resultSummary.textContent =
      "전체 " + theaterState.totalCount.toLocaleString("ko-KR") +
      "개 중 " + start + "–" + end + "개를 표시합니다.";
  }

  updatePagination();
}

function filterAllTheaters(keyword) {
  const normalizedKeyword = keyword.toLocaleLowerCase();
  theaterState.filteredItems = theaterState.allItems.filter(function (theater) {
    const searchableText = [
      theater.name,
      theater.roadAddress,
      theater.lotAddress,
      theater.statusCode
    ].join(" ").toLocaleLowerCase();
    return searchableText.includes(normalizedKeyword);
  });
  theaterState.page = 1;
  theaterState.searchMode = true;
  renderCurrentView();
}

async function runGlobalSearch() {
  const keyword = searchInput.value.trim();
  if (!keyword) {
    theaterState.keyword = "";
    theaterState.searchMode = false;
    theaterState.page = 1;
    renderCurrentView();
    return;
  }

  theaterState.keyword = keyword;
  theaterState.loading = true;
  searchForm.querySelector('button[type="submit"]').disabled = true;
  resetSearchButton.disabled = true;
  reloadButton.disabled = true;
  prevButton.disabled = true;
  nextButton.disabled = true;

  resultElement.innerHTML = "";
  setState(resultElement, "loading", "전체 영화상영관 데이터를 불러오는 중입니다.");
  resultSummary.textContent = "전체 페이지를 검색할 수 있도록 데이터를 모으고 있습니다.";

  try {
    if (!theaterState.allItems) {
      const response = await fetchAllTheaters(function (loaded, total) {
        resultSummary.textContent =
          "전체 데이터 불러오는 중... " + loaded + " / " + total + "페이지";
      });
      theaterState.allItems = response.items;
      theaterState.totalCount = response.totalCount;
    }

    filterAllTheaters(keyword);
  } catch (error) {
    resultElement.innerHTML = "";
    setState(resultElement, "error", "전체 데이터를 불러오지 못했습니다: " + error.message);
    resultSummary.textContent = "네트워크 또는 API 응답을 확인한 뒤 다시 시도해 주세요.";
  } finally {
    theaterState.loading = false;
    searchForm.querySelector('button[type="submit"]').disabled = false;
    resetSearchButton.disabled = false;
    reloadButton.disabled = false;
    updatePagination();
  }
}

async function loadTheaters() {
  theaterState.loading = true;
  setState(resultElement, "loading", "영화상영관 데이터를 불러오는 중입니다.");
  resultSummary.textContent = "데이터를 불러오는 중입니다.";

  try {
    const response = await fetchTheaters(theaterState.page, theaterState.pageSize);
    theaterState.items = response.items;
    theaterState.totalCount = response.totalCount;
    renderCurrentView();
  } catch (error) {
    theaterState.items = [];
    theaterState.totalCount = 0;
    resultElement.innerHTML = "";
    setState(resultElement, "error", "오류: " + error.message);
    resultSummary.textContent = "데이터를 불러오지 못했습니다.";
    updatePagination();
  } finally {
    theaterState.loading = false;
    updatePagination();
  }
}

searchForm.addEventListener("submit", function (event) {
  event.preventDefault();
  runGlobalSearch();
});

resetSearchButton.addEventListener("click", function () {
  searchInput.value = "";
  theaterState.keyword = "";
  theaterState.searchMode = false;
  theaterState.page = 1;
  renderCurrentView();
});

pageSizeSelect.addEventListener("change", function () {
  theaterState.pageSize = Number(pageSizeSelect.value);
  theaterState.page = 1;
  if (theaterState.searchMode) {
    renderCurrentView();
  } else {
    loadTheaters();
  }
});

reloadButton.addEventListener("click", function () {
  theaterState.allItems = null;
  if (theaterState.searchMode && theaterState.keyword) {
    runGlobalSearch();
  } else {
    loadTheaters();
  }
});

prevButton.addEventListener("click", function () {
  if (theaterState.page > 1) {
    theaterState.page -= 1;
    if (theaterState.searchMode) renderCurrentView();
    else loadTheaters();
  }
});

nextButton.addEventListener("click", function () {
  const count = theaterState.searchMode
    ? theaterState.filteredItems.length
    : theaterState.totalCount;
  const totalPages = Math.ceil(count / theaterState.pageSize);

  if (theaterState.page < totalPages) {
    theaterState.page += 1;
    if (theaterState.searchMode) renderCurrentView();
    else loadTheaters();
  }
});

loadTheaters();
