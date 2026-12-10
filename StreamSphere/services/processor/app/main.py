from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import List
from collections import Counter

app = FastAPI(title="StreamSphere Media Processor", version="1.0.0")

class MediaMetadata(BaseModel):
    file_name: str = Field(min_length=1, max_length=255)
    mime_type: str
    size_bytes: int = Field(gt=0, le=20_000_000_000)
    duration_seconds: int = Field(gt=0, le=86_400)

class WatchEvent(BaseModel):
    content_id: str
    genre: str
    watched_seconds: int = Field(ge=0)

class RecommendationRequest(BaseModel):
    events: List[WatchEvent] = Field(default_factory=list)
    candidates: List[dict] = Field(default_factory=list)

@app.get("/health")
def health():
    return {"status": "ok", "service": "media-processor"}

@app.post("/media/validate")
def validate_media(media: MediaMetadata):
    if not media.mime_type.startswith("video/"):
        raise HTTPException(400, "Only video media is accepted")
    return {"valid": True, "file_name": media.file_name, "duration_seconds": media.duration_seconds,
            "size_mb": round(media.size_bytes / 1_000_000, 2), "pipeline": "sandbox-metadata"}

@app.post("/recommendations")
def recommendations(payload: RecommendationRequest):
    if not payload.candidates:
        return {"items": [], "strategy": "empty-catalog"}
    weights = Counter()
    for event in payload.events:
        weights[event.genre.lower()] += min(event.watched_seconds, 7200) or 1
    ranked = sorted(payload.candidates,
                    key=lambda c: (weights.get(str(c.get("genre", "")).lower(), 0),
                                   int(c.get("popularity", 0))), reverse=True)
    return {"items": ranked[:10], "strategy": "genre-affinity" if payload.events else "popular-fallback"}
