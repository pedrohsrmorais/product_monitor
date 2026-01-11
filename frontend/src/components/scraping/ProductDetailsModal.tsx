import { useMemo } from "react";
import { ExternalLink, Trash2, Info, RefreshCcw } from "lucide-react";
import { Product, SUPPORTED_SITES } from "@/types/scraping";
import type { ProductDetailsResponse } from "@/types/scraping";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

function formatPrice(product: Product) {
  if (product.price_text) return product.price_text;
  if (product.price_value != null) {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(product.price_value);
  }
  return "—";
}

export function ProductDetailsModal({
  open,
  product,
  detailsData,
  loadingDetails,
  deleting,
  fetchingDetails,
  fetchError,
  onClose,
  onOpenSite,
  onDelete,
  onFetchDetails,
}: {
  open: boolean;
  product: Product | null;
  detailsData: ProductDetailsResponse | null;
  loadingDetails: boolean;
  deleting: boolean;

  // ✅ novos
  fetchingDetails: boolean;
  fetchError: string | null;
  onFetchDetails: () => void;

  onClose: () => void;
  onOpenSite: () => void;
  onDelete: () => void;
}) {
  const site = useMemo(() => {
    if (!product) return null;
    return SUPPORTED_SITES.find((s) => s.id === product.marketplace) || null;
  }, [product]);

  if (!open || !product) return null;

  const details = detailsData?.details ?? null;
  const hasDetails = Boolean(details?.description || details?.specs_json);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        className="absolute inset-0 bg-black/60"
        onClick={onClose}
        aria-label="Fechar modal"
      />

      <div className="relative z-10 w-[min(980px,96vw)] max-h-[90vh] overflow-auto rounded-2xl bg-background text-foreground shadow-xl border">
        {/* header */}
        <div className="flex items-start justify-between gap-4 border-b p-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">Detalhes do produto</h2>
              <Badge variant="secondary" className="gap-1">
                <span>{site?.icon}</span>
                <span>{site?.name ?? product.marketplace}</span>
              </Badge>
            </div>

            <p className="mt-2 text-sm text-muted-foreground line-clamp-2">
              {product.name}
            </p>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg px-3 py-1 text-sm hover:bg-muted"
          >
            Fechar
          </button>
        </div>

        {/* body */}
        <div className="p-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-5">
            {/* imagem + ações */}
            <div className="md:col-span-2">
              <div className="overflow-hidden rounded-2xl border bg-muted">
                <img
                  src={
                    product.image_url ||
                    "https://images.unsplash.com/photo-1560343090-f0409e92791a?w=600&h=600&fit=crop"
                  }
                  alt={product.name}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </div>

              <div className="mt-4 space-y-2">
                <div className="rounded-xl border p-3">
                  <div className="text-xs text-muted-foreground">Preço</div>
                  <div className="mt-1 text-xl font-semibold text-primary">
                    {formatPrice(product)}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenSite();
                    }}
                  >
                    <ExternalLink className="h-4 w-4" />
                    Ver no site
                  </Button>

                  <Button
                    variant="destructive"
                    className="w-full"
                    disabled={deleting}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete();
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                    {deleting ? "Excluindo..." : "Excluir"}
                  </Button>
                </div>

                {/* ✅ novo botão */}
                <Button
                  variant={hasDetails ? "secondary" : "default"}
                  className="w-full"
                  disabled={fetchingDetails || loadingDetails}
                  onClick={(e) => {
                    e.stopPropagation();
                    onFetchDetails();
                  }}
                >
                  <RefreshCcw className="h-4 w-4" />
                  {fetchingDetails
                    ? "Buscando detalhes..."
                    : hasDetails
                    ? "Atualizar detalhes"
                    : "Pegar detalhes agora"}
                </Button>

                {/* ✅ erro bonito */}
                {fetchError ? (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                    {fetchError}
                  </div>
                ) : null}
              </div>
            </div>

            {/* detalhes */}
            <div className="md:col-span-3 space-y-4">
              {loadingDetails ? (
                <div className="rounded-2xl border p-4">
                  <div className="text-sm font-medium">Carregando detalhes...</div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Buscando descrição e especificações coletadas.
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl border p-4">
                    <div className="text-sm font-medium">Descrição</div>
                    <div className="mt-2 text-sm text-muted-foreground whitespace-pre-wrap">
                      {details?.description ? (
                        details.description
                      ) : (
                        <div className="flex items-start gap-2">
                          <Info className="mt-0.5 h-4 w-4" />
                          <span>
                            Ainda não há detalhes coletados. Clique em{" "}
                            <b>Pegar detalhes agora</b> para coletar.
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border p-4">
                    <div className="text-sm font-medium">Especificações</div>
                    {details?.specs_json ? (
                      <pre className="mt-3 overflow-auto rounded-xl bg-muted p-3 text-xs">
                        {typeof details.specs_json === "string"
                          ? details.specs_json
                          : JSON.stringify(details.specs_json, null, 2)}
                      </pre>
                    ) : (
                      <p className="mt-2 text-sm text-muted-foreground">
                        Sem especificações coletadas ainda.
                      </p>
                    )}
                  </div>

                  <div className="rounded-2xl border p-4">
                    <div className="text-sm font-medium">Reviews</div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Quando você criar a tabela/rota de reviews, eu conecto aqui.
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="border-t p-4 text-xs text-muted-foreground">
          Se não houver details, o modal ainda mostra o produto com clareza e permite excluir.
        </div>
      </div>
    </div>
  );
}
