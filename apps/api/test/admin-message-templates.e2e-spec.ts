import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MessageTemplateType } from '@prisma/client';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface ItemResponse {
  data: { id: string; status: number } & Record<string, unknown>;
}

interface ListResponse {
  data: {
    data: Array<{ id: string; status: number } & Record<string, unknown>>;
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin message-template contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const stamp = `Message template ${Date.now()}`;
  const slugStamp = `message-template-${Date.now()}`;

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
    const admin = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'ADMIN' })
      .expect(201);
    const citizen = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'KAMAINA' })
      .expect(201);
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(admin.text).data.token}`,
    };
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizen.text).data.token}`,
    };
  });

  afterAll(async () => {
    const items = await prisma.messageTemplate.findMany({
      where: { name: { startsWith: stamp } },
      select: { id: true },
    });
    const ids = items.map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.messageTemplate.deleteMany({
        where: { id: { in: ids } },
      });
    }
    await app.close();
  });

  it('supports source-compatible email-template CRUD and recovery', async () => {
    const created = await request(server)
      .post('/api/admin/email-templates')
      .set(adminBearer)
      .send({
        name: `${stamp} email`,
        slug: `${slugStamp}-email`,
        email_subject: 'Welcome {{first_name}}',
        email_body: 'Your test workspace is ready.',
        status: 1,
      })
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      name: `${stamp} email`,
      slug: `${slugStamp}-email`,
      email_subject: 'Welcome {{first_name}}',
      email_body: 'Your test workspace is ready.',
      status: 1,
    });
    await request(server)
      .put(`/api/admin/email-templates/${item.id}`)
      .set(adminBearer)
      .send({
        name: `${stamp} email updated`,
        slug: `${slugStamp}-email-updated`,
        email_subject: 'Updated subject',
        email_body: 'Updated and searchable email body.',
        status: 0,
      })
      .expect(200);
    const listed = await request(server)
      .post('/api/admin/email-templates/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: 'Updated subject', status: 0 })
      .expect(201);
    expect(json<ListResponse>(listed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    await request(server)
      .delete(`/api/admin/email-templates/${item.id}`)
      .set(adminBearer)
      .expect(200);
    const trashed = await request(server)
      .post('/api/admin/email-templates/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: stamp, trashed: 'only' })
      .expect(201);
    expect(json<ListResponse>(trashed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    await request(server)
      .post(`/api/admin/email-templates/restore/${item.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('supports source-compatible SMS-template CRUD and recovery', async () => {
    const created = await request(server)
      .post('/api/admin/sms-templates')
      .set(adminBearer)
      .send({
        name: `${stamp} sms`,
        slug: `${slugStamp}-sms`,
        sms_body: 'Your tour starts at {{tour_time}}.',
        status: 1,
      })
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      name: `${stamp} sms`,
      slug: `${slugStamp}-sms`,
      sms_body: 'Your tour starts at {{tour_time}}.',
      status: 1,
    });
    await request(server)
      .put(`/api/admin/sms-templates/${item.id}`)
      .set(adminBearer)
      .send({
        name: `${stamp} sms updated`,
        slug: `${slugStamp}-sms-updated`,
        sms_body: 'Updated SMS body with {{tour_time}}.',
        status: 0,
      })
      .expect(200);
    const listed = await request(server)
      .post('/api/admin/sms-templates/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: 'Updated SMS', status: 0 })
      .expect(201);
    expect(json<ListResponse>(listed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    await request(server)
      .delete(`/api/admin/sms-templates/${item.id}`)
      .set(adminBearer)
      .expect(200);
    await request(server)
      .post(`/api/admin/sms-templates/restore/${item.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('rejects invalid and duplicate templates and citizen access', async () => {
    await request(server)
      .post('/api/admin/email-templates')
      .set(adminBearer)
      .send({
        name: `${stamp} invalid`,
        slug: 'Invalid Slug',
        email_subject: '',
        email_body: '',
        status: 1,
      })
      .expect(400);
    await request(server)
      .post('/api/admin/sms-templates')
      .set(adminBearer)
      .send({
        name: `${stamp} duplicate`,
        slug: 'tour-reminder',
        sms_body: 'Duplicate seed slug.',
        status: 1,
      })
      .expect(409);
    await request(server)
      .post('/api/admin/email-templates/all')
      .set(citizenBearer)
      .send({ page: 1, length: 10 })
      .expect(403);
    expect(
      await prisma.messageTemplate.count({
        where: { type: MessageTemplateType.EMAIL, name: { startsWith: stamp } },
      }),
    ).toBeGreaterThan(0);
  });
});
