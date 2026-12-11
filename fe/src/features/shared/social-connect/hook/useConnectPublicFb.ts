import { useMutation, useQueryClient } from "@tanstack/react-query";
import { publicSocialService } from "../service/public-social.service";

export const useConnectPublicFb = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userToken: string) => publicSocialService.connectFb(userToken),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["public-fb-status"] });
      queryClient.invalidateQueries({ queryKey: ["public-fb-pages"] });
      queryClient.invalidateQueries({ queryKey: ["public-fb-page-videos"] });
      queryClient.invalidateQueries({ queryKey: ["public-fb-page-posts"] });
    },
  });
};
