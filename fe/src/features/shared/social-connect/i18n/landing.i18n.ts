import { PublicLang } from "../context/public-lang.context";

export const landingCopy: Record<
  PublicLang,
  {
    heroTitle: string;
    heroDesc: string;
    primaryLoginCta: string;
    secondaryPrivacyCta: string;
    fbOpenCta: string;
    tkOpenCta: string;
    heroTrust1: string;
    heroTrust2: string;
    previewBadge: string;
    previewTabFb: string;
    previewTabTk: string;
    previewFbPageName: string;
    previewFbCategory: string;
    previewConnected: string;
    previewFollowers: string;
    previewLikes: string;
    previewPostsTitle: string;
    previewSamplePost1: string;
    previewSamplePost2: string;
    previewTkName: string;
    previewTkVideos: string;
    previewSampleVid1: string;
    previewSampleVid2: string;
    previewFootnote: string;
    splitTitle: string;
    splitDesc: string;
    splitNote: string;
    fbRowTitle: string;
    fbRowMeta: string;
    fbRowDesc: string;
    fbRowPoints: string[];
    fbRowActionAuth: string;
    fbRowActionGuest: string;
    tkRowTitle: string;
    tkRowMeta: string;
    tkRowDesc: string;
    tkRowPoints: string[];
    tkRowActionAuth: string;
    tkRowActionGuest: string;
    stepsTitle: string;
    steps: { title: string; desc: string }[];
    ctaTitle: string;
    ctaDesc: string;
    ctaLoginBtn: string;
    ctaPrivacyLink: string;
  }
