import type { WalletProfile } from "@/lib/api";
import Avatar from "@mui/material/Avatar";
import styles from "./BankUI.module.css";

export function WalletProfileLine({
  profile,
}: {
  profile?: WalletProfile | null;
}) {
  if (!profile || (!profile.displayName && !profile.avatarDataUrl)) return null;
  return (
    <span className={styles.profileLine}>
      {profile.avatarDataUrl && (
        <Avatar
          src={profile.avatarDataUrl}
          alt=""
          sx={{ width: 24, height: 24 }}
        />
      )}
      {profile.displayName && <span>所有者：{profile.displayName}</span>}
    </span>
  );
}
