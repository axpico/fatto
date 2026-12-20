"use client";

import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { BookOpen, Heart, Plus, Search } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Badge, pillButtonClasses } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { ChipInput } from "@/components/ui/ChipInput";
import { ConfirmDialog, type ConfirmDialogHandle } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal, type ModalHandle } from "@/components/ui/Modal";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/Spinner";
import { StarRating } from "@/components/ui/StarRating";
import { Tabs } from "@/components/ui/Tabs";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { RecipeCard, type RecipeCardData } from "@/components/RecipeCard";
import { TonightPick, type TonightCandidate } from "@/components/TonightPick";
import { RecipePhotoCarousel } from "@/components/RecipePhotoCarousel";
import { StepImageThumb } from "@/components/StepImageThumb";
import { UnitToggle } from "@/components/UnitToggle";
import { RouteError } from "@/components/RouteError";
import { RingingBanner } from "@/components/cook/RingingBanner";
import { ImportProgress } from "@/components/import/ImportProgress";
import { FattoStamp } from "@/components/motion/FattoStamp";
import { Mestolo, Pentola, Tapparella, Timbro } from "@/components/icons";
import { RecipeList } from "@/components/RecipeList";
import { SortFilterBar } from "@/components/SortFilterBar";
import { TagFilterPanel } from "@/components/TagFilterPanel";
import { ServingsAdjuster } from "@/components/ServingsAdjuster";
import { RecipeTable } from "@/components/RecipeTable";
import { RecipeStepsView } from "@/components/RecipeStepsView";
import { SwipeCard } from "@/components/SwipeCard";
import { TagPicker } from "@/components/TagPicker";
import { EquipmentPicker } from "@/components/EquipmentPicker";
import { IngredientRows, type IngredientRow } from "@/components/IngredientRows";
import { StepRows, type StepRow } from "@/components/StepRows";
import { CookLogSection } from "@/components/CookLogSection";
import { ThemeToggle } from "@/components/ThemeToggle";
import { RECIPE_SORTS } from "@/lib/recipeStats";
import { LayoutGroup } from "framer-motion";
import { NavBar } from "@/components/NavBar";
import { NAV_ITEMS } from "@/lib/navItems";

type Swatch = { name: string; file: string };
const LONG_WORD = "Precipitevolissimevolmente-alla-carbonarissima";

type Ingredient = { id: string; name: string; quantity: number | null; unit: string | null; optional: boolean };
type RealRecipe = { id: string; servingsBase: number; ingredients: Ingredient[] } | null;

const DEV_TAGS = ["primi", "secondi", "veloce", "vegetariano", "forno", "dolci", "piatti unici della domenica", "Precipitevolissimevolmente", "a", "senza lattosio", "street food", "ricette della nonna"].map((name, i) => ({ id: `t${i}`, name }));
const DEV_INGREDIENTS: Ingredient[] = [
  { id: "i1", name: "riso carnaroli", quantity: 320, unit: "g", optional: false },
  { id: "i2", name: "zafferano", quantity: 0.5, unit: "g", optional: false },
  { id: "i3", name: "burro", quantity: 2, unit: "cucchiai", optional: false },
  { id: "i4", name: "prezzemolo", quantity: null, unit: null, optional: true },
  { id: "i5", name: "pomodori San Marzano dell'Agro Sarnese-Nocerino DOP pelati a mano", quantity: 1234.56, unit: "cucchiaini rasi", optional: false },
  { id: "i6", name: LONG_WORD, quantity: 0.01, unit: "g", optional: true },
];
const DEV_LOGS = [
  { id: "l1", userId: "me", cookedAt: "2026-01-15T19:00:00.000Z", rating: 5, notes: "Più zafferano la prossima volta.", photoFilename: "dev-swatch-hour-orange.jpg", user: { name: "Io" } },
  { id: "l3", userId: "me", cookedAt: "2025-12-24T20:00:00.000Z", rating: 1, notes: `${LONG_WORD} `.repeat(3) + "Troppo sale, troppo poco tempo in forno, la prossima volta raddoppiare le dosi e usare la teglia grande. ".repeat(4), photoFilename: "dev-swatch-panorama.jpg", user: { name: "Io" } },
  { id: "l2", userId: "other", cookedAt: "2025-11-02T12:30:00.000Z", rating: null, notes: null, photoFilename: null, user: { name: "Maria Concetta Esposito De Laurentiis-Bonaventura" } },
];

