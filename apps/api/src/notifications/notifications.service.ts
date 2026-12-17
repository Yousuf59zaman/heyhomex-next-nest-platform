import { Injectable, NotFoundException } from '@nestjs/common';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, page: number, perPage: number) {
    const where = { userId };
    const [notifications, total, unread] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return {
      status: true,
      data: {
        data: notifications.map((item) => this.dto(item)),
        meta: paginationMeta(page, perPage, total),
        unread_count: unread,
      },
    };
  }

  async detail(userId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!notification) throw new NotFoundException('Notification not found');
    return { status: true, data: this.dto(notification) };
  }

  async read(userId: string, id: string) {
    const result = await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { readAt: new Date() },
    });
    if (!result.count) throw new NotFoundException('Notification not found');
    return { status: true };
  }

  async readAll(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { status: true };
  }

  private dto(item: {
    id: string;
    type: string;
    title: string;
    message: string;
    link: string | null;
    readAt: Date | null;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      type: item.type,
      title: item.title,
      message: item.message,
      link: item.link,
      is_read: Boolean(item.readAt),
      read_at: item.readAt,
      created_at: item.createdAt,
    };
  }
}
