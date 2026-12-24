import datetime
from typing import List, Literal, Optional, Union
from pydantic import BaseModel, Field


class DubbingBlurBoxSchema(BaseModel):
    xmin: float = Field(..., ge=0.0, le=0.98)
    ymin: float = Field(..., ge=0.0, le=0.98)
    xmax: float = Field(..., ge=0.02, le=1.0)
    ymax: float = Field(..., ge=0.02, le=1.0)
    start_sec: Optional[float] = Field(default=None, ge=0.0)
    end_sec: Optional[float] = Field(default=None, ge=0.0)
    blur_radius: Optional[int] = Field(default=None, ge=8, le=45)
    always_on: bool = Field(default=True, description="True = che toàn video; False = bật theo timeline thoại")


class DubbingPreviewSourceRequest(BaseModel):
    video_url: str = Field(..., description="Link Douyin / TikTok / MP4 cần tải về xem khung")


class DubbingPreviewSourceResponse(BaseModel):
    resolved_video_url: str
    title: Optional[str] = None
    cover_url: Optional[str] = None
    width: int = 0
    height: int = 0
    duration: float = 0.0
    suggested_boxes: List[DubbingBlurBoxSchema] = Field(default_factory=list)


class SubtitleSegmentSchema(BaseModel):
    id: int = Field(..., description="Thứ tự đoạn thoại")
    start: float = Field(..., description="Thời điểm bắt đầu (giây)")
    end: float = Field(..., description="Thời điểm kết thúc (giây)")
    duration: float = Field(..., description="Độ dài đoạn thoại (giây)")
    text_origin: str = Field(..., description="Nội dung lời thoại gốc (tiếng Trung)")
    text_translated: str = Field(default="", description="Nội dung đã dịch (tiếng Việt)")


class DubbingTranscribeRequest(BaseModel):
    video_url: str = Field(..., description="Đường dẫn file video hoặc URL video cần bóc tách lời thoại")
    language: str = Field(default="zh", description="Ngôn ngữ gốc của video (zh, en, auto)")
    model_size: str = Field(default="base", description="Kích thước mô hình Faster-Whisper (tiny, base, small)")


class DubbingTranscribeResponse(BaseModel):
    video_url: str
    total_segments: int
    duration_total: float
    segments: List[SubtitleSegmentSchema]
    title: Optional[str] = None
    cover_url: Optional[str] = None
    resolved_video_url: Optional[str] = None


class DubbingTranslateRequest(BaseModel):
    segments: List[SubtitleSegmentSchema] = Field(..., description="Danh sách các đoạn cần dịch")
    source_lang: str = Field(default="zh-CN", description="Ngôn ngữ nguồn")
    target_lang: str = Field(default="vi", description="Ngôn ngữ đích")
    style_preset: Optional[str] = Field(default="natural_genz", description="Phong cách văn phong Vietsub")
    translation_mode: str = Field(default="local_agent", description="Động cơ dịch: 'local_agent' (0 API Key) hoặc 'cloud_pool'")
    video_title: Optional[str] = Field(default=None, description="Tiêu đề video để Planner nắm ngữ cảnh")


class DubbingTranslateResponse(BaseModel):
    segments: List[SubtitleSegmentSchema]