const SLOTS = ["giorno", "sera", "notte"] as const;
const THEMES = ["light", "dark"] as const;
const BUTTON_VARIANTS = ["primary", "secondary", "destructive", "ghost", "overlay", "hour", "hourOutline"] as const;
const BUTTON_SIZES = ["sm", "md", "lg", "icon"] as const;
// static copy of the focus-visible ring in ui/Button, so the focus state shows without tabbing
const FOCUS_LOOK = "ring-2 ring-hour-mark ring-offset-2 ring-offset-background";
const HERO: TonightCandidate = { id: "dev-hero", title: "Spaghetti alle vongole", photoUrl: null, prepTimeMinutes: 15, cookTimeMinutes: 20, tags: [{ id: "t1", name: "primi" }], daysSinceCooked: 12 };
// text-length stress: shortest, one unbreakable word, long sentence, many/long tags, big numbers
const MANY_TAGS = ["antipasti", "primi piatti della tradizione", "senza glutine", "vegano", "forno", "estate", "pic-nic", "bambini"].map((name, i) => ({ id: `m${i}`, name }));
const LENGTHS: { label: string; over: Partial<RecipeCardData> }[] = [
  { label: "titolo 1 lettera", over: { title: "Ü" } },
  { label: "titolo corto", over: { title: "Uova" } },
  { label: "parola lunghissima unica", over: { title: LONG_WORD } },
  { label: "titolo 200 caratteri", over: { title: "Lasagne al forno con ragù di cinghiale cotto otto ore, besciamella alla noce moscata, funghi porcini trifolati, provola affumicata e una spolverata generosa di parmigiano stagionato trentasei mesi" } },
  { label: "tag lunghi e tanti", over: { tags: MANY_TAGS } },
  { label: "tag parola lunga", over: { tags: [{ id: "lw", name: LONG_WORD }] } },
  { label: "tempi enormi (9999 min)", over: { prepTimeMinutes: 4999, cookTimeMinutes: 5000 } },
  { label: "1 minuto", over: { prepTimeMinutes: 1, cookTimeMinutes: 0 } },
  { label: "statistiche estreme", over: { timesCooked: 1234, avgRating: 1, lastCookedAt: "2019-03-01T19:00:00.000Z" } },
];
// on the hour block the real :focus-visible ring switches to the band's ink (globals.css)
const FOCUS_LOOK_HOUR = "ring-2 ring-hour-ink ring-offset-2 ring-offset-background";
const LONG_TITLE = "Pasta e patate alla napoletana con provola affumicata e crosta croccante di parmigiano";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-t border-border py-8">
      <h2 className="section-title">{title}</h2>
      {children}
    </section>
  );
}

function Specimen({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div>{children}</div>
      <span className="data w-fit bg-background px-1 text-muted-foreground">{label}</span>
    </div>
  );
}

function recipe(id: string, over: Partial<RecipeCardData> = {}): RecipeCardData {
  return {
    id: `dev-${id}`,
    title: "Risotto allo zafferano",
    photoUrl: null,
    prepTimeMinutes: 10,
    cookTimeMinutes: 25,
    tags: [
      { id: "t1", name: "primi" },
      { id: "t2", name: "veloce" },
      { id: "t3", name: "vegetariano" },
    ],
    favorite: false,
    ...over,
  };
}

