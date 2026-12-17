export type Zone = 'Plaza' | 'Market' | 'Agricultural' | 'Coastal' | 'Upland';
export type Livelihood = 'Farming' | 'Retail' | 'Labor' | 'Transport' | 'Public Service' | 'Business' | 'Unemployed';
export type Ideology = 'Reformist' | 'Traditional' | 'Populist' | 'Pro-Market';
export type Priority = 'Livelihood' | 'Health' | 'Peace' | 'Environment' | 'Education' | 'Infrastructure';
export type Kinship = 'Clan A' | 'Clan B' | 'Parish' | 'Independent';
export type Remittances = 'None' | 'Occasional' | 'Regular';
export type JournalEntryType = 'civic_action' | 'knowledge_learned' | 'verified_news' | 'ph_reflection';

export interface CitizenProfile {
  id: number;
  name: string;
  // 8 Permanent Attributes
  Archetype: string;
  Zone: Zone;
  Livelihood: Livelihood;
  Ideology: Ideology;
  Priority: Priority;
  Kinship: Kinship;
  Remittances: Remittances;
  Persuadability: number;
  // 12 Dynamic Attributes (0-100)
  Health: number;
  Intelligence: number;
  Finances: number;
  Security: number;
  Happiness: number;
  Affinity: number;
  Trust: number;
  Patronage: number;
  Bayanihan: number;
  Discernment: number;
  Scrutiny: number;
  Participation: number;
}

export type DynamicCitizenStat =
  | 'Health' | 'Intelligence' | 'Finances' | 'Security'
  | 'Happiness' | 'Affinity' | 'Trust' | 'Patronage'
  | 'Bayanihan' | 'Discernment' | 'Scrutiny' | 'Participation';

export interface LipunanMetrics {
  Pamumuno_at_Kaban: number;
  Batas_at_Karapatan: number;
  Serbisyo_Publiko: number;
  Kabuhayan_at_Ekonomiya: number;
  Kalusugan_at_Kapakanan: number;
  Katotohanan_at_Diskurso: number;
  Kalikasan_at_Kahandaan: number;
  Tiwala_at_Bayanihan: number;
}

export interface PlayerStats {
  Integrity: number;
  Malasakit: number;
  Foresight: number;
}

export interface CitizenModifier {
  scope: 'global' | 'zone' | 'priority' | 'kinship';
  target: string;
  stat: DynamicCitizenStat;
  delta: number;
}

export interface AIEvaluation {
  xp_awarded: number;
  mentor_feedback: string;
  player_stat_deltas: Partial<PlayerStats>;
  lipunan_deltas: Partial<LipunanMetrics>;
  citizen_modifiers: CitizenModifier[];
  citizen_reactions: Array<{
    archetype: string;
    zone: string;
    quote: string;
  }>;
}

export interface PendingJournalEntry {
  entry_type: JournalEntryType;
  title: string;
  source_url?: string;
}