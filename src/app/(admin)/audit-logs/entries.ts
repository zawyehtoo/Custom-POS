import { PAYMENT_METHOD_LABELS, type AuditLogDto, type PaymentMethod } from "@zawyehtoo/shared";
import { formatKs } from "@/lib/forms";

/** Every action the API records, grouped for the filter. An unknown one still shows, humanized. */
export const ACTION_GROUPS: { label: string; actions: Record<string, string> }[] = [
  {
    label: "Sign-in and passwords",
    actions: {
      "auth.login": "Signed in",
      "auth.logout": "Signed out",
      "auth.login_failed": "Sign-in failed",
      "auth.locked": "Account locked",
      "auth.password_changed": "Password changed",
      "auth.password_reset_requested": "Password reset requested",
      "auth.password_reset": "Password reset by email",
    },
  },
  {
    label: "Products",
    actions: {
      "product.created": "Product created",
      "product.updated": "Product updated",
      "product.archived": "Product archived",
      "product.restored": "Product restored",
      "product.imported": "Products imported",
      "variant.created": "Variant created",
      "variant.updated": "Variant updated",
      "barcode.added": "Barcode added",
      "barcode.removed": "Barcode removed",
      "category.created": "Category created",
      "category.updated": "Category updated",
      "brand.created": "Brand created",
      "brand.updated": "Brand updated",
    },
  },
  {
    label: "Stock",
    actions: {
      "inventory.received": "Stock received",
      "inventory.adjusted": "Stock adjusted",
      "inventory.opening": "Opening stock entered",
      "inventory.threshold_set": "Low-stock level changed",
    },
  },
  {
    label: "Sales and customers",
    actions: {
      "sale.completed": "Sale completed",
      "customer.created": "Customer created",
      "customer.updated": "Customer updated",
    },
  },
  {
    label: "Registers and cash",
    actions: {
      "session.opened": "Register opened",
      "session.closed": "Register closed",
      "session.force_closed": "Register force closed",
      "cash.paid_in": "Cash paid in",
      "cash.paid_out": "Cash paid out",
      "register.created": "Register created",
      "register.updated": "Register updated",
      "register.archived": "Register archived",
    },
  },
  {
    label: "Employees and roles",
    actions: {
      "user.created": "Employee created",
      "user.updated": "Employee updated",
      "user.roles_changed": "Employee roles changed",
      "user.activated": "Employee activated",
      "user.deactivated": "Employee deactivated",
      "user.password_reset_by_admin": "Password reset by a manager",
      "role.created": "Role created",
      "role.updated": "Role updated",
      "role.activated": "Role activated",
      "role.deactivated": "Role deactivated",
    },
  },
  {
    label: "Business",
    actions: {
      "organization.created": "Business created",
      "organization.updated": "Business updated",
      "settings.updated": "Settings changed",
      "payment_method.updated": "Payment method changed",
      "store.created": "Store created",
      "store.updated": "Store updated",
      "store.archived": "Store archived",
    },
  },
];
const ACTIONS: Record<string, string> = Object.assign({}, ...ACTION_GROUPS.map((g) => g.actions));

export const RESOURCES: Record<string, string> = {
  Brand: "Brand",
  Organization: "Business",
  CashMovement: "Cash movement",
  Category: "Category",
  Customer: "Customer",
  User: "Employee",
  PaymentMethodSetting: "Payment method",
  Product: "Product",
  Register: "Register",
  RegisterSession: "Register session",
  Role: "Role",
  Sale: "Sale",
  InventoryReceipt: "Stock receipt",
  Store: "Store",
  ProductVariant: "Variant",
};

