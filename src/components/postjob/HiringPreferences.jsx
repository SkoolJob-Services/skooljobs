import SectionCard from "./SectionCard";
import { useLists } from "../../features/lists/useLists";
import { PUBLISH_OPTIONS } from "../../lib/postjobOptions";
import styles from "./styles/HiringPreferences.module.css";
import { Button, Input } from "@cloudstrytech/ui-components";

const PillGroup = ({ label, options, value, onSelect }) => (
  <div>
    <p className={styles.pillGroupLabel}>{label}</p>
    <div className={styles.pillRow}>
      {options.map(({ value: opt, label: text }) => (
        <Button
          key={opt}
          variant={value === opt ? "filled" : "outlined"}
          onClick={() => onSelect(opt)}
          className={value === opt ? styles.pillActive : styles.pill}
        >
          {text}
        </Button>
      ))}
    </div>
  </div>
);

const HiringPreferences = ({ form, setField }) => {
  const lists = useLists("job");
  return (
  <SectionCard number={7} title="Hiring Preferences">
    <div className={styles.wrapper}>
      {/* Row 1: Gender + Interview Mode (both optional) */}
      <div className={styles.preferencesRow}>
        <PillGroup
          label="Gender Preference"
          options={lists.options("genderPreference")}
          value={form.genderPreference}
          onSelect={(v) => setField("genderPreference", v)}
        />
        <PillGroup
          label="Interview Mode"
          options={lists.options("interviewMode")}
          value={form.interviewMode}
          onSelect={(v) => setField("interviewMode", v)}
        />
      </div>

      {/* Publish Settings */}
      <div className={styles.publishBlock}>
        <p className={styles.publishLabel}>
          Publish Settings <span className={styles.requiredMark}>*</span>
        </p>
        {/* Two equal option cards (one choice), in the theme's blue when selected. */}
        <div className={styles.publishOptionsGrid} role="radiogroup" aria-label="Publish settings">
          {PUBLISH_OPTIONS.map(({ val, icon: Icon, sub }) => {
            const active = form.publishOption === val;
            return (
              <button
                key={val}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setField("publishOption", val)}
                className={`${styles.publishCard} ${active ? styles.publishCardActive : ""}`}
              >
                <span className={`${styles.publishIcon} ${active ? styles.publishIconActive : ""}`} aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className={styles.publishText}>
                  <span className={styles.publishOptionTitle}>{val}</span>
                  <span className={styles.publishOptionSub}>{sub}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Date & time pickers when scheduling */}
        {form.publishOption === "Publish Later" && (
          <div className={styles.scheduleGrid}>
            <div>
              <p className={styles.scheduleLabel}>
                Publish Date <span className={styles.requiredMark}>*</span>
              </p>
              <Input
                type="date"
                value={form.publishDate}
                fieldClassName="host-tweak"
                onChange={(value) => setField("publishDate", value)}
              />
            </div>
            <div>
              <p className={styles.scheduleLabel}>
                Publish Time <span className={styles.requiredMark}>*</span>
              </p>
              <Input
                type="time"
                fieldClassName="host-tweak"
                value={form.publishTime}
                onChange={(value) => setField("publishTime", value)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  </SectionCard>
  );
};

export default HiringPreferences;
