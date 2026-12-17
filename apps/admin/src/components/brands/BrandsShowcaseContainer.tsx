'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Download,
  FolderOpen,
  Globe,
  LayoutGrid,
  List,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandRecord } from '@/types/brands';
import {
  subscribeEntityLedgersByTypes,
  subscribeGlobalLedger,
} from '@/lib/ledger/ledgerClient';
import type { EntityMetricsLedger, GlobalMetricsLedger } from '@/types/ledger';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { EntityDeleteGuardModal } from '@/components/ui/EntityDeleteGuardModal';
import { MediaLibraryModal } from '@/components/media/MediaLibraryModal';
import { updateBrand } from '@/lib/firestore/brandService';
import { uploadMediaAsset } from '@/lib/firestore/mediaService';
import {
  checkBrandUsage,
  deactivateBrand,
  migrateAndDeleteBrand,
} from '@/lib/firestore/taxonomyIntegrityService';
import { cn } from '@/lib/utils';
import {
  TaxonomyCategoryOption,
  TaxonomyDepartmentOption,
} from './BrandFormModal';

interface BrandsShowcaseContainerProps {
  brands: BrandRecord[];
  departments: TaxonomyDepartmentOption[];
  categories: TaxonomyCategoryOption[];
  onCreateBrand: () => void;
  onEditBrand: (brand: BrandRecord) => void;
}

function BrandLogoThumbnail({
  brand,
  sizeClass = 'w-12 h-12 rounded-xl',
  paddingClass = 'p-1.5',
}: {
  brand: BrandRecord;
  sizeClass?: string;
  paddingClass?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={cn(
        'bg-zinc-900 border border-zinc-800 flex items-center justify-center overflow-hidden shrink-0',
        sizeClass
      )}
    >
      {brand.logoUrl && !failed ? (
        <img
          src={brand.logoUrl}
          alt={brand.name}
          onError={() => setFailed(true)}
          className={cn('w-full h-full object-contain bg-white', paddingClass)}
        />
      ) : (
        <span className="text-xs font-black tracking-tight text-red-400">
          {(brand.code || brand.name).slice(0, 3).toUpperCase()}
        </span>
      )}
    </div>
  );
}

