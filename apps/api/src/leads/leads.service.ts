import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LeadStatus, Prisma } from '@prisma/client';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateLeadDto } from './dto/create-lead.dto';
import type { ListLeadsQueryDto } from './dto/list-leads-query.dto';
import type { UpdateLeadDto } from './dto/update-lead.dto';

@Injectable()
export class LeadsService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard(agentId: string) {
    const statuses = await this.prisma.lead.groupBy({
      by: ['status'],
      where: { agentId },
      orderBy: { status: 'asc' },
      _count: { _all: true },
    });
    const recent = await this.prisma.lead.findMany({
      where: { agentId },
      include: { requester: true, property: true },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    const statusCount = Object.fromEntries(
      statuses.map(({ status, _count }) => [status, _count._all]),
    ) as Partial<Record<LeadStatus, number>>;
    const total = Object.values(statusCount).reduce(
      (sum, count) => sum + (count ?? 0),
      0,
    );
    return {
      status: true,
      data: {
        total_leads: total,
        new_leads: statusCount.NEW ?? 0,
        qualified_leads: statusCount.QUALIFIED ?? 0,
        scheduled_tours: statusCount.TOUR_SCHEDULED ?? 0,
        closed_won: statusCount.CLOSED_WON ?? 0,
        recent_leads: recent.map((lead) => this.dto(lead)),
      },
    };
  }

  async list(agentId: string, query: ListLeadsQueryDto) {
    const perPage = query.length ?? query.limit ?? query.per_page;
    const scheduledAt = this.calendarDateFilter(query);
    const where: Prisma.LeadWhereInput = {
      agentId,
      ...(query.status && { status: query.status }),
      ...((query.type === '2' || scheduledAt) && {
        scheduledAt: scheduledAt ?? { not: null },
      }),
      ...(query.search && {
        OR: [
          { subject: { contains: query.search, mode: 'insensitive' } },
          {
            requester: {
              firstName: { contains: query.search, mode: 'insensitive' },
            },
          },
          {
            requester: {
              lastName: { contains: query.search, mode: 'insensitive' },
            },
          },
        ],
      }),
    };
    const [leads, total] = await this.prisma.$transaction([
      this.prisma.lead.findMany({
        where,
        include: { requester: true, property: true },
        orderBy:
          query.type === '2' || scheduledAt
            ? [{ scheduledAt: 'asc' }, { createdAt: 'desc' }]
            : { createdAt: 'desc' },
        skip: (query.page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.lead.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: leads.map((lead) => this.dto(lead)),
        meta: paginationMeta(query.page, perPage, total),
      },
    };
  }

  async detail(agentId: string, id: string) {
    const lead = await this.prisma.lead.findFirst({
      where: { id, agentId },
      include: { requester: true, property: true },
    });
    if (!lead) throw new NotFoundException('Lead not found');
    return { status: true, data: this.dto(lead) };
  }

  async create(requesterId: string, dto: CreateLeadDto) {
    const agent = await this.prisma.user.findFirst({
      where: { id: dto.agent_id, roles: { some: { role: 'AGENT' } } },
    });
    if (!agent) throw new NotFoundException('Agent not found');
    if (dto.property_id) {
      const property = await this.prisma.property.findUnique({
        where: { id: dto.property_id },
      });
      if (!property) throw new NotFoundException('Property not found');
    }
    const lead = await this.prisma.lead.create({
      data: {
        requesterId,
        agentId: dto.agent_id,
        propertyId: dto.property_id,
        subject: dto.subject,
        message: dto.message,
        scheduledAt: dto.scheduled_at ? new Date(dto.scheduled_at) : null,
        source: 'web',
      },
      include: { requester: true, property: true },
    });
    await this.prisma.notification.create({
      data: {
        userId: dto.agent_id,
        type: 'LEAD',
        title: 'New property inquiry',
        message: dto.subject,
        link: `/agent/leads/${lead.id}`,
      },
    });
    return { status: true, data: this.dto(lead) };
  }

  async update(agentId: string, id: string, dto: UpdateLeadDto) {
    const existing = await this.prisma.lead.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Lead not found');
    if (existing.agentId !== agentId)
      throw new ForbiddenException('Lead is assigned to another agent');
    const scheduledAt = this.updatedSchedule(dto);
    const lead = await this.prisma.lead.update({
      where: { id },
      data: {
        status: dto.status,
        message: dto.message,
        scheduledAt,
        addToCalendar: dto.add_to_calendar,
        closedAt:
          dto.status === 'CLOSED_WON' || dto.status === 'CLOSED_LOST'
            ? new Date()
            : dto.status
              ? null
              : undefined,
      },
      include: { requester: true, property: true },
    });
    return { status: true, data: this.dto(lead) };
  }

  private dto(lead: {
    id: string;
    status: LeadStatus;
    subject: string;
    message: string | null;
    source: string | null;
    scheduledAt: Date | null;
    addToCalendar: boolean;
    googleEventId: string | null;
    createdAt: Date;
    requester: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      phone: string | null;
      avatarUrl: string | null;
    };
    property: {
      id: string;
      name: string;
      slug: string;
      address: string;
    } | null;
  }) {
    const statusName = this.legacyStatusName(lead.status);
    const iso = lead.scheduledAt?.toISOString() ?? null;
    return {
      id: lead.id,
      status: lead.status,
      subject: lead.subject,
      message: lead.message,
      source: lead.source,
      scheduled_at: lead.scheduledAt,
      date: iso?.slice(0, 10) ?? null,
      time: iso?.slice(11, 19) ?? null,
      add_to_calendar: lead.addToCalendar,
      google_event_id: lead.googleEventId,
      lead_status: {
        id: lead.status,
        name: statusName,
      },
      name: `${lead.requester.firstName} ${lead.requester.lastName}`,
      email: lead.requester.email,
      phone: lead.requester.phone,
      notes: lead.message,
      customer: {
        id: lead.requester.id,
        name: `${lead.requester.firstName} ${lead.requester.lastName}`,
        photo: lead.requester.avatarUrl,
      },
      created_at: lead.createdAt,
      requester: {
        id: lead.requester.id,
        name: `${lead.requester.firstName} ${lead.requester.lastName}`,
        email: lead.requester.email,
        phone: lead.requester.phone,
        photo: lead.requester.avatarUrl,
      },
      property: lead.property,
    };
  }

  private calendarDateFilter(query: ListLeadsQueryDto) {
    if (!query.start_date && !query.end_date && !query.current_date_time) {
      return undefined;
    }
    const filter: Prisma.DateTimeNullableFilter<'Lead'> = { not: null };
    if (query.current_date_time) {
      filter.gte = this.parseDateTime(query.current_date_time);
    }
    if (query.start_date) {
      filter.gte = new Date(`${query.start_date}T00:00:00.000Z`);
    }
    if (query.end_date) {
      filter.lte = new Date(`${query.end_date}T23:59:59.999Z`);
    }
    return filter;
  }

  private updatedSchedule(dto: UpdateLeadDto) {
    if (dto.scheduled_at) return new Date(dto.scheduled_at);
    if (dto.date || dto.time) {
      if (!dto.date || !dto.time) {
        throw new BadRequestException(
          'Both date and time are required to reschedule an appointment',
        );
      }
      return this.parseDateTime(`${dto.date}T${dto.time}`);
    }
    return undefined;
  }

  private parseDateTime(value: string) {
    const normalized = value.includes('T') ? value : value.replace(' ', 'T');
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('Appointment date and time are invalid');
    }
    return date;
  }

  private legacyStatusName(status: LeadStatus) {
    if (status === LeadStatus.NEW) return 'New';
    if (status === LeadStatus.TOUR_SCHEDULED) return 'Scheduled';
    if (status === LeadStatus.CLOSED_LOST || status === LeadStatus.CLOSED_WON) {
      return 'Closed';
    }
    return 'Active';
  }
}
