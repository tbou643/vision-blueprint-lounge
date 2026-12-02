import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3.23.8";

// Legacy internal analysis: calls a paid AI model, so only the signed-in admin may use it.
// The public calculator and MCP tools use the sizing-only projection instead.
const PayloadSchema = z.object({
  monthlyBill: z.number().finite().min(0).max(100000),
  propertyType: z.string().trim().min(1).max(60),
  roofOrientation: z.string().trim().min(1).max(30),
  roofSize: z.number().finite().min(0).max(100000),
  hasEV: z.boolean(),
  hasBattery: z.boolean(),
  postalCode: z.string().trim().max(10).optional(),
  useSolarClub: z.boolean().optional(),
  useCEIP: z.boolean().optional(),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const authClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(
    authHeader.replace("Bearer ", ""),
  );
  const userId = claimsData?.claims?.sub;
  if (claimsError || !userId) return json({ error: "unauthorized" }, 401);

  const serviceClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: isAdmin, error: roleError } = await serviceClient.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (roleError || !isAdmin) return json({ error: "forbidden" }, 403);

  const raw = await req.json().catch(() => null);
  const parsed = PayloadSchema.safeParse(raw);
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);

  try {
    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) {
      return new Response(JSON.stringify({ error: "AI not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = parsed.data;

    // ───────────────────────── Engineering baseline ─────────────────────────
    // Calgary irradiance: ~1,292 kWh/kWp/year (one of the best in Canada)
    // Alberta avg residential all-in rate ~ $0.165/kWh (energy + wires + admin, 2025)
    const annualKwhPerKwp = 1292;
    const standardAllInRate = 0.165;
    const standardExportRate = 0.085; // typical retailer micro-gen credit
    // Solar Club (UTILITYnet) — verified May 2026: HI 35.0¢/kWh export, LO 8.4¢/kWh consumption
    const solarClubConsumeRate = 0.084;
    const solarClubExportRate = 0.35;

    const billKwh = body.monthlyBill / standardAllInRate;
    const annualConsumption = billKwh * 12;
    const orientationFactor =
      body.roofOrientation === "south" ? 1.0
      : body.roofOrientation === "east-west" ? 0.88
      : body.roofOrientation === "south-east" || body.roofOrientation === "south-west" ? 0.96
      : 0.82;
    const recommendedKwp = Math.min(
      Math.max(Math.round((annualConsumption / (annualKwhPerKwp * orientationFactor)) * 10) / 10, 4),
      body.roofSize > 0 ? Math.floor(body.roofSize / 6) : 25,
    );
    const annualProduction = Math.round(recommendedKwp * annualKwhPerKwp * orientationFactor);
    const selfConsumption = body.hasBattery ? 0.75 : body.hasEV ? 0.55 : 0.35;
    const exportShare = 1 - selfConsumption;
    const selfKwh = annualProduction * selfConsumption;
    const exportKwh = annualProduction * exportShare;

    // Two retailer scenarios
    const standardSavings = Math.round(selfKwh * standardAllInRate + exportKwh * standardExportRate);
    const solarClubSavings = Math.round(selfKwh * solarClubConsumeRate + exportKwh * solarClubExportRate);
    const useSolarClub = body.useSolarClub ?? solarClubSavings > standardSavings;
    const annualSavings = useSolarClub ? solarClubSavings : standardSavings;

    // ── NullPunkt turn-key pricing (CAD, all-in: hardware + install + permits + HEMS) ──
    // We're competitive on the low end of the Alberta market thanks to direct-from-EU supplier
    // pricing through SMB Solartechnik and lean overhead in year 1.
    const pvCostPerKwp = 2100;   // ~CAD $2.10/Wp turn-key — low end of Alberta range
    const batteryCostPerKwh = 800; // CAD per kWh installed (LFP)
    const defaultBatteryKwh = body.hasBattery
      ? Math.min(20, Math.max(5, Math.round(recommendedKwp * 0.75)))
      : 0;
    const pvCost = Math.round(recommendedKwp * pvCostPerKwp);
    const batteryCost = Math.round(defaultBatteryKwh * batteryCostPerKwh);
    const totalCost = pvCost + batteryCost;
    const payback = Math.round((totalCost / annualSavings) * 10) / 10;
    const co2Tonnes = Math.round(annualProduction * 0.00059 * 10) / 10;

    // CEIP (PACE) financing scenario — 0% upfront, ~20yr term, ~5.5% blended cost
    const ceipYears = 20;
    const ceipAnnualPayment = Math.round((totalCost / ceipYears) * 1.08);
    const ceipNetYear1 = annualSavings - ceipAnnualPayment;

    const baseline = {
      recommendedKwp,
      batteryKwh: defaultBatteryKwh,
      annualProduction,
      annualSavings,
      annualSavingsStandard: standardSavings,
      annualSavingsSolarClub: solarClubSavings,
      useSolarClub,
      pvCost,
      batteryCost,
      totalCost,
      payback,
      co2Tonnes,
      annualConsumption: Math.round(annualConsumption),
      ceip: {
        annualPayment: ceipAnnualPayment,
        netYear1: ceipNetYear1,
        years: ceipYears,
      },
    };

    const prompt = `You are a senior solar engineer at NullPunkt Solar Inc., a Calgary subsidiary of German company SMB Solartechnik GmbH. Generate a concise, expert recommendation for a Calgary, Alberta property owner.

INPUTS:
- Property type: ${body.propertyType}
- Monthly electric bill: $${body.monthlyBill} CAD
- Roof orientation: ${body.roofOrientation}
- Available roof area: ${body.roofSize} m²
- EV in household: ${body.hasEV}
- Wants battery storage: ${body.hasBattery}
- Postal code: ${body.postalCode ?? "n/a"}

ENGINEERING BASELINE (already computed, use these exact numbers):
- Recommended system size: ${recommendedKwp} kWp PV ${defaultBatteryKwh > 0 ? `+ ${defaultBatteryKwh} kWh LFP battery` : "(no battery)"}
- Estimated annual production: ${annualProduction} kWh
- Savings with default retailer: $${standardSavings}/yr
- Savings if enrolled in Solar Club retailer: $${solarClubSavings}/yr
- Recommended retailer: ${useSolarClub ? "Solar Club" : "Standard"}
- PV turn-key cost: $${pvCost} CAD (~$${pvCostPerKwp}/kWp incl. install, permits, commissioning, HEMS)
- Battery turn-key cost: $${batteryCost} CAD${defaultBatteryKwh > 0 ? ` (~$${batteryCostPerKwh}/kWh installed)` : ""}
- Total turn-key invest: $${totalCost} CAD
- Simple payback: ${payback} years
- CEIP financing: $${ceipAnnualPayment}/yr over ${ceipYears} years, net year-1 cash flow: $${ceipNetYear1}
- CO₂ avoided: ${co2Tonnes} tonnes/year

PRICING NOTE: NullPunkt prices at the low end of the Alberta market because we import direct
through our German parent and run lean overhead in year 1. Don't undersell — but be confident
that our turn-key pricing is competitive.

CALGARY CONTEXT TO WEAVE IN (only what's relevant — verified as of 2026):
- Calgary gets ~333 sunny days/year — one of Canada's best solar resources (1,292 kWh/kWp).
- Alberta Micro-Generation Regulation: <150 kW systems net-billed monthly at retail energy rate; 150 kW–5 MW settled hourly.
- Solar Club™ (UTILITYnet retailer program): HI export rate ~35¢/kWh, LO consumption rate ~8.4¢/kWh. Dramatically improves payback for export-heavy systems; less valuable when self-consumption is very high.
- Clean Energy Improvement Program (CEIP): 0% upfront PACE financing in 26+ Alberta municipalities, repaid via property tax — system is cash-flow positive from year 1 when net annual savings exceed the instalment.
- Clean Technology ITC: 30% refundable federal credit for commercial / agricultural / developer projects (through Dec 31, 2034).
- DO NOT mention the Canada Greener Homes Loan — it closed to new applications on October 2, 2025.
- Winter snow shedding matters: 30°+ tilt and frameless panels recommended.
- Hail: IEC 61215 Class 3+ panels essential for Calgary.
- NullPunkt installs are delivered with a Red Seal Master Electrician partner and German-engineered system design.

TASK: Return ONLY valid JSON (no markdown) matching this exact shape:
{
  "headline": "one-line plain-English summary (max 90 chars)",
  "summary": "2-3 sentence engineering-led recommendation that references the specific numbers above and names which retailer scenario was used",
  "highlights": ["3 to 4 short bullets — Calgary/Alberta-specific, technical but accessible. Include Solar Club guidance if relevant"],
  "risks": ["1 to 2 honest caveats specific to this property/setup"],
  "incentives": ["2 to 3 Alberta/Canada incentive or program names that apply — e.g. Solar Club, CEIP, Clean Tech ITC"],
  "nextStep": "one sentence call to action toward a NullPunkt site visit"
}`;

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        messages: [
          { role: "system", content: "You are a precise solar engineering assistant. Always return strict JSON." },
          { role: "user", content: prompt },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!aiRes.ok) {
      const text = await aiRes.text();
      console.error("AI gateway error", aiRes.status, text);
      if (aiRes.status === 429) {
        return new Response(JSON.stringify({ error: "AI is busy. Please retry shortly.", baseline }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiRes.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted.", baseline }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "AI analysis failed", baseline }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiJson = await aiRes.json();
    const content = aiJson.choices?.[0]?.message?.content ?? "{}";
    let analysis: unknown;
    try {
      analysis = JSON.parse(content);
    } catch {
      analysis = { headline: "Recommendation ready", summary: content, highlights: [], risks: [], incentives: [], nextStep: "" };
    }

    return new Response(JSON.stringify({ baseline, analysis }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return json({ error: "analysis failed" }, 500);
  }
});
