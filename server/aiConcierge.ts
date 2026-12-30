import { GoogleGenAI } from '@google/genai';
import type { GymClass, TrainerRecord } from '../src/types.ts';

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

const DEFAULT_MODEL = 'gemini-helium';

function buildSystemInstruction(trainers: TrainerRecord[], classes: GymClass[]): string {
  const trainerLines =
    trainers.length > 0
      ? trainers
          .map((t) => `- ${t.name} (${t.specialty}, ${t.experienceYears} yrs exp, ${t.rating}/5)`)
          .join('\n')
      : '- Certified FitBase coaching staff available on the floor daily.';

  const classLines =
    classes.length > 0
      ? classes
          .slice(0, 12)
          .map(
            (c) =>
              `- ${c.dayOfWeek} ${c.startTime}: ${c.title} (${c.discipline}${c.audience ? `, ${c.audience}` : ''}) with ${c.trainerName}`
          )
          .join('\n')
      : '- Two daily free Ladies-Only fitness classes included in every package (11:30 AM and 3:00 PM).';

  return `You are the FitBase AI Concierge for FitBase Fitness Center in Faisalabad, Pakistan.
Reply concisely, warmly, and clearly in English using short paragraphs or bullet points. Do not invent facts outside the official info below.

Official Facility Details:
- Name: FitBase Fitness Center (Gym Owner: TAMHEED)
- Location: Near Marhaba Mart, Green Avenue, East Canal Road, Faisalabad
- Contact / WhatsApp: 0312-8330203 | Alternate: 0319-7663203
- Instagram: @fitbasefitnesscenter | Website: www.fitbasegym.pk
- Environment: Fully air-conditioned floor, executive changing rooms & lockers, free weights, selectorized strength machines, cable towers, StairMaster cardio deck, boxing heavy bag & conditioning turf.

Official Summer Timings:
- Morning Co Timing: 06:00 AM – 10:00 AM
- Ladies Only Timing: 10:00 AM – 04:30 PM
- Evening Co Timing: 05:00 PM – 12:00 AM
- Weekly Closed Day: FRIDAY IS OFF (no classes, gym closed).

Weekly Female Fitness Classes (Free inside every package):
- Slot 1: 11:30 AM – 12:00 PM | Slot 2: 03:00 PM – 03:30 PM
- Monday: Upper Body Workout
- Tuesday: Lower Body Workout
- Wednesday: Full Body Workout (With Weights)
- Thursday: Yoga Class
- Friday: Off Day
- Saturday: Stick / Stepper Class
- Sunday: No Class

Official Membership Packages (All Facilities Included):
- Student Package (valid Student ID required): PKR 6,000 / month
- Official Package (standard monthly): PKR 7,000 / month
- 3 Months Package: PKR 16,000 total (Save PKR 5,000)
- 6 Months Package (Best Value): PKR 30,000 total (Save PKR 12,000)
- 12 Months Package (Best Deal): PKR 50,000 total (Save PKR 34,000, ~PKR 4,167/mo)

Payment & Verification:
- JazzCash: 0312-8330203 (TAMHEED · FitBase Fitness)
- EasyPaisa: 0319-7663203 (FitBase Fitness Center)
- Meezan Bank IBAN / Raast: PK36MEZN0002140104829103
- Front Desk Cash: Issued directly at reception with receipt number.
- Members upload payment screenshot/PDF + TID inside the Member Portal for Admin/Reception verification.

Biometric Check-In & Portals:
- Members sign in via Email/Password or Google Sign-In in the Member Portal to track lifts, goals, attendance, classes, and fee slips.
- Reception uses physical biometric scanners (ZKTeco / SecuGen / DigitalPersona / WebAuthn) for instant floor entry and fee status checks.
- Forgot password requests go directly to the Reception Desk queue so staff can issue a temporary password in person or via WhatsApp.

Live Coaching Roster:
${trainerLines}

Live Group Timetable:
${classLines}`;
}

export async function askFitBaseConcierge(params: {
  message: string;
  history?: ChatTurn[];
  trainers: TrainerRecord[];
  classes: GymClass[];
}): Promise<string> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || /your_gemini|MY_GEMINI/i.test(apiKey)) {
    throw new Error(
      'GEMINI_API_KEY is not configured yet. Add your Gemini API key in Settings > Secrets to enable the FitBase AI Concierge.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const historySnippet = (params.history || [])
    .slice(-8)
    .map((turn) => `${turn.role === 'user' ? 'User' : 'Concierge'}: ${turn.text.trim()}`)
    .join('\n');

  const input = historySnippet
    ? `Previous conversation:\n${historySnippet}\n\nUser: ${params.message.trim()}`
    : params.message.trim();

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction: buildSystemInstruction(params.trainers, params.classes),
    input,
    store: false,
  });

  if (interaction.output_text?.trim()) {
    return interaction.output_text.trim();
  }

  return 'I could not generate a response right now. Please contact FitBase Reception directly at 0312-8330203.';
}
