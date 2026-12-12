export const extractErrorMessage = (error: any, defaultMessage = "Có lỗi xảy ra"): string => {
  if (typeof error === "string") return error;
  const detail = error?.response?.data?.detail;
  if (detail) {
    if (typeof detail === "string") {
      return detail;
    }
    if (Array.isArray(detail)) {
      const joined = detail
        .map((d: any) =>
          typeof d === "string"
            ? d
            : typeof d?.msg === "string"
              ? d.msg
              : typeof d?.message === "string"
                ? d.message
                : ""
        )
        .filter(Boolean)
        .join(", ");
      if (joined) return joined;
    } else if (typeof detail === "object") {
      if (typeof detail.msg === "string") return detail.msg;
      if (typeof detail.message === "string") return detail.message;
    }
  }
  const msg = error?.response?.data?.message;
  if (typeof msg === "string" && msg.trim()) return msg;
  if (typeof error?.message === "string" && error.message.trim()) return error.message;
  return defaultMessage;
};

