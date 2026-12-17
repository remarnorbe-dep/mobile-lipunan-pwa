import type { JournalEntryType, LipunanMetrics } from '../engine/types';

export interface LessonRecord {
  id: string;
  module_order: number;
  title: string;
  summary: string;
  content_md: string;
  key_terms: string[];
  xp_reward: number;
  is_published?: boolean;
}

export interface QuizQuestion {
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
}

export interface QuizRecord {
  id: string;
  lesson_id: string | null;
  title: string;
  questions: QuizQuestion[];
  xp_per_correct: number;
  mastery_bonus: number;
  is_published?: boolean;
}

export interface QuestRecord {
  id: string;
  week_number: number;
  title: string;
  category: string;
  scenario_text: string;
  choices: string[];
  target_lipunan: keyof LipunanMetrics | string;
  target_zone: string;
  base_xp: number;
  is_active?: boolean;
}

export interface VillageEventRecord {
  id: string;
  title: string;
  description: string;
  affected_zone: string;
  initial_lipunan_deltas: Partial<LipunanMetrics>;
  is_active?: boolean;
}

export interface JournalEntryRow {
  id: string;
  student_id: string;
  full_name?: string;
  section?: string;
  entry_type: JournalEntryType;
  title: string;
  content: string;
  source_url: string | null;
  ai_feedback: string | null;
  xp_awarded: number;
  is_featured: boolean;
  created_at: string;
}

export interface LeaderboardPlayerRow {
  student_id: string;
  full_name: string;
  section: string;
  level: number;
  xp: number;
  integrity: number;
  malasakit: number;
  foresight: number;
  rank: number;
}

export interface LeaderboardVillageRow {
  student_id: string;
  full_name: string;
  section: string;
  lipunan_avg: number;
  mamamayan_avg: number;
  village_score: number;
  rank: number;
}

export const LIPUNAN_LABELS: Array<{
  key: keyof LipunanMetrics;
  label: string;
  short: string;
}> = [
  { key: 'Pamumuno_at_Kaban', label: 'Pamumuno at Kaban', short: 'Governance & Budget' },
  { key: 'Batas_at_Karapatan', label: 'Batas at Karapatan', short: 'Rule of Law & Rights' },
  { key: 'Serbisyo_Publiko', label: 'Serbisyo Publiko', short: 'Public Services' },
  { key: 'Kabuhayan_at_Ekonomiya', label: 'Kabuhayan at Ekonomiya', short: 'Livelihood & Economy' },
  { key: 'Kalusugan_at_Kapakanan', label: 'Kalusugan at Kapakanan', short: 'Health & Welfare' },
  { key: 'Katotohanan_at_Diskurso', label: 'Katotohanan at Diskurso', short: 'Truth & Discourse' },
  { key: 'Kalikasan_at_Kahandaan', label: 'Kalikasan at Kahandaan', short: 'Environment & Readiness' },
  { key: 'Tiwala_at_Bayanihan', label: 'Tiwala at Bayanihan', short: 'Trust & Solidarity' }
];

export const DEFAULT_LESSONS: LessonRecord[] = [
  {
    id: 'lesson-1-kaban',
    module_order: 1,
    title: 'Kaban ng Bayan vs. Patronage Politics',
    summary: 'How transparent barangay budgeting and rule-based aid reduce dependency and strengthen democratic trust.',
    content_md: `## Understanding the Public Purse
- Barangay funds belong to the entire community, not to a single leader, clan, or sponsor.
- Under democratic governance, every allocation should follow a transparent procurement plan, posted budgets, and public consultation.

## Patronage vs. Empowerment
- Patronage (*ayuda* tied to loyalty or *utang na loob*) gives quick relief while weakening citizens' ability to hold leaders accountable.
- Empowerment invests in durable public goods: drainage, clinics, scholarships, farm-to-market roads, and cooperative livelihood training.`,
    key_terms: ['Kaban ng Bayan', 'Patronage', 'Accountability', 'Transparency', 'Bayanihan'],
    xp_reward: 30
  },
  {
    id: 'lesson-2-diskurso',
    module_order: 2,
    title: 'Katotohanan at Diskurso: Resisting Rumor Panics',
    summary: 'Practical lateral reading and source verification habits to stop misinformation from dividing a barangay.',
    content_md: `## Why Rumors Spread Fast
- Emotional posts about safety, aid lists, or clinic shortages exploit fear and kinship loyalties.
- Sharing unverified screenshots harms innocent neighbors and crowds out legitimate emergency notices.

## Three Verification Steps
- Pause before sharing and check the primary issuing agency (barangay bulletin, LGU, PAGASA, DOH).
- Compare at least two independent reputable reports (lateral reading).
- Correct false claims calmly with verifiable dates, links, and documents.`,
    key_terms: ['Lateral Reading', 'Primary Source', 'Discernment', 'Public Discourse'],
    xp_reward: 30
  }
];

