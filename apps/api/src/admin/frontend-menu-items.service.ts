import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { FrontendMenuItem, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  FrontendMenuMutationDto,
  MenuOrderNodeDto,
  MenuStatusDto,
} from './dto/menu-builder.dto';

type OrderedMenu = { id: string; parentId: string | null; serials: number };
export type FrontendMenuTreeItem = {
  id: string;
  position_id: string;
  menu_name: string;
  path: string;
  external_url: string | null;
  sgv_icon: string | null;
  linktype: string;
  icon: string;
  img: string | null;
  pid: string | number;
  serials: number;
  status: number;
  created_at: Date;
  updated_at: Date;
  child: FrontendMenuTreeItem[];
};

@Injectable()
export class FrontendMenuItemsService {
  constructor(private readonly prisma: PrismaService) {}

  async tree(positionId: string) {
    await this.ensurePosition(positionId);
    const items = await this.prisma.frontendMenuItem.findMany({
      where: { positionId },
      orderBy: [{ parentId: 'asc' }, { serials: 'asc' }, { createdAt: 'asc' }],
    });
    return { status: true, data: { data: this.buildTree(items) } };
  }

  async create(userId: string, dto: FrontendMenuMutationDto) {
    await this.ensurePosition(dto.position_id);
    const parentId = dto.pid || null;
    if (parentId) await this.ensureItem(parentId, dto.position_id);
    this.validateLink(dto);
    const serials =
      dto.serials ??
      (await this.nextSerial({
        positionId: dto.position_id,
        parentId: parentId ?? null,
      }));
    const item = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.frontendMenuItem.create({
        data: this.input(dto, parentId, serials),
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'create',
          entityType: 'FrontendMenuItem',
          entityId: created.id,
          metadata: { positionId: dto.position_id },
        },
      });
      return created;
    });
    return { status: true, data: { ...this.dto(item), child: [] } };
  }

  async update(userId: string, id: string, dto: FrontendMenuMutationDto) {
    const current = await this.ensureItem(id);
    await this.ensurePosition(dto.position_id);
    const parentId = dto.pid === undefined ? current.parentId : dto.pid || null;
    if (parentId) {
      await this.ensureItem(parentId, dto.position_id);
      await this.ensureNoCycle(id, parentId);
    }
    this.validateLink(dto);
    const item = await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.frontendMenuItem.update({
        where: { id },
        data: this.input(dto, parentId, dto.serials ?? current.serials),
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'update',
          entityType: 'FrontendMenuItem',
          entityId: id,
          metadata: { positionId: dto.position_id },
        },
      });
      return updated;
    });
    return { status: true, data: this.dto(item) };
  }

  async updateTree(
    userId: string,
    positionId: string,
    nodes: MenuOrderNodeDto[],
  ) {
    await this.ensurePosition(positionId);
    const flattened = this.flatten(nodes);
    const existing = await this.prisma.frontendMenuItem.findMany({
      where: { positionId },
      select: { id: true },
    });
    this.ensureExactTree(
      flattened,
      existing.map(({ id }) => id),
    );
    await this.prisma.$transaction(async (transaction) => {
      for (const item of flattened) {
        await transaction.frontendMenuItem.update({
          where: { id: item.id },
          data: { parentId: item.parentId, serials: item.serials },
        });
      }
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'reorder',
          entityType: 'FrontendMenuTree',
          entityId: positionId,
          metadata: { items: flattened.length },
        },
      });
    });
    return { status: true, message: 'Frontend menu order saved' };
  }

  async setStatus(userId: string, dto: MenuStatusDto) {
    await this.ensureItem(dto.id);
    const item = await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.frontendMenuItem.update({
        where: { id: dto.id },
        data: { active: dto.status },
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: dto.status ? 'restore' : 'delete',
          entityType: 'FrontendMenuItem',
          entityId: dto.id,
        },
      });
      return updated;
    });
    return {
      status: true,
      message: `Frontend menu item ${dto.status ? 'restored' : 'deactivated'}`,
      data: this.dto(item),
    };
  }

  private input(
    dto: FrontendMenuMutationDto,
    parentId: string | null,
    serials: number,
  ): Prisma.FrontendMenuItemUncheckedCreateInput {
    return {
      positionId: dto.position_id,
      menuName: dto.menu_name.trim(),
      path: dto.path.trim(),
      externalUrl: dto.external_url?.trim() || null,
      svgIcon: dto.sgv_icon.trim(),
      linkType: dto.linktype,
      icon: dto.icon?.trim() || 'fas fa-upload',
      image: dto.img?.trim() || null,
      parentId,
      serials,
      active: dto.status ?? false,
    };
  }

  private validateLink(dto: FrontendMenuMutationDto) {
    if (dto.linktype === 'external' && !dto.external_url?.trim()) {
      throw new BadRequestException(
        'External URL is required for external links',
      );
    }
    if (dto.linktype === 'external') {
      try {
        new URL(dto.external_url!);
      } catch {
        throw new BadRequestException('External URL must be a valid URL');
      }
    }
    if (dto.linktype === 'internal' && !dto.path.trim().startsWith('/')) {
      throw new BadRequestException('Internal menu paths must start with /');
    }
  }

  private buildTree(
    items: FrontendMenuItem[],
    parentId: string | null = null,
  ): FrontendMenuTreeItem[] {
    return items
      .filter((item) => item.parentId === parentId)
      .map((item) => ({
        ...this.dto(item),
        child: this.buildTree(items, item.id),
      }));
  }

  private dto(item: FrontendMenuItem) {
    return {
      id: item.id,
      position_id: item.positionId,
      menu_name: item.menuName,
      path: item.path,
      external_url: item.externalUrl,
      sgv_icon: item.svgIcon,
      linktype: item.linkType,
      icon: item.icon,
      img: item.image,
      pid: item.parentId ?? 0,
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

  private async nextSerial(where: Prisma.FrontendMenuItemWhereInput) {
    const item = await this.prisma.frontendMenuItem.findFirst({
      where,
      orderBy: { serials: 'desc' },
      select: { serials: true },
    });
    return (item?.serials ?? -1) + 1;
  }

  private async ensurePosition(id: string) {
    const item = await this.prisma.frontendMenuPosition.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Frontend menu position not found');
    return item;
  }

  private async ensureItem(id: string, positionId?: string) {
    const item = await this.prisma.frontendMenuItem.findFirst({
      where: { id, ...(positionId && { positionId }) },
    });
    if (!item) throw new NotFoundException('Frontend menu item not found');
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
        await this.prisma.frontendMenuItem.findUnique({
          where: { id: cursor },
          select: { parentId: true },
        });
      cursor = parent?.parentId ?? null;
    }
  }
}
