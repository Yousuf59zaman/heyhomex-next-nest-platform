import { AdminRolePermissionsManager } from "@/components/admin/admin-role-permissions-manager";

export default async function AdminRolePermissionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminRolePermissionsManager roleId={id} />;
}
