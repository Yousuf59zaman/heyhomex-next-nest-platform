import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AdminMenuItem, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AdminMenuMutationDto,
  MenuOrderNodeDto,
  MenuStatusDto,
} from './dto/menu-builder.dto';

type OrderedMenu = { id: string; parentId: string | null; serials: number };
export type AdminMenuTreeItem = {
  id: string;
  node_name: string;
  route_name: string | null;
  route_location: string | null;
  pid: string | number;
  icon: string;
  serials: number;
  status: number;
  created_at: Date;
  updated_at: Date;
  menus: AdminMenuTreeItem[];
};

@Injectable()
export class AdminMenuItemsService {
  constructor(private readonly prisma: PrismaService) {}

  async tree() {
    const items = await this.prisma.adminMenuItem.findMany({
      orderBy: [{ parentId: 'asc' }, { serials: 'asc' }, { createdAt: 'asc' }],
    });
    return { status: true, data: { data: this.buildTree(items) } };
  }

  async create(userId: string, dto: AdminMenuMutationDto) {
    const parentId = dto.pid || null;
    if (parentId) await this.ensureItem(parentId);
    const serials =
      dto.serials ?? (await this.nextSerial({ parentId: parentId ?? null }));
    const item = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.adminMenuItem.create({
        data: this.input(dto, parentId, serials),
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'create',
          entityType: 'AdminMenuItem',
          entityId: created.id,
        },
      });
      return created;
    });
    return { status: true, data: { ...this.dto(item), menus: [] } };
  }

  async update(userId: string, id: string, dto: AdminMenuMutationDto) {
    const current = await this.ensureItem(id);
    const parentId = dto.pid === undefined ? current.parentId : dto.pid || null;
    if (parentId) {
      await this.ensureItem(parentId);
      await this.ensureNoCycle(id, parentId);
    }
    const item = await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.adminMenuItem.update({
        where: { id },
        data: this.input(dto, parentId, dto.serials ?? current.serials),
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'update',
          entityType: 'AdminMenuItem',
          entityId: id,
        },
      });
      return updated;
    });
    return { status: true, data: this.dto(item) };
  }

  async updateTree(userId: string, nodes: MenuOrderNodeDto[]) {
    const flattened = this.flatten(nodes);
    const existing = await this.prisma.adminMenuItem.findMany({
      select: { id: true },
    });
    this.ensureExactTree(
      flattened,
      existing.map(({ id }) => id),
    );
    await this.prisma.$transaction(async (transaction) => {
      for (const item of flattened) {
        await transaction.adminMenuItem.update({
          where: { id: item.id },
          data: { parentId: item.parentId, serials: item.serials },
        });
      }
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'reorder',
          entityType: 'AdminMenuTree',
          entityId: 'admin-menu-tree',
          metadata: { items: flattened.length },
        },
      });
    });
    return { status: true, message: 'Admin menu order saved' };
  }

  async setStatus(userId: string, dto: MenuStatusDto) {
    await this.ensureItem(dto.id);
    const item = await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.adminMenuItem.update({
        where: { id: dto.id },
        data: { active: dto.status },
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: dto.status ? 'restore' : 'delete',
          entityType: 'AdminMenuItem',
          entityId: dto.id,
        },
      });
      return updated;
    });
    return {
      status: true,
      message: `Menu item ${dto.status ? 'restored' : 'deactivated'}`,
      data: this.dto(item),
    };
  }

  private input(
    dto: AdminMenuMutationDto,
    parentId: string | null,
    serials: number,
  ): Prisma.AdminMenuItemUncheckedCreateInput {
    return {
      nodeName: dto.node_name.trim(),
      routeName: dto.route_name?.trim() || null,
      routeLocation: dto.route_location?.trim() || null,
      parentId,
      icon: dto.icon?.trim() || 'fas fa-upload',
      serials,
      active: dto.status ?? false,
    };
  }

  private buildTree(
    items: AdminMenuItem[],
    parentId: string | null = null,
  ): AdminMenuTreeItem[] {
    return items
      .filter((item) => item.parentId === parentId)
      .map((item) => ({
        ...this.dto(item),
        menus: this.buildTree(items, item.id),
      }));
  }

  private dto(item: AdminMenuItem) {
    return {
      id: item.id,
      node_name: item.nodeName,
      route_name: item.routeName,
      route_location: item.routeLocation,
      pid: item.parentId ?? 0,
      icon: item.icon,
      serials: item.serials,
      status: item.active ? 1 : 0,
      created_at: item.createdAt,
      updated_at: item.updatedAt,
    };
  }

  private flatten(
    nodes: MenuOrderNodeDto[],
    parentId: string | null = null,
    result: OrderedMenu[] = [],
    seen = new Set<string>(),
  ) {
    nodes.forEach((node, serials) => {
      if (seen.has(node.id)) {
        throw new BadRequestException('Menu tree contains a duplicate item');
      }
      seen.add(node.id);
      result.push({ id: node.id, parentId, serials });
      this.flatten(node.children ?? [], node.id, result, seen);
    });
    return result;
  }

  private ensureExactTree(flattened: OrderedMenu[], existingIds: string[]) {
    const submitted = new Set(flattened.map(({ id }) => id));
    if (
      submitted.size !== existingIds.length ||
      existingIds.some((id) => !submitted.has(id))
    ) {
      throw new BadRequestException(
        'Submit the complete menu tree without missing or unknown items',
      );
    }
  }

  private async nextSerial(where: Prisma.AdminMenuItemWhereInput) {
    const item = await this.prisma.adminMenuItem.findFirst({
      where,
      orderBy: { serials: 'desc' },
      select: { serials: true },
    });
    return (item?.serials ?? -1) + 1;
  }

  private async ensureItem(id: string) {
    const item = await this.prisma.adminMenuItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Admin menu item not found');
    return item;
  }

  private async ensureNoCycle(id: string, parentId: string) {
    const visited = new Set<string>();
    let cursor: string | null = parentId;
    while (cursor) {
      if (cursor === id || visited.has(cursor)) {
        throw new BadRequestException('Menu parent would create a cycle');
      }
      visited.add(cursor);
      const parent: { parentId: string | null } | null =
        await this.prisma.adminMenuItem.findUnique({
          where: { id: cursor },
          select: { parentId: true },
        });
      cursor = parent?.parentId ?? null;
    }
  }
}
