import { PublicLang } from "../context/public-lang.context";

export const landingCopy: Record<
  PublicLang,
  {
    heroTitle: string;
    heroDesc: string;
    fbCta: string;
    tiktokCta: string;
    trustOfficialApi: string;
    trustNoLogin: string;
    hubTitle: string;
    hubSubtitle: string;
    hubBadge: string;
    hubFbTitle: string;
    hubFbSub: string;
    hubTikTokTitle: string;
    hubTikTokSub: string;
    hubEnter: string;
    hubNote: string;
    fbCardTitle: string;
    fbCardSubtitle: string;
    fbCardDesc: string;
    fbBullet1Pre: string;
    fbBullet2Pre: string;
    fbBullet3: string;
    fbCardAction: string;
    tiktokCardTitle: string;
    tiktokCardSubtitle: string;
    tiktokCardDesc: string;
    tiktokBullet1Pre: string;
    tiktokBullet1And: string;
    tiktokBullet2Pre: string;
    tiktokBullet3: string;
    tiktokCardAction: string;
    principlesTitle: string;
    principlesDesc: string;
    principle1Title: string;
    principle1Desc: string;
    principle2Title: string;
    principle2Desc: string;
    principle3Title: string;
    principle3Desc: string;
  }
> = {
  vi: {
    heroTitle: "Kết nối và quản lý kênh Facebook, TikTok ở một chỗ",
    heroDesc:
      "GN Social Studio giúp người quản trị trang và nhà sáng tạo nội dung liên kết các Fanpage Facebook cùng kênh TikTok chính chủ thông qua cổng xác thực chính thức. Bạn có thể kiểm tra trạng thái kết nối, theo dõi số liệu tương tác cơ bản và gỡ quyền truy cập bất cứ lúc nào.",
    fbCta: "Mở trang Kết nối Facebook",
    tiktokCta: "Mở trang Kết nối TikTok",
    trustOfficialApi: "Ủy quyền qua Meta Graph API & TikTok OAuth v2",
    trustNoLogin: "Không yêu cầu đăng nhập để kiểm tra luồng thêm kênh",
    hubTitle: "Trạm Điều Phối Kênh",
    hubSubtitle: "Chọn nền tảng để truy cập ngay",
    hubBadge: "API Sẵn sàng",
    hubFbTitle: "Facebook Fanpage",
    hubFbSub: "pages_show_list • pages_read_engagement",
    hubTikTokTitle: "TikTok Creator",
    hubTikTokSub: "TikTok Login Kit • Open API v2",
    hubEnter: "Vào trang →",
    hubNote:
      "Mỗi đường dẫn hoạt động độc lập cho từng nền tảng để nhà phát triển và người dùng dễ dàng kiểm tra quá trình cấp quyền, đồng bộ hồ sơ và hủy liên kết tài khoản.",
    fbCardTitle: "Kết nối Facebook Fanpage",
    fbCardSubtitle: "Meta Graph API v20.0",
    fbCardDesc:
      "Dành cho quản trị viên Trang muốn tập hợp danh sách Fanpage mình quản lý vào một bảng theo dõi gọn gàng, kiểm tra hạn sử dụng Access Token và xem lại danh sách bài đăng hoặc video hiện có trên Trang.",
    fbBullet1Pre: "Liệt kê các Fanpage mà tài khoản đã cấp quyền qua ",
    fbBullet2Pre: "Đọc số người theo dõi, lượt thích và dữ liệu bài viết qua ",
    fbBullet3: "Hỗ trợ kiểm tra thời hạn token và xóa kết nối phiên bất cứ lúc nào",
    fbCardAction: "Truy cập trang Facebook",
    tiktokCardTitle: "Kết nối Kênh TikTok",
    tiktokCardSubtitle: "TikTok Login Kit & Open API v2",
    tiktokCardDesc:
      "Cho phép chủ kênh TikTok đăng nhập xác thực trực tiếp trên cổng ủy quyền chính thức của TikTok, đồng bộ thông tin hồ sơ kênh, thống kê người theo dõi và danh sách video công khai đang hoạt động.",
    tiktokBullet1Pre: "Ủy quyền OAuth v2 chuẩn với scope ",
    tiktokBullet1And: " và ",
    tiktokBullet2Pre: "Hiển thị danh sách video trên kênh thông qua quyền ",
    tiktokBullet3: "Người dùng có nút hủy liên kết để thu hồi và xóa token ngay lập tức",
    tiktokCardAction: "Truy cập trang TikTok",
    principlesTitle: "Nguyên tắc bảo vệ tài khoản khi kết nối",
    principlesDesc:
      "Hệ thống không bao giờ yêu cầu mật khẩu Facebook hay TikTok của bạn. Mọi kết nối đều đi qua cơ chế cấp mã truy cập có phạm vi giới hạn và có thể thu hồi bất cứ lúc nào.",
    principle1Title: "Chỉ nhận quyền bạn cho phép",
    principle1Desc:
      "Mỗi nền tảng đều hiển thị rõ danh sách quyền trước khi bạn xác nhận đồng ý kết nối kênh với GN Social Studio.",
    principle2Title: "Không chia sẻ cho bên thứ ba",
    principle2Desc:
      "Thông tin kênh, chỉ số lượt thích hay bài viết chỉ phục vụ hiển thị trong không gian làm việc của chính chủ tài khoản.",
    principle3Title: "Thu hồi và xóa dữ liệu ngay",
    principle3Desc:
      "Nhấn nút Hủy liên kết trên trang quản lý kênh để xóa ngay Access Token và hồ sơ lưu tạm khỏi máy chủ của chúng tôi.",
  },
  en: {
    heroTitle: "Connect and manage your Facebook Pages and TikTok channels in one place",
    heroDesc:
      "GN Social Studio helps Page administrators and content creators link their authorized Facebook Pages and TikTok channels through official API consent flows. Review connection health, check basic engagement metrics, and revoke access at any time.",
    fbCta: "Open Facebook Connect",
    tiktokCta: "Open TikTok Connect",
    trustOfficialApi: "Authorized via Meta Graph API & TikTok OAuth v2",
    trustNoLogin: "No account sign-in required to inspect channel onboarding",
    hubTitle: "Channel Connection Hub",
    hubSubtitle: "Select a platform to open directly",
    hubBadge: "API Ready",
    hubFbTitle: "Facebook Pages",
    hubFbSub: "pages_show_list • pages_read_engagement",
    hubTikTokTitle: "TikTok Creators",
    hubTikTokSub: "TikTok Login Kit • Open API v2",
    hubEnter: "Open page →",
    hubNote:
      "Each platform has a standalone public connection route so developers and app reviewers can inspect OAuth consent, profile syncing, and token revocation independently.",
    fbCardTitle: "Connect Facebook Pages",
    fbCardSubtitle: "Meta Graph API v20.0",
    fbCardDesc:
      "Built for Page administrators who want a clear overview of the Fanpages they manage, verify token expiration windows, and review published Page posts and videos.",
    fbBullet1Pre: "List authorized Facebook Pages granted via ",
    fbBullet2Pre: "Inspect followers, page likes, and post metrics via ",
    fbBullet3: "Check token validity window and disconnect the browser session anytime",
    fbCardAction: "Go to Facebook Connect",
    tiktokCardTitle: "Connect TikTok Channels",
    tiktokCardSubtitle: "TikTok Login Kit & Open API v2",
    tiktokCardDesc:
      "Allows creators to authenticate directly on TikTok's official OAuth consent screen, synchronize profile details, view follower and like totals, and inspect public videos.",
    tiktokBullet1Pre: "Standard OAuth v2 authorization with ",
    tiktokBullet1And: " and ",
    tiktokBullet2Pre: "Sync public channel videos via ",
    tiktokBullet3: "One-action disconnect control deletes stored access tokens immediately",
    tiktokCardAction: "Go to TikTok Connect",
    principlesTitle: "Account protection principles",
    principlesDesc:
      "We never ask for your Facebook or TikTok password. Every connection relies on scoped official access tokens that you can revoke at any time.",
    principle1Title: "Scoped permissions only",
    principle1Desc:
      "Each platform displays the exact permission scopes on its official consent screen before you link a channel.",
    principle2Title: "Zero third-party data resale",
    principle2Desc:
      "Channel profiles, engagement counts, and synced media metadata are displayed solely for your active workspace session.",
    principle3Title: "Instant revocation and deletion",
    principle3Desc:
      "Use the Disconnect button on either channel page to purge stored tokens and session records immediately.",
  },
};
