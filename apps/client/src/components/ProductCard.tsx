'use client';

import React from 'react';
import Link from 'next/link';
import { ShoppingCart, FileText, CheckCircle2 } from 'lucide-react';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { formatCurrency } from '@/lib/utils';
import { Product } from '@/types/catalog';

interface ProductCardProps {
  product: Partial<Product>;
  onAddToCart?: (sku: string) => void;
  onRequestQuote?: (sku: string) => void;
}

export function ProductCard({ product, onAddToCart, onRequestQuote }: ProductCardProps) {
  const primaryTierPrice = product.tierPrices?.[0]?.unitPrice || product.basePrice || 0;
  const bestTierPrice = product.tierPrices && product.tierPrices.length > 1 
    ? product.tierPrices[product.tierPrices.length - 1] 
    : null;

  return (
    <div className="bg-[#27272a] border border-zinc-300/80 rounded-xl hover:border-[#9b111e]/60 hover:shadow-lg hover:shadow-rose-900/5 transition-all duration-200 flex flex-col justify-between p-4 relative group">
      <div>
        {/* Topo do Card: Fabricante & Part Number */}
        <div className="flex justify-between items-start gap-2 mb-2">
          <span className="text-xs font-bold text-[#9b111e] tracking-tight uppercase truncate">
            {product.manufacturerName && product.manufacturerName.toUpperCase() !== 'FABRICANTE'
              ? product.manufacturerName
              : 'Fabricante Homologado'}
          </span>
          <Badge variant={product.status === 'published' ? 'industrial' : 'neutral'}>
            {product.status === 'published' ? 'Em Estoque' : 'Sob Encomenda'}
          </Badge>
        </div>

        {/* Part Number (MPN) em Destaque */}
        <Link href={`/produto/${product.slug || product.sku}`} className="block">
          <h4 className="text-sm font-black text-zinc-900 group-hover:text-[#9b111e] transition truncate">
            {product.partNumber || product.sku}
          </h4>
          <p className="text-xs text-zinc-600 line-clamp-2 mt-1 leading-snug">
            {product.name}
          </p>
        </Link>

        {/* Especificações Rápidas */}
        {product.specifications && product.specifications.length > 0 && (
          <div className="my-2.5 bg-white/80 p-2.5 rounded-lg text-[11px] space-y-1 border border-zinc-200">
            {product.specifications.slice(0, 3).map((spec, i) => (
              <div key={i} className="flex justify-between text-zinc-600">
                <span className="font-medium text-zinc-500">{spec.name}:</span>
                <span className="text-zinc-800 font-mono font-medium">{spec.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bloco de Preços Escalonados (Tiered Pricing) */}
      <div className="mt-3 pt-3 border-t border-zinc-300/60">
        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-[10px] text-zinc-600 uppercase tracking-wider block">A partir de</span>
            <span className="text-base font-black text-zinc-900 font-mono">
              {formatCurrency(primaryTierPrice)}
            </span>
          </div>

          {bestTierPrice && (
            <div className="text-right">
              <span className="text-[10px] text-[#9b111e] font-medium block">
                Acima de {bestTierPrice.minQuantity} un:
              </span>
              <span className="text-xs font-bold text-[#9b111e] font-mono">
                {formatCurrency(bestTierPrice.unitPrice)}
              </span>
            </div>
          )}
        </div>

        {/* Ações Rápidas */}
        <div className="grid grid-cols-2 gap-2 mt-3.5">
          <Button 
            variant="outline" 
            size="sm" 
            className="w-full text-xs font-medium"
            onClick={() => onRequestQuote?.(product.sku!)}
          >
            <FileText className="w-3.5 h-3.5 mr-1 text-[#9b111e]" />
            Cotação
          </Button>
          <Button 
            variant="default" 
            size="sm" 
            className="w-full text-xs font-bold"
            onClick={() => onAddToCart?.(product.sku!)}
          >
            <ShoppingCart className="w-3.5 h-3.5 mr-1" />
            Comprar
          </Button>
        </div>
      </div>
    </div>
  );
}
