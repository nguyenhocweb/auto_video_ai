const VN_TZ = "Asia/Ho_Chi_Minh";

export const toVnDatetimeLocalValue = (isoOrDate: string | Date): string => {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: VN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map: Record<string, string> = {};
  parts.forEach((p) => {
    map[p.type] = p.value;
  });
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`;
};

export const fromVnDatetimeLocalToIso = (localValue: string): string => {
  if (!localValue) return "";
  return localValue.length === 16 ? `${localValue}:00+07:00` : `${localValue}+07:00`;
};

export const getDefaultMeetingWindow = (): { startLocal: string; endLocal: string } => {
  const now = new Date();
  const start = new Date(now.getTime() + 30 * 60 * 1000);
  start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    startLocal: toVnDatetimeLocalValue(start),
    endLocal: toVnDatetimeLocalValue(end),
  };
};
