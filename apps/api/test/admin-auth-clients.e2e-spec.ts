import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { compare } from 'bcryptjs';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: {
    token: string;
    user: {
      current_user_type: { slug: string };
    };
  };
}

interface AuthClientItem {
  id: string;
  name: string;
  email: string;
  status: 0 | 1;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin CMS auth-client contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  let adminUserId = '';
  let clientId = '';
  const stamp = Date.now();
  const originalEmail = `cms-browser-${stamp}@example.com`;
  const updatedEmail = `cms-browser-${stamp}-updated@example.com`;
  const originalPassword = 'BrowserPass9';
  const updatedPassword = 'UpdatedPass9';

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
    adminUserId = await prisma.user
      .findUniqueOrThrow({
        where: { email: 'admin.reviewer@heyhomex.local' },
        select: { id: true },
      })
      .then(({ id }) => id);
  });

  afterAll(async () => {
    if (clientId) {
      await prisma.auditLog.deleteMany({
        where: { entityType: 'CmsAuthClient', entityId: clientId },
      });
      await prisma.userRole.deleteMany({ where: { userId: clientId } });
      await prisma.user.deleteMany({ where: { id: clientId } });
    }
    await app.close();
  });

  it('protects the source route and lists the reviewer CMS client without secrets', async () => {
    await request(server)
      .post('/api/admin/auth-client/all')
      .set(citizenBearer)
      .send({ paginate: true, page: 1, length: 10 })
      .expect(403);

    const listed = await request(server)
      .post('/api/admin/auth-client/all')
      .set(adminBearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: 'Taylor Content',
        status: 1,
        trashed: '',
      })
      .expect(201);
    const payload = json<{
      status: true;
      data: {
        data: AuthClientItem[];
        meta: { total: number };
        permissions: { add: boolean; edit: boolean; delete: boolean };
      };
    }>(listed.text);
    expect(payload.data.data).toEqual([
      expect.objectContaining({
        name: 'Taylor Content',
        email: 'cms.client@heyhomex.local',
        status: 1,
        deleted_at: null,
      }),
    ]);
    expect(payload.data.meta.total).toBe(1);
    expect(payload.data.permissions).toEqual({
      add: true,
      edit: true,
      delete: true,
    });
    expect(listed.text).not.toContain('passwordHash');
    expect(listed.text).not.toContain('Reviewer123!');
  });

  it('enforces source password confirmation and strength rules', async () => {
    await request(server)
      .post('/api/admin/auth-client')
      .set(adminBearer)
      .send({
        name: `Browser CMS ${stamp}`,
        email: originalEmail,
        password: 'weakpass',
        password_confirmation: 'weakpass',
      })
      .expect(400);

    await request(server)
      .post('/api/admin/auth-client')
      .set(adminBearer)
      .send({
        name: `Browser CMS ${stamp}`,
        email: originalEmail,
        password: originalPassword,
        password_confirmation: 'DifferentPass9',
      })
      .expect(400);
  });

  it('creates a login-capable CMS manager with a bcrypt hash and no secret response fields', async () => {
    const created = await request(server)
      .post('/api/admin/auth-client')
      .set(adminBearer)
      .send({
        name: `Browser CMS ${stamp}`,
        email: originalEmail,
        password: originalPassword,
        password_confirmation: originalPassword,
      })
      .expect(201);
    const client = json<{ status: true; data: AuthClientItem }>(
      created.text,
    ).data;
    clientId = client.id;
    expect(client).toMatchObject({
      name: `Browser CMS ${stamp}`,
      email: originalEmail,
      status: 1,
      deleted_at: null,
    });
    expect(created.text).not.toContain('password');

    const persisted = await prisma.user.findUniqueOrThrow({
      where: { id: clientId },
      include: { roles: true },
    });
    expect(persisted.passwordHash).not.toBe(originalPassword);
    expect(await compare(originalPassword, persisted.passwordHash)).toBe(true);
    expect(persisted.roles.map(({ role }) => role)).toEqual(['CMS_MANAGER']);

    await request(server)
      .post('/api/admin/auth-client')
      .set(adminBearer)
      .send({
        name: `Duplicate ${stamp}`,
        email: originalEmail.toUpperCase(),
        password: originalPassword,
        password_confirmation: originalPassword,
      })
      .expect(409);

    const login = await request(server)
      .post('/api/auth/login')
      .send({
        email: originalEmail,
        password: originalPassword,
        role: 'CMS_MANAGER',
      })
      .expect(201);
    const loginPayload = json<AuthResponse>(login.text);
    expect(loginPayload.data.user.current_user_type.slug).toBe('cms-manager');
    await request(server)
      .post('/api/admin/auth-client/all')
      .set({ Authorization: `Bearer ${loginPayload.data.token}` })
      .send({ paginate: true, page: 1, length: 10 })
      .expect(201);
  });

  it('updates identity and password while preserving source-shaped search', async () => {
    const updated = await request(server)
      .put(`/api/admin/auth-client/${clientId}`)
      .set(adminBearer)
      .send({
        name: `Updated CMS ${stamp}`,
        email: updatedEmail,
        password: updatedPassword,
        password_confirmation: updatedPassword,
      })
      .expect(200);
    expect(json<{ data: AuthClientItem }>(updated.text).data).toMatchObject({
      id: clientId,
      name: `Updated CMS ${stamp}`,
      email: updatedEmail,
      status: 1,
    });

    await request(server)
      .post('/api/auth/login')
      .send({
        email: originalEmail,
        password: originalPassword,
        role: 'CMS_MANAGER',
      })
      .expect(401);
    await request(server)
      .post('/api/auth/login')
      .send({
        email: updatedEmail,
        password: updatedPassword,
        role: 'CMS_MANAGER',
      })
      .expect(201);

    const listed = await request(server)
      .post('/api/admin/auth-client/all')
      .set(adminBearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: `Updated CMS ${stamp}`,
        status: 1,
      })
      .expect(201);
    expect(
      json<{ data: { data: AuthClientItem[] } }>(listed.text).data.data.map(
        ({ id }) => id,
      ),
    ).toEqual([clientId]);
  });

  it('blocks self-deletion and supports trash, login revocation, and restore', async () => {
    await request(server)
      .delete(`/api/admin/auth-client/${adminUserId}`)
      .set(adminBearer)
      .expect(409);

    await request(server)
      .delete(`/api/admin/auth-client/${clientId}`)
      .set(adminBearer)
      .expect(200);
    await request(server)
      .post('/api/auth/login')
      .send({
        email: updatedEmail,
        password: updatedPassword,
        role: 'CMS_MANAGER',
      })
      .expect(401);

    const trash = await request(server)
      .post('/api/admin/auth-client/all')
      .set(adminBearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: updatedEmail,
        trashed: 'only',
      })
      .expect(201);
    expect(
      json<{ data: { data: AuthClientItem[] } }>(trash.text).data.data,
    ).toEqual([expect.objectContaining({ id: clientId, status: 0 })]);

    const restored = await request(server)
      .post(`/api/admin/auth-client/restore/${clientId}`)
      .set(adminBearer)
      .expect(201);
    expect(json<{ data: AuthClientItem }>(restored.text).data).toMatchObject({
      id: clientId,
      status: 1,
      deleted_at: null,
    });
    await request(server)
      .post('/api/auth/login')
      .send({
        email: updatedEmail,
        password: updatedPassword,
        role: 'CMS_MANAGER',
      })
      .expect(201);
  });
});
