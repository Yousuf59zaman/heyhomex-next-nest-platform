import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type { AdminListDto } from './dto/admin-list.dto';
import type {
  QuestionBankMutationDto,
  QuestionBankOrderDto,
} from './dto/question-bank.dto';

const questionInclude = {
  questionGroup: true,
  answers: { orderBy: { sortOrder: 'asc' as const } },
  displayOrder: true,
} satisfies Prisma.QuestionBankInclude;

type QuestionRecord = Prisma.QuestionBankGetPayload<{
  include: typeof questionInclude;
}>;

const orderInclude = {
  questionBank: { include: questionInclude },
} satisfies Prisma.QuestionBankOrderInclude;

type OrderRecord = Prisma.QuestionBankOrderGetPayload<{
  include: typeof orderInclude;
}>;

const permissions = { add: true, edit: true, delete: true };
const maximumOrderedQuestions = 3;

@Injectable()
export class AdminQuestionBankService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AdminListDto) {
    const where: Prisma.QuestionBankWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.status !== undefined && { active: query.status === 1 }),
      ...(query.search && {
        OR: [
          {
            questionText: {
              contains: query.search,
              mode: 'insensitive',
            },
          },
          {
            questionGroup: {
              name: { contains: query.search, mode: 'insensitive' },
            },
          },
          {
            answers: {
              some: {
                answerText: {
                  contains: query.search,
                  mode: 'insensitive',
                },
              },
            },
          },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.questionBank.findMany({
        where,
        include: questionInclude,
        orderBy: [{ questionGroup: { name: 'asc' } }, { createdAt: 'asc' }],
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.questionBank.count({ where }),
    ]);
    return {
      status: 'success',
      data: {
        data: items.map((item) => this.questionDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async create(userId: string, dto: QuestionBankMutationDto) {
    const group = await this.validateMutation(dto);
    const item = await this.prisma.$transaction(async (transaction) => {
      const question = await transaction.questionBank.create({
        data: {
          questionGroupId: group.id,
          questionText: dto.question_text.trim(),
          active: dto.is_active,
          answers: { create: this.answerData(group.normalizedName, dto) },
        },
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'create',
          entityType: 'QuestionBank',
          entityId: question.id,
          metadata: { group: group.name, answers: dto.answers.length },
        },
      });
      return transaction.questionBank.findUniqueOrThrow({
        where: { id: question.id },
        include: questionInclude,
      });
    });
    return { status: 'success', data: this.questionDto(item) };
  }

  async update(userId: string, id: string, dto: QuestionBankMutationDto) {
    await this.ensureQuestion(id, false);
    const group = await this.validateMutation(dto);
    const item = await this.prisma.$transaction(async (transaction) => {
      await transaction.questionBank.update({
        where: { id },
        data: {
          questionGroupId: group.id,
          questionText: dto.question_text.trim(),
          active: dto.is_active,
        },
      });
      await transaction.questionBankAnswer.deleteMany({
        where: { questionId: id },
      });
      await transaction.questionBankAnswer.createMany({
        data: this.answerData(group.normalizedName, dto).map((answer) => ({
          ...answer,
          questionId: id,
        })),
      });
      if (!dto.is_active) {
        await transaction.questionBankOrder.deleteMany({
          where: { questionBankId: id },
        });
        await this.normalizeOrder(transaction);
      }
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'update',
          entityType: 'QuestionBank',
          entityId: id,
          metadata: { group: group.name, answers: dto.answers.length },
        },
      });
      return transaction.questionBank.findUniqueOrThrow({
        where: { id },
        include: questionInclude,
      });
    });
    return { status: 'success', data: this.questionDto(item) };
  }

  async remove(userId: string, id: string) {
    await this.ensureQuestion(id, false);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.questionBankOrder.deleteMany({
        where: { questionBankId: id },
      });
      await transaction.questionBank.update({
        where: { id },
        data: { active: false, deletedAt: new Date() },
      });
      await this.normalizeOrder(transaction);
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'delete',
          entityType: 'QuestionBank',
          entityId: id,
        },
      });
    });
    return { status: 'success', message: 'Question moved to trash' };
  }

  async restore(userId: string, id: string) {
    await this.ensureQuestion(id, true);
    const item = await this.prisma.$transaction(async (transaction) => {
      const restored = await transaction.questionBank.update({
        where: { id },
        data: { deletedAt: null },
        include: questionInclude,
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'restore',
          entityType: 'QuestionBank',
          entityId: id,
        },
      });
      return restored;
    });
    return { status: 'success', data: this.questionDto(item) };
  }

  async ordered(publicOnly = false) {
    const items = await this.prisma.questionBankOrder.findMany({
      where: {
        ...(publicOnly && { active: true }),
        questionBank: {
          active: true,
          deletedAt: null,
          questionGroup: { active: true, deletedAt: null },
        },
      },
      include: orderInclude,
      orderBy: { showOrder: 'asc' },
    });
    return {
      status: 'success',
      data: items.map((item) => this.orderDto(item)),
    };
  }

  async assign(userId: string, dto: QuestionBankOrderDto) {
    await this.ensureQuestion(dto.question_bank_id, false, true);
    const item = await this.prisma.$transaction(async (transaction) => {
      const current = await transaction.questionBankOrder.findMany({
        orderBy: { showOrder: 'asc' },
      });
      const existing = current.find(
        ({ questionBankId }) => questionBankId === dto.question_bank_id,
      );
      const remaining = current.filter(
        ({ questionBankId }) => questionBankId !== dto.question_bank_id,
      );
      if (!existing && remaining.length >= maximumOrderedQuestions) {
        throw new BadRequestException(
          `Only ${maximumOrderedQuestions} questions can be ordered for users`,
        );
      }
      const assignment = existing
        ? await transaction.questionBankOrder.update({
            where: { id: existing.id },
            data: { active: dto.is_active },
          })
        : await transaction.questionBankOrder.create({
            data: {
              questionBankId: dto.question_bank_id,
              showOrder: dto.show_order,
              active: dto.is_active,
            },
          });
      remaining.splice(
        Math.min(dto.show_order - 1, remaining.length),
        0,
        assignment,
      );
      for (const [index, order] of remaining.entries()) {
        await transaction.questionBankOrder.update({
          where: { id: order.id },
          data: { showOrder: index + 1 },
        });
      }
      await transaction.auditLog.create({
        data: {
          userId,
          action: existing ? 'reorder' : 'assign',
          entityType: 'QuestionBankOrder',
          entityId: assignment.id,
          metadata: {
            questionBankId: dto.question_bank_id,
            showOrder: Math.min(dto.show_order, remaining.length),
          },
        },
      });
      return transaction.questionBankOrder.findUniqueOrThrow({
        where: { id: assignment.id },
        include: orderInclude,
      });
    });
    return {
      status: 'success',
      message: 'Question order updated',
      data: this.orderDto(item),
    };
  }

  async removeAssignment(
    userId: string,
    id: string,
    dto: QuestionBankOrderDto,
  ) {
    const item = await this.prisma.questionBankOrder.findFirst({
      where: { id, questionBankId: dto.question_bank_id },
      select: { id: true, questionBankId: true },
    });
    if (!item) throw new NotFoundException('Ordered question not found');
    await this.prisma.$transaction(async (transaction) => {
      await transaction.questionBankOrder.delete({ where: { id } });
      await this.normalizeOrder(transaction);
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'remove',
          entityType: 'QuestionBankOrder',
          entityId: id,
          metadata: { questionBankId: item.questionBankId },
        },
      });
    });
    return { status: 'success', message: 'Question removed from order' };
  }

  private async validateMutation(dto: QuestionBankMutationDto) {
    const questionText = dto.question_text.trim();
    if (!questionText) {
      throw new BadRequestException('Question text is required');
    }
    if (dto.answers.some((answer) => !answer.trim())) {
      throw new BadRequestException('Every answer must contain text');
    }
    const group = await this.prisma.questionGroup.findFirst({
      where: {
        id: dto.question_group_id,
        active: true,
        deletedAt: null,
      },
      select: { id: true, name: true, normalizedName: true },
    });
    if (!group) throw new BadRequestException('Question group is invalid');
    const answerCount = dto.answers.length;
    if (group.normalizedName === 'user-type') {
      this.requireParallelValues(dto.user_type_id, answerCount, 'user type');
    }
    if (group.normalizedName === 'price-range') {
      this.requireParallelValues(
        dto.minimum_amount,
        answerCount,
        'minimum amount',
      );
      this.requireParallelValues(
        dto.maximum_amount,
        answerCount,
        'maximum amount',
      );
      for (let index = 0; index < answerCount; index += 1) {
        if (dto.minimum_amount![index] > dto.maximum_amount![index]) {
          throw new BadRequestException(
            `Answer ${index + 1} minimum amount cannot exceed its maximum amount`,
          );
        }
      }
    }
    if (group.normalizedName === 'area') {
      this.requireParallelValues(dto.area, answerCount, 'area');
      if (dto.area!.some((area) => !area.trim())) {
        throw new BadRequestException('Every area answer needs an area value');
      }
    }
    return group;
  }

  private requireParallelValues(
    values: unknown[] | undefined,
    count: number,
    label: string,
  ) {
    if (!values || values.length !== count) {
      throw new BadRequestException(`Each answer requires one ${label} value`);
    }
  }

  private answerData(
    groupName: string,
    dto: QuestionBankMutationDto,
  ): Prisma.QuestionBankAnswerCreateWithoutQuestionInput[] {
    return dto.answers.map((answer, index) => ({
      answerText: answer.trim(),
      userTypeId: groupName === 'user-type' ? dto.user_type_id![index] : null,
      minimumAmount:
        groupName === 'price-range' ? dto.minimum_amount![index] : null,
      maximumAmount:
        groupName === 'price-range' ? dto.maximum_amount![index] : null,
      area: groupName === 'area' ? dto.area![index].trim() : null,
      active: true,
      sortOrder: index,
    }));
  }

  private async ensureQuestion(
    id: string,
    deleted: boolean,
    requireActive = false,
  ) {
    const item = await this.prisma.questionBank.findFirst({
      where: {
        id,
        deletedAt: deleted ? { not: null } : null,
        ...(requireActive && { active: true }),
      },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Question not found');
  }

  private async normalizeOrder(transaction: Prisma.TransactionClient) {
    const orders = await transaction.questionBankOrder.findMany({
      orderBy: { showOrder: 'asc' },
      select: { id: true },
    });
    for (const [index, order] of orders.entries()) {
      await transaction.questionBankOrder.update({
        where: { id: order.id },
        data: { showOrder: index + 1 },
      });
    }
  }

  private questionDto(item: QuestionRecord) {
    return {
      id: item.id,
      question_group_id: item.questionGroupId,
      question_text: item.questionText,
      is_active: item.active,
      question_group: {
        id: item.questionGroup.id,
        name: item.questionGroup.name,
      },
      answers: item.answers.map((answer) => ({
        id: answer.id,
        answer_text: answer.answerText,
        user_type_id: answer.userTypeId,
        minimum_amount: answer.minimumAmount
          ? Number(answer.minimumAmount)
          : null,
        maximum_amount: answer.maximumAmount
          ? Number(answer.maximumAmount)
          : null,
        area: answer.area,
        is_active: answer.active,
      })),
      show_order: item.displayOrder?.showOrder ?? null,
      order_id: item.displayOrder?.id ?? null,
      created_at: item.createdAt,
      updated_at: item.updatedAt,
      deleted_at: item.deletedAt,
    };
  }

  private orderDto(item: OrderRecord) {
    return {
      id: item.id,
      question_bank_id: item.questionBankId,
      show_order: item.showOrder,
      is_active: item.active,
      question_bank: this.questionDto(item.questionBank),
      created_at: item.createdAt,
      updated_at: item.updatedAt,
    };
  }
}
