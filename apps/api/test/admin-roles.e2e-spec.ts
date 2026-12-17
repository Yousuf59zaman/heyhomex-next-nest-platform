import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface RoleItem {
  id: string;
  role_name: string;
  status: 0 | 1;
}

interface PermissionRow {
  id: string;
  pid: 0 | string;
  node_name: string;
  view: string;
  add: string | null;
  edit: string | null;
  delete: string | null;
  viewp: string | null;
  addp: string | null;
  editp: string | null;
  deletep: string | null;
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin role and permission contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  let roleId = '';
  const stamp = Date.now();
  const roleName = `Browser access reviewer ${stamp}`;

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
    if (roleId) {
      await prisma.auditLog.deleteMany({
        where: { entityType: 'AdminRole', entityId: roleId },
      });
      await prisma.adminRole.deleteMany({ where: { id: roleId } });
    }
    await app.close();
  });

  it('enforces admin access and source-shaped role validation', async () => {
    await request(server)
      .post('/api/admin/roles/all')
      .set(citizenBearer)
      .send({ paginate: true, page: 1, length: 10 })
      .expect(403);

    await request(server)
      .post('/api/admin/roles')
      .set(adminBearer)
      .send({ role_name: '   ', status: 1 })
      .expect(400);

    const assigned = await request(server)
      .post('/api/admin/roles/all')
      .set(adminBearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: 'Administrator',
        status: '',
        trashed: '',
      })
      .expect(201);
    const administrator = json<{ data: { data: RoleItem[] } }>(assigned.text)
      .data.data[0];
    expect(administrator.role_name).toBe('Administrator');
    await request(server)
      .delete(`/api/admin/roles/${administrator.id}`)
      .set(adminBearer)
      .expect(409);
  });

  it('creates, searches, reads, and updates a role', async () => {
    const created = await request(server)
      .post('/api/admin/roles')
      .set(adminBearer)
      .send({ role_name: roleName, status: 1 })
      .expect(201);
    const createdRole = json<{ data: RoleItem }>(created.text).data;
    roleId = createdRole.id;
    expect(createdRole).toMatchObject({ role_name: roleName, status: 1 });

    await request(server)
      .post('/api/admin/roles')
      .set(adminBearer)
      .send({ role_name: roleName.toUpperCase(), status: 1 })
      .expect(409);

    const listed = await request(server)
      .post('/api/admin/roles/all')
      .set(adminBearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: `reviewer ${stamp}`,
        status: 1,
        trashed: '',
      })
      .expect(201);
    const listData = json<{
      data: {
        data: RoleItem[];
        meta: { total: number };
        permissions: { add: boolean; edit: boolean; delete: boolean };
      };
    }>(listed.text).data;
    expect(listData.data).toHaveLength(1);
    expect(listData.meta.total).toBe(1);
    expect(listData.permissions).toEqual({
      add: true,
      edit: true,
      delete: true,
    });

    const shown = await request(server)
      .get(`/api/admin/roles/${roleId}`)
      .set(adminBearer)
      .expect(200);
    expect(json<{ data: RoleItem }>(shown.text).data.role_name).toBe(roleName);

    const updatedName = `${roleName} updated`;
    const updated = await request(server)
      .put(`/api/admin/roles/${roleId}`)
      .set(adminBearer)
      .send({ role_name: updatedName, status: 0 })
      .expect(200);
    expect(json<{ data: RoleItem }>(updated.text).data).toMatchObject({
      role_name: updatedName,
      status: 0,
    });
  });

  it('persists the permission matrix and supports trash restoration', async () => {
    const shown = await request(server)
      .post(`/api/admin/role-permissions/show/${roleId}`)
      .set(adminBearer)
      .expect(201);
    const rows = json<{ data: PermissionRow[] }>(shown.text).data;
    expect(rows.length).toBeGreaterThan(30);
    expect(rows.find((row) => row.id === 'user-management')?.pid).toBe(0);
    const users = rows.find((row) => row.id === 'users');
    expect(users?.pid).toBe('user-management');
    expect(users?.add).toBe('admin.users.add');

    const updatedRows = rows.map((row) => ({
      ...row,
      viewp: row.id === 'dashboard' || row.id === 'users' ? row.view : null,
      addp: row.id === 'users' ? row.add : null,
      editp: null,
      deletep: null,
    }));
    await request(server)
      .post(`/api/admin/role-permissions/permission-update/${roleId}`)
      .set(adminBearer)
      .send(updatedRows)
      .expect(201);

    const persisted = await request(server)
      .post(`/api/admin/role-permissions/show/${roleId}`)
      .set(adminBearer)
      .expect(201);
    const persistedRows = json<{ data: PermissionRow[] }>(persisted.text).data;
    expect(persistedRows.find((row) => row.id === 'dashboard')?.viewp).toBe(
      'admin.dashboard.view',
    );
    expect(persistedRows.find((row) => row.id === 'users')).toMatchObject({
      viewp: 'admin.users.view',
      addp: 'admin.users.add',
      editp: null,
      deletep: null,
    });

    await request(server)
      .post(`/api/admin/role-permissions/permission-update/${roleId}`)
      .set(adminBearer)
      .send([{ ...rows[0], id: 'unknown-node' }])
      .expect(400);

    await request(server)
      .delete(`/api/admin/roles/${roleId}`)
      .set(adminBearer)
      .expect(200);
    await request(server)
      .get(`/api/admin/roles/${roleId}`)
      .set(adminBearer)
      .expect(404);

    const trash = await request(server)
      .post('/api/admin/roles/all')
      .set(adminBearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: `reviewer ${stamp}`,
        status: '',
        trashed: 'only',
      })
      .expect(201);
    expect(
      json<{ data: { data: RoleItem[] } }>(trash.text).data.data,
    ).toHaveLength(1);

    const restored = await request(server)
      .post(`/api/admin/roles/restore/${roleId}`)
      .set(adminBearer)
      .expect(201);
    expect(json<{ data: RoleItem }>(restored.text).data.status).toBe(1);
  });
});
