import { StudentExamController } from './student-exam.controller';
describe('StudentExamController', () => {
  it('uses the authenticated membership for dashboard lookup', async () => {
    const exams = { dashboard: jest.fn().mockResolvedValue({ items: [], activeAttempts: [] }) };
    const controller = new StudentExamController(exams as never, { recordAudit: jest.fn() } as never);
    const req = { workspace: { tenantId: 'tenant', membershipId: 'member', userId: 'user' } };
    await expect(controller.dashboard(req as never)).resolves.toEqual({ items: [], activeAttempts: [] });
    expect(exams.dashboard).toHaveBeenCalledWith('tenant', 'member');
  });
})