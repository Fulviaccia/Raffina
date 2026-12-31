# Calcolatore di raffinazione · Albion Online

Calcolatore di redditività della raffinazione per **Albion Online**, pensato per chi raccoglie parte delle materie prime e vuole inserire manualmente i prezzi di mercato, ma anche per chi acquista tutto dal mercato e rivende i raffinati (**Market Flipping**).

L'app confronta il ricavo netto della vendita dei raffinati con la vendita diretta dei grezzi raccolti (costo opportunità), tenendo conto di RRR, Focus, bonus città, bonus giornaliero, tassa stazione, commissioni Buy/Sell Order, Premium e tassa di mercato standard.

## Funzionalità

- **Due modalità di analisi** selezionabili tramite tab sopra la tabella:
  1. **Il mio inventario** (modalità raccolta): usa i grezzi già in banca, con riepilogo del portafoglio e riepilogo del lotto.
  2. **Market Flipping** (acquisto completo e Buy Order): valuta 1 unità raffinata acquistando tutto al mercato e calcola i prezzi limite del grezzo.
- **5 risorse**: Pelli/Cuoio (Martlock), Minerali/Lingotto (Thetford), Legno/Asse (Fort Sterling), Fibra/Stoffa (Lymhurst), Pietra/Blocco (Bridgewatch).
- **Incantamenti** da `.0` a `.4`, con ItemValue moltiplicato per 2^incantamento.
- **Impostazioni**: bonus città della risorsa, Focus, Premium, bonus giornaliero (con preset +10% / +20%), tassa stazione per 100 Nutrition, commissione Buy Order (+2,5%), commissione Sell Order (+2,5%) e margine di profitto target (%).
- **Maestrie e Specializzazioni**: pannello comprimibile per Maestria di raffinazione (0–100) e livelli Spec T4–T8 (0–100), con la Focus Cost Efficiency (FCE) risultante mostrata per ogni tier.
- **Tabella T2 → T8** in modalità inventario: prezzo grezzo, prezzo raffinato, quantità raccolta e colonne calcolate (raffinato T-1 da comprare, costo craft totale, ricavo netto, Focus totale e Argento / Focus quando Usa Focus è attivo, profitto extra in argento e percentuale).
- **Tabella Market Flipping T2 → T8**: prezzo grezzo, prezzo raffinato, profitto unitario Full-Buy (%), Buy Order ottimale per il margine target e prezzo massimo grezzo di break-even, con segnale visivo verde/giallo/rosso.
- **Indicatore decisionale**: verde quando conviene raffinare, rosso quando conviene vendere il grezzo, ambra quando mancano dati.
- **Schede di riepilogo**: migliore opportunità, profitto extra potenziale e numero di tier convenienti.
- **Scheda Riepilogo del lotto** sotto la tabella: totali di ogni tier attivo con grezzi raccolti maggiori di 0 per la risorsa e l'incantamento correnti.
- **Salvataggio automatico** in `localStorage`, separato per ogni combinazione risorsa + incantamento.
- **Azzera dati** con finestra di conferma.
- **Modalità scura responsive**: tabella completa su desktop, card impilate su mobile e tablet.

## Stack

- React 18 + TypeScript
- Vite 5
- Tailwind CSS 3
- Lucide React
- Vitest per i test delle formule

## Avvio rapido

```bash
npm install
npm run dev       # server di sviluppo
npm run build     # controllo tipi + build di produzione
npm run preview   # anteprima della build di produzione
npm test          # test unitari delle formule
```

## Struttura dei file

