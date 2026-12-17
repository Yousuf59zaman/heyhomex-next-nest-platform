import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateFeedbackDto } from './dto/create-feedback.dto';
import type { FeedbackListDto } from './dto/feedback-list.dto';

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateFeedbackDto) {
    const name = dto.name.trim();
    const subject = dto.subject.trim();
    const message = dto.message.trim();
    if (!name || !subject || !message) {
      throw new BadRequestException('Name, subject, and message are required');
    }
    const item = await this.prisma.feedback.create({
      data: {
        name,
        email: dto.email.trim().toLowerCase(),
        subject,
        message,
        images: {
          create: dto.images.map((url, sortOrder) => ({ url, sortOrder })),
        },
      },
      include: { images: { orderBy: { sortOrder: 'asc' } } },
    });
    return {
      status: true,
      message: 'Feedback submitted',
      data: this.toDto(item),
    };
  }

  async list(query: FeedbackListDto) {
    const where: Prisma.FeedbackWhereInput = query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
            { subject: { contains: query.search, mode: 'insensitive' } },
            { message: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {};
    const [items, total] = await this.prisma.$transaction([
      this.prisma.feedback.findMany({
        where,
        include: { images: { orderBy: { sortOrder: 'asc' } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.feedback.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.toDto(item)),
        meta: paginationMeta(query.page, query.length, total),
      },
    };
  }

  private toDto(item: {
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    createdAt: Date;
    images: { id: string; url: string; sortOrder: number }[];
  }) {
    return {
      id: item.id,
      name: item.name,
      email: item.email,
      subject: item.subject,
      message: item.message,
      created_at: item.createdAt.toISOString(),
      images: item.images.map((image) => ({
        id: image.id,
        url: image.url,
        sort_order: image.sortOrder,
      })),
    };
  }
}
