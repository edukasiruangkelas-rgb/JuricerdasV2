import { supabase } from "./supabase";
import type {
  Event,
  Category,
  Participant,
  ParticipantCategory,
  Criteria,
  JuryAssignment,
  Score,
  User,
  TimerState,
} from "../types";

// ──────────────────────────────────────────────
// EVENTS
// ──────────────────────────────────────────────

export async function getEvents() {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Event[];
}

export async function getEvent(id: string) {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as Event;
}

export async function createEvent(
  event: Omit<Event, "id" | "created_at" | "updated_at">
) {
  const { data, error } = await supabase
    .from("events")
    .insert(event)
    .select()
    .single();
  if (error) throw error;
  return data as Event;
}

export async function updateEvent(
  id: string,
  updates: Partial<Omit<Event, "id" | "created_at">>
) {
  const { data, error } = await supabase
    .from("events")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as Event;
}

export async function deleteEvent(id: string) {
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) throw error;
}

// ──────────────────────────────────────────────
// CATEGORIES
// ──────────────────────────────────────────────

export async function getCategories(eventId: string) {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("event_id", eventId)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data as Category[];
}

export async function getCategory(id: string) {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as Category;
}

export async function createCategory(
  category: Omit<Category, "id" | "created_at">
) {
  const { data, error } = await supabase
    .from("categories")
    .insert(category)
    .select()
    .single();
  if (error) throw error;
  return data as Category;
}

export async function updateCategory(
  id: string,
  updates: Partial<Omit<Category, "id" | "created_at">>
) {
  const { data, error } = await supabase
    .from("categories")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as Category;
}

export async function deleteCategory(id: string) {
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) throw error;
}

// ──────────────────────────────────────────────
// PARTICIPANTS
// ──────────────────────────────────────────────

export async function getParticipants(eventId: string) {
  const { data, error } = await supabase
    .from("participants")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Participant[];
}

export async function getParticipantCategories(participantId: string) {
  const { data, error } = await supabase
    .from("participant_categories")
    .select("*, categories(*)")
    .eq("participant_id", participantId);
  if (error) throw error;
  return data as (ParticipantCategory & { categories: Category })[];
}

export async function getParticipantCategoriesByEvent(eventId: string) {
  const { data: participants, error: pErr } = await supabase
    .from("participants")
    .select("id")
    .eq("event_id", eventId);
  if (pErr) throw pErr;
  const ids = participants.map((p) => p.id);
  if (ids.length === 0) return {};
  const { data, error } = await supabase
    .from("participant_categories")
    .select("participant_id, category_id")
    .in("participant_id", ids);
  if (error) throw error;
  const result: Record<string, string[]> = {};
  for (const row of data) {
    if (!result[row.participant_id]) result[row.participant_id] = [];
    result[row.participant_id].push(row.category_id);
  }
  return result;
}

export async function getCategoryParticipantCounts(categoryIds: string[]) {
  if (categoryIds.length === 0) return {};
  const { data, error } = await supabase
    .from("participant_categories")
    .select("category_id")
    .in("category_id", categoryIds);
  if (error) throw error;
  const counts: Record<string, number> = {};
  for (const row of data) {
    counts[row.category_id] = (counts[row.category_id] || 0) + 1;
  }
  return counts;
}

export async function createParticipant(
  participant: Omit<Participant, "id" | "created_at">
) {
  const { data, error } = await supabase
    .from("participants")
    .insert(participant)
    .select()
    .single();
  if (error) throw error;
  return data as Participant;
}

export async function updateParticipant(
  id: string,
  updates: Partial<Omit<Participant, "id" | "created_at">>
) {
  const { data, error } = await supabase
    .from("participants")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as Participant;
}

export async function deleteParticipant(id: string) {
  const { error } = await supabase.from("participants").delete().eq("id", id);
  if (error) throw error;
}

export async function deleteAllParticipants(eventId: string) {
  const { error } = await supabase
    .from("participants")
    .delete()
    .eq("event_id", eventId);
  if (error) throw error;
}

export async function assignParticipantToCategory(
  participantId: string,
  categoryId: string
) {
  const { data, error } = await supabase
    .from("participant_categories")
    .insert({ participant_id: participantId, category_id: categoryId })
    .select()
    .single();
  if (error) throw error;
  return data as ParticipantCategory;
}

export async function removeParticipantFromCategory(
  participantId: string,
  categoryId: string
) {
  const { error } = await supabase
    .from("participant_categories")
    .delete()
    .eq("participant_id", participantId)
    .eq("category_id", categoryId);
  if (error) throw error;
}

export async function bulkAssignParticipantCategories(
  participantIds: string[],
  categoryId: string
) {
  const { error } = await supabase
    .from("participant_categories")
    .insert(participantIds.map((pid) => ({ participant_id: pid, category_id: categoryId })));
  if (error) throw error;
}

export async function bulkRemoveParticipantCategories(
  participantIds: string[],
  categoryId: string
) {
  const { error } = await supabase
    .from("participant_categories")
    .delete()
    .in("participant_id", participantIds)
    .eq("category_id", categoryId);
  if (error) throw error;
}

