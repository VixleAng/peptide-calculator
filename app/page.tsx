"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Single-screen, EdgePeptides-style layout:
// - Choose syringe size (0.30/0.50/1.00 mL)
// - Choose vial mg (presets + Other)
// - Choose BAC water mL (presets + Other)
// - Enter desired dose (mg)
// - Output: units + large syringe scale with tick marks
//
// Notes:
// - U-100 syringes measure VOLUME: 100 units = 1.00 mL.
// - Medication amount (mg) depends on concentration (mg/mL).

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function round(n: number, dp = 2) {
  const p = Math.pow(10, dp);
  return Math.round((n + Number.EPSILON) * p) / p;
}

function format(n: number, dp = 2) {
  if (!isFinite(n)) return "—";
  return String(round(n, dp));
}

function calc(doseMg: number, vialMg: number, waterMl: number) {
  const conc = vialMg > 0 && waterMl > 0 ? vialMg / waterMl : NaN; // mg/mL
  const mL = doseMg > 0 && isFinite(conc) && conc > 0 ? doseMg / conc : NaN;
  const units = isFinite(mL) ? mL * 100 : NaN; // U-100
  return { conc, mL, units };
}

function runSelfTests() {
  // Tirz 15mg + 3mL => 5 mg/mL
  const a = calc(0.25, 15, 3);
  console.assert(Math.abs(a.conc - 5) < 1e-9, "Expected 5 mg/mL");
  console.assert(Math.abs(a.units - 5) < 1e-9, "0.25 mg @ 5 mg/mL => 5 units");

  // Tirz 10mg + 2mL => 5 mg/mL
  const b = calc(0.2, 10, 2);
  console.assert(Math.abs(b.units - 4) < 1e-9, "0.2 mg @ 5 mg/mL => 4 units");

  // Another sanity check: 0.1 mg @ 5 mg/mL => 2 units
  const b2 = calc(0.1, 10, 2);
  console.assert(Math.abs(b2.units - 2) < 1e-9, "0.1 mg @ 5 mg/mL => 2 units");

  // NAD 500mg + 3mL => 166.6667 mg/mL ; 50mg => 0.3mL => 30u
  const c = calc(50, 500, 3);
  console.assert(Math.abs(c.units - 30) < 1e-6, "50 mg NAD+ @ 166.67 mg/mL => ~30 units");
}

if (typeof process !== "undefined" && process?.env?.NODE_ENV !== "production") {
  try {
    runSelfTests();
  } catch {
    // ignore
  }
}

