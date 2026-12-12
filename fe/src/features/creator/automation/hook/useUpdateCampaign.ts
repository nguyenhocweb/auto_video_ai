"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { extractErrorMessage } from "@/src/core/lib/errorHandle";
import { updateCampaignService } from "../service/automation.service";
import {
  AutomationCampaign,
  AutomationCampaignListResponse,
  AutomationCampaignUpdatePayload,
} from "../type/automation.type";

interface UpdateParams {
  campaignId: string;
  payload: AutomationCampaignUpdatePayload;
}

export const useUpdateCampaign = () => {
  const queryClient = useQueryClient();

  return useMutation<AutomationCampaign, Error, UpdateParams>({
    mutationFn: ({ campaignId, payload }) => updateCampaignService(campaignId, payload),
    onSuccess: (data, variables) => {
      queryClient.setQueryData<AutomationCampaignListResponse>(
        ["creator", "automation-campaigns"],
        (prev) =>
          prev
            ? {
                ...prev,
                campaigns: prev.campaigns.map((item) => (item.id === data.id ? data : item)),
              }
            : prev
      );
      queryClient.invalidateQueries({ queryKey: ["creator", "automation-campaigns"] });

      if (variables.payload.paper_template?.enabled && !data.paper_template?.enabled) {
        toast.warning(
          "Backend đang chạy chưa có trường cấu hình Khung Nền Giấy (cần khởi động lại server Python để lưu vào DB)!"
        );
        return;
      }
      toast.success(`Đã cập nhật chiến dịch "${data.name}" thành công!`);
    },
    onError: (error: unknown) => {
      toast.error(extractErrorMessage(error, "Không thể cập nhật chiến dịch"));
    },
  });
};

