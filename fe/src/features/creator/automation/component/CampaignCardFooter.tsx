"use client";

import React, { useState } from "react";
import { FaPen, FaPlay, FaSpinner, FaTrashAlt } from "react-icons/fa";
import { ConfirmModal } from "@/src/core/components/layout/public-ConfirmModal";

interface CampaignCardFooterProps {
  campaignId: string;
  campaignName: string;
  isRunningNow: boolean;
  isDeleting: boolean;
  onRunNow: (campaignId: string) => void;
  onEdit: () => void;
  onDelete: (campaignId: string) => void;
}

export const CampaignCardFooter: React.FC<CampaignCardFooterProps> = ({
  campaignId,
  campaignName,
  isRunningNow,
  isDeleting,
  onRunNow,
  onEdit,
  onDelete,
}) => {
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  return (
    <>
      <div className="pt-3 border-t border-gray-100 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onRunNow(campaignId)}
          disabled={isRunningNow}
          className="flex-1 py-1.5 px-3 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs disabled:opacity-60"
        >
          {isRunningNow ? (
            <span className="flex items-center gap-1.5">
              <FaSpinner className="animate-spin text-xs" /> Đang chạy...
            </span>
          ) : (
            <span className="flex items-center gap-1.5">
              <FaPlay className="text-[10px]" /> Chạy Thử Ngay
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onEdit}
          className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-xl text-xs transition-colors"
          title="Chỉnh sửa cấu hình"
        >
          <FaPen />
        </button>

        <button
          type="button"
          onClick={() => setShowDeleteModal(true)}
          className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl text-xs transition-colors"
          title="Xóa chiến dịch này"
        >
          <FaTrashAlt />
        </button>
      </div>

      <ConfirmModal
        isOpen={showDeleteModal}
        title="Xóa chiến dịch Automation"
        message={`Bạn có chắc chắn muốn xóa chiến dịch "${campaignName}" không? Toàn bộ lịch cào tự động và liên kết trang đích sẽ bị hủy bỏ.`}
        confirmText="Xóa Chiến Dịch"
        cancelText="Giữ lại"
        isDangerous={true}
        isLoading={isDeleting}
        onConfirm={() => {
          setShowDeleteModal(false);
          onDelete(campaignId);
        }}
        onClose={() => setShowDeleteModal(false)}
      />
    </>
  );
};
