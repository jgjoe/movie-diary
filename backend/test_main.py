import importlib
import sys
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def gemini(monkeypatch):
    sdk = MagicMock()
    monkeypatch.setitem(sys.modules, "google.generativeai", sdk)
    return sdk


@pytest.fixture
def client(monkeypatch, gemini):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.setenv("TMDB_API_KEY", "test")
    monkeypatch.setattr("dotenv.load_dotenv", lambda: None)
    monkeypatch.delitem(sys.modules, "main", raising=False)
    with TestClient(importlib.import_module("main").app) as test_client:
        yield test_client


def test_health_without_gemini_key(client, gemini):
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert "gemini" not in response.text.lower()
    assert not gemini.mock_calls


@pytest.mark.parametrize("body", [{"diary": "비공개 일기"}, {"diary": ""}, None])
def test_recommendation_paused(client, gemini, monkeypatch, body):
    outbound = MagicMock()
    monkeypatch.setattr("requests.sessions.Session.request", outbound)
    response = client.post("/api/recommend-movie", json=body)
    assert response.status_code == 503
    assert "일시 중단" in response.json()["detail"]
    assert "기기 내" in response.json()["detail"]
    assert not gemini.mock_calls
    outbound.assert_not_called()


# --- /api/search-movies 엔드포인트 테스트 ---
def test_search_movies_success(client, monkeypatch):
    # Mocking requests.get for TMDB API calls
    def mock_requests_get(url, *args, **kwargs):
        class MockResponse:
            def __init__(self, json_data, status_code):
                self.json_data = json_data
                self.status_code = status_code
            def json(self):
                return self.json_data
            def raise_for_status(self):
                if self.status_code >= 400:
                    raise Exception(f"HTTP Error: {self.status_code}")
        
        if "search/movie" in url:
            return MockResponse({"results": [{"id": 101, "title": "Search Test Movie", "overview": "Search Overview", "poster_path": "/search.jpg", "vote_count": 1000, "vote_average": 7.5}]}, 200)
        return MockResponse({}, 404)

    import requests
    monkeypatch.setattr(requests, "get", mock_requests_get)

    response = client.get("/api/search-movies?query=test")
    assert response.status_code == 200
    data = response.json()
    assert "results" in data
    assert len(data["results"]) > 0
    assert data["results"][0]["title"] == "Search Test Movie"

def test_search_movies_empty_query(client):
    response = client.get("/api/search-movies?query=")
    assert response.status_code == 400
    assert response.json()["detail"] == "검색어가 비어있습니다."

# --- /api/movie-details/{movie_id} 엔드포인트 테스트 ---
def test_get_movie_details_success(client, monkeypatch):
    # Mocking requests.get for TMDB API calls
    def mock_requests_get(url, *args, **kwargs):
        class MockResponse:
            def __init__(self, json_data, status_code):
                self.json_data = json_data
                self.status_code = status_code
            def json(self):
                return self.json_data
            def raise_for_status(self):
                if self.status_code >= 400:
                    raise Exception(f"HTTP Error: {self.status_code}")
        
        if "movie/123" in url:
            return MockResponse({"id": 123, "title": "Detail Test Movie", "overview": "Detail Overview", "release_date": "2023-01-01", "vote_average": 8.0, "vote_count": 2000, "watch/providers": {"results": {"KR": {"link": "https://example.org/watch"}}}, "runtime": 120, "genres": [{"id": 1, "name": "Action"}], "credits": {"crew": [{"job": "Director", "name": "Test Director"}], "cast": [{"name": "Actor 1"}, {"name": "Actor 2"}]}}, 200)
        return MockResponse({}, 404)

    import requests
    monkeypatch.setattr(requests, "get", mock_requests_get)

    response = client.get("/api/movie-details/123")
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Detail Test Movie"
    assert "credits" in data
    assert data["watch/providers"]["results"]["KR"]["link"] == "https://example.org/watch"

def test_get_movie_details_not_found(client, monkeypatch):
    # Mocking requests.get to simulate 404 Not Found from TMDB
    def mock_requests_get(url, *args, **kwargs):
        class MockResponse:
            def __init__(self, json_data, status_code):
                self.json_data = json_data
                self.status_code = status_code
            def json(self):
                return self.json_data
            def raise_for_status(self):
                if self.status_code >= 400:
                    raise requests.exceptions.HTTPError(f"HTTP Error: {self.status_code}")
        
        return MockResponse({"status_code": 34, "status_message": "The resource you requested could not be found."}, 404)

    import requests
    monkeypatch.setattr(requests, "get", mock_requests_get)

    response = client.get("/api/movie-details/999999") # 존재하지 않는 영화 ID
    assert response.status_code == 500 # FastAPI가 HTTPException으로 변환
    assert "영화 상세 정보를 가져오는 중 오류가 발생했습니다." in response.json()["detail"]
