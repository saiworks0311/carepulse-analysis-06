# Automated Patient Sentiment Analytical Report

**Period:** 2026-01-02 to 2026-12-27  
**Generated:** 2026-12-24  
**Dataset Note:** Synthetic Benchmark Dataset (Kaggle healthcare review schema compatible). Generated for analytics pipeline demonstration — not real patient medical records.

> Scope Notice: This report analyzes operational service-experience feedback only. It does not perform medical diagnosis or clinical decision-making.

## 1. Executive Summary

**Headline Metrics:** 153 cleaned reviews · 3.38/5 avg rating · 54.9% Positive · 10.5% Neutral · 34.6% Negative

Across 153 validated patient experience reviews (2026-01-02 to 2026-12-27), overall sentiment is predominantly positive with a net satisfaction index of +20.3 points and an average numerical rating of 3.38 out of 5. Strongest positive momentum is recorded in Pediatrics (73.3% positive), while Emergency exhibits the highest share of negative feedback (50% negative). The top operational bottleneck is Appointment Management, driven primarily by recurring service-delivery delays and communication gaps.

## 2. Major Positive Themes
- Doctor Behaviour (45 positive mentions, mean score +0.27).
- Appointment Management (35 positive mentions, mean score +0.04).
- Staff Responsiveness (35 positive mentions, mean score +0.24).
- Recurring praise terms: follow-up, family, specialist, ref, appointment, organized.

## 3. Major Negative Themes
- Appointment Management — 27 negative reviews (37% negative rate); key drivers: appointment, needs, another, ref.
- Waiting Time — 21 negative reviews (46.7% negative rate); key drivers: feeling, exhausted, unheard, waited.
- Infrastructure — 19 negative reviews (39.6% negative rate); key drivers: facility, ref, needs, plan.

## 4. Department-Level Observations
- Orthopedics: 31 reviews, 54.8% positive / 32.3% negative (avg rating 3.52/5).
- Cardiology: 29 reviews, 48.3% positive / 41.4% negative (avg rating 3.07/5).
- Outpatient Clinic: 29 reviews, 58.6% positive / 27.6% negative (avg rating 3.21/5).
- Emergency: 22 reviews, 50% positive / 50% negative (avg rating 2.82/5).
- Oncology: 19 reviews, 52.6% positive / 21.1% negative (avg rating 3.95/5).

## 5. Emerging Complaints & Trend Signals
- Negative sentiment declined by 2.0 percentage points over the latest 3 months (31.6% vs 33.7% earlier baseline).
- Appointment Management: 27 negative reviews (37% negative rate), heavily concentrated in Cardiology, Orthopedics, Pediatrics.
- Waiting Time: 21 negative reviews (46.7% negative rate), heavily concentrated in Orthopedics, Oncology, Emergency.

## 6. Top 5 Operational Issues (Frequency × Negative Rate)
1. **Appointment Management** — Severity Index 10 (27 negative / 73 mentions, 37% negative). Affected: Cardiology, Orthopedics, Pediatrics.
2. **Waiting Time** — Severity Index 9.8 (21 negative / 45 mentions, 46.7% negative). Affected: Orthopedics, Oncology, Emergency.
3. **Infrastructure** — Severity Index 7.5 (19 negative / 48 mentions, 39.6% negative). Affected: Outpatient Clinic, Orthopedics, Emergency.
4. **Staff Responsiveness** — Severity Index 6.2 (19 negative / 58 mentions, 32.8% negative). Affected: Cardiology, Orthopedics, Emergency.
5. **Nursing Services** — Severity Index 6 (17 negative / 48 mentions, 35.4% negative). Affected: Orthopedics, Oncology, Emergency.

## 7. Actionable Operational Recommendations
- **[High] Appointment Management:** Upgrade self-service online rescheduling, automate 48-hour cancellation waitlist backfill, and add redundant IVR callback support. *Expected impact:* Lowers dropped bookings and prevents multi-week rebooking delays.
- **[High] Waiting Time:** Introduce real-time queue wait-time displays and automated SMS delay notifications at Emergency and outpatient intake desks. *Expected impact:* Reduces patient anxiety-driven complaints during peak surges and improves perceived transparency.
- **[Medium] Infrastructure:** Prioritize preventive maintenance on elevators, HVAC zones, and parking-garage lighting alongside clearer bilingual hallway signage. *Expected impact:* Removes recurring environmental friction in high-traffic outpatient wings.
- **[Medium] Staff Responsiveness:** Standardize front-desk 20-minute update cadences during delays and route portal messages through SLA-tracked triage queues. *Expected impact:* Eliminates unacknowledged patient inquiries and reduces front-desk friction.
- **[Ongoing] Nursing Services:** Rebalance nurse-to-patient ratios across shift-change windows and add proactive hourly rounding for pain management and discharge prep. *Expected impact:* Shortens call-button response latency and improves inpatient recovery satisfaction.

---
*Methodology: Deterministic VADER-inspired lexicon sentiment model with negation and intensifier adjustments. Confidence probabilities are intentionally reported as NULL where uncalibrated.*