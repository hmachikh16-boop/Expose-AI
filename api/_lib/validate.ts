import { z } from 'zod';
import {
  ASSISTANT_STEP_IDS,
  RESEARCH_LANGUAGES,
  STUDY_LEVELS,
  WORK_TYPES,
} from '../../shared/academic';

const trimmedString = (max: number) => z.string().trim().max(max);

export const aiRequestSchema = z.object({
  action: z.enum(['guide', 'chat']),
  step: z.enum(ASSISTANT_STEP_IDS),
  language: z.enum(RESEARCH_LANGUAGES),
  project: z.object({
    title: trimmedString(300).min(1),
    major: trimmedString(300).min(1),
    level: z.enum(STUDY_LEVELS),
    university: trimmedString(300),
    workType: z.enum(WORK_TYPES),
    chaptersCount: z.number().int().min(1).max(12),
    outline: z.array(trimmedString(220)).max(40),
    acceptedGuides: z
      .array(
        z.object({
          step: z.enum(ASSISTANT_STEP_IDS),
          content: trimmedString(5000),
        }),
      )
      .max(9),
  }),
  note: trimmedString(4000).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: trimmedString(8000).min(1),
      }),
    )
    .max(24)
    .optional(),
});

export type ValidatedAiRequest = z.infer<typeof aiRequestSchema>;
