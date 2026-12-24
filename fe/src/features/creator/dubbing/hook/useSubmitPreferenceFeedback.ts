import { useMutation } from "@tanstack/react-query";
import {
  dubbingFeedbackService,
  SubmitPreferenceFeedbackPayload,
  SubmitPreferenceFeedbackResponse,
} from "../service/dubbing.feedback.service";

export const useSubmitPreferenceFeedback = () => {
  return useMutation<SubmitPreferenceFeedbackResponse, Error, SubmitPreferenceFeedbackPayload>({
    mutationFn: (payload: SubmitPreferenceFeedbackPayload) =>
      dubbingFeedbackService.submitPreferenceFeedback(payload),
  });
};
