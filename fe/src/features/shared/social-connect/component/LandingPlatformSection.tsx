"use client";

import React from "react";
import Link from "next/link";
import {
  FaArrowRight,
  FaCheck,
  FaFacebook,
  FaKey,
  FaLock,
  FaUnlink,
} from "react-icons/fa";
import { SiTiktok } from "react-icons/si";

export const LandingPlatformSection: React.FC = () => {
  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 space-y-14">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <article className="bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1877F2] flex items-center justify-center text-xl">
                <FaFacebook />
              </div>
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  Kết nối Facebook Fanpage
                </h2>
                <p className="text-xs text-stone-500">Meta Graph API v20.0</p>
              </div>
            </div>

            <p className="text-sm text-stone-600 leading-relaxed">
              Dành cho quản trị viên Trang muốn tập hợp danh sách Fanpage mình quản lý vào một
              bảng theo dõi gọn gàng, kiểm tra hạn sử dụng Access Token và xem lại danh sách bài
              đăng hoặc video hiện có trên Trang.
            </p>

            <ul className="space-y-2.5 text-xs text-stone-700">
              <li className="flex items-start gap-2">
                <FaCheck className="text-[#1877F2] mt-0.5 shrink-0" />
                <span>
                  Liệt kê các Fanpage mà tài khoản đã cấp quyền qua{" "}
                  <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                    pages_show_list
                  </code>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <FaCheck className="text-[#1877F2] mt-0.5 shrink-0" />
                <span>
                  Đọc số người theo dõi, lượt thích và dữ liệu bài viết qua{" "}
                  <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                    pages_read_engagement
                  </code>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <FaCheck className="text-[#1877F2] mt-0.5 shrink-0" />
                <span>
                  Hỗ trợ kiểm tra thời hạn token và xóa kết nối phiên bất cứ lúc nào
                </span>
              </li>
            </ul>
          </div>

          <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-4">
            <span className="text-xs font-mono text-stone-500">/connect/facebook</span>
            <Link
              href="/connect/facebook"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1877F2] hover:bg-[#1465D1] transition-colors"
            >
              <span>Truy cập trang Facebook</span>
              <FaArrowRight className="text-[11px]" />
            </Link>
          </div>
        </article>

        <article className="bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-stone-900 text-white flex items-center justify-center text-lg">
                <SiTiktok />
              </div>
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  Kết nối Kênh TikTok
                </h2>
                <p className="text-xs text-stone-500">TikTok Login Kit &amp; Open API v2</p>
              </div>
            </div>

            <p className="text-sm text-stone-600 leading-relaxed">
              Cho phép chủ kênh TikTok đăng nhập xác thực trực tiếp trên cổng ủy quyền chính thức
              của TikTok, đồng bộ thông tin hồ sơ kênh, thống kê người theo dõi và danh sách video
              công khai đang hoạt động.
            </p>

            <ul className="space-y-2.5 text-xs text-stone-700">
              <li className="flex items-start gap-2">
                <FaCheck className="text-stone-900 mt-0.5 shrink-0" />
                <span>
                  Ủy quyền OAuth v2 chuẩn với scope{" "}
                  <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                    user.info.basic
                  </code>{" "}
                  và{" "}
                  <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                    user.info.stats
                  </code>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <FaCheck className="text-stone-900 mt-0.5 shrink-0" />
                <span>
                  Hiển thị danh sách video trên kênh thông qua quyền{" "}
                  <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                    video.list
                  </code>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <FaCheck className="text-stone-900 mt-0.5 shrink-0" />
                <span>
                  Người dùng có nút hủy liên kết để thu hồi và xóa token ngay lập tức
                </span>
              </li>
            </ul>
          </div>

          <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-4">
            <span className="text-xs font-mono text-stone-500">/connect/tiktok</span>
            <Link
              href="/connect/tiktok"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 transition-colors"
            >
              <span>Truy cập trang TikTok</span>
              <FaArrowRight className="text-[11px]" />
            </Link>
          </div>
        </article>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-8 space-y-6">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-xl font-bold text-stone-900">
            Nguyên tắc bảo vệ tài khoản khi kết nối
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Hệ thống không bao giờ yêu cầu mật khẩu Facebook hay TikTok của bạn. Mọi kết nối đều
            đi qua cơ chế cấp mã truy cập có phạm vi giới hạn và có thể thu hồi bất cứ lúc nào.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-[#8C6324] flex items-center justify-center text-sm">
              <FaKey />
            </div>
            <h3 className="text-sm font-bold text-stone-900">Chỉ nhận quyền bạn cho phép</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Mỗi nền tảng đều hiển thị rõ danh sách quyền trước khi bạn xác nhận đồng ý kết nối
              kênh với GN Social Studio.
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-stone-100 text-stone-800 flex items-center justify-center text-sm">
              <FaLock />
            </div>
            <h3 className="text-sm font-bold text-stone-900">Không chia sẻ cho bên thứ ba</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Thông tin kênh, chỉ số lượt thích hay bài viết chỉ phục vụ hiển thị trong không gian
              làm việc của chính chủ tài khoản.
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center text-sm">
              <FaUnlink />
            </div>
            <h3 className="text-sm font-bold text-stone-900">Thu hồi và xóa dữ liệu ngay</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Nhấn nút Hủy liên kết trên trang quản lý kênh để xóa ngay Access Token và hồ sơ lưu
              tạm khỏi máy chủ của chúng tôi.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