// ──────────────────────────────────────────────
// JURORS (users with role = 'juri')
// ──────────────────────────────────────────────

export async function getJurors() {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("role", "juri")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as User[];
}

export async function createJuror(
  juror: Omit<User, "id" | "created_at">
) {
  const { data, error } = await supabase
    .from("users")
    .insert(juror)
    .select()
    .single();
  if (error) throw error;
  return data as User;
}

export async function updateJuror(
  id: string,
  updates: Partial<Omit<User, "id" | "created_at">>
) {
  const { data, error } = await supabase
    .from("users")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as User;
}

export async function deleteJuror(id: string) {
  const { error } = await supabase.from("users").delete().eq("id", id);
  if (error) throw error;
}

// ──────────────────────────────────────────────
// JURY ASSIGNMENTS
// ──────────────────────────────────────────────

export async function getJuryAssignments(categoryId: string) {
  const { data, error } = await supabase
    .from("jury_assignments")
    .select("*, users(*)")
    .eq("category_id", categoryId);
  if (error) throw error;
  return data as (JuryAssignment & { users: User })[];
}

export async function getJuryAssignmentsByEvent(eventId: string) {
  const { data, error } = await supabase
    .from("jury_assignments")
    .select("*, users(*), categories!inner(event_id)")
    .eq("categories.event_id", eventId);
  if (error) throw error;
  return data as (JuryAssignment & {
    users: User;
    categories: { event_id: string };
  })[];
}

export async function assignJuryToCategory(
  userId: string,
  categoryId: string
) {
  const { data, error } = await supabase
    .from("jury_assignments")
    .insert({ user_id: userId, category_id: categoryId })
    .select()
    .single();
  if (error) throw error;
  return data as JuryAssignment;
}

export async function removeJuryFromCategory(
  userId: string,
  categoryId: string
) {
  const { error } = await supabase
    .from("jury_assignments")
    .delete()
    .eq("user_id", userId)
    .eq("category_id", categoryId);
  if (error) throw error;
}

export async function getJuryAssignmentsByUser(userId: string) {
  const { data, error } = await supabase
    .from("jury_assignments")
    .select("*, categories(*)")
    .eq("user_id", userId);
  if (error) throw error;
  return data as (JuryAssignment & { categories: Category })[];
}

// ──────────────────────────────────────────────
// CRITERIA
// ──────────────────────────────────────────────

export async function getCriteria(categoryId: string) {
  const { data, error } = await supabase
    .from("criteria")
    .select("*")
    .eq("category_id", categoryId)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data as Criteria[];
}

export async function getCriteriaByEvent(eventId: string) {
  const { data, error } = await supabase
    .from("criteria")
    .select("*, categories!inner(event_id)")
    .eq("categories.event_id", eventId);
  if (error) throw error;
  return data as (Criteria & { categories: { event_id: string } })[];
}

export async function createCriteria(
  criteria: Omit<Criteria, "id" | "created_at">
) {
  const { data, error } = await supabase
    .from("criteria")
    .insert(criteria)
    .select()
    .single();
  if (error) throw error;
  return data as Criteria;
}

export async function updateCriteria(
  id: string,
  updates: Partial<Omit<Criteria, "id" | "created_at">>
) {
  const { data, error } = await supabase
    .from("criteria")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as Criteria;
}

export async function deleteCriteria(id: string) {
  const { error } = await supabase.from("criteria").delete().eq("id", id);
  if (error) throw error;
}

// ──────────────────────────────────────────────
// BULK OPERATIONS
// ──────────────────────────────────────────────

export async function bulkCreateParticipants(
  participants: Omit<Participant, "id" | "created_at">[]
) {
  const { data, error } = await supabase
    .from("participants")
    .insert(participants)
    .select();
  if (error) throw error;
  return data as Participant[];
}

export async function bulkCreateCategories(
  categories: Omit<Category, "id" | "created_at">[]
) {
  const { data, error } = await supabase
    .from("categories")
    .insert(categories)
    .select();
  if (error) throw error;
  return data as Category[];
}

export async function bulkCreateCriteria(
  criteriaList: Omit<Criteria, "id" | "created_at">[]
) {
  const { data, error } = await supabase
    .from("criteria")
    .insert(criteriaList)
    .select();
  if (error) throw error;
  return data as Criteria[];
}

// ──────────────────────────────────────────────
// SCORES
// ──────────────────────────────────────────────

export async function getScoresByCategory(categoryId: string) {
  const { data, error } = await supabase
    .from("scores")
    .select("*, participants(*), criteria(*), users(*)")
    .eq("category_id", categoryId);
  if (error) throw error;
  return data as (Score & {
    participants: Participant;
    criteria: Criteria;
    users: User;
  })[];
}

export async function upsertScore(score: {
  category_id: string;
  participant_id: string;
  criteria_id: string;
  jury_user_id: string;
  score: number | null;
  status: "draft" | "submitted";
}) {
  const { data, error } = await supabase
    .from("scores")
    .upsert(score, {
      onConflict: "category_id,participant_id,criteria_id,jury_user_id",
    })
    .select()
    .single();
  if (error) throw error;
  return data as Score;
}

