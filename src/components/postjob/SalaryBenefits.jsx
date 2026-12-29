import MinMaxInput from "./MinMaxInput";
import SectionCard from "./SectionCard";
import styles from "./styles/SalaryBenefits.module.css";
import { Input } from "@cloudstrytech/ui-components";
import SearchSelect from "../ui/SearchSelect";
import { useLists } from "../../features/lists/useLists";

const SubLabel = ({ children }) => (
  <p className={styles.subLabel}>
    {children}
  </p>
);

// ── Per-type salary panels ─────────────────────────────────────────────────

const FullTimeSalary = ({ form, setField }) => {
  const pct = Number(form.inHandPercentage) || 0;
  const monthlyInHand = (ctc) => {
    const n = Number(ctc);
    if (!n || !pct) return "";
    return Math.round((n * pct) / 100 / 12);
  };

  return (
    <div className={styles.panelStack}>
      <div className={styles.panelBox}>
        <SubLabel>Salary Structure</SubLabel>

        <MinMaxInput
          label="Annual CTC (₹)"
          minValue={form.minAnnualCTC}
          maxValue={form.maxAnnualCTC}
          onMinChange={(v) => setField("minAnnualCTC", v)}
          onMaxChange={(v) => setField("maxAnnualCTC", v)}
        />

        {/* In-hand take-home percentage of the CTC */}
        <div>
          <p className={styles.fieldLabel}>
            In-Hand Percentage (% of CTC)
          </p>
          <div className={styles.percentField}>
            <Input
              type="number"
              min="0"
              max="100"
              value={form.inHandPercentage}
              onChange={(value) => setField("inHandPercentage", value)}
              placeholder="75"
            />
            <span className={styles.percentSign}>%</span>
          </div>
          <p className={styles.helperText}>
            Take-home portion of CTC after deductions. Monthly in-hand is
            calculated automatically.
          </p>
        </div>

        <MinMaxInput
          label="Monthly In-Hand Salary (₹) — auto-calculated"
          minValue={monthlyInHand(form.minAnnualCTC)}
          maxValue={monthlyInHand(form.maxAnnualCTC)}
          readOnly
        />
      </div>
    </div>
  );
};

const PartTimeSalary = ({ form, setField, lists }) => (
  <div className={styles.panelStackTight}>
    <div className={styles.panelBox}>
      <SubLabel>Hourly Compensation</SubLabel>
      <MinMaxInput
        label="Hourly Rate (₹)"
        minValue={form.minHourlyRate}
        maxValue={form.maxHourlyRate}
        onMinChange={(v) => setField("minHourlyRate", v)}
        onMaxChange={(v) => setField("maxHourlyRate", v)}
        suffix="per hour"
      />
      <div>
        <p className={styles.fieldLabel}>
          Expected Hours Per Week
        </p>
        <SearchSelect value={form.hoursPerWeek} onChange={(v) => setField("hoursPerWeek", v)} placeholder="Select" options={lists.options("hoursPerWeek")} />
      </div>
    </div>
  </div>
);

const ContractSalary = ({ form, setField, lists }) => (
  <div className={styles.panelStackTight}>
    <div className={styles.panelBox}>
      <SubLabel>Contract Details</SubLabel>
      <div>
        <p className={styles.fieldLabel}>
          Contract Duration
        </p>
        <SearchSelect value={form.contractDuration} onChange={(v) => setField("contractDuration", v)} placeholder="Select Duration" options={lists.options("contractDuration")} />
      </div>
      <div>
        <p className={styles.fieldLabel}>Payment Type</p>
        <div className={styles.radioRow}>
          {["Monthly Payment (₹)", "Total Contract Value (₹)"].map((type) => (
            <label
              key={type}
              className={styles.radioLabel}
            >
              <input
                className="choice-input"
                type="radio"
                name="contractPaymentType"
                value={type}
                checked={form.contractPaymentType === type}
                onChange={() => setField("contractPaymentType", type)}
              />
              {type}
            </label>
          ))}
        </div>
      </div>
      <div className={styles.amountField}>
        <span className={styles.amountPrefix}>₹</span>
        <input
          type="number"
          value={
            form.contractPaymentType === "Monthly Payment (₹)"
              ? form.contractMonthlyPayment
              : form.contractTotalValue
          }
          onChange={(e) =>
            form.contractPaymentType === "Monthly Payment (₹)"
              ? setField("contractMonthlyPayment", e.target.value)
              : setField("contractTotalValue", e.target.value)
          }
          placeholder={
            form.contractPaymentType === "Monthly Payment (₹)"
              ? "e.g. 30,000"
              : "e.g. 1,80,000"
          }
          className={styles.amountInput}
        />
      </div>
    </div>
  </div>
);

const HybridSalary = ({ form, setField, lists }) => (
  <div className={styles.panelStackTight}>
    <div className={styles.panelBox}>
      <SubLabel>Salary Range</SubLabel>
      <MinMaxInput
        label="Monthly Salary (₹)"
        minValue={form.minMonthlySalary}
        maxValue={form.maxMonthlySalary}
        onMinChange={(v) => setField("minMonthlySalary", v)}
        onMaxChange={(v) => setField("maxMonthlySalary", v)}
      />
    </div>
    <div className={styles.panelBox}>
      <SubLabel>Work Arrangement</SubLabel>
      <div className={styles.twoColGrid}>
        <div>
          <p className={styles.fieldLabel}>
            Work From Home Days
          </p>
          <SearchSelect value={form.wfhDays} onChange={(v) => setField("wfhDays", v)} placeholder="Select" options={lists.options("wfhDays")} />
        </div>
        <div>
          <p className={styles.fieldLabel}>Office Days</p>
          <SearchSelect value={form.officeDays} onChange={(v) => setField("officeDays", v)} placeholder="Select" options={lists.options("officeDays")} />
        </div>
      </div>
    </div>
  </div>
);

