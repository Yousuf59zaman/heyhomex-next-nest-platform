# HeyHomeX reviewer workspace access

[Open the public reviewer demo](https://heyhomex-next-nest-platform.vercel.app/) or open `http://localhost:3000` if the local reviewer build is running and seeded.

1. On the homepage, click **Sign In**.
2. Open the **Reviewer** tab.
3. Select the workspace you want. The app opens a seeded demo session for that role. Every workspace in the table uses this same password-free entry.

| Workspace button | Email and password | Landing path after role selection | What to show |
|---|---|---|---|
| **Kama'aina** | No fields to fill | `/kamaina` | Local home discovery, saved listings and lifestyle views |
| **Military** | No fields to fill | `/military` | Relocation-oriented property discovery |
| **Investor** | No fields to fill | `/investor` | Investment-oriented property discovery |
| **Agent** | No fields to fill | `/agent` | Leads, appointments and property listings |
| **Advertiser** | No fields to fill | `/advertisers` | Campaigns, placements and performance |
| **Admin** | No fields to fill | `/admin-panel/user-analytics` | User analytics and the CMS navigation |

## Email and social sign-in

The regular **Sign in** form uses an existing HeyHomeX email and password. The account must be active and email-verified, and the selected workspace must be assigned to that account. Choose **My default workspace** when checking an existing account whose assigned role is unclear.

On 17 December 2026, the deployed email/password endpoint rejected one synthetic, nonexistent account with the expected invalid-login response. A successful live email/password session was outside that check. The public provider status reported **Google, Apple and Facebook disabled**. Use **Sign In → Reviewer** for the public demo. If a reviewer session is already open, the homepage may lead directly to its workspace.

## Switch workspaces

Use **Sign out** in the current workspace, return to the homepage, and choose a different role under **Sign In → Reviewer**. A private browser window gives you a separate session for a screen share. Open a landing path after selecting the matching role.

## Prepare a walkthrough

- Start the demonstration in the [public property search](https://heyhomex-next-nest-platform.vercel.app/search), then enter the role that matches the workflow you want to show.
- Use the seeded listings and records in the reviewer accounts. If you need to test the regular email/password flow, use an authorized test account in the intended test environment. Keep its credentials in the approved password manager.
- Local reviewer access requires the API and the seeded local PostgreSQL database. See [local setup](../README.md#local-setup).
- The [public API health endpoint](https://heyhomex-next-nest-api.vercel.app/api/health) can confirm whether the deployed API reports a database connection.

Workspace buttons and landing paths were checked against the [reviewer dialog source](../apps/web/src/components/auth/reviewer-access-modal.tsx) and [role route map](../apps/web/src/lib/auth/routes.ts). The public Reviewer selector was observed in the earlier browser check. The six individual sessions were checked against source for this guide.
