// ─── Domain ────────────────────────────────────────────────────────────────

export interface Item {
  id: string
  name: string
  brand: string
  category: string
  product_code: string
  branch_id: string
  is_deleted: boolean
  created_at: string
  updated_at: string
}

export interface VariantProperty {
  key: string
  value: string
}

export interface Variant {
  id: string
  variant_name: string
  selling_price: number
  cost_price: number
  quantity: number
  properties: VariantProperty[]
  item_id: string
  branch_id: string
  is_deleted: boolean
  created_at: string
  updated_at: string
}

// ─── Audit ─────────────────────────────────────────────────────────────────

export type ActionType = 'CREATE' | 'UPDATE' | 'DELETE'
export type EntityType = 'Item' | 'Variant' | 'Sale' | 'Other'

export interface AttributeChange {
  attribute: string
  old_value: unknown
  new_value: unknown
}

export interface AuditLog {
  id: string
  user_id: string
  user_name: string
  branch_id?: string
  store_id?: string
  action: ActionType
  entity_type: EntityType
  entity_id: string
  item_id: string
  changes: AttributeChange[]
  timestamp: string
  request_id: string
}

export interface ActivityVariantSummary {
  variant_id: string
  variant_name: string
  changes: AttributeChange[]
}

export interface ActivityFeedEntry {
  group_key: string
  user_id: string
  user_name: string
  action: ActionType
  entity_type: EntityType
  item_id: string
  item_name: string
  window_start: string
  window_end: string
  item_changes: AttributeChange[]
  variant_changes: ActivityVariantSummary[]
  summary: string
}

// ─── API ───────────────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
  total_pages: number
}

// ─── Auth ──────────────────────────────────────────────────────────────────

export interface User {
  user_id: string
  user_name: string
  role: string
  store_id: string
  allowed_branch_ids: string[]
  access_token: string
}

/** User record from /users (no password). */
export interface TeamUser {
  id: string
  username: string
  full_name: string
  email: string
  role: string
  store_id: string | null
  allowed_branch_ids: string[]
  is_active: boolean
  created_at: string
}

/** Active staff/managers assigned to a branch (from /users/branch-summary). */
export interface BranchTeamSummary {
  branch_id: string
  staff_count: number
  manager_count: number
}

/** Slim roster row for managers (no email or full name). */
export interface UserRosterEntry {
  id: string
  username: string
  role: string
  allowed_branch_ids: string[]
  is_active: boolean
}

export interface CreateUserDTO {
  username: string
  password: string
  full_name: string
  email: string
  role: string
  allowed_branch_ids: string[]
}

export interface UpdateUserDTO {
  full_name?: string
  email?: string
  password?: string
  role?: string
  allowed_branch_ids?: string[]
  is_active?: boolean
}

// ─── Store / Branch ────────────────────────────────────────────────────────

export interface Store {
  id: string
  name: string
  owner_name: string
  email: string
  phone: string
  address: string
  is_active?: boolean
}

export interface Branch {
  id: string
  name: string
  address: string
  city: string
  phone: string
  manager_name: string
  store_id: string
  is_active?: boolean
}

export interface StoreCreateDTO {
  name: string
  owner_name: string
  email: string
  phone: string
  address: string
}

export interface StoreUpdateDTO {
  name?: string
  owner_name?: string
  email?: string
  phone?: string
  address?: string
  is_active?: boolean
}

export interface BranchCreateDTO {
  name: string
  address: string
  city: string
  phone: string
  manager_name: string
}

export interface BranchUpdateDTO {
  name?: string
  address?: string
  city?: string
  phone?: string
  manager_name?: string
  is_active?: boolean
}

// ─── DTOs ──────────────────────────────────────────────────────────────────

export interface CreateItemDTO {
  name: string
  brand: string
  category: string
  product_code: string
  branch_id: string
}

export interface UpdateItemDTO {
  name?: string
  brand?: string
  category?: string
  product_code?: string
}

export interface CreateVariantDTO {
  variant_name: string
  selling_price: number
  cost_price: number
  quantity: number
  properties: VariantProperty[]
  branch_id: string
}

export interface UpdateVariantDTO {
  variant_name?: string
  selling_price?: number
  cost_price?: number
  quantity?: number
}

export interface BulkVariantUpdate {
  variant_id: string
  updates: UpdateVariantDTO
}


// ─── Sales ─────────────────────────────────────────────────────────────────

export interface SaleItem {
  item_id: string
  item_name: string
  item_category?: string
  variant_id: string
  variant_name: string
  quantity: number
  unit_price: number
  total_price: number
}

export interface Sale {
  id: string
  branch_id: string
  branch_name?: string
  store_id: string
  store_name?: string
  items: SaleItem[]
  total_amount: number
  payment_method: string
  customer_name?: string
  created_at: string
}

export interface SaleCreateDTO {
  branch_id: string
  branch_name?: string
  items: SaleItem[]
  total_amount: number
  payment_method: string
  customer_name?: string
}

export interface SalesAnalyticsSummary {
  date: string
  total_sales: number
  order_count: number
}

export interface TopItem {
  name: string
  quantity: number
  revenue: number
}

export interface PaymentMethodSummary {
  method: string
  count: number
  revenue: number
}

export interface CategorySummary {
  category: string
  count: number
  revenue: number
}

export interface DashboardAnalytics {
  total_revenue: number
  total_orders: number
  daily_sales: SalesAnalyticsSummary[]
  top_items: TopItem[]
  category_breakdown: CategorySummary[]
  payment_breakdown: PaymentMethodSummary[]
  recent_sales: Sale[]
}