```text
src/
├── data/
│   └── recipes.ts             # ricette, risorse, città, costanti di gioco e Focus
├── utils/
│   ├── calculations.ts        # formule pure: RRR, ItemValue, tassa stazione, Focus/FCE, profitto extra, Market Flipping, totali del lotto
│   ├── calculations.test.ts   # test unitari delle formule
│   ├── format.ts              # formattazione numerica italiana (argento, percentuali, Focus)
│   ├── storage.ts             # caricamento/salvataggio/azzeramento localStorage + sanitizzazione
│   └── storage.test.ts        # test di persistenza, migrazione e sanitizzazione
├── components/
│   ├── NumericInput.tsx       # input numerico con virgola/punto, frecce e step
│   ├── SettingsPanel.tsx      # barra impostazioni + pannello Maestrie e Spec + pannello RRR
│   ├── SummaryCards.tsx       # riepilogo redditività (modalità inventario)
│   ├── ViewTabs.tsx           # selettore modalità Inventario / Market Flipping
│   ├── RefiningTable.tsx      # tabella desktop + card mobile della modalità inventario
│   ├── BatchSummaryCard.tsx   # totali del lotto attivo e pianificazione Focus
│   └── MarketTable.tsx        # tabella desktop + card mobile del Market Flipping
├── App.tsx                    # stato, persistenza, layout, finestra di azzeramento
├── index.css                  # Tailwind + stili di base
└── main.tsx
```

## Regole di calcolo

### 1. Ricette

| Tier | Grezzo per craft | Raffinato T-1 per craft | ItemValue base |
| ---- | ---------------- | ----------------------- | -------------- |
| T2   | 1                | 0                       | 2              |
| T3   | 2                | 1                       | 6              |
| T4   | 2                | 1                       | 14             |
| T5   | 3                | 1                       | 30             |
| T6   | 4                | 1                       | 62             |
| T7   | 5                | 1                       | 126            |
| T8   | 5                | 1                       | 254            |

### 2. Bonus di produzione e RRR

```text
Bonus città     = 0,18 (base) oppure 0,58 (città specializzata)
Bonus Focus     = 0,59 quando attivo, altrimenti 0
Bonus giornaliero = input / 100 (in punti percentuali, es. +20% → 0,20)

BonusProduzioneTotale = Bonus città + Bonus Focus + Bonus giornaliero
RRR = 1 - (1 / (1 + BonusProduzioneTotale))
Resa = 1 / (1 - RRR) = 1 + BonusProduzioneTotale
```

Esempi: `0,18 → 15,25%`, `0,58 → 36,71%`, `0,58 + 0,59 = 1,17 → 53,92%`.

### 3. Tassa stazione (tassa Nutrition)

```text
ItemValue = ItemValueBase(tier) × 2^incantamento
Costo per unità = (ItemValue × 0,1125) × (TassaStazionePer100 / 100)
Tassa stazione totale = unità prodotte × costo per unità
```

### 4. Commissioni di mercato (Buy Order / Sell Order)

- **Premium attivo**: tassa di vendita base **4%**; senza Premium **8%**.
- **Acquista con Buy Order (+2,5%)**: moltiplica il costo dei materiali acquistati per `1,025`; se disattivato il moltiplicatore è `1` (acquisto diretto). Attivo di default.
- **Vendi con Sell Order (+2,5%)**: aggiunge 2,5 punti percentuali alla tassa di vendita (quindi **6,5%** con Premium oppure **10,5%** senza Premium); se disattivato resta la vendita diretta al 4% o all'8%. Attivo di default.
- **Margine di profitto target (%)**: valore predefinito **10%**, modificabile dall'utente (es. `0` per il pareggio, `20` per un margine alto). Serve a calcolare il prezzo Buy Order ottimale.

```text
TassaVenditaTotale = TassaMercato + (0,025 se Sell Order attivo, altrimenti 0)
MoltiplicatoreAcquisto = 1,025 se Buy Order attivo, altrimenti 1
```

### 5. Modalità Inventario: raccolta, RRR e costo opportunità

Per ogni tier:

