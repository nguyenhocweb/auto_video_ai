const SESSION_STORAGE_KEY = "gn_public_connect_session_id";

/**
 * Tạo và lưu mã phiên ẩn danh cục bộ để cô lập kết nối kênh trên trình duyệt
 * cho nhà phát triển / người kiểm duyệt khi truy cập không cần đăng nhập.
 */
export function getOrCreatePublicSessionId(): string {
  if (typeof window === "undefined") {
    return "pub_ssr_default";
  }

  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }

    const randomPart =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replace(/-/g, "").slice(0, 20)
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    const nextId = `pub_${randomPart}`;
    window.localStorage.setItem(SESSION_STORAGE_KEY, nextId);
    return nextId;
  } catch {
    return "pub_fallback_session";
  }
}
