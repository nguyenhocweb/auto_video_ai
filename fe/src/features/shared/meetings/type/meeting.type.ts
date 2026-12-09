export type MeetingMode = "ONLINE" | "OFFLINE" | "HYBRID";
export type MeetingStatus = "SCHEDULED" | "LIVE" | "ENDED" | "CANCELLED";
export type RoomState = "NOT_OPENED" | "LIVE" | "ENDED";
export type ScreenSharePolicy = "HOST_ONLY" | "REQUIRE_APPROVAL" | "ALL";
export type RsvpStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "TENTATIVE";
export type ParticipantRole = "HOST" | "CO_HOST" | "PARTICIPANT";
export type KnockStatus = "WAITING_APPROVAL" | "APPROVED" | "REJECTED" | "EXPIRED";

export type RoomAccessState =
  | "ENTER_LIVE"
  | "WAIT_HOST_START"
  | "PASSCODE_REQUIRED"
  | "WAITING_APPROVAL"
  | "REJECTED"
  | "OFFLINE_ONLY"
  | "ENDED"
  | "CANCELLED"
  | "LOCKED";

export interface DirectoryUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  avatar_url?: string | null;
}

export interface MeetingParticipant {
  id: string;
  meeting_id: string;
  user_id: string;
  full_name: string;
  email: string;
  avatar_url?: string | null;
  role: ParticipantRole;
  rsvp_status: RsvpStatus;
  rsvp_note?: string | null;
  can_share_screen: boolean;
  responded_at?: string | null;
  personal_join_url?: string | null;
}

export interface MeetingItem {
  id: string;
  title: string;
  description: string;
  meeting_mode: MeetingMode;
  start_time: string;
  end_time: string;
  timezone: string;
  location?: string | null;
  room_code?: string | null;
  status: MeetingStatus;
  room_state: RoomState;
  allow_screen_share: boolean;
  screen_share_policy: ScreenSharePolicy;
  is_locked: boolean;
  host_id: string;
  host_name: string;
  host_email: string;
  my_rsvp_status?: RsvpStatus | null;
  my_role?: ParticipantRole | null;
  my_join_url?: string | null;
  share_join_url?: string | null;
  passcode?: string | null;
  participants: MeetingParticipant[];
  accepted_count: number;
  pending_count: number;
  declined_count: number;
  tentative_count: number;
  cancel_reason?: string | null;
  opened_at?: string | null;
  ended_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface MeetingListResponse {
  items: MeetingItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ConflictWarning {
  kind: "ROOM_CONFLICT" | "PARTICIPANT_CONFLICT";
  message: string;
  meeting_id: string;
  meeting_title: string;
  start_time: string;
  end_time: string;
  user_id?: string | null;
  user_name?: string | null;
}

export interface ConflictCheckResponse {
  has_room_conflict: boolean;
  has_participant_conflict: boolean;
  warnings: ConflictWarning[];
}

export interface IceServerConfig {
  urls: string[] | string;
  username?: string;
  credential?: string;
}

export interface RoomSummary {
  id: string;
  title: string;
  description: string;
  meeting_mode: MeetingMode;
  room_code?: string | null;
  location?: string | null;
  start_time: string;
  end_time: string;
  status: MeetingStatus;
  room_state: RoomState;
  allow_screen_share: boolean;
  screen_share_policy: ScreenSharePolicy;
  is_locked: boolean;
  host_id: string;
  host_name: string;
}

export interface MeetingAccessResponse {
  access_state: RoomAccessState;
  message: string;
  meeting: RoomSummary;
  can_bypass_passcode: boolean;
  is_host: boolean;
  can_share_screen: boolean;
  room_join_ticket?: string | null;
  knock_id?: string | null;
  knock_token?: string | null;
  ice_servers: IceServerConfig[];
}

export interface KnockItem {
  id: string;
  meeting_id: string;
  room_code: string;
  user_id?: string | null;
  guest_name: string;
  access_via: string;
  status: KnockStatus;
  room_join_ticket?: string | null;
  can_share_screen: boolean;
  created_at: string;
  decided_at?: string | null;
}

export interface PeerRoomState {
  participant_key: string;
  user_id?: string | null;
  display_name: string;
  role: ParticipantRole | string;
  can_share_screen: boolean;
  mic_on: boolean;
  cam_on: boolean;
  screen_sharing: boolean;
  hand_raised: boolean;
}

export interface RoomChatMessage {
  sender_key: string;
  sender_name: string;
  sender_role: string;
  text: string;
  timestamp: string;
}
