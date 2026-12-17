import type {
  CitizenProfile,
  Ideology,
  Kinship,
  Livelihood,
  LipunanMetrics,
  Priority,
  Remittances,
  Zone
} from './types';

interface ArchetypeTemplate {
  Archetype: string;
  Zone: Zone;
  Livelihood: Livelihood;
  Ideology: Ideology;
  Priority: Priority;
  Kinship: Kinship;
  Remittances: Remittances;
  Persuadability: number;
  // [Health, Intelligence, Finances, Security, Happiness, Affinity, Trust, Patronage, Bayanihan, Discernment, Scrutiny, Participation]
  base: [number, number, number, number, number, number, number, number, number, number, number, number];
}

// 20 Distinct Filipino Barangay Archetypes × 5 Citizens Each = 100 Unique Citizen Profiles
const ARCHETYPES: ArchetypeTemplate[] = [
  { Archetype: 'Palay Tenant Farmers', Zone: 'Agricultural', Livelihood: 'Farming', Ideology: 'Traditional', Priority: 'Livelihood', Kinship: 'Clan A', Remittances: 'None', Persuadability: 52, base: [46, 48, 36, 38, 44, 45, 42, 74, 80, 44, 42, 40] },
  { Archetype: 'Artisanal Fisherfolk', Zone: 'Coastal', Livelihood: 'Farming', Ideology: 'Populist', Priority: 'Environment', Kinship: 'Clan A', Remittances: 'None', Persuadability: 64, base: [42, 44, 32, 32, 39, 48, 36, 80, 78, 40, 38, 44] },
  { Archetype: 'Wet Market Vendors', Zone: 'Market', Livelihood: 'Retail', Ideology: 'Pro-Market', Priority: 'Livelihood', Kinship: 'Clan B', Remittances: 'Occasional', Persuadability: 60, base: [50, 56, 48, 48, 46, 42, 38, 58, 58, 48, 46, 48] },
  { Archetype: 'Sari-Sari Store Owners', Zone: 'Plaza', Livelihood: 'Retail', Ideology: 'Traditional', Priority: 'Peace', Kinship: 'Parish', Remittances: 'Regular', Persuadability: 55, base: [54, 60, 52, 62, 52, 46, 48, 50, 68, 50, 52, 45] },
  { Archetype: 'TODA Tricycle Drivers', Zone: 'Plaza', Livelihood: 'Transport', Ideology: 'Populist', Priority: 'Infrastructure', Kinship: 'Clan A', Remittances: 'None', Persuadability: 68, base: [48, 52, 40, 42, 43, 52, 44, 72, 74, 44, 46, 52] },
  { Archetype: 'Habal & Delivery Riders', Zone: 'Market', Livelihood: 'Transport', Ideology: 'Pro-Market', Priority: 'Infrastructure', Kinship: 'Independent', Remittances: 'None', Persuadability: 68, base: [50, 64, 44, 38, 44, 40, 36, 60, 66, 58, 50, 46] },
  { Archetype: 'Construction Laborers', Zone: 'Upland', Livelihood: 'Labor', Ideology: 'Populist', Priority: 'Livelihood', Kinship: 'Clan A', Remittances: 'None', Persuadability: 70, base: [44, 45, 34, 28, 38, 42, 37, 82, 82, 40, 38, 42] },
  { Archetype: 'Riverside Informal Settlers', Zone: 'Coastal', Livelihood: 'Labor', Ideology: 'Populist', Priority: 'Health', Kinship: 'Clan A', Remittances: 'None', Persuadability: 76, base: [36, 38, 26, 20, 35, 46, 30, 90, 72, 34, 32, 48] },
  { Archetype: 'Seasonal Harvest Hands', Zone: 'Agricultural', Livelihood: 'Labor', Ideology: 'Populist', Priority: 'Livelihood', Kinship: 'Clan B', Remittances: 'None', Persuadability: 74, base: [40, 38, 28, 22, 36, 46, 32, 88, 78, 36, 34, 38] },
  { Archetype: 'Public School Teachers', Zone: 'Plaza', Livelihood: 'Public Service', Ideology: 'Reformist', Priority: 'Education', Kinship: 'Parish', Remittances: 'Occasional', Persuadability: 38, base: [62, 88, 56, 78, 53, 50, 52, 28, 76, 84, 80, 66] },
  { Archetype: 'Barangay Health Workers', Zone: 'Plaza', Livelihood: 'Public Service', Ideology: 'Reformist', Priority: 'Health', Kinship: 'Parish', Remittances: 'None', Persuadability: 42, base: [64, 78, 44, 58, 49, 54, 54, 46, 86, 72, 68, 64] },
  { Archetype: 'Barangay Tanods & Lupon', Zone: 'Plaza', Livelihood: 'Public Service', Ideology: 'Traditional', Priority: 'Peace', Kinship: 'Clan A', Remittances: 'None', Persuadability: 36, base: [56, 60, 42, 56, 49, 62, 58, 62, 88, 52, 56, 58] },
  { Archetype: 'High School Students', Zone: 'Plaza', Livelihood: 'Unemployed', Ideology: 'Reformist', Priority: 'Education', Kinship: 'Independent', Remittances: 'Occasional', Persuadability: 78, base: [64, 74, 40, 50, 51, 48, 41, 40, 72, 68, 60, 56] },
  { Archetype: 'College Commuter Youth', Zone: 'Plaza', Livelihood: 'Unemployed', Ideology: 'Reformist', Priority: 'Education', Kinship: 'Independent', Remittances: 'Regular', Persuadability: 74, base: [62, 84, 44, 45, 47, 44, 34, 52, 68, 78, 74, 58] },
  { Archetype: 'Out-of-School Youth', Zone: 'Coastal', Livelihood: 'Unemployed', Ideology: 'Populist', Priority: 'Livelihood', Kinship: 'Clan B', Remittances: 'None', Persuadability: 80, base: [46, 46, 26, 22, 36, 38, 28, 80, 52, 38, 36, 42] },
  { Archetype: 'Full-Time Housewives', Zone: 'Plaza', Livelihood: 'Unemployed', Ideology: 'Traditional', Priority: 'Health', Kinship: 'Parish', Remittances: 'Occasional', Persuadability: 62, base: [52, 62, 46, 54, 48, 50, 46, 74, 80, 50, 48, 46] },
  { Archetype: 'Indigent Senior Citizens', Zone: 'Upland', Livelihood: 'Unemployed', Ideology: 'Traditional', Priority: 'Health', Kinship: 'Parish', Remittances: 'Occasional', Persuadability: 46, base: [36, 42, 30, 35, 41, 52, 47, 88, 50, 38, 40, 32] },
  { Archetype: 'OFW Seafarer Families', Zone: 'Plaza', Livelihood: 'Business', Ideology: 'Pro-Market', Priority: 'Peace', Kinship: 'Parish', Remittances: 'Regular', Persuadability: 50, base: [66, 80, 76, 80, 57, 46, 45, 18, 56, 72, 70, 44] },
  { Archetype: 'Hardware & Agri-Dealers', Zone: 'Market', Livelihood: 'Business', Ideology: 'Pro-Market', Priority: 'Infrastructure', Kinship: 'Clan B', Remittances: 'Regular', Persuadability: 40, base: [64, 80, 82, 85, 58, 48, 49, 15, 46, 74, 72, 48] },
  { Archetype: 'Upland Kaingin Families', Zone: 'Upland', Livelihood: 'Farming', Ideology: 'Traditional', Priority: 'Environment', Kinship: 'Independent', Remittances: 'None', Persuadability: 44, base: [44, 42, 36, 40, 45, 40, 33, 72, 88, 40, 38, 34] }
];

