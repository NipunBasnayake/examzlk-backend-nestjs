import { describe, expect, it, vi } from 'vitest';
import { StudentExamController } from './student-exam.controller';
describe('StudentExamController', () => {
  it('uses the authenticated membership for dashboard lookup', async () => {
    const exams = { dashboard: vi.fn().mockResolvedValue({ items: [], activeAttempts: [] }) };
    const controller = new StudentExamController(exams as never, { recordAudit: vi.fn() } as never);
    const req = { workspace: { tenantId: 'tenant', membershipId: 'member', userId: 'user' } };
    await expect(controller.dashboard(req as never)).resolves.toEqual({ items: [], activeAttempts: [] });
    expect(exams.dashboard).toHaveBeenCalledWith('tenant', 'member');
  });
})