const RemoteSalary = ({ form, setField, lists }) => (
  <div className={styles.panelStackTight}>
    <div className={styles.panelBox}>
      <SubLabel>Salary Range</SubLabel>
      <MinMaxInput
        label="Monthly Salary (₹)"
        minValue={form.minMonthlySalary}
        maxValue={form.maxMonthlySalary}
        onMinChange={(v) => setField("minMonthlySalary", v)}
        onMaxChange={(v) => setField("maxMonthlySalary", v)}
      />
    </div>
    <div className={styles.twoColGrid}>
      <div>
        <p className={styles.fieldLabel}>Work Timezone</p>
        <SearchSelect value={form.workTimezone} onChange={(v) => setField("workTimezone", v)} placeholder="Select Timezone" options={lists.options("timezone")} />
      </div>
      <div>
        <p className={styles.fieldLabel}>
          Location Preference
        </p>
        <Input
          type="number"
          value={
            form.contractPaymentType === "Monthly Payment (₹)"
              ? form.contractMonthlyPayment
              : form.contractTotalValue
          }
          onChange={(value) =>
            form.contractPaymentType === "Monthly Payment (₹)"
              ? setField("contractMonthlyPayment", value)
              : setField("contractTotalValue", value)
          }
          placeholder={
            form.contractPaymentType === "Monthly Payment (₹)"
              ? "e.g. 30,000"
              : "e.g. 1,80,000"
          }
        />
      </div>
    </div>
  </div>
);

const InternshipSalary = ({ form, setField, lists }) => (
  <div className={styles.panelStackTight}>
    <div className={styles.panelBox}>
      <SubLabel>Stipend Structure</SubLabel>
      <div>
        <p className={styles.fieldLabel}>
          Internship Duration
        </p>
        <SearchSelect value={form.internshipDuration} onChange={(v) => setField("internshipDuration", v)} placeholder="Select Duration" options={lists.options("internshipDuration")} />
      </div>
      <MinMaxInput
        label="Monthly Stipend (₹)"
        minValue={form.minStipend}
        maxValue={form.maxStipend}
        onMinChange={(v) => setField("minStipend", v)}
        onMaxChange={(v) => setField("maxStipend", v)}
      />
    </div>
  </div>
);

// ── Panel meta ─────────────────────────────────────────────────────────────
const PANEL_META = {
  "Full Time": { icon: "💼", subtitle: "Salary & Benefits" },
  "Part Time": { icon: "⏰", subtitle: "Hourly Compensation" },
  Contract: { icon: "📋", subtitle: "Contract Compensation" },
  Hybrid: { icon: "🏠", subtitle: "Monthly Salary" },
  Remote: { icon: "💻", subtitle: "Monthly Salary" },
  Internship: { icon: "🎓", subtitle: "Stipend Details" },
};

// An employment type added in configuration has no pay fields of its own yet.
const DEFAULT_PANEL_META = { icon: "💼", subtitle: "Salary Details" };

const SalaryBenefits = ({ form, setField }) => {
  const lists = useLists("job");
  const type = form.employmentType;
  const meta = PANEL_META[type] || DEFAULT_PANEL_META;

  return (
    <SectionCard number={6} title="Salary & Benefits">
      {/* Compensation structure */}
      <div className={styles.compWrap}>
        <p className={styles.fieldLabel}>
          Compensation Structure
        </p>
        <div className={styles.compButtonRow}>
          {lists.options("compensationStructure").map(({ value: s, label }) => (
            <button
              key={label}
              type="button"
              onClick={() => setField("compensationStructure", s)}
              className={`${styles.compButton} ${form.compensationStructure === s ? styles.compButtonActive : ""
                }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {!type ? (
        <p className={styles.emptyState}>
          Select an Employment Type in Section 1 to configure salary details.
        </p>
      ) : (
        <div className={styles.panelOuter}>
          <div className={styles.panelHeader}>
            <span className={styles.panelIcon}>{meta.icon}</span>
            <div className={styles.panelHeaderText}>
              <p className={styles.panelTitle}>{meta.subtitle}</p>
              <p className={styles.panelSubtitle}>
                Fields change based on Employment Type
              </p>
            </div>
            <span className={styles.panelTypeBadge}>
              {lists.labelOf("employmentType", type)}
            </span>
          </div>

          {!PANEL_META[type] && (
            <p className={styles.emptyState}>Add the pay for this employment type in the job description.</p>
          )}
          {type === "Full Time" && (
            <FullTimeSalary form={form} setField={setField} />
          )}
          {type === "Part Time" && (
            <PartTimeSalary form={form} setField={setField} lists={lists} />
          )}
          {type === "Contract" && (
            <ContractSalary form={form} setField={setField} lists={lists} />
          )}
          {type === "Hybrid" && (
            <HybridSalary form={form} setField={setField} lists={lists} />
          )}
          {type === "Remote" && (
            <RemoteSalary form={form} setField={setField} lists={lists} />
          )}
          {type === "Internship" && (
            <InternshipSalary form={form} setField={setField} lists={lists} />
          )}
        </div>
      )}
    </SectionCard>
  );
};

export default SalaryBenefits;
