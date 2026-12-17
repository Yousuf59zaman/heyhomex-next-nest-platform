"use client";

import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  ImageIcon,
  ListIndentDecrease,
  ListIndentIncrease,
  ListTree,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  AdminFrontendMenuPosition,
  AdminFrontendMenuPositionListResponse,
  AdminMenuTreeItem,
  AdminMenuTreeResponse,
  FrontendMenuTreeItem,
  FrontendMenuTreeResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

type BuilderMode = "admin" | "frontend";
type LinkType = "internal" | "external";

const previewableImageSource =
  /^(?:\/\S+|https?:\/\/\S+|data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+)$/i;

interface MenuTreeNode {
  id: string;
  label: string;
  icon: string;
  status: 0 | 1;
  serials: number;
  routeName: string;
  routeLocation: string;
  path: string;
  externalUrl: string;
  svgIcon: string;
  linkType: LinkType;
  image: string;
  children: MenuTreeNode[];
}

interface MenuFormState {
  label: string;
  routeName: string;
  routeLocation: string;
  path: string;
  externalUrl: string;
  svgIcon: string;
  linkType: LinkType;
  icon: string;
  image: string;
  status: boolean;
  parentId: string | null;
}

interface TreeMutationResult {
  nodes: MenuTreeNode[];
  changed: boolean;
}

interface MenuOrderNode {
  id: string;
  children: MenuOrderNode[];
}

const emptyForm = (parentId: string | null = null): MenuFormState => ({
  label: "",
  routeName: "",
  routeLocation: "",
  path: "/",
  externalUrl: "",
  svgIcon: "home",
  linkType: "internal",
  icon: "fas fa-upload",
  image: "",
  status: true,
  parentId,
});

const normalizeAdminItems = (items: AdminMenuTreeItem[]): MenuTreeNode[] =>
  items.map((item) => ({
    id: item.id,
    label: item.node_name,
    icon: item.icon,
    status: item.status,
    serials: item.serials,
    routeName: item.route_name ?? "",
    routeLocation: item.route_location ?? "",
    path: "",
    externalUrl: "",
    svgIcon: "",
    linkType: "internal",
    image: "",
    children: normalizeAdminItems(item.menus),
  }));

const normalizeFrontendItems = (
  items: FrontendMenuTreeItem[],
): MenuTreeNode[] =>
  items.map((item) => ({
    id: item.id,
    label: item.menu_name,
    icon: item.icon,
    status: item.status,
    serials: item.serials,
    routeName: "",
    routeLocation: "",
    path: item.path,
    externalUrl: item.external_url ?? "",
    svgIcon: item.sgv_icon ?? "",
    linkType: item.linktype,
    image: item.img ?? "",
    children: normalizeFrontendItems(item.child),
  }));

const orderPayload = (nodes: MenuTreeNode[]): MenuOrderNode[] =>
  nodes.map((node) => ({
    id: node.id,
    children: orderPayload(node.children),
  }));

const countNodes = (nodes: MenuTreeNode[]): number =>
  nodes.reduce((total, node) => total + 1 + countNodes(node.children), 0);

const moveSibling = (
  nodes: MenuTreeNode[],
  id: string,
  offset: -1 | 1,
): TreeMutationResult => {
  const index = nodes.findIndex((node) => node.id === id);
  if (index >= 0) {
    const destination = index + offset;
    if (destination < 0 || destination >= nodes.length) {
      return { nodes, changed: false };
    }
    const next = [...nodes];
    [next[index], next[destination]] = [next[destination], next[index]];
    return { nodes: next, changed: true };
  }
  for (let childIndex = 0; childIndex < nodes.length; childIndex += 1) {
    const result = moveSibling(nodes[childIndex].children, id, offset);
    if (result.changed) {
      const next = [...nodes];
      next[childIndex] = { ...next[childIndex], children: result.nodes };
      return { nodes: next, changed: true };
    }
  }
  return { nodes, changed: false };
};

