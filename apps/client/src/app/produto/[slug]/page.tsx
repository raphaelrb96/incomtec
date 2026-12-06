'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ChevronRight,
  Copy,
  Check,
  ShoppingCart,
  Heart,
  FileText,
  Truck,
  ShieldCheck,
  Package,
  Download,
  Minus,
  Plus,
} from 'lucide-react';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';
import { useCommerce } from '@/contexts/CommerceContext';
import { getProductBySlugOrId, type RealProductItem } from '@/lib/firestore/catalogService';

export default function ProdutoDetalhePage() {
  const params = useParams<{ slug: string }>();
  const { addToCart, toggleFavorite, isFavorite } = useCommerce();

  const [product, setProduct] = useState<RealProductItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [copiedMpn, setCopiedMpn] = useState(false);
  const [activeTab, setActiveTab] = useState<'specs' | 'docs' | 'commercial'>('specs');
  const [cep, setCep] = useState('');
  const [shippingEstimate, setShippingEstimate] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.slug) return;
    getProductBySlugOrId(params.slug)
      .then((item) => {
        setProduct(item);
        if (item?.moq) setQuantity(item.moq);
      })
      .finally(() => setLoading(false));
  }, [params?.slug]);

  const handleCopyMpn = () => {
    if (!product) return;
    navigator.clipboard?.writeText(product.partNumber);
    setCopiedMpn(true);
    setTimeout(() => setCopiedMpn(false), 2000);
  };

  const handleCalcShipping = (e: React.FormEvent) => {
    e.preventDefault();
    if (cep.replace(/\D/g, '').length === 8) {
      setShippingEstimate('Entrega estimada em 2 a 4 dias úteis · Transportadora ou Expresso');
    }
  };

  if (loading) {
    return (
      <ThemeTokenInjector>
        <div className="min-h-screen bg-slate-50 flex flex-col">
          <DynamicHeader />
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
            Carregando detalhes do produto...
          </div>
          <DynamicFooter />
        </div>
      </ThemeTokenInjector>
    );
  }

  if (!product) {
    return (
      <ThemeTokenInjector>
        <div className="min-h-screen bg-slate-50 flex flex-col">
          <DynamicHeader />
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <Package className="w-12 h-12 text-amber-500" />
            <h1 className="text-xl font-black text-slate-900">Produto não encontrado</h1>
            <p className="text-sm text-slate-500 max-w-md">
              Este SKU ou Part Number pode estar sob encomenda. Solicite uma cotação direta com nossa engenharia.
            </p>
            <div className="flex items-center gap-3">
              <Link
                href="/pesquisa"
                className="px-5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700"
              >
                Voltar à pesquisa
              </Link>
              <Link
                href={`/cotacoes/nova?mpn=${encodeURIComponent(params?.slug || '')}`}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold"
              >
                Solicitar Cotação (RFQ)
              </Link>
            </div>
          </div>
          <DynamicFooter />
        </div>
      </ThemeTokenInjector>
    );
  }

  const gallery = product.gallery && product.gallery.length > 0 ? product.gallery : [];
  const effectiveUnitPrice = (() => {
    const base = product.promotionalPrice ?? product.basePrice;
    if (!product.tierPrices || product.tierPrices.length === 0) return base;
    const sorted = [...product.tierPrices].sort((a, b) => b.minQuantity - a.minQuantity);
    const matched = sorted.find((t) => quantity >= t.minQuantity);
    return matched ? matched.unitPrice : base;
  })();

  const pixPrice = effectiveUnitPrice * 0.97;
  const fav = isFavorite(product.sku) || isFavorite(product.partNumber);

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        {/* Breadcrumb */}
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-2 text-xs text-slate-500 flex-wrap">
            <Link href="/" className="hover:text-amber-600">
              Início
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
            <Link href="/categorias" className="hover:text-amber-600">
              Categorias
            </Link>
            {product.categoryName && product.categorySlug && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                <Link
                  href={`/categorias/${encodeURIComponent(product.categorySlug)}`}
                  className="hover:text-amber-600"
                >
                  {product.categoryName}
                </Link>
              </>
            )}
            <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
            <span className="font-mono font-semibold text-slate-800">{product.partNumber}</span>
          </div>
        </div>

        {/* Conteúdo 3 Zonas */}
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex-1 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Zona 1: Galeria */}
            <div className="lg:col-span-4 space-y-3">
              <div className="aspect-square rounded-2xl bg-white border border-slate-200 p-6 flex items-center justify-center overflow-hidden shadow-sm">
                {gallery[selectedImage] ? (
                  <img
                    src={gallery[selectedImage]}
                    alt={product.name}
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <Package className="w-20 h-20 text-slate-300" />
                )}
              </div>

              {gallery.length > 1 && (
                <div className="grid grid-cols-4 gap-2">
                  {gallery.map((imgUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedImage(idx)}
                      className={`aspect-square rounded-xl bg-white border p-1.5 flex items-center justify-center cursor-pointer ${
                        idx === selectedImage
                          ? 'border-amber-500 ring-2 ring-amber-500/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <img src={imgUrl} alt="" className="max-h-full max-w-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Zona 2: Informações Técnicas */}
            <div className="lg:col-span-4 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-zinc-900 text-amber-400">
                    {product.manufacturerName}
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {typeof product.stockQuantity === 'number' && product.stockQuantity > 0
                      ? `Pronta entrega (${product.stockQuantity} un.)`
                      : 'Disponível / Sob consulta'}
                  </span>
                </div>

                <h1 className="text-xl sm:text-2xl font-black text-slate-900 leading-snug">
                  {product.name}
                </h1>

                <div className="flex items-center gap-3 text-xs font-mono text-slate-500 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyMpn}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-800 font-bold cursor-pointer transition"
                  >
                    MPN: {product.partNumber}
                    {copiedMpn ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <span>SKU: {product.sku}</span>
                </div>
              </div>

              {product.description && (
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {product.description}
                </p>
              )}

              {product.specifications && product.specifications.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Resumo Técnico
                  </h2>
                  <dl className="divide-y divide-slate-100 text-xs">
                    {product.specifications.slice(0, 5).map((spec, idx) => (
                      <div key={idx} className="py-2 flex items-center justify-between gap-2">
                        <dt className="text-slate-500">{spec.name}</dt>
                        <dd className="font-bold text-slate-900 text-right">
                          {spec.value} {spec.unit || ''}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>

            {/* Zona 3: Buy Box */}
            <div className="lg:col-span-4">
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-md space-y-5 sticky top-36">
                {effectiveUnitPrice > 0 ? (
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase text-emerald-600">
                      Preço à vista no Pix (3% OFF)
                    </span>
                    <p className="text-3xl font-black text-slate-900">
                      R$ {pixPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <p className="text-xs text-slate-500">
                      ou R$ {effectiveUnitPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} no Boleto ou Cartão
                    </p>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
                    Item sob cotação técnica — solicite proposta personalizada abaixo.
                  </div>
                )}

                {/* Tabela Escalonada */}
                {product.tierPrices && product.tierPrices.length > 0 && (
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="bg-slate-50 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      Preços por Volume
                    </div>
                    <div className="divide-y divide-slate-100 text-xs">
                      {product.tierPrices.map((tier) => (
                        <div
                          key={tier.minQuantity}
                          className={`px-3 py-2 flex items-center justify-between ${
                            quantity >= tier.minQuantity ? 'bg-amber-50/70 font-bold' : ''
                          }`}
                        >
                          <span>{tier.minQuantity}+ unidades</span>
                          <span>
                            R$ {tier.unitPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quantidade */}
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-700 block">Quantidade</span>
                    <span className="text-[10px] text-slate-400">Mínimo (MOQ): {product.moq} un.</span>
                  </div>
                  <div className="flex items-center border border-slate-300 rounded-xl bg-slate-50">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(product.moq, q - 1))}
                      className="p-2.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={product.moq}
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(Math.max(product.moq, Number(e.target.value || product.moq)))
                      }
                      className="w-14 text-center text-sm font-bold bg-transparent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      className="p-2.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Botões de Ação */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      addToCart(
                        {
                          id: product.id,
                          sku: product.sku,
                          mpn: product.partNumber,
                          name: product.name,
                          manufacturer: product.manufacturerName,
                          unitPrice: effectiveUnitPrice,
                          moq: product.moq,
                        },
                        quantity
                      )
                    }
                    className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer transition"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    Adicionar ao Carrinho
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={`/cotacoes/nova?mpn=${encodeURIComponent(product.partNumber)}`}
                      className="py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-amber-400 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Cotar Volume
                    </Link>

                    <button
                      type="button"
                      onClick={() =>
                        toggleFavorite({
                          id: product.id,
                          sku: product.sku,
                          mpn: product.partNumber,
                          name: product.name,
                          manufacturer: product.manufacturerName,
                          unitPrice: effectiveUnitPrice,
                        })
                      }
                      className={`py-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                        fav
                          ? 'bg-rose-50 border-rose-200 text-rose-600'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-rose-300 hover:text-rose-600'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5" />
                      {fav ? 'Favoritado' : 'Favoritar'}
                    </button>
                  </div>
                </div>

                {/* Calculadora de Frete */}
                <form onSubmit={handleCalcShipping} className="pt-4 border-t border-slate-100 space-y-2">
                  <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-amber-600" />
                    Simular Prazo e Frete (CEP)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={cep}
                      onChange={(e) => setCep(e.target.value)}
                      placeholder="00000-000"
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                  {shippingEstimate && (
                    <p className="text-[11px] text-emerald-700 font-medium">{shippingEstimate}</p>
                  )}
                </form>

                <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-1">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  Procedência garantida + NF-e (DANFE e XML) inclusos.
                </div>
              </div>
            </div>
          </div>

          {/* Abas Inferiores: Especificações & Documentos */}
          <section className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="flex items-center gap-1 border-b border-slate-200 px-4 pt-3">
              {[
                { id: 'specs', label: 'Especificações Técnicas' },
                { id: 'docs', label: 'Datasheets & Documentos' },
                { id: 'commercial', label: 'Faturamento & Garantia' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as 'specs' | 'docs' | 'commercial')}
                  className={`px-4 py-2.5 text-xs font-extrabold border-b-2 transition cursor-pointer ${
                    activeTab === t.id
                      ? 'border-amber-500 text-amber-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-6">
              {activeTab === 'specs' && (
                product.specifications && product.specifications.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 divide-y divide-slate-100 text-xs">
                    {product.specifications.map((spec, idx) => (
                      <div key={idx} className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500 font-medium">{spec.name}</span>
                        <span className="font-bold text-slate-900">
                          {spec.value} {spec.unit || ''}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Especificações técnicas detalhadas disponíveis mediante solicitação ou datasheet oficial.
                  </p>
                )
              )}

              {activeTab === 'docs' && (
                product.documents && product.documents.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {product.documents.map((docItem, idx) => (
                      <a
                        key={idx}
                        href={docItem.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-4 rounded-xl border border-slate-200 hover:border-amber-400 flex items-center justify-between gap-3 transition"
                      >
                        <span className="text-xs font-bold text-slate-800 truncate">
                          {docItem.title}
                        </span>
                        <Download className="w-4 h-4 text-amber-600 shrink-0" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Nenhum documento anexado ainda para este item.
                  </p>
                )
              )}

              {activeTab === 'commercial' && (
                <div className="text-xs text-slate-600 space-y-2 leading-relaxed">
                  <p>
                    <strong>Pagamentos aceitos:</strong> Pix Instantâneo (3% de desconto), Boleto Bancário, Cartão de Crédito e Saldo da Carteira Digital com pagamento seguro.
                  </p>
                  <p>
                    <strong>Documentação Fiscal:</strong> Emissão de NF-e com download de DANFE e XML diretamente na área <em>Meus Pedidos</em>.
                  </p>
                </div>
              )}
            </div>
          </section>
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}
