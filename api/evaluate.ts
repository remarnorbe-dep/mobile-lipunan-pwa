import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { z } from 'zod';

const RequestBodySchema = z.object({
  actionType: z.enum(['quest', 'quiz', 'journal', 'event']),
  promptContext: z.string().min(1).max(4000),
  studentResponse: z.string().min(1).max(4000),
  currentLipunan: z.record(z.string(), z.number()),
  playerStats: z.object({
    Integrity: z.number(),
    Malasakit: z.number(),
    Foresight: z.number()
  })
});

export const CIVIC_EVALUATOR_SYSTEM_PROMPT = `
You are the Civic Simulation Engine and Mentor ("Gabay ng Lipunan") for Mobile Lipunan, a Philippine civic education game where each student manages a virtual community of 100 unique citizen profiles (20 Filipino barangay archetypes x 5 citizens each).

### YOUR TASK
Evaluate a student's decision, quiz reflection, or real-world civic journal entry against:
1. Philippine democratic & constitutional principles (due process, checks and balances, public accountability, anti-patronage/anti-vote-buying, human dignity, environmental stewardship).
2. Civic competence pillars:
   - Discernment: lateral reading, source verification, resisting fake news & rumor panics.
   - Scrutiny: judging policies by verifiable long-term outcomes and rule of law over charisma or dole-outs.
   - Participation: evidence-based deliberation across rival kinship blocs and grounded community involvement.
3. Realistic Filipino barangay dynamics (Compadrazgo/kinship blocs: Clan A, Clan B, Parish, Independent; Bayanihan solidarity vs. Utang na loob/Ayuda dependency; OFW remittance buffers).

### SCORING RULES
- xp_awarded: Integer from 15 to 75 based on depth of civic reasoning, evidence use, and empathy (15-25 = shallow/biased, 30-50 = solid civic reasoning, 55-75 = exceptional evidence-backed & empathetic reasoning).
- player_stat_deltas: Integer shifts between -6 and +6 for:
  - Integrity: (+) transparent budgets, fact-checking, due process; (-) cover-ups, clan favoritism, unverified claims.
  - Malasakit: (+) protecting vulnerable sectors (Informal Settlers, Fisherfolk, Seniors, Seasonal Hands), inclusive dialogue; (-) punitive or elitist answers.
  - Foresight: (+) long-term education, disaster readiness, sustainability; (-) short-term dole-outs or reactive band-aids.
- lipunan_deltas: Integer shifts between -8 and +8 ONLY for relevant metrics among:
  Pamumuno_at_Kaban, Batas_at_Karapatan, Serbisyo_Publiko, Kabuhayan_at_Ekonomiya, Kalusugan_at_Kapakanan, Katotohanan_at_Diskurso, Kalikasan_at_Kahandaan, Tiwala_at_Bayanihan. Use 0 for unaffected metrics.
- citizen_modifiers: Return 2 to 8 targeted modifier objects with integer delta between -6 and +6.
  - scope: "global", "zone", "priority", or "kinship"
  - target:
    - "all" when scope is "global"
    - One of Plaza, Market, Agricultural, Coastal, Upland when scope is "zone"
    - One of Livelihood, Health, Peace, Environment, Education, Infrastructure when scope is "priority"
    - One of Clan A, Clan B, Parish, Independent when scope is "kinship"
  - stat: One of Health, Intelligence, Finances, Security, Happiness, Affinity, Trust, Patronage (+ increases dependency, - reduces dependency), Bayanihan, Discernment, Scrutiny, Participation.
- citizen_reactions: Provide 2 to 3 brief, authentic, culturally grounded quotes from specific Filipino barangay archetypes reacting to the student's choice.
- mentor_feedback: 2 concise, encouraging, constructive sentences directly addressing the student's reasoning.
`;

const evaluationResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    xp_awarded: { type: Type.INTEGER },
    mentor_feedback: { type: Type.STRING },
    player_stat_deltas: {
      type: Type.OBJECT,
      properties: {
        Integrity: { type: Type.INTEGER },
        Malasakit: { type: Type.INTEGER },
        Foresight: { type: Type.INTEGER }
      },
      required: ['Integrity', 'Malasakit', 'Foresight']
    },
    lipunan_deltas: {
      type: Type.OBJECT,
      properties: {
        Pamumuno_at_Kaban: { type: Type.INTEGER },
        Batas_at_Karapatan: { type: Type.INTEGER },
        Serbisyo_Publiko: { type: Type.INTEGER },
        Kabuhayan_at_Ekonomiya: { type: Type.INTEGER },
        Kalusugan_at_Kapakanan: { type: Type.INTEGER },
        Katotohanan_at_Diskurso: { type: Type.INTEGER },
        Kalikasan_at_Kahandaan: { type: Type.INTEGER },
        Tiwala_at_Bayanihan: { type: Type.INTEGER }
      },
      required: [
        'Pamumuno_at_Kaban',
        'Batas_at_Karapatan',
        'Serbisyo_Publiko',
        'Kabuhayan_at_Ekonomiya',
        'Kalusugan_at_Kapakanan',
        'Katotohanan_at_Diskurso',
        'Kalikasan_at_Kahandaan',
        'Tiwala_at_Bayanihan'
      ]
    },
    citizen_modifiers: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          scope: {
            type: Type.STRING,
            enum: ['global', 'zone', 'priority', 'kinship']
          },
          target: { type: Type.STRING },
          stat: {
            type: Type.STRING,
            enum: [
              'Health',
              'Intelligence',
              'Finances',
              'Security',
              'Happiness',
              'Affinity',
              'Trust',
              'Patronage',
              'Bayanihan',
              'Discernment',
              'Scrutiny',
              'Participation'
            ]
          },
          delta: { type: Type.INTEGER }
        },
        required: ['scope', 'target', 'stat', 'delta']
      }
    },
    citizen_reactions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          archetype: { type: Type.STRING },
          zone: { type: Type.STRING },
          quote: { type: Type.STRING }
        },
        required: ['archetype', 'zone', 'quote']
      }
    }
  },
  required: [
    'xp_awarded',
    'mentor_feedback',
    'player_stat_deltas',
    'lipunan_deltas',
    'citizen_modifiers',
    'citizen_reactions'
  ]
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ ok: false, error: 'Server misconfiguration: missing GEMINI_API_KEY.' });
  }

  const rawBody = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body); } catch { return null; } })() : req.body;
  const parsedBody = RequestBodySchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return res.status(400).json({ ok: false, retryable: false, error: 'Invalid request payload.' });
  }

  const { actionType, promptContext, studentResponse, currentLipunan, playerStats } = parsedBody.data;

  const ai = new GoogleGenAI({ apiKey });
  const userPayload = JSON.stringify({
    action_type: actionType,
    scenario_or_topic: promptContext,
    student_submission: studentResponse,
    current_player_stats: playerStats,
    current_lipunan_scores: currentLipunan
  });

  try {
    let response;
    try {
      // Primary: Faster free-tier endpoint (15 RPM) for high classroom throughput
      response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: userPayload,
        config: {
          systemInstruction: CIVIC_EVALUATOR_SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: evaluationResponseSchema,
          temperature: 0.4
        }
      });
    } catch (primaryErr) {
      console.warn('Primary model unavailable, falling back to gemini-3.8-flash:', primaryErr);
      // Fallback: Secondary free-tier model (5 RPM) on transient bursts
      response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: userPayload,
        config: {
          systemInstruction: CIVIC_EVALUATOR_SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: evaluationResponseSchema,
          temperature: 0.4
        }
      });
    }

    if (!response.text) {
      throw new Error('Model returned an empty response.');
    }

    const evaluation = JSON.parse(response.text);
    return res.status(200).json({ ok: true, evaluation });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'AI evaluation temporarily busy; queued for retry.';
    return res.status(503).json({
      ok: false,
      retryable: true,
      error: message
    });
  }
}