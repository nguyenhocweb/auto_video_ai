import { useQuery } from "@tanstack/react-query";
import { publicSocialService } from "../service/public-social.service";

export const usePublicTikTokVideos = (channelId?: string) => {
  return useQuery({
    queryKey: ["public-tiktok-videos", channelId],
    queryFn: () => publicSocialService.getTikTokChannelVideos(channelId!),
    enabled: Boolean(channelId),
    staleTime: 60 * 1000,
    retry: 1,
  });
};
