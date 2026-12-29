import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { resumeDubbingRenderService } from "../service/dubbing.script.service";
import { DubbingJobResponse, ResumeRenderFromScriptPayload } from "../type/dubbing.type";

interface ResumeRenderVars {
  jobId: string;
  payload: ResumeRenderFromScriptPayload;
}

export const useResumeDubbingRender = (onSuccessCallback?: (data: DubbingJobResponse) => void) => {
  const queryClient = useQueryClient();

  return useMutation<DubbingJobResponse, Error, ResumeRenderVars>({
    mutationFn: ({ jobId, payload }) => resumeDubbingRenderService(jobId, payload),
    onSuccess: (data, vars) => {
      toast.success("Đã duyệt kịch bản! Hệ thống đang chạy bước lồng tiếng & render video...");
      queryClient.invalidateQueries({ queryKey: ["dubbing_history"] });
      queryClient.invalidateQueries({ queryKey: ["dubbing_script", vars.jobId] });
      onSuccessCallback?.(data);
    },
    onError: (err: any) => {
      toast.error(`Không thể tiếp tục render: ${err?.response?.data?.detail || err.message}`);
    },
  });
};
