// ─── State Tax Rates ────────────────────────────────────────────────────────
export const stateRates: Record<string, number> = {
  Alabama: 0.04, Alaska: 0, Arizona: 0.025, Arkansas: 0.035, California: 0.032,
  Colorado: 0.044, Connecticut: 0.05, Delaware: 0.044, Florida: 0,
  Georgia: 0.0575, Hawaii: 0.07, Idaho: 0.058, Illinois: 0.0495,
  Indiana: 0.0315, Iowa: 0.039, Kansas: 0.044, Kentucky: 0.04, Louisiana: 0.03,
  Maine: 0.064, Maryland: 0.045, Massachusetts: 0.05, Michigan: 0.0425,
  Minnesota: 0.075, Mississippi: 0.045, Missouri: 0.04, Montana: 0.053,
  Nebraska: 0.042, Nevada: 0, 'New Hampshire': 0, 'New Jersey': 0.06,
  'New Mexico': 0.038, 'New York': 0.068, 'North Carolina': 0.0475,
  'North Dakota': 0.022, Ohio: 0.0275, Oklahoma: 0.03, Oregon: 0.072,
  Pennsylvania: 0.0307, 'Rhode Island': 0.048, 'South Carolina': 0.05,
  'South Dakota': 0, Tennessee: 0, Texas: 0, Utah: 0.045, Vermont: 0.06,
  Virginia: 0.045, Washington: 0, 'West Virginia': 0.036, Wisconsin: 0.055,
  Wyoming: 0,
};

export const states: string[] = Object.keys(stateRates);

// ─── Federal Tax Brackets ───────────────────────────────────────────────────
function calculateFederalTax(income: number): number {
  const brackets = [
    { max: 12400, rate: 0.1 },
    { max: 50400, rate: 0.12 },
    { max: 105700, rate: 0.22 },
    { max: 201775, rate: 0.24 },
    { max: 256225, rate: 0.32 },
    { max: 640600, rate: 0.35 },
    { max: Infinity, rate: 0.37 },
  ];
  let tax = 0;
  let prev = 0;
  for (const b of brackets) {
    if (income > prev) {
      tax += (Math.min(income, b.max) - prev) * b.rate;
      prev = b.max;
    }
  }
  return tax;
}

function getStateTax(state: string, income: number): number {
  return income * (stateRates[state] || 0);
}

// ─── Types ──────────────────────────────────────────────────────────────────
export interface TaxForm {
  state: string;
  filingStatus: string;
  spouseW2: number;
  spouse1099: number;
  annualW2: number;
  hourly1099: number;
  hoursPerDay: number;
  daysPerWeek: number;
  vacationDays: number;
  hasExtraW2: boolean;
}

export interface TaxResult {
  grossW2: number;
  gross1099: number;
  payrollTax: number;
  federalW2: number;
  stateW2: number;
  netW2: number;
  selfEmploymentTax: number;
  federal1099: number;
  state1099: number;
  net1099: number;
}

// ─── Main Calculator ────────────────────────────────────────────────────────
export function calculateTaxes(form: TaxForm): TaxResult {
  const grossW2 = form.annualW2;
  const weeks = 52 - form.vacationDays / form.daysPerWeek;
  const gross1099 = form.hourly1099 * form.hoursPerDay * form.daysPerWeek * weeks;

  const payrollTax = grossW2 * 0.0765;
  const federalW2 = calculateFederalTax(grossW2);
  const stateW2 = getStateTax(form.state, grossW2);
  const netW2 = grossW2 - payrollTax - federalW2 - stateW2;

  const selfEmploymentTax = gross1099 * 0.153;
  const federal1099 = calculateFederalTax(gross1099 / 2);
  const state1099 = getStateTax(form.state, gross1099);
  const net1099 = gross1099 - selfEmploymentTax - federal1099 - state1099;

  return { grossW2, gross1099, payrollTax, federalW2, stateW2, netW2, selfEmploymentTax, federal1099, state1099, net1099 };
}
