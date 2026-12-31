/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";

type Frequency = "every_visit" | "once_per_session" | "once_per_day" | "once_ever";
type Dismissal = "session" | "7_days" | "permanent";
type CampaignFormat =
  | "announcement_bar"
  | "floating_card"
  | "in_page_section"
  | "contextual_card"
  | "promotional_tile";

type Campaign = {
  id: string;
  title?: string | null;
  content: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  mediaUrl?: string | null;
  format: CampaignFormat;
  startsAt?: string | null;
  endsAt?: string | null;
  presentation: {
    placement: "top" | "bottom" | "center" | "inline";
    alignment?: "left" | "center" | "right";
    variant?: "neutral" | "emphasis" | "minimal";
    surface?: "default" | "solid" | "outlined" | "glass";
    motion?: "none" | "subtle";
    motionPreset?: "none" | "subtle" | "fade" | "slide" | "scale";
    dismissible?: boolean;
    dismissOnCtaClick?: boolean;
    responsive?: boolean;
    mobileLayout?: "compact" | "full_width" | "bottom_sheet" | "hidden";
    mobileImage?: "thumbnail" | "hidden";
    countdown?: boolean;
    typography?: "property" | "system";
  };
  targeting: {
    frequency: Frequency;
    dismissal: Dismissal;
  };
};

type Payload = { campaigns?: Campaign[] };
const STORAGE_PREFIX = "adoyo:campaign:";

function safeUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.origin);
    return ["https:", "http:", "mailto:", "tel:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function wasSeen(campaign: Campaign) {
  const key = `${STORAGE_PREFIX}${campaign.id}:seen`;
  try {
    if (campaign.targeting.frequency === "once_ever") return localStorage.getItem(key) === "yes";
    if (campaign.targeting.frequency === "once_per_session") return sessionStorage.getItem(key) === "yes";
    if (campaign.targeting.frequency === "once_per_day") {
      const value = localStorage.getItem(key);
      return value ? new Date(value).toDateString() === new Date().toDateString() : false;
    }
  } catch {
    return false;
  }
  return false;
}

function isDismissed(campaign: Campaign) {
  const key = `${STORAGE_PREFIX}${campaign.id}:dismissed`;
  try {
    if (campaign.targeting.dismissal === "session") return sessionStorage.getItem(key) === "yes";
    const value = localStorage.getItem(key);
    if (!value) return false;
    if (campaign.targeting.dismissal === "permanent") return value === "yes";
    const dismissedAt = Number(value);
    return Number.isFinite(dismissedAt) && Date.now() - dismissedAt < 7 * 86400000;
  } catch {
    return false;
  }
}

function markSeen(campaign: Campaign) {
  const key = `${STORAGE_PREFIX}${campaign.id}:seen`;
  try {
    if (campaign.targeting.frequency === "once_ever") localStorage.setItem(key, "yes");
    if (campaign.targeting.frequency === "once_per_session") sessionStorage.setItem(key, "yes");
    if (campaign.targeting.frequency === "once_per_day") localStorage.setItem(key, new Date().toISOString());
  } catch {
    // Storage restrictions must not prevent the campaign from rendering.
  }
}

function markDismissed(campaign: Campaign) {
  const key = `${STORAGE_PREFIX}${campaign.id}:dismissed`;
  try {
    if (campaign.targeting.dismissal === "session") sessionStorage.setItem(key, "yes");
    if (campaign.targeting.dismissal === "7_days") localStorage.setItem(key, String(Date.now()));
    if (campaign.targeting.dismissal === "permanent") localStorage.setItem(key, "yes");
  } catch {
    // Dismissal still applies to the current render.
  }
}

