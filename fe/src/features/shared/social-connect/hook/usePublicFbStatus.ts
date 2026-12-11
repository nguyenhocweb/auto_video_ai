import { useQuery } from "@tanstack/react-query";
import { publicSocialService } from "../service/public-social.service";

export const usePublicFbStatus = () => {
  return useQuery({
    queryKey: ["public-fb-status"],
    queryFn: () => publicSocialService.getFbTokenStatus(),
    staleTime: 60 * 1000,
    retry: 1,
  });
};
