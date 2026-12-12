import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Divider, Menu, MenuItem } from "@mui/material";
import KeyboardArrowDown from "@mui/icons-material/KeyboardArrowDown";
import { useApplication } from "@/contexts/Application";
import { useTranslation } from "@/contexts/Translation";
import { LanguageButton } from "./LanguageButton";
import { Zou } from "./Zou";
import { accountName } from "@/lib/bank";
import { authOrigin } from "@/lib/config";
import styles from "./BankUI.module.css";
import { useApi } from "@/contexts/Api";

export default function BankHeader({ children }: { children?: ReactNode }) {
  const app = useApplication();
  const api = useApi();
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let active = true;
    setAdmin(false);
    if (app.loggedIn)
      api
        .getAdminStatus()
        .then((value) => {
          if (active) setAdmin(value.isAdmin);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [api, app.loggedIn, app.ownerInfo?.id]);
  const { language, setLanguage } = useTranslation();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const name =
    app.ownerInfo?.displayName ||
    (app.ownerInfo ? accountName(app.ownerInfo) : "アカウント");
  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link className={styles.logo} href="/" aria-label="🐘銀行 ホーム">
          <span className={styles.logoIcon}>
            <Zou width="30px" height="30px" />
          </span>
          <span>
            <span className={styles.logoName}>銀行</span>
          </span>
        </Link>
        {children}
        {app.loggedIn ? (
          <div className={styles.headerActions}>
            <nav className={styles.managementNav} aria-label="口座管理メニュー">
              <Link className={styles.managementLink} href="/settings">
                口座管理
              </Link>
              <Link className={styles.managementLink} href="/settings#api-keys">
                APIキー
              </Link>
              <Link className={styles.managementLink} href="/applications">
                アプリ
              </Link>
              <Link className={styles.managementLink} href="/authorizations">
                かんたん払い
              </Link>
              {admin && (
                <Link className={styles.managementLink} href="/_admin">
                  銀行管理
                </Link>
              )}
            </nav>
            <button
              className={styles.accountButton}
              id="account-menu-button"
              aria-haspopup="menu"
              aria-expanded={!!anchor}
              aria-controls={anchor ? "account-menu" : undefined}
              onClick={(event) => setAnchor(event.currentTarget)}
            >
              <span className={styles.accountName}>{name}</span>
              <KeyboardArrowDown fontSize="small" />
            </button>
            <Menu
              id="account-menu"
              anchorEl={anchor}
              open={!!anchor}
              onClose={() => setAnchor(null)}
              MenuListProps={{ "aria-labelledby": "account-menu-button" }}
            >
              <MenuItem
                component="a"
                href={new URL("/", authOrigin).href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setAnchor(null)}
              >
                KokoAuthのアカウント設定
              </MenuItem>
              <Divider />
              <MenuItem
                onClick={() => {
                  setAnchor(null);
                  app.logout();
                }}
              >
                ログアウト
              </MenuItem>
            </Menu>
          </div>
        ) : (
          <LanguageButton language={language} setLanguage={setLanguage} />
        )}
      </div>
    </header>
  );
}
