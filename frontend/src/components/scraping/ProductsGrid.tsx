import { useMemo, useState } from "react";
import { Search, Package, Filter, Trash2 } from "lucide-react";
import { Product, SUPPORTED_SITES } from "@/types/scraping";
import { ProductCard } from "./ProductCard";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";

interface ProductsGridProps {
  products: Product[];
  onClickProduct?: (product: Product) => void; // abre modal
  onDeleteProduct?: (product: Product) => void; // opcional: excluir
  showDelete?: boolean; // opcional (default = true se onDeleteProduct existir)
}

export function ProductsGrid({
  products,
  onClickProduct,
  onDeleteProduct,
  showDelete,
}: ProductsGridProps) {
  const [searchFilter, setSearchFilter] = useState("");
  const [siteFilter, setSiteFilter] = useState("all");

  const canDelete = Boolean(onDeleteProduct);
  const shouldShowDelete = showDelete ?? canDelete;

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch = product.name
        .toLowerCase()
        .includes(searchFilter.toLowerCase());

      // seu tipo antigo usa product.marketplace
      const matchesSite =
        siteFilter === "all" || product.marketplace === siteFilter;

      return matchesSearch && matchesSite;
    });
  }, [products, searchFilter, siteFilter]);

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar produtos..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select value={siteFilter} onValueChange={setSiteFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filtrar por site" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os sites</SelectItem>

              {SUPPORTED_SITES.map((site) => (
                <SelectItem key={site.id} value={site.id}>
                  <span className="flex items-center gap-2">
                    <span>{site.icon}</span>
                    <span>{site.name}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Results count */}
      <p className="text-sm text-muted-foreground">
        {filteredProducts.length} produto
        {filteredProducts.length !== 1 ? "s" : ""} encontrado
        {filteredProducts.length !== 1 ? "s" : ""}
      </p>

      {/* Grid */}
      {filteredProducts.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredProducts.map((product) => {
            const clickable = Boolean(onClickProduct);

            return (
              <div key={product.id} className="relative">
                {/* botão delete (opcional) */}
                {shouldShowDelete && canDelete ? (
                  <div className="absolute right-2 top-2 z-10">
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="h-9 w-9 rounded-full shadow"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onDeleteProduct?.(product);
                      }}
                      aria-label="Excluir produto"
                      title="Excluir"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ) : null}

                {/* Card clicável (abre modal) */}
                {clickable ? (
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => onClickProduct?.(product)}
                  >
                    <ProductCard product={product} />
                  </button>
                ) : (
                  <ProductCard product={product} />
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="rounded-full bg-muted p-4">
            <Package className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="mt-4 text-lg font-medium">Nenhum produto encontrado</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Tente ajustar os filtros ou realizar uma nova coleta.
          </p>
        </div>
      )}
    </div>
  );
}
