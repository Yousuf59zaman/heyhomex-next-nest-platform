import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface ItemResponse {
  data: {
    id: string;
    title: string;
    status: number;
    answers: Array<{ id: string; answer_text: string; sort_order: number }>;
  };
}

interface ListResponse {
  data: {
    data: ItemResponse['data'][];
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin panel-question contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const stamp = `Panel question ${Date.now()}`;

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
    const items = await prisma.profileQuestion.findMany({
      where: { title: { startsWith: stamp } },
      select: { id: true },
    });
    const ids = items.map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.profileQuestion.deleteMany({ where: { id: { in: ids } } });
    }
    await app.close();
  });

  it('persists ordered dynamic answers through create, search, update, and delete', async () => {
    const created = await request(server)
      .post('/api/admin/profile-questions/store')
      .set(adminBearer)
      .send({
        title: `${stamp} preference`,
        answers: ['Beachfront home', 'Mountain retreat'],
        status: 1,
      })
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      title: `${stamp} preference`,
      status: 1,
    });
    expect(item.answers.map(({ answer_text }) => answer_text)).toEqual([
      'Beachfront home',
      'Mountain retreat',
    ]);
    expect(item.answers.map(({ sort_order }) => sort_order)).toEqual([0, 1]);

    const searched = await request(server)
      .get('/api/admin/profile-questions/list')
      .query({ page: 1, length: 10, search: 'Beachfront home' })
      .set(adminBearer)
      .expect(200);
    expect(json<ListResponse>(searched.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );

    const updated = await request(server)
      .post(`/api/admin/profile-questions/${item.id}/update`)
      .set(adminBearer)
      .send({
        title: `${stamp} preference updated`,
        answers: ['Move now', 'Within six months', 'Just exploring'],
        status: 0,
      })
      .expect(201);
    const updatedItem = json<ItemResponse>(updated.text).data;
    expect(updatedItem.status).toBe(0);
    expect(updatedItem.answers.map(({ answer_text }) => answer_text)).toEqual([
      'Move now',
      'Within six months',
      'Just exploring',
    ]);
    expect(
      await prisma.profileQuestionAnswer.count({
        where: { questionId: item.id },
      }),
    ).toBe(3);

    await request(server)
      .delete(`/api/admin/profile-questions/${item.id}/delete`)
      .set(adminBearer)
      .expect(200);
    const hidden = await request(server)
      .get('/api/admin/profile-questions/list')
      .query({ page: 1, search: stamp })
      .set(adminBearer)
      .expect(200);
    expect(json<ListResponse>(hidden.text).data.data).toHaveLength(0);
  });

  it('rejects empty answers, malformed payloads, and citizen access', async () => {
    await request(server)
      .post('/api/admin/profile-questions/store')
      .set(adminBearer)
      .send({ title: `${stamp} blank`, answers: ['   '], status: 1 })
      .expect(400);
    await request(server)
      .post('/api/admin/profile-questions/store')
      .set(adminBearer)
      .send({ title: '', answers: [], status: 4 })
      .expect(400);
    await request(server)
      .get('/api/admin/profile-questions/list')
      .set(citizenBearer)
      .expect(403);
  });
});
