import { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles,
  Search,
  TrendingUp,
  ThumbsDown,
  ThumbsUp,
  MessageCircle,
  Wand2,
  Database,
  Filter,
  FileSpreadsheet,
  UploadCloud,
  ShieldAlert,
  Flame,
  BarChart3,
  LineChart,
  PieChart,
  Radar,
  Layers,
  ScanSearch,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Target,
  Tags,
  Gauge,
  ListChecks,
  Brain,
  Zap,
  ChevronRight,
  Box,
} from "lucide-react";

import { MainLayout } from "@/components/layout/MainLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

type SelectionMode = "filters" | "manual" | "excel";

type PurpleIARequest = {
  selectionMode: SelectionMode;
  filters?: {
    marketplace?: string;
    keyword?: string;
    category?: string;
    sellerType?: "oficial" | "marketplace" | "todos";
    minRating?: number;
    minReviews?: number;
    priceMin?: number;
    priceMax?: number;
    shipping?: "full" | "normal" | "todos";
  };
  itemIds?: number[];
  excelFileName?: string;
};

type MockKpi = {
  label: string;
  value: string;
  delta: number; // %
  icon: React.ReactNode;
  hint: string;
};

type TrendPoint = { label: string; value: number };
type Bucket = { label: string; value: number; note?: string };

type MockResult = {
  runMeta: {
    model: string;
    latencyMs: number;
    tokens: number;
    rowsScanned: number;
    marketplace: string;
    lastUpdated: string;
    confidence: number; // 0..1
  };
  summary: string;

  kpis: MockKpi[];

  pipeline: Array<{
    step: string;
    status: "ok" | "warn" | "running";
    detail: string;
    ms: number;
  }>;

  marketTrends: string[];
  alerts: Array<{ title: string; severity: "high" | "medium" | "low"; why: string }>;

  bestChoices: Array<{ title: string; reason: string; score: number; price: string }>;
  worstChoices: Array<{ title: string; reason: string; score: number; price: string }>;

  reviewInsights: Array<{ theme: string; evidence: string; sentiment: "pos" | "neg" | "mix" }>;

  demandForecast: TrendPoint[]; // barras
  seasonality: TrendPoint[]; // linha fake
  priceDistribution: Bucket[];
  featureGaps: Array<{ gap: string; impact: "alto" | "médio" | "baixo"; signal: string }>;
  competitors: Array<{ name: string; share: number; move: "up" | "down" | "flat" }>;

  clusters: Array<{
    name: string;
    size: number;
    persona: string;
    priceBand: string;
    winningAngle: string;
  }>;

  purpleItem: {
    title: string;
    whyPurple: string;
    differentiators: string[];
    goToMarket: string[];
    risks: string[];
  } | null;
};

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function formatMs(ms: number) {
  if (ms < 1000) return `${ms}ms`;
  const s = Math.round((ms / 1000) * 10) / 10;
  return `${s}s`;
}

function badgeTone(sev: "high" | "medium" | "low") {
  if (sev === "high") return "border-red-500/30 bg-red-500/10 text-red-500";
  if (sev === "medium") return "border-amber-500/30 bg-amber-500/10 text-amber-500";
  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500";
}

function sentimentTone(s: "pos" | "neg" | "mix") {
  if (s === "pos") return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500";
  if (s === "neg") return "border-red-500/30 bg-red-500/10 text-red-500";
  return "border-sky-500/30 bg-sky-500/10 text-sky-500";
}

