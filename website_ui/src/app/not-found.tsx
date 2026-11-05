import { Mascot } from "@/components/brand/Mascot";
import { ButtonLink } from "@/components/ui/Button";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <div className={styles.page}>
      <Mascot size={120} mood="worried" />
      <h1>Không tìm thấy trang này</h1>
      <p>Liên kết có thể đã đổi. Bạn có thể quay lại bản đồ dự báo.</p>
      <ButtonLink href="/">Về bản đồ</ButtonLink>
    </div>
  );
}
