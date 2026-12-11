import { useQuery } from "@tanstack/react-query";
import { publicSocialService } from "../service/public-social.service";

export const usePublicFbPages = () => {
  return useQuery({
    queryKey: ["public-fb-pages"],
    queryFn: () => publicSocialService.getFbPages(false),
    staleTime: 60 * 1000,
    retry: 1,
  });
};
