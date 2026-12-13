/** First value of a Next.js searchParams entry ("" when absent). */
export function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}
