import { useQuery } from "@tanstack/react-query";
import { getDubbingScriptService } from "../service/dubbing.script.service";
import { DubbingScriptResponse } from "../type/dubbing.type";

export const useGetDubbingScript = (jobId: string | null) => {
  return useQuery<DubbingScriptResponse, Error>({
    queryKey: ["dubbing_script", jobId],
    queryFn: () => getDubbingScriptService(jobId as string),
    enabled: Boolean(jobId),
    staleTime: 60 * 1000,
    retry: 1,
  });
};
