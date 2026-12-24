import { useMutation } from "@tanstack/react-query";
import { dubbingService } from "../service/dubbing.service";
import { DubbingPreviewSourcePayload, DubbingPreviewSourceResponse } from "../type/dubbing.type";

export const usePreviewSourceVideo = () => {
  return useMutation<DubbingPreviewSourceResponse, Error, DubbingPreviewSourcePayload>({
    mutationFn: (payload: DubbingPreviewSourcePayload) => dubbingService.previewSourceVideo(payload),
  });
};
