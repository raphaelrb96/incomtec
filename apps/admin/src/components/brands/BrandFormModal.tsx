'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Award, Check, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { ImageUploadField } from '@/components/site-builder/controls/ImageUploadField';
import { BrandLogoSource, BrandRecord } from '@/types/brands';
import {
  createBrand,
  normalizeBrandCode,
  normalizeBrandSlug,
  updateBrand,
} from '@/lib/firestore/brandService';
import { cn } from '@/lib/utils';

export interface TaxonomyDepartmentOption {
  id: string;
  code: string;
  name: string;
  sectionType: string;
}

export interface TaxonomyCategoryOption {
  id: string;
  name: string;
  departmentId: string;
}

interface BrandFormModalProps {
  open: boolean;
  onClose: () => void;
  editingBrand: BrandRecord | null;
  departments: TaxonomyDepartmentOption[];
  categories: TaxonomyCategoryOption[];
}

const SECTION_TYPES = ['Automação Industrial', 'Componentes Eletrônicos'];

export function BrandFormModal({
  open,
  onClose,
  editingBrand,
  departments,
  categories,
}: BrandFormModalProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [slug, setSlug] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoSource, setLogoSource] = useState<BrandLogoSource>('none');
  const [country, setCountry] = useState('Alemanha');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [description, setDescription] = useState('');
  const [sectionTypes, setSectionTypes] = useState<string[]>(['Automação Industrial']);
  const [departmentIds, setDepartmentIds] = useState<string[]>([]);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [isAuthorizedDistributor, setIsAuthorizedDistributor] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [deptSearch, setDeptSearch] = useState('');
  const [catSearch, setCatSearch] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingBrand) {
      setName(editingBrand.name);
      setCode(editingBrand.code);
      setSlug(editingBrand.slug);
      setLogoUrl(editingBrand.logoUrl);
      setLogoSource(
        editingBrand.logoSource ||
          (editingBrand.logoUrl
            ? editingBrand.logoIsExternal
              ? 'external'
              : 'storage'
            : 'none')
      );
      setCountry(editingBrand.country || '');
      setWebsiteUrl(editingBrand.websiteUrl || '');
      setDescription(editingBrand.description || '');
      setSectionTypes(
        editingBrand.sectionTypes.length > 0
          ? editingBrand.sectionTypes
          : ['Automação Industrial']
      );
      setDepartmentIds(editingBrand.departmentIds);
      setCategoryIds(editingBrand.categoryIds);
      setIsAuthorizedDistributor(editingBrand.isAuthorizedDistributor);
      setIsFeatured(editingBrand.isFeatured);
      setIsActive(editingBrand.isActive);
    } else {
      setName('');
      setCode('');
      setSlug('');
      setLogoUrl('');
      setLogoSource('none');
      setCountry('Alemanha');
      setWebsiteUrl('');
      setDescription('');
      setSectionTypes(['Automação Industrial']);
      setDepartmentIds([]);
      setCategoryIds([]);
      setIsAuthorizedDistributor(true);
      setIsFeatured(false);
      setIsActive(true);
    }
    setDeptSearch('');
    setCatSearch('');
  }, [open, editingBrand]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!editingBrand) {
      setCode(normalizeBrandCode(val));
      setSlug(normalizeBrandSlug(val));
    }
  };

  const toggleSectionType = (st: string) => {
    setSectionTypes((prev) =>
      prev.includes(st) ? prev.filter((item) => item !== st) : [...prev, st]
    );
  };

  const toggleDepartment = (deptId: string) => {
    setDepartmentIds((prev) =>
      prev.includes(deptId) ? prev.filter((id) => id !== deptId) : [...prev, deptId]
    );
  };

  const toggleCategory = (cat: TaxonomyCategoryOption) => {
    const isRemoving = categoryIds.includes(cat.id);
    setCategoryIds((prev) =>
      isRemoving ? prev.filter((id) => id !== cat.id) : [...prev, cat.id]
    );
    if (!isRemoving && cat.departmentId && !departmentIds.includes(cat.departmentId)) {
      setDepartmentIds((prev) => [...prev, cat.departmentId]);
    }
  };

  const filteredDepartments = useMemo(() => {
    const q = deptSearch.trim().toLowerCase();
    return departments.filter((d) => {
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.sectionType.toLowerCase().includes(q)
      );
    });
  }, [departments, deptSearch]);

  const availableCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    return categories.filter((c) => {
      if (departmentIds.length > 0 && !departmentIds.includes(c.departmentId)) {
        return false;
      }
      if (q && !c.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [categories, departmentIds, catSearch]);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Informe o nome da marca.');
      return;
    }

    const departmentNames = departments
      .filter((d) => departmentIds.includes(d.id))
      .map((d) => d.name);

    const trimmedLogo = logoUrl.trim();
    const resolvedSource: BrandLogoSource = !trimmedLogo
      ? 'none'
      : logoSource !== 'none'
        ? logoSource
        : trimmedLogo.includes('firebasestorage.googleapis.com')
          ? 'storage'
          : 'external';

    const payload = {
      name: name.trim(),
      code: normalizeBrandCode(code || name),
      slug: normalizeBrandSlug(slug || name),
      logoUrl: trimmedLogo,
      logoSource: resolvedSource,
      logoIsExternal: resolvedSource === 'external',
      websiteUrl: websiteUrl.trim(),
      country: country.trim() || 'Global',
      description: description.trim(),
      sectionTypes,
      departmentIds,
      departmentNames,
      categoryIds,
      isAuthorizedDistributor,
      isFeatured,
      isActive,
      productCount: editingBrand?.productCount ?? 0,
    };

    try {
      setSaving(true);
      if (editingBrand) {
        await updateBrand(editingBrand.id, payload);
        toast.success(`Marca "${payload.name}" atualizada!`);
      } else {
        await createBrand(payload);
        toast.success(`Marca "${payload.name}" cadastrada com sucesso!`);
      }
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar marca.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title={editingBrand ? `Editar Marca — ${editingBrand.name}` : 'Nova Marca / Fabricante'}
      subtitle="Cadastre fabricantes oficiais e vincule aos departamentos do catálogo"
      icon={<Award className="w-4 h-4 text-amber-400" />}
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] text-zinc-500">
            {departmentIds.length} departamento(s) • {categoryIds.length} categoria(s)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-medium text-zinc-300 hover:bg-zinc-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingBrand ? 'Salvar Alterações' : 'Cadastrar Marca'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Logo via Biblioteca de Mídia ou URL Pública Externa */}
        <div className="space-y-2">
          <ImageUploadField
            label="Logo da Marca (PNG/SVG/WebP)"
            value={logoUrl}
            folder="brands"
            aiContext={
              name.trim()
                ? { entityType: 'brand', entityName: name.trim(), secondaryName: code.trim() || undefined }
                : undefined
            }
            onChange={setLogoUrl}
            onSelectSource={setLogoSource}
          />
          {logoUrl.trim() && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-zinc-900/60 border border-zinc-800 text-[11px]">
              <span className="text-zinc-400">Origem da logomarca:</span>
              {logoSource === 'external' ||
              !logoUrl.includes('firebasestorage.googleapis.com') ? (
                <span className="font-medium text-sky-300">
                  URL Pública Externa • Sem consumo de Storage/DB
                </span>
              ) : (
                <span className="font-medium text-emerald-300">
                  Biblioteca de Mídia (Firebase Storage)
                </span>
              )}
            </div>
          )}
        </div>

        {/* Identificação */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Nome da Marca / Fabricante *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Ex: Siemens, Omron, Texas Instruments"
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Código (SIGLA)
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(normalizeBrandCode(e.target.value))}
              placeholder="SIEMENS"
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono uppercase text-amber-300 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* Slug com Path */}
        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
            Slug & URL Pública
          </label>
          <div className="flex items-center rounded-xl bg-zinc-900 border border-zinc-800 overflow-hidden focus-within:border-amber-500">
            <span className="px-3 py-2 text-[11px] font-mono text-zinc-500 bg-zinc-950 border-r border-zinc-800 shrink-0">
              /marcas/
            </span>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(normalizeBrandSlug(e.target.value))}
              placeholder="siemens"
              className="flex-1 px-3 py-2 bg-transparent text-xs font-mono text-zinc-200 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              País de Origem
            </label>
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="Ex: Alemanha, Japão, EUA, Brasil"
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Site Oficial
            </label>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://www.siemens.com"
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
            Descrição Técnica / Linhas Principais
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="CLPs SIMATIC, inversores, sensores industriais e proteção elétrica..."
            className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
          />
        </div>

        {/* Sessões */}
        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
            Sessões de Catálogo
          </label>
          <div className="grid grid-cols-2 gap-2">
            {SECTION_TYPES.map((st) => {
              const active = sectionTypes.includes(st);
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => toggleSectionType(st)}
                  className={cn(
                    'flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors',
                    active
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                  )}
                >
                  <span className="truncate">{st}</span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Departamentos Vinculados */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-zinc-300">
              Departamentos Vinculados ({departmentIds.length})
            </label>
            {departmentIds.length > 0 && (
              <button
                type="button"
                onClick={() => setDepartmentIds([])}
                className="text-[11px] text-amber-400 hover:text-amber-300 cursor-pointer"
              >
                Limpar seleção
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={deptSearch}
              onChange={(e) => setDeptSearch(e.target.value)}
              placeholder="Filtrar departamentos por nome, código ou sessão..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="max-h-48 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900/50 p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {filteredDepartments.map((dept) => {
              const checked = departmentIds.includes(dept.id);
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => toggleDepartment(dept.id)}
                  className={cn(
                    'flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-left text-[11px] transition-colors cursor-pointer',
                    checked
                      ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                      : 'bg-zinc-950/70 border-zinc-800/80 text-zinc-400 hover:border-zinc-700'
                  )}
                >
                  <span className="truncate">
                    <span className="font-mono text-zinc-500 mr-1">[{dept.code}]</span>
                    {dept.name}
                  </span>
                  {checked && <Check className="w-3 h-3 text-amber-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Categorias Vinculadas (multi-departamento e multi-categoria) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-semibold text-zinc-300">
              Categorias Vinculadas ({categoryIds.length} selecionadas)
            </label>
            <div className="flex items-center gap-2">
              {availableCategories.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextIds = Array.from(
                      new Set([...categoryIds, ...availableCategories.map((c) => c.id)])
                    );
                    setCategoryIds(nextIds);
                  }}
                  className="text-[11px] text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  Selecionar visíveis ({availableCategories.length})
                </button>
              )}
              {categoryIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCategoryIds([])}
                  className="text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
              placeholder="Filtrar categorias por nome..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="max-h-48 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900/50 p-2 flex flex-wrap gap-1.5">
            {availableCategories.length === 0 ? (
              <p className="text-[11px] text-zinc-500 p-2">
                Nenhuma categoria encontrada para o filtro atual.
              </p>
            ) : (
              availableCategories.map((cat) => {
                const checked = categoryIds.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={cn(
                      'px-2 py-1 rounded-lg border text-[11px] transition-colors cursor-pointer',
                      checked
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                    )}
                  >
                    {cat.name}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Switches de Status */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-zinc-800">
          {(
            [
              ['Marca Ativa', isActive, setIsActive],
              ['Distribuidor Autorizado', isAuthorizedDistributor, setIsAuthorizedDistributor],
              ['Destaque na Loja', isFeatured, setIsFeatured],
            ] as const
          ).map(([label, val, setter]) => (
            <label
              key={label}
              className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800 cursor-pointer"
            >
              <span className="text-[11px] font-medium text-zinc-200">{label}</span>
              <input
                type="checkbox"
                checked={val}
                onChange={(e) => setter(e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
            </label>
          ))}
        </div>
      </div>
    </SideDrawer>
  );
}
