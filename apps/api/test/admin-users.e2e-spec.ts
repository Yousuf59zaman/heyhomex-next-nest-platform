import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface NamedReference {
  id: string;
  role_name?: string;
  gender_name?: string;
  religion_name?: string;
  en_short_name?: string;
}

interface UserItem {
  id: string;
  name: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  email: string;
  ccode: string;
  mobile: string;
  photo: string | null;
  is_verify: boolean;
  status: 0 | 1;
  user_role: { id: string; role_name: string } | null;
  user_type: Array<{ slug: string; name: string }>;
  deleted_at: string | null;
  user_info: {
    dob: string;
    religion_id: string | null;
    gender: string | null;
    occupation: string | null;
    nationality_id: string | null;
    vulnerability_info: string | null;
    pre_country: string | null;
    pre_srteet_address: string | null;
    pre_city: string | null;
    pre_provience: string | null;
    pre_zip: string | null;
    same_as_present_address: boolean;
    per_country: string | null;
    per_srteet_address: string | null;
    per_city: string | null;
    per_provience: string | null;
    per_zip: string | null;
    genderInfo: { id: string; gender_name: string } | null;
    religionInfo: { id: string; religion_name: string } | null;
    nationalityInfo: { id: string; nationality: string } | null;
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin user-management contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  let adminUserId = '';
  let userId = '';
  let roleId = '';
  let genderId = '';
  let religionId = '';
  let countryId = '';
  const stamp = Date.now();
  const email = `admin-user-${stamp}@example.com`;
  const mobile = String(stamp).slice(-10);

  const fullPayload = () => ({
    photo: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330',
    first_name: 'Amina',
    middle_name: 'Browser',
    last_name: `Reviewer ${stamp}`,
    email,
    ccode: '+880',
    mobile,
    password: 'Strong!Pass9',
    password_confirmation: 'Strong!Pass9',
    dob: '1994-04-05',
    role_id: roleId,
    user_types: ['CMS_MANAGER'],
    is_verify: true,
    status: true,
    religion_id: religionId,
    gender: genderId,
    occupation: 'Property operations specialist',
    nationality_id: countryId,
    vulnerability_info: 'Requires step-free meeting access.',
    pre_country: countryId,
    pre_srteet_address: '12 Lake View Road',
    pre_city: 'Dhaka',
    pre_provience: 'Dhaka',
    pre_zip: '1205',
    same_as_present_address: true,
  });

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
    expect(adminLogin.status).toBe(201);
    expect(citizenLogin.status).toBe(201);
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(adminLogin.text).data.token}`,
    };
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizenLogin.text).data.token}`,
    };

    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: 'admin.reviewer@heyhomex.local' },
      select: { id: true },
    });
    adminUserId = admin.id;

    const [roles, genders, religions, countries] = await Promise.all([
      request(server).post('/api/admin/roles/all').set(adminBearer).send({
        paginate: true,
        page: 1,
        length: 50,
        search: 'Administrator',
      }),
      request(server).post('/api/admin/genders/all').set(adminBearer).send({
        paginate: true,
        page: 1,
        length: 50,
      }),
      request(server).post('/api/admin/religions/all').set(adminBearer).send({
        paginate: true,
        page: 1,
        length: 50,
      }),
      request(server).post('/api/admin/countries/all').set(adminBearer).send({
        paginate: true,
        page: 1,
        length: 50,
      }),
    ]);
    for (const response of [roles, genders, religions, countries]) {
      expect(response.status).toBe(201);
    }
    roleId = json<{ data: { data: NamedReference[] } }>(
      roles.text,
    ).data.data.find(({ role_name }) => role_name === 'Administrator')!.id;
    genderId = json<{ data: { data: NamedReference[] } }>(genders.text).data
      .data[0].id;
    religionId = json<{ data: { data: NamedReference[] } }>(religions.text).data
      .data[0].id;
    countryId = json<{ data: { data: NamedReference[] } }>(countries.text).data
      .data[0].id;
  });

  afterAll(async () => {
    if (userId) {
      await prisma.auditLog.deleteMany({
        where: { entityType: 'User', entityId: userId },
      });
      await prisma.userRole.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }
    await app.close();
  });

  it('enforces admin access and source-shaped create validation', async () => {
    await request(server)
      .post('/api/admin/users/all')
      .set(citizenBearer)
      .send({ paginate: true, page: 1, length: 10 })
      .expect(403);

    const summary = await request(server)
      .get('/api/admin/users-summery')
      .set(adminBearer)
      .expect(200);
    const summaryData = json<{ data: Record<string, number> }>(
      summary.text,
    ).data;
    expect(typeof summaryData.total_users).toBe('number');
    expect(typeof summaryData.total_verified_users).toBe('number');
    expect(typeof summaryData.total_active_users).toBe('number');
    expect(typeof summaryData.total_users_with_user_types).toBe('number');

    await request(server)
      .post('/api/admin/users')
      .set(adminBearer)
      .send({ first_name: 'Missing fields' })
      .expect(400);

    await request(server)
      .post('/api/admin/users')
      .set(adminBearer)
      .send({
        ...fullPayload(),
        password_confirmation: 'Different!Pass9',
      })
      .expect(400);

    await request(server)
      .post('/api/admin/users')
      .set(adminBearer)
      .send({
        ...fullPayload(),
        pre_city: undefined,
      })
      .expect(400);
  });

  it('creates, lists, searches, and reads a source-shaped user', async () => {
    const created = await request(server)
      .post('/api/admin/users')
      .set(adminBearer)
      .send(fullPayload())
      .expect(201);
    const user = json<{ data: UserItem }>(created.text).data;
    userId = user.id;
    expect(user).toMatchObject({
      first_name: 'Amina',
      middle_name: 'Browser',
      last_name: `Reviewer ${stamp}`,
      email,
      ccode: '+880',
      mobile,
      is_verify: true,
      status: 1,
      user_role: { id: roleId, role_name: 'Administrator' },
    });
    expect(user.user_type.map(({ slug }) => slug)).toEqual(
      expect.arrayContaining(['admin', 'cms_manager']),
    );
    expect(user.user_info).toMatchObject({
      religion_id: religionId,
      gender: genderId,
      occupation: 'Property operations specialist',
      nationality_id: countryId,
      vulnerability_info: 'Requires step-free meeting access.',
      pre_country: countryId,
      pre_srteet_address: '12 Lake View Road',
      pre_city: 'Dhaka',
      pre_provience: 'Dhaka',
      pre_zip: '1205',
      same_as_present_address: true,
      per_country: countryId,
      per_srteet_address: '12 Lake View Road',
      per_city: 'Dhaka',
      per_provience: 'Dhaka',
      per_zip: '1205',
    });

    await request(server)
      .post('/api/admin/users')
      .set(adminBearer)
      .send({ ...fullPayload(), email: email.toUpperCase() })
      .expect(409);

    const listed = await request(server)
      .post('/api/admin/users/all')
      .set(adminBearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: `Reviewer ${stamp}`,
        status: 1,
        role: 'CMS_MANAGER',
        trashed: '',
      })
      .expect(201);
    const list = json<{
      data: {
        data: UserItem[];
        meta: { total: number };
        permissions: { add: boolean; edit: boolean; delete: boolean };
      };
    }>(listed.text).data;
    expect(list.data).toHaveLength(1);
    expect(list.data[0].id).toBe(userId);
    expect(list.meta.total).toBe(1);
    expect(list.permissions).toEqual({ add: true, edit: true, delete: true });

    const shown = await request(server)
      .get(`/api/admin/users/${userId}`)
      .set(adminBearer)
      .expect(200);
    expect(
      json<{ data: UserItem }>(shown.text).data.user_info.genderInfo?.id,
    ).toBe(genderId);
  });

  it('supports status compatibility, full edits, trash, and restore', async () => {
    const suspended = await request(server)
      .put(`/api/admin/users/${userId}`)
      .set(adminBearer)
      .send({ status: false })
      .expect(200);
    expect(json<{ data: UserItem }>(suspended.text).data.status).toBe(0);

    const updated = await request(server)
      .put(`/api/admin/users/${userId}`)
      .set(adminBearer)
      .send({
        first_name: 'Amina Updated',
        occupation: 'Senior property operations specialist',
        status: true,
        is_verify: false,
      })
      .expect(200);
    expect(json<{ data: UserItem }>(updated.text).data).toMatchObject({
      first_name: 'Amina Updated',
      is_verify: false,
      status: 1,
    });

    await request(server)
      .delete(`/api/admin/users/${adminUserId}`)
      .set(adminBearer)
      .expect(409);
    await request(server)
      .delete(`/api/admin/users/${userId}`)
      .set(adminBearer)
      .expect(200);
    await request(server)
      .get(`/api/admin/users/${userId}`)
      .set(adminBearer)
      .expect(404);

    const trash = await request(server)
      .post('/api/admin/users/all')
      .set(adminBearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: email,
        trashed: 'only',
      })
      .expect(201);
    expect(
      json<{ data: { data: UserItem[] } }>(trash.text).data.data.map(
        ({ id }) => id,
      ),
    ).toEqual([userId]);

    const restored = await request(server)
      .post(`/api/admin/users/restore/${userId}`)
      .set(adminBearer)
      .expect(201);
    expect(json<{ data: UserItem }>(restored.text).data).toMatchObject({
      id: userId,
      status: 1,
      deleted_at: null,
    });
  });
});
