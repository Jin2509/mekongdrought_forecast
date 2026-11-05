import { CommunityHero } from "../CommunityHero";
import { CreditsSection } from "../CreditsSection";
import { GuideSection } from "../GuideSection";
import { JoinSection } from "../JoinSection";
import { ObservationSection } from "../ObservationSection";
import { StatusSection } from "../StatusSection";
import styles from "./CommunityPage.module.css";

export function CommunityPage() {
  return (
    <div className={styles.page}>
      <CommunityHero />
      <JoinSection />
      <GuideSection />
      <ObservationSection />
      <StatusSection />
      <CreditsSection />
    </div>
  );
}
