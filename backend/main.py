import os
import logging
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import requests

# 로깅 설정 (로그가 잘 보이도록 레벨과 포맷 설정)
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# .env 파일 로드
load_dotenv()

app = FastAPI()

# --- CORS 설정 ---
origins = [
    "http://localhost:3000",
    "http://localhost:5173",
    "https://jgjoe.github.io",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- API 키 설정 ---
tmdb_api_key = os.getenv("TMDB_API_KEY")

@app.post("/api/recommend-movie")
async def recommend_movie_endpoint():
    # 이전 버전의 요청도 본문을 읽거나 검증하지 않고 거절한다.
    raise HTTPException(
        status_code=503,
        detail="오늘극장 개편 준비로 일기 기반 영화 추천이 일시 중단되었습니다. 기기 내에서만 일기를 분석하는 방식으로 개편 중입니다.",
    )


@app.get("/api/search-movies")
async def search_movies(query: str):
    if not query.strip():
        raise HTTPException(status_code=400, detail="검색어가 비어있습니다.")

    url = "https://api.themoviedb.org/3/search/movie"
    try:
        response = requests.get(url, params={"api_key": tmdb_api_key, "query": query, "language": "ko-KR"}, timeout=10)
        response.raise_for_status()
        return {"results": response.json().get('results', [])}
    except requests.RequestException as error:
        logging.error("TMDB 영화 검색 API 오류: %s", type(error).__name__)
        raise HTTPException(status_code=500, detail="영화 검색 중 오류가 발생했습니다.") from error

@app.get("/api/movie-details/{movie_id}")
async def get_movie_details(movie_id: int):
    url = f"https://api.themoviedb.org/3/movie/{movie_id}?api_key={tmdb_api_key}&language=ko-KR&append_to_response=credits,watch/providers"
    try:
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        return response.json()
    except requests.RequestException as error:
        logging.error("TMDB 영화 상세 API 오류: %s", type(error).__name__)
        raise HTTPException(status_code=500, detail="영화 상세 정보를 가져오는 중 오류가 발생했습니다.") from error

@app.get("/")
def read_root():
    return {"status": "ok", "message": "영화 검색과 상세 조회는 정상 운영 중이며 일기 기반 추천은 개편 중입니다."}
