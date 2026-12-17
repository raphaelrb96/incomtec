'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ChevronRight,
  Copy,
  Check,
  ShoppingCart,
  Zap,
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
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import {
  getProductBySlugOrId,
  getRealProducts,
  getRealTaxonomy,
  type RealCategoryItem,
  type RealDepartmentItem,
  type RealProductItem,
} from '@/lib/firestore/catalogService';

export default function ProdutoDetalhePage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { addToCart, toggleFavorite, isFavorite } = useCommerce();
  const { config } = useSiteConfig();
  const pixPercent = config.featuredProducts.pixDiscountPercent || 5;

  const [product, setProduct] = useState<RealProductItem | null>(null);
  const [deptNode, setDeptNode] = useState<RealDepartmentItem | null>(null);
  const [catNode, setCatNode] = useState<RealCategoryItem | null>(null);
  const [subNode, setSubNode] = useState<RealCategoryItem | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<RealProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [copiedMpn, setCopiedMpn] = useState(false);
  const [activeTab, setActiveTab] = useState<'specs' | 'docs' | 'commercial'>('specs');
  const [cep, setCep] = useState('');
  const [shippingEstimate, setShippingEstimate] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.slug) return;
    Promise.all([
      getProductBySlugOrId(params.slug),
      getRealProducts(500),
      getRealTaxonomy(),
    ])
      .then(([item, all, tax]) => {
        setProduct(item);
        if (item?.moq) setQuantity(item.moq);
        if (!item) return;

        const catMap = new Map<string, RealCategoryItem>();
        tax.categories.forEach((c) => {
          catMap.set(c.id.toLowerCase(), c);
          catMap.set(c.slug.toLowerCase(), c);
        });
        const deptMap = new Map<string, RealDepartmentItem>();
        tax.departments.forEach((d) => {
          deptMap.set(d.id.toLowerCase(), d);
          deptMap.set(d.slug.toLowerCase(), d);
        });

        const resolveHierarchy = (p: RealProductItem) => {
          const directCat =
            (p.categoryId && catMap.get(p.categoryId.toLowerCase())) ||
            (p.categorySlug && catMap.get(p.categorySlug.toLowerCase())) ||
            null;
          const directSub =
            (p.subcategoryId && catMap.get(p.subcategoryId.toLowerCase())) ||
            (p.subcategorySlug && catMap.get(p.subcategorySlug.toLowerCase())) ||
            null;

          let resolvedSub: RealCategoryItem | null = directSub;
          let resolvedCat: RealCategoryItem | null = directCat;

          if (directCat?.parentId) {
            resolvedSub = directCat;
            resolvedCat = catMap.get(directCat.parentId.toLowerCase()) || null;
          }

          const resolvedDeptId =
            p.departmentId || resolvedCat?.departmentId || directCat?.departmentId;
          const resolvedDept =
            (resolvedDeptId && deptMap.get(resolvedDeptId.toLowerCase())) ||
            (p.departmentSlug && deptMap.get(p.departmentSlug.toLowerCase())) ||
            null;

          return { resolvedDept, resolvedCat, resolvedSub };
        };

        const currentH = resolveHierarchy(item);
        setDeptNode(currentH.resolvedDept);
        setCatNode(currentH.resolvedCat);
        setSubNode(currentH.resolvedSub);

        const scored = all
          .filter((p) => p.id !== item.id)
          .map((p) => {
            const h = resolveHierarchy(p);
            let score = 0;

            if (
              currentH.resolvedSub &&
              h.resolvedSub &&
              h.resolvedSub.id === currentH.resolvedSub.id
            ) {
              score += 100;
            }
            if (
              currentH.resolvedCat &&
              h.resolvedCat &&
              h.resolvedCat.id === currentH.resolvedCat.id
            ) {
              score += 50;
            } else if (
              item.categoryId &&
              p.categoryId &&
              item.categoryId === p.categoryId
            ) {
              score += 50;
            } else if (
              item.categorySlug &&
              p.categorySlug &&
              item.categorySlug === p.categorySlug
            ) {
              score += 50;
            }
            if (
              currentH.resolvedDept &&
              h.resolvedDept &&
              h.resolvedDept.id === currentH.resolvedDept.id
            ) {
              score += 20;
            }
            if (
              score > 0 &&
              item.manufacturerName &&
              item.manufacturerName !== 'INCOMTEC' &&
              p.manufacturerName === item.manufacturerName
            ) {
              score += 10;
            }

            return { p, score };
          })
          .filter((entry) => entry.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 4)
          .map((entry) => entry.p);

        setRelatedProducts(scored);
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
        <div className="min-h-screen bg-[#fafaf9] flex flex-col">
          <DynamicHeader />
          <div className="flex-1 flex items-center justify-center text-sm text-zinc-500">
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
        <div className="min-h-screen bg-[#fafaf9] flex flex-col">
          <DynamicHeader />
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <Package className="w-12 h-12 text-[#9b111e]" />
            <h1 className="text-xl font-black text-zinc-900">Produto não encontrado</h1>
            <p className="text-sm text-zinc-500 max-w-md">
              Este SKU ou Part Number pode estar sob encomenda. Solicite uma cotação direta com nossa engenharia.
            </p>
            <div className="flex items-center gap-3">
              <Link
                href="/pesquisa"
                className="px-5 py-2.5 rounded-xl bg-white border border-zinc-300 text-xs font-bold text-zinc-700"
              >
                Voltar à pesquisa
              </Link>
              <Link
                href={`/cotacoes/nova?mpn=${encodeURIComponent(params?.slug || '')}`}
                className="px-5 py-2.5 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold"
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

  const pixPrice = effectiveUnitPrice * (1 - pixPercent / 100);
  const fav = isFavorite(product.sku) || isFavorite(product.partNumber);

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-[#fafaf9] flex flex-col text-zinc-900">
        <DynamicHeader />

        {/* Breadcrumb */}
        <div className="bg-white border-b border-zinc-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-2 text-xs text-zinc-500 flex-wrap">
            <Link href="/" className="hover:text-[#9b111e]">
              Início
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
            <Link href="/produtos" className="hover:text-[#9b111e]">
              Produtos
            </Link>
            {(deptNode || (product.departmentName && product.departmentSlug)) && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-zinc-300" />
                <Link
                  href={`/produtos?departamento=${encodeURIComponent(
                    deptNode?.slug || product.departmentSlug || ''
                  )}`}
                  className="hover:text-[#9b111e]"
                >
                  {deptNode?.name || product.departmentName}
                </Link>
              </>
            )}
            {(catNode || (product.categoryName && product.categorySlug)) && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-zinc-300" />
                <Link
                  href={`/produtos?${
                    deptNode?.slug
                      ? `departamento=${encodeURIComponent(deptNode.slug)}&`
                      : ''
                  }categoria=${encodeURIComponent(
                    catNode?.slug || product.categorySlug || ''
                  )}`}
                  className="hover:text-[#9b111e]"
                >
                  {catNode?.name || product.categoryName}
                </Link>
              </>
            )}
            {(subNode || (product.subcategoryName && product.subcategorySlug)) && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-zinc-300" />
                <Link
                  href={`/produtos?${
                    deptNode?.slug
                      ? `departamento=${encodeURIComponent(deptNode.slug)}&`
                      : ''
                  }${
                    catNode?.slug
                      ? `categoria=${encodeURIComponent(catNode.slug)}&`
                      : ''
                  }subcategoria=${encodeURIComponent(
                    subNode?.slug || product.subcategorySlug || ''
                  )}`}
                  className="hover:text-[#9b111e]"
                >
                  {subNode?.name || product.subcategoryName}
                </Link>
              </>
            )}
            <ChevronRight className="w-3.5 h-3.5 text-zinc-300" />
            <span className="font-mono font-semibold text-zinc-800">{product.partNumber}</span>
          </div>
        </div>

        {/* Conteúdo 3 Zonas */}
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex-1 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Zona 1: Galeria */}
            <div className="lg:col-span-4 space-y-3">
              <div className="aspect-square rounded-2xl bg-white border border-zinc-200 p-6 flex items-center justify-center overflow-hidden shadow-sm">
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
                          ? 'border-[#9b111e] ring-2 ring-[#9b111e]/20'
                          : 'border-zinc-200 hover:border-zinc-300'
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
                  <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-white text-[#9b111e]">
                    {product.manufacturerName}
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {typeof product.stockQuantity === 'number' && product.stockQuantity > 0
                      ? `Pronta entrega (${product.stockQuantity} un.)`
                      : 'Disponível / Sob consulta'}
                  </span>
                </div>

                <h1 className="text-xl sm:text-2xl font-black text-zinc-900 leading-snug">
                  {product.name}
                </h1>

                <div className="flex items-center gap-3 text-xs font-mono text-zinc-500 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyMpn}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 text-zinc-700 hover:text-rose-800 font-bold cursor-pointer transition"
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
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  {product.description}
                </p>
              )}

              {product.specifications && product.specifications.length > 0 && (
                <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-2">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500">
                    Resumo Técnico
                  </h2>
                  <dl className="divide-y divide-zinc-100 text-xs">
                    {product.specifications.slice(0, 5).map((spec, idx) => (
                      <div key={idx} className="py-2 flex items-center justify-between gap-2">
                        <dt className="text-zinc-500">{spec.name}</dt>
                        <dd className="font-bold text-zinc-900 text-right">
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
              <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-md space-y-5 sticky top-36">
                {effectiveUnitPrice > 0 ? (
                  <div className="space-y-2 pb-2 border-b border-zinc-100">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        {pixPercent}% OFF no Pix
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-700">
                        Economize R${' '}
                        {((effectiveUnitPrice - pixPrice) * quantity).toLocaleString('pt-BR', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                    <p className="text-3xl font-black text-zinc-900 tracking-tight">
                      R$ {pixPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      <span className="text-xs font-semibold text-zinc-500 ml-1.5">no Pix</span>
                    </p>
                    <p className="text-xs text-zinc-600">
                      ou <strong className="text-zinc-900">R$ {effectiveUnitPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong> no cartão (em até 12x de R${' '}
                      {(effectiveUnitPrice / 12).toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                      )
                    </p>
                    {quantity > 1 && (
                      <p className="text-[11px] font-bold text-[#9b111e] pt-1">
                        Total para {quantity} un.: R${' '}
                        {(pixPrice * quantity).toLocaleString('pt-BR', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{' '}
                        no Pix
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
                    Item sob cotação técnica — solicite proposta personalizada abaixo.
                  </div>
                )}

                {/* Tabela Escalonada */}
                {product.tierPrices && product.tierPrices.length > 0 && (
                  <div className="rounded-xl border border-zinc-200 overflow-hidden">
                    <div className="bg-[#fafaf9] px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-zinc-500">
                      Preços por Volume
                    </div>
                    <div className="divide-y divide-zinc-100 text-xs">
                      {product.tierPrices.map((tier) => (
                        <div
                          key={tier.minQuantity}
                          className={`px-3 py-2 flex items-center justify-between ${
                            quantity >= tier.minQuantity ? 'bg-rose-50/70 font-bold' : ''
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
                    <span className="text-xs font-bold text-zinc-700 block">Quantidade</span>
                    <span className="text-[10px] text-zinc-400">Mínimo (MOQ): {product.moq} un.</span>
                  </div>
                  <div className="flex items-center border border-zinc-300 rounded-xl bg-[#fafaf9]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(product.moq, q - 1))}
                      className="p-2.5 text-zinc-600 hover:text-zinc-900 cursor-pointer"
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
                      className="p-2.5 text-zinc-600 hover:text-zinc-900 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Botões de Ação (Alta Conversão) */}
                <div className="space-y-2.5">
                  {effectiveUnitPrice > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await addToCart(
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
                        );
                        router.push('/checkout');
                      }}
                      className="w-full py-3.5 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-md shadow-rose-900/15 cursor-pointer transition"
                    >
                      <Zap className="w-4 h-4" />
                      Comprar Agora
                    </button>
                  )}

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
                    className={`w-full py-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition ${
                      effectiveUnitPrice > 0
                        ? 'border border-[#9b111e] bg-rose-50/70 hover:bg-rose-100/70 text-[#9b111e]'
                        : 'bg-[#9b111e] hover:bg-[#7d0d18] text-white shadow-md'
                    }`}
                  >
                    <ShoppingCart className="w-4 h-4" />
                    Adicionar ao Carrinho
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={`/cotacoes/nova?mpn=${encodeURIComponent(product.partNumber)}`}
                      className="py-2.5 rounded-xl border border-zinc-300 bg-white hover:border-[#9b111e] text-[#9b111e] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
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
                          : 'bg-white border-zinc-300 text-zinc-700 hover:border-rose-300 hover:text-rose-600'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5" />
                      {fav ? 'Favoritado' : 'Favoritar'}
                    </button>
                  </div>
                </div>

                {/* Calculadora de Frete */}
                <form onSubmit={handleCalcShipping} className="pt-4 border-t border-zinc-100 space-y-2">
                  <label className="text-[11px] font-bold text-zinc-600 flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#9b111e]" />
                    Simular Prazo e Frete (CEP)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={cep}
                      onChange={(e) => setCep(e.target.value)}
                      placeholder="00000-000"
                      className="flex-1 px-3 py-2 text-xs border border-zinc-300 rounded-xl"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-zinc-800 cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                  {shippingEstimate && (
                    <p className="text-[11px] text-emerald-700 font-medium">{shippingEstimate}</p>
                  )}
                </form>

                <div className="flex items-center gap-2 text-[11px] text-zinc-500 pt-1">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  Procedência garantida + NF-e (DANFE e XML) inclusos.
                </div>
              </div>
            </div>
          </div>

          {/* Abas Inferiores: Especificações & Documentos */}
          <section className="bg-white rounded-3xl border border-zinc-200 overflow-hidden shadow-sm">
            <div className="flex items-center gap-1 border-b border-zinc-200 px-4 pt-3">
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
                      ? 'border-[#9b111e] text-[#9b111e]'
                      : 'border-transparent text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-6">
              {activeTab === 'specs' && (
                product.specifications && product.specifications.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 divide-y divide-zinc-100 text-xs">
                    {product.specifications.map((spec, idx) => (
                      <div key={idx} className="py-3 flex items-center justify-between gap-4">
                        <span className="text-zinc-500 font-medium">{spec.name}</span>
                        <span className="font-bold text-zinc-900">
                          {spec.value} {spec.unit || ''}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">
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
                        className="p-4 rounded-xl border border-zinc-200 hover:border-[#9b111e] flex items-center justify-between gap-3 transition"
                      >
                        <span className="text-xs font-bold text-zinc-800 truncate">
                          {docItem.title}
                        </span>
                        <Download className="w-4 h-4 text-[#9b111e] shrink-0" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">
                    Nenhum documento anexado ainda para este item.
                  </p>
                )
              )}

              {activeTab === 'commercial' && (
                <div className="text-xs text-zinc-600 space-y-2 leading-relaxed">
                  <p>
                    <strong>Pagamentos aceitos:</strong> Pix Instantâneo ({pixPercent}% de desconto), Boleto Bancário, Cartão de Crédito em até 12x e Saldo da Carteira Digital com pagamento seguro.
                  </p>
                  <p>
                    <strong>Documentação Fiscal:</strong> Emissão de NF-e com download de DANFE e XML diretamente na área <em>Meus Pedidos</em>.
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Produtos Relacionados */}
          {relatedProducts.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-black text-zinc-900">Produtos Relacionados</h2>
                <Link
                  href="/produtos"
                  className="text-xs font-bold text-[#9b111e] hover:underline"
                >
                  Ver catálogo completo →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {relatedProducts.map((rel) => {
                  const relPrice = rel.promotionalPrice ?? rel.basePrice;
                  const relPix = relPrice * (1 - pixPercent / 100);
                  return (
                    <Link
                      key={rel.id}
                      href={`/produto/${encodeURIComponent(rel.slug)}`}
                      className="group bg-white rounded-2xl border border-zinc-200 hover:border-[#9b111e] hover:shadow-md transition p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="h-36 rounded-xl bg-[#fafaf9] border border-zinc-100 p-3 flex items-center justify-center overflow-hidden">
                        {rel.imageUrl ? (
                          <img
                            src={rel.imageUrl}
                            alt={rel.name}
                            className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <Package className="w-8 h-8 text-zinc-300" />
                        )}
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-[#9b111e]">
                          {rel.manufacturerName}
                        </span>
                        <h3 className="text-xs font-extrabold text-zinc-900 group-hover:text-[#9b111e] line-clamp-2">
                          {rel.name}
                        </h3>
                        {relPrice > 0 ? (
                          <p className="text-sm font-black text-zinc-900 pt-1">
                            R$ {relPix.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}{' '}
                            <span className="text-[10px] font-semibold text-emerald-600">
                              no Pix
                            </span>
                          </p>
                        ) : (
                          <p className="text-[11px] font-bold text-[#9b111e] pt-1">
                            Sob consulta
                          </p>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </main>

        {/* Rodapé Minimalista Focado em Segurança (Página de Detalhes do Produto) */}
        <footer className="bg-white border-t border-zinc-200 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-600">
            <div className="flex items-center gap-2.5">
              <img
                src="/incomtec-logo.svg"
                alt="INCOMTEC"
                className="w-6 h-6 rounded-md object-cover"
              />
              <span className="font-extrabold text-[#9b111e]">INCOMTEC</span>
              <span className="text-zinc-300">|</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-bold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Compra 100% Segura · Ambiente Criptografado LGPD
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] font-semibold text-zinc-500">
              <span>NF-e (DANFE e XML) Garantida</span>
              <span className="text-zinc-300">•</span>
              <span>Pix, Cartão em até 12x e Boleto</span>
              <span className="text-zinc-300">•</span>
              <span>&copy; {new Date().getFullYear()} INCOMTEC</span>
            </div>
          </div>
        </footer>
      </div>
    </ThemeTokenInjector>
  );
}
