import { useState } from "react";
import { useNavigate } from "react-router-dom";
import SearchSelect from "../../components/ui/SearchSelect";
import { sessionStore } from "../../features/auth/sessionStore";
import { useLists } from "../../features/lists/useLists";
import { useTenant } from "../../features/tenant/TenantContext";
import { config } from "../../config/env";
import styles from "./JobSearchForm.module.css";

/**
 * Keyword / subject / city / experience search. Sends the visitor to /jobs with
 * the filters in the URL; onSearch is used instead when the form sits on /jobs.
 */
export default function JobSearchForm({ initial = {}, onSearch, variant = "hero" }) {
  const navigate = useNavigate();
  // Same lists as Post a New Job, so a search matches the posted jobs. Visitors are answered for
  // this deployment's tenant: wait until it is known (like usePublicJobs).
  const { tenant } = useTenant();
  const lists = useLists("job", {
    enabled: config.useMockApi || Boolean(tenant?.tenantId) || Boolean(sessionStore.load()?.accessToken),
  });
  const [values, setValues] = useState({
    q: initial.q || "",
    subject: initial.subject || "",
    location: initial.location || "",
    experience: initial.experience || "",
  });

  const setValue = (key) => (value) => setValues((v) => ({ ...v, [key]: value }));

  const submit = (e) => {
    e.preventDefault();
    if (onSearch) {
      onSearch(values);
      return;
    }
    const params = new URLSearchParams();
    Object.entries(values).forEach(([k, v]) => v && params.set(k, v));
    navigate(`/jobs${params.toString() ? `?${params}` : ""}`);
  };

  return (
    <form className={`${styles.filter} ${styles[variant] || ""}`} onSubmit={submit} role="search">
      <input
        type="search"
        placeholder="Search Keywords"
        aria-label="Search keywords"
        value={values.q}
        onChange={(e) => setValue("q")(e.target.value)}
      />
      <SearchSelect
        aria-label="Subject"
        className={styles.select}
        value={values.subject}
        onChange={setValue("subject")}
        options={lists.options("subject")}
        placeholder="Select Subject"
        clearable
      />
      <SearchSelect
        aria-label="City"
        className={styles.select}
        value={values.location}
        onChange={setValue("location")}
        options={lists.options("city")}
        placeholder="All Locations"
        clearable
      />
      <SearchSelect
        aria-label="Experience"
        className={styles.select}
        value={values.experience}
        onChange={setValue("experience")}
        options={lists.options("experienceRange")}
        placeholder="Experience"
        clearable
      />
      <button type="submit">Find Job</button>
    </form>
  );
}
