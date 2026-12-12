import { PublicLang } from "../context/public-lang.context";

export interface DataScopeRow {
  platform: string;
  scopes: string;
  purpose: string;
  retention: string;
}

export interface PrivacyCopy {
  docTypeLabel: string;
  title: string;
  effectiveLabel: string;
  effectiveDate: string;
  summaryTitle: string;
  summaryPoints: string[];
  tocTitle: string;
  tocItems: { id: string; label: string }[];
  s1Title: string;
  s1P1: string;
  s1P2: string;
  s2Title: string;
  s2Intro: string;
  tableHeaders: { platform: string; scopes: string; purpose: string; retention: string };
  tableRows: DataScopeRow[];
  s2IpTitle: string;
  s2IpBody: string;
  s3Title: string;
  s3Intro: string;
  s3Items: string[];
  s3NoSale: string;
  s4Title: string;
  s4P1: string;
  s4P2: string;
  s5Title: string;
  s5Intro: string;
  s5Steps: { title: string; body: string }[];
  s5SlaNote: string;
  s6Title: string;
  s6Body: string;
  s7Title: string;
  s7Body: string;
  s8Title: string;
  s8Body: string;
  s8PrivacyEmailLabel: string;
  s8DomainLabel: string;
}

export const privacyDocs: Record<PublicLang, PrivacyCopy> = {
  vi: {
    docTypeLabel: "Tài liệu Pháp lý • Quyền riêng tư",
    title: "Chính sách Quyền riêng tư & Bảo vệ Dữ liệu",
    effectiveLabel: "Hiệu lực từ:",
    effectiveDate: "12/12/2026",
    summaryTitle: "Tóm tắt nguyên tắc xử lý dữ liệu",
    summaryPoints: [
      "Chỉ thu thập dữ liệu sau khi bạn chủ động ủy quyền qua cổng chính thức của Meta (Facebook) hoặc TikTok.",
      "Không thu thập mật khẩu mạng xã hội, không bán hoặc chia sẻ dữ liệu kênh cho bên thứ ba.",
      "Có thể ngắt kết nối và xóa toàn bộ token, dữ liệu kênh lẫn thông tin phiên theo IP máy ngay lập tức.",
    ],
    tocTitle: "Mục lục",
    tocItems: [
      { id: "overview", label: "1. Phạm vi áp dụng" },
      { id: "data-collected", label: "2. Dữ liệu & Quyền API" },
      { id: "purpose", label: "3. Mục đích sử dụng" },
      { id: "security-retention", label: "4. Bảo mật & Thời gian lưu" },
      { id: "data-deletion", label: "5. Hướng dẫn xóa dữ liệu" },
      { id: "children", label: "6. Quyền riêng tư trẻ em" },
      { id: "changes", label: "7. Cập nhật chính sách" },
      { id: "contact", label: "8. Thông tin liên hệ" },
    ],
    s1Title: "1. Phạm vi áp dụng",
    s1P1:
      "GN Social Studio (“chúng tôi”) vận hành nền tảng kết nối và quản lý kênh mạng xã hội tại địa chỉ https://nguyen-video.vercel.app. Chính sách này mô tả cách chúng tôi thu thập, sử dụng, lưu trữ và bảo vệ dữ liệu khi bạn truy cập trang web hoặc liên kết Facebook Fanpage và kênh TikTok thông qua các cổng API chính thức.",
    s1P2:
      "Các trang kết nối công khai (/connect/facebook và /connect/tiktok) cho phép quản trị viên và người kiểm duyệt kiểm tra quy trình liên kết kênh mà không cần đăng ký tài khoản nội bộ.",
    s2Title: "2. Dữ liệu thu thập & Phạm vi quyền API",
    s2Intro:
      "Chúng tôi áp dụng nguyên tắc tối thiểu hóa dữ liệu: chỉ yêu cầu các quyền (scopes) cần thiết cho tính năng kết nối và hiển thị thông tin kênh mà bạn lựa chọn.",
    tableHeaders: {
      platform: "Nền tảng",
      scopes: "Quyền / Dữ liệu được cấp",
      purpose: "Mục đích xử lý",
      retention: "Lưu trữ & Xóa",
    },
    tableRows: [
      {
        platform: "Meta / Facebook Pages",
        scopes: "pages_show_list, pages_read_engagement, pages_read_user_content, pages_manage_posts",
        purpose: "Hiển thị danh sách Fanpage bạn quản trị, số người theo dõi, lượt thích trang, danh sách video/bài viết công khai và hỗ trợ thao tác do quản trị viên xác nhận.",
        retention: "Lưu token phía máy chủ trong phiên đang hoạt động; xóa ngay khi bấm Ngắt kết nối.",
      },
      {
        platform: "TikTok Open API v2",
        scopes: "user.info.basic, user.info.profile, user.info.stats, video.list",
        purpose: "Đồng bộ tên hiển thị, @username, ảnh đại diện, số lượt theo dõi/thích và danh mục video công khai của kênh đã ủy quyền qua TikTok Login Kit.",
        retention: "Lưu OAuth token phía máy chủ; xóa ngay khi người dùng bấm Hủy liên kết.",
      },
    ],
    s2IpTitle: "Thông tin kỹ thuật, IP máy & Phiên kết nối công khai:",
    s2IpBody:
      "Khi bạn thực hiện cấu hình kết nối trên /connect/facebook hoặc /connect/tiktok mà không đăng nhập, máy chủ ghi nhận địa chỉ IP nguồn (qua header proxy chuẩn như X-Forwarded-For), User-Agent trình duyệt và mã phiên ẩn danh để giữ nguyên cấu hình kênh của đúng máy bạn qua các lần tải lại trang, đồng thời cô lập dữ liệu khỏi các thiết bị khác và chống lạm dụng API.",
    s3Title: "3. Mục đích sử dụng dữ liệu",
    s3Intro: "Dữ liệu từ Meta Graph API, TikTok Open API và phiên trình duyệt chỉ được dùng để:",
    s3Items: [
      "Xác thực tính hợp lệ của mã truy cập và đồng bộ đúng danh sách Trang/Kênh thuộc quyền của bạn.",
      "Hiển thị thống kê tương tác cơ bản, danh sách bài viết và video công khai trên giao diện quản lý.",
      "Ghi nhận cấu hình theo máy để duy trì trạng thái kết nối ổn định theo yêu cầu trực tiếp của chủ kênh.",
      "Bảo vệ an toàn hệ thống, phát hiện yêu cầu bất thường và xử lý sự cố kỹ thuật.",
    ],
    s3NoSale:
      "Cam kết tuyệt đối: Chúng tôi KHÔNG bán, cho thuê, trao đổi hay chuyển giao dữ liệu Facebook, Meta, TikTok hoặc địa chỉ IP người dùng cho bên thứ ba phục vụ quảng cáo hoặc môi giới dữ liệu.",
    s4Title: "4. Lưu trữ, Bảo mật & Thời gian lưu giữ",
    s4P1:
      "Toàn bộ kết nối giữa trình duyệt, máy chủ API và cổng Meta/TikTok đều mã hóa HTTPS/TLS. Mã truy cập (Access Token / Page Token) được lưu ở phía máy chủ và được lọc bỏ hoàn toàn khỏi các phản hồi JSON đọc danh sách Trang trả về trình duyệt.",
    s4P2:
      "Chúng tôi chỉ lưu trữ dữ liệu kết nối trong thời gian bạn duy trì liên kết kênh (hoặc tối đa 30 ngày kể từ lần tương tác gần nhất nếu phiên công khai không hoạt động). Dữ liệu không được giữ lại sau khi bạn thu hồi quyền.",
    s5Title: "5. Hướng dẫn xóa dữ liệu người dùng",
    s5Intro:
      "Tuân thủ quy định Meta Platform Terms và TikTok Developer Terms, bạn có thể thu hồi quyền truy cập và xóa toàn bộ dữ liệu liên quan bất cứ lúc nào bằng một trong ba cách sau:",
    s5Steps: [
      {
        title: "Cách 1 — Xóa tức thì ngay trên ứng dụng:",
        body: "Tại /connect/facebook nhấn nút “Ngắt kết nối”, hoặc tại /connect/tiktok nhấn “Hủy liên kết / Gỡ kênh”. Hệ thống sẽ xóa ngay lập tức Access Token, danh sách Fanpage/kênh đã đồng bộ và bản ghi cấu hình gắn với IP máy khỏi MongoDB.",
      },
      {
        title: "Cách 2 — Thu hồi từ cài đặt bảo mật Meta hoặc TikTok:",
        body: "Trên Facebook: vào Cài đặt & quyền riêng tư → Cài đặt → Tích hợp doanh nghiệp (Business Integrations) → chọn ứng dụng video_ai và nhấn Gỡ bỏ. Trên TikTok: vào Hồ sơ → Cài đặt & quyền riêng tư → Bảo mật & quyền → Quản lý quyền ứng dụng → Thu hồi quyền truy cập.",
      },
      {
        title: "Cách 3 — Gửi yêu cầu xóa dữ liệu qua Email:",
        body: "Gửi email tới privacy@nguyen-video.vercel.app kèm Page ID, TikTok handle (@username) hoặc địa chỉ IP phiên kết nối. Chúng tôi xác nhận và xóa sạch toàn bộ dữ liệu liên quan trong vòng 48 giờ làm việc.",
      },
    ],
    s5SlaNote: "Thời hạn xử lý tối đa cho yêu cầu xóa thủ công qua email: trong vòng 48 giờ (không quá 30 ngày theo luật định).",
    s6Title: "6. Quyền riêng tư của trẻ vị thành niên",
    s6Body:
      "Dịch vụ của chúng tôi hướng tới nhà sáng tạo nội dung và quản trị viên doanh nghiệp từ 13 tuổi trở lên (hoặc độ tuổi tối thiểu hợp pháp tại quốc gia cư trú theo quy định của Meta và TikTok). Chúng tôi không cố ý thu thập dữ liệu cá nhân của trẻ em dưới độ tuổi này.",
    s7Title: "7. Thay đổi chính sách",
    s7Body:
      "Khi có thay đổi về phạm vi quyền API hoặc quy định pháp luật, chúng tôi sẽ cập nhật trực tiếp nội dung và ngày hiệu lực trên trang này để người dùng và đội ngũ kiểm duyệt theo dõi minh bạch.",
    s8Title: "8. Thông tin liên hệ",
    s8Body: "Mọi thắc mắc liên quan đến quyền riêng tư, bảo vệ dữ liệu hoặc yêu cầu kiểm duyệt ứng dụng, vui lòng liên hệ:",
    s8PrivacyEmailLabel: "Email phụ trách Quyền riêng tư:",
    s8DomainLabel: "Tên miền chính thức:",
  },
  en: {
    docTypeLabel: "Legal Documentation • Privacy",
    title: "Privacy Policy & Data Protection",
    effectiveLabel: "Effective Date:",
    effectiveDate: "December 12, 2026",
    summaryTitle: "Privacy commitments at a glance",
    summaryPoints: [
      "We only access social channel data after you grant explicit consent via official Meta or TikTok APIs.",
      "We never ask for social account passwords and never sell or rent your data to advertisers or brokers.",
      "You can revoke permissions and permanently purge tokens, synced records, and IP-bound configs anytime.",
    ],
    tocTitle: "On this page",
    tocItems: [
      { id: "overview", label: "1. Scope & Operator" },
      { id: "data-collected", label: "2. Data & API Permissions" },
      { id: "purpose", label: "3. How Data Is Used" },
      { id: "security-retention", label: "4. Security & Retention" },
      { id: "data-deletion", label: "5. Data Deletion Instructions" },
      { id: "children", label: "6. Children's Privacy" },
      { id: "changes", label: "7. Policy Updates" },
      { id: "contact", label: "8. Contact Information" },
    ],
    s1Title: "1. Scope & Operator",
    s1P1:
      "GN Social Studio (“we,” “our,” or “us”) operates the channel connection and social management workspace at https://nguyen-video.vercel.app. This Privacy Policy explains how we collect, process, store, and delete data when you browse our website or link Facebook Pages and TikTok accounts through official developer APIs.",
    s1P2:
      "Our standalone public pages (/connect/facebook and /connect/tiktok) allow Page administrators and app reviewers to inspect official channel-linking flows without creating an internal account.",
    s2Title: "2. Data Processed & Official API Scopes",
    s2Intro:
      "We follow data minimization principles: permissions are requested strictly for displaying and managing the channels you explicitly authorize.",
    tableHeaders: {
      platform: "Platform",
      scopes: "Permissions / Data Types",
      purpose: "Processing Purpose",
      retention: "Storage & Removal",
    },
    tableRows: [
      {
        platform: "Meta / Facebook Pages",
        scopes: "pages_show_list, pages_read_engagement, pages_read_user_content, pages_manage_posts",
        purpose: "List Facebook Pages you administer, display follower/like totals and public Page posts/videos, and support administrator-confirmed actions.",
        retention: "Token stored server-side while active; permanently deleted upon clicking Disconnect.",
      },
      {
        platform: "TikTok Open API v2",
        scopes: "user.info.basic, user.info.profile, user.info.stats, video.list",
        purpose: "Display your TikTok profile name, @username, avatar, follower/like statistics, and public video catalog via TikTok Login Kit.",
        retention: "OAuth token stored server-side; permanently deleted upon clicking Disconnect.",
      },
    ],
    s2IpTitle: "Technical Metadata, Client IP & Session Isolation:",
    s2IpBody:
      "When you configure a connection on /connect/facebook or /connect/tiktok without logging in, our backend records the request source IP address (via standard proxy headers such as X-Forwarded-For), browser User-Agent, and an anonymous session identifier so your linked channels persist smoothly on your machine across reloads while remaining isolated from other visitors and protected against abuse.",
    s3Title: "3. How We Use Collected Information",
    s3Intro: "Information received via Meta Graph API, TikTok Open API, and technical request headers is used strictly to:",
    s3Items: [
      "Verify token validity and fetch only the Facebook Pages and TikTok profiles you authorized.",
      "Render channel profiles, engagement counters, and synced public post or video tables.",
      "Persist connection state per client IP / session exclusively for your own browser workspace.",
      "Maintain endpoint security, prevent unauthorized requests, and diagnose technical errors.",
    ],
    s3NoSale:
      "Strict Non-Disclosure Commitment: We NEVER sell, rent, trade, or transfer Meta Platform Data, TikTok user data, or client IP records to third-party advertisers, analytics networks, or data brokers.",
    s4Title: "4. Data Security & Retention Schedule",
    s4P1:
      "All network communication between browsers, backend APIs, Meta, and TikTok uses HTTPS/TLS encryption. Access tokens are stored server-side and stripped from public Page list JSON responses sent back to client browsers.",
    s4P2:
      "Connected channel records and tokens are retained only as long as the link remains active (and automatically purged after 30 days of inactivity for temporary public inspection sessions, or immediately upon disconnection).",
    s5Title: "5. User Data Deletion Instructions",
    s5Intro:
      "In accordance with Meta Platform Terms and TikTok Developer Guidelines, you can revoke access and erase all associated data at any time using any of these three methods:",
    s5Steps: [
      {
        title: "Option 1 — Instant Self-Service Removal:",
        body: "Open /connect/facebook and click “Disconnect”, or open /connect/tiktok and click “Disconnect / Remove”. Our server immediately deletes your access tokens, cached Page/channel records, and the IP-linked configuration entry from MongoDB.",
      },
      {
        title: "Option 2 — Revoke via Facebook or TikTok Security Settings:",
        body: "On Facebook: go to Settings & Privacy → Settings → Business Integrations, locate video_ai, and select Remove. On TikTok: open Settings and Privacy → Security & Permissions → Manage app permissions and revoke authorization.",
      },
      {
        title: "Option 3 — Email Deletion Request:",
        body: "Send an email to privacy@nguyen-video.vercel.app specifying your Page ID, TikTok @username, or connection IP. All matching records will be permanently purged and confirmed within 48 business hours.",
      },
    ],
    s5SlaNote: "Maximum processing SLA for manual email requests: within 48 business hours (well under the 30-day statutory cap).",
    s6Title: "6. Children's Privacy",
    s6Body:
      "GN Social Studio is intended for adult creators, marketers, and Page administrators aged 13 or older (or the applicable minimum digital consent age in your jurisdiction under Meta and TikTok rules). We do not knowingly collect data from children below this age.",
    s7Title: "7. Changes to This Policy",
    s7Body:
      "We may update this Privacy Policy whenever API scopes, platform requirements, or applicable privacy laws change. Updates take effect immediately upon posting with a revised effective date above.",
    s8Title: "8. Contact Information",
    s8Body: "For privacy inquiries, data deletion assistance, or Meta/TikTok App Review verification, contact:",
    s8PrivacyEmailLabel: "Privacy Contact:",
    s8DomainLabel: "Official Website:",
  },
};
