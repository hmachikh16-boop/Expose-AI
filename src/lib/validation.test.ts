import { describe, expect, it } from 'vitest';
import { profileFormSchema, projectInputSchema, referenceFormSchema } from './validation';

describe('validation schemas', () => {
  it('accepts a valid academic project and rejects a short title', () => {
    const valid = {
      title: 'Digital transformation in higher education',
      major: 'Education',
      level: 'master1',
      university: 'University of Algiers 3',
      language: 'ar',
      workType: 'research',
      chaptersCount: 4,
    };
    expect(projectInputSchema.safeParse(valid).success).toBe(true);
    expect(projectInputSchema.safeParse({ ...valid, title: 'ab' }).success).toBe(false);
    expect(projectInputSchema.safeParse({ ...valid, chaptersCount: 30 }).success).toBe(false);
  });

  it('validates references without inventing URLs', () => {
    const base = {
      author: 'Doe',
      title: 'Article',
      year: '2024',
      url: '',
      type: 'article',
      notes: '',
      verified: false,
    };
    expect(referenceFormSchema.safeParse(base).success).toBe(true);
    expect(referenceFormSchema.safeParse({ ...base, url: 'not-a-url' }).success).toBe(false);
    expect(referenceFormSchema.safeParse({ ...base, year: '1500' }).success).toBe(false);
  });

  it('requires a preferred language in the profile', () => {
    const base = {
      fullName: 'Amine Student',
      university: 'USTHB',
      major: 'Computer science',
      level: 'licence3',
      preferredLanguage: 'ar',
    };
    expect(profileFormSchema.safeParse(base).success).toBe(true);
    const { preferredLanguage: unused, ...withoutLanguage } = base;
    void unused;
    expect(profileFormSchema.safeParse(withoutLanguage).success).toBe(false);
  });
});
