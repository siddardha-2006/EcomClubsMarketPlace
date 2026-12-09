import type {
  ApiResponse,
  Artist,
  ArtistPayload,
  Category,
  Club,
  ClubsListResponseData,
  CreateCategoryPayload,
  CreateClubPayload,
  LoginResponseData,
  Order,
  OrderDeliveryType,
  OrderStatus,
  PlaceOrderPayload,
  Product,
  ProductPayload,
  ProductStatus,
  PublicStorefrontData,
  SubmitItemRatingPayload,
  UpdateCategoryPayload,
  UpdateClubPayload,
  User,
  UsersListResponseData,
} from '../types/models';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export const TOKEN_STORAGE_KEY = 'campus_club_jwt';
export const USER_STORAGE_KEY = 'campus_club_user';
export const CUSTOMER_TOKEN_STORAGE_KEY = 'campus_club_customer_jwt';
export const CUSTOMER_USER_STORAGE_KEY = 'campus_club_customer_user';

export type PanelScope = 'admin' | 'club';

export interface ProductFilters {
  club_id?: string;
  category_id?: string;
  status?: ProductStatus | '';
  placement?: 'spotlight' | 'highlighted' | '';
  is_customizable?: 'true' | 'false' | '';
  search?: string;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const headers = new Headers(options.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiError(`Server returned an unexpected response (${response.status}).`, response.status);
  }

  if (!response.ok || !payload.success) {
    if (response.status === 401) {
      window.dispatchEvent(new CustomEvent('campus-auth-expired'));
    }
    throw new ApiError(payload.message || `Request failed with status ${response.status}.`, response.status);
  }

  return payload.data as T;
}

export async function loginRequest(email: string, password: string): Promise<LoginResponseData> {
  return request<LoginResponseData>('/api/auth/login.php', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchCurrentUser(): Promise<{ user: User }> {
  return request<{ user: User }>('/api/auth/login.php', {
    method: 'GET',
  });
}

async function customerRequest<T>(path: string, options: RequestInit = {}, explicitToken?: string | null): Promise<T> {
  const token = explicitToken ?? localStorage.getItem(CUSTOMER_TOKEN_STORAGE_KEY);
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiError(`Server returned an unexpected response (${response.status}).`, response.status);
  }

  if (!response.ok || !payload.success) {
    throw new ApiError(payload.message || `Request failed with status ${response.status}.`, response.status);
  }

  return payload.data as T;
}

export async function customerLoginRequest(identifier: string, password: string): Promise<LoginResponseData> {
  return customerRequest<LoginResponseData>('/api/auth/customer.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'login', identifier, password }),
  });
}

export async function customerRegisterRequest(
  fullName: string,
  email: string,
  phone: string,
  password: string
): Promise<LoginResponseData> {
  return customerRequest<LoginResponseData>('/api/auth/customer.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'register', full_name: fullName, email, phone, password }),
  });
}

export async function fetchCurrentCustomer(token: string): Promise<{ user: User }> {
  return customerRequest<{ user: User }>('/api/auth/customer.php', { method: 'GET' }, token);
}

