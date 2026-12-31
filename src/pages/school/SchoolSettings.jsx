import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { PageHeader } from "../../components/portal/PageHeader";
import { PageTabs } from "../../components/portal/PageTabs";
import { LoginContactSection } from "../../features/account/LoginContactSection";
import { ownContact, rememberContact } from "../../features/account/ownContact";
import { PinSection } from "../../features/pin/PinSection";
import { SETTINGS_TABS, TEAM_TAB } from "../../features/school/nav/schoolMenu";
import { TeamSection } from "../../features/school/TeamSection";
import styles from "./styles/SchoolPages.module.css";

/**
 * School Admin: the "Team & Account" tab of School Settings (SchoolProfile has the other tabs) with the
 * team. Everyone, and all a School Member sees here: the own login email, WhatsApp, mobile and PIN.
 */
const SchoolSettings = () => {
  const navigate = useNavigate();
  const { currentUser } = useOutletContext();
  const isAdmin = !currentUser.isMember;
  const [contact, setContact] = useState(ownContact);

  return (
    <div className={styles.page}>
      <PageHeader
        title={isAdmin ? "School Settings" : "Settings"}
        description={isAdmin ? "Your team and your account." : "How you log in."}
      />
      {isAdmin && (
        <>
          <PageTabs
            tabs={SETTINGS_TABS}
            active={TEAM_TAB}
            onChange={(id) => id !== TEAM_TAB && navigate(`/school/profile?section=${id}`)}
            label="School settings"
          />
          <TeamSection />
        </>
      )}
      <LoginContactSection
        email={contact.email}
        whatsapp={contact.whatsapp}
        mobile={contact.mobile}
        onChanged={(change) => {
          rememberContact(change);
          setContact(ownContact());
        }}
      />
      <PinSection />
    </div>
  );
};

export default SchoolSettings;
