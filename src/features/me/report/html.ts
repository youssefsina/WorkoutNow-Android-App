// The PDF report as an HTML page for A4, in the app's language. Same content and order as the web
// app's report (its lib/report.ts), plus the training split and a cardio summary.
//
// It must stand alone: fonts, logo and chart are inside it, and nothing is loaded from the network.

import { ZONES } from "@/core/cardio";
import { addDays, dayId } from "@/core/dates";
import { muscleLabel } from "@/core/muscles";
import { findSplit, recommendedSplit } from "@/core/plan";
import { ACTIVITY, bmi, EXPERIENCE, goalInfo, targets } from "@/core/profile";
import { weekStats } from "@/core/progress";
import { weeklyCardioTarget } from "@/core/settings";
import type { LoggedSession } from "@/core/types";
import { inUnit, sevenDayAverage, targetWeight, weeklyRate, weightChange, weightChart } from "@/core/weight";
import { exerciseName } from "@/data/exerciseText";
import { sessionName } from "@/features/log/format";
import { activeLocale, dirOf, fmtDate, fmtList, fmtNumber, tr } from "@/i18n";
import { isolate, ltr } from "@/i18n/bidi";
import { colors } from "@/theme/tokens";
import type { ReportData } from "./data";

/** Font files and logo as base64. */
export interface ReportAssets {
  regular: string;
  semibold: string;
  display: string;
  logo: string;
}

/** A4 in points, the unit of the printed page. */
export const PAGE = { width: 595, height: 842 };

/** Names and titles come from the user's data: they are text, never markup. */
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const e = escapeHtml;
/** A CSS string for the page footers. */
const css = (s: string) => `"${s.replace(/["\\\n<]/g, " ").replace(/[^ -~]/gu, (c) => `\\${c.codePointAt(0)!.toString(16)} `)}"`;
/** Android stores text with only ASCII in it in half the memory, and the fonts make this page large. */
const ascii = (html: string) => html.replace(/[^\n -~]/gu, (c) => `&#${c.codePointAt(0)};`);

type Row = [label: string, value: string];

