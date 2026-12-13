# Weekly Data Updates

You can update the live dashboard in either of two ways:

1. **Publisher Studio (Recommended for adjusting details & notes):**
   - Open your live dashboard with `?publisher=1` at the end of the URL (e.g., `https://mikoylunas.github.io/EPS_Fuel-Price-Projection/?publisher=1`).
   - Drag and drop your weekly `.xlsm` file, adjust any titles, Forex rates, GenCo notes, or values, and click **Download `latest.json`**.
   - Upload `latest.json` into `public/data/latest.json` on GitHub and commit.

2. **Direct Excel Upload (Zero adjustments):**
   - Upload your weekly workbook here as `data/latest.xlsm` and commit.
   - GitHub Actions will automatically extract it and rebuild the live site.
   - *(Note: only upload raw `.xlsm` files to a **private** repository or if the workbook is safe to share publicly.)*
