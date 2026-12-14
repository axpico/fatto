import type { RecipeTable } from "@/lib/recipeTable/schema";

// "Piadine di pollo con salsa rosa piccante": 4 componenti + lime aggiunto al servizio, 3 fasi.
export const PIADINE_INGREDIENTS = [
  "petto di pollo", "yogurt greco", "paprika", "sale", // i0-i3 pollo
  "maionese", "ketchup", "tabasco", // i4-i6 salsa
  "lattuga", "pomodori", // i7-i8 insalata
  "piadine", // i9
  "lime", // i10
];

export const PIADINE_TABLE: RecipeTable = {
  phases: [
    { label: "Mentre marina", minutes: 30 },
    { label: "Cottura", minutes: 10 },
    { label: "Servire", minutes: null },
  ],
  cells: [
    { id: "c1", text: "Marinare il pollo a strisce", phase: 0, inputs: ["i0", "i1", "i2", "i3"] },
    { id: "c2", text: "Cuocere in padella, dentro non rosa", phase: 1, inputs: ["c1"] },
    { id: "c3", text: "Mescolare la salsa", phase: 0, inputs: ["i4", "i5", "i6"] },
    { id: "c4", text: "Tagliare e condire", phase: 1, inputs: ["i7", "i8"] },
    { id: "c5", text: "Scaldare in padella 1 min per lato", phase: 1, inputs: ["i9"] },
    { id: "c6", text: "Farcire le piadine e servire", phase: 2, inputs: ["c2", "c3", "c4", "c5", "i10"] },
  ],
};