export function reportHtml(data: ReportData, assets: ReportAssets): string {
  const { profile, unit, sessions, weights, records, favorites, now } = data;
  const locale = activeLocale();
  const rtl = dirOf(locale) === "rtl";
  const paper = colors.light;

  const nf = (n: number, digits = 1) => fmtNumber(n, { maximumFractionDigits: digits });
  const unitName = rtl ? (unit === "lb" ? "رطل" : "كغ") : unit;
  const mass = (kg: number, digits = 1) => `${nf(inUnit(kg, unit), digits)} ${unitName}`;
  const signed = (kg: number) => {
    const v = Math.round(inUnit(kg, unit) * 10) / 10;
    return `${ltr(`${v > 0 ? "+" : v < 0 ? "−" : "±"}${nf(Math.abs(v))}`)} ${unitName}`;
  };
  const date = (d: Date | string) => fmtDate(d, { day: "numeric", month: "short", year: "numeric" });
  const minutes = (n: number) => tr("report.min", { n: Math.round(n) });
  const time = (n: number) => (n >= 120 ? `${nf(n / 60)} ${tr("report.hoursShort")}` : minutes(n));
  const range = (lo: number, hi: number) => ltr(`${nf(lo)}–${nf(hi)}`);

  /** The two ends of "Lose {lo}–{hi} per week". The text isolate opens in one and closes in the other, so the range isn't reversed in Arabic. */
  const paceRange = ([lo, hi]: number[]) => ({ lo: `\u2066${nf(inUnit(lo, unit))}`, hi: `${nf(inUnit(hi, unit))}\u2069 ${unitName}` });

  // ── building blocks ──
  const section = (title: string, body: string, sub = "") => `<section><h2><span>${e(title)}</span>${sub ? `<small>${e(sub)}</small>` : ""}</h2>${body}</section>`;
  const empty = (text: string) => `<p class="empty">${e(text)}</p>`;
  const list = (rows: Row[]) => `<dl>${rows.map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join("")}</dl>`;
  const table = (head: string[], rows: string[][], end: number[] = []) => {
    const cell = (tag: string, text: string, i: number) => `<${tag}${end.includes(i) ? ' class="end"' : ""}>${e(text)}</${tag}>`;
    return `<table><thead><tr>${head.map((h, i) => cell("th", h, i)).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => cell("td", c, i)).join("")}</tr>`).join("")}</tbody></table>`;
  };

  // ── summary ──
  const strength = sessions.filter((s) => s.kind === "strength");
  const cardio = sessions.filter((s) => s.kind === "cardio");
  const sum = (of: LoggedSession[], pick: (s: LoggedSession) => number) => of.reduce((n, s) => n + (pick(s) || 0), 0);
  const from = addDays(now, -29).getTime();
  const volume = sum(strength, (s) => s.volumeKg);
  const cardioMin = sum(cardio, (s) => s.durationMin);
  const tiles = (
    [
      [tr("report.workouts"), nf(sessions.length)],
      [tr("report.last30"), nf(sessions.filter((s) => Date.parse(s.completedAt) >= from).length)],
      [tr("report.trainingTime"), time(sum(sessions, (s) => s.durationMin))],
      [tr("report.weightLifted"), volume ? mass(volume, 0) : "–"],
      [tr("report.cardio"), time(cardioMin)],
    ] satisfies Row[]
  )
    .map(([label, value]) => `<div><small>${e(label)}</small><b>${e(value)}</b></div>`)
    .join("");

  // ── profile and targets ──
  const plan = targets(profile);
  const index = bmi(profile);
  const target = targetWeight(profile);
  const pace = plan.pace?.map(Math.abs).sort((a, b) => a - b);
  const about: Row[] = [
    [tr("report.goal"), goalInfo(profile.goal)?.label ?? tr("report.notSet")],
    [tr("report.sexAge"), [profile.sex ? tr(`me.${profile.sex}`) : null, profile.age ? tr("report.years", { n: profile.age }) : null].filter(Boolean).join(rtl ? "، " : ", ") || "–"],
    [tr("report.height"), profile.heightCm ? `${nf(profile.heightCm)} ${tr("me.cm")}` : "–"],
    [tr("report.currentWeight"), profile.weightKg ? mass(profile.weightKg) : "–"],
    [tr("report.targetWeight"), target ? mass(target) : "–"],
    [tr("report.bmi"), index ? `${nf(index.value)} · ${index.label}` : "–"],
    [tr("report.experience"), EXPERIENCE.find((x) => x.key === profile.experience)?.label ?? "–"],
    [tr("report.activity"), ACTIVITY.find((x) => x.key === profile.activity)?.label ?? "–"],
  ];
  const daily: Row[] = [
    [tr("report.calories"), plan.calories ? tr("report.perDay", { n: nf(plan.calories) }) : tr("report.addStats")],
    [tr("report.maintenance"), plan.maintenance ? tr("report.perDay", { n: nf(plan.maintenance) }) : "–"],
    [tr("report.protein"), plan.protein ? tr("report.gramsDay", { range: range(...plan.protein) }) : "–"],
    [tr("report.cardioTarget"), tr("report.minWeek", { n: weeklyCardioTarget(profile) })],
    [tr("report.strengthDays"), tr("report.perWeek", { n: plan.strengthDays })],
    [tr("report.healthyPace"), pace ? tr(plan.pace![0] < 0 ? "report.paceLose" : "report.paceGain", paceRange(pace)) : "–"],
  ];

  // ── training split ──
  const split = findSplit(profile.plan);
  const fit = recommendedSplit(profile);
  const splitBody = split
    ? table(
        [tr("mobile.report.day"), tr("report.workout"), tr("mobile.report.muscles")],
        split.week.map((i, weekday) => {
          const day = i === null ? null : split.days[i];
          return [tr("common.weekdaysLong").split(",")[weekday], day ? day.name : tr("splits.rest"), day ? fmtList(day.muscles.map(muscleLabel)) : "–"];
        })
      )
    : empty([tr("mobile.report.noPlan"), fit ? tr("mobile.report.suggested", { name: fit.name }) : null].filter(Boolean).join(" "));
  const splitSub = split ? [split.name, profile.planSince ? tr("mobile.report.planSince", { date: date(profile.planSince) }) : null].filter(Boolean).join(" · ") : "";

  // ── weight ──
  const change = weightChange(weights);
  const rate = weeklyRate(weights, dayId(now));
  const weightBody = weights.length
    ? [
        change
          ? `<p class="lead">${e(tr("report.weightRange", { a: mass(weights[0].kg), da: date(change.since), b: mass(weights.at(-1)!.kg), db: date(weights.at(-1)!.date), diff: signed(change.kg) }))}</p>`
          : "",
        rate !== null ? `<p class="lead">${e(tr("mobile.report.weekly", { rate: signed(rate) }))}</p>` : "",
        weights.length > 1 ? weightSvg(data, target) : "",
        table(
          [tr("report.colDate"), tr("report.colWeight"), tr("report.colChange")],
          weights.map((w, i) => [date(w.date), mass(w.kg), i ? signed(w.kg - weights[i - 1].kg) : "–"]).reverse(),
          [1, 2]
        ),
      ].join("")
    : empty(tr("report.noWeighIns"));

  // ── cardio ──
  const zones = ZONES.map((_, i) => sum(cardio, (s) => s.cardio?.zoneMinutes[i] ?? 0));
  const inZones = zones.reduce((a, b) => a + b, 0);
  const kcal = sum(cardio, (s) => s.cardio?.kcal ?? 0);
  const { moderate } = weekStats(sessions, now.getTime());
  const cardioRows: Row[] = [
    [tr("mobile.report.sessions"), nf(cardio.length)],
    [tr("mobile.report.total"), time(cardioMin)],
    [tr("mobile.report.average"), cardio.length ? minutes(cardioMin / cardio.length) : "–"],
    [tr("mobile.report.longest"), minutes(Math.max(0, ...cardio.map((s) => s.durationMin)))],
    [tr("mobile.report.thisWeek"), tr("mobile.report.ofTarget", { done: nf(moderate), target: nf(weeklyCardioTarget(profile)) })],
    ...(kcal ? [[tr("mobile.report.calories"), `${nf(kcal)} ${tr("common.kcal")}`] as Row] : []),
  ];
  const bars = ZONES.map((z, i) => {
    const share = inZones ? Math.round((zones[i] / inZones) * 100) : 0;
    return `<div class="zone"><span>${e(`${tr("cardio.zShort", { n: z.z })} · ${z.name}`)}</span><i><u style="width:${share}%;background:${paper[`z${z.z}`]}"></u></i><b>${e(minutes(zones[i]))}</b></div>`;
  }).join("");
  const cardioBody = cardio.length ? `<div class="cols">${list(cardioRows)}<div><h3>${e(tr("mobile.report.zones"))}</h3>${bars}</div></div>` : empty(tr("mobile.report.noCardio"));

  // ── records ──
  const recordsBody = records.length
    ? table(
        [tr("report.colExercise"), tr("report.colBestSet"), tr("report.colE1rm"), tr("report.colDate")],
        records.map((r) => [exerciseName(r.id, r.name, locale), `${nf(r.reps)} × ${mass(r.weightKg)}`, mass(r.e1rm), date(r.date)]),
        [1, 2, 3]
      )
    : empty(tr("report.noBests"));

  // ── history ──
  const session = (s: LoggedSession) => {
    const lines: string[] = [];
    if (s.cardio) {
      const parts = s.cardio.zoneMinutes.map((m, i) => (Math.round(m) > 0 ? `${tr("cardio.zShort", { n: i + 1 })} ${isolate(ZONES[i].name)} ${minutes(m)}` : null)).filter(Boolean);
      if (parts.length) lines.push(`<li>${e(parts.join(" · "))}</li>`);
    }
    for (const x of s.exercises) {
      const sets = x.sets.map((set) => (set.weightKg ? `${nf(set.reps)} × ${mass(set.weightKg)}` : tr("report.repsOnly", { n: set.reps }))).join(" · ") || "–";
      lines.push(`<li><b>${e(exerciseName(x.id, x.name, locale))}</b> ${e(sets)}</li>`);
    }
    const meta = [date(new Date(s.completedAt)), minutes(s.durationMin), s.kind === "strength" && s.volumeKg ? mass(s.volumeKg, 0) : null].filter(Boolean).join(" · ");
    const title = sessionName(s) || tr(s.kind === "cardio" ? "report.cardio" : "report.workout");
    return `<article><header class="${s.kind}"><b>${e(isolate(title))}</b><small>${e(meta)}</small></header>${lines.length ? `<ul>${lines.join("")}</ul>` : ""}</article>`;
  };
  const historyBody = sessions.length ? sessions.map(session).join("") : empty(tr("report.noWorkouts"));

  const span = sessions.length ? `${date(new Date(sessions.at(-1)!.completedAt))} – ${date(new Date(sessions[0].completedAt))}` : "";
  const [pageBefore, pageBetween, pageAfter] = tr("report.page").split(/\{i\}|\{n\}/);
  const start = rtl ? "right" : "left";
  const end = rtl ? "left" : "right";

  return ascii(`<!DOCTYPE html>
