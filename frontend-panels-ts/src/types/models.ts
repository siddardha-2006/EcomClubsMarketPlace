export type UserRole = 'super_admin' | 'club_admin' | 'customer';

export type ProductStatus = 'draft' | 'published' | 'archived';

export type OrderDeliveryType = 'in_campus' | 'outside_campus';

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'preparing'
  | 'ready_for_pickup'
  | 'shipped'
  | 'completed'
  | 'cancelled';

export interface Artist {
  id: string;
  club_id: string;
  club_name?: string;
  name: string;
  specialty: string;
  bio: string;
  avatar_url: string | null;
  artwork_urls: string[];
  is_active?: boolean;
  product_count?: number;
  rating_avg?: number;
  rating_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface PublicArtist extends Artist {
  club_name: string;
  club_slug: string;
  product_ids: string[];
}

export interface ArtistPayload {
  id?: string;
  name: string;
  specialty: string;
  bio: string;
  avatar_url?: string | null;
  artwork_urls: string[];
  is_active?: boolean;
}

export interface OrderItem {
  id: string;
  product_id: string | null;
  product_title: string;
  thumbnail_url: string;
  unit_price: number;
  quantity: number;
  artist_id?: string | null;
  artist_name?: string;
  customization_note?: string;
  reference_image_url?: string | null;
  product_rating?: number | null;
  artist_rating?: number | null;
  review_comment?: string;
  rated_at?: string | null;
}

export interface SubmitItemRatingPayload {
  order_item_id: string;
  product_rating: number;
  artist_rating?: number | null;
  review_comment?: string;
}

export interface ProductReview {
  id: string;
  product_rating: number;
  artist_rating: number | null;
  artist_name: string;
  review_comment: string;
  reviewer_name: string;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  user_id: string;
  customer_name: string;
  customer_email: string;
  customer_avatar_url: string | null;
  club_id: string;
  club_name: string;
  club_slug: string;
  club_logo_url: string | null;
  delivery_type: OrderDeliveryType;
  status: OrderStatus;
  total_amount: number;
  shipping_address: string;
  contact_phone: string;
  campus_pickup_note: string;
  delivery_tracking_url: string | null;
  courier_name: string;
  club_notes: string;
  delivery_code?: string | null;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
}

export interface PlaceOrderPayload {
  items: Array<{
    product_id: string;
    quantity: number;
    artist_id?: string | null;
    customization_note?: string;
    reference_image_url?: string | null;
  }>;
  delivery_type: OrderDeliveryType;
  shipping_address?: string;
  contact_phone?: string;
  campus_pickup_note?: string;
}

export interface User {
  user_id: string;
  email: string;
  phone?: string | null;
  full_name: string;
  role: UserRole;
  avatar_url?: string | null;
  club_id: string | null;
  club_name: string | null;
  club_slug: string | null;
  club_logo_url?: string | null;
}

export interface AdminUserRecord {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  club_id: string | null;
  club_name: string | null;
  club_slug: string | null;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UsersListResponseData {
  users: AdminUserRecord[];
  stats: {
    total_users: number;
    customers: number;
    club_admins: number;
    super_admins: number;
    active_users: number;
  };
}

export interface Club {
  id: string;
  name: string;
  slug: string;
  description: string;
  logo_url?: string | null;
  is_active: boolean;
  product_count?: number;
  published_count?: number;
  low_stock_count?: number;
  coordinator_name?: string | null;
  coordinator_email?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  subcategories: string[];
  is_active: boolean;
  sort_order: number;
  product_count?: number;
  created_at: string;
  updated_at: string;
}

export interface PublicCategory {
  id: string;
  name: string;
  slug: string;
  subcategories: string[];
  published_count: number;
}

export interface DashboardStats {
  total_clubs: number;
  active_clubs: number;
  total_products: number;
  published_products: number;
  low_stock_products: number;
  total_users?: number;
  customer_users?: number;
}

export interface Product {
  id: string;
  club_id: string;
  club_name: string;
  club_slug: string;
  category_id: string | null;
  category_name: string;
  category_slug: string;
  subcategory: string;
  title: string;
  slug: string;
  description: string;
  original_price?: number | null;
  price: number;
  stock_quantity: number;
  status: ProductStatus;
  thumbnail_url: string;
  image_urls: string[];
  is_spotlight?: boolean;
  is_highlighted?: boolean;
  is_customizable?: boolean;
  allow_reference_image?: boolean;
  rating_avg?: number;
  rating_count?: number;
  recent_reviews?: ProductReview[];
  artist_ids?: string[];
  artists?: Artist[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicClub {
  id: string;
  name: string;
  slug: string;
  description: string;
  logo_url?: string | null;
  published_count: number;
}

export interface PublicStorefrontData {
  clubs: PublicClub[];
  categories: PublicCategory[];
  products: Product[];
  artists?: PublicArtist[];
}

export interface ProductPayload {
  id?: string;
  club_id?: string;
  category_id?: string | null;
  subcategory?: string;
  title: string;
  description: string;
  original_price?: number | null;
  price: number;
  stock_quantity: number;
  status: ProductStatus;
  image_urls: string[];
  is_spotlight?: boolean;
  is_highlighted?: boolean;
  is_customizable?: boolean;
  allow_reference_image?: boolean;
  rating_avg?: number;
  rating_count?: number;
  recent_reviews?: ProductReview[];
  artist_ids?: string[];
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: unknown;
}

export interface LoginResponseData {
  token: string;
  user: User;
}

export interface ClubsListResponseData {
  clubs: Club[];
  stats: DashboardStats;
}

export interface CreateClubPayload {
  name: string;
  description: string;
  logo_url?: string | null;
  coordinator_name: string;
  coordinator_email: string;
  coordinator_password: string;
}

export interface UpdateClubPayload {
  id: string;
  is_active?: boolean;
  name?: string;
  description?: string;
  logo_url?: string | null;
}

export interface CreateCategoryPayload {
  name: string;
  subcategories: string[];
}

export interface UpdateCategoryPayload {
  id: string;
  name?: string;
  subcategories?: string[];
  is_active?: boolean;
}