/** "lowStockThreshold" / "auth.login_failed" → "Low stock threshold" / "Auth login failed". */
const humanize = (key: string) => {
  const words = key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[._]/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const actionLabel = (action: string) => ACTIONS[action] ?? humanize(action);
export const resourceLabel = (type: string) => RESOURCES[type] ?? humanize(type);

type Fields = Record<string, unknown>;
/** Only role changes store a bare list; its "before" side also carries role names, dropped so both sides compare. */
const fields = (v: unknown): Fields =>
  Array.isArray(v) ? { roles: v.map((r: Fields) => ({ roleId: r.roleId, storeId: r.storeId ?? null })) } : v && typeof v === "object" ? (v as Fields) : {};

/** Names for the ids stored in entries, as far as the viewer may load them. */
export type Names = ReadonlyMap<string, string>;

/** What the entry is about: the record's own name if the entry holds one, else its current name. */
export function subject(e: AuditLogDto, names: Names): string | null {
  const f = { ...fields(e.before), ...fields(e.after) };
  for (const key of ["name", "number", "register", "identifier", "sku", "code"]) if (typeof f[key] === "string" && f[key]) return f[key];
  if (e.resourceType === "PaymentMethodSetting" && e.resourceId) return PAYMENT_METHOD_LABELS[e.resourceId as PaymentMethod] ?? e.resourceId;
  return (e.resourceId && names.get(e.resourceId)) || null;
}

/** Names the entries hold themselves, for viewers (an accountant) who may not list employees or roles. */
export const recordedNames = (entries: AuditLogDto[]) =>
  entries.flatMap((e): [string, string][] => {
    const name = fields(e.after).name;
    return [
      ...(e.actor ? [[e.actor.id, e.actor.name] as [string, string]] : []),
      ...(e.resourceId && typeof name === "string" ? [[e.resourceId, name] as [string, string]] : []),
      ...(Array.isArray(e.before) ? e.before.flatMap((r: Fields): [string, string][] => (typeof r.role === "string" ? [[String(r.roleId), r.role]] : [])) : []),
    ];
  });

const MONEY = /^(price|cost|unitCost|amount|total|openingCash|countedCash|expectedCash|difference|cashRoundingIncrement|cashSales|paidIn|paidOut)$/;
const FIELD_LABELS: Record<string, string> = {
  sku: "SKU",
  categoryId: "Category",
  brandId: "Brand",
  roleId: "Role",
  storeId: "Store",
  productId: "Product",
  variantId: "Variant",
  sessionId: "Register session",
  imageKey: "Image",
  isActive: "Active",
};
const fieldLabel = (key: string) => FIELD_LABELS[key] ?? humanize(key);

const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/;

const isEmpty = (v: unknown) => v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function show(key: string, v: unknown, names: Names): string {
  if (isEmpty(v)) return "—";
  if (typeof v === "boolean" || v === "true" || v === "false") return String(v) === "true" ? "Yes" : "No";
  if (Array.isArray(v)) return v.map((x) => show(key, x, names)).join("\n");
  if (v && typeof v === "object") {
    // A stock line that names its item doesn't need the id as well.
    return Object.entries(v)
      .filter(([k, x]) => !isEmpty(x) && !(k === "variantId" && "item" in v))
      .map(([k, x]) => `${fieldLabel(k)}: ${show(k, x, names)}`)
      .join(", ");
  }
  const text = String(v);
  if (MONEY.test(key) && !Number.isNaN(Number(text))) return formatKs(text);
  if (names.has(text)) return names.get(text)!;
  if (UUID.test(text)) return `#${text.slice(0, 8)}`;
  return /^[A-Z][A-Z_]+$/.test(text) && /status|reason|method|type/i.test(key) ? humanize(text) : text;
}

export interface Change {
  label: string;
  /** Only when an old value was replaced. */
  before?: string;
  value: string;
}

/**
 * The fields of a created or removed record, or only the changed ones of an update. An update may
 * store just the fields it was sent, so a field missing from `after` was left alone, not cleared.
 */
export function changes(e: AuditLogDto, names: Names): Change[] {
  const before = fields(e.before);
  const after = fields(e.after);
  if (isEmpty(e.before) || isEmpty(e.after)) {
    return Object.entries({ ...before, ...after })
      .filter(([, v]) => !isEmpty(v))
      .map(([key, v]) => ({ label: fieldLabel(key), value: show(key, v, names) }));
  }
  return Object.keys(after).flatMap((key) => {
    const [b, a] = [before[key], after[key]];
    if (same(b, a)) return [];
    // Lists (a role's permissions, an employee's roles): what was taken away and what was added.
    if (Array.isArray(b) && Array.isArray(a)) {
      return [
        { label: `${fieldLabel(key)} removed`, list: b.filter((x) => !a.some((y) => same(x, y))) },
        { label: `${fieldLabel(key)} added`, list: a.filter((x) => !b.some((y) => same(x, y))) },
      ].flatMap(({ label, list }) => (list.length ? [{ label, value: show(key, list, names) }] : []));
    }
    return [{ label: fieldLabel(key), before: show(key, b, names), value: show(key, a, names) }];
  });
}

/** Where the record can be opened, with the permission its page needs. */
export function recordLink(e: AuditLogDto): { href: string; permission: "product.view" | "customer.view" | "user.view" | "store.view" | "sale.view" | "inventory.view" | "register.view_history" } | null {
  const id = e.resourceId;
  if (!id) return null;
  const after = fields(e.after);
  if (e.action.startsWith("inventory.") && e.resourceType !== "InventoryReceipt" && e.storeId) {
    const lines = Array.isArray(after.lines) ? (after.lines as Fields[]) : [{ variantId: id }];
    const variant = lines.length === 1 ? `&variantId=${String(lines[0].variantId)}` : "";
    return { href: `/inventory/movements?storeId=${e.storeId}${variant}`, permission: "inventory.view" };
  }
  if (e.resourceType === "CashMovement") return { href: `/sessions/${String(after.sessionId)}`, permission: "register.view_history" };
  switch (e.resourceType) {
    case "Product":
      return { href: `/products/${id}`, permission: "product.view" };
    case "Customer":
      return { href: `/customers/${id}`, permission: "customer.view" };
    case "User":
      return { href: `/employees/${id}`, permission: "user.view" };
    case "Role":
      return { href: `/roles/${id}`, permission: "user.view" };
    case "Store":
      return { href: `/stores/${id}`, permission: "store.view" };
    case "Sale":
      return { href: `/sales/${id}`, permission: "sale.view" };
    case "RegisterSession":
      return { href: `/sessions/${id}`, permission: "register.view_history" };
    case "InventoryReceipt":
      return { href: `/inventory/receipts/${id}`, permission: "inventory.view" };
    default:
      return null;
  }
}
