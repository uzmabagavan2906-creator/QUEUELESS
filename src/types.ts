/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  description: string;
  category: string;
  image?: string;
  available: boolean;
}

export interface Stall {
  id: string;
  name: string;
  vendorId: string;
  phone: string;
  location: string;
  socialLinks?: {
    instagram?: string;
    facebook?: string;
  };
  menu: MenuItem[];
  prepTimeMinutes: number;
  status: 'unverified' | 'new' | 'verified' | 'peoples_love' | 'rejected';
  registrationType: 'manual' | 'qr';
  tags: string[]; // e.g., 'Quick Prep', 'Top Rated', 'Trending'
  likes: number;
  minDeliveryTime?: number;
  maxDeliveryTime?: number;
  qrUrl: string;
  totalOrders: number;
  rating: number;
  reviewCount: number;
  createdAt: number;
}

export interface OrderItem {
  itemId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  number: number; // For pickup display (e.g., #23)
  stallId: string;
  stallName: string;
  userId: string;
  userName: string;
  userPhone: string;
  items: OrderItem[];
  subtotal: number;
  platformFee: number;
  tax: number;
  total: number;
  status: 'pending' | 'preparing' | 'ready' | 'delivered' | 'cancelled';
  pickupTime: number; // Timestamp
  createdAt: number;
  paymentId?: string;
  paymentStatus: 'pending' | 'completed' | 'failed';
  deliveredAt?: number;
}

export interface Review {
  id: string;
  stallId: string;
  userId: string;
  userName: string;
  rating: number; // 1-5
  comment: string;
  orderId: string;
  createdAt: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  favorites: string[]; // Stall IDs
  role: 'customer' | 'vendor' | 'admin';
}
