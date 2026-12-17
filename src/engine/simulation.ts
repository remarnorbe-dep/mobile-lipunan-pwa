import type {
  AIEvaluation,
  CitizenProfile,
  DynamicCitizenStat,
  LipunanMetrics,
  PlayerStats
} from './types';

const clamp = (val: number, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(val)));

const VALID_DYNAMIC_STATS = new Set<DynamicCitizenStat>([
  'Health', 'Intelligence', 'Finances', 'Security',
  'Happiness', 'Affinity', 'Trust', 'Patronage',
  'Bayanihan', 'Discernment', 'Scrutiny', 'Participation'
]);

function getMultiplier(statValue: number): number {
  if (statValue >= 70) return 1.5;
  if (statValue >= 40) return 1.0;
  return 0.5;
}

// Cumulative XP thresholds: Lv 2 = 100, Lv 3 = 282, Lv 4 = 519, Lv 5 = 800, Lv 6 = 1,118
export function calculateLevelFromXP(xp: number): number {
  let level = 1;
  while (xp >= Math.floor(100 * Math.pow(level, 1.5))) {
    level++;
  }
  return level;
}

export function computeScores(lipunan: LipunanMetrics, citizens: CitizenProfile[]) {
  const lipunanValues = Object.values(lipunan);
  const lipunanAvg = lipunanValues.reduce((a, b) => a + b, 0) / lipunanValues.length;

  const citizenScores = citizens.map((c) => {
    const sum =
      c.Health +
      c.Intelligence +
      c.Finances +
      c.Security +
      c.Happiness +
      c.Affinity +
      c.Trust +
      (100 - c.Patronage) + // Inverted: lower dependency = higher empowerment
      c.Bayanihan +
      c.Discernment +
      c.Scrutiny +
      c.Participation;
    return sum / 12;
  });

  const mamamayanAvg = citizenScores.reduce((a, b) => a + b, 0) / citizenScores.length;
  const villageScore = Math.round(lipunanAvg * 10 + mamamayanAvg * 10); // Max 2,000 pts

  return {
    lipunanAvg: Number(lipunanAvg.toFixed(2)),
    mamamayanAvg: Number(mamamayanAvg.toFixed(2)),
    villageScore
  };
}

export function applyTurnSimulation(
  currentStats: PlayerStats,
  currentLipunan: LipunanMetrics,
  currentCitizens: CitizenProfile[],
  aiEval: AIEvaluation
) {
  // 1. Update 3 Student Leadership Stats (clamping incoming AI deltas to -6..+6)
  const nextStats: PlayerStats = {
    Integrity: clamp(currentStats.Integrity + clamp(aiEval.player_stat_deltas?.Integrity ?? 0, -6, 6)),
    Malasakit: clamp(currentStats.Malasakit + clamp(aiEval.player_stat_deltas?.Malasakit ?? 0, -6, 6)),
    Foresight: clamp(currentStats.Foresight + clamp(aiEval.player_stat_deltas?.Foresight ?? 0, -6, 6))
  };

  // 2. Map each dynamic stat to its governing Player Stat multiplier
  const statMultiplierMap: Record<DynamicCitizenStat, number> = {
    Trust: getMultiplier(nextStats.Integrity),
    Discernment: getMultiplier(nextStats.Integrity),
    Scrutiny: getMultiplier(nextStats.Integrity),
    Health: getMultiplier(nextStats.Malasakit),
    Happiness: getMultiplier(nextStats.Malasakit),
    Affinity: getMultiplier(nextStats.Malasakit),
    Bayanihan: getMultiplier(nextStats.Malasakit),
    Intelligence: getMultiplier(nextStats.Foresight),
    Finances: getMultiplier(nextStats.Foresight),
    Security: getMultiplier(nextStats.Foresight),
    Participation: getMultiplier(nextStats.Foresight),
    Patronage: 1.0
  };

  // 3. Update 8 LIPUNAN Metrics (clamping incoming AI deltas to -8..+8)
  const nextLipunan: LipunanMetrics = { ...currentLipunan };
  (Object.keys(nextLipunan) as Array<keyof LipunanMetrics>).forEach((key) => {
    let delta = clamp(aiEval.lipunan_deltas?.[key] ?? 0, -8, 8);
    if (delta > 0) {
      if (['Pamumuno_at_Kaban', 'Batas_at_Karapatan', 'Katotohanan_at_Diskurso'].includes(key)) {
        delta *= getMultiplier(nextStats.Integrity);
      } else if (['Kalusugan_at_Kapakanan', 'Serbisyo_Publiko', 'Tiwala_at_Bayanihan'].includes(key)) {
        delta *= getMultiplier(nextStats.Malasakit);
      } else {
        delta *= getMultiplier(nextStats.Foresight);
      }
    }
    nextLipunan[key] = clamp(nextLipunan[key] + delta);
  });

  // 4. Deterministically update all 100 Citizen Profiles
  const modifiers = Array.isArray(aiEval.citizen_modifiers) ? aiEval.citizen_modifiers : [];
  const nextCitizens = currentCitizens.map((c) => {
    const updated: CitizenProfile = { ...c };
    const accumDeltas: Partial<Record<DynamicCitizenStat, number>> = {};

    for (const mod of modifiers) {
      if (!VALID_DYNAMIC_STATS.has(mod.stat)) continue;

      const matches =
        mod.scope === 'global' ||
        (mod.scope === 'zone' && mod.target === c.Zone) ||
        (mod.scope === 'priority' && mod.target === c.Priority) ||
        (mod.scope === 'kinship' && mod.target === c.Kinship);

      if (!matches) continue;

      let stepDelta = clamp(mod.delta ?? 0, -6, 6);

      // Apply 1.5x Priority resonance boost only to positive priority-targeted deltas (excluding Patronage)
      if (mod.scope === 'priority' && mod.stat !== 'Patronage' && stepDelta > 0) {
        stepDelta *= 1.5;
      }

      accumDeltas[mod.stat] = (accumDeltas[mod.stat] ?? 0) + stepDelta;
    }

    (Object.keys(accumDeltas) as DynamicCitizenStat[]).forEach((attr) => {
      let totalDelta = accumDeltas[attr] ?? 0;
      if (totalDelta > 0 && attr !== 'Patronage') {
        totalDelta *= statMultiplierMap[attr];
      }
      updated[attr] = clamp(updated[attr] + totalDelta);
    });

    // Apply Passive 70+ Leadership Aura Effects
    // (Note: With both Integrity & Foresight >= 70, Patronage drops by 4/turn; tune to 1 for longer semesters.)
    if (nextStats.Integrity >= 70) {
      updated.Patronage = clamp(updated.Patronage - 2);
      updated.Affinity = clamp(updated.Affinity + 2);
    }
    if (nextStats.Malasakit >= 70) {
      updated.Health = clamp(updated.Health + 2);
      updated.Affinity = clamp(updated.Affinity + 2);
    }
    if (nextStats.Foresight >= 70) {
      updated.Patronage = clamp(updated.Patronage - 2);
      updated.Intelligence = clamp(updated.Intelligence + 2);
      updated.Participation = clamp(updated.Participation + 2);
    }

    return updated;
  });

  const scores = computeScores(nextLipunan, nextCitizens);

  return {
    nextStats,
    nextLipunan,
    nextCitizens,
    scores
  };
}