export const DEFAULT_QUIZZES: QuizRecord[] = [
  {
    id: 'quiz-1-kaban',
    lesson_id: 'lesson-1-kaban',
    title: 'Week 1 Check: Public Funds & Anti-Patronage',
    xp_per_correct: 10,
    mastery_bonus: 25,
    questions: [
      {
        prompt: 'A resident asks for priority slots in the barangay livelihood program because their family campaigned for you. What is the most accountable response?',
        choices: [
          'Grant the slot quietly to maintain peace with the clan.',
          'Apply publicly posted eligibility criteria equally to every applicant.',
          'Cancel the program so no one complains.',
          'Ask a close ally to decide off the record.'
        ],
        answerIndex: 1,
        explanation: 'Public funds must follow transparent, objective criteria rather than personal loyalty or clan ties.'
      },
      {
        prompt: 'Which action most clearly lowers long-term patronage dependency?',
        choices: [
          'Distributing unlabeled cash envelopes every holiday.',
          'Posting the quarterly budget online and funding skills-based cooperatives.',
          'Limiting assistance lists strictly to registered voters of one group.',
          'Delaying disaster prep to hand out bigger relief packs later.'
        ],
        answerIndex: 1,
        explanation: 'Transparent budgets paired with livelihood capacity-building shift communities from dependency to self-reliance.'
      }
    ]
  },
  {
    id: 'quiz-2-diskurso',
    lesson_id: 'lesson-2-diskurso',
    title: 'Week 2 Check: Verification & Civic Discourse',
    xp_per_correct: 10,
    mastery_bonus: 25,
    questions: [
      {
        prompt: 'A viral group-chat message claims contaminated water shut down the barangay health center, with no date or source. What should you do first?',
        choices: [
          'Forward it immediately with a warning caption.',
          'Verify directly with the official health center bulletin and local water utility.',
          'Blame a rival kinship group in the comments.',
          'Close the wet market before checking.'
        ],
        answerIndex: 1,
        explanation: 'Lateral reading and confirming with primary sources prevent panic and unnecessary economic harm.'
      }
    ]
  }
];

export const DEFAULT_QUESTS: QuestRecord[] = [
  {
    id: 'quest-1-budget',
    week_number: 1,
    title: 'The ₱500,000 Barangay Allocation Dilemma',
    category: 'Governance & Budget',
    scenario_text:
      'Before the rainy season, two rival blocs pressure you over a ₱500,000 surplus. Clan A wants immediate cash assistance distributed door-to-door in the Plaza and Coastal zone. Teachers, health workers, and fisherfolk propose clearing clogged drainage, reinforcing the evacuation center, and publishing the line-item budget on the bulletin board.',
    choices: [
      'Split funds 70% into transparent drainage/evacuation prep and 30% into targeted aid for verified indigent families.',
      'Use 100% for short-term cash assistance so households stay happy right now.',
      'Fund long-term drainage and public audit boards exclusively with zero emergency relief.',
      'Let Clan A leaders distribute the funds privately to preserve harmony.'
    ],
    target_lipunan: 'Pamumuno_at_Kaban',
    target_zone: 'Coastal',
    base_xp: 40
  },
  {
    id: 'quest-2-rumor',
    week_number: 2,
    title: 'Viral Rumor at the Wet Market',
    category: 'Truth & Discourse',
    scenario_text:
      'A forwarded voice note falsely claims Wet Market Vendors are selling spoiled seafood linked to illness, causing sales to collapse overnight. Vendors demand an immediate ban on the poster, while anxious parents threaten to boycott the entire Market zone.',
    choices: [
      'Conduct a documented sanitation inspection, post dated official results publicly, and host an open dialogue.',
      'Do nothing and wait for gossip to die down naturally.',
      'Fine the person who shared the note without due process.',
      'Release an angry counter-video attacking rival groups.'
    ],
    target_lipunan: 'Katotohanan_at_Diskurso',
    target_zone: 'Market',
    base_xp: 40
  },
  {
    id: 'quest-3-mangrove',
    week_number: 3,
    title: 'Coastal Mangrove Protection vs. Quick Cash',
    category: 'Environment & Livelihood',
    scenario_text:
      'A private contractor offers quick rental fees to clear part of the coastal mangrove buffer for temporary parking. Hardware dealers support the short-term cash flow, while artisanal fisherfolk and riverside informal settlers warn that losing mangroves worsens storm surge flooding.',
    choices: [
      'Reject clearing the mangroves, protect the buffer zone, and co-fund eco-tourism/nursery livelihood jobs.',
      'Approve full clearing immediately to collect the rental revenue.',
      'Allow partial clearing quietly without a public hearing.',
      'Ban all economic activity near the coast without offering livelihood alternatives.'
    ],
    target_lipunan: 'Kalikasan_at_Kahandaan',
    target_zone: 'Coastal',
    base_xp: 45
  }
];

export const DEFAULT_EVENT: VillageEventRecord = {
  id: 'event-habagat-starter',
  title: 'Habagat Heavy Rain Advisory',
  description:
    'Continuous monsoon rainfall is swelling the riverside creek near the Coastal and Agricultural zones. Residents are checking whether evacuation routes, drainage, and transparent relief plans are ready.',
  affected_zone: 'Coastal',
  initial_lipunan_deltas: { Kalikasan_at_Kahandaan: -2, Kabuhayan_at_Ekonomiya: -1 }
};
