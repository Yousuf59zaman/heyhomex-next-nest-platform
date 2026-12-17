import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

const json = <T>(text: string) => JSON.parse(text) as T;

interface AuthResponse {
  data: { token: string };
}

interface GroupResponse {
  data: {
    id: string;
    name: string;
    is_active: boolean;
    created_at: string;
  };
}

interface GroupListResponse {
  data: {
    data: GroupResponse['data'][];
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

describe('Admin question-group contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const stamp = `Question group ${Date.now()}`;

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
    const rows = await prisma.questionGroup.findMany({
      where: { name: { startsWith: stamp } },
      select: { id: true },
    });
    const ids = rows.map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.questionGroup.deleteMany({ where: { id: { in: ids } } });
    }
    await app.close();
  });

  it('supports source-compatible CRUD, filters, trash, and restore', async () => {
    const created = await request(server)
      .post('/api/admin/question-banks/group/store')
      .set(adminBearer)
      .send({ name: `${stamp} New`, is_active: true })
      .expect(201);
    const item = json<GroupResponse>(created.text).data;
    expect(item).toMatchObject({ name: `${stamp} New`, is_active: true });

    const listed = await request(server)
      .get('/api/admin/question-banks/group/list')
      .query({ page: 1, length: 5, search: stamp, status: 1, trashed: '' })
      .set(adminBearer)
      .expect(200);
    const list = json<GroupListResponse>(listed.text);
    expect(list.data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    expect(list.data.permissions).toEqual({
      add: true,
      edit: true,
      delete: true,
    });

    const updated = await request(server)
      .patch(`/api/admin/question-banks/group/${item.id}/update`)
      .set(adminBearer)
      .send({ name: `${stamp} Updated`, is_active: false })
      .expect(200);
    expect(json<GroupResponse>(updated.text).data).toMatchObject({
      name: `${stamp} Updated`,
      is_active: false,
    });

    await request(server)
      .delete(`/api/admin/question-banks/group/${item.id}/delete`)
      .set(adminBearer)
      .expect(200);
    const trashed = await request(server)
      .get('/api/admin/question-banks/group/list')
      .query({ page: 1, length: 10, search: stamp, trashed: 'only' })
      .set(adminBearer)
      .expect(200);
    expect(json<GroupListResponse>(trashed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    await request(server)
      .post(`/api/admin/question-banks/group/restore/${item.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('rejects invalid, duplicate, and citizen requests', async () => {
    await request(server)
      .post('/api/admin/question-banks/group/store')
      .set(adminBearer)
      .send({ name: '   ', is_active: true })
      .expect(400);
    await request(server)
      .post('/api/admin/question-banks/group/store')
      .set(adminBearer)
      .send({ name: 'Property Goals', is_active: true })
      .expect(409);
    await request(server)
      .get('/api/admin/question-banks/group/list')
      .set(citizenBearer)
      .expect(403);
  });
});
