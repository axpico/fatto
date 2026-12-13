export type Meal = "colazione" | "pranzo" | "merenda" | "cena" | "spuntino";

const romeHour = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hourCycle: "h23" });

/** Which meal a cook log belongs to, by the hour in Italy (the server runs in UTC). */
export function mealOfDay(date: Date): Meal {
  const h = Number(romeHour.format(date));
  if (h >= 5 && h <= 10) return "colazione";
  if (h >= 11 && h <= 14) return "pranzo";
  if (h >= 15 && h <= 17) return "merenda";
  if (h >= 18 && h <= 22) return "cena";
  return "spuntino";
}
