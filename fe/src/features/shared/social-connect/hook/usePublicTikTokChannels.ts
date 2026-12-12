import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/src/features/shared/auth/hook/useAuth";
import { publicSocialService } from "../service/public-social.service";

export const usePublicTikTokChannels = () => {
  const { isAuthenticated, isLoading } = useAuth();
  return useQuery({
    queryKey: ["public-tiktok-channels"],
    queryFn: () => publicSocialService.getTikTokChannels(),
    enabled: isAuthenticated && !isLoading,
    staleTime: 60 * 1000,
    retry: 1,
  });
};
