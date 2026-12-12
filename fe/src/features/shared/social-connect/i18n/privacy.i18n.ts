import { PublicLang } from "../context/public-lang.context";

export interface PrivacyCopy {
  docTypeLabel: string;
  title: string;
  effectiveLabel: string;
  effectiveDate: string;
  summaryTitle: string;
  summaryPoints: string[];
  s1Title: string;
  s1P1: string;
  s1P2: string;
  s2Title: string;
  s2Intro: string;
  s2Permissions: { platform: string; description: string; retention: string }[];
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
    s1Title: "1. Phạm vi áp dụng",
    s1P1:
      "GN Social Studio (“chúng tôi”) vận hành nền tảng kết nối và quản lý kênh mạng xã hội tại địa chỉ https://nguyen-video.vercel.app. Chính sách này mô tả cách chúng tôi thu thập, sử dụng, lưu trữ và bảo vệ dữ liệu khi bạn truy cập trang web hoặc liên kết Facebook Fanpage và kênh TikTok thông qua các cổng xác thực chính thức.",
    s1P2:
      "Sau khi đăng nhập bằng tài khoản quản lý kênh tại /login, người dùng và người kiểm duyệt được cấp quyền truy cập hai khu vực quản lý độc lập dành riêng cho Facebook (/connect/facebook) và TikTok (/connect/tiktok).",
    s2Title: "2. Dữ liệu & Các quyền cần sử dụng",
    s2Intro:
      "Chúng tôi áp dụng nguyên tắc tối thiểu hóa dữ liệu: chỉ xin cấp đúng các quyền cần thiết bằng ngôn ngữ minh bạch cho việc kết nối và hiển thị thông tin kênh của bạn.",
    s2Permissions: [
      {
        platform: "Đối với nền tảng Meta / Facebook Pages",
        description:
          "Khi bạn liên kết tài khoản Facebook, ứng dụng chỉ sử dụng quyền xem danh sách các Fanpage do bạn quản trị, quyền đọc số liệu tương tác cơ bản (lượt theo dõi, lượt thích Trang), quyền xem danh sách bài viết và video công khai trên Trang, cùng quyền hỗ trợ quản lý bài đăng khi quản trị viên chủ động xác nhận.",
        retention:
          "Mã truy cập được lưu bảo mật phía máy chủ trong thời gian phiên còn hoạt động và xóa ngay lập tức khi bạn nhấn Ngắt kết nối.",
      },
      {
        platform: "Đối với nền tảng TikTok",
        description:
          "Khi bạn đăng nhập ủy quyền qua TikTok Login Kit, ứng dụng chỉ sử dụng quyền đọc thông tin hồ sơ công khai (tên hiển thị, tên tài khoản, ảnh đại diện), quyền đọc số liệu thống kê kênh (người theo dõi, tổng lượt thích, tổng số video) và quyền hiển thị danh sách video công khai trên kênh của bạn.",
        retention:
          "Mã ủy quyền OAuth được lưu bảo mật phía máy chủ và bị xóa vĩnh viễn ngay khi bạn nhấn Hủy liên kết.",
      },
    ],
    s2IpTitle: "Thông tin kỹ thuật, IP máy & Tài khoản phiên:",
    s2IpBody:
      "Khi bạn đăng nhập và thực hiện cấu hình kết nối trên /connect/facebook hoặc /connect/tiktok, máy chủ ghi nhận mã tài khoản của bạn cùng địa chỉ IP nguồn (qua header proxy chuẩn như X-Forwarded-For) và thông tin trình duyệt để lưu cấu hình lên cơ sở dữ liệu MongoDB, giúp duy trì đúng cấu hình máy bạn và bảo vệ an toàn phiên làm việc.",
    s3Title: "3. Mục đích sử dụng dữ liệu",
    s3Intro: "Dữ liệu từ Meta, TikTok và thông tin phiên chỉ được sử dụng để:",
    s3Items: [
      "Xác thực tính hợp lệ của mã truy cập và đồng bộ đúng danh sách Trang hoặc Kênh thuộc quyền của bạn.",
      "Hiển thị thống kê tương tác cơ bản, danh sách bài viết và video công khai trên giao diện quản lý.",
      "Ghi nhận cấu hình theo tài khoản và IP máy để duy trì trạng thái kết nối ổn định.",
      "Bảo vệ an toàn hệ thống, phát hiện yêu cầu bất thường và xử lý sự cố kỹ thuật.",
    ],
    s3NoSale:
      "Cam kết tuyệt đối: Chúng tôi KHÔNG bán, cho thuê, trao đổi hay chuyển giao dữ liệu Facebook, Meta, TikTok hoặc địa chỉ IP người dùng cho bên thứ ba phục vụ quảng cáo hoặc môi giới dữ liệu.",
    s4Title: "4. Lưu trữ, Bảo mật & Thời gian lưu giữ",
    s4P1:
      "Toàn bộ kết nối giữa trình duyệt, máy chủ API và cổng Meta/TikTok đều mã hóa HTTPS/TLS. Mã truy cập được lưu ở phía máy chủ và được lọc bỏ hoàn toàn khỏi các phản hồi JSON đọc danh sách Trang trả về trình duyệt.",
    s4P2:
      "Chúng tôi chỉ lưu trữ dữ liệu kết nối trong thời gian bạn duy trì liên kết kênh (tối đa 30 ngày kể từ lần tương tác gần nhất nếu không hoạt động). Dữ liệu không được giữ lại sau khi bạn thu hồi quyền.",
    s5Title: "5. Hướng dẫn xóa dữ liệu người dùng",
    s5Intro:
      "Tuân thủ quy định của Meta và TikTok, bạn có thể thu hồi quyền truy cập và xóa toàn bộ dữ liệu liên quan bất cứ lúc nào bằng một trong ba cách sau:",
    s5Steps: [
      {
        title: "Cách 1 — Xóa tức thì ngay trên ứng dụng:",
        body: "Tại trang quản lý Facebook (/connect/facebook) nhấn nút “Ngắt kết nối”, hoặc tại trang quản lý TikTok (/connect/tiktok) nhấn “Hủy liên kết / Gỡ kênh”. Hệ thống sẽ xóa ngay lập tức mã truy cập, danh sách Trang/kênh đã đồng bộ và bản ghi cấu hình gắn với IP máy khỏi cơ sở dữ liệu.",
      },
      {
        title: "Cách 2 — Thu hồi từ cài đặt bảo mật Meta hoặc TikTok:",
        body: "Trên Facebook: vào Cài đặt & quyền riêng tư → Cài đặt → Tích hợp doanh nghiệp (Business Integrations) → chọn ứng dụng video_ai và nhấn Gỡ bỏ. Trên TikTok: vào Hồ sơ → Cài đặt & quyền riêng tư → Bảo mật & quyền → Quản lý quyền ứng dụng → Thu hồi quyền truy cập.",
      },
      {
        title: "Cách 3 — Gửi yêu cầu xóa dữ liệu qua Email:",
        body: "Gửi email tới st1vannguyen@gmail.com kèm Page ID, tên kênh TikTok hoặc địa chỉ IP phiên kết nối. Chúng tôi xác nhận và xóa sạch toàn bộ dữ liệu liên quan trong vòng 48 giờ làm việc.",
      },
    ],
    s5SlaNote: "Thời hạn xử lý tối đa cho yêu cầu xóa thủ công qua email: trong vòng 48 giờ (không quá 30 ngày theo luật định).",
    s6Title: "6. Quyền riêng tư của trẻ vị thành niên",
    s6Body:
      "Dịch vụ của chúng tôi hướng tới nhà sáng tạo nội dung và quản trị viên doanh nghiệp từ 13 tuổi trở lên (hoặc độ tuổi tối thiểu hợp pháp tại quốc gia cư trú theo quy định của Meta và TikTok). Chúng tôi không cố ý thu thập dữ liệu cá nhân của trẻ em dưới độ tuổi này.",
    s7Title: "7. Thay đổi chính sách",
    s7Body:
      "Khi có thay đổi về phạm vi quyền hoặc quy định pháp luật, chúng tôi sẽ cập nhật trực tiếp nội dung và ngày hiệu lực trên trang này để người dùng và đội ngũ kiểm duyệt theo dõi minh bạch.",
    s8Title: "8. Thông tin liên hệ",
    s8Body: "Mọi thắc mắc liên quan đến quyền riêng tư, bảo vệ dữ liệu hoặc yêu cầu kiểm duyệt ứng dụng, vui lòng liên hệ:",
    s8PrivacyEmailLabel: "Email phụ trách Quyền riêng tư & Hỗ trợ:",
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
    s1Title: "1. Scope & Operator",
    s1P1:
      "GN Social Studio (“we,” “our,” or “us”) operates the channel connection and social management workspace at https://nguyen-video.vercel.app. This Privacy Policy explains how we collect, process, store, and delete data when you browse our website or link Facebook Pages and TikTok accounts through official authorization flows.",
    s1P2:
      "Once signed in through /login with an authorized channel-manager account, users and reviewers access two dedicated management areas strictly scoped to Facebook (/connect/facebook) and TikTok (/connect/tiktok).",
    s2Title: "2. Data Processed & Permissions Required",
    s2Intro:
      "We follow data minimization principles: permissions are requested solely for connecting and displaying the social channels you explicitly authorize.",
    s2Permissions: [
      {
        platform: "Meta / Facebook Pages",
        description:
          "When you connect Facebook, the application uses permissions solely to view the list of Facebook Pages you administer, read Page engagement counts (followers and likes), view published Page posts and videos, and manage Page content strictly upon your confirmation.",
        retention:
          "Access tokens are stored securely server-side while active and permanently deleted as soon as you click Disconnect.",
      },
      {
        platform: "TikTok Creator Channels",
        description:
          "When you authenticate through TikTok Login Kit, the application requests permission solely to read your public profile details (display name, handle, avatar), view basic channel statistics (followers, total likes, video count), and display your channel's public video catalog.",
        retention:
          "OAuth tokens are stored securely server-side and deleted immediately when you click Disconnect.",
      },
    ],
    s2IpTitle: "Technical Metadata, Client IP & Account Binding:",
    s2IpBody:
      "When you sign in and configure a channel connection on /connect/facebook or /connect/tiktok, our backend stores your authenticated user identifier, request source IP address (via standard proxy headers such as X-Forwarded-For), and browser metadata in MongoDB to persist your channel settings and secure session access.",
    s3Title: "3. How We Use Collected Information",
    s3Intro: "Information received via Meta, TikTok, and technical request headers is used strictly to:",
    s3Items: [
      "Verify token validity and fetch only the Facebook Pages and TikTok profiles you authorized.",
      "Render channel profiles, engagement counters, and synced public post or video lists.",
      "Persist connection state bound to your account and machine IP for your active workspace.",
      "Maintain endpoint security, prevent unauthorized requests, and diagnose technical errors.",
    ],
    s3NoSale:
      "Strict Non-Disclosure Commitment: We NEVER sell, rent, trade, or transfer Meta Platform Data, TikTok channel data, or client IP records to third-party advertisers, analytics networks, or data brokers.",
    s4Title: "4. Data Security & Retention Schedule",
    s4P1:
      "All network communication between browsers, backend APIs, Meta, and TikTok uses HTTPS/TLS encryption. Access tokens are stored server-side and stripped from Page list JSON responses sent back to client browsers.",
    s4P2:
      "Connected channel records and tokens are retained only while the link remains active (and automatically purged after 30 days of inactivity, or immediately upon disconnection).",
    s5Title: "5. User Data Deletion Instructions",
    s5Intro:
      "In accordance with Meta and TikTok developer policies, you can revoke access and erase all associated data at any time using any of these three methods:",
    s5Steps: [
      {
        title: "Option 1 — Instant Self-Service Removal:",
        body: "Open /connect/facebook and click “Disconnect”, or open /connect/tiktok and click “Disconnect / Remove”. Our server immediately deletes your access tokens, cached Page/channel records, and the IP-linked configuration entry from the database.",
      },
      {
        title: "Option 2 — Revoke via Facebook or TikTok Security Settings:",
        body: "On Facebook: go to Settings & Privacy → Settings → Business Integrations, locate video_ai, and select Remove. On TikTok: open Settings and Privacy → Security & Permissions → Manage app permissions and revoke authorization.",
      },
      {
        title: "Option 3 — Email Deletion Request:",
        body: "Send an email to st1vannguyen@gmail.com specifying your Page ID, TikTok handle, or connection IP. All matching records will be permanently purged and confirmed within 48 business hours.",
      },
    ],
    s5SlaNote: "Maximum processing SLA for manual email requests: within 48 business hours (under the 30-day statutory cap).",
    s6Title: "6. Children's Privacy",
    s6Body:
      "GN Social Studio is intended for adult creators, marketers, and Page administrators aged 13 or older (or the applicable minimum digital consent age in your jurisdiction under Meta and TikTok rules). We do not knowingly collect data from children below this age.",
    s7Title: "7. Changes to This Policy",
    s7Body:
      "We may update this Privacy Policy whenever requested permissions or privacy laws change. Updates take effect immediately upon posting with a revised effective date above.",
    s8Title: "8. Contact Information",
    s8Body: "For privacy inquiries, data deletion assistance, or Meta/TikTok App Review verification, contact:",
    s8PrivacyEmailLabel: "Privacy & Support Contact:",
    s8DomainLabel: "Official Website:",
  },
};
