import { ConflictException, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { AcademicEntityStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import type { TopicDto, UpdateTopicDto } from './question.dto';

const slugify = (value: string) => value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 140);

@Injectable()
export class TopicService {
  constructor(private readonly prisma: PrismaService) {}

  list(tenantId: string, subjectId?: string) {
    return this.prisma.topic.findMany({
      where: { tenantId, status: AcademicEntityStatus.ACTIVE, ...(subjectId ? { subjectId } : {}) },
      include: { subject: { select: { id: true, code: true, name: true } }, parent: { select: { id: true, name: true } }, _count: { select: { children: true, questions: true } } },
      orderBy: [{ subjectId: 'asc' }, { name: 'asc' }],
      take: 500,
    });
  }

  async create(tenantId: string, dto: TopicDto) {
    await this.assertSubject(tenantId, dto.subjectId);
    if (dto.parentId) await this.assertParent(tenantId, dto.subjectId, dto.parentId);
    const slug = slugify(dto.name);
    if (!slug) throw new BadRequestException('Topic name must contain letters or numbers');
    try {
      return await this.prisma.topic.create({ data: { tenantId, subjectId: dto.subjectId, parentId: dto.parentId ?? null, name: dto.name.trim(), slug, description: dto.description?.trim() || null } });
    } catch (error) { if (this.isUnique(error)) throw new ConflictException('A topic with this name already exists under this subject'); throw error; }
  }

  async update(tenantId: string, id: string, dto: UpdateTopicDto) {
    const current = await this.requireTopic(tenantId, id);
    if (dto.parentId) {
      if (dto.parentId === id) throw new BadRequestException('A topic cannot be its own parent');
      await this.assertParent(tenantId, current.subjectId, dto.parentId);
      let parentId: string | null = dto.parentId;
      while (parentId) {
        if (parentId === id) throw new BadRequestException('Moving this topic would create a hierarchy cycle');
        const parentTopic: { parentId: string | null } | null = await this.prisma.topic.findFirst({ where: { tenantId, id: parentId, status: 'ACTIVE' }, select: { parentId: true } });
        parentId = parentTopic?.parentId ?? null;
      }
    }
    try {
      return await this.prisma.topic.update({ where: { id }, data: { name: dto.name?.trim(), slug: dto.name ? slugify(dto.name) : undefined, description: dto.description === undefined ? undefined : dto.description.trim() || null, parentId: dto.parentId === undefined ? undefined : dto.parentId } });
    } catch (error) { if (this.isUnique(error)) throw new ConflictException('A topic with this name already exists under this subject'); throw error; }
  }

  async archive(tenantId: string, id: string) {
    await this.requireTopic(tenantId, id);
    const children = await this.prisma.topic.count({ where: { tenantId, parentId: id, status: 'ACTIVE' } });
    if (children) throw new ConflictException('Archive or move child topics before archiving this topic');
    return this.prisma.topic.update({ where: { id }, data: { status: 'ARCHIVED' } });
  }

  private async assertSubject(tenantId: string, subjectId: string) {
    const subject = await this.prisma.subject.findFirst({ where: { tenantId, id: subjectId, status: 'ACTIVE' }, select: { id: true } });
    if (!subject) throw new NotFoundException('Subject not found in this workspace');
  }
  private async assertParent(tenantId: string, subjectId: string, parentId: string) {
    const parent = await this.prisma.topic.findFirst({ where: { tenantId, id: parentId, subjectId, status: 'ACTIVE' }, select: { id: true } });
    if (!parent) throw new NotFoundException('Parent topic not found under this subject');
  }
  private async requireTopic(tenantId: string, id: string) {
    const topic = await this.prisma.topic.findFirst({ where: { tenantId, id, status: 'ACTIVE' } });
    if (!topic) throw new NotFoundException('Topic not found');
    return topic;
  }
  private isUnique(error: unknown) { return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002'; }
}
