import { PropertyCard } from "@/components/properties/property-card";
import { serverApi } from "@/lib/api/server";
import { getSessionToken, requireSession } from "@/lib/auth/session";
import type { ListResponse, PropertyItem } from "@/types/property";

export default async function AgentListingsPage() {
  const [user, token] = await Promise.all([requireSession(), getSessionToken()]);
  const response = await serverApi<ListResponse<PropertyItem>>(
    `/api/v1/agent/${user.id}/properties?page=1&length=30`,
    {},
    token ?? undefined,
  );
  return <div className="mx-auto max-w-[1500px]"><div className="mb-6"><p className="section-eyebrow">Inventory</p><h2 className="mt-1 text-3xl font-bold">My listings</h2></div><div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{response.data.data.map((property) => <PropertyCard key={property.id} property={property} basePath="/agent" allowFavorite={false} />)}</div></div>;
}
