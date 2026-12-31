import "server-only";

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type JsonRecord = Record<string, unknown>;

const DEFAULT_API_BASE_URL = "https://campaigns.hempongroup.co.ke";
const DEFAULT_PROPERTY_SLUG = "adoyo-law";
const ALLOWED_FORMATS = new Set([
  "announcement_bar",
  "floating_card",
  "in_page_section",
  "contextual_card",
  "promotional_tile",
]);
const ALLOWED_PLACEMENTS = new Set(["top", "bottom", "center", "inline"]);

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDeliveredCampaign(value: unknown): value is JsonRecord {
  if (!isRecord(value)) return false;
  if (typeof value.id !== "string" || typeof value.content !== "string" || !value.content.trim()) return false;
  if (typeof value.format !== "string" || !ALLOWED_FORMATS.has(value.format)) return false;
  if (!isRecord(value.presentation) || !ALLOWED_PLACEMENTS.has(String(value.presentation.placement))) return false;
  if (typeof value.presentation.dismissible !== "boolean") return false;
  if (!isRecord(value.targeting)) return false;
  if (!["every_visit", "once_per_session", "once_per_day", "once_ever"].includes(String(value.targeting.frequency))) return false;
  if (!["session", "7_days", "permanent"].includes(String(value.targeting.dismissal))) return false;
  if (value.title != null && typeof value.title !== "string") return false;
  if (value.ctaLabel != null && typeof value.ctaLabel !== "string") return false;
  if (value.ctaUrl != null && typeof value.ctaUrl !== "string") return false;
  if (value.mediaUrl != null && typeof value.mediaUrl !== "string") return false;
  if (value.endsAt != null && typeof value.endsAt !== "string") return false;
  return true;
}

function emptyResponse(property: string, status: string) {
  return NextResponse.json(
    { property, generatedAt: new Date().toISOString(), campaigns: [] },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Campaign-Status": status,
      },
    },
  );
}

export async function GET() {
  const baseUrl = (process.env.CAMPAIGN_API_BASE_URL || DEFAULT_API_BASE_URL).trim();
  const property = (process.env.CAMPAIGN_PROPERTY_SLUG || DEFAULT_PROPERTY_SLUG).trim().toLowerCase();
  const token = process.env.HEMPON_CAMPAIGN_API_KEY?.trim();

  if (!token || token.length < 32 || !/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/.test(property)) {
    return emptyResponse(property, "unconfigured");
  }

  let upstreamUrl: URL;
  try {
    upstreamUrl = new URL("/api/v1/campaigns/active", baseUrl);
  } catch {
    return emptyResponse(property, "invalid-configuration");
  }

  upstreamUrl.searchParams.set("site", property);
  upstreamUrl.searchParams.set("platform", "web");

  try {
    const response = await fetch(upstreamUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      console.error(`Hempon Campaign delivery returned HTTP ${response.status} for ${property}.`);
      return emptyResponse(property, "upstream-unavailable");
    }

    const payload: unknown = await response.json();
    if (!isRecord(payload) || !Array.isArray(payload.campaigns)) {
      return emptyResponse(property, "invalid-response");
    }

    const campaigns = payload.campaigns.filter(isDeliveredCampaign);

    return NextResponse.json(
      {
        property,
        generatedAt: typeof payload.generatedAt === "string" ? payload.generatedAt : new Date().toISOString(),
        campaigns,
      },
      {
        headers: {
          "Cache-Control": "no-store",
          "X-Campaign-Status": "ok",
        },
      },
    );
  } catch (error) {
    console.error("Hempon Campaign delivery is temporarily unavailable.", error);
    return emptyResponse(property, "upstream-unavailable");
  }
}