/** Barras simples (mock chart) */
function BarMiniChart({ data }: { data: TrendPoint[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-12 gap-2 items-end">
        {data.map((d, idx) => {
          const h = Math.round((d.value / max) * 100);
          return (
            <div key={idx} className="col-span-2 sm:col-span-1">
              <div className="rounded-md border bg-muted/30 h-24 flex items-end p-1">
                <div
                  className="w-full rounded-sm bg-foreground/80"
                  style={{ height: `${Math.max(6, h)}%` }}
                  title={`${d.label}: ${d.value}`}
                />
              </div>
              <div className="mt-1 text-[10px] text-muted-foreground text-center truncate">
                {d.label}
              </div>
            </div>
          );
        })}
      </div>
      <div className="text-xs text-muted-foreground">
        *Gráfico mockado (barras proporcionalmente simuladas).
      </div>
    </div>
  );
}

/** Linha fake usando “pontos” */
function LineMiniChart({ data }: { data: TrendPoint[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-3">
      <div className="rounded-lg border bg-muted/30 p-4">
        <div className="flex items-end gap-2">
          {data.map((d, idx) => {
            const h = Math.round((d.value / max) * 100);
            return (
              <div key={idx} className="flex-1">
                <div className="h-20 flex items-end">
                  <div
                    className="w-full rounded-sm bg-foreground/60"
                    style={{ height: `${Math.max(6, h)}%` }}
                    title={`${d.label}: ${d.value}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex justify-between text-[10px] text-muted-foreground">
          {data.map((d, idx) => (
            <span key={idx} className="truncate max-w-[16%]">
              {d.label}
            </span>
          ))}
        </div>
      </div>
      <div className="text-xs text-muted-foreground">
        *Linha/seasonality mockada (representação simplificada).
      </div>
    </div>
  );
}

function Meter({ label, value, hint }: { label: string; value: number; hint?: string }) {
  const pct = Math.round(clamp01(value) * 100);
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm font-medium flex items-center gap-2">
          <Gauge className="h-4 w-4" />
          {label}
        </div>
        <div className="text-sm font-semibold">{pct}%</div>
      </div>
      <div className="mt-3 h-2 w-full rounded-full bg-border overflow-hidden">
        <div className="h-full bg-foreground/80" style={{ width: `${pct}%` }} />
      </div>
      {hint ? <p className="mt-2 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function KpiCard({ kpi }: { kpi: MockKpi }) {
  const up = kpi.delta >= 0;
  return (
    <div className="rounded-xl border bg-muted/20 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">{kpi.label}</p>
          <p className="text-2xl font-bold leading-none">{kpi.value}</p>
        </div>
        <div className="h-10 w-10 rounded-lg border bg-background flex items-center justify-center">
          {kpi.icon}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <div
          className={[
            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs",
            up
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
              : "border-red-500/30 bg-red-500/10 text-red-500",
          ].join(" ")}
        >
          {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
          {Math.abs(kpi.delta).toFixed(1)}%
        </div>
        <p className="text-xs text-muted-foreground truncate max-w-[62%]">{kpi.hint}</p>
      </div>
    </div>
  );
}

function StepPill({
  status,
  label,
  detail,
  ms,
}: {
  status: "ok" | "warn" | "running";
  label: string;
  detail: string;
  ms: number;
}) {
  const tone =
    status === "ok"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
      : status === "warn"
      ? "border-amber-500/30 bg-amber-500/10 text-amber-500"
      : "border-sky-500/30 bg-sky-500/10 text-sky-500";

  const Icon =
    status === "ok" ? CheckCircle2 : status === "warn" ? AlertTriangle : Clock;

  return (
    <div className="rounded-lg border bg-muted/20 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${tone}`}>
              <Icon className="h-3 w-3" />
              {status === "ok" ? "OK" : status === "warn" ? "WARN" : "RUN"}
            </span>
            <p className="text-sm font-medium truncate">{label}</p>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <div className="text-xs text-muted-foreground whitespace-nowrap">{formatMs(ms)}</div>
      </div>
    </div>
  );
}

function SoftTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border bg-muted/20 px-2.5 py-1 text-xs">
      {children}
    </span>
  );
}

export default function PurpleIA() {
  const { toast } = useToast();

  // seleção
  const [mode, setMode] = useState<SelectionMode>("filters");
  const [isLoading, setIsLoading] = useState(false);

  // filtros (simulando Mercado Livre)
  const [marketplace, setMarketplace] = useState("mercado_livre");
  const [keyword, setKeyword] = useState("fones bluetooth");
  const [category, setCategory] = useState("Eletrônicos");
  const [sellerType, setSellerType] = useState<"oficial" | "marketplace" | "todos">("todos");
  const [shipping, setShipping] = useState<"full" | "normal" | "todos">("todos");
  const [minRating, setMinRating] = useState<string>("4.3");
  const [minReviews, setMinReviews] = useState<string>("250");
  const [priceMin, setPriceMin] = useState<string>("99");
  const [priceMax, setPriceMax] = useState<string>("399");

  // manual
  const [manualIds, setManualIds] = useState<string>("101, 102, 205 333");

  // excel drop
  const [dragOver, setDragOver] = useState(false);
  const [excelFileName, setExcelFileName] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [result, setResult] = useState<MockResult | null>(null);

  const parsedManualIds = useMemo(() => {
    const ids = manualIds
      .split(/[,;\s]+/g)
      .map((v) => v.trim())
      .filter(Boolean)
      .map((v) => Number(v))
      .filter((n) => Number.isFinite(n) && n > 0);
    return Array.from(new Set(ids));
  }, [manualIds]);

  const selectionSummary = useMemo(() => {
    if (mode === "filters") {
      const parts = [
        marketplace ? `marketplace=${marketplace}` : "",
        keyword ? `keyword="${keyword}"` : "",
        category ? `categoria="${category}"` : "",
        sellerType !== "todos" ? `seller=${sellerType}` : "",
        shipping !== "todos" ? `shipping=${shipping}` : "",
        minRating ? `minRating=${minRating}` : "",
        minReviews ? `minReviews=${minReviews}` : "",
        priceMin ? `minPrice=${priceMin}` : "",
        priceMax ? `maxPrice=${priceMax}` : "",
      ].filter(Boolean);
      return parts.join(" • ");
    }
    if (mode === "manual") {
      return `IDs: ${parsedManualIds.slice(0, 10).join(", ")}${parsedManualIds.length > 10 ? "…" : ""}`;
    }
    return excelFileName ? `Arquivo: ${excelFileName}` : "Sem arquivo carregado";
  }, [
    mode,
    marketplace,
    keyword,
    category,
    sellerType,
    shipping,
    minRating,
    minReviews,
    priceMin,
    priceMax,
    parsedManualIds,
    excelFileName,
  ]);

  function fakeModelRun(payload: PurpleIARequest): MockResult {
    // Usa alguns valores do payload só pra “parecer real” (mas tudo mock)
    const baseRows =
      payload.selectionMode === "manual"
        ? Math.max(1200, (payload.itemIds?.length || 1) * 480)
        : payload.selectionMode === "excel"
        ? 182_400
        : 96_500;

    const kw = payload.filters?.keyword || "produto";
    const cat = payload.filters?.category || "Categoria";
    const conf = payload.selectionMode === "excel" ? 0.86 : payload.selectionMode === "manual" ? 0.78 : 0.82;

    const now = new Date();
    const lastUpdated = now.toLocaleString("pt-BR");

    const kpis: MockKpi[] = [
      {
        label: "Demanda estimada (30d)",
        value: "↑ 18.4%",
        delta: 18.4,
        icon: <TrendingUp className="h-5 w-5" />,
        hint: `Sinal forte em "${kw}"`,
      },
      {
        label: "Concorrência (densidade)",
        value: "Alta",
        delta: -6.2,
        icon: <Layers className="h-5 w-5" />,
        hint: "Muitos listings similares",
      },
      {
        label: "Preço ‘sweet spot’",
        value: "R$ 149–219",
        delta: 3.1,
        icon: <Target className="h-5 w-5" />,
        hint: "Maior conversão simulada",
      },
      {
        label: "Risco de devolução",
        value: "Médio",
        delta: 1.7,
        icon: <ShieldAlert className="h-5 w-5" />,
        hint: "Motivos: bateria/encaixe",
      },
    ];

    const pipeline = [
      {
        step: "Ingestão e amostragem do banco (ML)",
        status: "ok" as const,
        detail: `Scan em ${baseRows.toLocaleString("pt-BR")} linhas • dedupe + normalização`,
        ms: 420,
      },
      {
        step: "Detecção de padrões de preço / frete",
        status: "ok" as const,
        detail: "Buckets por faixa + outliers + elasticidade (mock)",
        ms: 610,
      },
      {
        step: "Clusterização de listings similares",
        status: "warn" as const,
        detail: "Encontradas colunas com ruído (títulos inconsistentes) • normalização aplicada",
        ms: 740,
      },
      {
        step: "Mineração de reviews e tópicos",
        status: "ok" as const,
        detail: "Topic modeling + sentiment (mock)",
        ms: 930,
      },
      {
        step: "Geração de oportunidades Purple Cow",
        status: "running" as const,
        detail: "Score de diferenciação + gap analysis (mock)",
        ms: 580,
      },
    ];

    const demandForecast: TrendPoint[] = [
      { label: "W+1", value: 62 },
      { label: "W+2", value: 71 },
      { label: "W+3", value: 78 },
      { label: "W+4", value: 86 },
      { label: "W+5", value: 90 },
      { label: "W+6", value: 95 },
      { label: "W+7", value: 92 },
      { label: "W+8", value: 98 },
      { label: "W+9", value: 101 },
      { label: "W+10", value: 108 },
      { label: "W+11", value: 104 },
      { label: "W+12", value: 112 },
    ];

    const seasonality: TrendPoint[] = [
      { label: "Jan", value: 42 },
      { label: "Fev", value: 39 },
      { label: "Mar", value: 45 },
      { label: "Abr", value: 52 },
      { label: "Mai", value: 57 },
      { label: "Jun", value: 61 },
      { label: "Jul", value: 66 },
      { label: "Ago", value: 63 },
      { label: "Set", value: 70 },
      { label: "Out", value: 76 },
      { label: "Nov", value: 88 },
      { label: "Dez", value: 94 },
    ];

    const priceDistribution: Bucket[] = [
      { label: "R$ 0–99", value: 14, note: "entrada / baixa margem" },
      { label: "R$ 100–149", value: 28, note: "volume alto" },
      { label: "R$ 150–219", value: 32, note: "sweet spot" },
      { label: "R$ 220–299", value: 18, note: "competição agressiva" },
      { label: "R$ 300+", value: 8, note: "premium" },
    ];

    const competitors = [
      { name: "Marca A (genérica)", share: 18, move: "up" as const },
      { name: "Marca B (importado)", share: 14, move: "flat" as const },
      { name: "Marca C (oficial)", share: 12, move: "down" as const },
      { name: "White label", share: 10, move: "up" as const },
      { name: "Outros", share: 46, move: "flat" as const },
    ];

    const bestChoices = [
      {
        title: `Kit "${kw}" com estojo + bateria 30h`,
        reason: "Alta percepção de valor + baixa taxa de reclamação em autonomia (mock).",
        score: 91,
        price: "R$ 189",
      },
      {
        title: `Modelo esportivo (gancho) + IPX5`,
        reason: "Menos devolução por “queda do ouvido”; bom para nicho fitness.",
        score: 88,
        price: "R$ 159",
      },
      {
        title: `Versão ‘microfone forte’ para calls`,
        reason: "Gap recorrente em reviews: call/ruído; esse cluster performa acima.",
        score: 86,
        price: "R$ 219",
      },
    ];

    const worstChoices = [
      {
        title: `Entry-level sem marca + descrição curta`,
        reason: "Alta reclamação sobre durabilidade e assistência; baixo CTR simulado.",
        score: 44,
        price: "R$ 89",
      },
      {
        title: `Produto “premium” sem diferenciação`,
        reason: "Preço alto sem prova social; cai em comparação direta com marcas oficiais.",
        score: 51,
        price: "R$ 349",
      },
      {
        title: `Combo exagerado (muitos extras)`,
        reason: "Confunde posicionamento; reviews apontam “parece gambiarra/baixa qualidade”.",
        score: 56,
        price: "R$ 279",
      },
    ];

    const reviewInsights: MockResult["reviewInsights"] = [
      {
        theme: "Bateria e autonomia",
        evidence: "Quando promete 24h+ e entrega, vira argumento principal; quando falha, devolução sobe.",
        sentiment: "mix",
      },
      {
        theme: "Conforto / encaixe",
        evidence: "Tamanho da ponteira + pressão no ouvido é top 3 de reclamações recorrentes.",
        sentiment: "mix",
      },
      {
        theme: "Microfone em ambientes ruidosos",
        evidence: "Alta demanda para calls; produtos com “voz limpa” ganham destaque nos comentários.",
        sentiment: "pos",
      },
      {
        theme: "Qualidade do Bluetooth / delay",
        evidence: "Gaming e vídeo: delay é criticado; promessa de baixa latência aumenta conversão (mock).",
        sentiment: "neg",
      },
    ];

    const marketTrends = [
      `Crescimento de buscas por "${kw}" com foco em “microfone bom” e “ANC” (mock).`,
      "Faixas de preço com maior tração: R$ 150–219.",
      "Modelos esportivos e compactos têm melhor retenção (menos devolução).",
      "Listings com foto do produto no ouvido + prova de autonomia performam melhor.",
      `No cluster ${cat}, diferenciação via “call clarity” e garantia local aparece como brecha.`,
    ];

    const featureGaps = [
      { gap: "ANC real (não só ‘noise reduction’)", impact: "alto", signal: "Muitas perguntas no Q&A + reviews citam ruído." },
      { gap: "Garantia local clara (12m) + assistência", impact: "alto", signal: "Medo de defeito/sem suporte derruba compra." },
      { gap: "Ponteiras extras e guia de ajuste", impact: "médio", signal: "Reclamações de encaixe; baixo custo de melhoria." },
      { gap: "Modo baixa latência", impact: "médio", signal: "Gaming/vídeo citam delay; diferencial fácil de comunicar." },
      { gap: "App com equalização", impact: "baixo", signal: "Desejável, mas não decisivo na faixa de preço." },
    ];

    const clusters = [
      {
        name: "Cluster A • ‘Call First’",
        size: 24,
        persona: "Trabalho remoto / reuniões",
        priceBand: "R$ 180–260",
        winningAngle: "Microfone + supressão de ruído + prova social",
      },
      {
        name: "Cluster B • ‘Fitness / Outdoor’",
        size: 18,
        persona: "Academia / corrida",
        priceBand: "R$ 130–200",
        winningAngle: "Encaixe + IPX + bateria realista",
      },
      {
        name: "Cluster C • ‘Value Monster’",
        size: 31,
        persona: "Compra racional / custo-benefício",
        priceBand: "R$ 120–180",
        winningAngle: "Bundle mínimo + fotos boas + reviews de durabilidade",
      },
      {
        name: "Cluster D • ‘Premium sem prova’",
        size: 9,
        persona: "Compra aspiracional",
        priceBand: "R$ 300+",
        winningAngle: "Cai sem marca forte/garantia — alto risco",
      },
    ];

    const alerts: MockResult["alerts"] = [
      {
        title: "Concorrência com ‘white label’ em alta",
        severity: "medium",
        why: "Aparecem muitos SKUs similares disputando preço e anúncio.",
      },
      {
        title: "Risco de devolução por ‘encaixe’",
        severity: "high",
        why: "Tema recorrente em reviews; afeta reputação e custos.",
      },
      {
        title: "Oportunidade de diferenciação: microfone/calls",
        severity: "low",
        why: "Poucos listings comunicam isso bem, mas a demanda é alta.",
      },
    ];

    const hasPurple = payload.selectionMode !== "manual" || (payload.itemIds?.length || 0) >= 3;

    const purpleItem = hasPurple
      ? {
          title: `“${kw} Pro Call+” (mock) • foco em calls + bateria real`,
          whyPurple:
            "Combina 3 brechas do mercado em um único posicionamento: microfone forte, garantia clara e entrega do ‘sweet spot’ de preço.",
          differentiators: [
            "Microfone com supressão de ruído (promessa simples + demo no vídeo).",
            "Garantia local 12 meses com política de troca objetiva.",
            "Ponteiras extras + guia rápido de ajuste (reduz devolução).",
            "Modo baixa latência (gaming/vídeo) como bônus comunicável.",
          ],
          goToMarket: [
            "Título otimizado: ‘microfone forte’, ‘calls’, ‘bateria 30h’, ‘garantia 12m’.",
            "Criar criativos: teste de microfone (rua/ventilador) + autonomia real.",
            "Bundle mínimo (estojo + ponteiras) pra não confundir o produto.",
            "FAQ antecipando as 5 dúvidas mais frequentes (encaixe, garantia, bateria, latência, ANC).",
          ],
          risks: [
            "Prometer ANC forte sem entrega real aumenta devolução.",
            "Preço acima de R$ 260 sem marca forte tende a cair em comparação.",
            "Se o conteúdo (fotos/vídeo) não provar o microfone, perde o diferencial.",
          ],
        }
      : null;

    return {
      runMeta: {
        model: "purple-ia-mock-v1",
        latencyMs: 1730,
        tokens: 2840,
        rowsScanned: baseRows,
        marketplace: payload.filters?.marketplace || "mercado_livre",
        lastUpdated,
        confidence: conf,
      },
      summary:
        `A IA simulou uma varredura no banco do Mercado Livre para "${kw}" em ${cat}. ` +
        `Existe tração consistente na faixa R$ 150–219 e uma brecha clara em comunicação de microfone/calls e garantia. ` +
        `O risco principal está em devolução por encaixe e em listings premium sem prova social.`,
      kpis,
      pipeline,
      marketTrends,
      alerts,
      bestChoices,
      worstChoices,
      reviewInsights,
      demandForecast,
      seasonality,
      priceDistribution,
      featureGaps,
      competitors,
      clusters,
      purpleItem,
    };
  }

  async function handleAnalyze() {
    try {
      setIsLoading(true);
      setResult(null);

      const payload: PurpleIARequest =
        mode === "filters"
          ? {
              selectionMode: "filters",
              filters: {
                marketplace: marketplace || "mercado_livre",
                keyword: keyword || undefined,
                category: category || undefined,
                sellerType,
                shipping,
                minRating: minRating ? Number(minRating) : undefined,
                minReviews: minReviews ? Number(minReviews) : undefined,
                priceMin: priceMin ? Number(priceMin) : undefined,
                priceMax: priceMax ? Number(priceMax) : undefined,
              },
            }
          : mode === "manual"
          ? {
              selectionMode: "manual",
              itemIds: parsedManualIds,
              filters: { marketplace: marketplace || "mercado_livre" },
            }
          : {
              selectionMode: "excel",
              excelFileName: excelFileName || "planilha.xlsx",
              filters: { marketplace: marketplace || "mercado_livre" },
            };

      if (mode === "manual" && parsedManualIds.length === 0) {
        toast({
          title: "IDs vazios",
          description: "Informe ao menos 1 ID de item para análise manual.",
          variant: "destructive",
        });
        return;
      }

      if (mode === "excel" && !excelFileName) {
        toast({
          title: "Sem Excel",
          description: "Arraste um arquivo .xlsx/.csv ou selecione no botão para simular a ingestão.",
          variant: "destructive",
        });
        return;
      }

      // mock de “tempo de IA”
      await new Promise((r) => setTimeout(r, 650));
      const data = fakeModelRun(payload);
      setResult(data);

      toast({
        title: "Análise mock concluída",
        description: "A Purple IA gerou insights simulados com base no recorte do Mercado Livre.",
      });
    } catch (error: any) {
      console.error(error);
      toast({
        title: "Erro",
        description: error?.message || "Não foi possível executar a análise da Purple IA.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }

  function onPickFileClick() {
    fileInputRef.current?.click();
  }

  function onFilesPicked(files: FileList | null) {
    if (!files || files.length === 0) return;
    const f = files[0];
    setExcelFileName(f.name);
    toast({
      title: "Arquivo carregado (mock)",
      description: `Planilha detectada: ${f.name}. Pronta para análise simulada.`,
    });
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const files = e.dataTransfer.files;
    onFilesPicked(files);
  }

  const metaChips = useMemo(() => {
    if (!result) return [];
    const c = Math.round(result.runMeta.confidence * 100);
    return [
      { icon: <Database className="h-3.5 w-3.5" />, text: `${result.runMeta.rowsScanned.toLocaleString("pt-BR")} linhas` },
      { icon: <Brain className="h-3.5 w-3.5" />, text: result.runMeta.model },
      { icon: <Zap className="h-3.5 w-3.5" />, text: `${formatMs(result.runMeta.latencyMs)} • ${result.runMeta.tokens} tokens` },
      { icon: <CheckCircle2 className="h-3.5 w-3.5" />, text: `Confiança: ${c}%` },
      { icon: <Clock className="h-3.5 w-3.5" />, text: `Atualizado: ${result.runMeta.lastUpdated}` },
    ];
  }, [result]);

  return (
    <MainLayout>
      <PageHeader
        title="Purple IA • Mercado Livre"
        description="Dashboard mockado de inteligência de mercado: tendências, clusters, lacunas, forecast e insights no estilo Purple Cow."
      >
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setResult(null)} disabled={isLoading}>
            <Wand2 className="h-4 w-4" />
            Limpar
          </Button>
          <Button onClick={handleAnalyze} disabled={isLoading}>
            <Sparkles className="h-4 w-4" />
            {isLoading ? "Analisando..." : "Gerar insights"}
          </Button>
        </div>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* LEFT: seleção + upload */}
        <Card className="lg:col-span-1 glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ScanSearch className="h-5 w-5" />
              Seleção do banco (mock)
            </CardTitle>
            <CardDescription>
              Simule um recorte do banco do Mercado Livre (filtros, IDs ou planilha).
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid grid-cols-3 gap-2">
              <Button
                variant={mode === "filters" ? "default" : "outline"}
                onClick={() => setMode("filters")}
              >
                <Filter className="h-4 w-4" />
                Filtros
              </Button>
              <Button
                variant={mode === "manual" ? "default" : "outline"}
                onClick={() => setMode("manual")}
              >
                <Search className="h-4 w-4" />
                IDs
              </Button>
              <Button
                variant={mode === "excel" ? "default" : "outline"}
                onClick={() => setMode("excel")}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Excel
              </Button>
            </div>

            {/* filtros */}
            {mode === "filters" ? (
              <div className="space-y-3">
                <div className="space-y-2">
                  <p className="text-sm font-medium">Marketplace</p>
                  <Input
                    placeholder="mercado_livre"
                    value={marketplace}
                    onChange={(e) => setMarketplace(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Dica: deixe como <span className="font-medium">mercado_livre</span> pra ficar com “cara de ML”.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium">Categoria</p>
                  <Input
                    placeholder="Ex.: Eletrônicos"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium">Palavra-chave</p>
                  <Input
                    placeholder="Ex.: fones bluetooth"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Nota mínima</p>
                    <Input
                      placeholder="Ex.: 4.2"
                      value={minRating}
                      onChange={(e) => setMinRating(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Reviews mín.</p>
                    <Input
                      placeholder="Ex.: 200"
                      value={minReviews}
                      onChange={(e) => setMinReviews(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Preço mín.</p>
                    <Input
                      placeholder="Ex.: 99"
                      value={priceMin}
                      onChange={(e) => setPriceMin(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Preço máx.</p>
                    <Input
                      placeholder="Ex.: 399"
                      value={priceMax}
                      onChange={(e) => setPriceMax(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Tipo de seller</p>
                    <div className="rounded-lg border bg-muted/20 p-2 flex flex-wrap gap-2">
                      {(["todos", "oficial", "marketplace"] as const).map((v) => (
                        <button
                          key={v}
                          onClick={() => setSellerType(v)}
                          className={[
                            "px-3 py-1 rounded-full border text-xs transition",
                            sellerType === v ? "bg-foreground text-background" : "bg-background hover:bg-muted/40",
                          ].join(" ")}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-medium">Frete</p>
                    <div className="rounded-lg border bg-muted/20 p-2 flex flex-wrap gap-2">
                      {(["todos", "full", "normal"] as const).map((v) => (
                        <button
                          key={v}
                          onClick={() => setShipping(v)}
                          className={[
                            "px-3 py-1 rounded-full border text-xs transition",
                            shipping === v ? "bg-foreground text-background" : "bg-background hover:bg-muted/40",
                          ].join(" ")}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
                  Isso simula “o usuário selecionando o banco via filtros” antes da IA rodar.
                </div>
              </div>
            ) : null}

            {/* manual */}
            {mode === "manual" ? (
              <div className="space-y-3">
                <div className="space-y-2">
                  <p className="text-sm font-medium">IDs dos itens (vírgula / espaço)</p>
                  <Input
                    placeholder="Ex.: 101, 102, 205 333"
                    value={manualIds}
                    onChange={(e) => setManualIds(e.target.value)}
                  />
                </div>

                <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Detectados: <span className="font-medium">{parsedManualIds.length}</span>
                  </p>
                  <div className="text-xs font-mono break-words">
                    [{parsedManualIds.join(", ")}]
                  </div>
                </div>

                <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
                  Use isso pra simular “selecionar lotes de itens a dedo” (análise por amostra).
                </div>
              </div>
            ) : null}

            {/* excel */}
            {mode === "excel" ? (
              <div className="space-y-3">
                <div
                  onDragEnter={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOver(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOver(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOver(false);
                  }}
                  onDrop={onDrop}
                  className={[
                    "rounded-xl border p-4 transition",
                    dragOver ? "bg-foreground/5 border-foreground/30" : "bg-muted/20",
                  ].join(" ")}
                >
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded-lg border bg-background flex items-center justify-center">
                      <UploadCloud className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">Largue seu Excel aqui</p>
                      <p className="text-xs text-muted-foreground">
                        Arraste um <span className="font-medium">.xlsx</span> ou <span className="font-medium">.csv</span> para simular ingestão.
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button type="button" variant="outline" onClick={onPickFileClick}>
                          <FileSpreadsheet className="h-4 w-4" />
                          Selecionar arquivo
                        </Button>

                        {excelFileName ? (
                          <span className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs">
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                            <span className="truncate max-w-[200px]">{excelFileName}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Nenhum arquivo selecionado
                          </span>
                        )}
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        className="hidden"
                        accept=".xlsx,.xls,.csv"
                        onChange={(e) => onFilesPicked(e.target.files)}
                      />

                      <div className="mt-3 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
                        Mock de colunas esperadas: <span className="font-mono">item_id, titulo, preco, rating, reviews, frete, vendedor, categoria</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
                  Aqui a IA “simula” processar uma base grande (planilha) com mais confiança.
                </div>
              </div>
            ) : null}

            {/* resumo da seleção */}
            <div className="rounded-lg border bg-muted/20 p-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Database className="h-4 w-4" />
                Recorte atual
              </div>
              <p className="mt-2 text-xs text-muted-foreground break-words">
                {selectionSummary || "—"}
              </p>
            </div>

            <div className="rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground">
              ⚠️ Tudo nesta tela é <span className="font-medium">mock</span>. Esse módulos ainda está em desenvolvimento.
            </div>
          </CardContent>
        </Card>

        {/* RIGHT: resultados */}
        <div className="lg:col-span-2 space-y-6">
          {/* Status / Meta */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5" />
                Central de Análise (IA)
              </CardTitle>
              <CardDescription>
                Pipeline, confiança, varredura do banco e indicadores de qualidade.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {!result ? (
                <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                  Clique em <span className="font-medium">Gerar insights</span> para simular uma análise do Mercado Livre.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {metaChips.map((c, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs"
                      >
                        {c.icon}
                        {c.text}
                      </span>
                    ))}
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <Meter
                      label="Qualidade do recorte"
                      value={0.82}
                      hint="Sinal de estabilidade de preço + volume suficiente (mock)."
                    />
                    <Meter
                      label="Consistência dos dados"
                      value={0.74}
                      hint="Títulos e variações de SKU exigiram normalização (mock)."
                    />
                    <Meter
                      label="Força de tendência"
                      value={0.88}
                      hint="Crescimento simulado em buscas + clusters vencedores claros."
                    />
                    <Meter
                      label="Risco de devolução"
                      value={0.51}
                      hint="Principais causas: encaixe, promessa de ANC e autonomia."
                    />
                  </div>

                  <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <ListChecks className="h-4 w-4" />
                      Pipeline do modelo (mock)
                    </div>
                    <div className="grid gap-2">
                      {result.pipeline.map((p, idx) => (
                        <StepPill
                          key={idx}
                          status={p.status}
                          label={p.step}
                          detail={p.detail}
                          ms={p.ms}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* KPIs */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                KPIs do Mercado (mock)
              </CardTitle>
              <CardDescription>
                Cards de performance e sinais-chave (demanda, concorrência, preço e risco).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!result ? (
                <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                  Gere insights para preencher os KPIs.
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {result.kpis.map((k, idx) => (
                    <KpiCard key={idx} kpi={k} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Resumo / Alertas */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageCircle className="h-5 w-5" />
                  Resumo executivo (mock)
                </CardTitle>
                <CardDescription>
                  Texto “IA escreveu” com diagnóstico do recorte.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!result ? (
                  <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                    Gere insights para ver o resumo.
                  </div>
                ) : (
                  <div className="rounded-lg border bg-muted/30 p-4 text-sm">
                    {result.summary}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5" />
                  Alertas e riscos (mock)
                </CardTitle>
                <CardDescription>
                  Sinais críticos, oportunidades e “armadilhas” do mercado.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {!result ? (
                  <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                    Gere insights para ver alertas.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {result.alerts.map((a, idx) => (
                      <div key={idx} className="rounded-lg border bg-muted/20 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] ${badgeTone(a.severity)}`}>
                                {a.severity.toUpperCase()}
                              </span>
                              <p className="text-sm font-medium truncate">{a.title}</p>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">{a.why}</p>
                          </div>
                          <div className="h-9 w-9 rounded-lg border bg-background flex items-center justify-center">
                            {a.severity === "high" ? (
                              <Flame className="h-4 w-4 text-red-500" />
                            ) : a.severity === "medium" ? (
                              <AlertTriangle className="h-4 w-4 text-amber-500" />
                            ) : (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Gráficos mock: forecast + seasonality */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <LineChart className="h-5 w-5" />
                  Forecast de demanda (12 semanas)
                </CardTitle>
                <CardDescription>
                  Projeção mockada de tração (buscas + conversão estimada).
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!result ? (
                  <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                    Gere insights para ver o forecast.
                  </div>
                ) : (
                  <BarMiniChart data={result.demandForecast} />
                )}
              </CardContent>
            </Card>

            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Sazonalidade (mês a mês)
                </CardTitle>
                <CardDescription>
                  Picos simulados (ex.: Black Friday / fim de ano).
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!result ? (
                  <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                    Gere insights para ver sazonalidade.
                  </div>
                ) : (
                  <LineMiniChart data={result.seasonality} />
                )}
              </CardContent>
            </Card>
          </div>

          {/* Distribuição de preço + share de competidores */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <PieChart className="h-5 w-5" />
                  Distribuição de preço (buckets)
                </CardTitle>
                <CardDescription>
                  Onde está o volume e onde está a margem (simulado).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {!result ? (
                  <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                    Gere insights para ver buckets.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {result.priceDistribution.map((b, idx) => (
                      <div key={idx} className="rounded-lg border bg-muted/20 p-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-medium">{b.label}</p>
                          <p className="text-sm font-semibold">{b.value}%</p>
                        </div>
                        <div className="mt-2 h-2 w-full rounded-full bg-border overflow-hidden">
                          <div className="h-full bg-foreground/80" style={{ width: `${b.value}%` }} />
                        </div>
                        {b.note ? (
                          <p className="mt-2 text-xs text-muted-foreground">{b.note}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Radar className="h-5 w-5" />
                  Share competitivo (mock)
                </CardTitle>
                <CardDescription>
                  “Quem ocupa espaço” dentro do recorte analisado.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {!result ? (
                  <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                    Gere insights para ver competidores.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {result.competitors.map((c, idx) => (
                      <div key={idx} className="rounded-lg border bg-muted/20 p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{c.name}</p>
                            <p className="text-xs text-muted-foreground">
                              Movimento:{" "}
                              <span className="font-medium">
                                {c.move === "up" ? "↑ subindo" : c.move === "down" ? "↓ caindo" : "→ estável"}
                              </span>
                            </p>
                          </div>
                          <div className="text-sm font-semibold">{c.share}%</div>
                        </div>
                        <div className="mt-2 h-2 w-full rounded-full bg-border overflow-hidden">
                          <div className="h-full bg-foreground/80" style={{ width: `${c.share}%` }} />
                        </div>
                      </div>
                    ))}
                    <p className="text-xs text-muted-foreground">
                      *Mock: não é share real do ML, só efeito visual.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* melhores/piores + reviews */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ThumbsUp className="h-5 w-5" />
                  Melhores escolhas (mock)
                </CardTitle>
                <CardDescription>
                  Itens/combinações que a IA “apostaria” (score simulado).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {!result ? (
                  <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                    Gere insights para ver recomendações.
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {result.bestChoices.map((b, idx) => (
                      <li key={idx} className="rounded-lg border bg-muted/20 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{b.title}</p>
                            <p className="mt-1 text-xs text-muted-foreground">{b.reason}</p>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <SoftTag>Score {b.score}</SoftTag>
                              <SoftTag>{b.price}</SoftTag>
                              <SoftTag>Baixa devolução (mock)</SoftTag>
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 text-muted-foreground mt-1" />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ThumbsDown className="h-5 w-5" />
                  Piores escolhas (mock)
                </CardTitle>
                <CardDescription>
                  Combinações “tentadoras” que tendem a dar ruim.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {!result ? (
                  <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                    Gere insights para ver riscos.
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {result.worstChoices.map((w, idx) => (
                      <li key={idx} className="rounded-lg border bg-muted/20 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{w.title}</p>
                            <p className="mt-1 text-xs text-muted-foreground">{w.reason}</p>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <SoftTag>Score {w.score}</SoftTag>
                              <SoftTag>{w.price}</SoftTag>
                              <SoftTag>Alto risco (mock)</SoftTag>
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 text-muted-foreground mt-1" />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageCircle className="h-5 w-5" />
                O que as reviews estão dizendo (mock)
              </CardTitle>
              <CardDescription>
                Temas, evidências e sentimento (mineração simulada).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {!result ? (
                <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                  Gere insights para ver mineração de reviews.
                </div>
              ) : (
                <ul className="space-y-2">
                  {result.reviewInsights.map((r, idx) => (
                    <li key={idx} className="rounded-lg border bg-muted/20 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] ${sentimentTone(r.sentiment)}`}>
                              {r.sentiment.toUpperCase()}
                            </span>
                            <p className="text-sm font-semibold truncate">{r.theme}</p>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">{r.evidence}</p>
                        </div>
                        <div className="h-9 w-9 rounded-lg border bg-background flex items-center justify-center">
                          <Tags className="h-4 w-4" />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Gaps + Clusters */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  Lacunas do mercado (gap analysis)
                </CardTitle>
                <CardDescription>
                  O que os líderes não resolvem bem (sinais simulados).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {!result ? (
                  <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                    Gere insights para ver gaps.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {result.featureGaps.map((g, idx) => (
                      <div key={idx} className="rounded-lg border bg-muted/20 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{g.gap}</p>
                            <p className="mt-1 text-xs text-muted-foreground">{g.signal}</p>
                            <div className="mt-2 inline-flex items-center gap-2">
                              <span
                                className={[
                                  "rounded-full border px-2 py-0.5 text-[10px]",
                                  g.impact === "alto"
                                    ? "border-red-500/30 bg-red-500/10 text-red-500"
                                    : g.impact === "médio"
                                    ? "border-amber-500/30 bg-amber-500/10 text-amber-500"
                                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-500",
                                ].join(" ")}
                              >
                                IMPACTO {g.impact.toUpperCase()}
                              </span>
                            </div>
                          </div>
                          <div className="h-9 w-9 rounded-lg border bg-background flex items-center justify-center">
                            <Target className="h-4 w-4" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Box className="h-5 w-5" />
                  Clusters de compradores/listings
                </CardTitle>
                <CardDescription>
                  Segmentação simulada para orientar posicionamento.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {!result ? (
                  <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                    Gere insights para ver clusters.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {result.clusters.map((c, idx) => (
                      <div key={idx} className="rounded-lg border bg-muted/20 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{c.name}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Persona: <span className="font-medium">{c.persona}</span> • Faixa:{" "}
                              <span className="font-medium">{c.priceBand}</span>
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Ângulo vencedor: <span className="font-medium">{c.winningAngle}</span>
                            </p>
                          </div>
                          <div className="rounded-full border bg-background px-2.5 py-1 text-xs font-semibold whitespace-nowrap">
                            {c.size} SKUs
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Purple Item */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5" />
                Purple Item (candidato “Vaca Roxa”)
              </CardTitle>
              <CardDescription>
                Uma proposta diferenciada gerada por IA (mock) com plano e riscos.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!result ? (
                <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                  Gere insights para tentar encontrar um “purple item”.
                </div>
              ) : result.purpleItem ? (
                <div className="rounded-lg border bg-muted/20 p-4 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-lg font-semibold">{result.purpleItem.title}</p>
                      <p className="mt-2 text-sm text-muted-foreground">{result.purpleItem.whyPurple}</p>
                    </div>
                    <div className="h-10 w-10 rounded-lg border bg-background flex items-center justify-center">
                      <Sparkles className="h-5 w-5" />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-lg border bg-background p-4 space-y-2">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <Brain className="h-4 w-4" />
                        Diferenciais
                      </div>
                      <ul className="list-disc pl-5 text-sm space-y-1">
                        {result.purpleItem.differentiators.map((d, idx) => (
                          <li key={idx}>{d}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-lg border bg-background p-4 space-y-2">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <TrendingUp className="h-4 w-4" />
                        Go-to-market
                      </div>
                      <ul className="list-disc pl-5 text-sm space-y-1">
                        {result.purpleItem.goToMarket.map((g, idx) => (
                          <li key={idx}>{g}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="rounded-lg border bg-background p-4 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <ShieldAlert className="h-4 w-4" />
                      Riscos (mock)
                    </div>
                    <ul className="list-disc pl-5 text-sm space-y-1">
                      {result.purpleItem.risks.map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                  Nenhum “purple item” claro no recorte. (Mock) Tente ampliar a base via Excel ou ajustar filtros.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Tendências de mercado (lista) */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Tendências de mercado (mock)
              </CardTitle>
              <CardDescription>
                Lista explicativa + “cara de IA” para insights gerais.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {!result ? (
                <div className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
                  Gere insights para ver tendências.
                </div>
              ) : (
                <ul className="list-disc pl-5 text-sm space-y-2">
                  {result.marketTrends.map((t, idx) => (
                    <li key={idx}>{t}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Endpoint “sugerido” */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle>Endpoint sugerido</CardTitle>
              <CardDescription>
                Para quando você ligar backend de verdade (por enquanto tudo mock).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-md bg-muted/30 border p-3">
                <div className="rounded-md bg-background p-3 font-mono text-xs overflow-auto">
                  POST /mercado-livre/ai/analyze
                </div>
              </div>

              <div className="rounded-md bg-muted/30 border p-3">
                <p className="text-sm font-medium mb-2">Exemplo de payload (mock)</p>
                <div className="rounded-md bg-background p-3 font-mono text-xs overflow-auto whitespace-pre">
{`{
  "selectionMode": "${mode}",
  "filters": {
    "marketplace": "mercado_livre",
    "category": "${category}",
    "keyword": "${keyword}",
    "sellerType": "${sellerType}",
    "shipping": "${shipping}",
    "minRating": ${minRating ? Number(minRating) : null},
    "minReviews": ${minReviews ? Number(minReviews) : null},
    "priceMin": ${priceMin ? Number(priceMin) : null},
    "priceMax": ${priceMax ? Number(priceMax) : null}
  },
  "itemIds": ${mode === "manual" ? `[${parsedManualIds.join(", ")}]` : "[]"},
  "excelFileName": ${mode === "excel" ? `"${excelFileName || "planilha.xlsx"}"` : "null"}
}`}
                </div>
              </div>

              <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
                Observação: esse endpoint é só sugestão de contrato; aqui tudo foi feito no front.
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