function SyringeScale({ maxUnits, valueUnits }: { maxUnits: number; valueUnits: number }) {
  const width = 980;
  const height = 160;
  const padL = 48;
  const padR = 48;
  const trackY = 82;
  const trackH = 24;
  const trackW = width - padL - padR;

  const safeUnits = isFinite(valueUnits) ? clamp(valueUnits, 0, maxUnits) : 0;
  const pct = maxUnits > 0 ? safeUnits / maxUnits : 0;
  const x = padL + pct * trackW;

  const unitsList = Array.from({ length: maxUnits + 1 }, (_, i) => i);

  const tickH = (u: number) => {
    if (u % 10 === 0) return 34; // major
    if (u % 5 === 0) return 22; // medium
    return 12; // minor
  };

  const tickW = (u: number) => {
    if (u % 10 === 0) return 2.8;
    if (u % 5 === 0) return 2.1;
    return 1.2;
  };

  const labelEvery = 10;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto rounded-2xl border bg-white">
        {/* Barrel */}
        <rect x={padL} y={trackY} width={trackW} height={trackH} rx={12} fill="#f8fafc" stroke="#e2e8f0" />

        {/* Fill */}
        <rect x={padL} y={trackY} width={pct * trackW} height={trackH} rx={12} fill="rgba(249,115,22,0.20)" />

        {/* Plunger (left) */}
        <rect x={14} y={trackY - 8} width={26} height={trackH + 16} rx={10} fill="#f97316" opacity={0.95} />
        <rect x={40} y={trackY - 3} width={12} height={trackH + 6} rx={8} fill="#f97316" opacity={0.55} />

        {/* Needle hub (right) */}
        <rect x={width - 40} y={trackY - 6} width={18} height={trackH + 12} rx={7} fill="#f97316" opacity={0.55} />
        <rect x={width - 22} y={trackY + 9} width={10} height={6} rx={3} fill="#0f172a" opacity={0.7} />

        {/* Tick marks */}
        {unitsList.map((u) => {
          const tx = padL + (u / maxUnits) * trackW;
          const h = tickH(u);
          const w = tickW(u);
          const y1 = trackY - h;
          const y2 = trackY;
          const stroke = u % 10 === 0 ? "#334155" : u % 5 === 0 ? "#64748b" : "#cbd5e1";
          return (
            <g key={u}>
              <line x1={tx} x2={tx} y1={y1} y2={y2} stroke={stroke} strokeWidth={w} />
              {u % labelEvery === 0 && (
                <text x={tx} y={trackY - h - 10} fontSize="12" textAnchor="middle" fill="#0f172a" opacity={0.9}>
                  {u}
                </text>
              )}
            </g>
          );
        })}

        {/* Marker */}
        {isFinite(valueUnits) && (
          <g>
            <line x1={x} x2={x} y1={trackY - 56} y2={trackY + trackH + 22} stroke="#f97316" strokeWidth={4} />
            <polygon points={`${x},${trackY - 62} ${x - 10},${trackY - 44} ${x + 10},${trackY - 44}`} fill="#f97316" />
          </g>
        )}

        {/* Bottom labels */}
        <text x={padL} y={trackY + trackH + 48} fontSize="12" fill="#64748b">
          0 units
        </text>
        <text x={padL + trackW} y={trackY + trackH + 48} fontSize="12" textAnchor="end" fill="#64748b">
          {maxUnits} units
        </text>
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div>Minor: 1 • Medium: 5 • Major: 10 • U-100: 100 units = 1.00 mL</div>
        <div className="rounded-full bg-slate-900 text-white px-3 py-1">
          Draw to: <span className="font-semibold">{isFinite(valueUnits) ? format(valueUnits, 1) : "—"}</span> units
        </div>
      </div>
    </div>
  );
}

