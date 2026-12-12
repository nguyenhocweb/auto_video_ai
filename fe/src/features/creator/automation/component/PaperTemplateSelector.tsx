"use client";

import React from "react";
import { FaBorderAll, FaCheck, FaFilm, FaRegStickyNote } from "react-icons/fa";
import {
  PaperTemplateAspectRatio,
  PaperTemplateConfig,
  PaperTemplateStyle,
} from "../type/automation.type";
import { useGetPaperTemplates } from "../hook/useGetPaperTemplates";

interface PaperTemplateSelectorProps {
  value: PaperTemplateConfig;
  onChange: (next: PaperTemplateConfig) => void;
}

const CLOUDINARY_FALLBACK_URLS: Record<
  PaperTemplateStyle,
  Record<PaperTemplateAspectRatio, string>
> = {
  plain: {
    "9:16":
      "https://res.cloudinary.com/dwbzexuqd/image/upload/w_420,q_auto,f_auto/v1797067149/video_ai/templates/nobody_is_perfect_paper/template_9x16.png",
    "1:1":
      "https://res.cloudinary.com/dwbzexuqd/image/upload/w_420,q_auto,f_auto/v1797067147/video_ai/templates/nobody_is_perfect_paper/template_1x1.png",
  },
  grid: {
    "9:16":
      "https://res.cloudinary.com/dwbzexuqd/image/upload/w_420,q_auto,f_auto/v1797067151/video_ai/templates/nobody_is_perfect_paper/template_grid_9x16.png",
    "1:1":
      "https://res.cloudinary.com/dwbzexuqd/image/upload/w_420,q_auto,f_auto/v1797067150/video_ai/templates/nobody_is_perfect_paper/template_grid_1x1.png",
  },
};

const TEMPLATE_OPTIONS: {
  style: PaperTemplateStyle;
  title: string;
  desc: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    style: "plain",
    title: "Mẫu 1: Giấy Trơn Tự Nhiên",
    desc: "Nền giấy kem trơn sạch nét, làm nổi bật nhân vật & video bên phải.",
    badge: "Cổ điển",
    icon: FaRegStickyNote,
  },
  {
    style: "grid",
    title: "Mẫu 2: Giấy Kẻ Ô (Sọc Dọc & Ngang)",
    desc: "Nền giấy kẻ ô vuông vở học sinh, giúp xoay vòng khác biệt hoàn toàn.",
    badge: "Kẻ ô ly",
    icon: FaBorderAll,
  },
];

export const PaperTemplateSelector: React.FC<PaperTemplateSelectorProps> = ({
  value,
  onChange,
}) => {
  const { data: templatesData } = useGetPaperTemplates();
  const isVertical = value.aspect_ratio === "9:16";
  const ratioKey: PaperTemplateAspectRatio = isVertical ? "9:16" : "1:1";

  const handleToggle = () => {
    onChange({ ...value, enabled: !value.enabled });
  };

  const handleSelectStyle = (style: PaperTemplateStyle) => {
    onChange({ ...value, enabled: true, style });
  };

  const handleSelectRatio = (aspect_ratio: PaperTemplateAspectRatio) => {
    onChange({ ...value, aspect_ratio });
  };

  return (
    <div className="rounded-xl border border-amber-200/90 bg-amber-50/40 p-3.5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold text-gray-900 text-xs flex items-center gap-1.5">
            <FaFilm className="text-amber-600 text-xs" />
            <span>Ghép Khung Nền Giấy Meme (“Nobody is perfect”)</span>
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">
            Tự động đưa video cào mới mỗi ngày vào khung bên phải, chọn 1 trong 2 mẫu nền giấy phía dưới.
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggle}
          aria-pressed={value.enabled}
          className={`w-10 h-5 flex items-center rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
            value.enabled ? "bg-amber-600" : "bg-gray-300"
          }`}
        >
          <span
            className={`bg-white w-4 h-4 rounded-full shadow-sm transform transition-transform ${
              value.enabled ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {value.enabled && (
        <div className="space-y-3 pt-2 border-t border-amber-200/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-gray-700">Tỷ lệ khung xuất:</span>
            <div className="inline-flex rounded-lg border border-amber-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => handleSelectRatio("9:16")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  isVertical
                    ? "bg-stone-900 text-white"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                9:16 Dọc (Reels / Shorts)
              </button>
              <button
                type="button"
                onClick={() => handleSelectRatio("1:1")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  !isVertical
                    ? "bg-stone-900 text-white"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                1:1 Vuông (FB Feed)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TEMPLATE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = value.style === opt.style;
              const apiPreset = templatesData?.presets?.find((p) => p.style === opt.style);
              const imgUrl =
                apiPreset?.cloudinary_urls?.[ratioKey] ||
                apiPreset?.preview_urls?.[ratioKey] ||
                CLOUDINARY_FALLBACK_URLS[opt.style][ratioKey];
              const localFallbackUrl = `/templates/paper-meme/${opt.style}_${isVertical ? "9x16" : "1x1"}.jpg`;

              return (
                <button
                  key={opt.style}
                  type="button"
                  onClick={() => handleSelectStyle(opt.style)}
                  className={`group text-left rounded-xl border p-2.5 transition-all flex gap-3 items-start cursor-pointer ${
                    active
                      ? "bg-white border-amber-500 ring-2 ring-amber-500/25 shadow-xs"
                      : "bg-white/80 border-gray-200 hover:border-amber-300 hover:bg-white"
                  }`}
                >
                  <div
                    className={`relative shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-stone-100 ${
                      isVertical ? "w-14 h-24" : "w-20 h-20"
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={opt.title}
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (target.dataset.fallbackApplied !== "1") {
                          target.dataset.fallbackApplied = "1";
                          target.src = localFallbackUrl;
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                    <div
                      className={`absolute border border-dashed border-blue-500 bg-blue-500/15 flex items-center justify-center ${
                        isVertical
                          ? "left-[38%] top-[22%] w-[59%] h-[59%]"
                          : "left-[38%] top-[16%] w-[59%] h-[81%]"
                      }`}
                    >
                      <span className="text-[7px] font-bold text-blue-700 bg-white/85 px-1 rounded">
                        VIDEO
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                        <Icon className="text-[9px]" />
                        {opt.badge}
                      </span>
                      {active && (
                        <span className="w-4 h-4 rounded-full bg-amber-600 text-white flex items-center justify-center text-[9px]">
                          <FaCheck />
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-xs text-gray-900 leading-tight">{opt.title}</p>
                    <p className="text-[10px] text-gray-500 leading-snug">{opt.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
