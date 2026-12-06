'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { AdminShell } from '@/components/AdminShell';
import {
  BrandFormModal,
  TaxonomyCategoryOption,
  TaxonomyDepartmentOption,
} from '@/components/brands/BrandFormModal';
import { BrandsShowcaseContainer } from '@/components/brands/BrandsShowcaseContainer';
import { BrandRecord } from '@/types/brands';
import { subscribeBrands } from '@/lib/firestore/brandService';
import { categoriesRepo } from '@/lib/firestore/repository';

export default function MarcasPage() {
  const [brands, setBrands] = useState<BrandRecord[]>([]);
  const [departments, setDepartments] = useState<TaxonomyDepartmentOption[]>([]);
  const [categories, setCategories] = useState<TaxonomyCategoryOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<BrandRecord | null>(null);

  useEffect(() => {
    const unsubBrands = subscribeBrands(
      (items) => {
        setBrands(items);
        setLoading(false);
      },
      () => {
        toast.error('Erro ao carregar marcas.');
        setLoading(false);
      }
    );

    const unsubTax = categoriesRepo.subscribe(
      (docs) => {
        const depts: TaxonomyDepartmentOption[] = [];
        const cats: TaxonomyCategoryOption[] = [];
        docs.forEach((d) => {
          if (d.nodeType === 'department') {
            const rawSec = String(d.sectionType || 'Componentes Eletrônicos');
            depts.push({
              id: d.id,
              code: String(d.code || ''),
              name: String(d.name || d.id),
              sectionType:
                rawSec === 'Electronic Components'
                  ? 'Componentes Eletrônicos'
                  : rawSec,
            });
          } else {
            cats.push({
              id: d.id,
              name: String(d.name || d.id),
              departmentId: String(d.departmentId || ''),
            });
          }
        });
        setDepartments(depts.sort((a, b) => a.name.localeCompare(b.name)));
        setCategories(cats.sort((a, b) => a.name.localeCompare(b.name)));
      },
      () => {}
    );

    return () => {
      unsubBrands();
      unsubTax();
    };
  }, []);

  const handleCreate = () => {
    setEditingBrand(null);
    setModalOpen(true);
  };

  const handleEdit = (brand: BrandRecord) => {
    setEditingBrand(brand);
    setModalOpen(true);
  };

  return (
    <AdminShell
      title="Marcas e Fabricantes"
      subtitle="Gerencie os fabricantes oficiais vinculados aos departamentos e produtos do catálogo"
      actions={
        <button
          type="button"
          onClick={handleCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova Marca
        </button>
      }
    >
      {loading ? (
        <div className="flex items-center justify-center h-64 text-zinc-400 gap-2 text-xs">
          <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
          Carregando marcas cadastradas...
        </div>
      ) : (
        <BrandsShowcaseContainer
          brands={brands}
          departments={departments}
          categories={categories}
          onCreateBrand={handleCreate}
          onEditBrand={handleEdit}
        />
      )}

      <BrandFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingBrand={editingBrand}
        departments={departments}
        categories={categories}
      />
    </AdminShell>
  );
}