export async function getParticipantsByCategory(categoryId: string) {
  const { data, error } = await supabase
    .from("participant_categories")
    .select("*, participants(*)")
    .eq("category_id", categoryId);
  if (error) throw error;
  return data as (ParticipantCategory & { participants: Participant })[];
}

export async function submitAllScores(
  categoryId: string,
  participantId: string,
  juryUserId: string
) {
  const { error } = await supabase
    .from("scores")
    .update({ status: "submitted", updated_at: new Date().toISOString() })
    .eq("category_id", categoryId)
    .eq("participant_id", participantId)
    .eq("jury_user_id", juryUserId)
    .eq("status", "draft");
  if (error) throw error;
}

export async function getScoresByJuryUser(eventId: string) {
  const { data, error } = await supabase
    .from("scores")
    .select("*, participants(*), criteria(*, categories!inner(event_id))")
    .eq("criteria.categories.event_id", eventId);
  if (error) throw error;
  return data as (Score & {
    participants: Participant;
    criteria: Criteria & { categories: { event_id: string } };
  })[];
}

// ──────────────────────────────────────────────
// STATS
// ──────────────────────────────────────────────

// ──────────────────────────────────────────────
// PROFILE / SETTINGS
// ──────────────────────────────────────────────

export async function updateProfile(
  id: string,
  updates: Partial<Pick<User, "full_name" | "org_name" | "avatar_color">>
) {
  const { data, error } = await supabase
    .from("users")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as User;
}

export async function changePassword(newPassword: string) {
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (error) throw error;
}

// ──────────────────────────────────────────────
// LEADERBOARD
// ──────────────────────────────────────────────

export async function getLeaderboardData(categoryId: string) {
  const [scoresResult, criteriaResult, participantsResult] = await Promise.all([
    supabase
      .from("scores")
      .select("*, participants(*), criteria(*), users(*)")
      .eq("category_id", categoryId)
      .eq("status", "submitted"),
    supabase
      .from("criteria")
      .select("*")
      .eq("category_id", categoryId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("participant_categories")
      .select("*, participants(*)")
      .eq("category_id", categoryId),
  ]);

  if (scoresResult.error) throw scoresResult.error;
  if (criteriaResult.error) throw criteriaResult.error;
  if (participantsResult.error) throw participantsResult.error;

  return {
    scores: scoresResult.data as (Score & {
      participants: Participant;
      criteria: Criteria;
      users: User;
    })[],
    criteria: criteriaResult.data as Criteria[],
    participants: participantsResult.data as (ParticipantCategory & { participants: Participant })[],
  };
}

// ──────────────────────────────────────────────
// REPORTS
// ──────────────────────────────────────────────

export async function getReportData(eventId: string) {
  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("*")
    .eq("id", eventId)
    .single();
  if (eventError) throw eventError;

  const { data: categories, error: catError } = await supabase
    .from("categories")
    .select("*")
    .eq("event_id", eventId)
    .order("sort_order", { ascending: true });
  if (catError) throw catError;

  return { event: event as Event, categories: categories as Category[] };
}

export async function getCategoryJuryNames(categoryId: string) {
  const { data, error } = await supabase
    .from("jury_assignments")
    .select("users(full_name)")
    .eq("category_id", categoryId);
  if (error) throw error;
  return data as unknown as { users: { full_name: string } }[];
}

// ──────────────────────────────────────────────
// TIMER
// ──────────────────────────────────────────────

export async function getTimerState(categoryId: string, participantId: string) {
  const { data, error } = await supabase
    .from("timer_states")
    .select("*")
    .eq("category_id", categoryId)
    .eq("participant_id", participantId)
    .maybeSingle();
  if (error) throw error;
  return data as TimerState | null;
}

export async function saveTimerState(timer: Partial<TimerState> & { id?: string }) {
  if (timer.id) {
    const { data, error } = await supabase
      .from("timer_states")
      .update(timer)
      .eq("id", timer.id)
      .select()
      .single();
    if (error) throw error;
    return data as TimerState;
  }
  const { data, error } = await supabase
    .from("timer_states")
    .insert(timer)
    .select()
    .single();
  if (error) throw error;
  return data as TimerState;
}

export async function deleteTimerState(categoryId: string, participantId: string) {
  const { error } = await supabase
    .from("timer_states")
    .delete()
    .eq("category_id", categoryId)
    .eq("participant_id", participantId);
  if (error) throw error;
}

// ──────────────────────────────────────────────
// STATS
// ──────────────────────────────────────────────

export async function getEventStats(eventId: string) {
  const [participants, categories, jurorAssignments] = await Promise.all([
    supabase
      .from("participants")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId),
    supabase
      .from("categories")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId),
    supabase
      .from("jury_assignments")
      .select("id, categories!inner(event_id)", { count: "exact", head: true })
      .eq("categories.event_id", eventId),
  ]);

  return {
    participants: participants.count ?? 0,
    categories: categories.count ?? 0,
    jurors: jurorAssignments.count ?? 0,
  };
}
