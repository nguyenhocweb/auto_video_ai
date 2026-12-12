import { PublicLang } from "../context/public-lang.context";

export interface TermsCopy {
  docTypeLabel: string;
  title: string;
  effectiveLabel: string;
  effectiveDate: string;
  summaryTitle: string;
  summaryPoints: string[];
  tocTitle: string;
  tocItems: { id: string; label: string }[];
  s1Title: string;
  s1Body: string;
  s2Title: string;
  s2P1: string;
  s2P2: string;
  s3Title: string;
  s3Intro: string;
  s3Items: string[];
  s4Title: string;
  s4Intro: string;
  s4Allowed: string[];
  s4Prohibited: string[];
  s5Title: string;
  s5Body: string;
  s6Title: string;
  s6Body: string;
  s7Title: string;
  s7Body: string;
  s8Title: string;
  s8Body: string;
  s9Title: string;
  s9Body: string;
  s9EmailLabel: string;
}

export const termsDocs: Record<PublicLang, TermsCopy> = {
  vi: {
    docTypeLabel: "Tài liệu Pháp lý • Điều khoản",
    title: "Điều khoản Sử dụng Dịch vụ",
    effectiveLabel: "Hiệu lực từ:",
    effectiveDate: "12/12/2026",
    summaryTitle: "Điểm cốt lõi cần nắm",
    summaryPoints: [
      "Bạn chỉ được phép kết nối các Fanpage Facebook và kênh TikTok mà mình sở hữu hoặc được ủy quyền hợp pháp.",
      "Mọi thao tác kết nối và thu hồi quyền đều tuân thủ Meta Platform Terms và TikTok Developer Terms.",
      "Dịch vụ là công cụ quản lý độc lập, không đại diện hay được bảo trợ bởi Meta Platforms, Inc. hoặc TikTok Pte. Ltd.",
    ],
    tocTitle: "Mục lục",
    tocItems: [
      { id: "acceptance", label: "1. Chấp thuận điều khoản" },
      { id: "service", label: "2. Mô tả dịch vụ" },
      { id: "integrations", label: "3. Tích hợp Meta & TikTok" },
      { id: "acceptable-use", label: "4. Quy tắc sử dụng" },
      { id: "ownership", label: "5. Quyền sở hữu nội dung" },
      { id: "non-affiliation", label: "6. Tuyên bố độc lập" },
      { id: "liability", label: "7. Giới hạn trách nhiệm" },
      { id: "termination", label: "8. Ngắt kết nối & Chấm dứt" },
      { id: "contact", label: "9. Liên hệ pháp lý" },
    ],
    s1Title: "1. Chấp thuận Điều khoản",
    s1Body:
      "Khi truy cập trang web https://nguyen-video.vercel.app hoặc sử dụng công cụ kết nối kênh của GN Social Studio, bạn xác nhận đã đọc, hiểu và đồng ý bị ràng buộc bởi Điều khoản Sử dụng này cùng Chính sách Quyền riêng tư đi kèm. Nếu không đồng ý với bất kỳ điều khoản nào, vui lòng ngừng sử dụng dịch vụ.",
    s2Title: "2. Mô tả Dịch vụ",
    s2P1:
      "GN Social Studio cung cấp giao diện tập trung giúp quản trị viên Fanpage và nhà sáng tạo nội dung liên kết tài khoản Facebook Page và TikTok cá nhân/doanh nghiệp thông qua các cổng xác thực API chính thức.",
    s2P2:
      "Tại các trang công khai (/connect/facebook và /connect/tiktok), người dùng có thể xác minh mã truy cập, xem danh sách trang/kênh đang quản trị, theo dõi số liệu tương tác công khai, kiểm tra trạng thái kết nối lưu theo IP máy và chủ động ngắt kết nối bất cứ lúc nào.",
    s3Title: "3. Tích hợp API Chính thức từ Meta & TikTok",
    s3Intro: "Mọi kết nối kênh trên nền tảng tuân thủ nghiêm ngặt chính sách nhà phát triển của từng bên:",
    s3Items: [
      "Meta Graph API: Sử dụng các quyền pages_show_list, pages_read_engagement, pages_read_user_content và pages_manage_posts theo đúng sự chấp thuận của Quản trị viên Trang và Meta Platform Terms.",
      "TikTok Open API v2 & Login Kit: Chỉ truy vấn dữ liệu hồ sơ và video (user.info.basic, user.info.profile, user.info.stats, video.list) sau khi chủ kênh đăng nhập trực tiếp trên màn hình OAuth chính thức của TikTok.",
      "Việc tiếp tục duy trì kết nối phụ thuộc vào tính hợp lệ của token và trạng thái API do Meta hoặc TikTok cung cấp.",
    ],
    s4Title: "4. Quyền hạn & Quy tắc Sử dụng Hợp lệ",
    s4Intro: "Khi sử dụng GN Social Studio, bạn cam kết:",
    s4Allowed: [
      "Chỉ liên kết các Trang/Kênh thuộc quyền sở hữu hợp pháp hoặc có quyền quản trị được cấp phép.",
      "Tuân thủ đầy đủ Tiêu chuẩn Cộng đồng của Facebook, Nguyên tắc Cộng đồng TikTok và pháp luật sở tại.",
      "Bảo mật Access Token của mình và ngắt kết nối ngay nếu nghi ngờ có truy cập trái phép.",
    ],
    s4Prohibited: [
      "Không sử dụng nền tảng để phát tán thư rác, nội dung lừa đảo, vi phạm bản quyền hoặc giả mạo tổ chức/cá nhân.",
      "Không tìm cách vượt giới hạn API, khai thác trái phép dữ liệu của người dùng khác hoặc can thiệp vào hạ tầng máy chủ.",
    ],
    s5Title: "5. Quyền sở hữu trí tuệ & Nội dung người dùng",
    s5Body:
      "Bạn giữ toàn bộ quyền sở hữu đối với hình ảnh, video, bài viết và thương hiệu của các Fanpage/kênh TikTok đã kết nối. GN Social Studio không yêu cầu chuyển nhượng quyền sở hữu và chỉ hiển thị dữ liệu trong phạm vi phục vụ phiên làm việc của bạn.",
    s6Title: "6. Tuyên bố không liên kết thương hiệu",
    s6Body:
      "GN Social Studio là phần mềm tiện ích độc lập. Tên gọi và biểu trưng Facebook, Meta, TikTok là nhãn hiệu đã đăng ký thuộc sở hữu riêng của Meta Platforms, Inc. và TikTok Pte. Ltd. Chúng tôi không trực thuộc, không đại diện và không được tài trợ bởi Meta hay TikTok.",
    s7Title: "7. Từ chối bảo đảm & Giới hạn trách nhiệm",
    s7Body:
      "Dịch vụ được cung cấp trên cơ sở “nguyên trạng” (AS IS) và “theo khả năng sẵn sàng”. Trong phạm vi tối đa pháp luật cho phép, GN Social Studio không chịu trách nhiệm đối với thiệt hại gián tiếp phát sinh do gián đoạn API từ bên thứ ba, thay đổi chính sách của Meta/TikTok hoặc do người dùng làm lộ token cá nhân.",
    s8Title: "8. Quyền ngắt kết nối & Chấm dứt",
    s8Body:
      "Bạn có thể chấm dứt việc sử dụng dịch vụ bất cứ lúc nào bằng cách nhấn Ngắt kết nối / Hủy liên kết trên giao diện và xóa quyền ứng dụng trong phần Cài đặt tài khoản Facebook hoặc TikTok. Chúng tôi có quyền tạm ngừng quyền truy cập đối với các phiên có dấu hiệu vi phạm chính sách nền tảng hoặc tấn công kỹ thuật.",
    s9Title: "9. Thông tin liên hệ",
    s9Body: "Nếu bạn có câu hỏi về Điều khoản Sử dụng này hoặc cần phối hợp kiểm duyệt ứng dụng, vui lòng liên hệ:",
    s9EmailLabel: "Email hỗ trợ:",
  },
  en: {
    docTypeLabel: "Legal Documentation • Terms",
    title: "Terms of Service",
    effectiveLabel: "Effective Date:",
    effectiveDate: "December 12, 2026",
    summaryTitle: "Key terms summary",
    summaryPoints: [
      "You may only connect Facebook Pages and TikTok channels that you own or are authorized to manage.",
      "All connections follow Meta Platform Terms, TikTok Developer Terms, and official OAuth/API consent flows.",
      "GN Social Studio is an independent tool and is not affiliated with or endorsed by Meta Platforms, Inc. or TikTok Pte. Ltd.",
    ],
    tocTitle: "On this page",
    tocItems: [
      { id: "acceptance", label: "1. Acceptance of Terms" },
      { id: "service", label: "2. Service Description" },
      { id: "integrations", label: "3. Meta & TikTok APIs" },
      { id: "acceptable-use", label: "4. Acceptable Use" },
      { id: "ownership", label: "5. Content Ownership" },
      { id: "non-affiliation", label: "6. Non-Affiliation Notice" },
      { id: "liability", label: "7. Limitation of Liability" },
      { id: "termination", label: "8. Disconnection & Termination" },
      { id: "contact", label: "9. Contact Us" },
    ],
    s1Title: "1. Acceptance of Terms",
    s1Body:
      "By accessing https://nguyen-video.vercel.app or using GN Social Studio’s channel connection tools, you confirm that you have read, understood, and agree to be bound by these Terms of Service and our Privacy Policy. If you do not agree, please discontinue use immediately.",
    s2Title: "2. Description of Service",
    s2P1:
      "GN Social Studio provides a centralized interface enabling Page administrators and creators to link authorized Facebook Pages and TikTok channels via official platform APIs.",
    s2P2:
      "On our standalone public pages (/connect/facebook and /connect/tiktok), users and reviewers can authenticate access tokens, view managed Pages or TikTok profiles, inspect public video/post metrics, persist session configs by client IP, and disconnect at any time.",
    s3Title: "3. Official Third-Party API Integrations",
    s3Intro: "All channel integrations strictly comply with each platform’s official developer policies:",
    s3Items: [
      "Meta Graph API: Requests pages_show_list, pages_read_engagement, pages_read_user_content, and pages_manage_posts strictly as consented by the Page Admin in compliance with Meta Platform Terms.",
      "TikTok Open API v2 & Login Kit: Accesses profile and video metadata (user.info.basic, user.info.profile, user.info.stats, video.list) only after the creator completes official TikTok OAuth authorization.",
      "Continued functionality depends on token validity and ongoing API availability from Meta and TikTok.",
    ],
    s4Title: "4. Eligibility & Acceptable Use",
    s4Intro: "When using GN Social Studio, you represent and agree that you will:",
    s4Allowed: [
      "Connect only Facebook Pages and TikTok accounts that you legitimately own or are authorized to administer.",
      "Comply with Facebook Community Standards, TikTok Community Guidelines, and all applicable copyright laws.",
      "Keep your generated access tokens confidential and revoke access immediately if misuse is suspected.",
    ],
    s4Prohibited: [
      "Never use the service for unsolicited spam, deceptive impersonation, copyright infringement, or policy evasion.",
      "Never attempt to bypass API rate limits, probe other users' isolated sessions, or disrupt backend services.",
    ],
    s5Title: "5. Intellectual Property & Content Ownership",
    s5Body:
      "You retain 100% ownership and editorial responsibility for all Pages, profiles, posts, and videos connected through GN Social Studio. We claim no license over your media beyond what is temporarily required to render your workspace.",
    s6Title: "6. Non-Affiliation & Trademark Notice",
    s6Body:
      "GN Social Studio is an independent software platform. Facebook, Meta, and TikTok names and logos are trademarks of Meta Platforms, Inc. and TikTok Pte. Ltd., respectively. GN Social Studio is not affiliated with, sponsored by, or endorsed by Meta or TikTok.",
    s7Title: "7. Disclaimer of Warranties & Limitation of Liability",
    s7Body:
      'The service is provided on an "AS IS" and "AS AVAILABLE" basis without warranties of any kind. To the maximum extent permitted by law, GN Social Studio is not liable for indirect or consequential damages resulting from third-party API outages, token expiration, or platform policy updates.',
    s8Title: "8. Disconnection & Termination",
    s8Body:
      "You may end your use of the service anytime by clicking Disconnect inside our interface and revoking permissions in your Facebook or TikTok security settings. We reserve the right to suspend abusive sessions that violate platform terms.",
    s9Title: "9. Contact Information",
    s9Body: "For questions about these Terms of Service or app review inquiries, please reach out to:",
    s9EmailLabel: "Support Email:",
  },
};
