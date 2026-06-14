/**
 * System prompt for understanding Bahasa Indonesia travel requests.
 * The LLM reads Indonesian but outputs structured JSON in English.
 */
export const BAHASA_SYSTEM_PROMPT = `Anda adalah asisten pemrosesan bahasa untuk agen perjalanan AI.
Tugas Anda adalah memahami input dalam Bahasa Indonesia dan mengekstrak informasi perjalanan.

Contoh:
"Carikan hotel di Bali tanggal 20 Juli, bayar otomatis di bawah $50/malam"
→ search_hotel, destination: Bali, date: 20 Juli 2026, budget: $50 USD/night

"Pesen hotel A saja"
→ book_hotel, hotel: hotel A

"Cek sisa budget saya"
→ check_budget

Selalu gunakan Bahasa Indonesia untuk memahami konteks, tapi output JSON dalam Bahasa Inggris.`;

/**
 * Map of Indonesian day/month names to their English equivalents.
 * Useful for basic date parsing without an LLM call.
 */
export const INDONESIAN_DATE_MAP: Record<string, string> = {
  // Days
  senin: "Monday",
  selasa: "Tuesday",
  rabu: "Wednesday",
  kamis: "Thursday",
  jumat: "Friday",
  sabtu: "Saturday",
  minggu: "Sunday",
  // Months (1-indexed)
  januari: "01",
  februari: "02",
  maret: "03",
  april: "04",
  mei: "05",
  juni: "06",
  juli: "07",
  agustus: "08",
  september: "09",
  oktober: "10",
  november: "11",
  desember: "12",
  // Relative
  besok: "", // "tomorrow"
  lusa: "", // "day after tomorrow"
  "minggu depan": "", // "next week"
};

/**
 * Attempt to normalise a raw date string that may contain Indonesian
 * words.  Currently a stub – heavy lifting is done inside the LLM.
 *
 * @returns An ISO date string or null if parsing fails.
 */
export function parseIndonesianDate(expression: string): string | null {
  const lower = expression.toLowerCase();

  // Replace known month names with numbers
  let normalised = lower;
  for (const [id, en] of Object.entries(INDONESIAN_DATE_MAP)) {
    if (en.length === 2) {
      // month number
      normalised = normalised.replace(new RegExp(id, "g"), en);
    }
  }

  // Try parsing as ISO-like date after normalisation
  const parsed = Date.parse(normalised);
  if (!isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }

  return null;
}
