import { PublicLang } from "../context/public-lang.context";

export const tiktokCopy: Record<
  PublicLang,
  {
    pageTitle: string;
    pageSubtitle: string;
    connectedPrefix: string;
    connectedSuffix: string;
    notConnectedPrompt: string;
    btnAddChannel: string;
    btnOpeningTikTok: string;
    btnSync: string;
    btnSyncing: string;
    connectedAlert: string;
    errorAlertPrefix: string;
    disconnectSuccessPre: string;
    disconnectSuccessPost: string;
    disconnectFail: string;
    gridTitlePrefix: string;
    gridSubtitle: string;
    btnRefresh: string;
    emptyTitle: string;
    emptyDesc: string;
    redirectingLabel: string;
    statusConnected: string;
    openChannel: string;
    selectingThisChannel: string;
    removeChannel: string;
    removeTooltip: string;
    openTikTok: string;
    disconnectBtn: string;
    statFollowers: string;
    statLikes: string;
    statChannelVideos: string;
    statSyncedVideos: string;
    sectionVideosTitle: string;
    sectionSourceNote: string;
    loadingVideos: string;
    emptyVideosTitlePrefix: string;
    emptyVideosDescPre: string;
    emptyVideosDescPost: string;
    colVideo: string;
    colDuration: string;
    colPublishedAt: string;
    colViews: string;
    colEngagement: string;
    colOpenOnTikTok: string;
    unknownTime: string;
    openLink: string;
    disclosureTitle: string;
    disclosureBodyPre: string;
    disclosureBodyAnd: string;
    disclosureBodyPost: string;
    confirmTitle: string;
    confirmMessagePre: string;
    confirmMessagePost: string;
    confirmAction: string;
  }
