import type { HealthProfile, LogEntry, PublicUser } from "@calorie/core";
import { computeTotals, resolveMacroTargets } from "@calorie/core";

/**
 * Build HTML reminder digests (Phase 1). Pure content helpers — they take
 * already-gathered data and return { subject, html }. Delivery is handled
 * separately by `sendDigestEmail` in `email.ts`. HTML is simple + inline-styled
 * so it renders in any email client.
 */

export interface Digest {
  subject: string;
  html: string;
}

const WRAP_OPEN = `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1f2937">`;
const WRAP_CLOSE = `</div>`;

const round = (n: number) => Math.round(n);

function greeting(user: Pick<PublicUser, "name" | "email">): string {
  return user.name?.trim() || user.email;
}

function row(label: string, value: string): string {
  return `<tr><td style="padding:4px 0;color:#6b7280;font-size:14px">${label}</td><td style="padding:4px 0;text-align:right;font-weight:600;font-size:14px">${value}</td></tr>`;
}

/**
 * Daily digest: summarizes today's calories + macros against the user's goal
 * and resolved macro targets.
 */
export function buildDailyDigest(
  user: Pick<
    PublicUser,
    "name" | "email" | "dailyCalorieGoal" | "proteinTargetG" | "carbsTargetG" | "fatTargetG"
  >,
  entries: LogEntry[]
): Digest {
  const totals = computeTotals(entries);
  const goal = user.dailyCalorieGoal;
  const targets = resolveMacroTargets(user);
  const cals = round(totals.calories);
  const delta = cals - goal;
  const deltaText =
    delta > 0
      ? `${delta} kcal over goal`
      : delta < 0
        ? `${-delta} kcal under goal`
        : "right on goal";

  const subject = `Your daily nutrition recap — ${cals} kcal`;
  const html = `${WRAP_OPEN}
  <h1 style="font-size:20px;margin:0 0 12px">Daily recap</h1>
  <p style="font-size:15px;line-height:1.5;margin:0 0 16px">Hi ${greeting(user)}, here's how today went.</p>
  <table style="width:100%;border-collapse:collapse;margin:0 0 12px">
    ${row("Calories", `${cals} / ${goal} kcal`)}
    ${row("Protein", `${round(totals.protein)} / ${targets.protein} g`)}
    ${row("Carbs", `${round(totals.carbs)} / ${targets.carbs} g`)}
    ${row("Fat", `${round(totals.fat)} / ${targets.fat} g`)}
  </table>
  <p style="font-size:14px;color:#059669;margin:0 0 4px">You're ${deltaText}.</p>
  <p style="font-size:13px;color:#6b7280;margin:0">${entries.length} item${entries.length === 1 ? "" : "s"} logged today.</p>
${WRAP_CLOSE}`;

  return { subject, html };
}

/**
 * Weekly digest: built from a `buildHealthProfile` result (last 7 days).
 * Shows averages, the macro split, and the week's insights.
 */
export function buildWeeklyDigest(
  user: Pick<PublicUser, "name" | "email">,
  profile: HealthProfile
): Digest {
  const subject = `Your week in review — ${profile.avgCalories} kcal/day avg`;
  const insights =
    profile.insights.length > 0
      ? `<ul style="font-size:14px;line-height:1.5;margin:0 0 12px;padding-left:20px;color:#374151">${profile.insights
          .map((i) => `<li>${i}</li>`)
          .join("")}</ul>`
      : "";
  const topFoods =
    profile.topFoods.length > 0
      ? `<p style="font-size:14px;font-weight:600;margin:12px 0 4px">Top foods</p><ol style="font-size:14px;line-height:1.5;margin:0;padding-left:20px;color:#374151">${profile.topFoods
          .map((f) => `<li>${f.name} — ${f.calories} kcal</li>`)
          .join("")}</ol>`
      : "";

  const html = `${WRAP_OPEN}
  <h1 style="font-size:20px;margin:0 0 12px">Your week in review</h1>
  <p style="font-size:15px;line-height:1.5;margin:0 0 16px">Hi ${greeting(user)}, here's your nutrition summary across ${profile.daysLogged} logged day${profile.daysLogged === 1 ? "" : "s"}.</p>
  <table style="width:100%;border-collapse:collapse;margin:0 0 12px">
    ${row("Avg calories", `${profile.avgCalories} kcal/day`)}
    ${row("Avg protein", `${profile.avgProtein} g`)}
    ${row("Avg carbs", `${profile.avgCarbs} g`)}
    ${row("Avg fat", `${profile.avgFat} g`)}
    ${row("Macro split", `${profile.macroSplit.protein}% P / ${profile.macroSplit.carbs}% C / ${profile.macroSplit.fat}% F`)}
  </table>
  ${insights}
  ${topFoods}
${WRAP_CLOSE}`;

  return { subject, html };
}
