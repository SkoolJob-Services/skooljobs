import SectionCard from "./SectionCard";
import styles from "./styles/RoleBasicInfo.module.css";
import { Input } from "@cloudstrytech/ui-components";
import SearchSelect from "../ui/SearchSelect";
import { useLists } from "../../features/lists/useLists";
import { ListsNotice } from "../../features/lists/ListsNotice";
import { toOptions } from "../../lib/selectOptions";
import SelectOrOther from "../ui/SelectOrOther";

const OTHER = { label: "Other", value: "Other" };

const RoleBasicInfo = ({ form, setField, managedSchools }) => {
  const lists = useLists("job");
  const jobTitleList = form.roleCategory ? [...lists.options("jobTitle", form.roleCategory), OTHER] : [];
  const subjectList = form.jobTitle ? [...lists.options("jobSubject", form.jobTitle), OTHER] : [];

  const handleRoleChange = (value) => {
    setField("roleCategory", value);
    setField("jobTitle", "");
    setField("subject", "");
  };

  const handleJobTitleChange = (value) => {
    setField("jobTitle", value);
    setField("subject", "");
  };

  return (
    <SectionCard number={1} title="Role & Basic Information">
      <ListsNotice lists={lists} />
      <div className={styles.fieldGroup}>

        {managedSchools && managedSchools.length > 0 && (
          <div>
            <label className={styles.label}>
              School / Branch <span className={styles.required}>*</span>
            </label>
            <SearchSelect
              value={form.branchSchool}
              onChange={(value) => setField("branchSchool", value)}
              placeholder="Select which school this job is for"
              options={toOptions(managedSchools)}
            />
          </div>
        )}

        {/* Row 1: Role Category + Job Title + Subject/Department */}
        <div className={styles.rowThree}>

          <div>
            <label className={styles.label}>
              Role Category <span className={styles.required}>*</span>
            </label>
            <SearchSelect
              value={form.roleCategory}
              onChange={(value) => handleRoleChange(value)}
              placeholder="Select Category"
              options={lists.options("roleCategory")}
            />
          </div>

          <div>
            <label className={styles.label}>
              Job Title <span className={styles.required}>*</span>
            </label>
            <SelectOrOther
              value={form.jobTitle}
              onChange={(value) => handleJobTitleChange(value)}
              placeholder={form.roleCategory ? "Select Job Title" : "Select Role Category first"}
              options={jobTitleList}
              disabled={!form.roleCategory}
              otherValue={form.customJobTitle || ""}
              onOtherChange={(value) => setField("customJobTitle", value)}
              otherPlaceholder="Enter custom job title"
            />
          </div>

          <div>
            <label className={styles.label}>
              Subject / Department <span className={styles.required}>*</span>
            </label>
            <SelectOrOther
              value={form.subject}
              onChange={(value) => setField("subject", value)}
              placeholder={
                !form.roleCategory
                  ? "Select Role Category first"
                  : !form.jobTitle
                    ? "Select Job Title first"
                    : subjectList.length
                      ? "Select Subject / Department"
                      : "No subjects available"
              }
              options={subjectList}
              disabled={!form.jobTitle || !subjectList.length}
              otherValue={form.customSubject || ""}
              onOtherChange={(value) => setField("customSubject", value)}
              otherPlaceholder="Enter custom subject/department"
            />
          </div>
        </div>

        {/* Row 2: Employment Type */}
        <div>
          <label className={styles.labelMb2}>
            Employment Type <span className={styles.required}>*</span>
          </label>
          <div className={styles.employmentTypeWrap}>
            {lists.options("employmentType").map(({ value: type, label }) => (
              <button
                key={type}
                type="button"
                onClick={() => setField("employmentType", type)}
                aria-pressed={form.employmentType === type}
                className={`${styles.employmentTypeButton} ${form.employmentType === type ? styles.employmentTypeButtonActive : ""
                  }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Row 3: Location + Joining Timeline */}
        <div className={styles.rowTwo}>
          <div>
            <label className={styles.label}>
              Location <span className={styles.required}>*</span>
            </label>
            <Input
              value={form.location}
              onChange={(value) => setField("location", value)}
              placeholder="e.g. Ahmedabad, Gujarat"
            />
          </div>

          <div>
            <label className={styles.label}>
              Joining Timeline <span className={styles.required}>*</span>
            </label>
                <SearchSelect
                  value={form.joiningTimeline}
                  onChange={(v) => setField("joiningTimeline", v)}
                  placeholder="Select Timeline"
                  options={lists.options("joiningTimeline")}
                />
              </div>
        </div>

      </div>
    </SectionCard>
  );
};

export default RoleBasicInfo;
