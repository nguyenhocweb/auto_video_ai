import { useQuery } from "@tanstack/react-query";
import { publicSocialService } from "../service/public-social.service";

export const usePublicTikTokChannels = () => {
  return useQuery({
    queryKey: ["public-tiktok-channels"],
    queryFn: () => publicSocialService.getTikTokChannels(),
    staleTime: 60 * 1000,
    retry: 1,
  });
};
