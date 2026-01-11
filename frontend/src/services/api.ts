const API_BASE_URL = "https://originlab.com.br/api";

/* =========================
   Types
========================= */
export interface SelectedMarketplace {
  scraper_key: string;
  max_items: number;
}

export type ProductDetailsResponse = {
  product: {
    id: number;
    scrape_job_id: number;
    marketplace_id: number;
    name: string;
    price_value: number | null;
    price_text: string | null;
    product_url: string;
    image_url: string | null;
    scraped_at: string;
  };
  details: null | {
    id: number;
    description: string | null;
    specs_json: any;
    content_hash: string | null;
    collected_at: string;
  };
};

export type ProductDetailsFetchResponse = ProductDetailsResponse & {
  cached?: boolean;
  status?: "cached" | "fetched" | "busy" | "failed" | string;
  source?: string;
  message?: string;
};

/* =========================
   Helpers
========================= */
function getAuthHeaders() {
  const token = localStorage.getItem("token");

  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function handleResponse<T = any>(response: Response): Promise<T> {
  const contentType = response.headers.get("content-type") || "";
  const rawText = await response.text();

  // 204 No Content
  if (response.status === 204) {
    return undefined as unknown as T;
  }

  // Erros HTTP
  if (!response.ok) {
    if (contentType.includes("application/json")) {
      try {
        const data = rawText ? JSON.parse(rawText) : null;
        const message = data?.error || data?.message || "Erro na requisição";
        throw new Error(message);
      } catch {
        throw new Error("Erro na requisição (JSON inválido).");
      }
    }

    const snippet = rawText?.slice(0, 200)?.replace(/\s+/g, " ").trim();
    throw new Error(
      `Erro HTTP ${response.status}. Resposta não-JSON: ${snippet || "vazio"}`
    );
  }

  // OK mas não é JSON
  if (!contentType.includes("application/json")) {
    return rawText as unknown as T;
  }

  // OK JSON
  if (!rawText) return undefined as unknown as T;
  return JSON.parse(rawText) as T;
}

/**
 * Aceita params com string/number/boolean e remove undefined/null
 */
function buildQuery(
  params?: Record<string, string | number | boolean | undefined | null>
) {
  if (!params) return "";

  const qs = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    qs.set(key, String(value));
  }

  const query = qs.toString();
  return query ? `?${query}` : "";
}

/* =========================
   API
========================= */
export const api = {
  /* =========================
     Auth
  ========================= */
  login(email: string, password: string) {
    return fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({ email, password }),
    }).then((res) => handleResponse(res));
  },

  /* =========================
     Scraping
  ========================= */
  startScraping(searchTerm: string, marketplaces: SelectedMarketplace[]) {
    return fetch(`${API_BASE_URL}/scrape`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({
        search_term: searchTerm,
        marketplaces,
      }),
    }).then((res) => handleResponse(res));
  },

  /* =========================
     Products
  ========================= */

  // GET /products?execution=...&search_term=...&site=...
  getProducts(params?: {
    execution?: string;
    search_term?: string;
    site?: string;
  }) {
    const query = buildQuery(params);

    return fetch(`${API_BASE_URL}/products${query}`, {
      method: "GET",
      headers: getAuthHeaders(),
    }).then((res) => handleResponse(res));
  },

  // GET /products/:id/details
  getProductDetails(productId: string | number) {
    return fetch(`${API_BASE_URL}/products/${productId}/details`, {
      method: "GET",
      headers: getAuthHeaders(),
    }).then((res) => handleResponse<ProductDetailsResponse>(res));
  },

  // POST /products/:id/details/fetch
  fetchProductDetailsNow(productId: string | number) {
    return fetch(`${API_BASE_URL}/products/${productId}/details/fetch`, {
      method: "POST",
      headers: getAuthHeaders(),
    }).then((res) => handleResponse<ProductDetailsFetchResponse>(res));
  },

  // DELETE /products/:id  -> retorna 204
  deleteProduct(productId: string | number) {
    return fetch(`${API_BASE_URL}/products/${productId}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    }).then((res) => handleResponse<void>(res));
  },

  /* =========================
     Jobs / Executions
  ========================= */
  getJobs() {
    return fetch(`${API_BASE_URL}/jobs`, {
      method: "GET",
      headers: getAuthHeaders(),
    }).then((res) => handleResponse(res));
  },

  /* =========================
     Marketplaces
  ========================= */
  getMarketplaces() {
    return fetch(`${API_BASE_URL}/marketplaces`, {
      method: "GET",
      headers: getAuthHeaders(),
    }).then((res) => handleResponse(res));
  },

  exportDatabase(format: "json" | "xlsx") {
    return fetch(`${API_BASE_URL}/extractions/db?format=${format}`, {
      method: "GET",
      headers: getAuthHeaders(),
    }).then(async (res) => {
      // aqui NÃO usa handleResponse, porque a resposta é arquivo (blob)
      if (!res.ok) {
        const contentType = res.headers.get("content-type") || "";
        const raw = await res.text();

        if (contentType.includes("application/json")) {
          try {
            const data = raw ? JSON.parse(raw) : null;
            throw new Error(data?.message || data?.error || "Erro ao exportar.");
          } catch {
            throw new Error("Erro ao exportar (JSON inválido).");
          }
        }

        throw new Error(`Erro HTTP ${res.status}: ${raw?.slice(0, 200) || "sem resposta"}`);
      }

      return res.blob();
    });
  },
  
};
