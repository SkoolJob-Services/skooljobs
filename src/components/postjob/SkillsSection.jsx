import { X } from "lucide-react";
import SectionCard from "./SectionCard";
import styles from "./styles/SkillsSection.module.css";
import { Button } from "@cloudstrytech/ui-components";
import { useLists } from "../../features/lists/useLists";

const SkillPicker = ({ label, allSkills, selected, onToggle }) => (
  <div>
    <p className={styles.pickerLabel}>{label}</p>
    <div className={styles.pickerRow}>
      {allSkills.map(({ value: skill, label: text }) => {
        const active = selected.includes(skill);
        return (
          <Button
            key={skill}
            variant={active ? "filled" : "outlined"}
            onClick={() => onToggle(skill)}
            className={active ? styles.pillActive : styles.pill}
            endIcon={active ? <X size={10} /> : null}
          >
            {text}
          </Button>
        );
      })}
    </div>
    {selected.length > 0 && (
      <p className={styles.selectedCount}>{selected.length} selected</p>
    )}
  </div>
);

const SkillsSection = ({ form, setField }) => {
  const lists = useLists("job");
  const toggle = (key) => (item) => {
    const arr = form[key];
    setField(key, arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item]);
  };

  return (
    <SectionCard number={5} title="Skills & Competencies" optional>
      <div className={styles.wrapper}>
        <SkillPicker
          label="Required Skills"
          allSkills={lists.options("requiredSkill")}
          selected={form.requiredSkills}
          onToggle={toggle("requiredSkills")}
        />
        <div className={styles.technicalSkillsBlock}>
          <SkillPicker
            label="Technical Skills"
            allSkills={lists.options("technicalSkill")}
            selected={form.technicalSkills}
            onToggle={toggle("technicalSkills")}
          />
        </div>
      </div>
    </SectionCard>
  );
};

export default SkillsSection;
