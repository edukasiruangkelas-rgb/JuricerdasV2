import type { Criteria, Participant, Score, User } from "../types";

export interface LeaderboardEntry {
  rank: number;
  participantId: string;
  name: string;
  groupName: string | null;
  totalScore: number;
  criteriaScores: { criteriaId: string; criteriaName: string; avgScore: number; maxScore: number; weight: number; weighted: number }[];
  juryCount: number;
}

export function computeLeaderboard(
  scores: (Score & { participants: Participant; criteria: Criteria; users: User })[],
  criteria: Criteria[],
  participants: Participant[]
): LeaderboardEntry[] {
  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const participantCriteriaScores = new Map<string, Map<string, number[]>>();

  for (const s of scores) {
    if (!participantCriteriaScores.has(s.participant_id)) {
      participantCriteriaScores.set(s.participant_id, new Map());
    }
    const cScores = participantCriteriaScores.get(s.participant_id)!;
    if (!cScores.has(s.criteria_id)) {
      cScores.set(s.criteria_id, []);
    }
    cScores.get(s.criteria_id)!.push(s.score);
  }

  const entries: LeaderboardEntry[] = [];

  for (const [participantId, cScores] of participantCriteriaScores.entries()) {
    const p = participantMap.get(participantId);
    if (!p) continue;

    const criteriaScores: LeaderboardEntry["criteriaScores"] = [];
    let totalScore = 0;
    let juryCount = 0;

    for (const c of criteria) {
      const scoresForCriteria = cScores.get(c.id);
      if (!scoresForCriteria || scoresForCriteria.length === 0) continue;

      const avgScore = scoresForCriteria.reduce((a, b) => a + b, 0) / scoresForCriteria.length;
      const weighted = (avgScore / c.max_score) * c.weight;
      totalScore += weighted;
      criteriaScores.push({
        criteriaId: c.id,
        criteriaName: c.name,
        avgScore: Math.round(avgScore * 100) / 100,
        maxScore: c.max_score,
        weight: c.weight,
        weighted: Math.round(weighted * 100) / 100,
      });
      juryCount = Math.max(juryCount, scoresForCriteria.length);
    }

    entries.push({
      rank: 0,
      participantId,
      name: p.name,
      groupName: p.group_name || null,
      totalScore: Math.round(totalScore * 100) / 100,
      criteriaScores,
      juryCount,
    });
  }

  entries.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    for (const c of criteria) {
      const aScore = a.criteriaScores.find((cs) => cs.criteriaId === c.id);
      const bScore = b.criteriaScores.find((cs) => cs.criteriaId === c.id);
      const aVal = aScore?.avgScore ?? 0;
      const bVal = bScore?.avgScore ?? 0;
      if (bVal !== aVal) return bVal - aVal;
    }
    return 0;
  });

  let currentRank = 1;
  for (let i = 0; i < entries.length; i++) {
    if (i > 0 && entries[i].totalScore < entries[i - 1].totalScore) {
      currentRank = i + 1;
    }
    entries[i].rank = currentRank;
  }

  return entries;
}