```text
craftBase         = ⌊grezzo raccolto / grezzo per craft⌋
grezzoUsato       = craftBase × grezzo per craft
grezzoRimanente   = grezzo raccolto - grezzo usato

unitàProdotte     = ⌊craftBase × (1 + BonusProduzioneTotale)⌋
raffinatoT1DaComprare = craftBase × raffinato T-1 per craft
costoRaffinatoT1  = raffinatoT1DaComprare × prezzo raffinato T-1 × MoltiplicatoreAcquisto
tassaStazioneTot  = unitàProdotte × costo per unità
costoCraftTotale  = costoRaffinatoT1 + tassaStazioneTot

ricavoLordo       = unitàProdotte × prezzo raffinato
ricavoNetto       = ricavoLordo × (1 - TassaVenditaTotale)
costoOpportunità  = grezzoUsato × prezzo grezzo × (1 - TassaVenditaTotale)

profittoExtra     = ricavoNetto - costoCraftTotale - costoOpportunità
profittoExtra %   = profittoExtra / costoOpportunità × 100
```

**Perché l'RRR aumenta la resa senza ridurre il fabbisogno di raffinato T-1?** L'RRR restituisce parte dei materiali consumati. Reinvestendo i resi, ogni craft base produce `1 / (1 - RRR) = 1 + BonusProduzioneTotale` unità: i resi di raffinato T-1 finanziano i craft extra, quindi il fabbisogno netto di raffinato T-1 resta `craftBase × 1` (es. 500 grezzi T5 → 166 raffinati T4, anche con RRR attivo). I costi reali sono solo il raffinato T-1 più la tassa stazione sulle unità prodotte; il prezzo del grezzo raccolto rappresenta il costo opportunità di non venderlo. Gli eventuali grezzi non lavorati restano in inventario e non vengono addebitati come costo opportunità nella singola riga.

Le stime sono valori attesi e arrotondano per difetto quantità e unità prodotte.

### 6. Focus Cost Efficiency (FCE) e fabbisogno Focus

Costo Focus base per unità raffinata a incantamento `.0` (moltiplicato per `2^incantamento`):

| Tier | Focus base        |
| ---- | ----------------- |
| T2   | 0 (non applicabile) |
| T3   | 32                |
| T4   | 54                |
| T5   | 94                |
| T6   | 164               |
| T7   | 287               |
| T8   | 503               |

Progressione (ogni livello 0–100):

- **Maestria di raffinazione**: `+30 FCE` per livello a ogni tier applicabile.
- **Specializzazioni T4–T8**: ogni livello concede `+250 FCE` al proprio tier e `+30 FCE` a ogni altro tier T4–T8.
- **T3** non ha una specializzazione individuale e beneficia solo della Maestria.
- **T2** non ha costo Focus e non usa la FCE.

```text
FCE(tier) = Maestria × 30
          + specPropria × 250        (solo T4–T8)
          + somma(spec altri T4–T8) × 30
CostoFocusEffettivo = CostoFocusBase(tier, incantamento) × 0,5 ^ (FCE / 10000)
```

Con **Usa Focus** attivo:

```text
FocusTotaleNecessario = unitàProdotte × CostoFocusEffettivo
ArgentoPerFocus       = profittoExtra / FocusTotaleNecessario
```

Il T2 ha Focus base zero e non mostra Argento / Focus.

### 7. Riepilogo del lotto

La scheda Riepilogo del lotto aggrega ogni **riga attiva** (`Grezzi raccolti > 0`) per la risorsa e l'incantamento selezionati:

- **Investimento totale di tasca propria**: somma del costo di acquisto del raffinato inferiore + tasse stazione.
- **Costo opportunità totale (valore grezzo)**: argento netto dalla vendita di tutti i grezzi raccolti dopo la tassa di vendita, rimanenze incluse.
- **Ricavo netto totale raffinati**: argento netto dalla vendita di tutte le unità raffinate prodotte dopo la tassa di vendita.
- **Profitto netto totale vs. vendita grezza**: somma del profitto extra per riga; verde se positivo, rosso se negativo. Quadra come `ricavo raffinati - spesa di tasca propria - costo opportunità grezzi + valore netto dei grezzi rimasti invenduti`.
- **Focus totale richiesto**: somma del Focus totale delle righe attive con Usa Focus attivo, con avviso quando supera il limite di 30.000 Focus.
- **Argento / Focus medio**: `Profitto netto totale / Focus totale richiesto`.

