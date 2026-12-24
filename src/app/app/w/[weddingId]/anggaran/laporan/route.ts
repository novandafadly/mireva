import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdvancedFinanceData } from "@/features/finance/queries";
import { buildFinancialReportPdf, buildFinancialReportXlsx } from "@/features/finance/reports";
import { canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.uuid();
const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(request: Request, context: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await context.params;
  if (!idSchema.safeParse(weddingId).success) {
    return NextResponse.json({ error: "invalid_wedding_id" }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const access = await getWeddingContext(weddingId, user.id);
  if (!access || !canView(access, "budget")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
  }

  const data = await getAdvancedFinanceData(weddingId);
  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  }
  if (!data.hasAdvancedFinance) {
    return NextResponse.json({ error: "entitlement_required" }, { status: 403, headers: NO_STORE });
  }

  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "pdf" ? "pdf" : "xlsx";
  const reportInput = {
    weddingName: data.weddingName,
    generatedAt: new Date().toISOString(),
    totalEstimate: data.totalEstimate,
    totalPaid: data.totalPaid,
    parties: data.partyBalances,
    cashflow: data.cashflow,
    giftRecap: data.giftRecap,
    budgetItems: data.reportBudgetItems,
    payments: data.reportPayments,
    gifts: data.gifts,
  };

  if (format === "pdf") {
    const bytes = await buildFinancialReportPdf(reportInput);
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="laporan-keuangan.pdf"',
        ...NO_STORE,
      },
    });
  }

  const bytes = await buildFinancialReportXlsx(reportInput);
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="laporan-keuangan.xlsx"',
      ...NO_STORE,
    },
  });
}
