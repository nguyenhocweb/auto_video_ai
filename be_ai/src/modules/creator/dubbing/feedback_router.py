from typing import List, Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from src.modules.shared.auth.dependencies import get_current_user
from src.modules.creator.dubbing.preference_feedback_helper import PreferenceFeedbackHelper

feedback_router = APIRouter(prefix="/feedback", tags=["Creator - Vietsub Feedback"])


class SubtitlePreferenceEditItem(BaseModel):
    zh: str = Field(..., min_length=1)
    ai_vi: str = Field(..., min_length=1)
    human_vi: str = Field(..., min_length=1)
    dur: float = Field(default=2.0, ge=0.2)
    spk: str = Field(default="S0")
    prev_vi: List[str] = Field(default_factory=list)
    plot_context: Optional[str] = None


class SubmitPreferenceFeedbackRequest(BaseModel):
    video_title: Optional[str] = ""
    genre: Optional[str] = "Đời thường / Phim ngắn"
    edits: List[SubtitlePreferenceEditItem] = Field(default_factory=list)


class SubmitPreferenceFeedbackResponse(BaseModel):
    saved_count: int
    total_jsonl_count: int


@feedback_router.post(
    "/preference",
    response_model=SubmitPreferenceFeedbackResponse,
    summary="Lưu bản sửa phụ đề tay của biên tập viên để tái huấn luyện AI",
)
async def submit_preference_feedback(
    payload: SubmitPreferenceFeedbackRequest,
    current_user: dict = Depends(get_current_user),
) -> SubmitPreferenceFeedbackResponse:
    res = await PreferenceFeedbackHelper.save_preference_pairs(
        user_id=str(current_user.get("id") or current_user.get("_id") or ""),
        video_title=payload.video_title or "",
        genre=payload.genre or "Đời thường / Phim ngắn",
        edits=[it.model_dump() for it in payload.edits],
    )
    return SubmitPreferenceFeedbackResponse(
        saved_count=int(res["saved_count"]),
        total_jsonl_count=int(res["total_jsonl_count"]),
    )
