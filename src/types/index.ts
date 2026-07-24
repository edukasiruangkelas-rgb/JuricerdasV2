export interface User {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "juri";
  org_name?: string;
  avatar_color: string;
  created_at: string;
}

export interface Event {
  id: string;
  name: string;
  description?: string;
  status: "draft" | "active" | "closed";
  timer_duration: number;
  slug: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  category_assignment_mode?: "single" | "multiple";
}

export interface Category {
  id: string;
  event_id: string;
  name: string;
  description?: string;
  sort_order: number;
  created_at: string;
}

export interface Participant {
  id: string;
  event_id: string;
  name: string;
  group_name?: string;
  registration_number?: string;
  created_at: string;
}

export interface ParticipantCategory {
  id: string;
  participant_id: string;
  category_id: string;
  created_at: string;
}

export interface Criteria {
  id: string;
  category_id: string;
  name: string;
  description?: string;
  weight: number;
  max_score: number;
  sort_order: number;
  created_at: string;
}

export interface JuryAssignment {
  id: string;
  user_id: string;
  category_id: string;
  created_at: string;
}

export interface Score {
  id: string;
  category_id: string;
  participant_id: string;
  criteria_id: string;
  jury_user_id: string;
  score: number | null;
  status: "draft" | "submitted";
  created_at: string;
  updated_at: string;
}

export interface TimerState {
  id: string;
  category_id: string;
  participant_id: string;
  started_by: string;
  started_at: string | null;
  paused_at: string | null;
  elapsed_seconds: number;
  status: "running" | "paused" | "stopped";
  updated_at: string;
}
