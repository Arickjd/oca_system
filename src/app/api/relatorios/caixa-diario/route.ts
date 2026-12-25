import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { obterSessao, verificarAcessoApi } from "@/lib/auth-servidor";
import { getPedidos } from "@/lib/db";
import { getConfig } from "@/lib/config";
import { dataValida, diaLocal } from "@/lib/periodoOrcamentos";
import { resumoCaixaDiario } from "@/lib/caixaDiario";
import { gerarCaixaDiarioPdf } from "@/lib/caixaDiarioPdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const negado = await verificarAcessoApi();
  if (negado) return negado;
  const sessao = await obterSessao();
  if (!sessao) return NextResponse.json({ error: "Entre novamente." }, { status: 401 });

  const dataParam = req.nextUrl.searchParams.get("data")?.trim();
  const dia = dataParam || diaLocal(new Date());
  if (!dataValida(dia)) {
    return NextResponse.json({ error: "Data inválida. Use o formato YYYY-MM-DD." }, { status: 400 });
  }

  try {
    const [pedidos, config, logo] = await Promise.all([
      getPedidos(),
      getConfig(),
      readFile(path.join(process.cwd(), "public", "logo.png")).catch(() => null),
    ]);
    const resumo = resumoCaixaDiario(pedidos, sessao.usuario, dia);
    const pdf = gerarCaixaDiarioPdf(resumo, config, logo);
    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="caixa-${sessao.usuario.id}-${dia}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Não foi possível gerar o resumo do caixa. Tente novamente." }, { status: 500 });
  }
}
