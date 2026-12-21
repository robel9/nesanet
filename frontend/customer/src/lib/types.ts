export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  image: string | null;
  product_count: number;
}

export interface ProductImage {
  id: number;
  image: string;
  image_url: string;
  alt_text: string;
  is_primary: boolean;
  display_order: number;
}

export interface ProductVariant {
  id: number;
  size: string;
  color: string;
  color_hex: string;
  variant_sku: string;
  price_override_etb: string | null;
  unit_price_etb: string;
  is_active: boolean;
  available_quantity: number;
  is_in_stock: boolean;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  category: number;
  category_name: string;
  category_slug: string;
  short_description: string;
  description?: string;
  price_etb: string;
  discount_price_etb: string | null;
  effective_price_etb: string;
  is_featured: boolean;
  is_new_arrival: boolean;
  is_trending: boolean;
  is_best_seller: boolean;
  primary_image: string | null;
  images: ProductImage[];
  total_available_stock: number;
  available_sizes: string[];
  available_colors: { color: string; color_hex: string }[];
  variants?: ProductVariant[];
}

export interface CartItem {
  id: number;
  product_id: number;
  product_name: string;
  product_slug: string;
  variant: number;
  size: string;
  color: string;
  color_hex: string;
  variant_sku: string;
  quantity: number;
  unit_price_etb: string;
  subtotal_etb: string;
  available_quantity: number;
  image_url: string;
}

export interface Cart {
  id: number;
  session_key: string;
  items: CartItem[];
  subtotal_etb: string;
  total_items: number;
}

export interface StoreSettings {
  store_name: string;
  tagline: string;
  logo_url: string | null;
  brand_primary_color: string;
  brand_accent_color: string;
  influencer_name: string;
  influencer_handle: string;
  influencer_bio: string;
  influencer_image_url: string | null;
  store_description: string;
  store_phone: string;
  whatsapp_number: string;
  instagram_url: string;
  tiktok_url: string;
  telegram_url: string;
  store_address: string;
  default_delivery_fee_etb: string;
  free_delivery_threshold_etb: string;
  supported_delivery_areas: { city: string; area: string; fee_etb: number }[];
  business_hours: string;
  currency: string;
  payment_methods_config: any;
  promo_banners: { id: string; eyebrow: string; title: string; subtitle: string; cta_text: string; cta_href: string; active: boolean }[];
  testimonials: { id: string; name: string; handle: string; area: string; quote: string }[];
}

export interface Order {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_alt_phone?: string;
  city: string;
  sub_city: string;
  specific_address?: string;
  location_instructions?: string;
  order_notes?: string;
  status: string;
  status_display: string;
  payment_method: string;
  payment_status: string;
  subtotal_etb: string;
  delivery_fee_etb: string;
  discount_etb: string;
  total_etb: string;
  items_count: number;
  items_summary: string;
  cancellation_requested: boolean;
  cancellation_reason?: string;
  rejection_reason?: string;
  created_at: string;
  updated_at: string;
  items?: {
    id: number;
    product_name: string;
    product_sku: string;
    size: string;
    color: string;
    unit_price_etb: string;
    quantity: number;
    subtotal_etb: string;
    image_url: string;
  }[];
  status_history?: {
    id: number;
    from_status: string;
    to_status: string;
    changed_by_name: string | null;
    note: string;
    created_at: string;
  }[];
  delivery_assignment?: {
    delivery_worker_name: string;
    delivery_worker_phone: string;
    status: string;
    assigned_at: string;
    delivered_at: string | null;
  } | null;
}