> = {
  vi: {
    pageTitle: "Kết nối & Quản lý Kênh TikTok",
    pageSubtitle:
      "Liên kết tài khoản TikTok trực tiếp qua TikTok Login Kit OAuth v2, theo dõi số liệu hồ sơ và thu hồi quyền dễ dàng.",
    connectedPrefix: "Đang kết nối:",
    connectedSuffix: "kênh hoạt động",
    notConnectedPrompt: "Chưa kết nối kênh (Bấm để thêm kênh)",
    btnAddChannel: "Thêm kênh TikTok mới",
    btnOpeningTikTok: "Đang mở TikTok...",
    btnSync: "Đồng bộ",
    btnSyncing: "Đang đồng bộ...",
    connectedAlert: "Kênh TikTok đã được ủy quyền và thêm thành công vào danh sách quản lý.",
    errorAlertPrefix: "Kết nối TikTok chưa hoàn tất:",
    disconnectSuccessPre: 'Đã hủy liên kết kênh "',
    disconnectSuccessPost: '" và xóa token thành công.',
    disconnectFail: "Không thể hủy liên kết kênh lúc này, vui lòng thử lại.",
    gridTitlePrefix: "Danh sách Kênh TikTok quản lý",
    gridSubtitle: "Chọn một kênh để kiểm tra chỉ số tương tác hoặc ngắt kết nối ủy quyền TikTok OAuth v2",
    btnRefresh: "Làm mới",
    emptyTitle: "Chưa có kênh TikTok nào được liên kết",
    emptyDesc:
      'Nhấn nút "Thêm kênh TikTok mới" để đăng nhập qua cổng TikTok Login Kit chính thức và đồng bộ hồ sơ kênh của bạn.',
    redirectingLabel: "Đang chuyển hướng...",
    statusConnected: "Đang kết nối",
    openChannel: "Mở kênh",
    selectingThisChannel: "Đang chọn kênh này",
    removeChannel: "Gỡ kênh",
    removeTooltip: "Hủy liên kết kênh",
    openTikTok: "Mở TikTok",
    disconnectBtn: "Hủy liên kết",
    statFollowers: "Người theo dõi",
    statLikes: "Lượt thích Kênh",
    statChannelVideos: "Video trên kênh",
    statSyncedVideos: "Video đã đồng bộ",
    sectionVideosTitle: "Thước phim & Video",
    sectionSourceNote: "Dữ liệu đồng bộ trực tiếp từ TikTok Open API v2",
    loadingVideos: "Đang tải danh sách Video từ TikTok Open API v2...",
    emptyVideosTitlePrefix: "Chưa có video nào trên kênh",
    emptyVideosDescPre: "Kênh này chưa có video công khai được đồng bộ hoặc phiên ủy quyền chưa kích hoạt ",
    emptyVideosDescPost: "quyền xem danh sách video công khai.",
    colVideo: "Video",
    colDuration: "Thời lượng",
    colPublishedAt: "Thời gian đăng",
    colViews: "Lượt xem",
    colEngagement: "Tương tác",
    colOpenOnTikTok: "Xem trên TikTok",
    unknownTime: "Chưa rõ",
    openLink: "Mở",
    disclosureTitle: "Minh bạch phạm vi quyền TikTok Open API v2",
    disclosureBodyPre:
      "Quá trình thêm kênh diễn ra trực tiếp trên màn hình xác thực chính thức của TikTok (OAuth v2 Login Kit) với các quyền ",
    disclosureBodyAnd: " và ",
    disclosureBodyPost:
      '. Chủ kênh hoàn toàn chủ động cấp quyền và có thể bấm nút "Hủy liên kết" để xóa Access Token ngay lập tức.',
    confirmTitle: "Hủy liên kết kênh TikTok?",
    confirmMessagePre: 'Kênh "',
    confirmMessagePost: '" sẽ bị ngắt kết nối và Access Token của phiên này sẽ bị xóa khỏi hệ thống.',
    confirmAction: "Hủy liên kết ngay",
  },
  en: {
    pageTitle: "Connect & Manage TikTok Channels",
    pageSubtitle:
      "Authorize TikTok accounts directly via TikTok Login Kit OAuth v2, inspect profile insights, and revoke access anytime.",
    connectedPrefix: "Connected:",
    connectedSuffix: "active channel(s)",
    notConnectedPrompt: "No channel connected (Click to link)",
    btnAddChannel: "Add TikTok Channel",
    btnOpeningTikTok: "Opening TikTok...",
    btnSync: "Sync",
    btnSyncing: "Syncing...",
    connectedAlert: "TikTok channel authorized and added to your workspace successfully.",
    errorAlertPrefix: "TikTok authorization was not completed:",
    disconnectSuccessPre: 'Disconnected channel "',
    disconnectSuccessPost: '" and deleted its OAuth tokens.',
    disconnectFail: "Could not disconnect the channel right now. Please try again.",
    gridTitlePrefix: "Connected TikTok Channels",
    gridSubtitle: "Select a channel to inspect synced profile insights or revoke TikTok OAuth v2 authorization",
    btnRefresh: "Refresh",
    emptyTitle: "No TikTok channels connected yet",
    emptyDesc:
      'Click "Add TikTok Channel" to authenticate through TikTok Login Kit and synchronize your creator profile.',
    redirectingLabel: "Redirecting...",
    statusConnected: "Connected",
    openChannel: "Open profile",
    selectingThisChannel: "Selected channel",
    removeChannel: "Disconnect",
    removeTooltip: "Disconnect channel",
    openTikTok: "Open TikTok",
    disconnectBtn: "Disconnect",
    statFollowers: "Followers",
    statLikes: "Channel Likes",
    statChannelVideos: "Channel Videos",
    statSyncedVideos: "Synced Videos",
    sectionVideosTitle: "Videos",
    sectionSourceNote: "Synced directly via TikTok Open API v2",
    loadingVideos: "Loading videos from TikTok Open API v2...",
    emptyVideosTitlePrefix: "No public videos synced for",
    emptyVideosDescPre: "This channel has no public videos synced yet or the authorization did not grant ",
    emptyVideosDescPost: "permission to read public videos.",
    colVideo: "Video",
    colDuration: "Duration",
    colPublishedAt: "Published at",
    colViews: "Views",
    colEngagement: "Engagement",
    colOpenOnTikTok: "Watch on TikTok",
    unknownTime: "Unknown",
    openLink: "Open",
    disclosureTitle: "TikTok Open API v2 Scope & Consent Transparency",
    disclosureBodyPre:
      "Channel linking happens directly on TikTok's official OAuth v2 consent screen with scopes ",
    disclosureBodyAnd: " and ",
    disclosureBodyPost:
      '. Creators remain in full control of granted permissions and can click "Disconnect" anytime to delete stored OAuth tokens immediately.',
    confirmTitle: "Disconnect TikTok channel?",
    confirmMessagePre: 'Channel "',
    confirmMessagePost: '" will be unlinked and all stored access tokens for this session will be removed.',
    confirmAction: "Disconnect Now",
  },
};