const indentNode = (nodes: MenuTreeNode[], id: string): TreeMutationResult => {
  const index = nodes.findIndex((node) => node.id === id);
  if (index > 0) {
    const next = [...nodes];
    const [moving] = next.splice(index, 1);
    const parentIndex = index - 1;
    const parent = next[parentIndex];
    next[parentIndex] = {
      ...parent,
      children: [...parent.children, moving],
    };
    return { nodes: next, changed: true };
  }
  if (index === 0) return { nodes, changed: false };
  for (let childIndex = 0; childIndex < nodes.length; childIndex += 1) {
    const result = indentNode(nodes[childIndex].children, id);
    if (result.changed) {
      const next = [...nodes];
      next[childIndex] = { ...next[childIndex], children: result.nodes };
      return { nodes: next, changed: true };
    }
  }
  return { nodes, changed: false };
};

const outdentNode = (nodes: MenuTreeNode[], id: string): TreeMutationResult => {
  for (let parentIndex = 0; parentIndex < nodes.length; parentIndex += 1) {
    const parent = nodes[parentIndex];
    const directChildIndex = parent.children.findIndex(
      (node) => node.id === id,
    );
    if (directChildIndex >= 0) {
      const children = [...parent.children];
      const [moving] = children.splice(directChildIndex, 1);
      const next = [...nodes];
      next[parentIndex] = { ...parent, children };
      next.splice(parentIndex + 1, 0, moving);
      return { nodes: next, changed: true };
    }
    const nested = outdentNode(parent.children, id);
    if (nested.changed) {
      const next = [...nodes];
      next[parentIndex] = { ...parent, children: nested.nodes };
      return { nodes: next, changed: true };
    }
  }
  return { nodes, changed: false };
};

const updateNodeStatus = (
  nodes: MenuTreeNode[],
  id: string,
  status: 0 | 1,
): MenuTreeNode[] =>
  nodes.map((node) =>
    node.id === id
      ? { ...node, status }
      : { ...node, children: updateNodeStatus(node.children, id, status) },
  );

const findParentId = (
  nodes: MenuTreeNode[],
  id: string,
  parentId: string | null = null,
): string | null => {
  for (const node of nodes) {
    if (node.id === id) return parentId;
    const nested = findParentId(node.children, id, node.id);
    if (nested !== null) return nested;
  }
  return null;
};

const responseMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  if (Array.isArray(payload.message)) return payload.message.join(" ");
  return payload.message ?? fallback;
};

interface TreeBranchProps {
  nodes: MenuTreeNode[];
  mode: BuilderMode;
  parentId: string | null;
  depth?: number;
  disabled: boolean;
  onAddChild: (node: MenuTreeNode) => void;
  onEdit: (node: MenuTreeNode) => void;
  onStatus: (node: MenuTreeNode) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onIndent: (id: string) => void;
  onOutdent: (id: string) => void;
}

