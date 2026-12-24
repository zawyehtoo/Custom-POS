import { useQuery } from "@tanstack/react-query";
import type { NamedDto, Paginated, RoleDto, StoreDto } from "@zawyehtoo/shared";
import { api } from "./api";

/** All stores the user can see (small list), including archived ones. */
export const useStores = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["stores", "all"],
    queryFn: () => api<Paginated<StoreDto>>("/stores", { query: { pageSize: 200 } }).then((r) => r.data),
  });

/** Default roles first, then this business's custom roles. */
export const useRoles = (enabled = true) => useQuery({ enabled, queryKey: ["roles"], queryFn: () => api<RoleDto[]>("/roles") });

/** Categories or brands (small lists, no paging). */
export const useNames = (kind: "categories" | "brands", enabled = true) =>
  useQuery({ enabled, queryKey: [kind], queryFn: () => api<NamedDto[]>(`/${kind}`) });