class DubbingRenderRequest(BaseModel):
    video_url: str = Field(..., description="URL hoặc đường dẫn file video gốc")
    segments: List[SubtitleSegmentSchema] = Field(..., description="Danh sách phụ đề đã được dịch/chỉnh sửa")
    mode: str = Field(default="both", description="Chế độ xử lý: 'vietsub' | 'dubbing' | 'both'")
    voice_source: str = Field(default="preset", description="Nguồn giọng: 'preset' (Offline .pt Hoài My/Nam Minh) hoặc 'profile' (OmniVoice Clone)")
    voice_preset: str = Field(default="vi-VN-HoaiMyNeural", description="Giọng mẫu Offline .pt: vi-VN-HoaiMyNeural (Hoài My) hoặc vi-VN-NamMinhNeural (Nam Minh)")
    voice_profile_id: Optional[str] = Field(default=None, description="ID hồ sơ giọng tùy chỉnh của người dùng (nếu có)")
    bgm_volume: float = Field(default=0.18, description="Âm lượng nhạc nền/thoại gốc (0.0 đến 1.0)")
    voice_volume: float = Field(default=1.0, description="Âm lượng giọng thuyết minh tiếng Việt (0.5 đến 2.0)")
    remove_subtitles: bool = Field(default=True, description="Xóa sạch phụ đề cứng tiếng Trung gốc bằng AI Inpainting")
    blur_mode: Literal["auto", "manual"] = Field(default="auto", description="Chế độ che chữ: 'auto' (AI tự dò) hoặc 'manual' (kéo thả khung)")
    manual_blur_boxes: List[DubbingBlurBoxSchema] = Field(default_factory=list, description="Danh sách khung che mờ thủ công")
    blur_radius: int = Field(default=22, ge=8, le=45, description="Độ mờ Gaussian sigma (8..45)")
    resolved_video_url: Optional[str] = Field(default=None, description="Đường dẫn cache /download/src_xxx.mp4 nếu đã tải trước")
    font_size: int = Field(default=31, description="Cỡ chữ phụ đề ASS (20 đến 45, mặc định 31)")
    bgm_ids: List[str] = Field(default_factory=list, description="Danh sách ID nhạc nền BGM từ Kho Nhạc Nền")
    bgm_loop: bool = Field(default=True, description="Lặp đi lặp lại danh sách nhạc nền cho hết video")
    adaptive_video_speed: bool = Field(default=False, description="Tự giảm tốc độ video cục bộ khớp giọng đọc tự nhiên")
    min_video_speed: float = Field(default=0.65, ge=0.50, le=0.95, description="Sàn tốc độ video tối thiểu (0.55 - 0.75)")
    keep_orig_audio: bool = Field(default=True, description="Giữ âm thanh gốc video (tự hạ nhỏ khi có giọng đọc)")
    orig_audio_volume: float = Field(default=0.90, ge=0.0, le=1.0, description="Âm lượng gốc khi không có giọng đọc (0.0 - 1.0)")
    orig_audio_duck_volume: float = Field(default=0.18, ge=0.0, le=0.60, description="Âm lượng gốc khi đang có giọng đọc (0.0 - 0.6)")
    title: Optional[str] = Field(default=None, description="Tiêu đề video hiển thị (nếu có)")
    cover_url: Optional[str] = Field(default=None, description="Ảnh bìa video (nếu có)")