function CampaignCountdown({ endsAt }: { endsAt: string }) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, new Date(endsAt).getTime() - Date.now()),
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemaining(Math.max(0, new Date(endsAt).getTime() - Date.now()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  const total = Math.floor(remaining / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const label = days > 0 ? `${days}d ${hours}h ${minutes}m` : `${hours}h ${minutes}m ${seconds}s`;

  return (
    <p className="adoyo-campaign-countdown" aria-live="off">
      <span>Ends in</span> <strong>{remaining > 0 ? label : "Offer ended"}</strong>
    </p>
  );
}

function CampaignItem({ campaign }: { campaign: Campaign }) {
  const [dismissed, setDismissed] = useState(false);
  const [expired, setExpired] = useState(() =>
    Boolean(campaign.endsAt && new Date(campaign.endsAt).getTime() <= Date.now()),
  );
  const [eligible] = useState(() => !isDismissed(campaign) && !wasSeen(campaign));

  useEffect(() => {
    if (eligible) markSeen(campaign);
  }, [campaign, eligible]);

  useEffect(() => {
    if (!campaign.endsAt) return;
    const remaining = new Date(campaign.endsAt).getTime() - Date.now();
    const timeout = window.setTimeout(() => setExpired(true), Math.max(0, remaining));
    return () => window.clearTimeout(timeout);
  }, [campaign.endsAt]);

  const presentation = campaign.presentation;
  const cta = safeUrl(campaign.ctaUrl);
  const media = safeUrl(campaign.mediaUrl);
  const placement = presentation.placement;
  const isInline = placement === "inline" || campaign.format === "in_page_section" || (campaign.format === "announcement_bar" && placement === "top");
  const surface = presentation.surface && presentation.surface !== "default"
    ? presentation.surface
    : presentation.variant ?? "neutral";
  const motion = presentation.motionPreset ?? presentation.motion ?? "none";
  const formatClass = {
    announcement_bar: "adoyo-campaign-announcement",
    floating_card: "adoyo-campaign-floating",
    in_page_section: "adoyo-campaign-in-page",
    contextual_card: "adoyo-campaign-contextual",
    promotional_tile: "adoyo-campaign-tile",
  }[campaign.format];
  const wrapperClass = [
    "adoyo-campaign-renderer",
    isInline ? "adoyo-campaign-inline" : "adoyo-campaign-fixed",
    `adoyo-campaign-pos-${placement}`,
    formatClass,
    `adoyo-campaign-surface-${surface}`,
    `adoyo-campaign-motion-${motion}`,
    presentation.alignment ? `adoyo-campaign-align-${presentation.alignment}` : "",
    presentation.typography === "system" ? "adoyo-campaign-system-type" : "",
    presentation.responsive && presentation.mobileLayout
      ? `adoyo-campaign-mobile-${presentation.mobileLayout}`
      : "",
  ].filter(Boolean).join(" ");

  if (!eligible || dismissed || expired) return null;

  const close = () => {
    markDismissed(campaign);
    setDismissed(true);
  };

  const closeButton = presentation.dismissible ? (
    <button
      type="button"
      onClick={close}
      aria-label="Dismiss campaign"
      className="adoyo-campaign-close"
    >
      ×
    </button>
  ) : null;

  const ctaLink = cta && campaign.ctaLabel ? (
    <a
      href={cta}
      target={cta.startsWith("http") && new URL(cta).origin !== window.location.origin ? "_blank" : undefined}
      rel={cta.startsWith("http") && new URL(cta).origin !== window.location.origin ? "noopener noreferrer" : undefined}
      className="adoyo-campaign-cta"
      onClick={() => {
        if (presentation.dismissOnCtaClick) close();
      }}
    >
      {campaign.ctaLabel}
    </a>
  ) : null;

  const countdown = presentation.countdown && campaign.endsAt
    ? <CampaignCountdown endsAt={campaign.endsAt} />
    : null;

  if (campaign.format === "announcement_bar") {
    return (
      <aside className={wrapperClass} aria-label="Campaign announcement">
        <div className="adoyo-campaign-announcement-inner">
          <p className="adoyo-campaign-announcement-copy">
            {campaign.title && <strong>{campaign.title} </strong>}
            {campaign.content}
          </p>
          {countdown}
          {ctaLink}
          {closeButton}
        </div>
      </aside>
    );
  }

  return (
    <aside className={wrapperClass} aria-label="Campaign">
      <div className="adoyo-campaign-card">
        {media && (
          <img
            src={media}
            alt=""
            loading="lazy"
            className={`adoyo-campaign-media${presentation.responsive && presentation.mobileImage === "hidden" ? " adoyo-campaign-media-mobile-hidden" : ""}`}
          />
        )}
        <div className="adoyo-campaign-copy">
          {campaign.title && <h2>{campaign.title}</h2>}
          <p>{campaign.content}</p>
          {countdown}
          {ctaLink}
        </div>
        {closeButton}
      </div>
    </aside>
  );
}

export default function CampaignRenderer() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let disposed = false;
    let controller: AbortController | null = null;

    const load = () => {
      controller?.abort();
      controller = new AbortController();

      fetch("/api/campaigns/active", {
        cache: "no-store",
        signal: controller.signal,
      })
        .then((response) => response.ok ? response.json() as Promise<Payload> : null)
        .then((payload) => {
          if (!disposed && payload && Array.isArray(payload.campaigns)) {
            setCampaigns(payload.campaigns);
          }
        })
        .catch(() => {
          // Campaign delivery is optional; the website remains usable without it.
        })
        .finally(() => {
          if (!disposed) setLoaded(true);
        });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") load();
    };

    load();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 60_000);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      disposed = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      controller?.abort();
    };
  }, []);

  if (!loaded || !campaigns.length) return null;

  // Keep the page uncluttered: one active campaign is shown at a time per property.
  return <CampaignItem campaign={campaigns[0]} />;
}
