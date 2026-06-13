import React, { useMemo, useState } from "react";
import DashboardNavbar from "../../../components/layout/DashboardNavbar";
import Navbar from "../../../components/layout/Navbar";
import { useAuth } from "@clerk/clerk-react";
import { states, calculateTaxes } from "../../../utils/salaryCalculator";
import type { TaxForm, TaxResult } from "../../../utils/salaryCalculator";

/* ── Helpers ─────────────────────────────────────────────────────────────── */
const money = (n: number) =>
  Number(n).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/* ── Scoped Styles (injected once) ───────────────────────────────────────── */
const CALC_STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

.salary-calc{font-family:'Plus Jakarta Sans',sans-serif;background:#f3f1e4;color:#0b1a4a;font-size:14px;text-align:left;min-height:calc(100vh - 72px);padding:32px 40px}
.salary-calc .sc-page{max-width:1200px;margin:0 auto;padding:10px 0}
.salary-calc .sc-title{font-size:42px;font-weight:700;margin:0 0 4px;color:#0b1a4a;letter-spacing:-.02em}
.salary-calc .sc-subtitle{line-height:1.6;margin:0 0 24px;color:#667085;font-size:15px}
.salary-calc .sc-grid{display:grid;grid-template-columns:440px 1fr;gap:24px;width:100%}
.salary-calc .sc-card{background:#fff;border-radius:18px;padding:28px;box-shadow:0 1px 3px rgba(0,0,0,.04)}
.salary-calc .sc-field{margin-bottom:14px}
.salary-calc .sc-field label{display:block;font-weight:600;margin-bottom:6px;font-size:13px;color:#344054}
.salary-calc .sc-field input,.salary-calc .sc-field select{width:100%;padding:10px 12px;border:1px solid #d0d5dd;border-radius:8px;font-size:14px;box-sizing:border-box;background:#fff;color:#101828;transition:border-color .2s,box-shadow .2s;outline:none;font-family:inherit}
.salary-calc .sc-field input:focus,.salary-calc .sc-field select:focus{border-color:#10B981;box-shadow:0 0 0 3px rgba(16,185,129,.12)}
.salary-calc .sc-compare{margin-top:20px;display:flex;flex-direction:column;gap:16px}
.salary-calc .sc-col{padding:16px;background:#f9fafb;border-radius:12px;border:1px solid #e5e7eb}
.salary-calc .sc-col h3{font-size:16px;font-weight:700;margin:0 0 12px;color:#0b1a4a}
.salary-calc .sc-col p{margin:6px 0;font-size:13px;color:#475467;line-height:1.5}
.salary-calc .sc-col ul{list-style:none;padding:0;margin:8px 0 0}
.salary-calc .sc-col ul li{margin-bottom:6px;font-size:13px;color:#475467}
.salary-calc .sc-highlight span{background:#ecfdf5;color:#059669;font-weight:600;padding:4px 10px;border-radius:6px;font-size:14px}
.salary-calc .sc-checkbox label{display:flex;align-items:center;gap:10px;font-weight:600;font-size:13px;color:#344054;cursor:pointer;margin-top:8px}
.salary-calc .sc-checkbox input[type=checkbox]{width:auto;accent-color:#10B981}
.salary-calc .sc-keep,.salary-calc .sc-gross{background:#ecfdf5;color:#059669;padding:3px 8px;border-radius:6px;font-size:13px;font-weight:700}
.salary-calc .sc-tax{background:#059669;color:#fff;font-size:12px;padding:3px 8px;border-radius:6px;font-weight:700}
.salary-calc .sc-results-title{font-size:20px;font-weight:700;margin:0 0 16px;color:#0b1a4a}
.salary-calc .sc-results-note{font-size:13px;color:#667085;margin:12px 0 0;line-height:1.5}
.salary-calc .sc-expand{animation:scFade .35s ease}
@keyframes scFade{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}
@media(max-width:900px){.salary-calc .sc-grid{grid-template-columns:1fr}.salary-calc{padding:20px 16px}}
@media(max-width:768px){.salary-calc .sc-title{font-size:26px;text-align:center}.salary-calc .sc-subtitle{text-align:center;font-size:14px}}
`;

/* ── Comparison Column ───────────────────────────────────────────────────── */
const ComparisonColumn: React.FC<{
  title: string;
  gross: number;
  net: number;
  tax1: number;
  tax1Label: string;
  tax2: number;
  tax2Label: string;
  tax3: number;
  tax3Label: string;
}> = (p) => (
  <div className="sc-col">
    <h3>{p.title}</h3>
    <p>
      You'll keep: <span className="sc-keep">${money(p.net)}</span>
    </p>
    <p>
      (out of your <span className="sc-gross">${money(p.gross)}</span> gross
      income)
    </p>
    <p>You'll pay:</p>
    <ul>
      <li>
        <span className="sc-tax">${money(p.tax1)}</span> {p.tax1Label}
      </li>
      <li>
        <span className="sc-tax">${money(p.tax2)}</span> {p.tax2Label}
      </li>
      <li>
        <span className="sc-tax">${money(p.tax3)}</span> {p.tax3Label}
      </li>
    </ul>
  </div>
);

/* ── Results Panel ───────────────────────────────────────────────────────── */
const ResultsPanel: React.FC<{ data: TaxResult }> = ({ data }) => {
  const diff = (data.net1099 - data.netW2).toFixed(2);
  return (
    <div className="sc-card">
      <h2 className="sc-results-title">Your results</h2>
      <p className="sc-highlight">
        You'll take home <span>${diff}</span> more doing{" "}
        <span>Full-time work</span>.
      </p>
      <p className="sc-results-note">
        See how your results change if you adjust your Full-time hourly rate or
        work schedule.
      </p>
      <div className="sc-compare">
        <ComparisonColumn
          title="Contract"
          gross={data.grossW2}
          net={data.netW2}
          tax1={data.payrollTax}
          tax1Label="payroll taxes"
          tax2={data.federalW2}
          tax2Label="federal income taxes"
          tax3={data.stateW2}
          tax3Label="state income taxes"
        />
        <ComparisonColumn
          title="Full-time"
          gross={data.gross1099}
          net={data.net1099}
          tax1={data.selfEmploymentTax}
          tax1Label="self-employment tax"
          tax2={data.federal1099}
          tax2Label="federal income taxes"
          tax3={data.state1099}
          tax3Label="state income taxes"
        />
      </div>
    </div>
  );
};

/* ── Main Page Component ─────────────────────────────────────────────────── */
const SalaryCalculatorPage: React.FC = () => {
  const { isSignedIn } = useAuth();
  const [form, setForm] = useState<TaxForm>({
    state: "Texas",
    filingStatus: "Single",
    spouseW2: 40000,
    spouse1099: 4000,
    annualW2: 50000,
    hourly1099: 30,
    hoursPerDay: 8,
    daysPerWeek: 5,
    vacationDays: 25,
    hasExtraW2: false,
  });

  const update = <K extends keyof TaxForm>(key: K, value: TaxForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const result = useMemo(() => calculateTaxes(form), [form]);

  return (
    <div className="min-h-screen bg-panda-beige font-sans">
      {isSignedIn ? <DashboardNavbar /> : <Navbar />}
      <style>{CALC_STYLES}</style>

      <div className="salary-calc">
        <div className="sc-page">
          <h1 className="sc-title">Full-time vs. Contract Pay Calculator</h1>
          <p className="sc-subtitle">
            Compare your take home pay between your Contract and Full-time job
            options.
          </p>

          <div className="sc-grid">
            {/* Left – inputs */}
            <div className="sc-card">
              <div className="sc-field">
                <label>Where do you live?</label>
                <select
                  value={form.state}
                  onChange={(e) => update("state", e.target.value)}
                >
                  {states.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sc-field">
                <label>What's your tax filing status?</label>
                <select
                  value={form.filingStatus}
                  onChange={(e) => update("filingStatus", e.target.value)}
                >
                  {[
                    "Single",
                    "Married filing jointly",
                    "Married filing separately",
                    "Head of household",
                  ].map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>

              {form.filingStatus === "Married filing jointly" && (
                <div className="sc-expand">
                  <div className="sc-field">
                    <label>Your spouse's annual Contract income</label>
                    <input
                      type="number"
                      value={form.spouseW2}
                      onChange={(e) =>
                        update("spouseW2", Number(e.target.value))
                      }
                    />
                  </div>
                  <div className="sc-field">
                    <label>Your spouse's annual Full-time income</label>
                    <input
                      type="number"
                      value={form.spouse1099}
                      onChange={(e) =>
                        update("spouse1099", Number(e.target.value))
                      }
                    />
                  </div>
                </div>
              )}

              <div className="sc-field">
                <label>Annual Contract income</label>
                <input
                  type="number"
                  value={form.annualW2}
                  onChange={(e) => update("annualW2", Number(e.target.value))}
                />
              </div>
              <div className="sc-field">
                <label>Full-time hourly rate</label>
                <input
                  type="number"
                  value={form.hourly1099}
                  onChange={(e) => update("hourly1099", Number(e.target.value))}
                />
              </div>
              <div className="sc-field">
                <label>Hours worked per day</label>
                <input
                  type="number"
                  value={form.hoursPerDay}
                  onChange={(e) =>
                    update("hoursPerDay", Number(e.target.value))
                  }
                />
              </div>
              <div className="sc-field">
                <label>Days worked per week</label>
                <input
                  type="number"
                  value={form.daysPerWeek}
                  onChange={(e) =>
                    update("daysPerWeek", Number(e.target.value))
                  }
                />
              </div>
              <div className="sc-field">
                <label>Vacation days per year</label>
                <input
                  type="number"
                  value={form.vacationDays}
                  onChange={(e) =>
                    update("vacationDays", Number(e.target.value))
                  }
                />
              </div>

              <div className="sc-checkbox">
                <label>
                  <input
                    type="checkbox"
                    checked={form.hasExtraW2}
                    onChange={(e) => update("hasExtraW2", e.target.checked)}
                  />
                  I also have Contract (employee) income
                </label>
              </div>
            </div>

            {/* Right – results */}
            <ResultsPanel data={result} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default SalaryCalculatorPage;