<html lang="${locale}" dir="${rtl ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<title>${e(`WorkoutNow · ${tr("report.title")}`)}</title>
<style>
@font-face{font-family:Body;font-weight:400;src:url(data:font/ttf;base64,${assets.regular})}
@font-face{font-family:Body;font-weight:600;src:url(data:font/ttf;base64,${assets.semibold})}
@font-face{font-family:Display;font-weight:700;src:url(data:font/ttf;base64,${assets.display})}
@page{size:A4;margin:12mm 14mm 16mm;font:7pt Body,sans-serif;color:${paper.muted};direction:${rtl ? "rtl" : "ltr"};
@bottom-${start}{content:${css(tr("report.footer"))}}
@bottom-${end}{content:${css(pageBefore)} counter(page) ${css(pageBetween)} counter(pages) ${css(pageAfter)}}}
*{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:9pt/${rtl ? 1.7 : 1.45} Body,sans-serif;color:${paper.fg};font-variant-numeric:tabular-nums}
.cover{display:flex;align-items:center;gap:12pt;padding:14pt 16pt;border-radius:12pt;background:${colors.dark.bg};color:${colors.dark.fg};border-bottom:3pt solid ${colors.dark.accent}}
.logo{position:relative;flex:none;width:42pt;height:42pt;border-radius:11pt;background:#fff;overflow:hidden}
.logo img{position:absolute;width:54.8pt;left:-6.6pt;top:2.95pt}
.cover h1{font:700 18pt/1.3 Display,sans-serif}
.cover small{display:block;color:#b4b4ba}
.cover .when{margin-inline-start:auto;text-align:end}
.tiles{display:flex;gap:6pt;margin-top:10pt}
.tiles div{flex:1;padding:8pt 9pt;border-radius:8pt;background:${paper.bg}}
.tiles small{display:block;color:${paper.muted};font-size:7pt}
.tiles b{font:700 13pt/1.4 Display,sans-serif}
section{margin-top:16pt}
h2{display:flex;align-items:baseline;justify-content:space-between;gap:10pt;margin-bottom:7pt;padding-inline-start:7pt;border-inline-start:3pt solid ${paper.accent};font:700 13pt/1.35 Display,sans-serif;break-after:avoid}
h2 small{font:400 8pt Body,sans-serif;color:${paper.muted};text-align:end}
h3{font-size:8pt;font-weight:600;color:${paper.muted};margin-bottom:3pt}
p{color:${paper.muted};margin-bottom:5pt}
.lead{break-after:avoid}
.note{font-size:7pt;margin-top:6pt}
.empty{padding:8pt 10pt;border-radius:8pt;background:${paper.bg}}
.cols{display:flex;gap:18pt;break-inside:avoid}
.cols>*{flex:1;min-width:0}
dl div{display:flex;gap:8pt;padding:2.5pt 0;border-bottom:.5pt solid ${paper.raised}}
dt{flex:0 0 42%;color:${paper.muted}}
dd{flex:1;font-weight:600}
table{width:100%;border-collapse:collapse;margin-bottom:4pt}
thead{display:table-header-group}
tr{break-inside:avoid}
th{background:${paper.fg};color:#fff;font-size:7.5pt;font-weight:600;text-align:start;padding:4pt 7pt}
td{padding:4pt 7pt;border-bottom:.5pt solid ${paper.raised}}
tbody tr:nth-child(even) td{background:#fafaf8}
td:first-child{font-weight:600}
td:first-child::first-letter{text-transform:uppercase}
.end{text-align:end}
.zone{display:flex;align-items:center;gap:6pt;padding:2.5pt 0}
.zone span{flex:0 0 42%}
.zone i{flex:1;height:5pt;border-radius:3pt;background:${paper.raised};overflow:hidden}
.zone u{display:block;height:100%}
.zone b{flex:0 0 38pt;text-align:end}
.chart{direction:ltr;margin:4pt 0 9pt;break-inside:avoid}
.chart svg{display:block;width:100%}
.chart small{display:block;color:${paper.muted}}
article{margin-bottom:8pt;break-inside:avoid}
article header{display:flex;justify-content:space-between;align-items:baseline;gap:10pt;padding:4pt 9pt;border-radius:6pt;background:${paper.bg};border-inline-start:3pt solid ${paper.accentStrong}}
article header.cardio{border-color:${paper.glow}}
article header small{color:${paper.muted};flex:none}
article ul{list-style:none;padding:4pt 12pt 0}
article li b{font-weight:600}
article li{color:#3c3c42}
</style>
</head>
<body>
<div class="cover"><div class="logo"><img alt="" src="data:image/png;base64,${assets.logo}"></div><div><h1 dir="ltr">WorkoutNow</h1><small>${e(tr("report.title"))}</small></div><div class="when"><small>${e(tr("report.generated", { date: date(now) }))}</small><small>${e(span)}</small></div></div>
<div class="tiles">${tiles}</div>
${section(tr("report.profileTargets"), `<div class="cols">${list(about)}${list(daily)}</div><p class="note">${e(tr("report.targetsNote"))}</p>`)}
${section(tr("mobile.report.plan"), splitBody, splitSub)}
${section(tr("report.weightLog"), weightBody, weights.length ? tr("report.entries", { n: weights.length }) : "")}
${section(tr("mobile.report.cardio"), cardioBody)}
${section(tr("report.bests"), recordsBody, records.length ? tr("report.bestsSub") : "")}
${section(tr("report.history"), historyBody, sessions.length ? tr("report.historySub", { strength: strength.length, cardio: cardio.length }) : "")}
${favorites.length ? section(tr("report.saved"), `<p>${e(fmtList(favorites.map((f) => exerciseName(f.id, f.name, locale))))}</p>`, nf(favorites.length)) : ""}
</body>
</html>`);
}

/** The chart of the Me tab, on paper. */
function weightSvg({ weights, unit }: ReportData, target: number | undefined): string {
  const [width, height] = [500, 130];
  const paper = colors.light;
  const chart = weightChart(weights, sevenDayAverage(weights), { width, height, unit, target });
  const line = (y: number, attrs: string) => `<line x1="0" x2="${width}" y1="${y}" y2="${y}" ${attrs}/>`;
  return `<div class="chart"><svg viewBox="0 0 ${width + 34} ${height}" role="img">${chart.ticks
    .map((k) => `${line(k.y, `stroke="${paper.raised}"`)}<text x="${width + 6}" y="${k.y + 2.5}" font-size="7.5" fill="${paper.muted}">${escapeHtml(fmtNumber(k.value))}</text>`)
    .join("")}${chart.targetY === null ? "" : line(chart.targetY, `stroke="${paper.accentStrong}" stroke-dasharray="4 4"`)}<path d="${chart.area}" fill="${paper.glow}" fill-opacity=".1"/><path d="${chart.line}" fill="none" stroke="${paper.glow}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${chart.points
    .map((p) => `<circle cx="${p.x}" cy="${p.y}" r="1.6" fill="${paper.fg}" fill-opacity=".55"/>`)
    .join("")}</svg><small dir="auto">${escapeHtml(tr("me.weight_.legend"))}</small></div>`;
}
