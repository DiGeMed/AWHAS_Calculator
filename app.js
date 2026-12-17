/**
 * AWHAS Calculator (Age Weighted Health Assessment Score)
 * Client-side computation of the NFHS-5 multivariable logistic regression equation
 * and nine individual anthropometric indices against sex-specific NFHS-5 Youden cut-offs.
 * Nothing entered here leaves the browser or is stored.
 */
(function () {
  "use strict";

  // Published equation coefficients (manuscript, section 3.4)
  const AWHAS = {
    intercept: -5.8183,
    weight: 0.0186,
    height: -0.0229,
    waist: 0.0296,
    age: 0.0700,
    female: -0.2580,
  };

  const DEV_AGE = [18, 54];

  const DEFAULT_INPUTS = {
    weight: 65.0,
    height: 165.0,
    waist: 82.0,
    hip: 95.0,
    age: 35,
    sex: "Male",
  };

  const FIELD_RULES = {
    weight: { min: 25.0, max: 200.0, step: 0.5, decimals: 1, unit: "kg", integer: false },
    height: { min: 120.0, max: 210.0, step: 0.5, decimals: 1, unit: "cm", integer: false },
    waist: { min: 40.0, max: 170.0, step: 0.5, decimals: 1, unit: "cm", integer: false },
    hip: { min: 50.0, max: 180.0, step: 0.5, decimals: 1, unit: "cm", integer: false },
    age: { min: 18, max: 100, step: 1, decimals: 0, unit: "years", integer: true },
  };

  // Nine anthropometric indices (manuscript section 2.3), ordered by NFHS-5 AUC
  const INDEX_INFO = [
    { key: "WC", label: "Waist circumference, cm", decimals: 1, men: [86.5, 0.686], women: [83.0, 0.683], nonNeg: false },
    { key: "AVI", label: "Abdominal volume index", decimals: 2, men: [14.40, 0.686], women: [13.78, 0.683], nonNeg: false },
    { key: "WHtR", label: "Waist-to-height ratio", decimals: 3, men: [0.528, 0.687], women: [0.555, 0.685], nonNeg: false },
    { key: "BRI", label: "Body roundness index", decimals: 2, men: [3.89, 0.687], women: [4.45, 0.685], nonNeg: true },
    { key: "BMI", label: "Body mass index, kg/m\u00B2", decimals: 2, men: [23.46, 0.656], women: [23.93, 0.678], nonNeg: false },
    { key: "BAI", label: "Body adiposity index", decimals: 2, men: [26.16, 0.616], women: [32.34, 0.659], nonNeg: true },
    { key: "CI", label: "Conicity index", decimals: 3, men: [1.272, 0.650], women: [1.252, 0.622], nonNeg: false },
    { key: "WHR", label: "Waist-to-hip ratio", decimals: 3, men: [0.933, 0.656], women: [0.882, 0.608], nonNeg: false },
    { key: "ABSI", label: "A body shape index", decimals: 4, men: [0.0821, 0.608], women: [0.0802, 0.566], nonNeg: false },
  ];

  // Percentiles 0, 2, ..., 100 of AWHAS predicted probability (%) in NFHS-5 (n = 675,147), by sex
  const PCT_MEN = [
    0.20, 0.47, 0.54, 0.61, 0.66, 0.72, 0.78, 0.85, 0.91, 0.97, 1.04, 1.11, 1.19, 1.26, 1.34, 1.42, 1.52, 1.61,
    1.70, 1.80, 1.91, 2.02, 2.14, 2.26, 2.39, 2.52, 2.67, 2.83, 2.99, 3.17, 3.35, 3.55, 3.75, 3.98, 4.21, 4.45,
    4.72, 5.01, 5.32, 5.64, 5.99, 6.40, 6.88, 7.36, 7.95, 8.68, 9.56, 10.65, 12.23, 14.98, 62.40,
  ];

  const PCT_WOMEN = [
    0.08, 0.36, 0.41, 0.46, 0.50, 0.54, 0.58, 0.62, 0.66, 0.70, 0.74, 0.79, 0.84, 0.89, 0.94, 0.99, 1.05, 1.11,
    1.17, 1.24, 1.31, 1.38, 1.46, 1.55, 1.63, 1.72, 1.82, 1.92, 2.03, 2.14, 2.26, 2.39, 2.52, 2.66, 2.81, 2.97,
    3.15, 3.33, 3.53, 3.75, 4.00, 4.27, 4.56, 4.90, 5.29, 5.75, 6.34, 7.11, 8.26, 10.37, 72.17,
  ];

  const PREVALENCE = { men: 3.82, women: 2.59 };
  const CUTOFF = 3.0;
  const ABOVE_CUTOFF = { men: 43.9, women: 29.7 };
  const TEST_AUC = { men: 0.753, women: 0.738 };

  function logistic(x) {
    if (x < -500) return 0.0;
    if (x > 500) return 1.0;
    return 1.0 / (1.0 + Math.exp(-x));
  }

  function awhasScore(age, female, weight, height, waist) {
    return (
      AWHAS.intercept +
      AWHAS.weight * weight +
      AWHAS.height * height +
      AWHAS.waist * waist +
      AWHAS.age * age +
      AWHAS.female * (female ? 1 : 0)
    );
  }

  function computePercentile(p, female) {
    const q = female ? PCT_WOMEN : PCT_MEN;
    if (p <= q[0]) return 0.0;
    if (p >= q[q.length - 1]) return 100.0;
    let i = 1;
    while (i < q.length && q[i] < p) {
      i += 1;
    }
    return 2 * (i - 1) + (2 * (p - q[i - 1])) / (q[i] - q[i - 1]);
  }

  function formatProb(p) {
    if (p < 0.05) return "<0.1";
    if (p > 99.95) return ">99.9";
    if (p < 1.0 || (p >= CUTOFF - 0.05 && p < CUTOFF + 0.05)) {
      return p.toFixed(2);
    }
    return p.toFixed(1);
  }

  function formatPercentileText(pct) {
    if (pct >= 99.5) return "<strong>more than 99%</strong>";
    if (pct < 0.5) return "<strong>fewer than 1%</strong>";
    return "about <strong>" + Math.round(pct) + "%</strong>";
  }

  function computeIndices(weight, height, waist, hip) {
    const hM = height / 100.0;
    const wcM = waist / 100.0;
    const bmi = weight / (hM * hM);
    const radicand = 1.0 - Math.pow(waist / (2.0 * Math.PI), 2) / Math.pow(0.5 * height, 2);
    const bri = radicand >= 0 ? 364.2 - 365.5 * Math.sqrt(radicand) : NaN;
    return {
      WC: waist,
      AVI: (2.0 * waist * waist + 0.7 * Math.pow(waist - hip, 2)) / 1000.0,
      WHtR: waist / height,
      BRI: bri,
      BMI: bmi,
      BAI: hip / Math.pow(hM, 1.5) - 18.0,
      CI: wcM / (0.109 * Math.sqrt(weight / hM)),
      WHR: waist / hip,
      ABSI: wcM / (Math.pow(bmi, 2.0 / 3.0) * Math.sqrt(hM)),
    };
  }

  function plausibilityWarnings(vals) {
    const flags = [];
    if (vals.BMI < 12.0 || vals.BMI > 70.0) {
      flags.push(
        "BMI (" + vals.BMI.toFixed(1) + " kg/m\u00B2) is outside the typical physiological range (12\u201370 kg/m\u00B2)."
      );
    }
    if (vals.WHtR < 0.28 || vals.WHtR > 1.05) {
      flags.push(
        "Waist-to-height ratio (" + vals.WHtR.toFixed(2) + ") is outside typical anatomical proportions (0.28\u20131.05)."
      );
    }
    if (vals.WHR < 0.50 || vals.WHR > 1.60) {
      flags.push(
        "Waist-to-hip ratio (" + vals.WHR.toFixed(2) + ") is unusual (typical range 0.50\u20131.60); verify waist and hip values."
      );
    }
    return flags;
  }

  // Build 100-dot grid once
  const dotsContainer = document.getElementById("dots-grid");
  const dotNodes = [];
  for (let i = 0; i < 100; i += 1) {
    const span = document.createElement("span");
    span.className = "dot";
    dotsContainer.appendChild(span);
    dotNodes.push(span);
  }

  const inputs = {
    weight: document.getElementById("input-weight"),
    height: document.getElementById("input-height"),
    waist: document.getElementById("input-waist"),
    hip: document.getElementById("input-hip"),
    age: document.getElementById("input-age"),
    sex: document.getElementById("input-sex"),
  };

  const dom = {
    probReadout: document.getElementById("prob-readout"),
    evalSummary: document.getElementById("eval-summary"),
    logOddsVal: document.getElementById("log-odds-val"),
    sexCodeVal: document.getElementById("sex-code-val"),
    warnInvalid: document.getElementById("warn-invalid"),
    warnAge: document.getElementById("warn-age"),
    warnAnat: document.getElementById("warn-anat"),
    leadSentence: document.getElementById("lead-sentence"),
    positionCap: document.getElementById("position-cap"),
    pctBarMark: document.getElementById("pct-bar-mark"),
    pctSentence: document.getElementById("pct-sentence"),
    avgSentence: document.getElementById("avg-sentence"),
    cutoffSentence: document.getElementById("cutoff-sentence"),
    cutoffColHeader: document.getElementById("cutoff-col-header"),
    indicesTbody: document.getElementById("indices-tbody"),
    indicesFootnote: document.getElementById("indices-footnote"),
    resetBtn: document.getElementById("btn-reset"),
  };

  function validateField(name) {
    const rule = FIELD_RULES[name];
    const el = inputs[name];
    const wrapper = document.getElementById("wrap-" + name);
    const errEl = document.getElementById("err-" + name);
    const raw = el.value.trim();

    if (raw === "" || Number.isNaN(Number(raw))) {
      wrapper.classList.add("is-invalid");
      errEl.textContent = "Enter a number between " + rule.min + " and " + rule.max + " " + rule.unit + ".";
      errEl.classList.add("visible");
      return null;
    }

    const num = Number(raw);
    if (num < rule.min || num > rule.max) {
      wrapper.classList.add("is-invalid");
      errEl.textContent = "Allowed range: " + rule.min + "\u2013" + rule.max + " " + rule.unit + ".";
      errEl.classList.add("visible");
      return null;
    }

    if (rule.integer && !Number.isInteger(num)) {
      wrapper.classList.add("is-invalid");
      errEl.textContent = "Enter a whole number of years (" + rule.min + "\u2013" + rule.max + ").";
      errEl.classList.add("visible");
      return null;
    }

    wrapper.classList.remove("is-invalid");
    errEl.textContent = "";
    errEl.classList.remove("visible");
    return num;
  }

  function render() {
    const weight = validateField("weight");
    const height = validateField("height");
    const waist = validateField("waist");
    const hip = validateField("hip");
    const age = validateField("age");
    const sex = inputs.sex.value;
    const female = sex === "Female";
    const grp = female ? "women" : "men";

    if (weight === null || height === null || waist === null || hip === null || age === null) {
      dom.probReadout.className = "big is-paused";
      dom.probReadout.textContent = "\u2014";
      dom.evalSummary.textContent = "Waiting for valid inputs within the indicated measurement ranges.";
      dom.logOddsVal.textContent = "\u2014";
      dom.sexCodeVal.textContent = female ? "F = 1" : "M = 0";
      dom.warnInvalid.classList.remove("is-hidden");
      dom.warnAge.classList.add("is-hidden");
      dom.warnAnat.classList.add("is-hidden");
      return;
    }

    dom.warnInvalid.classList.add("is-hidden");

    const lp = awhasScore(age, female, weight, height, waist);
    const p = 100.0 * logistic(lp);
    const pDisp = formatProb(p);
    const vals = computeIndices(weight, height, waist, hip);
    const anatFlags = plausibilityWarnings(vals);

    // Primary readout card
    dom.probReadout.className = "big";
    dom.probReadout.innerHTML = pDisp + "<small>%</small>";
    dom.evalSummary.textContent =
      "Evaluated for: " +
      sex +
      " \u00B7 " +
      age +
      " yrs \u00B7 " +
      weight.toFixed(1) +
      " kg \u00B7 " +
      height.toFixed(1) +
      " cm \u00B7 Waist " +
      waist.toFixed(1) +
      " cm";
    dom.logOddsVal.textContent = lp.toFixed(3);
    dom.sexCodeVal.textContent = female ? "F = 1" : "M = 0";

    if (age < DEV_AGE[0] || age > DEV_AGE[1]) {
      dom.warnAge.textContent =
        "Developed in adults aged " +
        DEV_AGE[0] +
        "\u2013" +
        DEV_AGE[1] +
        " years. In an older Indian cohort (LASI) the age term overestimated risk, so estimates above " +
        DEV_AGE[1] +
        " years are not reliable.";
      dom.warnAge.classList.remove("is-hidden");
    } else {
      dom.warnAge.classList.add("is-hidden");
    }

    if (anatFlags.length > 0) {
      dom.warnAnat.innerHTML =
        "<strong>Unusual measurement combination:</strong> " +
        anatFlags.join(" ") +
        " Secondary shape indices may not be interpretable at extreme body proportions.";
      dom.warnAnat.classList.remove("is-hidden");
    } else {
      dom.warnAnat.classList.add("is-hidden");
    }

    // How to read this estimate
    const nDots = Math.min(100, Math.max(0, Math.round(p)));
    for (let i = 0; i < 100; i += 1) {
      if (i < nDots) {
        dotNodes[i].classList.add("on");
      } else {
        dotNodes[i].classList.remove("on");
      }
    }

    let freqClause;
    if (p < 0.5) {
      freqClause = "<strong>fewer than 1</strong> had diabetes and <strong>more than 99</strong> did not";
    } else if (p >= 99.5) {
      freqClause = "<strong>more than 99</strong> had diabetes and <strong>fewer than 1</strong> did not";
    } else {
      freqClause =
        "about <strong>" + nDots + "</strong> had diabetes and about <strong>" + (100 - nDots) + "</strong> did not";
    }

    if (age >= DEV_AGE[0] && age <= DEV_AGE[1]) {
      dom.leadSentence.innerHTML =
        "<strong>" +
        pDisp +
        "%</strong> means that, among 100 " +
        grp +
        " aged " +
        DEV_AGE[0] +
        "\u2013" +
        DEV_AGE[1] +
        " in NFHS-5 with these measurements, " +
        freqClause +
        ".";
    } else {
      dom.leadSentence.innerHTML =
        "<strong>" +
        pDisp +
        "%</strong> is an age-extrapolated model estimate (NFHS-5 covered ages " +
        DEV_AGE[0] +
        "\u2013" +
        DEV_AGE[1] +
        "): if the model held at age " +
        age +
        ", among 100 " +
        grp +
        " with these measurements, " +
        freqClause +
        ".";
    }

    const pct = computePercentile(p, female);
    const barPct = Math.min(100.0, Math.max(0.0, pct));
    dom.positionCap.textContent = "Position among NFHS-5 " + grp;
    dom.pctBarMark.style.left = barPct.toFixed(1) + "%";
    dom.pctSentence.innerHTML =
      "Higher than " + formatPercentileText(pct) + " of " + grp + " aged 18\u201354 in NFHS-5.";

    const ratio = p / PREVALENCE[grp];
    const ratioDisp = ratio < 0.05 ? "<0.1" : ratio.toFixed(1);
    dom.avgSentence.innerHTML =
      "The average for " +
      grp +
      " in NFHS-5 was " +
      PREVALENCE[grp].toFixed(1) +
      "%, so this estimate is about <strong>" +
      ratioDisp +
      " times</strong> the average.";

    const aboveCutoff = p >= CUTOFF;
    dom.cutoffSentence.innerHTML =
      "The study threshold is " +
      CUTOFF.toFixed(1) +
      "% (the Youden-optimal cut-off). This estimate is <strong>" +
      (aboveCutoff ? "at or above" : "below") +
      "</strong> it; " +
      Math.round(ABOVE_CUTOFF[grp]) +
      "% of NFHS-5 " +
      grp +
      " were at or above it.";

    // Individual anthropometric indices table
    dom.cutoffColHeader.textContent = "NFHS-5 cut-off (" + grp + ")";
    let rowsHtml = "";
    let hasDomainNa = false;

    for (let k = 0; k < INDEX_INFO.length; k += 1) {
      const info = INDEX_INFO[k];
      const ref = female ? info.women : info.men;
      const cut = ref[0];
      const auc = ref[1];
      const val = vals[info.key];

      let valStr;
      let pillHtml;
      if (Number.isNaN(val) || (info.nonNeg && val < 0.0)) {
        hasDomainNa = true;
        valStr = "N/A*";
        pillHtml = '<span class="pill off">out of range</span>';
      } else {
        const isAbove = val >= cut;
        valStr = val.toFixed(info.decimals);
        pillHtml =
          '<span class="pill ' + (isAbove ? "on" : "off") + '">' + (isAbove ? "at or above" : "below") + "</span>";
      }

      rowsHtml +=
        "<tr>" +
        "<td><strong>" +
        info.key +
        '</strong><span class="lab">' +
        info.label +
        "</span></td>" +
        '<td class="num">' +
        valStr +
        "</td>" +
        '<td class="num">' +
        cut.toFixed(info.decimals) +
        "</td>" +
        "<td>" +
        pillHtml +
        "</td>" +
        '<td class="num">' +
        auc.toFixed(3) +
        "</td>" +
        "</tr>";
    }

    dom.indicesTbody.innerHTML = rowsHtml;

    const domainNote = hasDomainNa
      ? " *N/A indicates a non-physical negative value outside the geometric/empirical domain of BRI or BAI."
      : "";
    dom.indicesFootnote.textContent =
      "Cut-offs maximise the Youden index for diabetes in NFHS-5 adults aged 18\u201354 years and are statistical " +
      "reference values from this study, not clinical thresholds. AUC shows how well each index alone separated " +
      "people with and without diabetes; AWHAS reached " +
      TEST_AUC[grp].toFixed(3) +
      " in " +
      grp +
      " in the held-out test set." +
      domainNote;
  }

  function stepField(name, deltaSign) {
    const rule = FIELD_RULES[name];
    const el = inputs[name];
    let current = Number(el.value);
    if (el.value.trim() === "" || Number.isNaN(current)) {
      current = DEFAULT_INPUTS[name];
    }
    let next = current + deltaSign * rule.step;
    next = Math.min(rule.max, Math.max(rule.min, next));
    el.value = rule.integer ? String(Math.round(next)) : next.toFixed(rule.decimals);
    render();
  }

  function applyDefaults() {
    inputs.weight.value = DEFAULT_INPUTS.weight.toFixed(1);
    inputs.height.value = DEFAULT_INPUTS.height.toFixed(1);
    inputs.waist.value = DEFAULT_INPUTS.waist.toFixed(1);
    inputs.hip.value = DEFAULT_INPUTS.hip.toFixed(1);
    inputs.age.value = String(DEFAULT_INPUTS.age);
    inputs.sex.value = DEFAULT_INPUTS.sex;
    render();
  }

  // Attach listeners
  Object.keys(FIELD_RULES).forEach(function (name) {
    inputs[name].addEventListener("input", render);
    inputs[name].addEventListener("blur", function () {
      const val = validateField(name);
      if (val !== null) {
        const rule = FIELD_RULES[name];
        inputs[name].value = rule.integer ? String(Math.round(val)) : val.toFixed(rule.decimals);
      }
    });
  });

  inputs.sex.addEventListener("change", render);

  document.querySelectorAll("[data-step-target]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const target = btn.getAttribute("data-step-target");
      const dir = Number(btn.getAttribute("data-step-dir"));
      stepField(target, dir);
    });
  });

  dom.resetBtn.addEventListener("click", applyDefaults);

  applyDefaults();
})();