function ButtonRow({ variant }: { variant: (typeof BUTTON_VARIANTS)[number] }) {
  const ground =
    variant === "overlay"
      ? "bg-[url('/api/uploads/dev-swatch-noise.jpg')] bg-cover p-3"
      : variant === "hour" || variant === "hourOutline"
        ? "hour-block p-3"
        : "";
  return (
    <div className={`flex flex-wrap items-end gap-4 ${ground}`}>
      <span className="data w-24 shrink-0 bg-background px-1 text-foreground">{variant}</span>
      {BUTTON_SIZES.map((size) => (
        <div key={size} className="flex flex-wrap items-end gap-2">
          {(["normale", "focus", "disabled"] as const).map((state) => (
            <Specimen key={state} label={`${size} ${state}`}>
              <Button variant={variant} size={size} disabled={state === "disabled"} className={state === "focus" ? (ground.includes("hour-block") ? FOCUS_LOOK_HOUR : FOCUS_LOOK) : ""}>
                {size === "icon" ? <Icon icon={Heart} size="md" label="Preferita" /> : <>
                  <Icon icon={Plus} size="sm" /> Azione
                </>}
              </Button>
            </Specimen>
          ))}
        </div>
      ))}
    </div>
  );
}

// html[data-slot|data-theme] as external state: null on the server, so hydration matches
function subscribeHtml(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributeFilter: ["data-slot", "data-theme"] });
  return () => mo.disconnect();
}

function useHtmlData(key: "slot" | "theme") {
  return useSyncExternalStore(subscribeHtml, () => document.documentElement.dataset[key] ?? null, () => null);
}

function Toolbar() {
  const slot = useHtmlData("slot");
  const theme = useHtmlData("theme");
  return (
    <div className="sticky top-[3.25rem] z-30 -mx-4 flex flex-wrap items-center gap-2 border-b border-border bg-surface px-4 py-2 sm:-mx-6 sm:px-6">
      {SLOTS.map((s) => (
        <button key={s} type="button" className={pillButtonClasses(slot === s)} onClick={() => (document.documentElement.dataset.slot = s)}>
          {s}
        </button>
      ))}
      <span className="mx-1 h-6 w-px bg-border" />
      {THEMES.map((t) => (
        // not persisted: reload restores the stored theme
        <button key={t} type="button" className={pillButtonClasses(theme === t)} onClick={() => (document.documentElement.dataset.theme = t)}>
          {t}
        </button>
      ))}
    </div>
  );
}

