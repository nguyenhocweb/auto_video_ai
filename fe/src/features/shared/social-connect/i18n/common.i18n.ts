import { PublicLang } from "../context/public-lang.context";

export const commonCopy: Record<
  PublicLang,
  {
    brandTagline: string;
    navHome: string;
    navFacebook: string;
    navTikTok: string;
    navPrivacy: string;
    navTerms: string;
    signIn: string;
    signOut: string;
    openMenuAria: string;
    langSwitchAria: string;
    topTestLabel: string;
    topTestEmailLabel: string;
    topTestPassLabel: string;
    topTestCta: string;
    footerDesc: string;
    footerDataDeletion: string;
    footerDomainNote: string;
    footerSupport: string;
    footerTestNote: string;
    closeBtn: string;
  }
> = {
  vi: {
    brandTagline: "Quản lý & Kết nối Kênh",
    navHome: "Trang chủ",
    navFacebook: "Kết nối Facebook",
    navTikTok: "Kết nối TikTok",
    navPrivacy: "Quyền riêng tư",
    navTerms: "Điều khoản",
    signIn: "Đăng nhập",
    signOut: "Đăng xuất",
    openMenuAria: "Mở menu điều hướng",
    langSwitchAria: "Chuyển đổi ngôn ngữ Tiếng Việt / English",
    topTestLabel: "Tài khoản dùng thử (Quản lý Facebook & TikTok):",
    topTestEmailLabel: "Email:",
    topTestPassLabel: "Mật khẩu:",
    topTestCta: "Đăng nhập ngay",
    footerDesc: "Công cụ kết nối Fanpage Facebook và Kênh TikTok qua API chính thức.",
    footerDataDeletion: "Xóa dữ liệu người dùng",
    footerDomainNote: "GN Social Studio. Vận hành tại nguyen-video.vercel.app",
    footerSupport: "Liên hệ hỗ trợ: st1vannguyen@gmail.com",
    footerTestNote: "Tài khoản test: videotest@gmail.com / Matkhauvideo",
    closeBtn: "Đóng",
  },
  en: {
    brandTagline: "Channel Connection Hub",
    navHome: "Home",
    navFacebook: "Connect Facebook",
    navTikTok: "Connect TikTok",
    navPrivacy: "Privacy Policy",
    navTerms: "Terms of Service",
    signIn: "Sign In",
    signOut: "Sign Out",
    openMenuAria: "Toggle navigation menu",
    langSwitchAria: "Switch language between Vietnamese and English",
    topTestLabel: "Test Account (Facebook & TikTok Management):",
    topTestEmailLabel: "Email:",
    topTestPassLabel: "Password:",
    topTestCta: "Sign in",
    footerDesc: "Official channel connection workspace for Facebook Pages and TikTok Creators.",
    footerDataDeletion: "Data Deletion",
    footerDomainNote: "GN Social Studio. Hosted at nguyen-video.vercel.app",
    footerSupport: "Contact Support: st1vannguyen@gmail.com",
    footerTestNote: "Test login: videotest@gmail.com / Matkhauvideo",
    closeBtn: "Close",
  },
};
