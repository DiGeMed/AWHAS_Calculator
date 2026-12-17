# AWHAS Calculator — Age Weighted Health Assessment Score

Static web application implementing the **AWHAS** multivariable logistic regression equation for estimating diabetes probability from demographic and anthropometric measurements, derived in 675,147 adults aged 18–54 years from India's National Family Health Survey-5 (NFHS-5, 2019–21), alongside nine standard anthropometric indices compared against their sex-specific NFHS-5 Youden-optimal cut-offs.

All calculations run locally in the browser with zero backend dependencies, cookies, or data storage.

## Model Equation

```text
AWHAS = -5.8183 + 0.0186 * Weight - 0.0229 * Height + 0.0296 * Waist + 0.0700 * Age - 0.2580 * Sex
p     = 1 / (1 + exp(-AWHAS))
```

- **Units:** `Weight` in kg; `Height` and `Waist` in cm; `Age` in years; `Sex`: Female = `1`, Male = `0`.
- **Secondary indices compared:** `WC`, `AVI`, `WHtR`, `BRI`, `BMI`, `BAI`, `CI`, `WHR`, and `ABSI`.

## Deploying on GitHub Pages

1. Create a public repository under [DiGeMed](https://github.com/DiGeMed) (either `digemed.github.io` for the main lab site at `https://digemed.github.io/`, or a project repository such as `awhas-calculator` for `https://digemed.github.io/awhas-calculator/`).
2. Upload `index.html`, `styles.css`, `app.js`, `.nojekyll`, and `README.md` to the root of the `main` branch.
3. In the repository, navigate to **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**, select branch **`main`** and folder **`/ (root)`**, and click **Save**.

## Disclaimer

For research and educational use only. This population-level statistical estimate is not a medical diagnosis, screening result, or clinical advice, and does not replace a blood glucose or HbA1c test.
