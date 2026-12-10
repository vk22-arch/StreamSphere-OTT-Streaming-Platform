from fastapi.testclient import TestClient
from app.main import app
client = TestClient(app)

def test_health():
    assert client.get("/health").json()["status"] == "ok"

def test_media_validation_success():
    r = client.post("/media/validate", json={"file_name":"clip.mp4","mime_type":"video/mp4","size_bytes":1024,"duration_seconds":30})
    assert r.status_code == 200 and r.json()["valid"] is True

def test_reject_non_video():
    r = client.post("/media/validate", json={"file_name":"song.mp3","mime_type":"audio/mpeg","size_bytes":1024,"duration_seconds":30})
    assert r.status_code == 400

def test_recommendation_fallback():
    r = client.post("/recommendations", json={"events":[],"candidates":[{"id":"a","genre":"Drama","popularity":5}]})
    assert r.json()["strategy"] == "popular-fallback"