export async function updateCustomerProfile(
  payload: { full_name?: string; phone?: string; avatar_url?: string | null },
  token?: string | null
): Promise<{ user: User }> {
  return customerRequest<{ user: User }>(
    '/api/auth/customer.php',
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function fetchOwnClubProfile(): Promise<{ club: Club }> {
  return request<{ club: Club }>('/api/club/profile.php', { method: 'GET' });
}

export async function updateOwnClubProfile(payload: {
  logo_url?: string | null;
  description?: string;
}): Promise<{ club: Club }> {
  return request<{ club: Club }>('/api/club/profile.php', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchClubArtists(clubId?: string): Promise<{ artists: Artist[] }> {
  const qs = clubId ? `?club_id=${encodeURIComponent(clubId)}` : '';
  return request<{ artists: Artist[] }>(`/api/club/artists.php${qs}`, { method: 'GET' });
}

export async function createClubArtist(payload: ArtistPayload): Promise<{ artist: Artist }> {
  return request<{ artist: Artist }>('/api/club/artists.php', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateClubArtist(
  payload: Partial<ArtistPayload> & { id: string }
): Promise<{ artist: Artist }> {
  return request<{ artist: Artist }>('/api/club/artists.php', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteClubArtist(id: string): Promise<{ deleted_id: string }> {
  return request<{ deleted_id: string }>(`/api/club/artists.php?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchAdminUsers(filters: {
  role?: string;
  search?: string;
} = {}): Promise<UsersListResponseData> {
  const params = new URLSearchParams();
  if (filters.role) params.set('role', filters.role);
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  const qs = params.toString();
  const url = qs ? `/api/admin/users.php?${qs}` : '/api/admin/users.php';
  return request<UsersListResponseData>(url, { method: 'GET' });
}

export async function toggleAdminUserStatus(
  id: string,
  is_active: boolean
): Promise<{ user: { id: string; is_active: boolean } }> {
  return request<{ user: { id: string; is_active: boolean } }>('/api/admin/users.php', {
    method: 'PATCH',
    body: JSON.stringify({ id, is_active }),
  });
}

export async function fetchCustomerOrders(): Promise<{ orders: Order[] }> {
  return customerRequest<{ orders: Order[] }>('/api/orders/customer.php', { method: 'GET' });
}

export async function placeCustomerOrders(
  payload: PlaceOrderPayload
): Promise<{ orders: Order[] }> {
  return customerRequest<{ orders: Order[] }>('/api/orders/customer.php', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateCustomerOrderDelivery(payload: {
  id: string;
  delivery_type: OrderDeliveryType;
  shipping_address?: string;
  contact_phone?: string;
  campus_pickup_note?: string;
}): Promise<{ order: Order }> {
  return customerRequest<{ order: Order }>('/api/orders/customer.php', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function submitCustomerItemRating(
  payload: SubmitItemRatingPayload
): Promise<{ order: Order }> {
  return customerRequest<{ order: Order }>('/api/orders/ratings.php', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchClubOrders(filters: {
  status?: OrderStatus | '';
  delivery_type?: OrderDeliveryType | '';
  search?: string;
} = {}): Promise<{ orders: Order[] }> {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.delivery_type) params.set('delivery_type', filters.delivery_type);
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  const qs = params.toString();
  const url = qs ? `/api/club/orders.php?${qs}` : '/api/club/orders.php';
  return request<{ orders: Order[] }>(url, { method: 'GET' });
}

export async function updateClubOrder(payload: {
  id: string;
  status?: OrderStatus;
  delivery_tracking_url?: string | null;
  courier_name?: string;
  campus_pickup_note?: string;
  club_notes?: string;
  delivery_code?: string;
}): Promise<{ order: Order }> {
  return request<{ order: Order }>('/api/club/orders.php', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchClubsAndStats(): Promise<ClubsListResponseData> {
  return request<ClubsListResponseData>('/api/admin/clubs.php', {
    method: 'GET',
  });
}

export async function createClub(payload: CreateClubPayload): Promise<{ club: Club }> {
  return request<{ club: Club }>('/api/admin/clubs.php', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateClub(payload: UpdateClubPayload): Promise<{ club: Club }> {
  return request<{ club: Club }>('/api/admin/clubs.php', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchCategories(): Promise<{ categories: Category[] }> {
  return request<{ categories: Category[] }>('/api/admin/categories.php', {
    method: 'GET',
  });
}

export async function createCategory(payload: CreateCategoryPayload): Promise<{ category: Category }> {
  return request<{ category: Category }>('/api/admin/categories.php', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateCategory(payload: UpdateCategoryPayload): Promise<{ category: Category }> {
  return request<{ category: Category }>('/api/admin/categories.php', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

function productEndpoint(scope: PanelScope): string {
  return scope === 'admin' ? '/api/admin/products.php' : '/api/club/products.php';
}

export async function fetchProducts(scope: PanelScope, filters: ProductFilters = {}): Promise<{ products: Product[] }> {
  const params = new URLSearchParams();
  if (scope === 'admin' && filters.club_id) {
    params.set('club_id', filters.club_id);
  }
  if (filters.category_id) {
    params.set('category_id', filters.category_id);
  }
  if (scope === 'admin' && filters.placement) {
    params.set('placement', filters.placement);
  }
  if (filters.status) {
    params.set('status', filters.status);
  }
  if (filters.is_customizable) {
    params.set('is_customizable', filters.is_customizable);
  }
  if (filters.search?.trim()) {
    params.set('search', filters.search.trim());
  }

  const qs = params.toString();
  const url = qs ? `${productEndpoint(scope)}?${qs}` : productEndpoint(scope);
  return request<{ products: Product[] }>(url, { method: 'GET' });
}

export async function createProduct(scope: PanelScope, payload: ProductPayload): Promise<{ product: Product }> {
  return request<{ product: Product }>(productEndpoint(scope), {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateProduct(
  scope: PanelScope,
  payload: Partial<ProductPayload> & { id: string }
): Promise<{ product: Product }> {
  return request<{ product: Product }>(productEndpoint(scope), {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export interface StorefrontFetchResult {
  notModified: boolean;
  data?: PublicStorefrontData;
  etag?: string | null;
}

export async function fetchPublicStorefront(filters: { club_slug?: string; search?: string } = {}): Promise<PublicStorefrontData> {
  const params = new URLSearchParams();
  if (filters.club_slug) {
    params.set('club_slug', filters.club_slug);
  }
  if (filters.search?.trim()) {
    params.set('search', filters.search.trim());
  }
  const qs = params.toString();
  const url = qs ? `/api/public/storefront.php?${qs}` : '/api/public/storefront.php';
  return request<PublicStorefrontData>(url, { method: 'GET' });
}

export async function fetchPublicStorefrontConditional(
  filters: { club_slug?: string; search?: string } = {},
  ifNoneMatch?: string | null
): Promise<StorefrontFetchResult> {
  const params = new URLSearchParams();
  if (filters.club_slug) {
    params.set('club_slug', filters.club_slug);
  }
  if (filters.search?.trim()) {
    params.set('search', filters.search.trim());
  }
  const qs = params.toString();
  const url = qs ? `/api/public/storefront.php?${qs}` : '/api/public/storefront.php';

  const headers = new Headers();
  if (ifNoneMatch) {
    headers.set('If-None-Match', ifNoneMatch);
  }

  const response = await fetch(`${API_BASE_URL}${url}`, {
    method: 'GET',
    headers,
    cache: 'no-cache',
  });

  if (response.status === 304) {
    return { notModified: true, etag: response.headers.get('ETag') ?? ifNoneMatch ?? null };
  }

  let payload: ApiResponse<PublicStorefrontData> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<PublicStorefrontData>;
  } catch {
    throw new ApiError(`Server returned an unexpected response (${response.status}).`, response.status);
  }

  if (!response.ok || !payload.success || !payload.data) {
    throw new ApiError(payload?.message || `Request failed with status ${response.status}.`, response.status);
  }

  return {
    notModified: false,
    data: payload.data,
    etag: response.headers.get('ETag'),
  };
}

export async function deleteProduct(scope: PanelScope, id: string): Promise<{ deleted_id: string }> {
  return request<{ deleted_id: string }>(`${productEndpoint(scope)}?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
