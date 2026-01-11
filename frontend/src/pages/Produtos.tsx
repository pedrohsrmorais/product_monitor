import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { api } from "@/services/api";
import type { ProductDetailsResponse } from "@/services/api";

import { MainLayout } from "@/components/layout/MainLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { ProductsGrid } from "@/components/scraping/ProductsGrid";
import { ProductDetailsModal } from "@/components/scraping/ProductDetailsModal";

import { Product } from "@/types/scraping";

export default function Produtos() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchParams] = useSearchParams();
  const executionId = searchParams.get("execution");

  // modal states
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // GET details
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsData, setDetailsData] = useState<ProductDetailsResponse | null>(null);

  // DELETE product
  const [deleting, setDeleting] = useState(false);

  // POST fetch details now
  const [fetchingDetails, setFetchingDetails] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);

    api
      .getProducts(executionId ? { execution: executionId } : undefined)
      .then(setProducts)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [executionId]);

  async function handleOpenDetails(product: Product) {
    // abre modal já com o produto
    setSelectedProduct(product);
    setDetailsOpen(true);

    // reset estados do modal
    setFetchError(null);
    setFetchingDetails(false);

    // busca details salvos (se existirem)
    setDetailsLoading(true);
    setDetailsData(null);

    try {
      const data = await api.getProductDetails(product.id);
      setDetailsData(data);
    } catch (err) {
      // sem details ou erro — não quebra UX
      console.warn("Sem details (ou erro na rota):", err);
      setDetailsData(null);
    } finally {
      setDetailsLoading(false);
    }
  }

  function handleCloseDetails() {
    setDetailsOpen(false);
    setSelectedProduct(null);

    setDetailsData(null);
    setDetailsLoading(false);

    setDeleting(false);

    setFetchingDetails(false);
    setFetchError(null);
  }

  async function handleDeleteSelected() {
    if (!selectedProduct) return;
    if (!confirm("Deseja realmente excluir este produto?")) return;

    setDeleting(true);
    try {
      await api.deleteProduct(selectedProduct.id);

      // remove da lista
      setProducts((prev) => prev.filter((p) => p.id !== selectedProduct.id));

      handleCloseDetails();
    } catch (err) {
      console.error(err);
      alert("Erro ao excluir produto.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleFetchDetailsNow() {
    if (!selectedProduct) return;

    setFetchError(null);
    setFetchingDetails(true);

    try {
      const data = await api.fetchProductDetailsNow(selectedProduct.id);

      // mantém o shape do state do modal
      setDetailsData({
        product: data.product,
        details: data.details,
      });
    } catch (err: any) {
      console.error(err);
      setFetchError(err?.message || "Erro ao coletar detalhes.");
    } finally {
      setFetchingDetails(false);
    }
  }

  return (
    <MainLayout>
      <PageHeader
        title="Produtos Coletados"
        description="Visualize todos os produtos coletados pelo serviço de scraping"
      />

      {loading ? (
        <p>Carregando produtos...</p>
      ) : (
        <ProductsGrid
          products={products}
          onClickProduct={handleOpenDetails}
          // se quiser deletar direto no card, passe onDeleteProduct aqui
          // onDeleteProduct={(p) => { setSelectedProduct(p); setDetailsOpen(true); }}
        />
      )}

      <ProductDetailsModal
        open={detailsOpen}
        product={selectedProduct}
        detailsData={detailsData}
        loadingDetails={detailsLoading}
        deleting={deleting}
        fetchingDetails={fetchingDetails}
        fetchError={fetchError}
        onClose={handleCloseDetails}
        onOpenSite={() => {
          if (selectedProduct?.product_url) {
            window.open(
              selectedProduct.product_url,
              "_blank",
              "noopener,noreferrer"
            );
          }
        }}
        onDelete={handleDeleteSelected}
        onFetchDetails={handleFetchDetailsNow}
      />
    </MainLayout>
  );
}
