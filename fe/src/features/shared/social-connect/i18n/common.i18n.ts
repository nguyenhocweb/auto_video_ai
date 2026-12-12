import { PublicLang } from "../context/public-lang.context";

export const commonCopy: Record<
  PublicLang,
  {
    brandTagline: string;
    backToHome: string;
    navHome: string;
    navFacebook: string;
    navTikTok: string;
    navPrivacy: string;
    navTerms: string;
    openMenuAria: string;
    langSwitchAria: string;
    footerDesc: string;
    footerDataDeletion: string;
    footerDomainNote: string;
    footerSupport: string;
    closeBtn: string;
  }
> = {
  vi: {
    brandTagline: "Quản lý & Kết nối Kênh",
    backToHome: "Quay lại Trang chủ",
    navHome: "Trang chủ",
    navFacebook: "Kết nối Facebook",
    navTikTok: "Kết nối TikTok",
    navPrivacy: "Quyền riêng tư",
    navTerms: "Điều khoản",
    openMenuAria: "Mở menu điều hướng",
    langSwitchAria: "Chuyển đổi ngôn ngữ Tiếng Việt / English",
    footerDesc: "Công cụ kết nối Fanpage Facebook và Kênh TikTok qua API chính thức.",
    footerDataDeletion: "Xóa dữ liệu người dùng",
    footerDomainNote: "GN Social Studio. Vận hành tại nguyen-video.vercel.app",
    footerSupport: "Hỗ trợ kỹ thuật: support@nguyen-video.vercel.app",
    closeBtn: "Đóng",
  },
  en: {
    brandTagline: "Channel Connection Hub",
    backToHome: "Back to Home",
    navHome: "Home",
    navFacebook: "Connect Facebook",
    navTikTok: "Connect TikTok",
    navPrivacy: "Privacy Policy",
    navTerms: "Terms of Service",
    openMenuAria: "Toggle navigation menu",
    langSwitchAria: "Switch language between Vietnamese and English",
    footerDesc: "Official channel connection workspace for Facebook Pages and TikTok Creators.",
    footerDataDeletion: "Data Deletion",
    footerDomainNote: "GN Social Studio. Hosted at nguyen-video.vercel.app",
    footerSupport: "Technical Support: support@nguyen-video.vercel.app",
    closeBtn: "Close",
  },
};
