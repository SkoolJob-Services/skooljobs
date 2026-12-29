import { X } from "lucide-react";
import SectionCard from "./SectionCard";
import styles from "./styles/QualificationsSection.module.css";
import SearchSelect from "../ui/SearchSelect";
import { useLists } from "../../features/lists/useLists";

const TagMultiSelect = ({ label, options, selected, onToggle }) => (
  <div>
    <p className={styles.fieldLabel}>{label}</p>
    <div className={styles.tagSelectBox}>
      {selected.map((c) => (
        <span key={c} className={styles.tag}>
          {options.find((o) => o.value === c)?.label ?? c}
          <button type="button" onClick={() => onToggle(c)} className={styles.tagRemoveButton}>
            <X size={10} />
          </button>
        </span>
      ))}
      <SearchSelect
        value=""
        onChange={(v) => { if (v) onToggle(v); }}
        placeholder="Add…"
        options={options.filter((o) => !selected.includes(o.value))}
        className={styles.tagSelect}
      />
    </div>
  </div>
);

const CheckboxGrid = ({ label, options, selected, onToggle, cols = 3 }) => (
  <div>
    <p className={styles.fieldLabel}>{label}</p>
    <div className={`${styles.checkboxGrid} ${cols === 4 ? styles.checkboxGridCols4 : styles.checkboxGridCols3}`}>
      {options.map(({ value: opt, label: text }) => (
        <label key={opt} className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={selected.includes(opt)}
            onChange={() => onToggle(opt)}
            className={styles.checkboxInput}
          />
          {text}
        </label>
      ))}
    </div>
  </div>
);

const QualificationsSection = ({ form, setField }) => {
  const lists = useLists("job");
  const toggle = (key) => (item) => {
    const arr = form[key];
    setField(key, arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item]);
  };

  return (
    <SectionCard number={3} title="Qualifications & Experience">
      <div className={styles.wrapper}>

        {/* Row 1: Min Qual + Additional Qual + Certifications */}
        <div className={styles.gridRow3}>
          <div>
            <label className={styles.fieldLabelBlock}>
              Minimum Qualification <span className={styles.requiredMark}>*</span>
            </label>
            <SearchSelect value={form.minQualification} onChange={(v) => setField("minQualification", v)} placeholder="Select" options={lists.options("minQualification")} />
          </div>

          <div>
            <label className={styles.fieldLabelBlock}>Additional Qualification</label>
            <SearchSelect value={form.additionalQualification} onChange={(v) => setField("additionalQualification", v)} placeholder="Select" options={lists.options("additionalQualification")} />
          </div>

          <TagMultiSelect
            label={<>Certifications <span className={styles.optionalMark}>(Optional)</span></>}
            options={lists.options("certification")}
            selected={form.certifications}
            onToggle={toggle("certifications")}
          />
        </div>

        {/* Row 2: Experience + Student Level */}
        <div className={styles.gridRow2}>
          <div>
            <label className={styles.fieldLabelBlock}>
              Experience Required <span className={styles.requiredMark}>*</span>
            </label>
            <SearchSelect value={form.experience} onChange={(v) => setField("experience", v)} placeholder="Select Experience" options={lists.options("experience")} />
          </div>

          <TagMultiSelect
            label="Student Level"
            options={lists.options("studentLevel")}
            selected={form.studentLevels}
            onToggle={toggle("studentLevels")}
          />
        </div>

        {/* Row 3: Preferred School Type */}
        <CheckboxGrid
          label={<>Preferred School Type <span className={styles.optionalMark}>(Select all that apply)</span></>}
          options={lists.options("preferredSchoolType")}
          selected={form.preferredSchoolTypes}
          onToggle={toggle("preferredSchoolTypes")}
          cols={4}
        />
      </div>
    </SectionCard>
  );
};

export default QualificationsSection;
