import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import Head from "next/head";
import { useRouter } from "next/router";
import HomeOutlined from "@mui/icons-material/HomeOutlined";
import NorthEast from "@mui/icons-material/NorthEast";
import SouthWest from "@mui/icons-material/SouthWest";
import MenuBookOutlined from "@mui/icons-material/MenuBookOutlined";
import BarChartOutlined from "@mui/icons-material/BarChartOutlined";
import BankHeader from "./BankHeader";
import { useApplication } from "@/contexts/Application";
import styles from "./BankUI.module.css";
import {
  Alert,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
} from "@mui/material";
import { accountName } from "@/lib/bank";

export const bankNavigation = [
  { href: "/", label: "ホーム", icon: HomeOutlined },
  { href: "/send", label: "送金", icon: NorthEast },
  { href: "/receive", label: "受取", icon: SouthWest },
  { href: "/passbook", label: "通帳", icon: MenuBookOutlined },
  { href: "/statistics", label: "全体統計", icon: BarChartOutlined },
];

export function BankLayout({
  title,
  description,
  children,
  publicPage = false,
  action,
  showAccountSelector = true,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  publicPage?: boolean;
  action?: ReactNode;
  showAccountSelector?: boolean;
}) {
  const app = useApplication();
  const router = useRouter();
  useEffect(() => {
    if (app.appReady && !app.loggedIn && !publicPage) {
      if (router.asPath.startsWith("/") && !router.asPath.startsWith("//"))
        localStorage.setItem("redirectPath", router.asPath);
      void router.replace("/login");
    }
  }, [app.appReady, app.loggedIn, publicPage, router]);

  const ready = publicPage || (app.appReady && app.loggedIn && !!app.userInfo);
  return (
    <div className={styles.shell}>
      <Head>
        <title>{title} | 🐘銀行</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <BankHeader>
        {(!publicPage || app.loggedIn) && (
          <nav className={styles.nav} aria-label="銀行メニュー">
            <div className={styles.navInner}>
              {bankNavigation.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className={styles.navLink}
                  aria-current={router.pathname === href ? "page" : undefined}
                >
                  <Icon sx={{ fontSize: 19 }} />
                  <span>
                    {app.userInfo?.role === "BOT" && href === "/send"
                      ? "払い出し"
                      : label}
                  </span>
                </Link>
              ))}
            </div>
          </nav>
        )}
      </BankHeader>
      {ready ? (
        <main className={styles.main}>
          <div className={styles.pageHeading}>
            <div>
              <h1>{title}</h1>
              {description && <p>{description}</p>}
            </div>
            {action}
          </div>
          {!publicPage && showAccountSelector && app.userInfo && (
            <div className={styles.accountBar}>
              <FormControl size="small" className={styles.accountSelect}>
                <InputLabel id="selected-account-label">
                  利用する口座
                </InputLabel>
                <Select
                  labelId="selected-account-label"
                  label="利用する口座"
                  value={app.userInfo.id}
                  disabled={app.loading || app.transferring}
                  onChange={(event) =>
                    void app.selectAccount(event.target.value)
                  }
                >
                  {app.accounts.map((account) => (
                    <MenuItem value={account.id} key={account.id}>
                      {accountName(account)} / {account.branchName}{" "}
                      {account.accountNumber}
                      {!account.ownerId ? "（メイン）" : ""}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </div>
          )}
          {app.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {app.error}
            </Alert>
          )}
          {children}
        </main>
      ) : (
        <main className={styles.loading}>
          <p role="status">口座情報を読み込んでいます…</p>
        </main>
      )}
      <footer className={styles.footer}>
        <Link href="/statistics" style={{ marginRight: 24 }}>
          全体統計
        </Link>
        <Link href="/docs">開発者向けドキュメント</Link>
      </footer>
    </div>
  );
}
