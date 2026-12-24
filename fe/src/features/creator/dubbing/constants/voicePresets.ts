export interface OfflineVoicePresetItem {
  id: string;
  type: "preset";
  name: string;
  fullName: string;
  badge: string;
  gender: "Nữ" | "Nam";
  desc: string;
  isPreset: true;
}

export const OFFLINE_VOICE_PRESETS: OfflineVoicePresetItem[] = [
  {
    id: "vi-VN-HoaiMyNeural",
    type: "preset",
    name: "Hoài My",
    fullName: "Hoài My (Nữ Truyền Cảm • Offline .pt)",
    badge: "Offline .pt • 0% mất tiếng",
    gender: "Nữ",
    desc: "OmniVoice cục bộ — dịu dàng, tin tức & vlog",
    isPreset: true,
  },
  {
    id: "tddd_offline",
    type: "preset",
    name: "Nữ Review Phim (TDDD)",
    fullName: "Nữ Review Phim (TDDD • Offline .pt)",
    badge: "Offline .pt • Giọng Phim Mẫu",
    gender: "Nữ",
    desc: "Trích xuất từ video mẫu (~235 Hz) — kịch tính, kể chuyện",
    isPreset: true,
  },
  {
    id: "vi-VN-NamMinhNeural",
    type: "preset",
    name: "Nam Minh",
    fullName: "Nam Minh (Nam Trầm Ấm • Offline .pt)",
    badge: "Offline .pt • 0% mất tiếng",
    gender: "Nam",
    desc: "OmniVoice cục bộ — trầm ấm, review phim",
    isPreset: true,
  },
];

export function formatOfflinePresetName(voicePreset?: string): string {
  const key = (voicePreset || "").toLowerCase();
  if (key.includes("tddd")) return "Nữ Review Phim (TDDD)";
  if (key.includes("hoaimy")) return "Hoài My (Nữ Truyền Cảm)";
  if (key.includes("namminh") || key.includes("nam")) return "Nam Minh (Nam Trầm Ấm)";
  return "Hoài My (Nữ Truyền Cảm)";
}
