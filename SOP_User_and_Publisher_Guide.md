# Standard Operating Procedure (SOP)
## EPS Fuel Price Projection — Executive Dashboard

**Document Purpose:** Step-by-step operating guide for **End Users (Viewers/Executives)** and the **Process Owner (Weekly Publisher)**.  
**System:** EPS Fuel Price Projection Web Dashboard (React + Vite + GitHub Pages)  
**Reference Workbook Format:** `EPS_Fuel Price Projection_<Date>_Internal.xlsm`

---

# PART 1: END-USER GUIDE (Executives, Managers & Analysts)

This section explains how to view, filter, drill down, and print reports from the live dashboard. No technical knowledge or Excel software is required.

## 1. Opening the Dashboard
1. Open the live dashboard link in any modern web browser (Chrome, Edge, or Safari):  
   `https://mikoylunas.github.io/EPS_Fuel-Price-Projection/` *(or your team's assigned GitHub Pages link)*.
2. Check the **top header bar** to confirm you are looking at the latest weekly release:
   - **As of Date Badge** (e.g., *As of December 04, 2026*)
   - **BSP FX Badge** (e.g., *BSP FX: ₱64.067/$*)
   - **Source & Cutoff Line** (shows the source workbook name, latest Finance Actuals month, and Coal Delivery Report date)
   - If the publisher added a **Weekly Publisher Note** (yellow banner at the top), read it first for key weekly highlights or outage updates.

## 2. Reading the Top Executive KPI Cards
Across the top of the **Executive View**, five summary cards give a quick portfolio snapshot:
- **Coal Fleet Avg (PhP/kWh):** Average estimated fuel cost across `PEDC 1&2`, `PEDC 3`, `CEDC`, `TPC1A`, and `MGEN RES`, with month-over-month % change.
- **GNEWC Benchmark (USD/MT):** Prompt Newcastle coal index, week-over-week change (when available), and peak forward price.
- **ICI4 4,200 GAR (USD/MT):** Prompt Indonesian coal index, week-over-week change, and forward curve direction.
- **BSP FX & Brent:** Latest PhP/USD exchange rate vs. prior report and current Brent crude benchmark (`$/bbl`).
- **12M Forecast MAPE:** Average trailing 12-month forecast error vs. actual SRMC, showing how many coal plants are within benchmark.

## 3. Adjusting the Graph Horizon (Date Window)
By default, all charts show the **Latest 14 Months** so trends stay easy to read. You can change this anytime using the **Graph Horizon** bar:
- **Latest 14 Months:** Resets all charts to the most recent 14-month rolling window.
- **All Available:** Expands all charts to show every available historical and forecast month in the dataset.
- **Custom Range (`From` → `to`):** Pick any start month and end month from the dropdowns (for example, `Jan '26` to `Mar '27`). Every GenCo sparkline, the Portfolio Trajectory chart, Global Benchmarks, and the `Print_Sheet Brief` table update immediately.

## 4. Working with Generation Company Cards
The dashboard tracks six generation entities individually: **`PEDC 1&2`**, **`PEDC 3`**, **`CEDC`**, **`TPC1A`**, **`MGEN RES / GESC`**, and **`PPC (Liquid Fuel)`**.

On each card you can:
1. **Filter by Portfolio:** Use the filter pills above the grid (`All`, `MThermal Coal`, `MGEN RES`, `PPC Liquid`).
2. **Switch Sub-Units / Contracts Inline:** On `MGEN RES / GESC` (`Existing`, `Fixed`, `Blended`) and `PPC` (`Average`, `Nabas`, `New Washington`), click the small pills on the card to toggle its headline rate and sparkline.
3. **Pin to Compare:** Click the **Pin icon** (top-right of any card) on 2 or more GenCos to isolate and compare only those plants on the **Fuel Cost Forecast Trajectory (PhP/kWh)** chart below. Click **Clear Pinned** to show all plants again.
4. **Export CSV:** Click **CSV** (bottom-right of a card) to download that plant's monthly Fuel Cost, NFR, Unit Cost, and Accuracy table for Excel.
5. **Open Deep-Dive & Drill-Down:** Click **Deep-Dive & Drill-Down** (bottom-left of a card) to open the full slide-over panel with 4 tabs:
   - **Unit Drill-Down:** Detailed Fuel Cost trajectory plus **NFR (`kg/kWh`) & Landed Unit Cost (`PhP/MT`)** drivers (or **HFO / DO / LFO `PhP/L`** breakdown for PPC).
   - **SRMC & MAPE%:** Compares Latest SRMC, EPS Forecast, Latest Projection, Actual billing, and MAPE% vs. Benchmark.
   - **2026 Mix & Inv.:** Shows 2026 coal mix (`GNEWC`, `ICI4`, `Others/Fixed`), metric tons, weighted average FOB (`$/MT`), delivery counts, and 2022–2026 beginning inventory.
   - **Notes & Rules:** Shows plant-specific outage/billing notes and workbook-wide Forex assumptions.

## 5. Exploring Portfolio Charts & Benchmarks
Scroll below the GenCo cards to view:
- **Fuel Cost Forecast Trajectory (PhP/kWh):** Compares all coal GenCos (`PEDC 1&2`, `PEDC 3`, `CEDC`, `TPC1A`, `MGEN RES`) on one timeline with a vertical **Actual Cutoff** line. Tick **Include PPC Liquid** if you want to overlay PPC (~₱13–22/kWh).
- **Global Fuel & FX Benchmarks:** Switch tabs between **Coal (GNEWC/ICI)**, **Brent & Henry Hub**, **PPC Liquid (PhP/L)**, and **BSP Forex**.
- **% Share Fuel Mix for 2026 & Forecast Accuracy Scorecard:** Click any row in the Accuracy Scorecard to jump directly into that GenCo's drill-down drawer.

## 6. Viewing & Printing the `Print_Sheet Brief` (PDF)
1. Click **Print_Sheet Brief** in the top-right header.
2. This displays a single boardroom-ready briefing mirroring the Excel `Print_Sheet` tab (Fuel Cost table, Coal Index, 2026 Fuel Mix, Liquid Fuel, Brent & Henry Hub, Actual vs. Forecast charts, and Notes & Forecast Assumptions).
3. Click **Print / Save as PDF** → choose **Save as PDF** (Landscape, Background graphics enabled) to share via email or meeting decks.

> **Note about "Refresh .xlsm":** If an analyst drags an Excel file onto the dashboard, it only previews inside *their own browser window*. Refreshing the page restores the official published data.

---

# PART 2: PROCESS OWNER SOP (Weekly Publishing & Editing)

This section is for the **Process Owner / Publisher** responsible for updating the live dashboard every week and making quick edits to headings, notes, FX, or numbers.

## 1. Weekly Pre-Update Checklist (In Excel)
Before updating the dashboard, verify your weekly `.xlsm` workbook (e.g., `EPS_Fuel Price Projection_Dec 4, 2026_Internal.xlsm`):
- [ ] `Print_Sheet` title (`T4`), summary table (`PEDC 1&2`, `PEDC 3`, `CEDC`, `TPC1A`, `MGEN RES`), and Notes/Forex rows are updated and have no `#REF!` or `#N/A` errors.
- [ ] `1. Input` has the latest Coal Delivery Report date (`B3`) and BSP Forex rate (`C28`).
- [ ] `A. Chart Summary`, `B. Summary_LiqFuel`, `C. Summary_CoalFuel`, and `D. Summary_Fuel Cost` are calculated and saved in Excel (always press **Ctrl + S** in Excel before closing so cached formula values are stored).

---

## 2. Method A — Weekly Update via Browser Publisher Studio (Recommended)
*Use this method whenever you want to update data **and** review or edit headings, notes, Forex, or monthly values without using a terminal.*

### Step 1: Open Publisher Mode
- Open your live dashboard URL with **`?publisher=1`** added at the end:  
  `https://mikoylunas.github.io/EPS_Fuel-Price-Projection/?publisher=1`  
  *(Tip: Bookmark this URL. You can also click **Publisher Studio** in the bottom-right footer of the page.)*
- A dark **PUBLISHER MODE** bar will appear at the top. Click **Open Publisher Studio** (or **Edit Headings**).

### Step 2: Load the New Weekly Excel File
1. Click **Load New .xlsm** in the Publisher Studio bar (or drag and drop the `.xlsm` file anywhere onto the dashboard).
2. Check the **Data Health Bar** at the top of the modal:
   - Confirm a **green checkmark** appears.
   - Verify **Actuals thru**, **Est**, and **Fcst** months match your new workbook (e.g., `Actuals thru Nov '26 · Est: Dec '26 · Fcst: Mar '27`).

### Step 3: Adjust Dashboard Details & Headings (Optional)
Use the three editor tabs to make any last-minute adjustments—changes preview live immediately:
- **Tab 1 — `1. Headings, FX & Callout`:**
  - Edit the **Top Masthead Heading**, **"As of" Badge**, **Print_Sheet Full Report Title**, **Coal Delivery Report Date**, and **BSP Forex** (latest & previous).
  - Add an optional **Weekly Executive Callout Banner** to highlight key weekly takeaways for leadership.
  - Edit any **Dashboard Section Heading** (GenCo grid title/subtitle, chart titles, Accuracy Scorecard title, Print_Sheet eyebrow).
- **Tab 2 — `2. GenCo Names, Notes & Values`:**
  - Select any plant (`PEDC 1&2`, `PEDC 3`, `CEDC`, `TPC1A`, `MGEN RES / GESC`, `PPC`).
  - Edit its **Card Short Name** or **Full Plant Name**.
  - Override any of the latest 8 monthly **PhP/kWh values** or change a month's status (`Actual` / `Estimate` / `Forecast`).
  - Add, edit, or delete plant-specific **Notes & Commentary**.
- **Tab 3 — `3. Print_Sheet Notes & Forex`:**
  - Review, edit, add, or remove items under **Print_Sheet Notes & Forecast Assumptions** and **Assumptions on Forex**.

### Step 4: Preview & Download `latest.json`
1. Click **Done Previewing** to inspect both **Executive View** and **Print_Sheet Brief** with your new data and edits.
2. Re-open **Publisher Studio** → go to **Tab 4 (`4. Publish to GitHub`)** → click **Download `latest.json`**.

### Step 5: Publish Live on GitHub (3 Clicks)
1. Open your GitHub repository in your browser.
2. Navigate to the **`public/data/`** folder.
3. Click **Add file → Upload files** → drag your downloaded **`latest.json`** into the upload box → enter a short commit message (e.g., `Weekly update - Dec 4, 2026`) → click **Commit changes**.
4. Wait **1–2 minutes** for GitHub Actions to finish deploying (check the **Actions** tab for a green checkmark).
5. Open the live URL and press **`Ctrl + Shift + R`** to confirm viewers see the new data.

---

## 3. Method B — Local Drag-and-Drop Update (`Update-Dashboard.bat`)
*Use this method if you have the `eps-fuel-dashboard` folder on your Windows computer and want a 1-step local extraction and build.*

1. Open the `eps-fuel-dashboard` folder in Windows File Explorer.
2. **Drag and drop** your new weekly `.xlsm` file directly onto **`Update-Dashboard.bat`**.
3. The script automatically:
   - Extracts all sheets from the workbook,
   - Preserves any custom dashboard headings already saved in `src/data/defaultDataset.json`,
   - Writes updated **`public/data/latest.json`** and **`src/data/defaultDataset.json`**,
   - Runs `npm run build` to verify the build succeeds cleanly.
4. Once you see **`SUCCESS!`**, upload **`public/data/latest.json`** to `public/data/` on GitHub (or commit & push via Git).

---

## 4. One-Time GitHub Repository Setup (When Creating a New Repo)
If you upload this project to a brand-new GitHub repository:
1. Upload all project folders/files **except `node_modules/`** (do not upload `node_modules`).
2. Ensure **`.github/workflows/deploy.yml`** is present (and delete any old `static.yml` if one exists).
3. In GitHub, go to **Settings → Pages**:
   - Under **Build and deployment → Source**, select **GitHub Actions**.
4. Go to the **Actions** tab and wait for **Build and Deploy EPS Fuel Dashboard to GitHub Pages** to turn green (~1–2 minutes). Your live URL will appear right inside the deploy step.

---

## 5. Data Privacy & Security Guideline
- **Public GitHub Repositories:** Anyone with the link can download files stored in a public repo. **Never upload raw `_Internal.xlsm` files** to a public repository if they contain confidential supplier pricing or internal sheets—upload only the summarized **`public/data/latest.json`**.
- **Private Deployment:** If the summarized dashboard itself should be restricted, set the repository to **Private** and deploy via a host that supports private repositories (such as Cloudflare Pages or Vercel with access protection).

---

## 6. Quick Troubleshooting Guide

| Issue | Likely Cause | Fix |
|---|---|---|
| **Live GitHub page is blank white** | `vite.config.ts` `base` path doesn't match repo name, or GitHub Pages is serving raw source files instead of `dist/`. | Confirm `vite.config.ts` has `base: './'`, confirm `.github/workflows/deploy.yml` exists (remove `static.yml`), and set **Settings → Pages → Source** to **GitHub Actions**. |
| **Viewers still see last week's numbers** | Browser cache or GitHub Actions is still running. | Check the GitHub **Actions** tab for a green checkmark, then ask viewers to hard-refresh (`Ctrl + Shift + R`). |
| **Excel upload shows missing values or `#REF!`** | Workbook wasn't saved after recalculating formulas in Excel, or a sheet was renamed. | Open the `.xlsm` in Excel, verify no `#REF!` errors exist, press **Ctrl + S**, and re-upload. |
| **Wrong month marked as Actual / Estimate** | Status row (`Actual` / `Estimate` / `Forecast`) on `Print_Sheet` wasn't updated before saving. | Update the status row in Excel, or override the month's status directly in **Publisher Studio → Tab 2**. |
| **Need to undo local preview edits** | Local edits were made in Publisher Studio before downloading. | Click the **Reset** button in the top-right header to revert to the last published dataset. |
