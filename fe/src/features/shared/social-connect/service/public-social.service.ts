import axiosClient from "@/src/core/api/axios-instance";
import {
  FacebookPage,
  FacebookPost,
  FacebookTokenStatus,
  FacebookVideo,
} from "@/src/features/creator/facebook/type/facebook.type";
import {
  TikTokAuthUrlResponse,
  TikTokChannelListResponse,
  TikTokVideoListResponse,
} from "@/src/features/creator/tiktok/type/tiktok.type";
import { getOrCreatePublicSessionId } from "../lib/public-session";

export interface PublicFacebookTokenStatus extends FacebookTokenStatus {
  client_ip?: string | null;
  saved_in_db?: boolean;
}

export interface PublicTikTokChannelListResponse extends TikTokChannelListResponse {
  client_ip?: string | null;
  saved_in_db?: boolean;
}

export interface PublicFacebookConnectResponse {
  success: boolean;
  message: string;
  is_long_lived: boolean;
  days_valid?: number | null;
  pages_count: number;
  pages: FacebookPage[];
  client_ip?: string | null;
}

export interface PublicDisconnectResponse {
  status: string;
  message: string;
}

export const publicSocialService = {
  async getFbTokenStatus(): Promise<PublicFacebookTokenStatus> {
    const session_id = getOrCreatePublicSessionId();
    const res = await axiosClient.get<PublicFacebookTokenStatus>(
      "/api/v1/public/social/facebook/token-status",
      { params: { session_id } }
    );
    return res.data;
  },

  async connectFb(userToken: string): Promise<PublicFacebookConnectResponse> {
    const session_id = getOrCreatePublicSessionId();
    const res = await axiosClient.post<PublicFacebookConnectResponse>(
      "/api/v1/public/social/facebook/connect",
      { session_id, user_token: userToken }
    );
    return res.data;
  },

  async getFbPages(forceRefresh: boolean = false): Promise<FacebookPage[]> {
    const session_id = getOrCreatePublicSessionId();
    const res = await axiosClient.get<FacebookPage[]>(
      "/api/v1/public/social/facebook/pages",
      { params: { session_id, force_refresh: forceRefresh } }
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async getFbPageVideos(pageId: string, limit: number = 20): Promise<FacebookVideo[]> {
    const session_id = getOrCreatePublicSessionId();
    const res = await axiosClient.get<FacebookVideo[]>(
      `/api/v1/public/social/facebook/pages/${pageId}/videos`,
      { params: { session_id, limit } }
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async getFbPagePosts(pageId: string, limit: number = 20): Promise<FacebookPost[]> {
    const session_id = getOrCreatePublicSessionId();
    const res = await axiosClient.get<FacebookPost[]>(
      `/api/v1/public/social/facebook/pages/${pageId}/posts`,
      { params: { session_id, limit } }
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async disconnectFbSession(): Promise<PublicDisconnectResponse> {
    const session_id = getOrCreatePublicSessionId();
    const res = await axiosClient.delete<PublicDisconnectResponse>(
      "/api/v1/public/social/facebook/session",
      { params: { session_id } }
    );
    return res.data;
  },

  async getTikTokAuthUrl(scope?: string): Promise<TikTokAuthUrlResponse> {
    const session_id = getOrCreatePublicSessionId();
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const params: Record<string, string> = { session_id };
    if (scope) params.scope = scope;
    if (origin) params.fe_origin = origin;
    const res = await axiosClient.get<TikTokAuthUrlResponse>(
      "/api/v1/public/social/tiktok/auth-url",
      { params }
    );
    return res.data;
  },

  async getTikTokChannels(): Promise<PublicTikTokChannelListResponse> {
    const session_id = getOrCreatePublicSessionId();
    const res = await axiosClient.get<PublicTikTokChannelListResponse>(
      "/api/v1/public/social/tiktok/channels",
      { params: { session_id } }
    );
    const data = res.data;
    return {
      total: typeof data?.total === "number" ? data.total : 0,
      channels: Array.isArray(data?.channels) ? data.channels : [],
      client_ip: data?.client_ip,
      saved_in_db: data?.saved_in_db,
    };
  },

  async getTikTokChannelVideos(channelId: string): Promise<TikTokVideoListResponse> {
    const session_id = getOrCreatePublicSessionId();
    const res = await axiosClient.get<TikTokVideoListResponse>(
      `/api/v1/public/social/tiktok/channels/${channelId}/videos`,
      { params: { session_id } }
    );
    const data = res.data;
    return {
      videos: Array.isArray(data?.videos) ? data.videos : [],
      cursor: data?.cursor ?? null,
      has_more: Boolean(data?.has_more),
    };
  },

  async disconnectTikTokChannel(channelId: string): Promise<PublicDisconnectResponse> {
    const session_id = getOrCreatePublicSessionId();
    const res = await axiosClient.delete<PublicDisconnectResponse>(
      `/api/v1/public/social/tiktok/channels/${channelId}`,
      { params: { session_id } }
    );
    return res.data;
  },
};
