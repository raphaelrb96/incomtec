'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  addUserFavorite,
  getUserCart,
  getUserFavorites,
  removeUserFavorite,
  saveUserCart,
  type CartItemRecord,
  type FavoriteRecord,
} from '@/lib/firestore/consumerService';

export interface QuickProductPayload {
  id: string;
  sku: string;
  mpn: string;
  name: string;
  manufacturer: string;
  unitPrice: number;
  moq?: number;
  inStock?: boolean;
  folder?: string;
}

interface CommerceContextValue {
  cartItems: CartItemRecord[];
  favoriteItems: Array<FavoriteRecord & { id: string }>;
  cartCount: number;
  favoritesCount: number;
  isCartDrawerOpen: boolean;
  isFavoritesDrawerOpen: boolean;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  openFavoritesDrawer: () => void;
  closeFavoritesDrawer: () => void;
  addToCart: (product: QuickProductPayload, quantity?: number) => Promise<void>;
  updateCartQty: (id: string, delta: number) => Promise<void>;
  removeFromCart: (id: string) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleFavorite: (product: QuickProductPayload) => Promise<void>;
  removeFavoriteById: (id: string) => Promise<void>;
  isFavorite: (skuOrMpn: string) => boolean;
}

const CommerceContext = createContext<CommerceContextValue | undefined>(undefined);

export function CommerceProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, openAuthModal } = useAuth();
  const [cartItems, setCartItems] = useState<CartItemRecord[]>([]);
  const [favoriteItems, setFavoriteItems] = useState<Array<FavoriteRecord & { id: string }>>([]);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [isFavoritesDrawerOpen, setIsFavoritesDrawerOpen] = useState(false);

  useEffect(() => {
    if (!firebaseUser) {
      setCartItems([]);
      setFavoriteItems([]);
      return;
    }
    getUserCart(firebaseUser.uid).then(setCartItems);
    getUserFavorites(firebaseUser.uid).then(setFavoriteItems);
  }, [firebaseUser]);

  const performAddToCart = async (
    uid: string,
    product: QuickProductPayload,
    quantity = 1
  ) => {
    const qtyToAdd = Math.max(product.moq ?? 1, quantity);
    setCartItems((prev) => {
      const existing = prev.find((i) => i.id === product.id || i.mpn === product.mpn);
      const next = existing
        ? prev.map((i) =>
            i.id === existing.id ? { ...i, quantity: i.quantity + qtyToAdd } : i
          )
        : [
            ...prev,
            {
              id: product.id,
              mpn: product.mpn,
              name: product.name,
              unitPrice: product.unitPrice,
              quantity: qtyToAdd,
              moq: product.moq ?? 1,
            },
          ];
      saveUserCart(uid, next).catch(() => {});
      return next;
    });
    setIsFavoritesDrawerOpen(false);
    setIsCartDrawerOpen(true);
  };

  const addToCart = async (product: QuickProductPayload, quantity = 1) => {
    if (!firebaseUser) {
      openAuthModal(() => {
        // Após autenticação, usuário pode confirmar no drawer/estado sincronizado
        setIsCartDrawerOpen(true);
      });
      return;
    }
    await performAddToCart(firebaseUser.uid, product, quantity);
  };

  const updateCartQty = async (id: string, delta: number) => {
    const next = cartItems.map((item) => {
      if (item.id !== id) return item;
      return { ...item, quantity: Math.max(item.moq || 1, item.quantity + delta) };
    });
    setCartItems(next);
    if (firebaseUser) await saveUserCart(firebaseUser.uid, next);
  };

  const removeFromCart = async (id: string) => {
    const next = cartItems.filter((item) => item.id !== id);
    setCartItems(next);
    if (firebaseUser) await saveUserCart(firebaseUser.uid, next);
  };

  const isFavorite = (skuOrMpn: string) =>
    favoriteItems.some((f) => f.sku === skuOrMpn || f.mpn === skuOrMpn || f.id === skuOrMpn);

  const toggleFavorite = async (product: QuickProductPayload) => {
    if (!firebaseUser) {
      openAuthModal(() => {
        setIsFavoritesDrawerOpen(true);
      });
      return;
    }

    const existing = favoriteItems.find(
      (f) => f.sku === product.sku || f.mpn === product.mpn
    );
    if (existing) {
      setFavoriteItems((prev) => prev.filter((f) => f.id !== existing.id));
      await removeUserFavorite(firebaseUser.uid, existing.id);
    } else {
      const createdId = await addUserFavorite(firebaseUser.uid, {
        sku: product.sku,
        mpn: product.mpn,
        name: product.name,
        manufacturer: product.manufacturer,
        unitPrice: product.unitPrice,
        inStock: product.inStock ?? true,
        folder: product.folder || 'Favoritos Rápidos',
      });
      setFavoriteItems((prev) => [
        ...prev,
        {
          id: createdId,
          userId: firebaseUser.uid,
          sku: product.sku,
          mpn: product.mpn,
          name: product.name,
          manufacturer: product.manufacturer,
          unitPrice: product.unitPrice,
          inStock: product.inStock ?? true,
          folder: product.folder || 'Favoritos Rápidos',
        },
      ]);
      setIsCartDrawerOpen(false);
      setIsFavoritesDrawerOpen(true);
    }
  };

  const removeFavoriteById = async (id: string) => {
    setFavoriteItems((prev) => prev.filter((f) => f.id !== id));
    if (firebaseUser) await removeUserFavorite(firebaseUser.uid, id);
  };

  const clearCart = async () => {
    setCartItems([]);
    if (firebaseUser) await saveUserCart(firebaseUser.uid, []);
  };

  const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  const favoritesCount = favoriteItems.length;

  return (
    <CommerceContext.Provider
      value={{
        cartItems,
        favoriteItems,
        cartCount,
        favoritesCount,
        isCartDrawerOpen,
        isFavoritesDrawerOpen,
        openCartDrawer: () => {
          setIsFavoritesDrawerOpen(false);
          setIsCartDrawerOpen(true);
        },
        closeCartDrawer: () => setIsCartDrawerOpen(false),
        openFavoritesDrawer: () => {
          setIsCartDrawerOpen(false);
          setIsFavoritesDrawerOpen(true);
        },
        closeFavoritesDrawer: () => setIsFavoritesDrawerOpen(false),
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        toggleFavorite,
        removeFavoriteById,
        isFavorite,
      }}
    >
      {children}
    </CommerceContext.Provider>
  );
}

export function useCommerce() {
  const ctx = useContext(CommerceContext);
  if (!ctx) {
    throw new Error('useCommerce deve ser usado dentro de CommerceProvider');
  }
  return ctx;
}
