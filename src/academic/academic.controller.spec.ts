import { AcademicController } from './academic.controller';

describe('AcademicController', () => {
  const academic = { listSubjects: jest.fn(), createSubject: jest.fn(), updateSubject: jest.fn(), archiveSubject: jest.fn(), listClasses: jest.fn(), createClass: jest.fn(), updateClass: jest.fn(), archiveClass: jest.fn() };
  const audit = { recordAudit: jest.fn().mockResolvedValue(undefined) };
  const controller = new AcademicController(academic as never, audit as never);
  it('uses the authenticated workspace for subject queries', () => {
    controller.subjects({ workspace: { tenantId: 'tenant-123' } } as never, 'physics');
    expect(academic.listSubjects).toHaveBeenCalledWith('tenant-123', 'physics');
  });
  it('uses the authenticated workspace for class creation', async () => {
    const dto = { code: 'G11', name: 'Grade 11' };
    academic.createClass.mockResolvedValue({ id: 'class-1' });
    await controller.createClass({ workspace: { tenantId: 'tenant-123', userId: 'user-123' }, requestId: 'req-12345678' } as never, dto);
    expect(academic.createClass).toHaveBeenCalledWith('tenant-123', dto);
    expect(audit.recordAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'class.create', tenantId: 'tenant-123', resourceId: 'class-1', correlationId: 'req-12345678' }));
  });
});
