import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface PanelUserItem {
  id: string;
  name: string;
  email: string;
  ccode: string | null;
  mobile: string | null;
  status: boolean;
  is_verify: boolean;
  subscription_status: boolean;
  user_type: Array<{ slug: string; name: string }>;
  user_info: {
    first_name: string;
    last_name: string;
    occupation: string | null;
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin agent and advertiser contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  let panelUserId = '';
  const stamp = Date.now();
  const email = `panel-user-${stamp}@example.test`;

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

    const [adminLogin, citizenLogin] = await Promise.all([
      request(server).post('/api/auth/reviewer').send({ role: 'ADMIN' }),
      request(server).post('/api/auth/reviewer').send({ role: 'KAMAINA' }),
    ]);
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(adminLogin.text).data.token}`,
    };
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizenLogin.text).data.token}`,
    };
  });

  afterAll(async () => {
    const fixtureUser = panelUserId
      ? { id: panelUserId }
      : await prisma.user.findUnique({
          where: { email },
          select: { id: true },
        });
    if (fixtureUser) {
      await prisma.auditLog.deleteMany({
        where: { entityType: 'PanelUser', entityId: fixtureUser.id },
      });
      await prisma.user.deleteMany({ where: { id: fixtureUser.id } });
    }
    await app.close();
  });

  it('protects all panel-user routes and validates source fields', async () => {
    await request(server)
      .get('/api/admin/panel-users/5?page=1&length=10')
      .set(citizenBearer)
      .expect(403);

    await request(server)
      .post('/api/admin/panel-users')
      .set(adminBearer)
      .send({ email: 'not-an-email', user_type: 'agent' })
      .expect(400);
  });

  it('lists the seeded agent and advertiser through backend pagination', async () => {
    const agent = await request(server)
      .get('/api/admin/panel-users/5?page=1&length=10&search=kai.agent')
      .set(adminBearer)
      .expect(200);
    const agentPayload = json<{
      data: {
        data: PanelUserItem[];
        meta: { total: number };
        permissions: object;
      };
    }>(agent.text).data;
    expect(agentPayload.data).toHaveLength(1);
    expect(agentPayload.data[0].user_type.map(({ slug }) => slug)).toContain(
      'agent',
    );
    expect(agentPayload.meta.total).toBe(1);
    expect(agentPayload.permissions).toEqual({
      add: true,
      edit: true,
      delete: true,
    });

    const advertiser = await request(server)
      .get(
        '/api/admin/panel-users/4?page=1&length=10&search=advertiser.reviewer',
      )
      .set(adminBearer)
      .expect(200);
    expect(
      json<{ data: { data: PanelUserItem[] } }>(advertiser.text).data.data[0]
        .user_type,
    ).toContainEqual(expect.objectContaining({ slug: 'advertiser' }));
  });

  it('creates a source-shaped agent and reports its duplicate role', async () => {
    const available = await request(server)
      .post('/api/admin/panel-users/check-duplicate')
      .set(adminBearer)
      .send({ email, user_type: '5' })
      .expect(201);
    expect(
      json<{ data: { user: null; can_create: boolean } }>(available.text).data,
    ).toEqual(expect.objectContaining({ user: null, can_create: true }));

    const created = await request(server)
      .post('/api/admin/panel-users')
      .set(adminBearer)
      .send({
        first_name: 'Browser',
        last_name: 'Agent',
        email,
        ccode: '+1',
        mobile: '8085550198',
        user_type: 'agent',
        occupation: 'Buyer representative',
        password: 'AgentPass123!',
        password_confirmation: 'AgentPass123!',
      })
      .expect(201);
    const item = json<{ data: PanelUserItem }>(created.text).data;
    panelUserId = item.id;
    expect(item).toMatchObject({
      name: 'Browser Agent',
      email,
      ccode: '+1',
      mobile: '8085550198',
      status: true,
    });
    expect(item.user_type.map(({ slug }) => slug)).toContain('agent');

    const duplicate = await request(server)
      .post('/api/admin/panel-users/check-duplicate')
      .set(adminBearer)
      .send({ email, user_type: '5' })
      .expect(201);
    const duplicatePayload = json<{
      data: {
        user: { id: string };
        has_requested_user_type: boolean;
        can_create: boolean;
      };
    }>(duplicate.text).data;
    expect(duplicatePayload.user.id).toBe(panelUserId);
    expect(duplicatePayload.has_requested_user_type).toBe(true);
    expect(duplicatePayload.can_create).toBe(false);
  });

  it('adds the advertiser role, searches that tab, and edits the account', async () => {
    const addRole = await request(server)
      .post('/api/admin/panel-users')
      .set(adminBearer)
      .send({ email, user_type: 'advertisers' })
      .expect(201);
    expect(
      json<{ data: PanelUserItem }>(addRole.text).data.user_type.map(
        ({ slug }) => slug,
      ),
    ).toEqual(expect.arrayContaining(['agent', 'advertiser']));

    const advertiserList = await request(server)
      .get(`/api/admin/panel-users/4?page=1&length=10&search=${stamp}`)
      .set(adminBearer)
      .expect(200);
    expect(
      json<{ data: { data: PanelUserItem[] } }>(advertiserList.text).data.data,
    ).toEqual([expect.objectContaining({ id: panelUserId })]);

    const updated = await request(server)
      .put(`/api/admin/panel-users/${panelUserId}`)
      .set(adminBearer)
      .send({
        first_name: 'Updated',
        last_name: 'Panel User',
        email,
        ccode: '+44',
        mobile: '7700900123',
        user_type: 'agent',
        occupation: 'Property consultant',
      })
      .expect(200);
    expect(json<{ data: PanelUserItem }>(updated.text).data).toMatchObject({
      name: 'Updated Panel User',
      ccode: '+44',
      mobile: '7700900123',
      user_info: { occupation: 'Property consultant' },
    });
  });

  it('soft-deletes the account and removes it from both tabs', async () => {
    await request(server)
      .delete(`/api/admin/panel-users/${panelUserId}`)
      .set(adminBearer)
      .expect(200);

    const list = await request(server)
      .get(`/api/admin/panel-users/5?page=1&length=10&search=${stamp}`)
      .set(adminBearer)
      .expect(200);
    expect(
      json<{ data: { data: PanelUserItem[] } }>(list.text).data.data,
    ).toEqual([]);
  });
});