export default function DoseToUnitsMock() {
  type SyringeKey = "u30" | "u50" | "u100";
  const syringeOptions: Array<{ key: SyringeKey; label: string; maxUnits: number; ml: number }> = [
    { key: "u30", label: "0.30 mL", maxUnits: 30, ml: 0.3 },
    { key: "u50", label: "0.50 mL", maxUnits: 50, ml: 0.5 },
    { key: "u100", label: "1.0 mL", maxUnits: 100, ml: 1.0 },
  ];

  type ProductShortcut = "tirz15_3" | "tirz10_2" | "reta15" | "nad500_3";

  const shortcuts: Record<
    ProductShortcut,
    {
      label: string;
      category: string;
      peptide: string;
      vialMg: number;
      waterMl: number;
      doseDefault: number;
      timing?: string;
      frequency?: string;
      cycleLength?: string;
    }
  > = {
    tirz15_3: {
      label: "Tirz 15mg + 3mL",
      category: "Fat Loss / Metabolic",
      peptide: "GLP-2 / Tirzepatide (GLP-1/GIP)",
      vialMg: 15,
      waterMl: 3,
      doseDefault: 0.25,
      timing: "AM or PM",
      frequency: "1x weekly",
      cycleLength: "8–48 weeks",
    },
    tirz10_2: {
      label: "Tirz 10mg + 2mL",
      category: "Fat Loss / Metabolic",
      peptide: "GLP-2 / Tirzepatide (GLP-1/GIP)",
      vialMg: 10,
      waterMl: 2,
      doseDefault: 0.25,
      timing: "AM or PM",
      frequency: "1x weekly",
      cycleLength: "8–48 weeks",
    },
    reta15: {
      label: "Reta 15mg (set mL)",
      category: "Fat Loss / Metabolic",
      peptide: "GLP-3 / Retatrutide (GLP-1/GIP/Glucagon)",
      vialMg: 15,
      waterMl: 2,
      doseDefault: 0.25,
      timing: "AM or PM",
      frequency: "1x weekly",
      cycleLength: "8–48 weeks",
    },
    nad500_3: {
      label: "NAD+ 500mg + 3mL",
      category: "Support / Longevity",
      peptide: "NAD+",
      vialMg: 500,
      waterMl: 3,
      doseDefault: 50,
      timing: "AM",
      frequency: "2–3x weekly",
      cycleLength: "As needed",
    },
  };

  const [shortcut, setShortcut] = useState<ProductShortcut>("tirz15_3");
  const [syringeKey, setSyringeKey] = useState<SyringeKey>("u50");
  const maxUnits = syringeOptions.find((s) => s.key === syringeKey)?.maxUnits ?? 50;

  // Vial mg selector
  const vialButtons = [10, 15, 500] as const;
  const [vialMode, setVialMode] = useState<"preset" | "other">("preset");
  const [vialMg, setVialMg] = useState<string>(String(shortcuts[shortcut].vialMg));

  // Water mL selector
  const waterButtons = [2, 3] as const;
  const [waterMode, setWaterMode] = useState<"preset" | "other">("preset");
  const [waterMl, setWaterMl] = useState<string>(String(shortcuts[shortcut].waterMl));

  // Dose input (mg)
  const [doseMg, setDoseMg] = useState<string>(String(shortcuts[shortcut].doseDefault));

  useEffect(() => {
    const s = shortcuts[shortcut];
    setVialMg(String(s.vialMg));
    setWaterMl(String(s.waterMl));
    setDoseMg(String(s.doseDefault));
    setVialMode(vialButtons.includes(s.vialMg as any) ? "preset" : "other");
    setWaterMode(waterButtons.includes(s.waterMl as any) ? "preset" : "other");
  }, [shortcut]);

  const parsed = useMemo(() => {
    const d = parseFloat(doseMg);
    const v = parseFloat(vialMg);
    const w = parseFloat(waterMl);
    const { conc, mL, units } = calc(d, v, w);
    return { dose: d, vialMg: v, waterMl: w, conc, mL, units };
  }, [doseMg, vialMg, waterMl]);

  const unitsOk = isFinite(parsed.units) && parsed.units <= maxUnits;
  const tiny = isFinite(parsed.units) && parsed.units > 0 && parsed.units < 1;

  const doseQuick = useMemo(() => {
    if (shortcut === "nad500_3") return [25, 50, 75, 100, 150, 200];
    if (shortcut === "tirz15_3" || shortcut === "tirz10_2") {
      return [0.25, 0.5, 1, 2.5, 5, 7];
    }
    if (shortcut === "reta15") {
      return [0.25, 0.5, 1, 2, 3, 4, 5];
    }
    return [0.1, 0.2, 0.25, 0.5, 1.0];
  }, [shortcut]);

  const dosePlaceholder = shortcut === "nad500_3" ? "e.g., 50" : "e.g., 0.25";

  return (
    <div className="min-h-screen w-full bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Peppers Dosages</h1>
            <p className="text-sm text-muted-foreground">
              Single-screen calculator: pick syringe, vial, BAC water, and dose — see exact units.
            </p>
            <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Disclaimer:</strong> This calculator is for educational and research purposes only. It does not provide
              medical advice. Dosages and treatments should always be confirmed with a qualified healthcare professional.
              Do not use this tool as a substitute for professional medical guidance.
            </div>
          </div>
        </div>

        <Card className="mt-4 rounded-2xl">
          <CardContent className="p-5">
            {/* Top: Syringe size */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <div className="text-sm font-semibold">Select a Syringe Size</div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {syringeOptions.map((s) => (
                    <Button
                      key={s.key}
                      variant={syringeKey === s.key ? "default" : "outline"}
                      className="rounded-xl h-14"
                      onClick={() => setSyringeKey(s.key)}
                    >
                      <div className="flex flex-col leading-tight">
                        <span className="font-semibold">{s.label}</span>
                        <span className="text-xs opacity-80">{s.maxUnits} units</span>
                      </div>
                    </Button>
                  ))}
                </div>

                <div className="mt-4 rounded-xl border bg-white p-3">
                  <div className="text-xs text-muted-foreground">Shortcut presets (optional)</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(Object.keys(shortcuts) as ProductShortcut[]).map((k) => (
                      <Button
                        key={k}
                        variant={shortcut === k ? "default" : "outline"}
                        className="rounded-full"
                        onClick={() => setShortcut(k)}
                      >
                        {shortcuts[k].label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Output box */}
              <div className="rounded-2xl border bg-white p-4 shadow-sm">
                <div className="text-sm font-semibold">Dosage in units on the syringe</div>
                <div className="mt-2 rounded-xl border bg-slate-50 p-4">
                  <div className="text-3xl font-extrabold">{isFinite(parsed.units) ? format(parsed.units, 1) : "—"}</div>
                  <div className="text-xs text-muted-foreground">units (U-100 scale)</div>
                </div>
                <div className="mt-3 text-xs text-muted-foreground">
                  Concentration:{" "}
                  <span className="font-semibold text-slate-900">
                    {isFinite(parsed.conc) ? `${format(parsed.conc, 3)} mg/mL` : "—"}
                  </span>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Volume:{" "}
                  <span className="font-semibold text-slate-900">{isFinite(parsed.mL) ? `${format(parsed.mL, 3)} mL` : "—"}</span>
                </div>

                <div className="mt-3">
                  {!isFinite(parsed.units) ? (
                    <div className="text-xs text-muted-foreground">Enter values to calculate.</div>
                  ) : !unitsOk ? (
                    <div className="text-xs font-semibold text-red-600">
                      Exceeds this syringe ({maxUnits} units). Choose a larger syringe.
                    </div>
                  ) : tiny ? (
                    <div className="text-xs font-semibold text-amber-700">Very small volume — measure carefully.</div>
                  ) : (
                    <div className="text-xs font-semibold text-emerald-700">Looks good for this syringe.</div>
                  )}
                </div>
              </div>
            </div>

            {/* Middle: Vial mg + BAC mL + dose */}
            <div className="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-3">
              {/* Vial mg */}
              <div className="rounded-xl border bg-white p-3">
                <div className="text-sm font-semibold">Peptide in vial</div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {vialButtons.map((mg) => (
                    <Button
                      key={mg}
                      size="sm"
                      variant={vialMode === "preset" && Number(vialMg) === mg ? "default" : "outline"}
                      className="rounded-lg"
                      onClick={() => {
                        setVialMode("preset");
                        setVialMg(String(mg));
                      }}
                    >
                      {mg}mg
                    </Button>
                  ))}
                  <Button size="sm" variant={vialMode === "other" ? "default" : "outline"} className="rounded-lg" onClick={() => setVialMode("other")}>
                    Other
                  </Button>
                </div>
                {vialMode === "other" && (
                  <Input
                    className="mt-2 rounded-lg"
                    inputMode="decimal"
                    value={vialMg}
                    onChange={(e) => setVialMg(e.target.value)}
                    placeholder="mg"
                  />
                )}
              </div>

              {/* BAC water */}
              <div className="rounded-xl border bg-white p-3">
                <div className="text-sm font-semibold">BAC water</div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {waterButtons.map((ml) => (
                    <Button
                      key={ml}
                      size="sm"
                      variant={waterMode === "preset" && Number(waterMl) === ml ? "default" : "outline"}
                      className="rounded-lg"
                      onClick={() => {
                        setWaterMode("preset");
                        setWaterMl(String(ml));
                      }}
                    >
                      {ml}mL
                    </Button>
                  ))}
                  <Button size="sm" variant={waterMode === "other" ? "default" : "outline"} className="rounded-lg" onClick={() => setWaterMode("other")}>
                    Other
                  </Button>
                </div>
                {waterMode === "other" && (
                  <Input
                    className="mt-2 rounded-lg"
                    inputMode="decimal"
                    value={waterMl}
                    onChange={(e) => setWaterMl(e.target.value)}
                    placeholder="mL"
                  />
                )}
              </div>

              {/* Dose */}
              <div className="rounded-xl border bg-white p-3">
                <div className="text-sm font-semibold">Dose (mg)</div>
                <Input
                  className="mt-2 rounded-lg"
                  inputMode="decimal"
                  value={doseMg}
                  onChange={(e) => setDoseMg(e.target.value)}
                  placeholder={dosePlaceholder}
                />
                <div className="mt-2 flex flex-wrap gap-1">
                  {doseQuick.map((d) => (
                    <Button key={d} size="sm" variant="outline" className="rounded-full" onClick={() => setDoseMg(String(d))}>
                      {shortcut === "nad500_3" ? `${format(d, 0)}mg` : `${format(d, 2)}mg`}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            {/* Cheat-sheet table */}
            <div className="mt-6">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-semibold">Cheat-sheet table</div>
                  <div className="text-xs text-muted-foreground">
                    Based on your shortcut presets. (Units shown for both 50U and 100U U-100 syringes.)
                  </div>
                </div>
              </div>

              <div className="mt-3 overflow-x-auto rounded-2xl border bg-white">
                <table className="min-w-[1100px] w-full text-sm">
                  <thead className="bg-slate-50 text-slate-700">
                    <tr>
                      <th className="text-left p-3 font-semibold">Category</th>
                      <th className="text-left p-3 font-semibold">Peptide / Blend</th>
                      <th className="text-right p-3 font-semibold">Amount (mg)</th>
                      <th className="text-right p-3 font-semibold">Reconstitution (mL BAC)</th>
                      <th className="text-right p-3 font-semibold">Concentration (mg/mL)</th>
                      <th className="text-right p-3 font-semibold">Typical dose (mg)</th>
                      <th className="text-right p-3 font-semibold">Units @ 50U</th>
                      <th className="text-right p-3 font-semibold">Units @ 100U</th>
                      <th className="text-left p-3 font-semibold">Timing</th>
                      <th className="text-left p-3 font-semibold">Frequency</th>
                      <th className="text-left p-3 font-semibold">Cycle length</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(Object.keys(shortcuts) as ProductShortcut[]).map((k, idx) => {
                      const s = shortcuts[k];
                      const c = s.vialMg > 0 && s.waterMl > 0 ? s.vialMg / s.waterMl : NaN;
                      const ml = s.doseDefault > 0 && isFinite(c) && c > 0 ? s.doseDefault / c : NaN;
                      const u = isFinite(ml) ? ml * 100 : NaN;
                      const u50 = isFinite(u) ? (u <= 50 ? u : NaN) : NaN;
                      const u100 = isFinite(u) ? (u <= 100 ? u : NaN) : NaN;

                      return (
                        <tr key={k} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/40"}>
                          <td className="p-3">{s.category}</td>
                          <td className="p-3">{s.peptide}</td>
                          <td className="p-3 text-right">{format(s.vialMg, 0)}</td>
                          <td className="p-3 text-right">{format(s.waterMl, 1)}</td>
                          <td className="p-3 text-right">{isFinite(c) ? format(c, 3) : "—"}</td>
                          <td className="p-3 text-right">{k === "nad500_3" ? format(s.doseDefault, 0) : format(s.doseDefault, 2)}</td>
                          <td className="p-3 text-right">{isFinite(u50) ? format(u50, 1) : "—"}</td>
                          <td className="p-3 text-right">{isFinite(u100) ? format(u100, 1) : "—"}</td>
                          <td className="p-3">{s.timing || ""}</td>
                          <td className="p-3">{s.frequency || ""}</td>
                          <td className="p-3">{s.cycleLength || ""}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-2 text-xs text-muted-foreground">
                Disclaimer reminder: this table is generated from your preset values and is for educational/research use only.
              </div>
            </div>

            {/* Bottom: Big syringe scale */}
            <div className="mt-6">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-semibold">Visual syringe (with tick marks)</div>
                <div className="text-xs text-muted-foreground">Selected: {maxUnits} unit syringe</div>
              </div>
              <div className="mt-2">
                <SyringeScale maxUnits={maxUnits} valueUnits={parsed.units} />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
