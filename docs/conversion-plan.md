# Conversion plan

## Route/render mapping

```text
Nuxt app.vue -> Next root layout
Nuxt route middleware -> Next role route-group layout checks
Nuxt role layouts -> src/layouts role shell components
Nuxt pages -> App Router page.tsx routes
Nuxt components -> React components at the smallest interactive boundary
Nuxt composables -> React hooks/providers or server data helpers
Nuxt $fetch wrappers -> Next BFF/API modules -> NestJS REST endpoints
Nuxt useState auth -> server-owned session plus scoped React provider state
```

## Delivery phases

1. Frozen source inventory and separate monorepo.
2. Shared design foundation, assets, role route groups and shells.
3. NestJS auth/RBAC, Prisma schema/migrations and fictional seed data.
4. Public and citizen persona parity.
5. Agent and advertiser parity.
6. Admin/CMS CRUD, permissions and server-side list behavior.
7. Maps, media, payment/test billing, uploads and reports.
8. Automated SQA, in-app Browser desktop/mobile QA and deployment.

Every phase must maintain loading, error, empty and unauthorized states. A page is not parity-complete while visible actions are unpersisted or production list behavior is client-only.
