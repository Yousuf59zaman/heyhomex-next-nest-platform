import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface ComplianceItem {
  id: string;
  images: string;
  description: string;
  title: string;
  slug: string;
  status: 0 | 1;
  icon: string;
  color: string;
  totalPrice: number;
  details: Array<{
    id: string;
    title: string;
    details: string;
    price: number;
    status: 0 | 1;
  }>;
  deleted_at: string | null;
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin compliance contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  let complianceId = '';
  const stamp = Date.now();
  const slug = `browser-compliance-${stamp}`;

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
    if (complianceId) {
      await prisma.auditLog.deleteMany({
        where: { entityType: 'Compliance', entityId: complianceId },
      });
      await prisma.compliance.deleteMany({ where: { id: complianceId } });
    }
    await app.close();
  });

  it('protects the source route and validates the complete source form', async () => {
    await request(server)
      .post('/api/admin/compliances/all')
      .set(citizenBearer)
      .send({ page: 1, length: 10 })
      .expect(403);

    await request(server)
      .post('/api/admin/compliances')
      .set(adminBearer)
      .send({
        description: 'Missing the required image.',
        title: 'Invalid compliance',
        slug: `Invalid Slug ${stamp}`,
        status: 1,
        icon: 'fas fa-file-shield',
        color: 'purple',
        totalPrice: 0,
        details: [{ title: '', status: 1 }],
      })
      .expect(400);
  });

  it('lists the fictional seed with ordered source-shaped detail rows', async () => {
    const response = await request(server)
      .post('/api/admin/compliances/all')
      .set(adminBearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: 'Property Buyer Readiness',
        status: 1,
      })
      .expect(201);
    const payload = json<{
      data: {
        data: ComplianceItem[];
        meta: { total: number };
        permissions: { add: boolean; edit: boolean; delete: boolean };
      };
    }>(response.text).data;
    expect(payload.data).toHaveLength(1);
    expect(payload.data[0]).toMatchObject({
      slug: 'property-buyer-readiness-review',
      totalPrice: 349,
      status: 1,
      color: '7b61ff',
    });
    expect(payload.data[0].details.map(({ title }) => title)).toEqual([
      'Buyer document check',
      'Title and disclosure review',
    ]);
    expect(payload.meta.total).toBe(1);
    expect(payload.permissions).toEqual({
      add: true,
      edit: true,
      delete: true,
    });
  });

  it('creates, searches nested details, and rejects a duplicate slug', async () => {
    const created = await request(server)
      .post('/api/admin/compliances')
      .set(adminBearer)
      .send({
        images: '/images/home/neighborhood1.jpg',
        description: 'A complete Browser compliance workflow fixture.',
        title: `Browser Closing Review ${stamp}`,
        slug,
        status: 1,
        icon: 'fas fa-clipboard-check',
        color: '0077ff',
        totalPrice: 275.5,
        details: [
          {
            title: 'Escrow document review',
            details: 'Review escrow instructions and disclosure records.',
            price: 125.5,
            status: 1,
          },
          {
            title: 'Closing readiness call',
            details: 'Prepare remaining questions before specialist review.',
            price: 150,
            status: 0,
          },
        ],
      })
      .expect(201);
    const item = json<{ data: ComplianceItem }>(created.text).data;
    complianceId = item.id;
    expect(item).toMatchObject({
      title: `Browser Closing Review ${stamp}`,
      totalPrice: 275.5,
      status: 1,
    });
    expect(
      item.details.map(({ price, status }) => ({ price, status })),
    ).toEqual([
      { price: 125.5, status: 1 },
      { price: 150, status: 0 },
    ]);

    await request(server)
      .post('/api/admin/compliances')
      .set(adminBearer)
      .send({
        images: '/images/logo.png',
        description: 'Duplicate slug should not be accepted.',
        title: 'Duplicate compliance',
        slug,
        status: 1,
        icon: 'fas fa-copy',
        color: '111111',
        totalPrice: 10,
        details: [],
      })
      .expect(409);

    const search = await request(server)
      .post('/api/admin/compliances/all')
      .set(adminBearer)
      .send({
        page: 1,
        length: 10,
        search: 'Escrow document review',
      })
      .expect(201);
    expect(
      json<{ data: { data: ComplianceItem[] } }>(search.text).data.data.map(
        ({ id }) => id,
      ),
    ).toContain(complianceId);
  });

  it('updates without replacing an existing remote image and persists reordered details', async () => {
    const updated = await request(server)
      .put(`/api/admin/compliances/${complianceId}`)
      .set(adminBearer)
      .send({
        description: 'Updated compliance workflow fixture.',
        title: `Updated Closing Review ${stamp}`,
        slug,
        status: 0,
        icon: 'fas fa-file-circle-check',
        color: '22aa66',
        totalPrice: 300,
        details: [
          {
            title: 'Final readiness call',
            details: 'Updated and moved to the first position.',
            price: 175,
            status: 1,
          },
          {
            title: 'Final document review',
            details: 'Updated and moved to the second position.',
            price: 125,
            status: 1,
          },
        ],
      })
      .expect(200);
    const item = json<{ data: ComplianceItem }>(updated.text).data;
    expect(item.images).toBe('/images/home/neighborhood1.jpg');
    expect(item.status).toBe(0);
    expect(item.totalPrice).toBe(300);
    expect(item.details.map(({ title }) => title)).toEqual([
      'Final readiness call',
      'Final document review',
    ]);
  });

  it('supports source-shaped trash and restore lifecycle', async () => {
    await request(server)
      .delete(`/api/admin/compliances/${complianceId}`)
      .set(adminBearer)
      .expect(200);

    const trash = await request(server)
      .post('/api/admin/compliances/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: `${stamp}`, trashed: 'only' })
      .expect(201);
    expect(
      json<{ data: { data: ComplianceItem[] } }>(trash.text).data.data,
    ).toEqual([expect.objectContaining({ id: complianceId, status: 0 })]);

    const restored = await request(server)
      .post(`/api/admin/compliances/restore/${complianceId}`)
      .set(adminBearer)
      .expect(201);
    expect(json<{ data: ComplianceItem }>(restored.text).data).toMatchObject({
      id: complianceId,
      deleted_at: null,
    });
  });
});
