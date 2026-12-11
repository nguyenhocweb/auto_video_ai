import { useQuery } from "@tanstack/react-query";
import { publicSocialService } from "../service/public-social.service";

export const usePublicFbPageVideos = (pageId?: string) => {
  return useQuery({
    queryKey: ["public-fb-page-videos", pageId],
    queryFn: () => publicSocialService.getFbPageVideos(pageId!),
    enabled: Boolean(pageId),
    staleTime: 60 * 1000,
    retry: 1,
  });
};

export const usePublicFbPagePosts = (pageId?: string) => {
  return useQuery({
    queryKey: ["public-fb-page-posts", pageId],
    queryFn: () => publicSocialService.getFbPagePosts(pageId!),
    enabled: Boolean(pageId),
    staleTime: 60 * 1000,
    retry: 1,
  });
};
