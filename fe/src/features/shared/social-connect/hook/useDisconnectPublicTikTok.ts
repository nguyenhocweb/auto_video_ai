import { useMutation, useQueryClient } from "@tanstack/react-query";
import { publicSocialService } from "../service/public-social.service";

export const useDisconnectPublicTikTok = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (channelId: string) =>
      publicSocialService.disconnectTikTokChannel(channelId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["public-tiktok-channels"] });
      queryClient.invalidateQueries({ queryKey: ["public-tiktok-videos"] });
    },
  });
};