export function BrandsShowcaseContainer({
  brands,
  departments,
  categories,
  onCreateBrand,
  onEditBrand,
}: BrandsShowcaseContainerProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchTerm, setSearchTerm] = useState('');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortByMostProducts, setSortByMostProducts] = useState(false);
  const [guardBrand, setGuardBrand] = useState<BrandRecord | null>(null);
  const [approvingBrandId, setApprovingBrandId] = useState<string | null>(null);
  const [replaceLogoBrand, setReplaceLogoBrand] = useState<BrandRecord | null>(null);

  const [globalLedger, setGlobalLedger] = useState<GlobalMetricsLedger | null>(null);
  const [brandLedgerMap, setBrandLedgerMap] = useState<Map<string, EntityMetricsLedger>>(
    () => new Map()
  );

  React.useEffect(() => {
    const u1 = subscribeGlobalLedger(setGlobalLedger, () => setGlobalLedger(null));
    const u2 = subscribeEntityLedgersByTypes(['brand'], setBrandLedgerMap, () =>
      setBrandLedgerMap(new Map())
    );
    return () => {
      u1();
      u2();
    };
  }, []);

  const countries = useMemo(
    () => Array.from(new Set(brands.map((b) => b.country).filter(Boolean))).sort(),
    [brands]
  );

  const metrics = useMemo(() => {
    const cat = globalLedger?.catalog;
    return {
      total: cat ? Number(cat.brandsTotal ?? 0) : brands.length,
      active: cat ? Number(cat.brandsActive ?? 0) : brands.filter((b) => b.isActive).length,
      authorized: brands.filter((b) => b.isAuthorizedDistributor).length,
      featured: brands.filter((b) => b.isFeatured).length,
      attention: brands.filter((b) => Boolean(b.logoUrl && b.logoIsExternal)).length,
    };
  }, [brands, globalLedger]);

  const enrichedBrands = useMemo(() => {
    return brands.map((b) => {
      const ledger = brandLedgerMap.get(`brand:${b.id}`);
      if (!ledger) return b;
      return {
        ...b,
        productCount: Number(ledger.productsTotal ?? b.productCount ?? 0),
      };
    });
  }, [brands, brandLedgerMap]);

  const filteredBrands = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = enrichedBrands.filter((b) => {
      if (sectionFilter !== 'all' && !b.sectionTypes.includes(sectionFilter)) {
        return false;
      }
      if (deptFilter !== 'all' && !b.departmentIds.includes(deptFilter)) {
        return false;
      }
      if (categoryFilter !== 'all' && !b.categoryIds.includes(categoryFilter)) {
        return false;
      }
      if (countryFilter !== 'all' && b.country !== countryFilter) {
        return false;
      }
      if (statusFilter === 'active' && !b.isActive) return false;
      if (statusFilter === 'inactive' && b.isActive) return false;
      if (statusFilter === 'featured' && !b.isFeatured) return false;
      if (statusFilter === 'authorized' && !b.isAuthorizedDistributor) return false;
      if (statusFilter === 'attention' && !(b.logoUrl && b.logoIsExternal)) return false;

      if (q) {
        const hay = `${b.name} ${b.code} ${b.slug} ${b.country} ${b.departmentNames.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortByMostProducts) {
      return [...list].sort((a, b) => {
        const diff = Number(b.productCount ?? 0) - Number(a.productCount ?? 0);
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name, 'pt-BR');
      });
    }
    return list;
  }, [enrichedBrands, searchTerm, sectionFilter, deptFilter, categoryFilter, countryFilter, statusFilter, sortByMostProducts]);

  const handleToggleActive = async (brand: BrandRecord) => {
    try {
      await updateBrand(brand.id, { isActive: !brand.isActive });
      toast.success(
        brand.isActive
          ? `Marca "${brand.name}" desativada.`
          : `Marca "${brand.name}" ativada.`
      );
    } catch {
      toast.error('Erro ao alterar status da marca.');
    }
  };

  const handleToggleFeatured = async (brand: BrandRecord) => {
    try {
      await updateBrand(brand.id, { isFeatured: !brand.isFeatured });
      toast.success(
        brand.isFeatured
          ? `"${brand.name}" removida dos destaques da Home.`
          : `"${brand.name}" marcada como Destaque na Home!`
      );
    } catch {
      toast.error('Erro ao atualizar destaque da marca.');
    }
  };

  const handleDelete = (brand: BrandRecord) => {
    setGuardBrand(brand);
  };

  const handleApprovePublicLogo = async (brand: BrandRecord) => {
    if (!brand.logoUrl) return;
    try {
      setApprovingBrandId(brand.id);
      const res = await fetch('/api/midia/import-external', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: brand.logoUrl,
          fileName: brand.slug || brand.name,
        }),
      });
      const data = (await res.json()) as {
        base64?: string;
        mimeType?: string;
        fileName?: string;
        error?: string;
      };
      if (!res.ok || !data.base64) {
        throw new Error(data.error || 'Não foi possível baixar a logomarca externa.');
      }

      const byteChars = atob(data.base64);
      const byteNums = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i += 1) {
        byteNums[i] = byteChars.charCodeAt(i);
      }
      const file = new File([byteNums], data.fileName || `${brand.slug || 'logo'}.png`, {
        type: data.mimeType || 'image/png',
      });

      const uploaded = await uploadMediaAsset(file, {
        name: `Logo ${brand.name}`,
        folder: 'marcas',
        visibility: 'public',
      });

      await updateBrand(brand.id, {
        logoUrl: uploaded.url,
        logoIsExternal: false,
      });

      toast.success(`Logomarca de "${brand.name}" aprovada e salva na Biblioteca!`);
    } catch (err) {
      toast.error('Erro ao aprovar e baixar logomarca', {
        description:
          err instanceof Error ? err.message : 'Tente substituir pela Biblioteca de Mídia.',
      });
    } finally {
      setApprovingBrandId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPIs de Marcas */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
              Total de Marcas
            </p>
            <p className="text-2xl font-bold text-white mt-1">{metrics.total}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-600/10 border border-red-600/30 flex items-center justify-center">
            <Award className="w-5 h-5 text-red-400" />
          </div>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
              Marcas Ativas
            </p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">{metrics.active}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          </div>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
              Distrib. Autorizada
            </p>
            <p className="text-2xl font-bold text-sky-400 mt-1">{metrics.authorized}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-sky-400" />
          </div>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
              Em Destaque
            </p>
            <p className="text-2xl font-bold text-red-300 mt-1">{metrics.featured}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-600/10 border border-red-600/30 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-red-300" />
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === 'attention' ? 'all' : 'attention'))
          }
          className={cn(
            'text-left bg-zinc-950 rounded-2xl p-4 flex items-center justify-between transition-all cursor-pointer border',
            statusFilter === 'attention'
              ? 'border-red-400 ring-2 ring-red-600/30 bg-red-600/5'
              : 'border-red-600/30 hover:border-red-400/60'
          )}
        >
          <div>
            <p className="text-[11px] uppercase tracking-wider text-red-300 font-semibold">
              Requer atenção
            </p>
            <p className="text-2xl font-bold text-red-400 mt-1">{metrics.attention}</p>
            <p className="text-[10px] text-zinc-500 mt-0.5">
              {statusFilter === 'attention' ? 'Filtro ativo (clique p/ limpar)' : 'Logos públicas para validar'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-600/10 border border-red-600/30 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-400" />
          </div>
        </button>
      </div>

      {/* Barra de Filtros Universais */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-300">
            Exibindo {filteredBrands.length} de {brands.length} marca(s)
          </span>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Grade de Marcas"
              className={cn(
                'p-1.5 rounded-lg transition-colors cursor-pointer',
                viewMode === 'grid'
                  ? 'bg-[#9b111e] text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="Tabela de Marcas"
              className={cn(
                'p-1.5 rounded-lg transition-colors cursor-pointer',
                viewMode === 'list'
                  ? 'bg-[#9b111e] text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              )}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar marca, código ou depto..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
            />
          </div>

          <FilterSelect
            value={sectionFilter}
            onChange={setSectionFilter}
            allLabel="Todas as Sessões"
            options={[
              { value: 'Automação Industrial', label: 'Automação Industrial' },
              { value: 'Componentes Eletrônicos', label: 'Componentes Eletrônicos' },
            ]}
          />

          <FilterSelect
            value={deptFilter}
            onChange={(v) => {
              setDeptFilter(v);
              setCategoryFilter('all');
            }}
            allLabel="Todos os Departamentos"
            options={departments.map((d) => ({
              value: d.id,
              label: d.name,
              description: d.code,
            }))}
          />

          <FilterSelect
            value={categoryFilter}
            onChange={setCategoryFilter}
            allLabel="Todas as Categorias"
            searchable
            options={categories
              .filter((c) => deptFilter === 'all' || c.departmentId === deptFilter)
              .map((c) => ({
                value: c.id,
                label: c.name,
              }))}
          />

          <FilterSelect
            value={countryFilter}
            onChange={setCountryFilter}
            allLabel="Todos os Países"
            options={countries.map((c) => ({ value: c, label: c }))}
          />

          <FilterSelect
            value={statusFilter}
            onChange={setStatusFilter}
            allLabel="Todos os Status"
            options={[
              { value: 'active', label: 'Ativas', dotColor: '#10b981' },
              { value: 'inactive', label: 'Inativas', dotColor: '#71717a' },
              { value: 'attention', label: 'Requer atenção (Logo Pública)', dotColor: '#9b111e' },
              { value: 'authorized', label: 'Distribuidor Autorizado', dotColor: '#38bdf8' },
              { value: 'featured', label: 'Em Destaque', dotColor: '#9b111e' },
            ]}
          />
        </div>

        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => setSortByMostProducts((prev) => !prev)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer',
              sortByMostProducts
                ? 'bg-[#9b111e] border-[#9b111e] text-white shadow-sm'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-red-500/50 hover:text-white'
            )}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Marcas com mais SKUs no topo</span>
          </button>
        </div>
      </div>

      {/* Container de Exibição */}
      {filteredBrands.length === 0 ? (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-12 text-center space-y-3">
          <Award className="w-10 h-10 text-zinc-700 mx-auto" />
          <p className="text-sm font-medium text-zinc-300">Nenhuma marca encontrada</p>
          <button
            type="button"
            onClick={onCreateBrand}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Cadastrar Nova Marca
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredBrands.map((brand) => (
            <div
              key={brand.id}
              className={cn(
                'rounded-2xl border bg-zinc-950 p-4 flex flex-col justify-between gap-3 transition-colors',
                brand.isActive
                  ? 'border-zinc-800 hover:border-zinc-700'
                  : 'border-zinc-900 opacity-60'
              )}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <BrandLogoThumbnail brand={brand} />

                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-zinc-100 truncate">
                        {brand.name}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-red-300">
                          {brand.code || 'BRAND'}
                        </span>
                        <span className="text-[11px] text-zinc-500 truncate">
                          {brand.country || 'Global'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {brand.isAuthorizedDistributor && (
                    <span
                      title="Distribuidor Autorizado"
                      className="p-1.5 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-400 shrink-0"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                {brand.logoUrl && brand.logoIsExternal && (
                  <div className="rounded-xl border border-red-600/35 border-l-2 border-l-red-400 bg-gradient-to-br from-red-600/10 via-red-600/5 to-zinc-950 p-3 space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      <div className="w-6 h-6 rounded-lg bg-red-600/20 border border-red-600/40 flex items-center justify-center shrink-0">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-300" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="text-[11px] font-bold text-red-200 leading-tight">
                            Logo Pública
                          </p>
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-zinc-950/90 border border-red-600/25 text-red-300 truncate max-w-[120px]">
                            {(() => {
                              try {
                                return new URL(brand.logoUrl).hostname.replace(/^www\./, '');
                              } catch {
                                return 'URL externa';
                              }
                            })()}
                          </span>
                        </div>
                        <p className="text-[10px] text-zinc-300/90 leading-snug mt-1">
                          Verifique se a logomarca está correta e faça download.
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={approvingBrandId === brand.id}
                        onClick={() => handleApprovePublicLogo(brand)}
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-[10px] font-bold cursor-pointer disabled:opacity-50 transition"
                      >
                        {approvingBrandId === brand.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        <span>{approvingBrandId === brand.id ? 'Baixando...' : 'Aprovar'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={approvingBrandId === brand.id}
                        onClick={() => setReplaceLogoBrand(brand)}
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-[10px] font-bold cursor-pointer disabled:opacity-50 transition"
                      >
                        <FolderOpen className="w-3 h-3 text-red-400" />
                        <span>Substituir</span>
                      </button>
                    </div>
                  </div>
                )}

                {brand.description && (
                  <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                    {brand.description}
                  </p>
                )}

                {/* Departamentos & Categorias Vinculados */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-1">
                    {brand.departmentNames.slice(0, 3).map((dName) => (
                      <span
                        key={dName}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 truncate max-w-[160px]"
                      >
                        {dName}
                      </span>
                    ))}
                    {brand.departmentNames.length > 3 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-red-600/10 border border-red-600/30 text-red-300">
                        +{brand.departmentNames.length - 3} deptos
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-zinc-500">
                    {brand.departmentIds.length} departamento(s) •{' '}
                    {brand.categoryIds.length} categoria(s)
                  </p>
                  <div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                      {Number(brand.productCount ?? 0).toLocaleString('pt-BR')}{' '}
                      {Number(brand.productCount ?? 0) === 1 ? 'SKU' : 'SKUs'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-zinc-900 gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(brand)}
                    className={cn(
                      'text-[10px] font-semibold px-2 py-1 rounded-full border cursor-pointer transition',
                      brand.isActive
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    )}
                  >
                    {brand.isActive ? 'Ativa' : 'Inativa'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleFeatured(brand)}
                    title={brand.isFeatured ? 'Remover destaque da Home' : 'Destacar na Home'}
                    className={cn(
                      'inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full border cursor-pointer transition',
                      brand.isFeatured
                        ? 'bg-red-600/15 border-red-600/40 text-red-300'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-red-300'
                    )}
                  >
                    <Star className={cn('w-3 h-3', brand.isFeatured && 'fill-red-400 text-red-400')} />
                    <span>{brand.isFeatured ? 'Destaque' : 'Destacar'}</span>
                  </button>
                  {!brand.isActive && (
                    <button
                      type="button"
                      onClick={() => handleToggleActive(brand)}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 cursor-pointer transition"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reativar
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEditBrand(brand)}
                    title="Editar marca"
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-900 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(brand)}
                    title="Excluir marca"
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-900/70 border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Marca</th>
                  <th className="px-4 py-3">Código / Slug</th>
                  <th className="px-4 py-3">Origem</th>
                  <th className="px-4 py-3">Departamentos</th>
                  <th className="px-4 py-3">Produtos</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900">
                {filteredBrands.map((brand) => (
                  <tr key={brand.id} className="hover:bg-zinc-900/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <BrandLogoThumbnail
                          brand={brand}
                          sizeClass="w-8 h-8 rounded-lg"
                          paddingClass="p-0.5"
                        />
                        <div className="min-w-0">
                          <span className="font-semibold text-zinc-100 block truncate">
                            {brand.name}
                          </span>
                          {brand.logoUrl && brand.logoIsExternal && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-red-300 font-medium">
                              <AlertTriangle className="w-3 h-3" />
                              Logo Pública • Requer validação
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-400">
                      {brand.code} • /marcas/{brand.slug}
                    </td>
                    <td className="px-4 py-3 text-zinc-300">
                      <span className="inline-flex items-center gap-1">
                        <Globe className="w-3 h-3 text-zinc-500" />
                        {brand.country}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-400 max-w-[260px] truncate">
                      {brand.departmentNames.join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-300 tabular-nums">
                      {Number(brand.productCount ?? 0).toLocaleString('pt-BR')}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(brand)}
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer transition',
                          brand.isActive
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                        )}
                      >
                        {brand.isActive ? 'Ativa' : 'Inativa'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {brand.logoUrl && brand.logoIsExternal && (
                          <>
                            <button
                              type="button"
                              disabled={approvingBrandId === brand.id}
                              onClick={() => handleApprovePublicLogo(brand)}
                              title="Aprovar e baixar logomarca pública"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {approvingBrandId === brand.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Download className="w-3 h-3" />
                              )}
                              <span>Aprovar</span>
                            </button>
                            <button
                              type="button"
                              disabled={approvingBrandId === brand.id}
                              onClick={() => setReplaceLogoBrand(brand)}
                              title="Substituir pela Biblioteca de Mídia"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:bg-zinc-800 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <FolderOpen className="w-3 h-3 text-red-400" />
                              <span>Substituir</span>
                            </button>
                          </>
                        )}
                        {!brand.isActive && (
                          <button
                            type="button"
                            onClick={() => handleToggleActive(brand)}
                            title="Reativar marca"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 text-[11px] font-semibold cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Reativar</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleFeatured(brand)}
                          title={brand.isFeatured ? 'Remover destaque da Home' : 'Destacar na Home'}
                          className={cn(
                            'p-1.5 rounded-lg cursor-pointer transition',
                            brand.isFeatured
                              ? 'text-red-400 bg-red-600/10'
                              : 'text-zinc-500 hover:text-red-400 hover:bg-zinc-900'
                          )}
                        >
                          <Star className={cn('w-3.5 h-3.5', brand.isFeatured && 'fill-red-400')} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditBrand(brand)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-900 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(brand)}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {guardBrand && (
        <EntityDeleteGuardModal
          open={Boolean(guardBrand)}
          onClose={() => setGuardBrand(null)}
          entityKind="marca"
          entityName={guardBrand.name}
          isCurrentlyActive={guardBrand.isActive}
          targetOptions={brands
            .filter((b) => b.id !== guardBrand.id && b.isActive)
            .map((b) => ({
              value: b.id,
              label: b.name,
              description: [b.code, b.country].filter(Boolean).join(' • '),
            }))}
          onCheckUsage={() =>
            checkBrandUsage({ id: guardBrand.id, name: guardBrand.name })
          }
          onDeactivate={() => deactivateBrand(guardBrand.id)}
          onMigrateAndDelete={async (targetId) => {
            const target = targetId
              ? brands.find((b) => b.id === targetId) ?? null
              : null;
            await migrateAndDeleteBrand(
              { id: guardBrand.id, name: guardBrand.name },
              target ? { id: target.id, name: target.name } : null
            );
          }}
        />
      )}
      <MediaLibraryModal
        open={Boolean(replaceLogoBrand)}
        onClose={() => setReplaceLogoBrand(null)}
        acceptedTypes={['image']}
        defaultFolder="marcas"
        title={`Substituir Logomarca — ${replaceLogoBrand?.name ?? ''}`}
        aiContext={
          replaceLogoBrand
            ? {
                entityType: 'brand',
                entityName: replaceLogoBrand.name,
                secondaryName: replaceLogoBrand.code || undefined,
              }
            : undefined
        }
        onSelect={async (asset) => {
          if (!replaceLogoBrand) return;
          try {
            await updateBrand(replaceLogoBrand.id, {
              logoUrl: asset.url,
              logoIsExternal: false,
            });
            toast.success(`Logomarca de "${replaceLogoBrand.name}" substituída!`);
            setReplaceLogoBrand(null);
          } catch {
            toast.error('Erro ao substituir logomarca da marca.');
          }
        }}
      />
    </div>
  );
}
