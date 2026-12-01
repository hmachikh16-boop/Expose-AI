import { z } from 'zod';
import { RESEARCH_LANGUAGES, STUDY_LEVELS, WORK_TYPES, REFERENCE_TYPES } from '@shared/academic';

export const projectInputSchema = z.object({
  title: z.string().trim().min(3).max(200),
  major: z.string().trim().min(1).max(300),
  level: z.enum(STUDY_LEVELS),
  university: z.string().trim().min(1).max(300),
  language: z.enum(RESEARCH_LANGUAGES),
  workType: z.enum(WORK_TYPES),
  chaptersCount: z.number().int().min(1).max(12),
});

export const referenceFormSchema = z.object({
  author: z.string().trim().min(1).max(300),
  title: z.string().trim().min(1).max(500),
  year: z
    .string()
    .trim()
    .refine((value) => {
      if (!value) return true;
      const year = Number(value);
      return Number.isInteger(year) && year >= 1800 && year <= new Date().getFullYear() + 1;
    }),
  url: z
    .string()
    .trim()
    .refine((value) => !value || /^https?:\/\/\S+$/i.test(value)),
  type: z.enum(REFERENCE_TYPES),
  publisher: z.string().trim().max(300).optional(),
  place: z.string().trim().max(300).optional(),
  edition: z.string().trim().max(100).optional(),
  page: z.string().trim().max(100).optional(),
  notes: z.string().max(4000),
  verified: z.boolean(),
});

export const profileFormSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  university: z.string().trim().max(300),
  major: z.string().trim().max(300),
  level: z.enum(STUDY_LEVELS),
  preferredLanguage: z.enum(RESEARCH_LANGUAGES),
});

export const presentationFormSchema = z.object({
  template: z.enum(['violet', 'academic', 'minimal']),
  count: z.number().int().min(1).max(20),
});

export type ProjectInputValues = z.infer<typeof projectInputSchema>;
export type ReferenceFormValues = z.infer<typeof referenceFormSchema>;
export type ProfileFormValues = z.infer<typeof profileFormSchema>;
