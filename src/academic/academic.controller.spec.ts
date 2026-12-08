import { AcademicController } from './academic.controller';

describe('AcademicController', () => {
  const academic = { listSubjects: jest.fn(), createSubject: jest.fn(), updateSubject: jest.fn(), archiveSubject: jest.fn(), listClasses: jest.fn(), createClass: jest.fn(), updateClass: jest.fn(), archiveClass: jest.fn() };
  const controller = new AcademicController(academic as never);
  it('uses the authenticated workspace for subject queries', () => {
    controller.subjects({ workspace: { tenantId: 'tenant-123' } } as never, 'physics');
    expect(academic.listSubjects).toHaveBeenCalledWith('tenant-123', 'physics');
  });
  it('uses the authenticated workspace for class creation', () => {
    const dto = { code: 'G11', name: 'Grade 11' };
    controller.createClass({ workspace: { tenantId: 'tenant-123' } } as never, dto);
    expect(academic.createClass).toHaveBeenCalledWith('tenant-123', dto);
  });
});