> = {
  vi: {
    heroTitle: "Một bảng điều khiển gọn nhẹ cho Fanpage Facebook và kênh TikTok của bạn",
    heroDesc:
      "Thay vì mở nhiều trình duyệt để theo dõi từng Trang hay từng kênh riêng lẻ, GN Social Studio tập hợp quyền kết nối chính chủ vào một chỗ. Đăng nhập một lần để liên kết tài khoản qua cổng xác thực chính thức, xem số liệu cơ bản và gỡ quyền truy cập ngay khi cần.",
    primaryLoginCta: "Đăng nhập để quản lý kênh",
    secondaryPrivacyCta: "Chính sách bảo mật & xóa dữ liệu",
    fbOpenCta: "Mở Quản lý Facebook",
    tkOpenCta: "Mở Quản lý TikTok",
    heroTrust1: "Xác thực chính chủ qua Meta & TikTok",
    heroTrust2: "Thu hồi mã truy cập bất cứ lúc nào",
    previewBadge: "Xem trước giao diện",
    previewTabFb: "Facebook Fanpage",
    previewTabTk: "Kênh TikTok",
    previewFbPageName: "GN Media Community",
    previewFbCategory: "Trang cộng đồng",
    previewConnected: "Đang kết nối",
    previewFollowers: "Người theo dõi",
    previewLikes: "Lượt thích",
    previewPostsTitle: "Bài viết & Video đã đồng bộ (Minh họa)",
    previewSamplePost1: "Bản tin cập nhật sản phẩm tháng 12",
    previewSamplePost2: "Hậu trường thực hiện video giới thiệu",
    previewTkName: "GN Creator Studio",
    previewTkVideos: "Video trên kênh",
    previewSampleVid1: "Clip hướng dẫn kết nối kênh",
    previewSampleVid2: "Nhật ký phát triển tính năng mới",
    previewFootnote: "Dữ liệu minh họa bố cục giao diện quản lý kênh sau khi đăng nhập.",
    splitTitle: "Chỉ giữ lại đúng 2 việc bạn cần cho kênh mạng xã hội",
    splitDesc:
      "Tài khoản quản lý được thiết kế tối giản: tập trung hoàn toàn vào việc kết nối các Fanpage Facebook và kênh TikTok thuộc quyền sở hữu của bạn, theo dõi tương tác công khai và giữ quyền kiểm soát token minh bạch.",
    splitNote: "Không quảng cáo, không chia sẻ dữ liệu ra bên ngoài và luôn giữ toàn quyền thu hồi kết nối.",
    fbRowTitle: "Quản lý kết nối Facebook Fanpage",
    fbRowMeta: "Hỗ trợ đa Fanpage • Đồng bộ bài viết & video",
    fbRowDesc:
      "Liệt kê đầy đủ các Fanpage mà bạn giữ vai trò quản trị, kiểm tra hạn sử dụng mã truy cập và xem lại thông số người theo dõi, lượt thích cùng danh sách bài đăng trên từng Trang.",
    fbRowPoints: [
      "Xem danh sách Fanpage thuộc quyền quản trị",
      "Theo dõi lượt thích Trang, người theo dõi và bài đăng công khai",
      "Ngắt kết nối để xóa token và dữ liệu phiên khỏi hệ thống",
    ],
    fbRowActionAuth: "Truy cập trang Facebook",
    fbRowActionGuest: "Đăng nhập để mở Facebook",
    tkRowTitle: "Quản lý kết nối Kênh TikTok",
    tkRowMeta: "Ủy quyền trực tiếp qua TikTok Login Kit",
    tkRowDesc:
      "Chủ kênh đăng nhập trực tiếp trên màn hình ủy quyền chính thức của TikTok để đồng bộ hồ sơ công khai, thống kê lượt theo dõi, tổng lượt thích và danh mục video hiện có.",
    tkRowPoints: [
      "Ủy quyền an toàn không cần chia sẻ mật khẩu TikTok",
      "Xem nhanh hồ sơ kênh, số người theo dõi và video đã đăng",
      "Chủ động hủy liên kết chỉ với một thao tác xác nhận",
    ],
    tkRowActionAuth: "Truy cập trang TikTok",
    tkRowActionGuest: "Đăng nhập để mở TikTok",
    stepsTitle: "Quy trình kết nối minh bạch trong 3 bước",
    steps: [
      {
        title: "Đăng nhập tài khoản quản lý",
        desc: "Sử dụng tài khoản test (videotest@gmail.com / Matkhauvideo) hoặc tài khoản được cấp để mở 2 khu vực quản lý Facebook và TikTok.",
      },
      {
        title: "Cấp quyền qua cổng chính thức",
        desc: "Xác nhận quyền truy cập Fanpage Facebook hoặc đăng nhập kênh TikTok trực tiếp trên hệ thống ủy quyền chính hãng.",
      },
      {
        title: "Theo dõi & thu hồi chủ động",
        desc: "Xem số liệu kênh theo thời gian thực và nhấn Ngắt kết nối bất cứ khi nào muốn xóa dữ liệu khỏi cơ sở dữ liệu.",
      },
    ],
    ctaTitle: "Sẵn sàng kiểm tra kết nối Facebook & TikTok?",
    ctaDesc:
      "Đăng nhập bằng tài khoản dùng thử ở đầu trang để trải nghiệm đầy đủ giao diện quản lý kênh. Mọi thắc mắc kiểm duyệt xin gửi về st1vannguyen@gmail.com.",
    ctaLoginBtn: "Đi đến trang Đăng nhập",
    ctaPrivacyLink: "Xem hướng dẫn xóa dữ liệu",
  },
  en: {
    heroTitle: "One calm workspace to connect your Facebook Pages and TikTok channels",
    heroDesc:
      "Instead of juggling scattered browser tabs across platforms, GN Social Studio brings authorized channel connections into one place. Sign in once to link Pages and TikTok profiles through official consent flows, review basic insights, and revoke access anytime.",
    primaryLoginCta: "Sign in to manage channels",
    secondaryPrivacyCta: "Privacy & data deletion policy",
    fbOpenCta: "Open Facebook Manager",
    tkOpenCta: "Open TikTok Manager",
    heroTrust1: "Official consent via Meta & TikTok",
    heroTrust2: "Revoke access tokens anytime",
    previewBadge: "Interactive preview",
    previewTabFb: "Facebook Pages",
    previewTabTk: "TikTok Channels",
    previewFbPageName: "GN Media Community",
    previewFbCategory: "Community Page",
    previewConnected: "Connected",
    previewFollowers: "Followers",
    previewLikes: "Likes",
    previewPostsTitle: "Synced Posts & Videos (Sample Preview)",
    previewSamplePost1: "December Product Release Notes",
    previewSamplePost2: "Behind the scenes of our studio setup",
    previewTkName: "GN Creator Studio",
    previewTkVideos: "Channel Videos",
    previewSampleVid1: "How to connect your creator channel",
    previewSampleVid2: "Monthly workspace workflow tour",
    previewFootnote: "Illustrative preview showing the channel workspace layout after signing in.",
    splitTitle: "Focused strictly on the two tools your social channels need",
    splitDesc:
      "The social-manager workspace keeps things straightforward: connect the Facebook Pages and TikTok profiles you own, monitor public engagement stats, and retain full control over active tokens.",
    splitNote: "No ads, no third-party data sharing, and instant token removal on disconnect.",
    fbRowTitle: "Facebook Page Connection",
    fbRowMeta: "Multi-Page support • Posts & Reels visibility",
    fbRowDesc:
      "List every Facebook Page you administer, check access token status, and review follower counts, page likes, and recent published Page videos or posts.",
    fbRowPoints: [
      "View all Facebook Pages authorized by your admin account",
      "Inspect follower totals, page likes, and published Page posts",
      "Disconnect anytime to purge session tokens and stored records",
    ],
    fbRowActionAuth: "Open Facebook Page Tool",
    fbRowActionGuest: "Sign in for Facebook",
    tkRowTitle: "TikTok Channel Connection",
    tkRowMeta: "Official TikTok Login Kit OAuth",
    tkRowDesc:
      "Creators authenticate directly on TikTok's official consent screen to sync public profile metadata, follower and like counts, and their public video catalog.",
    tkRowPoints: [
      "OAuth consent without ever sharing your TikTok password",
      "Review channel handle, follower totals, and published videos",
      "Revoke authorization and delete stored tokens with one click",
    ],
    tkRowActionAuth: "Open TikTok Channel Tool",
    tkRowActionGuest: "Sign in for TikTok",
    stepsTitle: "Three clear steps from sign-in to channel insights",
    steps: [
      {
        title: "Sign in with your manager account",
        desc: "Use the test account (videotest@gmail.com / Matkhauvideo) or your workspace credentials to unlock Facebook and TikTok management.",
      },
      {
        title: "Authorize on official platform screens",
        desc: "Link managed Facebook Pages or sign into TikTok directly through each platform's official authorization screen.",
      },
      {
        title: "Review metrics or disconnect anytime",
        desc: "Browse synced channel profiles and click Disconnect whenever you want stored tokens removed from the database.",
      },
    ],
    ctaTitle: "Ready to review Facebook and TikTok connections?",
    ctaDesc:
      "Sign in with the test credentials shown in the header to test both channel tools. For reviewer support, email st1vannguyen@gmail.com.",
    ctaLoginBtn: "Go to Sign In",
    ctaPrivacyLink: "View data deletion guide",
  },
};
