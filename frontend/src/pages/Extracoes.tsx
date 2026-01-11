import { useMemo, useState } from "react";
import { FileJson, FileSpreadsheet, Link2, Copy, Download } from "lucide-react";

import { MainLayout } from "@/components/layout/MainLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/services/api";

type ExportFormat = "json" | "xlsx";

export default function Extracoes() {
  const { toast } = useToast();
  const [downloading, setDownloading] = useState<ExportFormat | null>(null);

  const endpoints = useMemo(() => {
    // ✅ endpoints “escritos” como você quer exibir na tela
    return {
      json: "/api/extractions/db?format=json",
      xlsx: "/api/extractions/db?format=xlsx",
    };
  }, []);

  async function handleExport(format: ExportFormat) {
    try {
      setDownloading(format);

      // ✅ Preferência: baixar via API (com Bearer token nos headers)
      // Isso evita abrir nova aba e dá certo mesmo com auth por header.
      const blob = await api.exportDatabase(format);

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;

      const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      a.download = `export-db-${ts}.${format}`;

      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast({
        title: "Exportação concluída",
        description: `Arquivo ${format.toUpperCase()} baixado.`,
      });
    } catch (err: any) {
      console.error(err);
      toast({
        title: "Erro ao exportar",
        description: err?.message || "Não foi possível exportar o banco de dados.",
        variant: "destructive",
      });
    } finally {
      setDownloading(null);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Copiado", description: "Endpoint copiado para a área de transferência." });
    } catch {
      toast({ title: "Falha ao copiar", description: "Copie manualmente o texto.", variant: "destructive" });
    }
  }

  return (
    <MainLayout>
      <PageHeader
        title="Extrações"
        description="Exporte o banco inteiro em JSON ou XLSX"
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 glass-card">
          <CardHeader>
            <CardTitle>Exportar banco de dados</CardTitle>
            <CardDescription>
              Clique para baixar o dump completo do banco (produtos, jobs, etc.).
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => handleExport("json")}
                disabled={downloading !== null}
              >
                <FileJson className="h-4 w-4" />
                {downloading === "json" ? "Gerando JSON..." : "Exportar JSON"}
              </Button>

              <Button
                variant="secondary"
                onClick={() => handleExport("xlsx")}
                disabled={downloading !== null}
              >
                <FileSpreadsheet className="h-4 w-4" />
                {downloading === "xlsx" ? "Gerando XLSX..." : "Exportar XLSX"}
              </Button>
            </div>

            <div className="rounded-lg border bg-muted/40 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Link2 className="h-4 w-4" />
                Endpoints
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex-1 rounded-md bg-background p-3 font-mono text-xs overflow-auto">
                    GET {endpoints.json}
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => copy(`GET ${endpoints.json}`)}
                    aria-label="Copiar endpoint JSON"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex-1 rounded-md bg-background p-3 font-mono text-xs overflow-auto">
                    GET {endpoints.xlsx}
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => copy(`GET ${endpoints.xlsx}`)}
                    aria-label="Copiar endpoint XLSX"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>

                <div className="text-xs text-muted-foreground leading-relaxed pt-2">
                  <p>
                    ⚠️ Esses endpoints exigem autenticação. Você precisa estar logado e enviar o token no header:
                  </p>
                  <div className="mt-2 rounded-md bg-background p-3 font-mono text-xs overflow-auto">
                    Authorization: Bearer {"<seu_token>"}
                  </div>
                  <p className="mt-2">
                    No browser, abrir o endpoint direto em uma nova aba geralmente <b>não</b> envia o Bearer token.
                    Por isso os botões acima baixam via API (fetch) já autenticado.
                  </p>
                </div>
              </div>
            </div>

            <Button
              variant="outline"
              onClick={() => copy(`curl -H "Authorization: Bearer <token>" "${endpoints.json}"`)}
            >
              <Download className="h-4 w-4" />
              Copiar exemplo de cURL (JSON)
            </Button>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle>Dica rápida</CardTitle>
            <CardDescription>
              Para automações (cron, job), chame o endpoint com Bearer token.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p className="leading-relaxed">
              Ex.: rode no servidor/CI um cURL autenticado ou use uma integração que permita setar headers.
            </p>
            <div className="rounded-md bg-background p-3 font-mono text-xs overflow-auto whitespace-pre">
{`curl -L \\
  -H "Authorization: Bearer <token>" \\
  "${endpoints.xlsx}" \\
  -o export-db.xlsx`}
            </div>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
