import { api } from '@/lib/api'
import type {
  Item, Variant, ActivityFeedEntry, AuditLog, Store, Branch,
  PaginatedResponse, CreateItemDTO, UpdateItemDTO,
  CreateVariantDTO, UpdateVariantDTO, BulkVariantUpdate, VariantProperty,
  TeamUser, CreateUserDTO, UpdateUserDTO,
  BranchTeamSummary, UserRosterEntry,
  StoreCreateDTO, StoreUpdateDTO, BranchCreateDTO, BranchUpdateDTO,
  Sale, SaleCreateDTO, DashboardAnalytics
} from '@/types'

// ─── Auth ──────────────────────────────────────────────────────────────────

export const authApi = {
  login: (username: string, password: string) =>
    api.post<{
      access_token: string; user_id: string; user_name: string
      role: string; store_id: string; allowed_branch_ids: string[]
    }>('/auth/login', { username, password }).then(r => r.data),
}

// ─── Stores & Branches ─────────────────────────────────────────────────────

export const storesApi = {
  list:     ()           => api.get<Store[]>('/stores').then(r => r.data),
  branches: (storeId: string) =>
    api.get<Branch[]>(`/stores/${storeId}/branches`).then(r => r.data),
}

/** Admin-only store/branch mutations (scoped to JWT store on PATCH). */
export const orgApi = {
  createStore: (dto: StoreCreateDTO) => api.post<Store>('/stores', dto).then(r => r.data),
  updateStore: (storeId: string, dto: StoreUpdateDTO) =>
    api.patch<Store>(`/stores/${storeId}`, dto).then(r => r.data),
  createBranch: (storeId: string, dto: BranchCreateDTO) =>
    api.post<Branch>(`/stores/${storeId}/branches`, dto).then(r => r.data),
  updateBranch: (branchId: string, dto: BranchUpdateDTO) =>
    api.patch<Branch>(`/branches/${branchId}`, dto).then(r => r.data),
}

// ─── Users (manager / admin) ───────────────────────────────────────────────

export const usersApi = {
  list: () => api.get<TeamUser[]>('/users').then(r => r.data),
  branchSummary: (branchId: string) =>
    api.get<BranchTeamSummary>('/users/branch-summary', { params: { branch_id: branchId } }).then(r => r.data),
  branchRoster: (branchId: string) =>
    api.get<UserRosterEntry[]>('/users/branch-roster', { params: { branch_id: branchId } }).then(r => r.data),
  create: (dto: CreateUserDTO) => api.post<TeamUser>('/users', dto).then(r => r.data),
  update: (id: string, dto: UpdateUserDTO) =>
    api.patch<TeamUser>(`/users/${id}`, dto).then(r => r.data),
  remove: (id: string) => api.delete(`/users/${id}`),
}

// ─── Items ─────────────────────────────────────────────────────────────────

export const itemsApi = {
  list:   (branchId: string) =>
    api.get<Item[]>(`/items/branch/${branchId}`).then(r => r.data),
  get:    (id: string) =>
    api.get<Item>(`/items/${id}`).then(r => r.data),
  create: (dto: CreateItemDTO) =>
    api.post<Item>('/items', dto).then(r => r.data),
  update: (id: string, dto: UpdateItemDTO) =>
    api.patch<Item>(`/items/${id}`, dto).then(r => r.data),
  delete: (id: string) =>
    api.delete(`/items/${id}`),
}

// ─── Variants ──────────────────────────────────────────────────────────────

export const variantsApi = {
  list:   (itemId: string) =>
    api.get<Variant[]>(`/items/${itemId}/variants`).then(r => r.data),
  get:    (variantId: string) =>
    api.get<Variant>(`/variants/${variantId}`).then(r => r.data),
  create: (itemId: string, dto: CreateVariantDTO) =>
    api.post<Variant>(`/items/${itemId}/variants`, dto).then(r => r.data),
  update: (variantId: string, dto: UpdateVariantDTO) =>
    api.patch<Variant>(`/variants/${variantId}`, dto).then(r => r.data),
  delete: (variantId: string) =>
    api.delete(`/variants/${variantId}`),
  bulkUpdate: (itemId: string, updates: BulkVariantUpdate[]) =>
    api.patch<Variant[]>(`/items/${itemId}/variants/bulk`, { updates }).then(r => r.data),
  addProperty: (variantId: string, prop: VariantProperty) =>
    api.put<Variant>(`/variants/${variantId}/properties`, prop).then(r => r.data),
  modifyProperty: (variantId: string, key: string, value: string) =>
    api.patch<Variant>(`/variants/${variantId}/properties/${key}`, { key, value }).then(r => r.data),
  removeProperty: (variantId: string, key: string) =>
    api.delete<Variant>(`/variants/${variantId}/properties/${key}`).then(r => r.data),
}

// ─── Audit & Feed ──────────────────────────────────────────────────────────

export const auditApi = {
  feed: (params: { branch_id?: string; user_id?: string; item_id?: string; page?: number; limit?: number }) =>
    api.get<PaginatedResponse<ActivityFeedEntry>>('/activity-feed', { params }).then(r => r.data),
  entityHistory: (entityId: string, page = 1, limit = 20) =>
    api.get<PaginatedResponse<AuditLog>>(`/audit/entity/${entityId}`, { params: { page, limit } }).then(r => r.data),
  rollback: (requestId: string) =>
    api.post(`/audit/rollback/${requestId}`).then(r => r.data),
}

// ─── Sales & Analytics ─────────────────────────────────────────────────────

export const salesApi = {
  analytics: (params: { branch_id?: string; days?: number; start_date?: string; end_date?: string; user_id?: string }) =>
    api.get<DashboardAnalytics>('/sales/analytics', { params }).then(r => r.data),
  list: (params: { branch_id?: string }) =>
    api.get<Sale[]>('/sales', { params }).then(r => r.data),
  create: (dto: SaleCreateDTO) =>
    api.post<Sale>('/sales', dto).then(r => r.data),
}