function TreeBranch({
  nodes,
  mode,
  parentId,
  depth = 0,
  disabled,
  onAddChild,
  onEdit,
  onStatus,
  onMove,
  onIndent,
  onOutdent,
}: TreeBranchProps) {
  return (
    <div
      className={
        depth
          ? "mt-3 space-y-3 border-l border-[#dfe4e8] pl-3 sm:pl-5"
          : "space-y-3"
      }
    >
      {nodes.map((node, index) => (
        <article
          key={node.id}
          data-menu-id={node.id}
          className={`rounded-2xl border p-4 shadow-sm transition ${node.status ? "border-[#dfe4e8] bg-white" : "border-red-200 bg-red-50/60"}`}
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-[#f0edff] px-2 py-1 font-mono text-[10px] font-bold text-[#6550d9]">
                  {depth === 0 ? "ROOT" : `LEVEL ${depth + 1}`}
                </span>
                <h3 className="truncate font-bold text-[#252d35]">
                  {node.label}
                </h3>
                <span
                  className={`status-badge ${node.status ? "bg-emerald-50 text-emerald-700" : "bg-red-100 text-red-700"}`}
                >
                  {node.status ? "Active" : "Inactive"}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#6c7883]">
                <span>Order {index + 1}</span>
                <span>Icon: {node.icon || "—"}</span>
                {mode === "admin" ? (
                  <>
                    <span>Route: {node.routeName || "—"}</span>
                    <span>Permission: {node.routeLocation || "—"}</span>
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1">
                      {node.linkType === "external" ? (
                        <ExternalLink className="size-3" />
                      ) : null}
                      {node.linkType === "external"
                        ? node.externalUrl
                        : node.path}
                    </span>
                    <span>SVG: {node.svgIcon || "—"}</span>
                    {node.image ? (
                      <span className="inline-flex items-center gap-1">
                        <ImageIcon className="size-3" /> Image set
                      </span>
                    ) : null}
                  </>
                )}
              </div>
            </div>

            <div
              className="flex flex-wrap gap-2"
              aria-label={`Actions for ${node.label}`}
            >
              <TreeAction
                label={`Move ${node.label} up`}
                disabled={disabled || index === 0}
                onClick={() => onMove(node.id, -1)}
              >
                <ArrowUp />
              </TreeAction>
              <TreeAction
                label={`Move ${node.label} down`}
                disabled={disabled || index === nodes.length - 1}
                onClick={() => onMove(node.id, 1)}
              >
                <ArrowDown />
              </TreeAction>
              <TreeAction
                label={`Indent ${node.label} under the previous item`}
                disabled={disabled || index === 0}
                onClick={() => onIndent(node.id)}
              >
                <ListIndentIncrease />
              </TreeAction>
              <TreeAction
                label={`Move ${node.label} out one level`}
                disabled={disabled || parentId === null}
                onClick={() => onOutdent(node.id)}
              >
                <ListIndentDecrease />
              </TreeAction>
              <TreeAction
                label={`Add child under ${node.label}`}
                disabled={disabled}
                onClick={() => onAddChild(node)}
              >
                <Plus />
              </TreeAction>
              <TreeAction
                label={`Edit ${node.label}`}
                disabled={disabled}
                onClick={() => onEdit(node)}
              >
                <Pencil />
              </TreeAction>
              <TreeAction
                label={`${node.status ? "Deactivate" : "Restore"} ${node.label}`}
                disabled={disabled}
                danger={Boolean(node.status)}
                onClick={() => onStatus(node)}
              >
                {node.status ? <Trash2 /> : <RefreshCw />}
              </TreeAction>
            </div>
          </div>

          {node.children.length ? (
            <TreeBranch
              nodes={node.children}
              mode={mode}
              parentId={node.id}
              depth={depth + 1}
              disabled={disabled}
              onAddChild={onAddChild}
              onEdit={onEdit}
              onStatus={onStatus}
              onMove={onMove}
              onIndent={onIndent}
              onOutdent={onOutdent}
            />
          ) : null}
        </article>
      ))}
    </div>
  );
}

function TreeAction({
  label,
  disabled,
  danger = false,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  danger?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex size-9 items-center justify-center rounded-lg border bg-white disabled:cursor-not-allowed disabled:opacity-30 ${danger ? "border-red-200 text-red-600" : "border-[#dfe4e8] text-[#515d67]"} [&_svg]:size-4`}
    >
      {children}
    </button>
  );
}

export function AdminMenuBuilder({ mode }: { mode: BuilderMode }) {
  const isFrontend = mode === "frontend";
  const [positions, setPositions] = useState<AdminFrontendMenuPosition[]>([]);
  const [positionId, setPositionId] = useState("");
  const [tree, setTree] = useState<MenuTreeNode[]>([]);
  const [editing, setEditing] = useState<MenuTreeNode | null>(null);
  const [form, setForm] = useState<MenuFormState>(() => emptyForm());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<MenuTreeNode | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const itemCount = useMemo(() => countNodes(tree), [tree]);

  const clearFeedback = () => {
    setMessage("");
    setIsError(false);
  };

  const loadPositions = useCallback(async () => {
    try {
      const response = await fetch("/api/backend/admin/positions/all", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page: 1, length: 100, status: 1 }),
      });
      const payload = (await response.json()) as
        AdminFrontendMenuPositionListResponse | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error("Frontend menu positions could not be loaded.");
      }
      setPositions(payload.data.data);
      setPositionId((current) => current || payload.data.data[0]?.id || "");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Frontend menu positions could not be loaded.",
      );
    }
  }, []);

  const loadTree = useCallback(async () => {
    if (isFrontend && !positionId) {
      setTree([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/${isFrontend ? "menu" : "tree-entity"}/build-menu`,
        isFrontend
          ? {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ position_id: positionId }),
            }
          : undefined,
      );
      if (!response.ok) {
        throw new Error(
          await responseMessage(response, "Menu tree could not be loaded."),
        );
      }
      if (isFrontend) {
        const payload = (await response.json()) as FrontendMenuTreeResponse;
        setTree(normalizeFrontendItems(payload.data.data));
      } else {
        const payload = (await response.json()) as AdminMenuTreeResponse;
        setTree(normalizeAdminItems(payload.data.data));
      }
      setDirty(false);
    } catch (error) {
      setTree([]);
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Menu tree could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [isFrontend, positionId]);

  useEffect(() => {
    if (!isFrontend) return;
    const timer = window.setTimeout(() => void loadPositions(), 0);
    return () => window.clearTimeout(timer);
  }, [isFrontend, loadPositions]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadTree(), 0);
    return () => window.clearTimeout(timer);
  }, [loadTree]);

  const requireSavedOrder = () => {
    if (!dirty) return true;
    setIsError(true);
    setMessage(
      "Save the pending hierarchy changes before adding, editing, or changing status.",
    );
    return false;
  };

  const openCreate = (parentId: string | null) => {
    if (!requireSavedOrder()) return;
    setEditing(null);
    setForm(emptyForm(parentId));
    clearFeedback();
    setDialogOpen(true);
  };

  const openEdit = (node: MenuTreeNode) => {
    if (!requireSavedOrder()) return;
    setEditing(node);
    setForm({
      label: node.label,
      routeName: node.routeName,
      routeLocation: node.routeLocation,
      path: node.path || "/",
      externalUrl: node.externalUrl,
      svgIcon: node.svgIcon,
      linkType: node.linkType,
      icon: node.icon,
      image: node.image,
      status: Boolean(node.status),
      parentId: findParentId(tree, node.id),
    });
    clearFeedback();
    setDialogOpen(true);
  };

  const mutateTree = (result: TreeMutationResult) => {
    if (!result.changed) return;
    setTree(result.nodes);
    setDirty(true);
    setIsError(false);
    setMessage("Hierarchy changed locally. Select Save order to persist it.");
  };

  const saveOrder = async () => {
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/${isFrontend ? "menu" : "tree-entity"}/update-menu`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...(isFrontend ? { position_id: positionId } : {}),
            items: orderPayload(tree),
          }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await responseMessage(response, "Menu order could not be saved."),
        );
      }
      setDirty(false);
      setMessage("Menu hierarchy and order saved.");
      await loadTree();
      setMessage("Menu hierarchy and order saved.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Menu order could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const saveItem = async (event: FormEvent) => {
    event.preventDefault();
    const label = form.label.trim();
    if (!label) {
      setIsError(true);
      setMessage("Menu name is required.");
      return;
    }
    if (isFrontend) {
      if (!positionId || !form.path.trim() || !form.svgIcon.trim()) {
        setIsError(true);
        setMessage("Position, path, and SVG icon are required.");
        return;
      }
      if (form.linkType === "internal" && !form.path.trim().startsWith("/")) {
        setIsError(true);
        setMessage("Internal paths must start with /.");
        return;
      }
      if (form.linkType === "external") {
        try {
          new URL(form.externalUrl.trim());
        } catch {
          setIsError(true);
          setMessage("Enter a complete external URL, including https://.");
          return;
        }
      }
    }
    setSaving(true);
    clearFeedback();
    try {
      const basePath = `/api/backend/admin/${isFrontend ? "menu" : "tree-entity"}`;
      const response = await fetch(
        editing ? `${basePath}/${editing.id}` : basePath,
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(
            isFrontend
              ? {
                  position_id: positionId,
                  menu_name: label,
                  path: form.path.trim(),
                  external_url: form.externalUrl.trim() || undefined,
                  sgv_icon: form.svgIcon.trim(),
                  linktype: form.linkType,
                  icon: form.icon.trim() || "fas fa-upload",
                  img: form.image.trim() || undefined,
                  pid: form.parentId,
                  status: form.status,
                }
              : {
                  node_name: label,
                  route_name: form.routeName.trim() || undefined,
                  route_location: form.routeLocation.trim() || undefined,
                  icon: form.icon.trim() || "fas fa-upload",
                  pid: form.parentId,
                  status: form.status,
                },
          ),
        },
      );
      if (!response.ok) {
        throw new Error(
          await responseMessage(response, "Menu item could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      await loadTree();
      setMessage(wasEditing ? "Menu item updated." : "Menu item created.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Menu item could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const applyStatus = async () => {
    if (!pendingStatus) return;
    const nextStatus = !pendingStatus.status;
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/${isFrontend ? "menu" : "tree-entity"}/delete-menu`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: pendingStatus.id, status: nextStatus }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await responseMessage(response, "Menu status could not be updated."),
        );
      }
      setTree((current) =>
        updateNodeStatus(current, pendingStatus.id, nextStatus ? 1 : 0),
      );
      setPendingStatus(null);
      setMessage(nextStatus ? "Menu item restored." : "Menu item deactivated.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Menu status could not be updated.",
      );
    } finally {
      setSaving(false);
    }
  };

  const title = isFrontend ? "Frontend menu setup" : "Admin menu setup";
  const description = isFrontend
    ? "Build position-specific public navigation with nested items, internal or external links, images, status controls, and persistent ordering."
    : "Build the role-aware admin navigation hierarchy, route metadata, API permissions, status, and persistent ordering.";

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Navigation builder"
        title={title}
        description={description}
        icon={ListTree}
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading || saving || (isFrontend && !positionId)}
              onClick={() => openCreate(null)}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#dfe4e8] bg-white px-4 text-sm font-bold disabled:opacity-40"
            >
              <Plus className="size-4" /> Add root item
            </button>
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => void saveOrder()}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white disabled:opacity-40"
            >
              <Save className="size-4" /> {saving ? "Saving…" : "Save order"}
            </button>
          </div>
        }
      />

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <div
          className={`grid gap-4 ${isFrontend ? "md:grid-cols-[minmax(240px,420px)_1fr] md:items-end" : ""}`}
        >
          {isFrontend ? (
            <label className="text-sm font-semibold text-[#37424c]">
              Frontend menu position
              <select
                className="filter-control mt-2"
                value={positionId}
                disabled={saving || dirty}
                onChange={(event) => setPositionId(event.target.value)}
              >
                {!positions.length ? (
                  <option value="">No active position available</option>
                ) : null}
                {positions.map((position) => (
                  <option key={position.id} value={position.id}>
                    {position.name} · {position.slug}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f7f8fa] px-4 py-3 text-sm">
            <p>
              <b>{itemCount}</b> menu {itemCount === 1 ? "item" : "items"} ·
              Inactive items remain visible in red for restoration.
            </p>
            <button
              type="button"
              disabled={loading || saving || dirty}
              onClick={() => void loadTree()}
              className="inline-flex items-center gap-2 font-bold text-[#6550d9] disabled:opacity-40"
            >
              <RefreshCw className="size-4" /> Reload
            </button>
          </div>
        </div>
        {message ? (
          <p
            role={isError ? "alert" : "status"}
            className={`mt-3 text-sm font-semibold ${isError ? "text-red-600" : "text-[#5b6670]"}`}
          >
            {message}
          </p>
        ) : null}
      </section>

      <section
        aria-busy={loading}
        className="rounded-2xl border border-[#dfe4e8] bg-[#f7f8fa] p-3 shadow-sm sm:p-5"
      >
        {loading ? (
          <div className="empty-panel">Loading menu hierarchy…</div>
        ) : null}
        {!loading && !tree.length ? (
          <div className="empty-panel">
            {isFrontend && !positionId
              ? "Create or activate a frontend menu position first."
              : "No menu items yet. Add the first root item."}
          </div>
        ) : null}
        {!loading && tree.length ? (
          <TreeBranch
            nodes={tree}
            mode={mode}
            parentId={null}
            disabled={saving}
            onAddChild={(node) => openCreate(node.id)}
            onEdit={openEdit}
            onStatus={(node) => {
              if (!requireSavedOrder()) return;
              setPendingStatus(node);
            }}
            onMove={(id, direction) =>
              mutateTree(moveSibling(tree, id, direction))
            }
            onIndent={(id) => mutateTree(indentNode(tree, id))}
            onOutdent={(id) => mutateTree(outdentNode(tree, id))}
          />
        ) : null}
      </section>

      {dialogOpen ? (
        <MenuItemDialog
          mode={mode}
          editing={editing}
          parentLabel={form.parentId ? "Selected parent item" : "Root level"}
          form={form}
          saving={saving}
          message={isError ? message : ""}
          setForm={setForm}
          onSubmit={saveItem}
          onClose={() => setDialogOpen(false)}
        />
      ) : null}

      {pendingStatus ? (
        <div
          className="fixed inset-0 z-[80] grid place-items-center bg-black/45 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="menu-status-title"
        >
          <section className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="section-eyebrow">Visibility control</p>
                <h2 id="menu-status-title" className="mt-1 text-xl font-bold">
                  {pendingStatus.status ? "Deactivate" : "Restore"}{" "}
                  {pendingStatus.label}?
                </h2>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setPendingStatus(null)}
                className="icon-action"
                aria-label="Close status confirmation"
              >
                <X className="size-4" />
              </button>
            </div>
            <p className="mt-4 text-sm leading-6 text-[#65727e]">
              {pendingStatus.status
                ? "The item remains in the hierarchy but is hidden from active navigation until restored."
                : "The item becomes active again without losing its current parent or order."}
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setPendingStatus(null)}
                className="pagination-link"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void applyStatus()}
                className={`rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50 ${pendingStatus.status ? "bg-red-600" : "bg-emerald-600"}`}
              >
                {saving
                  ? "Updating…"
                  : pendingStatus.status
                    ? "Deactivate"
                    : "Restore"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function MenuItemDialog({
  mode,
  editing,
  parentLabel,
  form,
  saving,
  message,
  setForm,
  onSubmit,
  onClose,
}: {
  mode: BuilderMode;
  editing: MenuTreeNode | null;
  parentLabel: string;
  form: MenuFormState;
  saving: boolean;
  message: string;
  setForm: (updater: (current: MenuFormState) => MenuFormState) => void;
  onSubmit: (event: FormEvent) => void;
  onClose: () => void;
}) {
  const isFrontend = mode === "frontend";
  return (
    <div className="fixed inset-0 z-[75] overflow-y-auto bg-black/45 p-0 sm:p-4">
      <form
        onSubmit={onSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="menu-item-editor-title"
        className="min-h-full w-full bg-white p-5 shadow-2xl sm:my-6 sm:mx-auto sm:min-h-0 sm:max-w-3xl sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="section-eyebrow">{parentLabel}</p>
            <h2 id="menu-item-editor-title" className="mt-1 text-2xl font-bold">
              {editing ? "Edit" : "Create"} {isFrontend ? "frontend" : "admin"}{" "}
              menu item
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="icon-action"
            aria-label="Close menu item editor"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold sm:col-span-2">
            Menu name
            <input
              autoFocus
              required
              maxLength={160}
              className="filter-control mt-2"
              value={form.label}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  label: event.target.value,
                }))
              }
              placeholder={
                isFrontend ? "e.g. Discover homes" : "e.g. Property management"
              }
            />
          </label>
          {isFrontend ? (
            <>
              <label className="text-sm font-semibold">
                Link type
                <select
                  className="filter-control mt-2"
                  value={form.linkType}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      linkType: event.target.value as LinkType,
                    }))
                  }
                >
                  <option value="internal">Internal route</option>
                  <option value="external">External URL</option>
                </select>
              </label>
              <label className="text-sm font-semibold">
                Internal path
                <input
                  required
                  maxLength={500}
                  className="filter-control mt-2"
                  value={form.path}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      path: event.target.value,
                    }))
                  }
                  placeholder="/search"
                />
              </label>
              {form.linkType === "external" ? (
                <label className="text-sm font-semibold sm:col-span-2">
                  External URL
                  <input
                    required
                    type="url"
                    maxLength={1000}
                    className="filter-control mt-2"
                    value={form.externalUrl}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        externalUrl: event.target.value,
                      }))
                    }
                    placeholder="https://example.com"
                  />
                </label>
              ) : null}
              <label className="text-sm font-semibold">
                SVG icon name or markup
                <input
                  required
                  maxLength={500}
                  className="filter-control mt-2"
                  value={form.svgIcon}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      svgIcon: event.target.value,
                    }))
                  }
                  placeholder="home"
                />
              </label>
              <label className="text-sm font-semibold">
                Image URL (optional)
                <input
                  maxLength={2500000}
                  className="filter-control mt-2"
                  value={form.image}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      image: event.target.value,
                    }))
                  }
                  placeholder="/images/menu/home.webp"
                />
              </label>
              {form.image.trim() &&
              previewableImageSource.test(form.image.trim()) ? (
                <div className="rounded-xl border border-[#dfe4e8] bg-[#f7f8fa] p-3 sm:col-span-2">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#66727d]">
                    Image preview
                  </p>
                  {/* The source builder accepts local, remote, and data URLs; an unoptimized admin-only preview preserves that contract. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={form.image.trim()}
                    alt={`${form.label.trim() || "Menu item"} preview`}
                    className="h-24 w-40 rounded-lg border border-[#dfe4e8] bg-white object-contain"
                  />
                </div>
              ) : null}
            </>
          ) : (
            <>
              <label className="text-sm font-semibold">
                Route name
                <input
                  maxLength={500}
                  className="filter-control mt-2"
                  value={form.routeName}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      routeName: event.target.value,
                    }))
                  }
                  placeholder="admin-panel-properties"
                />
              </label>
              <label className="text-sm font-semibold">
                API permission / route location
                <input
                  maxLength={240}
                  className="filter-control mt-2"
                  value={form.routeLocation}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      routeLocation: event.target.value,
                    }))
                  }
                  placeholder="properties.index"
                />
              </label>
            </>
          )}
          <label className="text-sm font-semibold sm:col-span-2">
            Icon class
            <input
              maxLength={160}
              className="filter-control mt-2"
              value={form.icon}
              onChange={(event) =>
                setForm((current) => ({ ...current, icon: event.target.value }))
              }
              placeholder="fas fa-home"
            />
          </label>
        </div>
        <label className="mt-5 flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4">
          <input
            type="checkbox"
            checked={form.status}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                status: event.target.checked,
              }))
            }
            className="size-4"
          />
          <span>
            <b className="block text-sm">Active item</b>
            <span className="text-xs text-[#7b8793]">
              Inactive records remain available in the builder for later
              restoration.
            </span>
          </span>
        </label>
        {message ? (
          <p role="alert" className="mt-4 text-sm font-semibold text-red-600">
            {message}
          </p>
        ) : null}
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="pagination-link"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save item"}
          </button>
        </div>
      </form>
    </div>
  );
}
