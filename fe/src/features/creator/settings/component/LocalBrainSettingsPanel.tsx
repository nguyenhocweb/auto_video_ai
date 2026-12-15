"use client";

import React from "react";
import { FaCheckCircle, FaExclamationTriangle, FaMicrochip, FaSyncAlt, FaTerminal } from "react-icons/fa";
import { FadeIn } from "@/src/core/components/animation/FadeIn";
import { useLocalBrainStatus } from "@/src/features/creator/dubbing/hook/useLocalBrainStatus";

export const LocalBrainSettingsPanel: React.FC = () => {
  const { data, isFetching, refetch } = useLocalBrainStatus();
  const isOnline = data?.online ?? false;
  const vram = data?.vram;

  return (
    <FadeIn duration={200}>
      <div className="space-y-5">
        {/* Trạng thái tổng quan Đầu não Local */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                <FaMicrochip className="text-base" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-gray-900 flex items-center gap-2">
                  <span>Đầu Não AI Agent Cục Bộ (100% Offline • 0 API Key)</span>
                  {isOnline ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                      <FaCheckCircle /> Sẵn sàng chạy
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                      <FaExclamationTriangle /> Chưa bật Ollama / llama-server
                    </span>
                  )}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Endpoint: <code className="text-gray-800 font-mono">{data?.endpoint || "http://127.0.0.1:11434/v1"}</code>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="px-4 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50"
            >
              <FaSyncAlt className={isFetching ? "animate-spin" : ""} />
              <span>Kiểm tra lại kết nối</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200/70">
              <div className="text-gray-500 font-medium">Model Mặc Định</div>
              <div className="text-sm font-black text-gray-900 mt-1">{data?.configured_model || "qwen3:4b"}</div>
              <div className="text-[11px] text-gray-400 mt-0.5">Context Cap: {data?.ctx_size || 4096} tokens</div>
            </div>

            <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200/70">
              <div className="text-gray-500 font-medium">Giám Sát VRAM GPU</div>
              <div className="text-sm font-black text-gray-900 mt-1">
                {vram?.available ? `${vram.used_mb} / ${vram.total_mb} MiB` : "CPU / Chưa phát hiện CUDA"}
              </div>
              <div className="text-[11px] text-gray-400 mt-0.5">
                Ngưỡng an toàn: {vram?.budget_mb || 3600} MiB (Xả tự động theo pha)
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200/70">
              <div className="text-gray-500 font-medium">Model Có Sẵn Trên Máy</div>
              <div className="text-xs font-bold text-gray-800 mt-1 truncate">
                {data?.available_models?.length ? data.available_models.join(", ") : "Chưa có model phản hồi"}
              </div>
              <div className="text-[11px] text-gray-400 mt-0.5">Planner ➔ Translator ➔ Critic Agent</div>
            </div>
          </div>
        </div>

        {/* Hướng dẫn cài nhanh Ollama không API Key */}
        <div className="bg-slate-900 text-slate-100 rounded-2xl p-5 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 font-bold text-emerald-400">
            <FaTerminal />
            <span>Lệnh khởi chạy nhanh Đầu não Local trên máy RTX 3050 4GB (Chạy 1 lần):</span>
          </div>
          <pre className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 font-mono text-[11px] overflow-x-auto text-emerald-200">
{`ollama pull qwen3:4b
# Hoặc bản siêu nhẹ nếu mở nhiều app nền:
ollama pull qwen2.5:3b`}
          </pre>
          <p className="text-[11px] text-slate-400">
            Hệ thống sẽ tự khóa context 4096 tokens, tắt suy nghĩ thừa (/no_think), và tự gọi keep_alive=0 giải phóng toàn bộ VRAM ngay sau khi dịch xong video.
          </p>
        </div>
      </div>
    </FadeIn>
  );
};