Se una riga attiva ha prezzi mancanti o non abbastanza grezzi per un craft, la scheda mostra un avviso di dati incompleti perché i totali includono comunque tutte le righe attive.

### 8. Market Flipping (acquisto completo e Buy Order)

La modalità **Market Flipping** valuta 1 singola unità raffinata acquistando tutti i materiali al mercato. Per ogni tier da T2 a T8:

```text
CostoMaterialiLordo = ((PrezzoGrezzo × RapportoGrezzo) + (PrezzoRaffinatoT1 × RapportoRaffinatoT1)) × MoltiplicatoreAcquisto
CostoMaterialiNetto = CostoMaterialiLordo × (1 - RRR)
CostoProduzioneTotale = CostoMaterialiNetto + TassaStazionePerUnità
RicavoVenditaNetto = PrezzoRaffinato × (1 - TassaVenditaTotale)
ProfittoUnitario = RicavoVenditaNetto - CostoProduzioneTotale
MargineReale % = (ProfittoUnitario / CostoProduzioneTotale) × 100
```

Il T2 non richiede raffinato del tier inferiore (`RapportoRaffinatoT1 = 0`).

Prezzi limite del grezzo:

```text
CostoTotaleBreakEven = RicavoVenditaNetto
CostoTotaleTarget = RicavoVenditaNetto / (1 + (MargineTargetPercent / 100))

BudgetMaterialiNetto = CostoTotaleTargetOBreakEven - TassaStazionePerUnità
BudgetMaterialiLordo = BudgetMaterialiNetto / (1 - RRR)
SpesaBaseMateriali = BudgetMaterialiLordo / MoltiplicatoreAcquisto
PrezzoLimiteGrezzo = (SpesaBaseMateriali - (PrezzoRaffinatoT1 × RapportoRaffinatoT1)) / RapportoGrezzo
```

- **Prezzo massimo grezzo (Break-Even)** usa `CostoTotaleBreakEven`.
- **Buy Order ottimale (Target %)** usa `CostoTotaleTarget`.

Segnali visivi:

- Se un prezzo limite calcolato è `<= 0`, viene mostrato **"Non redditizio"** in rosso.
- Confrontando il prezzo grezzo inserito con i limiti:
  - `PrezzoGrezzo <= BuyOrderOttimale`: badge/testo **verde brillante** (ottimo affare, raggiunge o supera il margine target).
  - `BuyOrderOttimale < PrezzoGrezzo <= PrezzoMassimoBreakEven`: **giallo/ambra** (in profitto ma sotto il target).
  - `PrezzoGrezzo > PrezzoMassimoBreakEven`: **rosso** (perdita).

## Dati e privacy

Tutti i dati restano nel browser sotto la chiave `localStorage`:

```text
albion-refining-calculator:v1
```

Il salvataggio è separato per ogni combinazione risorsa + incantamento, quindi passare da Legno `.0` a Legno `.1` (o a Pelli) non sovrascrive i prezzi. Il pulsante **Azzera dati** cancella prezzi, quantità, impostazioni, commissioni ordine, margine target, tab attiva e livelli Maestria/Spec per ogni combinazione dopo conferma. Gli stati salvati con versioni precedenti dell'app, privi dei nuovi campi, vengono caricati in modo sicuro con i valori predefiniti (`buyOrderFee: true`, `sellOrderFee: true`, `targetProfitPercent: 10`, `activeTab: 'inventory'`, Maestria/Spec a 0).

---

Strumento non ufficiale, non affiliato a Sandbox Interactive. Albion Online è un marchio dei rispettivi proprietari.
