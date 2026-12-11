"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  FaCheckCircle,
  FaExternalLinkAlt,
  FaInfoCircle,
  FaKey,
  FaShieldAlt,
  FaSpinner,
} from "react-icons/fa";
import { Modal } from "@/src/core/components/ui/Modal";
import { useConnectPublicFb } from "../hook/useConnectPublicFb";
import {
  PublicFbTokenFormValues,
  publicFbTokenSchema,
} from "../schema/public-fb-token.schema";

interface PublicFbTokenModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessReload: () => void;
}

export const PublicFbTokenModal: React.FC<PublicFbTokenModalProps> = ({
  isOpen,
  onClose,
  onSuccessReload,
}) => {
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const { mutateAsync: connectFb, isPending } = useConnectPublicFb();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PublicFbTokenFormValues>({
    resolver: zodResolver(publicFbTokenSchema),
    defaultValues: { user_token: "" },
  });

  const handleClose = () => {
    if (isPending) return;
    setSuccessMsg(null);
    setApiError(null);
    onClose();
  };

  const onSubmit = async (values: PublicFbTokenFormValues) => {
    setApiError(null);
    setSuccessMsg(null);
    try {
      const res = await connectFb(values.user_token.trim());
      setSuccessMsg(res.message);
      reset();
      onSuccessReload();
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: { data?: { detail?: string; message?: string } };
        message?: string;
      };
      setApiError(
        axiosErr?.response?.data?.detail ||
          axiosErr?.response?.data?.message ||
          axiosErr?.message ||
          "Không thể xác thực Token từ Meta Graph API."
      );
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Kết nối Fanpage qua Meta Access Token"
      maxWidth="lg"
    >
      <div className="space-y-4">
        {successMsg ? (
          <div className="p-5 bg-emerald-50 rounded-xl border border-emerald-200 text-center space-y-3">
            <FaCheckCircle className="text-emerald-600 text-3xl mx-auto" />
            <div>
              <h4 className="text-sm font-bold text-stone-900">Kết nối hoàn tất</h4>
              <p className="text-xs text-emerald-800 mt-1">{successMsg}</p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 bg-emerald-700 text-white rounded-lg text-xs font-bold hover:bg-emerald-800 cursor-pointer"
            >
              Đóng và xem danh sách Fanpage
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl p-4 text-xs text-blue-950 space-y-2">
              <div className="flex items-center gap-2 font-bold text-[#1877F2]">
                <FaInfoCircle />
                <span>Hướng dẫn cấp quyền Fanpage chính chủ:</span>
              </div>
              <ol className="list-decimal pl-4 space-y-1 text-stone-700 text-[11px] leading-relaxed">
                <li>
                  Đảm bảo tài khoản Facebook của bạn đã chấp nhận vai trò quản trị viên trên Fanpage cần liên kết.
                </li>
                <li>
                  Mở{" "}
                  <a
                    href="https://developers.facebook.com/tools/explorer/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#1877F2] hover:underline"
                  >
                    Graph API Explorer <FaExternalLinkAlt className="text-[9px]" />
                  </a>{" "}
                  và chọn ứng dụng <strong>video_ai</strong> (App ID: 1815527473001673).
                </li>
                <li>
                  Cấp các quyền:{" "}
                  <code className="bg-white/80 px-1 rounded">pages_show_list</code>,{" "}
                  <code className="bg-white/80 px-1 rounded">pages_read_engagement</code>,{" "}
                  <code className="bg-white/80 px-1 rounded">pages_read_user_content</code>,{" "}
                  <code className="bg-white/80 px-1 rounded">pages_manage_posts</code> rồi bấm{" "}
                  <strong>Generate Access Token</strong>.
                </li>
                <li>Dán mã truy cập vừa tạo vào ô bên dưới để đồng bộ danh sách Trang.</li>
              </ol>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-800 block">
                Meta User Access Token hoặc Page Token
              </label>
              <textarea
                {...register("user_token")}
                rows={3}
                placeholder="EAAZAzNm4..."
                className="w-full text-xs p-3 font-mono border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-stone-800 bg-stone-50"
              />
              {errors.user_token && (
                <p className="text-xs text-rose-600">{errors.user_token.message}</p>
              )}
              <p className="text-[11px] text-stone-500 flex items-center gap-1.5">
                <FaShieldAlt className="text-stone-400 shrink-0" />
                Mã truy cập chỉ được dùng để xác minh và đọc danh sách Trang thuộc phiên của bạn.
              </p>
            </div>

            {apiError && (
              <div className="p-3 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl text-xs">
                {apiError}
              </div>
            )}

            <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleClose}
                disabled={isPending}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1877F2] hover:bg-[#1465D1] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isPending ? (
                  <>
                    <FaSpinner className="animate-spin text-xs" />
                    <span>Đang đồng bộ Fanpage...</span>
                  </>
                ) : (
                  <>
                    <FaKey className="text-xs" />
                    <span>Xác nhận &amp; Thêm Fanpage</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
