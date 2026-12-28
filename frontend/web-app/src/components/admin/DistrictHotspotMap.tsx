"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";

export interface HotspotAreaItem {
  area_name: string;
  grievance_count: number;
  open_escalations?: number;
  incident_count?: number;
  intensity?: "NONE" | "LOW" | "MEDIUM" | "HIGH" | "HOTSPOT" | string;
  lat?: number;
  lng?: number;
  x_pct?: number;
  y_pct?: number;
}

function colorForIntensity(intensity: string | undefined, count: number): string {
  const key = (intensity || "").toUpperCase();
  if (key === "HOTSPOT" || count >= 10) return "#b91c1c";
  if (key === "HIGH" || count >= 5) return "#c2410c";
  if (key === "MEDIUM" || count >= 2) return "#d97706";
  if (key === "LOW" || count >= 1) return "#0f766e";
  return "#9ca3af";
}

/**
 * Privacy-safe Nanded District 16-Taluka GIS Hotspot Map (zero paid map keys,
 * zero individual citizen GPS pins — aggregated taluka centroids ONLY!).
 */
export function DistrictHotspotMap({ areas }: { areas: HotspotAreaItem[] }) {
  const [selected, setSelected] = useState<HotspotAreaItem | null>(() => {
    const active = areas.find((a) => a.grievance_count > 0);
    return active ?? areas[0] ?? null;
  });

  const activeItem =
    selected ? areas.find((a) => a.area_name === selected.area_name) ?? selected : areas[0] ?? null;

  return (
    <section
      className="space-y-3 rounded-2xl border p-5"
      style={{
        backgroundColor: "var(--jm-surface)",
        borderColor: "var(--jm-border-subtle)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display flex items-center gap-1.5 text-lg font-bold">
            <MapPin className="h-4 w-4" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
            <span>District GIS Hotspot Map (Nanded · 16 Talukas)</span>
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: "var(--jm-text-muted)" }}>
            Aggregated taluka centroids only — excludes individual citizen identities and exact GPS pins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          {[
            ["#9ca3af", "0"],
            ["#0f766e", "1 Low"],
            ["#d97706", "2–4 Med"],
            ["#c2410c", "5–9 High"],
            ["#b91c1c", "10+ Hotspot"],
          ].map(([hex, label]) => (
            <span key={label} className="inline-flex items-center gap-1">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: hex }}
                aria-hidden="true"
              />
              <span style={{ color: "var(--jm-text-muted)" }}>{label}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        {/* Interactive SVG Taluka Centroid Map */}
        <div
          className="relative overflow-hidden rounded-2xl border"
          style={{
            backgroundColor: "var(--jm-bg-cream)",
            borderColor: "var(--jm-border-subtle)",
          }}
        >
          <svg
            viewBox="0 0 100 100"
            className="h-[300px] w-full sm:h-[340px]"
            role="img"
            aria-label="Nanded district aggregated grievance hotspot map"
          >
            {/* Subtle district outline polygon */}
            <polygon
              points="18,62 34,36 46,24 62,12 94,8 92,30 88,65 76,84 60,94 38,88 22,74"
              fill="none"
              stroke="var(--jm-border-strong)"
              strokeWidth="0.8"
              strokeDasharray="2 1.5"
            />
            {areas.map((a) => {
              const cx = a.x_pct ?? 42;
              const cy = a.y_pct ?? 48;
              const radius =
                a.grievance_count >= 10
                  ? 5.6
                  : a.grievance_count >= 5
                    ? 4.6
                    : a.grievance_count >= 2
                      ? 3.7
                      : a.grievance_count >= 1
                        ? 3.0
                        : 2.1;
              const fill = colorForIntensity(a.intensity, a.grievance_count);
              const isSelected = activeItem?.area_name === a.area_name;
              return (
                <g
                  key={a.area_name}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${a.area_name}: ${a.grievance_count} complaints`}
                  onClick={() => setSelected(a)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(a);
                    }
                  }}
                >
                  {a.grievance_count >= 5 && (
                    <circle cx={cx} cy={cy} r={radius + 2.2} fill={fill} opacity={0.18} />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill={fill}
                    stroke={isSelected ? "var(--jm-text-primary)" : "#ffffff"}
                    strokeWidth={isSelected ? 1.1 : 0.6}
                  />
                  <text
                    x={cx}
                    y={cy - radius - 1.1}
                    textAnchor="middle"
                    fontSize="2.7"
                    fontWeight={isSelected ? "700" : "600"}
                    fill="var(--jm-text-primary)"
                  >
                    {a.area_name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Taluka Detail Card */}
        <div
          className="flex flex-col justify-between rounded-2xl border p-4 text-xs"
          style={{
            backgroundColor: "var(--jm-bg-cream)",
            borderColor: "var(--jm-border-subtle)",
          }}
        >
          {activeItem ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-extrabold">{activeItem.area_name}</h3>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-white"
                  style={{
                    backgroundColor: colorForIntensity(
                      activeItem.intensity,
                      activeItem.grievance_count,
                    ),
                  }}
                >
                  {activeItem.intensity ?? "LOW"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div
                  className="rounded-xl border p-2.5"
                  style={{
                    backgroundColor: "var(--jm-surface)",
                    borderColor: "var(--jm-border-subtle)",
                  }}
                >
                  <p className="tabular-nums text-lg font-extrabold" style={{ color: "var(--jm-primary)" }}>
                    {activeItem.grievance_count}
                  </p>
                  <p style={{ color: "var(--jm-text-muted)" }}>Cases</p>
                </div>
                <div
                  className="rounded-xl border p-2.5"
                  style={{
                    backgroundColor: "var(--jm-surface)",
                    borderColor: "var(--jm-border-subtle)",
                  }}
                >
                  <p className="tabular-nums text-lg font-extrabold" style={{ color: "var(--jm-status-danger)" }}>
                    {activeItem.open_escalations ?? 0}
                  </p>
                  <p style={{ color: "var(--jm-text-muted)" }}>Alerts</p>
                </div>
                <div
                  className="rounded-xl border p-2.5"
                  style={{
                    backgroundColor: "var(--jm-surface)",
                    borderColor: "var(--jm-border-subtle)",
                  }}
                >
                  <p className="tabular-nums text-lg font-extrabold" style={{ color: "var(--jm-text-primary)" }}>
                    {activeItem.incident_count ?? 0}
                  </p>
                  <p style={{ color: "var(--jm-text-muted)" }}>Clusters</p>
                </div>
              </div>
              {activeItem.lat != null && activeItem.lng != null && (
                <p className="tabular-nums" style={{ color: "var(--jm-text-muted)" }}>
                  Taluka centroid: {activeItem.lat.toFixed(4)}° N, {activeItem.lng.toFixed(4)}° E
                </p>
              )}
            </div>
          ) : (
            <p style={{ color: "var(--jm-text-muted)" }}>
              Select any taluka marker on the map to inspect aggregated load.
            </p>
          )}
          <p className="mt-3 border-t pt-2 text-[11px]" style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-muted)" }}>
            Click or tap any taluka circle to inspect complaint volume, SLA alerts, and linked incident clusters.
          </p>
        </div>
      </div>
    </section>
  );
}
