import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface AdminMenuItem {
  id: string;
  node_name: string;
  route_name: string | null;
  status: 0 | 1;
  menus: AdminMenuItem[];
}

interface FrontendMenuItem {
  id: string;
  position_id: string;
  menu_name: string;
  path: string;
  linktype: string;
  status: 0 | 1;
  child: FrontendMenuItem[];
}

type StoredOrder = { id: string; parentId: string | null; serials: number };
type OrderNode = { id: string; children: OrderNode[] };

const json = <T>(text: string) => JSON.parse(text) as T;

const adminOrder = (items: AdminMenuItem[]): OrderNode[] =>
  items.map((item) => ({ id: item.id, children: adminOrder(item.menus) }));

const frontendOrder = (items: FrontendMenuItem[]): OrderNode[] =>
  items.map((item) => ({ id: item.id, children: frontendOrder(item.child) }));

describe('Admin and frontend menu builder contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  let positionId = '';
  let adminRootId = '';
  let adminChildId = '';
  let frontendRootId = '';
  let frontendChildId = '';
  let initialAdminOrder: StoredOrder[] = [];
  let initialFrontendOrder: StoredOrder[] = [];
  const stamp = Date.now();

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

    const [adminLogin, citizenLogin, position] = await Promise.all([
      request(server).post('/api/auth/reviewer').send({ role: 'ADMIN' }),
      request(server).post('/api/auth/reviewer').send({ role: 'KAMAINA' }),
      prisma.frontendMenuPosition.findUniqueOrThrow({
        where: { slug: 'primary-navigation' },
        select: { id: true },
      }),
    ]);
    positionId = position.id;
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(adminLogin.text).data.token}`,
    };
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizenLogin.text).data.token}`,
    };
    [initialAdminOrder, initialFrontendOrder] = await Promise.all([
      prisma.adminMenuItem.findMany({
        select: { id: true, parentId: true, serials: true },
      }),
      prisma.frontendMenuItem.findMany({
        where: { positionId },
        select: { id: true, parentId: true, serials: true },
      }),
    ]);
  });

  afterAll(async () => {
    const adminIds = [adminRootId, adminChildId].filter(Boolean);
    const frontendIds = [frontendRootId, frontendChildId].filter(Boolean);
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { entityType: 'AdminMenuItem', entityId: { in: adminIds } },
          { entityType: 'FrontendMenuItem', entityId: { in: frontendIds } },
          { entityType: 'AdminMenuTree', entityId: 'admin-menu-tree' },
          { entityType: 'FrontendMenuTree', entityId: positionId },
        ],
      },
    });
    if (adminIds.length) {
      await prisma.adminMenuItem.deleteMany({
        where: { id: { in: adminIds } },
      });
    }
    if (frontendIds.length) {
      await prisma.frontendMenuItem.deleteMany({
        where: { id: { in: frontendIds } },
      });
    }
    for (const item of initialAdminOrder) {
      await prisma.adminMenuItem.update({
        where: { id: item.id },
        data: { parentId: item.parentId, serials: item.serials },
      });
    }
    for (const item of initialFrontendOrder) {
      await prisma.frontendMenuItem.update({
        where: { id: item.id },
        data: { parentId: item.parentId, serials: item.serials },
      });
    }
    await app.close();
  });

  it('protects both builders and validates their source fields', async () => {
    await request(server)
      .get('/api/admin/tree-entity/build-menu')
      .set(citizenBearer)
      .expect(403);
    await request(server)
      .post('/api/admin/menu/build-menu')
      .set(citizenBearer)
      .send({ position_id: positionId })
      .expect(403);
    await request(server)
      .post('/api/admin/tree-entity')
      .set(adminBearer)
      .send({ node_name: '', status: true })
      .expect(400);
    await request(server)
      .post('/api/admin/menu')
      .set(adminBearer)
      .send({ position_id: positionId, menu_name: 'Invalid' })
      .expect(400);
  });

  it('loads the seeded nested admin and frontend trees', async () => {
    const admin = await request(server)
      .get('/api/admin/tree-entity/build-menu')
      .set(adminBearer)
      .expect(200);
    const adminItems = json<{ data: { data: AdminMenuItem[] } }>(admin.text)
      .data.data;
    const userManagement = adminItems.find(
      ({ id }) => id === 'admin-menu-user-management',
    );
    expect(userManagement?.menus.map(({ id }) => id)).toEqual(
      expect.arrayContaining([
        'admin-menu-users',
        'admin-menu-agent-advertiser',
      ]),
    );

    const frontend = await request(server)
      .post('/api/admin/menu/build-menu')
      .set(adminBearer)
      .send({ position_id: positionId })
      .expect(201);
    const frontendItems = json<{ data: { data: FrontendMenuItem[] } }>(
      frontend.text,
    ).data.data;
    expect(
      frontendItems.find(({ id }) => id === 'frontend-menu-discover')?.child,
    ).toContainEqual(expect.objectContaining({ id: 'frontend-menu-privacy' }));
  });

  it('creates, edits, nests, reorders, and toggles admin menu items', async () => {
    const root = await request(server)
      .post('/api/admin/tree-entity')
      .set(adminBearer)
      .send({
        node_name: `Browser admin menu ${stamp}`,
        route_name: `/admin-panel/browser-${stamp}`,
        route_location: `browser-${stamp}`,
        icon: 'fas fa-flask',
        status: true,
      })
      .expect(201);
    adminRootId = json<{ data: AdminMenuItem }>(root.text).data.id;

    const child = await request(server)
      .post('/api/admin/tree-entity')
      .set(adminBearer)
      .send({
        node_name: `Browser child ${stamp}`,
        route_name: `/admin-panel/browser-${stamp}/child`,
        route_location: `browser-${stamp}-child`,
        pid: adminRootId,
        status: true,
      })
      .expect(201);
    adminChildId = json<{ data: AdminMenuItem }>(child.text).data.id;

    const updated = await request(server)
      .put(`/api/admin/tree-entity/${adminChildId}`)
      .set(adminBearer)
      .send({
        node_name: `Updated browser child ${stamp}`,
        route_name: `/admin-panel/browser-${stamp}/updated`,
        route_location: `browser-${stamp}-updated`,
        pid: adminRootId,
        icon: 'fas fa-pen',
        status: true,
      })
      .expect(200);
    expect(
      json<{ data: AdminMenuItem }>(updated.text).data.node_name,
    ).toContain('Updated browser child');

    const tree = await request(server)
      .get('/api/admin/tree-entity/build-menu')
      .set(adminBearer)
      .expect(200);
    const items = json<{ data: { data: AdminMenuItem[] } }>(tree.text).data
      .data;
    const fixtureRoot = items.find(({ id }) => id === adminRootId)!;
    const reordered = [
      fixtureRoot,
      ...items.filter(({ id }) => id !== adminRootId),
    ];
    await request(server)
      .post('/api/admin/tree-entity/update-menu')
      .set(adminBearer)
      .send({ items: adminOrder(reordered) })
      .expect(201);

    const reorderedTree = await request(server)
      .get('/api/admin/tree-entity/build-menu')
      .set(adminBearer)
      .expect(200);
    expect(
      json<{ data: { data: AdminMenuItem[] } }>(reorderedTree.text).data.data[0]
        .id,
    ).toBe(adminRootId);

    await request(server)
      .post('/api/admin/tree-entity/delete-menu')
      .set(adminBearer)
      .send({ id: adminChildId, status: false })
      .expect(201);
    const restored = await request(server)
      .post('/api/admin/tree-entity/delete-menu')
      .set(adminBearer)
      .send({ id: adminChildId, status: true })
      .expect(201);
    expect(json<{ data: AdminMenuItem }>(restored.text).data.status).toBe(1);
  });

  it('creates, edits, nests, reorders, and toggles frontend menu items', async () => {
    const root = await request(server)
      .post('/api/admin/menu')
      .set(adminBearer)
      .send({
        position_id: positionId,
        menu_name: `Browser frontend menu ${stamp}`,
        path: `/browser-${stamp}`,
        sgv_icon: '/svg/menu/browser.svg',
        linktype: 'internal',
        icon: 'fas fa-window-maximize',
        status: true,
      })
      .expect(201);
    frontendRootId = json<{ data: FrontendMenuItem }>(root.text).data.id;

    const child = await request(server)
      .post('/api/admin/menu')
      .set(adminBearer)
      .send({
        position_id: positionId,
        menu_name: `Browser frontend child ${stamp}`,
        path: `/browser-${stamp}/child`,
        sgv_icon: '/svg/menu/browser-child.svg',
        linktype: 'internal',
        pid: frontendRootId,
        status: true,
      })
      .expect(201);
    frontendChildId = json<{ data: FrontendMenuItem }>(child.text).data.id;

    const updated = await request(server)
      .put(`/api/admin/menu/${frontendChildId}`)
      .set(adminBearer)
      .send({
        position_id: positionId,
        menu_name: `Updated frontend child ${stamp}`,
        path: `/browser-${stamp}/updated`,
        external_url: 'https://example.com/browser-menu',
        sgv_icon: '/svg/menu/browser-child.svg',
        linktype: 'external',
        pid: frontendRootId,
        icon: 'fas fa-arrow-up-right-from-square',
        status: true,
      })
      .expect(200);
    expect(json<{ data: FrontendMenuItem }>(updated.text).data).toMatchObject({
      menu_name: `Updated frontend child ${stamp}`,
      linktype: 'external',
    });

    const tree = await request(server)
      .post('/api/admin/menu/build-menu')
      .set(adminBearer)
      .send({ position_id: positionId })
      .expect(201);
    const items = json<{ data: { data: FrontendMenuItem[] } }>(tree.text).data
      .data;
    const fixtureRoot = items.find(({ id }) => id === frontendRootId)!;
    const reordered = [
      fixtureRoot,
      ...items.filter(({ id }) => id !== frontendRootId),
    ];
    await request(server)
      .post('/api/admin/menu/update-menu')
      .set(adminBearer)
      .send({ position_id: positionId, items: frontendOrder(reordered) })
      .expect(201);

    await request(server)
      .post('/api/admin/menu/delete-menu')
      .set(adminBearer)
      .send({ id: frontendChildId, status: false })
      .expect(201);
    const restored = await request(server)
      .post('/api/admin/menu/delete-menu')
      .set(adminBearer)
      .send({ id: frontendChildId, status: true })
      .expect(201);
    expect(json<{ data: FrontendMenuItem }>(restored.text).data.status).toBe(1);
  });
});
