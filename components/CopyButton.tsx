import { useState } from "react";
import { Alert, IconButton, Snackbar, Tooltip } from "@mui/material";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import Check from "@mui/icons-material/Check";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [message, setMessage] = useState<{
    text: string;
    success: boolean;
  } | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setMessage({ text: `${label}をコピーしました`, success: true });
    } catch {
      setMessage({
        text: "コピーできませんでした。文字列を選択してコピーしてください",
        success: false,
      });
    }
  };
  return (
    <>
      <Tooltip title={`${label}をコピー`}>
        <IconButton
          aria-label={`${label}をコピー`}
          onClick={copy}
          size="small"
          color="primary"
        >
          {message?.success ? (
            <Check fontSize="small" />
          ) : (
            <ContentCopyOutlined fontSize="small" />
          )}
        </IconButton>
      </Tooltip>
      <Snackbar
        open={!!message}
        autoHideDuration={3000}
        onClose={() => setMessage(null)}
      >
        <Alert
          severity={message?.success ? "success" : "error"}
          onClose={() => setMessage(null)}
        >
          {message?.text}
        </Alert>
      </Snackbar>
    </>
  );
}