const FIRST_NAMES = [
  'Juan', 'Maria', 'Jose', 'Teresa', 'Ramon', 'Elena', 'Pedro', 'Luz', 'Carlos', 'Rosa',
  'Antonio', 'Lorna', 'Nestor', 'Marites', 'Danilo', 'Nena', 'Ernesto', 'Celia', 'Rodrigo', 'Gina'
];

const LAST_NAMES = [
  'Santos', 'Reyes', 'Cruz', 'Bautista', 'Ocampo', 'Garcia', 'Mendoza', 'Torres', 'Flores', 'Castillo',
  'Villanueva', 'Ramos', 'Aquino', 'Navarro', 'Salazar', 'Domingo', 'Velasco', 'Dizon', 'Pascual', 'Mercado'
];

export const INITIAL_LIPUNAN: LipunanMetrics = {
  Pamumuno_at_Kaban: 40,
  Batas_at_Karapatan: 41,
  Serbisyo_Publiko: 43,
  Kabuhayan_at_Ekonomiya: 42,
  Kalusugan_at_Kapakanan: 44,
  Katotohanan_at_Diskurso: 39,
  Kalikasan_at_Kahandaan: 42,
  Tiwala_at_Bayanihan: 46
};

export function generateSeedCitizens(): CitizenProfile[] {
  const citizens: CitizenProfile[] = [];
  let idCounter = 1;

  ARCHETYPES.forEach((tpl, aIdx) => {
    for (let i = 0; i < 5; i++) {
      // Deterministic +/- 4 variation per citizen within the archetype (stays within 11..94)
      const jitter = ((aIdx + i) % 5) - 2;
      const clamp = (n: number) => Math.max(10, Math.min(95, n + jitter * 2));
      const name = `${FIRST_NAMES[(aIdx * 3 + i) % FIRST_NAMES.length]} ${LAST_NAMES[(aIdx + i * 4) % LAST_NAMES.length]}`;

      citizens.push({
        id: idCounter++,
        name,
        Archetype: tpl.Archetype,
        Zone: tpl.Zone,
        Livelihood: tpl.Livelihood,
        Ideology: tpl.Ideology,
        Priority: tpl.Priority,
        Kinship: tpl.Kinship,
        Remittances: tpl.Remittances,
        Persuadability: clamp(tpl.Persuadability),
        Health: clamp(tpl.base[0]),
        Intelligence: clamp(tpl.base[1]),
        Finances: clamp(tpl.base[2]),
        Security: clamp(tpl.base[3]),
        Happiness: clamp(tpl.base[4]),
        Affinity: clamp(tpl.base[5]),
        Trust: clamp(tpl.base[6]),
        Patronage: clamp(tpl.base[7]),
        Bayanihan: clamp(tpl.base[8]),
        Discernment: clamp(tpl.base[9]),
        Scrutiny: clamp(tpl.base[10]),
        Participation: clamp(tpl.base[11])
      });
    }
  });

  return citizens;
}