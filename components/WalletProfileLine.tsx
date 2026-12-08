import type { WalletProfile } from "@/lib/api";
import { useState, type ReactNode } from "react";
import {
  Avatar,
  Box,
  ClickAwayListener,
  Tooltip,
  Typography,
} from "@mui/material";
import styles from "./BankUI.module.css";

export function WalletProfileLine({
  profile,
  children,
  label,
}: {
  profile?: WalletProfile | null;
  children?: ReactNode;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  if (!profile || (!profile.displayName && !profile.avatarDataUrl))
    return <>{children}</>;
  const name = profile.displayName || "名前未設定";
  const customTrigger = children !== undefined;
  return (
    <ClickAwayListener onClickAway={() => setOpen(false)}>
      <span
        className={
          customTrigger ? styles.profileNameTrigger : styles.profileTrigger
        }
      >
        <Tooltip
          describeChild
          open={open}
          onOpen={() => setOpen(true)}
          onClose={() => setOpen(false)}
          disableTouchListener
          enterDelay={200}
          leaveDelay={120}
          placement="top-start"
          componentsProps={{
            tooltip: {
              sx: {
                p: 0,
                maxWidth: 320,
                color: "text.primary",
                backgroundColor: "background.paper",
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 2,
                boxShadow: "0 4px 16px #00000014",
              },
            },
          }}
          title={
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, p: 2 }}>
              <Avatar
                src={profile.avatarDataUrl ?? undefined}
                alt=""
                sx={{ width: 48, height: 48 }}
              >
                {profile.displayName?.slice(0, 1)}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  component="p"
                  variant="caption"
                  color="text.secondary"
                >
                  口座の所有者
                </Typography>
                <Typography
                  component="p"
                  sx={{
                    fontSize: 16,
                    fontWeight: 500,
                    overflowWrap: "anywhere",
                  }}
                >
                  {name}
                </Typography>
                <Typography
                  component="p"
                  variant="caption"
                  color="text.secondary"
                >
                  KokoAuthアカウント
                </Typography>
              </Box>
            </Box>
          }
        >
          <button
            type="button"
            className={
              customTrigger
                ? styles.counterpartyProfileName
                : styles.profileLine
            }
            aria-label={label ?? `所有者：${name}のプロフィール`}
            onClick={() => setOpen(true)}
          >
            {!customTrigger && profile.avatarDataUrl && (
              <Avatar
                src={profile.avatarDataUrl}
                alt=""
                sx={{ width: 24, height: 24 }}
              />
            )}
            {customTrigger ? children : <span>所有者：{name}</span>}
          </button>
        </Tooltip>
      </span>
    </ClickAwayListener>
  );
}
