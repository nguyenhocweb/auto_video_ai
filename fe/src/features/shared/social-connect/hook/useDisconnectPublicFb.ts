import { useMutation, useQueryClient } from "@tanstack/react-query";
import { publicSocialService } from "../service/public-social.service";

export const useDisconnectPublicFb = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => publicSocialService.disconnectFbSession(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["public-fb-status"] });
      queryClient.invalidateQueries({ queryKey: ["public-fb-pages"] });
      queryClient.invalidateQueries({ queryKey: ["public-fb-page-videos"] });
      queryClient.invalidateQueries({ queryKey: ["public-fb-page-posts"] });
    },
  });
};
