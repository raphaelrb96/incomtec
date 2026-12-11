'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  FolderTree,
  Loader2,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { toast } from 'sonner';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import type {
  BrandCatalogOption,
  PlanModelOption,
} from '@/lib/catalog/categoryPlansService';
import { BrandAvatar } from '@/components/catalog/lotes/BrandAvatar';
import { cn } from '@/lib/utils';

export interface PlanDeptOption {
  id: string;
  name: string;
}

export interface PlanCatOption {
  id: string;
  name: string;
  departmentId: string;
}

interface CreatePlanDrawerProps {
  open: boolean;
  onClose: () => void;
  departments: PlanDeptOption[];
  categories: PlanCatOption[];
  catalogBrands: BrandCatalogOption[];
  modelOptions: PlanModelOption[];
  defaultModel: string;
  onCreated: (planId: string) => void;
}

export function CreatePlanDrawer({
  open,
  onClose,
  departments,
  categories,
  catalogBrands,
  modelOptions,
  defaultModel,
  onCreated,
}: CreatePlanDrawerProps) {
  const [formDeptId, setFormDeptId] = useState('all');
  const [formCatId, setFormCatId] = useState('all');
  const [formRefinement, setFormRefinement] = useState('');
  const [selectedBrandIds, setSelectedBrandIds] = useState<string[]>([]);
  const [brandSearch, setBrandSearch] = useState('');
  const [planModel, setPlanModel] = useState(defaultModel);
  const [creatingPlan, setCreatingPlan] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    if (defaultModel) {
      setPlanModel((prev) => prev || defaultModel);
    }
  }, [defaultModel]);

  useEffect(() => {
    if (!open) {
      setCreateError(null);
      setBrandSearch('');
    }
  }, [open]);

  const filteredCategories = useMemo(() => {
    if (!formDeptId || formDeptId === 'all') return categories;
    return categories.filter((c) => c.departmentId === formDeptId);
  }, [categories, formDeptId]);

  const sortedAndFilteredBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    const list = catalogBrands.filter((b) =>
      !q ? true : b.name.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => {
      const aMatch =
        (formCatId !== 'all' && a.categoryIds.includes(formCatId)) ||
        (formDeptId !== 'all' && a.departmentIds.includes(formDeptId));
      const bMatch =
        (formCatId !== 'all' && b.categoryIds.includes(formCatId)) ||
        (formDeptId !== 'all' && b.departmentIds.includes(formDeptId));
      if (aMatch && !bMatch) return -1;
      if (!aMatch && bMatch) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [catalogBrands, brandSearch, formCatId, formDeptId]);

  const linkedBrandsForTarget = useMemo(() => {
    return catalogBrands.filter(
      (b) =>
        (formCatId !== 'all' && b.categoryIds.includes(formCatId)) ||
        (formDeptId !== 'all' && b.departmentIds.includes(formDeptId))
    );
  }, [catalogBrands, formCatId, formDeptId]);

  const toggleBrandSelection = (id: string) => {
    setSelectedBrandIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectLinkedBrands = () => {
    const ids = linkedBrandsForTarget.map((b) => b.id);
    if (ids.length === 0) {
      toast.info('Nenhuma marca vinculada diretamente a este departamento/categoria.');
      return;
    }
    setSelectedBrandIds(ids);
  };

  const handleCreate = async () => {
    setCreateError(null);
    if (!formCatId || formCatId === 'all') {
      setCreateError('Selecione uma Categoria Alvo antes de solicitar o planejamento à IA.');
      return;
    }

    const cat = categories.find((c) => c.id === formCatId);
    const dept =
      departments.find((d) => d.id === (cat?.departmentId || formDeptId)) || null;

    if (!cat) {
      setCreateError('Categoria selecionada não encontrada.');
      return;
    }

    const selectedBrandsPayload = catalogBrands
      .filter((b) => selectedBrandIds.includes(b.id))
      .map((b) => ({ id: b.id, name: b.name, logoUrl: b.logoUrl }));

    setCreatingPlan(true);
    try {
      const res = await fetch('/api/catalogo/ai-plan-category', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          departmentId: dept?.id || cat.departmentId || '',
          departmentName: dept?.name || 'Catálogo',
          categoryId: cat.id,
          categoryName: cat.name,
          refinementPrompt: formRefinement.trim(),
          selectedBrands: selectedBrandsPayload,
          model: planModel || defaultModel,
          persist: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Não foi possível criar o planejamento com IA.');
      }

      toast.success(
        `Plano criado: ${data.plan?.totalBrands ?? 0} marcas pai, ${data.plan?.totalSubcategories ?? 0} subcategorias e ${data.plan?.totalBatches ?? 0} lotes!`
      );
      setFormRefinement('');
      setSelectedBrandIds([]);
      onClose();
      if (data.id) {
        onCreated(String(data.id));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao estruturar plano com IA';
      setCreateError(msg);
      toast.error(msg);
    } finally {
      setCreatingPlan(false);
    }
  };

  return (
    <SideDrawer
      open={open}
      onClose={() => !creatingPlan && onClose()}
      title="Novo Planejamento Granular com IA"
      subtitle="Hierarquia em 4 níveis: Marcas pai → Subcategorias → Subcoleções → Lotes (replicado em código)"
      icon={<FolderTree className="h-4 w-4 text-[#9b111e]" />}
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={creatingPlan}
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={creatingPlan}
            onClick={handleCreate}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#9b111e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#7d0d18] disabled:opacity-50"
          >
            {creatingPlan ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{creatingPlan ? 'Estruturando Plano...' : 'Gerar Planejamento com IA'}</span>
          </button>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        <div className="rounded-xl border border-red-600/30 bg-[#9b111e]/10 p-3 leading-relaxed text-zinc-900 dark:text-red-200">
          Para economizar tokens, a IA gera uma lista enxuta de fabricantes + a árvore-modelo uma
          única vez, e o sistema replica em código todas as{' '}
          <strong>Subcategorias → Subcoleções → Lotes</strong> dentro de cada{' '}
          <strong>Marca</strong>.
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Departamento
            </label>
            <FilterSelect
              value={formDeptId}
              onChange={(next) => {
                setFormDeptId(next);
                setFormCatId('all');
              }}
              allLabel="Selecionar Departamento..."
              searchable
              searchPlaceholder="Buscar departamento..."
              buttonClassName="w-full justify-between"
              options={departments.map((d) => ({ value: d.id, label: d.name }))}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Categoria Alvo
            </label>
            <FilterSelect
              value={formCatId}
              onChange={setFormCatId}
              allLabel="Selecionar Categoria..."
              searchable
              searchPlaceholder="Buscar categoria..."
              buttonClassName="w-full justify-between"
              options={filteredCategories.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>
        </div>

        {/* Seleção de Marcas do Catálogo */}
        <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-300">
              <Tag className="h-3 w-3 text-[#9b111e]" />
              Marcas Pai do Trabalho ({selectedBrandIds.length} selecionadas)
            </label>
            <div className="flex items-center gap-2">
              {linkedBrandsForTarget.length > 0 && (
                <button
                  type="button"
                  onClick={handleSelectLinkedBrands}
                  className="cursor-pointer text-[10px] font-bold text-[#9b111e] hover:underline"
                >
                  Marcar vinculadas ({linkedBrandsForTarget.length})
                </button>
              )}
              {selectedBrandIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedBrandIds([])}
                  className="cursor-pointer text-[10px] font-semibold text-zinc-400 hover:text-white"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          <p className="text-[11px] text-zinc-400">
            Se nenhuma marca for marcada, a IA usará as vinculadas e sugerirá as líderes do segmento automaticamente.
          </p>

          {catalogBrands.length > 0 && (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={brandSearch}
                  onChange={(e) => setBrandSearch(e.target.value)}
                  placeholder="Filtrar marcas cadastradas..."
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 pl-8 pr-2.5 text-[11px] text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                />
              </div>

              <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pr-1">
                {sortedAndFilteredBrands.map((b) => {
                  const checked = selectedBrandIds.includes(b.id);
                  const isLinked =
                    (formCatId !== 'all' && b.categoryIds.includes(formCatId)) ||
                    (formDeptId !== 'all' && b.departmentIds.includes(formDeptId));

                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => toggleBrandSelection(b.id)}
                      className={cn(
                        'cursor-pointer inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition',
                        checked
                          ? 'border-[#9b111e] bg-[#9b111e] text-white'
                          : isLinked
                            ? 'border-red-600/35 bg-[#9b111e]/10 text-zinc-900 dark:text-red-200 hover:border-[#9b111e]'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
                      )}
                    >
                      {checked && <Check className="h-3 w-3" />}
                      <BrandAvatar src={b.logoUrl} name={b.name} sizeClass="h-3.5 w-3.5" />
                      <span>{b.name}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Modelo de IA para Estruturar o Plano
          </label>
          <SelectDropdown
            value={planModel}
            options={modelOptions}
            onChange={setPlanModel}
            searchable
            placeholder="Selecionar modelo..."
            buttonClassName="w-full"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Refinamento de Interesse (Opcional)
          </label>
          <textarea
            rows={3}
            value={formRefinement}
            onChange={(e) => setFormRefinement(e.target.value)}
            placeholder="Ex: Priorizar conectores industriais IP67, linha áudio Neutrik/Amphenol e itens de maior giro B2B..."
            className="w-full resize-none rounded-xl border border-zinc-800 bg-zinc-900 p-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
          />
        </div>

        {createError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-600/40 bg-red-600/10 p-3 text-zinc-900 dark:text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <div className="space-y-0.5">
              <p className="font-bold text-red-700 dark:text-red-300">
                Não foi possível gerar o planejamento
              </p>
              <p className="break-words text-[11px] leading-relaxed">{createError}</p>
            </div>
          </div>
        )}
      </div>
    </SideDrawer>
  );
}
