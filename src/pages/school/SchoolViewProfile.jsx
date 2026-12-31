import { useNavigate, useOutletContext } from "react-router-dom";
import { Building2 } from "lucide-react";
import { PageHeader } from "../../components/portal/PageHeader";
import styles from "./styles/SchoolViewProfile.module.css";
import { Button } from "@cloudstrytech/ui-components";
import { DocumentImage } from "../../components/DocumentImage";
import { EmptyValue } from "../../components/EmptyValue";

const SchoolViewProfile = () => {
  const navigate = useNavigate();
  // schoolProfile: GET /school-profiles/me (SchoolLayout), with the last save shown straight away.
  const { logoImage, currentUser, schoolName, schoolProfile } = useOutletContext();
  const p = schoolProfile || {};
  const address = [p.address?.city, p.address?.state].filter(Boolean).join(", ");

  // Missing values: "Not provided" + a prompt to the School Profile tab where it is filled in.
  const SECTION_LABELS = { basic: "Basic Information", other: "Other Information", address: "Address / Location" };
  const details = [
    { label: "Email", value: p.contact?.email || currentUser.email, section: "basic" },
    { label: "Phone", value: p.contact?.phone || currentUser.phone, section: "basic" },
    { label: "City", value: address || currentUser.city, section: "address" },
    { label: "Institute Name", value: schoolName, section: "basic" },
    { label: "Board", value: p.board, section: "other" },
    { label: "Level", value: p.level, section: "other" },
    { label: "Medium", value: p.medium, section: "other" },
    { label: "Established", value: p.establishedYear, section: "other" },
    { label: "Website", value: p.contact?.website, section: "basic" },
    {
      label: "Total Teachers",
      value: p.totalTeachers || currentUser.totalTeachers
        ? `${p.totalTeachers || currentUser.totalTeachers} Teachers`
        : "",
    },
  ];


  return (
    <div className={styles.wrap}>
      <PageHeader title="View Profile" description="How your school appears to candidates.">
        {!currentUser.isMember && (
          <Button variant="filled" type="button" onClick={() => navigate("/school/profile")}>
            Edit Profile
          </Button>
        )}
      </PageHeader>
      <div className={styles.noticeBox}>
        <p className={styles.noticeTitle}>Public Profile Visibility</p>
        <p className={styles.noticeText}>
          This profile is visible to shortlisted candidates and job applicants. You can control visibility below.
        </p>
      </div>
      <div className={styles.card}>
        <div className={styles.cardBanner}>
          {/* The school's cover photo, when one was uploaded on the profile. */}
          {schoolProfile?.coverImageUrl && (
            <DocumentImage src={schoolProfile.coverImageUrl} alt="" className={styles.cardBannerImg} />
          )}
        </div>
        <div className={styles.cardBody}>
          <div className={styles.profileRow}>
            <div className={styles.logoWrap}>
              {logoImage ? (
                <DocumentImage src={logoImage} alt="logo" className={styles.logoImg} />
              ) : (
                <Building2 size={36} className={styles.logoIcon} />
              )}
            </div>
            <div className={styles.nameCol}>
              <h2 className={styles.schoolName}>{schoolName}</h2>
              <p className={styles.schoolTagline}>Schools &amp; Institutions</p>
            </div>
          </div>
          <div className={styles.detailsGrid}>
            {details.map((detail) => (
              <div key={detail.label} className={styles.detailCard}>
                <p className={styles.detailLabel}>{detail.label}</p>
                <p className={styles.detailValue}>
                  {detail.value || (
                    <EmptyValue
                      actionLabel={detail.section ? `Add in ${SECTION_LABELS[detail.section]}` : undefined}
                      onAction={
                        detail.section
                          ? () => navigate(`/school/profile?section=${detail.section}`)
                          : undefined
                      }
                    />
                  )}
                </p>
              </div>
            ))}
          </div>
          <div className={styles.visibilityRow}>
            <p className={styles.visibilityText}>Profile visible to shortlisted candidates</p>
            <span className={styles.openBadge}>Open</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SchoolViewProfile;
