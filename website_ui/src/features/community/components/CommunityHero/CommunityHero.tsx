import { Mascot } from "@/components/brand/Mascot";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { ShareButton } from "@/components/ui/ShareButton";
import styles from "./CommunityHero.module.css";

export function CommunityHero() {
  return (
    <header className={styles.hero}>
      <div>
        <p className={styles.kicker}>Cộng đồng MekoDrought</p>
        <h1>Dự báo hạn mặn tốt hơn khi người ở ngay trên đồng cùng tham gia</h1>
        <p className={styles.lead}>
          MekoDrought phục vụ 13 tỉnh Đồng bằng sông Cửu Long. Mục tiêu là để bà con, cán bộ khuyến nông
          và người làm nghiên cứu cùng nhìn một bản tin, cùng kiểm chứng và cùng cải thiện nó.
        </p>
        <div className={styles.actions}>
          <ButtonLink href="/">Xem bản đồ dự báo <Icon name="arrowRight" size={17} /></ButtonLink>
          <ShareButton label="Chia sẻ trang này" />
        </div>
      </div>
      <div className={styles.mascot}><Mascot size={190} /></div>
    </header>
  );
}