class AutoDubbingFromUrlRequest(BaseModel):
    url: str = Field(..., description="Đường link video Douyin / TikTok hoặc URL video MP4")
    mode: str = Field(default="both", description="Chế độ: 'both' | 'vietsub' | 'dubbing' | 'download_only'")
    voice_source: str = Field(default="preset", description="Nguồn giọng: 'preset' (Offline .pt) hoặc 'profile' (OmniVoice Clone)")
    voice_preset: str = Field(default="vi-VN-HoaiMyNeural", description="Tên giọng đọc mẫu Offline .pt")
    voice_profile_id: Optional[str] = Field(default=None, description="ID hồ sơ giọng cá nhân")
    voice_name: Optional[str] = Field(default=None, description="Tên giọng đọc hiển thị")
    remove_subtitles: bool = Field(default=True, description="Tự động xóa phụ đề cứng gốc")
    blur_mode: Literal["auto", "manual"] = Field(default="auto", description="Chế độ che chữ: 'auto' (AI tự dò) hoặc 'manual' (kéo thả khung)")
    manual_blur_boxes: List[DubbingBlurBoxSchema] = Field(default_factory=list, description="Danh sách khung che mờ thủ công")
    blur_radius: int = Field(default=22, ge=8, le=45, description="Độ mờ Gaussian sigma (8..45)")
    resolved_video_url: Optional[str] = Field(default=None, description="Đường dẫn cache /download/src_xxx.mp4 nếu đã tải trước")
    bgm_volume: float = Field(default=0.18, description="Âm lượng nhạc nền")
    voice_volume: float = Field(default=1.0, description="Âm lượng thuyết minh")
    font_size: int = Field(default=31, description="Cỡ chữ phụ đề ASS (20 đến 45, mặc định 31)")
    style_preset: str = Field(default="natural_genz", description="Phong cách văn phong Vietsub")
    translation_mode: str = Field(default="local_agent", description="Động cơ dịch: 'local_agent' (0 API Key) hoặc 'cloud_pool'")
    bgm_ids: List[str] = Field(default_factory=list, description="Danh sách ID nhạc nền BGM từ Kho Nhạc Nền")
    bgm_loop: bool = Field(default=True, description="Lặp đi lặp lại danh sách nhạc nền cho hết video")
    adaptive_video_speed: bool = Field(default=False, description="Tự giảm tốc độ video cục bộ khớp giọng đọc tự nhiên")
    min_video_speed: float = Field(default=0.65, ge=0.50, le=0.95, description="Sàn tốc độ video tối thiểu (0.55 - 0.75)")
    keep_orig_audio: bool = Field(default=True, description="Giữ âm thanh gốc video (tự hạ nhỏ khi có giọng đọc)")
    orig_audio_volume: float = Field(default=0.90, ge=0.0, le=1.0, description="Âm lượng gốc khi không có giọng đọc (0.0 - 1.0)")
    orig_audio_duck_volume: float = Field(default=0.18, ge=0.0, le=0.60, description="Âm lượng gốc khi đang có giọng đọc (0.0 - 0.6)")
    title: Optional[str] = Field(default=None, description="Tiêu đề tùy chỉnh (nếu có)")


class DubbingCleanVideoRequest(BaseModel):
    video_url: str = Field(..., description="URL hoặc đường dẫn video cần xóa phụ đề cứng")
    ymin_ratio: float = Field(default=0.70, description="Tọa độ Y bắt đầu vùng phụ đề (0.0 đến 1.0)")
    ymax_ratio: float = Field(default=0.92, description="Tọa độ Y kết thúc vùng phụ đề (0.0 đến 1.0)")


class DubbingJobResponse(BaseModel):
    id: str
    user_id: str
    title: Optional[str] = None
    cover_url: Optional[str] = None
    source_url: Optional[str] = None
    video_url: Optional[str] = None
    mode: str
    status: str
    progress_step: Optional[str] = None
    progress_percent: Optional[int] = 0
    voice_source: Optional[str] = "preset"
    voice_preset: Optional[str] = None
    voice_profile_id: Optional[str] = None
    voice_name: Optional[str] = None
    bgm_volume: Optional[float] = 0.18
    voice_volume: Optional[float] = 1.0
    segments_count: Optional[int] = 0
    output_video_url: Optional[str] = None
    cloudinary_url: Optional[str] = None
    cloudinary_public_id: Optional[str] = None
    subtitle_srt_url: Optional[str] = None
    subtitle_ass_url: Optional[str] = None
    error_message: Optional[str] = None
    remove_subtitles: Optional[bool] = True
    blur_mode: Optional[str] = "auto"
    font_size: Optional[int] = 31
    bgm_ids: List[str] = Field(default_factory=list)
    bgm_loop: bool = True
    bgm_names: List[str] = Field(default_factory=list)
    adaptive_video_speed: bool = False
    min_video_speed: Optional[float] = 0.65
    keep_orig_audio: bool = True
    orig_audio_volume: Optional[float] = 0.90
    orig_audio_duck_volume: Optional[float] = 0.18
    warped_duration_sec: Optional[float] = None
    avg_video_speed: Optional[float] = None
    created_at: Union[str, datetime.datetime]
    updated_at: Optional[Union[str, datetime.datetime]] = None


class TranslateContentRequest(BaseModel):
    title: Optional[str] = Field(default="", description="Tiêu đề cần dịch")
    caption: Optional[str] = Field(default="", description="Mô tả / nội dung cần dịch")


class TranslateContentResponse(BaseModel):
    title: str = Field(default="", description="Tiêu đề đã dịch")
    caption: str = Field(default="", description="Mô tả đã dịch")

