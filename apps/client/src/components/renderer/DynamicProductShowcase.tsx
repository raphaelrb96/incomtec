'use client';

import Link from 'next/link';
import { ShoppingCart, FileText, Heart, Zap } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import { Button } from '@/components/ui/Button';

export function DynamicProductShowcase() {
  const { config } = useSiteConfig();
  const { featuredProducts, theme } = config;

  if (!featuredProducts.isVisible) return null;

  const discountFactor = 1 - featuredProducts.pixDiscountPercent / 100;

  return (
    <section id="vitrine" className="bg-white border-y border-slate-200 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5" /> {featuredProducts.eyebrowText}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              {featuredProducts.title}
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <Link href="/favoritos" className="text-slate-600 hover:text-rose-600 inline-flex items-center gap-1">
              <Heart className="w-4 h-4" /> Ver Favoritos
            </Link>
            <span className="text-slate-300">|</span>
            <Link href="/carrinho" className="text-amber-600 hover:text-amber-700 inline-flex items-center gap-1">
              <ShoppingCart className="w-4 h-4" /> Ir para o Carrinho
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {featuredProducts.items
            .filter((p) => p.isVisible)
            .map((product) => {
              const pixPrice = product.price * discountFactor;
              return (
                <div
                  key={product.sku}
                  className="group bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg hover:border-amber-300 transition-all flex flex-col overflow-hidden"
                >
                  <div className="relative h-52 bg-white p-5 flex items-center justify-center border-b border-slate-100">
                    <span className="absolute top-3 left-3 text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {product.stockLabel}
                    </span>
                    <span className="absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      {product.brand}
                    </span>
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <p className="text-[11px] font-mono font-semibold text-slate-400">
                        MPN: {product.mpn}
                      </p>
                      <h3 className="text-sm font-bold text-slate-900 mt-1 line-clamp-2">
                        {product.name}
                      </h3>
                    </div>

                    <div className="space-y-3">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="flex items-baseline justify-between">
                          <span className="text-lg font-extrabold text-slate-900">
                            R$ {pixPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          {featuredProducts.showPixDiscountBadge && (
                            <span className="text-[11px] font-bold text-emerald-600">
                              no Pix ({featuredProducts.pixDiscountPercent}% OFF)
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          ou R$ {product.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} faturado ·{' '}
                          <strong className="text-amber-700">{product.tierNote}</strong>
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <Link href="/carrinho" className="block">
                          <Button
                            style={{ backgroundColor: theme.goldPrimary, color: '#09090b' }}
                            className="w-full text-xs py-2.5 font-bold inline-flex items-center justify-center gap-1.5"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            Comprar
                          </Button>
                        </Link>
                        <Link href="/cotacoes/nova" className="block">
                          <Button
                            variant="outline"
                            className="w-full text-xs py-2.5 inline-flex items-center justify-center gap-1.5"
                          >
                            <FileText className="w-3.5 h-3.5 text-amber-600" />
                            Cotar
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </section>
  );
}
