"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  KeyRound,
  Save,
  ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  AdminRole,
  AdminRolePermission,
  AdminRolePermissionsResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

type PermissionAction = "view" | "add" | "edit" | "delete";

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminRolePermissionsManager({ roleId }: { roleId: string }) {
  const [role, setRole] = useState<AdminRole | null>(null);
  const [rows, setRows] = useState<AdminRolePermission[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const [roleResponse, permissionsResponse] = await Promise.all([
        fetch(`/api/backend/admin/roles/${roleId}`, { cache: "no-store" }),
        fetch(`/api/backend/admin/role-permissions/show/${roleId}`, {
          method: "POST",
          cache: "no-store",
        }),
      ]);
      if (!roleResponse.ok) {
        throw new Error(
          await readMessage(roleResponse, "Role could not be loaded."),
        );
      }
      if (!permissionsResponse.ok) {
        throw new Error(
          await readMessage(
            permissionsResponse,
            "Role permissions could not be loaded.",
          ),
        );
      }
      const rolePayload = (await roleResponse.json()) as {
        status: true;
        data: AdminRole;
      };
      const permissionPayload =
        (await permissionsResponse.json()) as AdminRolePermissionsResponse;
      const permissionRows = permissionPayload.data;
      setRole(rolePayload.data);
      setRows(permissionRows);
      setSelected(
        permissionRows.flatMap((row) =>
          [row.viewp, row.addp, row.editp, row.deletep].filter(
            (value): value is string => Boolean(value),
          ),
        ),
      );
      const parentsWithChildren = permissionRows
        .filter(
          (row) =>
            row.pid === 0 &&
            permissionRows.some((child) => child.pid === row.id),
        )
        .map((row) => row.id);
      setOpenGroups(parentsWithChildren);
      setMessage("");
      setIsError(false);
    } catch (error) {
      setRole(null);
      setRows([]);
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Role permissions could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [roleId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const groups = useMemo(
    () =>
      rows
        .filter((row) => row.pid === 0)
        .map((parent) => ({
          parent,
          children: rows.filter((row) => row.pid === parent.id),
        })),
    [rows],
  );

  const toggle = (permission: string) => {
    setSelected((current) =>
      current.includes(permission)
        ? current.filter((item) => item !== permission)
        : [...current, permission],
    );
  };

  const toggleGroup = (id: string) => {
    setOpenGroups((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  const save = async () => {
    setSaving(true);
    setMessage("");
    setIsError(false);
    try {
      const body = rows.map((row) => ({
        ...row,
        viewp: selected.includes(row.view) ? row.view : null,
        addp: row.add && selected.includes(row.add) ? row.add : null,
        editp: row.edit && selected.includes(row.edit) ? row.edit : null,
        deletep:
          row.delete && selected.includes(row.delete) ? row.delete : null,
      }));
      const response = await fetch(
        `/api/backend/admin/role-permissions/permission-update/${roleId}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Role permissions could not be saved."),
        );
      }
      await load();
      setMessage("Role permissions updated.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Role permissions could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <Link href="/admin-panel/role" className="back-link">
        <ArrowLeft className="size-4" /> Back to roles
      </Link>
      <AdminPageHeader
        eyebrow="Access control"
        title={role ? `${role.role_name} permissions` : "Role permissions"}
        description="Choose which back-office modules this role can view, create, edit, or delete. Changes are persisted to PostgreSQL."
        icon={KeyRound}
        action={
          !loading && role ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void save()}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white disabled:opacity-50"
            >
              <Save className="size-4" />
              {saving ? "Saving…" : "Update permissions"}
            </button>
          ) : undefined
        }
      />

      {role ? (
        <section className="flex flex-col gap-3 rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-[#f0edff] text-[#6750e6]">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <p className="font-bold">{role.role_name}</p>
              <p className="text-xs text-[#7b8793]">
                {selected.length} permission selections
              </p>
            </div>
          </div>
          <span
            className={`status-badge w-fit ${role.status === 1 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
          >
            {role.status === 1 ? "Active role" : "Inactive role"}
          </span>
        </section>
      ) : null}

      {message ? (
        <p
          className={`rounded-xl border px-4 py-3 text-sm ${isError ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}
          role={isError ? "alert" : "status"}
        >
          {message}
        </p>
      ) : null}

      {loading ? (
        <section className="rounded-2xl border border-[#dfe4e8] bg-white p-10 text-center text-sm text-[#7b8793] shadow-sm">
          Loading role permissions…
        </section>
      ) : (
        <section className="space-y-3">
          {groups.map(({ parent, children }) => {
            const isOpen = openGroups.includes(parent.id);
            return (
              <div
                key={parent.id}
                className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm"
              >
                <div className="flex flex-col gap-3 bg-[#f8fafb] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    {children.length ? (
                      <button
                        type="button"
                        onClick={() => toggleGroup(parent.id)}
                        className="icon-action shrink-0"
                        aria-label={`${isOpen ? "Collapse" : "Expand"} ${parent.node_name}`}
                        aria-expanded={isOpen}
                      >
                        <ChevronDown
                          className={`size-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
                        />
                      </button>
                    ) : null}
                    <h2 className="truncate font-bold">{parent.node_name}</h2>
                  </div>
                  <PermissionActions
                    row={parent}
                    selected={selected}
                    toggle={toggle}
                  />
                </div>
                {children.length && isOpen ? (
                  <div className="divide-y divide-[#edf0f2]">
                    {children.map((child) => (
                      <div
                        key={child.id}
                        className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:pl-16"
                      >
                        <p className="font-medium text-[#3e4851]">
                          {child.node_name}
                        </p>
                        <PermissionActions
                          row={child}
                          selected={selected}
                          toggle={toggle}
                        />
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

function PermissionActions({
  row,
  selected,
  toggle,
}: {
  row: AdminRolePermission;
  selected: string[];
  toggle: (permission: string) => void;
}) {
  const actions: { key: PermissionAction; label: string }[] = [
    { key: "view", label: "View" },
    { key: "add", label: "Add" },
    { key: "edit", label: "Edit" },
    { key: "delete", label: "Delete" },
  ];
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2">
      {actions.map(({ key, label }) => {
        const permission = row[key];
        if (!permission) return null;
        return (
          <label
            key={key}
            className="flex items-center gap-2 text-xs font-semibold"
          >
            <input
              type="checkbox"
              checked={selected.includes(permission)}
              onChange={() => toggle(permission)}
              aria-label={`${label} ${row.node_name}`}
              className="size-4 accent-[#7b61ff]"
            />
            {label}
          </label>
        );
      })}
    </div>
  );
}
