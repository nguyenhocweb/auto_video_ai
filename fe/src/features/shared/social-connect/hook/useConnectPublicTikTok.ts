import { useState } from "react";
import { publicSocialService } from "../service/public-social.service";

export const useConnectPublicTikTok = () => {
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);

  const connect = async () => {
    setIsConnecting(true);
    setConnectError(null);
    try {
      const res = await publicSocialService.getTikTokAuthUrl();
      if (res?.auth_url) {
        window.location.href = res.auth_url;
        return;
      }
      throw new Error("Không nhận được đường dẫn ủy quyền TikTok OAuth v2.");
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } }; message?: string };
      const msg =
        axiosErr?.response?.data?.detail ||
        axiosErr?.message ||
        "Không thể khởi tạo phiên kết nối TikTok lúc này.";
      setConnectError(msg);
      setIsConnecting(false);
    }
  };

  return { connect, isConnecting, connectError };
};
