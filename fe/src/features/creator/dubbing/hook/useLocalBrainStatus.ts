import { useQuery } from "@tanstack/react-query";
import { dubbingService } from "../service/dubbing.service";

export const useLocalBrainStatus = () => {
  return useQuery({
    queryKey: ["local-brain-status"],
    queryFn: () => dubbingService.getLocalBrainStatus(),
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
};
