import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { updateDubbingScriptService } from "../service/dubbing.script.service";
import { DubbingScriptResponse, UpdateDubbingScriptPayload } from "../type/dubbing.type";

interface UpdateScriptVars {
  jobId: string;
  payload: UpdateDubbingScriptPayload;
}

export const useUpdateDubbingScript = (onSuccessCallback?: (data: DubbingScriptResponse) => void) => {
  const queryClient = useQueryClient();

  return useMutation<DubbingScriptResponse, Error, UpdateScriptVars>({
    mutationFn: ({ jobId, payload }) => updateDubbingScriptService(jobId, payload),
    onSuccess: (data, vars) => {
      toast.success(`Đã lưu kịch bản (${data.segments_count} đoạn thoại) và cập nhật file SRT/ASS!`);
      queryClient.setQueryData(["dubbing_script", vars.jobId], data);
      queryClient.invalidateQueries({ queryKey: ["dubbing_history"] });
      onSuccessCallback?.(data);
    },
    onError: (err: any) => {
      toast.error(`Lỗi lưu kịch bản: ${err?.response?.data?.detail || err.message}`);
    },
  });
};
