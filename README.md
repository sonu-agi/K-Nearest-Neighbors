# Visualized KNN Manipulator

**Live Playground:** https://sonu-agi.github.io/K-Nearest-Neighbors/

An interactive, beginner-friendly **K-Nearest Neighbors (KNN)** playground built with HTML5 Canvas, CSS, and vanilla JavaScript — turning the classic RPG **Mage (`🧙`) vs. Warrior (`⚔️`) vs. Archer (`🏹`)** dataset into a live visual explorer.

## What You Can Manipulate
- **Live Query Inspector:** Hover or click to pin a mystery character (`?`) and watch KNN measure distances, draw the **K-neighbor boundary** (circle for Euclidean, diamond for Manhattan), rank the closest `K` neighbors (`#1`–`#K`), and tally the vote bars in real time.
- **Interactive Canvas:** Switch to **+ Add / Drag Points** to drop new Mages, Warriors, or Archers, **drag existing characters** around the plot, or right-click / use **Erase Point** to remove outliers.
- **Decision Boundary Map:** Toggle the live shaded background regions to see how increasing `K` from `1` to `15` smooths jagged overfitting islands into clean decision boundaries.
- **Presets:**
  - **RPG Arena** — classic 2-class clusters
  - **Outlier Trap** — demonstrates why `K = 1` falls for a lone outlier while `K = 3+` ignores it
  - **3-Class Party** — multi-class voting (`🧙` vs `⚔️` vs `🏹`)
  - **Mixed Clusters** — interleaved boundaries for testing weighted vs. uniform voting
- **Hyperparameters:** Tune `K` (`1–15`), switch **Euclidean ($L_2$)** vs. **Manhattan ($L_1$)** distance, and toggle **Uniform** vs. **Distance-Weighted (`1 / d`)** voting.

## Run Locally
Open `index.html` directly in a browser, or serve the folder locally:
```bash
python -m http.server 8080
```
Then visit `http://localhost:8080`.
