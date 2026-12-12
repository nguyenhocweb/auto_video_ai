import { PublicLang } from "../context/public-lang.context";

export const facebookCopy: Record<
  PublicLang,
  {
    pageTitle: string;
    pageSubtitle: string;
    tokenActiveFallback: string;
    tokenNeedsUpdate: string;
    tokenNotConnectedPrompt: string;
    btnUpdateToken: string;
    btnSync: string;
    btnSyncing: string;
    btnDisconnect: string;
    disconnectFail: string;
    gridTitlePrefix: string;
    gridSyncing: string;
    gridSubtitle: string;
    btnRefresh: string;
    expiredTitle: string;
    expiredDesc: string;
    expiredAction: string;
    emptyTitle: string;
    emptyDesc: string;
    emptyAction: string;
    statusExpired: string;
    statusConnected: string;
    statusRenewNeeded: string;
    openOnFacebook: string;
    statFollowers: string;
    statLikes: string;
    statVideos: string;
    statPosts: string;
    tabVideos: string;
    tabPosts: string;
    tabSourceNote: string;
    loadingVideos: string;
    emptyVideosTitle: string;
    emptyVideosDesc: string;
    loadingPosts: string;
    emptyPostsTitle: string;
    emptyPostsDesc: string;
    colVideo: string;
    colPost: string;
    colPublishedAt: string;
    colViews: string;
    colEngagement: string;
    colLink: string;
    viewLink: string;
    disclosureTitle: string;
    disclosureBodyPre: string;
    disclosureBodyAnd: string;
    disclosureBodyPost: string;
    confirmTitle: string;
    confirmMessage: string;
    confirmAction: string;
    modalTitle: string;
    modalDoneTitle: string;
    modalDoneBtn: string;
    modalGuideTitle: string;
    modalStep1: string;
    modalStep2Pre: string;
    modalStep2Mid: string;
    modalStep3Pre: string;
    modalStep3Mid: string;
    modalStep4: string;
    modalLabel: string;
    modalHint: string;
    modalCancel: string;
    modalSubmitting: string;
    modalSubmit: string;
    modalErrFallback: string;
    modalValidationRequired: string;
  }
