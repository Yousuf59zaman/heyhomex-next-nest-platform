import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { LeadStatus } from '@prisma/client';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

const json = <T>(text: string) => JSON.parse(text) as T;
const ymd = (date: Date) => date.toISOString().slice(0, 10);

describe('Agent calendar workflow contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let agentBearer: { Authorization: string };
  let advertiserBearer: { Authorization: string };
  let agentId: string;
  let requesterId: string;
  let propertyId: string;
  const createdLeadIds: string[] = [];

  beforeAll(async () => {
    const fixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = fixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
    server = app.getHttpServer() as Server;
    prisma = app.get(PrismaService);

    const agent = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'AGENT' })
      .expect(201);
    const advertiser = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'ADVERTISER' })
      .expect(201);
    agentBearer = {
      Authorization: `Bearer ${json<AuthResponse>(agent.text).data.token}`,
    };
    advertiserBearer = {
      Authorization: `Bearer ${json<AuthResponse>(advertiser.text).data.token}`,
    };

    const agentUser = await prisma.user.findUniqueOrThrow({
      where: { email: 'citizen.reviewer@heyhomex.local' },
      select: { id: true },
    });
    const requester = await prisma.user.findUniqueOrThrow({
      where: { email: 'advertiser.reviewer@heyhomex.local' },
      select: { id: true },
    });
    const property = await prisma.property.findFirstOrThrow({
      where: { agentId: agentUser.id },
      select: { id: true },
    });
    agentId = agentUser.id;
    requesterId = requester.id;
    propertyId = property.id;
  });

  afterAll(async () => {
    if (createdLeadIds.length) {
      await prisma.auditLog.deleteMany({
        where: { entityType: 'Lead', entityId: { in: createdLeadIds } },
      });
      await prisma.lead.deleteMany({ where: { id: { in: createdLeadIds } } });
    }
    await app.close();
  });

  const createAppointment = async () => {
    const scheduledAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    scheduledAt.setUTCMinutes(30, 0, 0);
    const lead = await prisma.lead.create({
      data: {
        agentId,
        requesterId,
        propertyId,
        subject: `QA calendar appointment ${Date.now()}`,
        message: 'Calendar lifecycle fixture',
        scheduledAt,
      },
    });
    createdLeadIds.push(lead.id);
    return lead;
  };

  it('lists, accepts, schedules, and reschedules an appointment', async () => {
    const lead = await createAppointment();
    const before = new Date(lead.scheduledAt!);
    before.setUTCDate(before.getUTCDate() - 1);
    const after = new Date(lead.scheduledAt!);
    after.setUTCDate(after.getUTCDate() + 1);

    const listed = await request(server)
      .get(
        `/api/agent/v1/leads/list?page=1&length=100&type=2&start_date=${ymd(before)}&end_date=${ymd(after)}`,
      )
      .set(agentBearer)
      .expect(200);
    const row = json<{
      data: {
        data: Array<{
          id: string;
          add_to_calendar: boolean;
          google_event_id: string | null;
          lead_status: { name: string };
        }>;
      };
    }>(listed.text).data.data.find((item) => item.id === lead.id);
    expect(row).toMatchObject({
      id: lead.id,
      add_to_calendar: false,
      google_event_id: null,
      lead_status: { name: 'New' },
    });

    await request(server)
      .post(`/api/agent/v1/leads/${lead.id}/update`)
      .set(agentBearer)
      .send({ status: LeadStatus.QUALIFIED, add_to_calendar: false })
      .expect(201);

    const rescheduled = new Date(lead.scheduledAt!.getTime() + 60 * 60 * 1000);
    await request(server)
      .post(`/api/agent/v1/leads/${lead.id}/update`)
      .set(agentBearer)
      .send({
        date: ymd(rescheduled),
        time: rescheduled.toISOString().slice(11, 19),
        status: LeadStatus.TOUR_SCHEDULED,
        add_to_calendar: true,
      })
      .expect(201);

    const persisted = await prisma.lead.findUniqueOrThrow({
      where: { id: lead.id },
    });
    expect(persisted).toMatchObject({
      status: LeadStatus.TOUR_SCHEDULED,
      addToCalendar: true,
      googleEventId: null,
    });
    expect(persisted.scheduledAt?.toISOString()).toBe(
      new Date(
        `${ymd(rescheduled)}T${rescheduled.toISOString().slice(11, 19)}`,
      ).toISOString(),
    );

    await request(server)
      .post(`/api/agent/v1/leads/${lead.id}/update`)
      .set(agentBearer)
      .send({ date: ymd(rescheduled) })
      .expect(400);
  });

  it('protects Google event operations and the Agent role boundary', async () => {
    const lead = await createAppointment();
    const start = lead.scheduledAt!;
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const payload = {
      title: 'QA appointment',
      description: 'No provider credentials should make this safe.',
      start: start.toISOString(),
      end: end.toISOString(),
      timezone: 'Pacific/Honolulu',
      lead_id: lead.id,
    };

    await request(server)
      .post('/api/agent/v1/calendar/add/event')
      .set(advertiserBearer)
      .send(payload)
      .expect(403);
    await request(server)
      .post('/api/agent/v1/calendar/add/event')
      .set(agentBearer)
      .send(payload)
      .expect(503);
    await request(server)
      .post('/api/agent/v1/calendar/add/event')
      .set(agentBearer)
      .send({ ...payload, end: start.toISOString() })
      .expect(400);
  });
});
