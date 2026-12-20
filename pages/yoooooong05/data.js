/* data.js
   행정안전부 문화_영화상영관 조회서비스 요청 및 응답 데이터 정리
   API 대표 주소: https://apis.data.go.kr/1741000/movie_theaters/info
*/

// 응답 객체 안에서 실제 영화상영관 목록 배열을 찾아냅니다.
// 포털의 응답 포장 형태가 달라져도 주요 필드명을 기준으로 탐색합니다.
function findTheaterRows(data) {
  const likelyFields = [
    "BPLC_NM", "bplcNm", "LOTNO_ADDR", "lotnoAddr",
    "ROAD_NM_ADDR", "roadNmAddr", "SALS_STTS_CD", "salsSttsCd"
  ];
  let bestRows = [];
  let bestScore = 0;
  const visited = new Set();

  function walk(value) {
    if (!value || typeof value !== "object" || visited.has(value)) return;
    visited.add(value);

    if (Array.isArray(value)) {
      const objectRows = value.filter(function (item) {
        return item && typeof item === "object" && !Array.isArray(item);
      });
      if (objectRows.length > 0) {
        const score = objectRows.reduce(function (sum, row) {
          return sum + likelyFields.filter(function (field) {
            return Object.prototype.hasOwnProperty.call(row, field);
          }).length;
        }, 0);
        if (score > bestScore) {
          bestScore = score;
          bestRows = objectRows;
        }
      }
      value.forEach(walk);
      return;
    }

    Object.keys(value).forEach(function (key) {
      walk(value[key]);
    });
  }

  walk(data);
  return bestRows;
}

function readField(row, names) {
  for (const name of names) {
    if (row[name] !== undefined && row[name] !== null && String(row[name]).trim() !== "") {
      return String(row[name]).trim();
    }
  }
  return "";
}

function normalizeTheater(row) {
  return {
    name: readField(row, ["BPLC_NM", "bplcNm", "businessName", "name"]),
    roadAddress: readField(row, ["ROAD_NM_ADDR", "roadNmAddr", "RDNWHLADDR", "roadAddress"]),
    lotAddress: readField(row, ["LOTNO_ADDR", "lotnoAddr", "LNM_ADDR", "lotAddress"]),
    statusCode: readField(row, ["SALS_STTS_CD", "salsSttsCd", "statusCode"]),
    permitDate: readField(row, ["LCPMT_YMD", "lcpmtymd", "permitDate"]),
    updatePoint: readField(row, ["DAT_UPDT_PNT", "datUpdtPnt", "updatePoint"]),
    raw: row
  };
}

function findTotalCount(data, fallback) {
  const possibleNames = ["totalCount", "TOTAL_COUNT", "totalCnt", "TOTAL_CNT", "totCnt"];
  function walk(value) {
    if (!value || typeof value !== "object") return null;
    for (const name of possibleNames) {
      if (value[name] !== undefined && value[name] !== null && value[name] !== "") {
        const number = Number(value[name]);
        if (Number.isFinite(number)) return number;
      }
    }
    for (const key of Object.keys(value)) {
      const found = walk(value[key]);
      if (found !== null) return found;
    }
    return null;
  }
  return walk(data) ?? fallback;
}

async function fetchTheaters(page, pageSize) {
  const key = getKey("DATA_GO_KR_KEY");
  if (!key) {
    throw new Error("이 폴더의 keys.js에 DATA_GO_KR_KEY를 입력해 주세요.");
  }

  const params = new URLSearchParams({
    serviceKey: key,
    pageNo: String(page),
    numOfRows: String(pageSize),
    returnType: "json"
  });

  const url = "https://apis.data.go.kr/1741000/movie_theaters/info?" + params.toString();
  const data = await fetchJSON(url);
  const rows = findTheaterRows(data);

  // 응답에 오류 정보가 들어왔는데 목록이 없는 경우, 원본 구조를 확인할 수 있도록 안내합니다.
  if (rows.length === 0) {
    throw new Error("응답에서 영화상영관 목록을 찾지 못했습니다. F12 Console에서 API 응답 구조를 확인해 주세요.");
  }

  return {
    items: rows.map(normalizeTheater),
    totalCount: findTotalCount(data, rows.length),
    raw: data
  };
}


// 전체 페이지를 순회해 모든 영화상영관 데이터를 가져옵니다.
// 검색할 때만 호출하므로 첫 화면의 초기 로딩은 기존처럼 빠르게 유지됩니다.
async function fetchAllTheaters(onProgress) {
  const firstPage = await fetchTheaters(1, 100);
  const allItems = firstPage.items.slice();
  const totalPages = Math.ceil(firstPage.totalCount / 100);

  if (onProgress) onProgress(1, totalPages);

  // 한 번에 너무 많은 요청을 보내지 않도록 5페이지씩 묶어서 요청합니다.
  const batchSize = 5;
  for (let startPage = 2; startPage <= totalPages; startPage += batchSize) {
    const pageNumbers = [];
    for (let page = startPage; page < startPage + batchSize && page <= totalPages; page++) {
      pageNumbers.push(page);
    }

    const responses = await Promise.all(
      pageNumbers.map(function (page) {
        return fetchTheaters(page, 100);
      })
    );

    responses.forEach(function (response) {
      allItems.push(...response.items);
    });

    if (onProgress) {
      onProgress(Math.min(startPage + pageNumbers.length - 1, totalPages), totalPages);
    }
  }

  return {
    items: allItems,
    totalCount: firstPage.totalCount
  };
}
