import type { InterviewScriptQuestion } from '../../../types/discovery';
import { INTERVIEW_SCRIPT_PART_1 } from './scriptPart1';
import { INTERVIEW_SCRIPT_PART_2 } from './scriptPart2';

export { DEFAULT_INTERVIEW_CHECKLIST } from './checklist';
export { PROCESS_SHEET_22_QUESTIONS } from './processQuestions';
export type { ProcessQuestionMeta } from './processQuestions';

/** Roteiro 2h completo (40 perguntas em 8 blocos): B1–B4 + B5–B8, nesta ordem. */
export const INTERVIEW_SCRIPT_40_QUESTIONS: InterviewScriptQuestion[] = [
  ...INTERVIEW_SCRIPT_PART_1,
  ...INTERVIEW_SCRIPT_PART_2
];
