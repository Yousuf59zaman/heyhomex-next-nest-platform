import Link from "next/link";
import {
  Accessibility,
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { AdminUserResponse } from "@/types/admin";

const roleLabel = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const addressLine = (
  street: string | null,
  city: string | null,
  province: string | null,
  postal: string | null,
  country: string | undefined,
) =>
  [street, city, province, postal, country].filter(Boolean).join(", ") ||
  "Not provided";

export default async function AdminRegistrationProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const token = await getSessionToken();
  const response = await serverApi<AdminUserResponse>(
    `/api/admin/users/${id}`,
    {},
    token ?? undefined,
  );
  const profile = response.data;
  const info = profile.user_info;
  const initials =
    `${profile.first_name.charAt(0)}${profile.last_name.charAt(0)}`.toUpperCase();
  const dob = info.dob
    ? new Date(info.dob).toLocaleDateString(undefined, { dateStyle: "long" })
    : "Not provided";

  return (
    <div className="mx-auto max-w-[1120px] space-y-6">
      <Link href="/admin-panel/users" className="back-link">
        <ArrowLeft className="size-4" /> Back to users
      </Link>
      <header className="overflow-hidden rounded-3xl bg-[#1d1f23] text-white shadow-sm">
        <div className="h-24 bg-gradient-to-r from-[#7b61ff] via-[#6954d9] to-[#3c356c]" />
        <div className="px-6 pb-7 sm:px-8">
          <div className="-mt-10 flex flex-col gap-4 sm:flex-row sm:items-end">
            <span
              className="grid size-20 shrink-0 place-items-center rounded-3xl border-4 border-[#1d1f23] bg-white bg-cover bg-center text-2xl font-bold text-[#6b52e8]"
              style={
                profile.photo
                  ? { backgroundImage: `url(${profile.photo})` }
                  : undefined
              }
            >
              {profile.photo ? (
                <span className="sr-only">{profile.name}</span>
              ) : (
                initials
              )}
            </span>
            <div className="pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-bold">{profile.name}</h1>
                <span
                  className={`status-badge ${profile.status === 1 ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"}`}
                >
                  {profile.status === 1 ? "Active" : "Inactive"}
                </span>
              </div>
              <p className="mt-1 text-sm text-white/60">
                Registered{" "}
                {new Date(profile.created_at).toLocaleDateString(undefined, {
                  dateStyle: "long",
                })}
              </p>
            </div>
          </div>
        </div>
      </header>

      <section className="grid gap-5 lg:grid-cols-2">
        <ProfileCard
          icon={Mail}
          tone="bg-[#ede9ff] text-[#7b61ff]"
          title="Contact information"
          subtitle="Primary account details"
          rows={[
            ["Email", profile.email],
            ["Phone", profile.phone ?? "Not provided"],
            ["Occupation", profile.profession ?? "Not provided"],
            ["Date of birth", dob],
          ]}
        />

        <ProfileCard
          icon={ShieldCheck}
          tone="bg-[#eaf7f0] text-emerald-700"
          title="Account access"
          subtitle="Verification and assigned access"
          rows={[
            [
              "Email verification",
              profile.is_verified ? "Verified" : "Pending",
            ],
            [
              "Administrative role",
              profile.user_role?.role_name ?? "Not assigned",
            ],
            ["Account ID", profile.id],
          ]}
          extra={
            <div className="flex items-start justify-between gap-4 py-3">
              <dt className="flex items-center gap-2 text-sm text-[#6f7c87]">
                <Users className="size-4" /> Workspaces
              </dt>
              <dd className="flex max-w-[65%] flex-wrap justify-end gap-1">
                {profile.user_type.length ? (
                  profile.user_type.map(({ slug, name }) => (
                    <span
                      key={slug}
                      className="status-badge bg-[#f0edff] text-[#654ae2]"
                    >
                      {roleLabel(name)}
                    </span>
                  ))
                ) : (
                  <span className="text-sm font-semibold">Not assigned</span>
                )}
              </dd>
            </div>
          }
        />

        <ProfileCard
          icon={UserRound}
          tone="bg-sky-50 text-sky-700"
          title="Personal profile"
          subtitle="Demographic and support information"
          rows={[
            ["Gender", info.genderInfo?.gender_name ?? "Not provided"],
            ["Religion", info.religionInfo?.religion_name ?? "Not provided"],
            [
              "Nationality",
              info.nationalityInfo?.nationality ?? "Not provided",
            ],
            ["Accessibility notes", info.vulnerability_info ?? "Not provided"],
          ]}
        />

        <ProfileCard
          icon={MapPin}
          tone="bg-amber-50 text-amber-700"
          title="Addresses"
          subtitle="Present and permanent contact locations"
          rows={[
            [
              "Present",
              addressLine(
                info.pre_srteet_address,
                info.pre_city,
                info.pre_provience,
                info.pre_zip,
                info.presentCountryInfo?.en_short_name,
              ),
            ],
            [
              "Permanent",
              addressLine(
                info.per_srteet_address,
                info.per_city,
                info.per_provience,
                info.per_zip,
                info.permanentCountryInfo?.en_short_name,
              ),
            ],
            ["Same as present", info.same_as_present_address ? "Yes" : "No"],
          ]}
        />
      </section>
    </div>
  );
}

function ProfileCard({
  icon: Icon,
  tone,
  title,
  subtitle,
  rows,
  extra,
}: {
  icon: typeof Accessibility;
  tone: string;
  title: string;
  subtitle: string;
  rows: Array<[string, string]>;
  extra?: React.ReactNode;
}) {
  return (
    <article className="rounded-2xl border border-[#dfe4e8] bg-white p-6 shadow-sm">
      <div className="flex items-center gap-3">
        <span className={`grid size-10 place-items-center rounded-xl ${tone}`}>
          <Icon className="size-5" />
        </span>
        <div>
          <h2 className="font-bold">{title}</h2>
          <p className="text-xs text-[#77838e]">{subtitle}</p>
        </div>
      </div>
      <dl className="mt-5 divide-y divide-[#edf0f2]">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex items-start justify-between gap-4 py-3"
          >
            <dt className="flex items-center gap-2 text-sm text-[#6f7c87]">
              {label === "Email" ? <Mail className="size-4" /> : null}
              {label === "Phone" ? <Phone className="size-4" /> : null}
              {label === "Occupation" ? (
                <BriefcaseBusiness className="size-4" />
              ) : null}
              {label === "Date of birth" ? (
                <CalendarDays className="size-4" />
              ) : null}
              {label}
            </dt>
            <dd className="max-w-[65%] break-words text-right text-sm font-semibold">
              {value}
            </dd>
          </div>
        ))}
        {extra}
      </dl>
    </article>
  );
}