> = {
  vi: {
    pageTitle: "Kết nối & Quản lý Facebook Fanpage",
    pageSubtitle:
      "Liên kết Fanpage Facebook thông qua Meta Graph API v20.0, đồng bộ thông số trang và thu hồi quyền bất cứ lúc nào.",
    tokenActiveFallback: "Token Đang Hoạt Động",
    tokenNeedsUpdate: "Token cần cập nhật",
    tokenNotConnectedPrompt: "Chưa kết nối Token (Bấm để thêm Fanpage)",
    btnUpdateToken: "Cập nhật Token",
    btnSync: "Đồng bộ",
    btnSyncing: "Đang đồng bộ...",
    btnDisconnect: "Ngắt kết nối",
    disconnectFail: "Không thể ngắt kết nối phiên Facebook lúc này, vui lòng thử lại.",
    gridTitlePrefix: "Danh sách Fanpage quản lý",
    gridSyncing: "Đang đồng bộ...",
    gridSubtitle: "Chọn một Fanpage bên dưới để xem chỉ số tương tác và danh sách bài viết công khai",
    btnRefresh: "Làm mới",
    expiredTitle: "Access Token hiện tại đã hết hạn hoặc bị thu hồi",
    expiredDesc: "Vui lòng cập nhật mã truy cập mới để tiếp tục đồng bộ danh sách Fanpage từ Meta.",
    expiredAction: "Cập nhật Token ngay",
    emptyTitle: "Chưa có Fanpage nào được kết nối",
    emptyDesc: "Nhấn nút bên dưới để nhập Meta Access Token và tải danh sách Fanpage do bạn quản trị.",
    emptyAction: "Thêm Fanpage mới",
    statusExpired: "Hết hạn",
    statusConnected: "Đang kết nối",
    statusRenewNeeded: "Cần gia hạn Token",
    openOnFacebook: "Mở Fanpage trên Facebook",
    statFollowers: "Người theo dõi",
    statLikes: "Lượt thích Trang",
    statVideos: "Video đã đồng bộ",
    statPosts: "Bài viết đã đồng bộ",
    tabVideos: "Thước phim & Video",
    tabPosts: "Bài viết đã đăng",
    tabSourceNote: "Dữ liệu đọc trực tiếp từ Meta Graph API",
    loadingVideos: "Đang tải danh sách Video từ Fanpage...",
    emptyVideosTitle: "Chưa có video nào được đồng bộ",
    emptyVideosDesc: "Fanpage này chưa đăng video công khai nào hoặc token chưa bao gồm quyền đọc nội dung Trang.",
    loadingPosts: "Đang tải danh sách bài viết từ Fanpage...",
    emptyPostsTitle: "Chưa có bài viết nào được đồng bộ",
    emptyPostsDesc: "Trang này hiện chưa có bài viết công khai hoặc chưa cấp quyền đọc nội dung bài viết.",
    colVideo: "Nội dung video",
    colPost: "Nội dung bài viết",
    colPublishedAt: "Thời gian đăng",
    colViews: "Lượt xem",
    colEngagement: "Tương tác",
    colLink: "Liên kết",
    viewLink: "Xem",
    disclosureTitle: "Minh bạch phạm vi quyền Meta Graph API",
    disclosureBodyPre:
      "Trang kết nối này cho phép quản trị viên Fanpage kiểm tra luồng liên kết tài khoản trực tiếp không cần đăng nhập hệ thống nội bộ. Các quyền ",
    disclosureBodyAnd: " và ",
    disclosureBodyPost:
      " chỉ được sử dụng cho các Trang được bạn ủy quyền rõ ràng. Bạn có thể bấm nút “Ngắt kết nối” để xóa hoàn toàn mã truy cập khỏi phiên hiện tại.",
    confirmTitle: "Ngắt kết nối phiên Facebook?",
    confirmMessage: "Hệ thống sẽ xóa Access Token và danh sách Fanpage đã đồng bộ trong phiên trình duyệt này.",
    confirmAction: "Ngắt kết nối ngay",
    modalTitle: "Kết nối Fanpage qua Meta Access Token",
    modalDoneTitle: "Kết nối hoàn tất",
    modalDoneBtn: "Đóng và xem danh sách Fanpage",
    modalGuideTitle: "Hướng dẫn cấp quyền Fanpage chính chủ:",
    modalStep1: "Đảm bảo tài khoản Facebook của bạn đã chấp nhận vai trò quản trị viên trên Fanpage cần liên kết.",
    modalStep2Pre: "Mở ",
    modalStep2Mid: " và chọn ứng dụng video_ai (App ID: 1815527473001673).",
    modalStep3Pre: "Chọn cấp đầy đủ các quyền quản lý Trang (đọc danh sách Trang, đọc tương tác, đọc nội dung và quản lý bài viết Trang)",
    modalStep3Mid: " rồi bấm Generate Access Token.",
    modalStep4: "Dán mã truy cập vừa tạo vào ô bên dưới để đồng bộ danh sách Trang.",
    modalLabel: "Meta User Access Token hoặc Page Token",
    modalHint: "Mã truy cập chỉ được dùng để xác minh và đọc danh sách Trang thuộc phiên của bạn.",
    modalCancel: "Hủy",
    modalSubmitting: "Đang đồng bộ Fanpage...",
    modalSubmit: "Xác nhận & Thêm Fanpage",
    modalErrFallback: "Không thể xác thực Token từ Meta Graph API.",
    modalValidationRequired: "Vui lòng dán Meta User Access Token hoặc Page Token hợp lệ",
  },
  en: {
    pageTitle: "Connect & Manage Facebook Pages",
    pageSubtitle:
      "Link authorized Facebook Pages via Meta Graph API v20.0, sync Page metrics, and revoke access anytime.",
    tokenActiveFallback: "Active Token",
    tokenNeedsUpdate: "Token needs renewal",
    tokenNotConnectedPrompt: "Not connected (Click to add Pages)",
    btnUpdateToken: "Update Token",
    btnSync: "Sync",
    btnSyncing: "Syncing...",
    btnDisconnect: "Disconnect",
    disconnectFail: "Could not disconnect the Facebook session right now. Please try again.",
    gridTitlePrefix: "Managed Facebook Pages",
    gridSyncing: "Syncing...",
    gridSubtitle: "Select a Page below to view engagement counts and recent public Page content",
    btnRefresh: "Refresh",
    expiredTitle: "Current Access Token has expired or been revoked",
    expiredDesc: "Please provide a valid token to continue synchronizing your managed Pages from Meta.",
    expiredAction: "Update Token Now",
    emptyTitle: "No Facebook Pages connected yet",
    emptyDesc: "Click below to enter a Meta Access Token and load the Facebook Pages you administer.",
    emptyAction: "Add Facebook Page",
    statusExpired: "Expired",
    statusConnected: "Connected",
    statusRenewNeeded: "Renewal required",
    openOnFacebook: "Open on Facebook",
    statFollowers: "Followers",
    statLikes: "Page Likes",
    statVideos: "Synced Videos",
    statPosts: "Synced Posts",
    tabVideos: "Reels & Videos",
    tabPosts: "Published Posts",
    tabSourceNote: "Live data synced via Meta Graph API",
    loadingVideos: "Loading videos from Facebook Page...",
    emptyVideosTitle: "No synced videos found",
    emptyVideosDesc: "This Page has no public videos yet or the token does not include Page content read permissions.",
    loadingPosts: "Loading published posts from Facebook Page...",
    emptyPostsTitle: "No synced posts found",
    emptyPostsDesc: "This Page has no public posts yet or lacks permission to read Page post content.",
    colVideo: "Video content",
    colPost: "Post content",
    colPublishedAt: "Published at",
    colViews: "Views",
    colEngagement: "Engagement",
    colLink: "Link",
    viewLink: "View",
    disclosureTitle: "Meta Graph API Permission Transparency",
    disclosureBodyPre:
      "This standalone page lets Page administrators and Meta reviewers verify channel connection without signing into an internal workspace. Permissions ",
    disclosureBodyAnd: " and ",
    disclosureBodyPost:
      " are scoped strictly to the Pages you authorize. Click “Disconnect” anytime to permanently delete the stored token for this browser session.",
    confirmTitle: "Disconnect Facebook session?",
    confirmMessage: "Your Meta Access Token and synced Page list for this browser session will be permanently removed.",
    confirmAction: "Disconnect Now",
    modalTitle: "Connect Pages via Meta Access Token",
    modalDoneTitle: "Connection Complete",
    modalDoneBtn: "Close and view Page list",
    modalGuideTitle: "How to authorize your managed Pages:",
    modalStep1: "Confirm your Facebook account holds an active Admin/Page role on the Pages you want to link.",
    modalStep2Pre: "Open ",
    modalStep2Mid: " and select Meta App video_ai (App ID: 1815527473001673).",
    modalStep3Pre: "Grant the Page management permissions (list Pages, read engagement, read Page content, and manage posts)",
    modalStep3Mid: " then click Generate Access Token.",
    modalStep4: "Paste the generated Access Token below to fetch and link your Pages.",
    modalLabel: "Meta User Access Token or Page Token",
    modalHint: "Your token is stored server-side solely for this isolated session and never exposed in public responses.",
    modalCancel: "Cancel",
    modalSubmitting: "Syncing Pages...",
    modalSubmit: "Confirm & Add Pages",
    modalErrFallback: "Could not verify the Access Token with Meta Graph API.",
    modalValidationRequired: "Please paste a valid Meta User Access Token or Page Token",
  },
};
