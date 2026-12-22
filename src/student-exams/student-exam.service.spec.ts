import { describe, expect, it } from 'vitest';
import { presentStudentQuestion } from './student-exam.service';
describe('presentStudentQuestion', () => {
  it('returns the student snapshot without answer or marking fields', () => {
    const result = presentStudentQuestion({ id: 'pq', marks: 5, sectionTitle: null, questionSnapshot: { stem: { text: '2 + 2?' }, options: [{ optionKey: 'A', content: { text: '4' } }] } });
    expect(result.id).toBe('pq');
    expect(result.question).toHaveProperty('stem');
    expect(result.question).not.toHaveProperty('answerKey');
    expect(result.question).not.toHaveProperty('explanation');
  });
});