"use client";

import { useQuery } from "@tanstack/react-query";
import { getPaperTemplatesService } from "../service/automation.service";
import { PaperTemplatePreset } from "../type/automation.type";

export const useGetPaperTemplates = () => {
  return useQuery<{ presets: PaperTemplatePreset[] }, Error>({
    queryKey: ["creator", "automation-paper-templates"],
    queryFn: getPaperTemplatesService,
    staleTime: 60 * 1000,
    retry: 1,
  });
};