export function StatesGallery({ swatches, realRecipe }: { swatches: Swatch[]; realRecipe: RealRecipe }) {
  const toast = useToast();
  const modalRef = useRef<ModalHandle>(null);
  const sheetRef = useRef<ModalHandle>(null);
  const confirmRef = useRef<ConfirmDialogHandle>(null);
  const [tab, setTab] = useState("a");
  const [chips, setChips] = useState(["aglio", "olio", "peperoncino"]);
  const [emptyChips, setEmptyChips] = useState<string[]>([]);
  const [rating, setRating] = useState<number | null>(3);
  const [stampKey, setStampKey] = useState(0);
  const files = swatches.map((s) => s.file);
  const [tagIds, setTagIds] = useState<string[]>(["t0", "t2"]);
  const [tagMode, setTagMode] = useState<"all" | "any">("all");
  const [pickedTags, setPickedTags] = useState(["primi", "veloce", "piatti unici della domenica", LONG_WORD]);
  const [equipment, setEquipment] = useState(["forno", "planetaria con gancio impastatore", LONG_WORD]);
  const [ingRows, setIngRows] = useState<IngredientRow[]>([
    { name: "farina", quantity: 500, unit: "g", optional: false },
    { name: "sale", quantity: null, unit: null, optional: true },
    { name: "pomodori San Marzano dell'Agro Sarnese-Nocerino DOP pelati a mano", quantity: 1234.56, unit: "cucchiaini rasi", optional: false },
    { name: "", quantity: null, unit: null, optional: false },
  ]);
  const [stepRows, setStepRows] = useState<StepRow[]>([
    { instruction: "Impastare per 10 minuti.", timerMinutes: 10, optional: false, imageFilename: "dev-swatch-noise.jpg", imageFile: null },
    { instruction: "Spolverare di prezzemolo.", timerMinutes: null, optional: true, imageFilename: null, imageFile: null },
    { instruction: `${LONG_WORD} ` + "Portare a ebollizione l'acqua, salare, aggiungere la pasta e mescolare spesso finché non è al dente. ".repeat(5), timerMinutes: 999, optional: false, imageFilename: "dev-swatch-portrait.jpg", imageFile: null },
    { instruction: "", timerMinutes: null, optional: false, imageFilename: null, imageFile: null },
  ]);

  const tiles: { label: string; data: RecipeCardData }[] = [
    { label: "senza foto", data: recipe("nofoto") },
    ...swatches.map((s) => ({ label: s.name, data: recipe(s.name, { photoUrl: s.file, title: `Foto ${s.name}` }) })),
    { label: "titolo lungo", data: recipe("long", { title: LONG_TITLE, photoUrl: files[0] }) },
    { label: "titolo lungo, senza foto", data: recipe("long2", { title: LONG_TITLE }) },
    { label: "senza tempi né tag", data: recipe("bare", { prepTimeMinutes: null, cookTimeMinutes: null, tags: [] }) },
    {
      label: "statistiche + preferita",
      data: recipe("stats", { favorite: true, timesCooked: 7, avgRating: 4.3, lastCookedAt: "2026-01-15T19:00:00.000Z", photoUrl: files[2] }),
    },
    { label: "cucinata 1 volta", data: recipe("once", { timesCooked: 1, lastCookedAt: "2025-06-01T19:00:00.000Z" }) },
    { label: "titolo con cifra (#)", data: recipe("digit", { title: "4 formaggi al forno" }) },
    { label: "titolo accentato (È)", data: recipe("accent", { title: "Èrbe di campo saltate", photoUrl: files[7] }) },
    ...LENGTHS.flatMap((l, i) => [
      { label: `${l.label}, senza foto`, data: recipe(`len${i}`, l.over) },
      { label: `${l.label}, foto`, data: recipe(`lenp${i}`, { ...l.over, photoUrl: files[(i * 3) % files.length] }) },
    ]),
  ];


  return (
    <div className="page-shell max-w-6xl">
      <h1 className="page-title">Stati UI</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Pagina nascosta (solo admin). Gli id ricetta sono finti: preferiti e azioni di rete mostrano il toast di errore.
      </p>
      <Toolbar />

      <Section title="Bottoni">
        <div className="space-y-6">
          {BUTTON_VARIANTS.map((v) => (
            <ButtonRow key={v} variant={v} />
          ))}
        </div>
      </Section>

      <Section title="Badge e pill">
        <div className="flex flex-wrap items-end gap-4">
          {(["neutral", "accent", "solid"] as const).map((v) =>
            (["sm", "md"] as const).map((s) => (
              <Specimen key={v + s} label={`${v} ${s}`}>
                <Badge variant={v} size={s}>primi</Badge>
              </Specimen>
            )),
          )}
          <Specimen label="pill attiva">
            <button type="button" className={pillButtonClasses(true)}>Tutte</button>
          </Specimen>
          <Specimen label="pill inattiva">
            <button type="button" className={pillButtonClasses(false)}>Preferite</button>
          </Specimen>
        </div>
      </Section>

      <Section title="Form">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Specimen label="input vuoto"><Input aria-label="vuoto" /></Specimen>
          <Specimen label="input placeholder"><Input placeholder="Cerca una ricetta" aria-label="placeholder" /></Specimen>
          <Specimen label="input pieno"><Input defaultValue="Carbonara" aria-label="pieno" /></Specimen>
          <Specimen label="input focus"><Input defaultValue="Focus" aria-label="focus" className="border-primary ring-2 ring-hour-mark/40" /></Specimen>
          <Specimen label="input disabled"><Input defaultValue="Disabilitato" disabled aria-label="disabled" /></Specimen>
          <Specimen label="input aria-invalid"><Input defaultValue="abc" aria-invalid aria-label="invalid" /></Specimen>
          <Specimen label="input con label"><Input id="dev-labelled" label="Titolo" placeholder="Titolo ricetta" /></Specimen>
          <Specimen label="textarea"><Textarea placeholder="Note..." aria-label="textarea" /></Specimen>
          <Specimen label="textarea disabled"><Textarea defaultValue="Testo" disabled aria-label="textarea disabled" /></Specimen>
          <Specimen label="select">
            <Select aria-label="select" defaultValue="b">
              <option value="a">Recenti</option>
              <option value="b">Più cucinate</option>
            </Select>
          </Specimen>
          <Specimen label="select disabled">
            <Select aria-label="select disabled" disabled><option>Recenti</option></Select>
          </Specimen>
          <Specimen label="checkbox">
            <div className="flex flex-col gap-2">
              <Checkbox id="dev-c1" label="Non spuntata" />
              <Checkbox id="dev-c2" label="Spuntata" defaultChecked />
              <Checkbox id="dev-c3" label="Disabilitata" disabled />
              <Checkbox id="dev-c4" label="Disabilitata spuntata" disabled defaultChecked />
            </div>
          </Specimen>
          <Specimen label="chip input vuoto">
            <ChipInput value={emptyChips} onChange={setEmptyChips} placeholder="Aggiungi tag" />
          </Specimen>
          <Specimen label="chip input pieno">
            <ChipInput value={chips} onChange={setChips} placeholder="Aggiungi tag" />
          </Specimen>
          <Specimen label="tabs (C disabilitata)">
            <Tabs
              aria-label="Tabs di prova"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "a", label: "Link", icon: BookOpen },
                { value: "b", label: "Testo" },
                { value: "c", label: "File", disabled: true },
              ]}
            />
          </Specimen>
          <Specimen label="star rating (interattivo)"><StarRating value={rating} onChange={setRating} /></Specimen>
          <Specimen label="star rating vuoto"><StarRating value={null} onChange={() => {}} /></Specimen>
          <Specimen label="unit toggle"><UnitToggle /></Specimen>
          <Specimen label="theme toggle (persiste)"><ThemeToggle /></Specimen>
        </div>
      </Section>

      <Section title="Feedback">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 40, 100].map((v) => (
            <Specimen key={v} label={`progress ${v}`}><ProgressBar value={v} label={`${v}%`} /></Specimen>
          ))}
          <Specimen label="spinner"><Spinner className="h-6 w-6" /></Specimen>
          <Specimen label="skeleton">
            <div className="space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-24 w-full" /></div>
          </Specimen>
          <Specimen label="card"><Card className="p-4 text-sm">Contenuto in una card</Card></Specimen>
          <Specimen label="error banner"><ErrorBanner>Impossibile salvare la ricetta.</ErrorBanner></Specimen>
          <Specimen label="error banner lungo"><ErrorBanner>{`${LONG_WORD} `.repeat(3)}Il file è troppo grande, riduci la risoluzione e riprova.</ErrorBanner></Specimen>
          <Specimen label="badge parola lunga"><Badge variant="accent">{LONG_WORD}</Badge></Specimen>
          <Specimen label="bottone testo lungo"><Button>{"Salva e torna all'elenco delle ricette importate di recente"}</Button></Specimen>
          <Specimen label="warning banner"><ErrorBanner variant="warning">Alcuni ingredienti non sono stati riconosciuti.</ErrorBanner></Specimen>
          <Specimen label="toast">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => toast.success("Ricetta salvata")}>Successo</Button>
              <Button size="sm" variant="secondary" onClick={() => toast.error(`${LONG_WORD} ` + "Impossibile completare l'importazione perché il sito ha risposto con un errore inatteso. ".repeat(2))}>Errore lungo</Button>
              <Button size="sm" variant="secondary" onClick={() => toast.error("Errore di rete")}>Errore</Button>
              <Button size="sm" variant="secondary" onClick={() => toast.withAction("Ricetta eliminata", { label: "Annulla", onClick: () => {} })}>Con azione</Button>
            </div>
          </Specimen>
          <Specimen label="modal / sheet / confirm">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => modalRef.current?.open()}>Modal</Button>
              <Button size="sm" variant="secondary" onClick={() => sheetRef.current?.open()}>Sheet</Button>
              <Button size="sm" variant="secondary" onClick={() => confirmRef.current?.open()}>Confirm</Button>
            </div>
          </Specimen>
        </div>
        <Specimen label="empty state con azione">
          <EmptyState icon={Search} title="Nessuna ricetta" description="Importa una ricetta da un link, un testo o una foto." action={<Button>Importa</Button>} />
        </Specimen>
        <Specimen label="empty state semplice"><EmptyState title="Niente qui" /></Specimen>
        <Specimen label="empty state testo lungo"><EmptyState title={LONG_WORD} description={"Nessuna ricetta corrisponde ai filtri selezionati, prova a togliere qualche tag. ".repeat(4)} /></Specimen>
        <Specimen label="route error con digest">
          <RouteError error={Object.assign(new Error("x"), { digest: "abc123" })} retry={() => {}} />
        </Specimen>
        <Modal ref={modalRef} title="Titolo modal">
          <p className="text-sm text-muted-foreground">Contenuto della modal centrata.</p>
        </Modal>
        <Modal ref={sheetRef} variant="sheet" title="Titolo sheet">
          <div className="space-y-2 text-sm">{Array.from({ length: 20 }, (_, i) => <p key={i}>Riga {i + 1}</p>)}</div>
        </Modal>
        <ConfirmDialog ref={confirmRef} title="Eliminare la ricetta?" description="L'azione non si può annullare." confirmLabel="Elimina" />
      </Section>

      <Section title="Ricette — griglia">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {tiles.map((t) => (
            <Specimen key={t.label} label={t.label}><RecipeCard recipe={t.data} variant="grid" /></Specimen>
          ))}
        </div>
      </Section>

      <Section title="Ricette — featured">
        <div className="grid gap-3 sm:grid-cols-2">
          {tiles.slice(0, 6).map((t) => (
            <Specimen key={t.label} label={t.label}><RecipeCard recipe={t.data} variant="featured" /></Specimen>
          ))}
        </div>
      </Section>

      <Section title="Ricette — lista">
        <div className="max-w-3xl">
          {tiles.map((t) => (
            <RecipeCard key={t.label} recipe={t.data} variant="list" />
          ))}
        </div>
      </Section>

      <Section title="RecipeList — griglia">
        <RecipeList recipes={tiles.map((t) => t.data)} view="grid" />
      </Section>
      <Section title="RecipeList — elenco A–Z (sort alfabetico)">
        <RecipeList recipes={tiles.map((t) => t.data)} view="list" />
      </Section>
      <Section title="RecipeList — elenco piatto (altri sort)">
        <RecipeList recipes={tiles.map((t) => t.data)} view="list" alphabetical={false} />
      </Section>
      <Section title="RecipeList — vuota">
        <RecipeList recipes={[]} view="list" />
      </Section>

      <Section title="Filtri e ordinamento">
        <Specimen label="sort bar: recenti, preferite off">
          <SortFilterBar sorts={RECIPE_SORTS.map((x) => ({ ...x, href: "#" }))} activeSort="recent" favoriteHref="#" favoritesOnly={false} />
        </Specimen>
        <Specimen label="sort bar: meglio valutate, preferite on">
          <SortFilterBar sorts={RECIPE_SORTS.map((x) => ({ ...x, href: "#" }))} activeSort="top-rated" favoriteHref="#" favoritesOnly />
        </Specimen>
        <Specimen label="tag filter (interattivo)">
          <TagFilterPanel
            tags={DEV_TAGS}
            selectedTagIds={tagIds}
            tagMode={tagMode}
            onToggleTag={(id) => setTagIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))}
            onModeChange={setTagMode}
          />
        </Specimen>
        <Specimen label="tag filter vuoto">
          <TagFilterPanel tags={DEV_TAGS} selectedTagIds={[]} tagMode="any" onToggleTag={() => {}} onModeChange={() => {}} />
        </Specimen>
      </Section>

      <Section title="Pagina ricetta">
        <Specimen label="porzioni + ingredienti (opzionale, senza quantità)">
          <ServingsAdjuster recipeId="dev-servings" baseServings={4} ingredients={DEV_INGREDIENTS} />
        </Specimen>
        <Specimen label="passaggi Lista | Tabella (id finto: Tabella mostra errore)">
          <RecipeStepsView
            heading={<h3 className="section-title">Passaggi</h3>}
            recipeId="dev-steps"
            baseServings={4}
            ingredients={DEV_INGREDIENTS}
            listView={<ol className="divide-y divide-border border-y border-border"><li className="py-3">Tostare il riso.</li><li className="py-3">Sfumare e mantecare.</li></ol>}
          />
        </Specimen>
        <Specimen label="tabella: errore (id finto)">
          <RecipeTable recipeId="dev-missing" baseServings={4} ingredients={DEV_INGREDIENTS} />
        </Specimen>
        {realRecipe ? (
          <Specimen label="tabella: caricata (ricetta reale più recente)">
            <RecipeTable recipeId={realRecipe.id} baseServings={realRecipe.servingsBase} ingredients={realRecipe.ingredients} />
          </Specimen>
        ) : (
          <ErrorBanner variant="warning">Nessuna ricetta nel DB: stato &quot;tabella caricata&quot; non mostrabile.</ErrorBanner>
        )}
        <Specimen label="diario cotture: con voci (mia + altrui)">
          <CookLogSection recipeId="dev-log" currentUserId="me" initialLogs={DEV_LOGS} />
        </Specimen>
        <Specimen label="diario cotture: vuoto">
          <CookLogSection recipeId="dev-log2" currentUserId="me" initialLogs={[]} />
        </Specimen>
      </Section>

      <Section title="Form ricetta">
        <Specimen label="tag picker"><TagPicker value={pickedTags} onChange={setPickedTags} /></Specimen>
        <Specimen label="attrezzatura"><EquipmentPicker value={equipment} onChange={setEquipment} /></Specimen>
        <Specimen label="righe ingredienti (piena, opzionale, vuota)"><IngredientRows value={ingRows} onChange={setIngRows} /></Specimen>
        <Specimen label="righe passaggi (con immagine+timer, opzionale, vuota)"><StepRows value={stepRows} onChange={setStepRows} /></Specimen>
      </Section>

      <Section title="Decidi — swipe card">
        <div className="grid gap-6 sm:grid-cols-3">
          {([0, 1, 2] as const).map((i) => (
            <Specimen key={i} label={`stackIndex ${i}${i === 0 ? " (attiva)" : ""}`}>
              <div className="relative aspect-[3/4]">
                <SwipeCard recipe={tiles[i + 1].data} active={i === 0} stackIndex={i} onExited={() => {}} />
              </div>
            </Specimen>
          ))}
        </div>
      </Section>

      <Section title="Stasera (hero) — senza foto e ogni foto">
        {[null, ...files].map((file) => (
          <Specimen key={file ?? "none"} label={file ?? "senza foto"} className="-mx-4 sm:-mx-6">
            <TonightPick candidates={[{ ...HERO, id: `dev-hero-${file ?? "none"}`, photoUrl: file }]} initialIndex={0} />
          </Specimen>
        ))}
        {LENGTHS.filter((l) => l.over.title || l.over.tags || l.over.prepTimeMinutes).flatMap((l, i) =>
          [null, files[2]].map((file) => (
            <Specimen key={`${i}-${file}`} label={`hero ${l.label}${file ? ", foto" : ""}`} className="-mx-4 sm:-mx-6">
              <TonightPick
                candidates={[{ ...HERO, ...l.over, id: `dev-hlen-${i}-${file}`, photoUrl: file, tags: l.over.tags ?? HERO.tags, daysSinceCooked: i % 2 ? null : 9999 }]}
                initialIndex={0}
              />
            </Specimen>
          )),
        )}
      </Section>

      <Section title="Foto">
        <Specimen label="carosello 1 foto" className="max-w-3xl"><RecipePhotoCarousel photos={[files[0]]} title="Una foto" /></Specimen>
        <Specimen label="carosello 5 foto" className="max-w-3xl"><RecipePhotoCarousel photos={files.slice(0, 5)} title="Cinque foto" /></Specimen>
        <Specimen label="carosello tutte le foto" className="max-w-3xl"><RecipePhotoCarousel photos={files} title={LONG_WORD} /></Specimen>
        <div className="flex flex-wrap gap-3">
          {swatches.map((s) => (
            <Specimen key={s.name} label={`step ${s.name}`}><StepImageThumb filename={s.file} alt={s.name} /></Specimen>
          ))}
        </div>
      </Section>

      <Section title="Cottura e import">
        <Specimen label="ringing banner (2 timer, uno sul passaggio corrente)">
          <div className="-mx-4"><RingingBanner ringing={[0, 2, 118]} currentIndex={0} onAcknowledge={() => {}} onGo={() => {}} /></div>
        </Specimen>
        <div className="grid gap-6 sm:grid-cols-3">
          {[0, 1, 3].map((i) => (
            <Specimen key={i} label={`import fase ${i + 1}/4`}>
              <ImportProgress stages={["Scarico", "Leggo il testo della pagina e le didascalie del video", "Estraggo", LONG_WORD]} stageIndex={i} onCancel={() => {}} />
            </Specimen>
          ))}
        </div>
        <Specimen label="timbro FATTO">
          <div className="relative flex h-48 items-end border border-border p-2">
            <Button size="sm" variant="secondary" onClick={() => setStampKey((k) => k + 1)}>Ripeti timbro</Button>
            {stampKey > 0 && <FattoStamp key={stampKey} onDone={() => {}} />}
          </div>
        </Specimen>
      </Section>

      <Section title="Mobile — barra di navigazione (solo < md)">
        <p className="text-sm text-muted-foreground md:hidden">Ogni voce attiva, più nessuna attiva.</p>
        <p className="hidden text-sm text-muted-foreground md:block">Visibile solo sotto md: restringi la finestra.</p>
        {[...NAV_ITEMS.map((n) => n.href), null].map((href) => (
          <Specimen key={href ?? "none"} label={`attiva: ${href ?? "nessuna"}`} className="md:hidden">
            {/* transform makes the fixed nav position against this box instead of the viewport */}
            <div className="relative h-16 [transform:translateZ(0)]">
              <LayoutGroup id={`nav-${href}`}>
                <NavBar activeHref={href} />
              </LayoutGroup>
            </div>
          </Specimen>
        ))}
      </Section>

      <Section title="Icone">
        {["", "hour-block"].map((ground) => (
          <div key={ground} className={`flex flex-wrap items-center gap-6 p-4 ${ground}`}>
            <span className="data">{ground || "fondo pagina"}</span>
            {[Pentola, Tapparella, Timbro, Mestolo].map((I, i) => (
              <Icon key={i} icon={I} size="xl" />
            ))}
            <a href="#" className={buttonClasses("hour", "sm")}>Link hour</a>
          </div>
        ))}
      </Section>
    </div>
  );
}
