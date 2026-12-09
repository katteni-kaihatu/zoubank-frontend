import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  TextField,
  Typography,
} from "@mui/material";
import { BankLayout } from "@/components/BankLayout";
import { useApplication } from "@/contexts/Application";
import { useRouter } from "next/router";
import React, { useEffect, useState } from "react";

type AuthInfo = {
  loginId: string;
  expectedResoniteUserId: string;
  matchesCurrentUser: boolean;
  expiresIn: number;
  tokenTtlSeconds: number;
};

function WalletConfirmPage() {
  const app = useApplication();
  const router = useRouter();
  const loginId =
    typeof router.query.loginId === "string" ? router.query.loginId : "";

  const [info, setInfo] = useState<AuthInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmCode, setConfirmCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approved, setApproved] = useState(false);

  useEffect(() => {
    if (!app.appReady || !router.isReady) return;
    if (!app.loggedIn) {
      localStorage.setItem("redirectPath", location.pathname + location.search);
      void router.replace("/login");
      return;
    }
    if (!loginId) {
      setError("認証リンクが無効です。ウォレットからやり直してください。");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/resonite/wallet/auth/info/${encodeURIComponent(loginId)}`, {
      credentials: "include",
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            typeof data.message === "string"
              ? data.message
              : "認証リクエストの読み込みに失敗しました。",
          );
        }
        if (!cancelled) setInfo(data as AuthInfo);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "認証リクエストの読み込みに失敗しました。",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [app.appReady, app.loggedIn, router, router.isReady, loginId]);

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!info || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/resonite/wallet/auth/approve", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loginId: info.loginId,
          confirmCode: confirmCode.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data.message === "string"
            ? data.message
            : "承認に失敗しました。",
        );
      }
      setApproved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "承認に失敗しました。");
    } finally {
      setSubmitting(false);
    }
  };

  if (!app.appReady || !app.loggedIn) return <></>;

  const ttlHours = info
    ? Math.round((info.tokenTtlSeconds / 3600) * 10) / 10
    : 3;

  return (
    <BankLayout
      title="Resoniteウォレット認証"
      description="Resoniteウォレットからのログイン承認"
    >
      <Container maxWidth="xs" sx={{ paddingTop: 3 }}>
        <Card>
          <CardContent>
            <Typography variant="h6" component="h1" gutterBottom>
              Resonite ウォレットのログイン承認
            </Typography>
            {loading ? (
              <Box display="flex" justifyContent="center" py={3}>
                <CircularProgress />
              </Box>
            ) : approved ? (
              <Alert severity="success">
                承認しました！Resonite
                に戻ってウォレットをご確認ください。このタブは閉じて構いません。
              </Alert>
            ) : info ? (
              <Box
                component="form"
                onSubmit={handleApprove}
                display="flex"
                flexDirection="column"
                gap={2}
              >
                <Typography variant="body2" color="text.secondary">
                  Resonite ウォレット（対象 ID:{" "}
                  <strong>{info.expectedResoniteUserId}</strong>）に、約{" "}
                  <strong>{ttlHours} 時間</strong>
                  有効な残高確認・送金権限を付与します。心当たりのないリクエストの場合は、このページを閉じてください。
                </Typography>
                {!info.matchesCurrentUser ? (
                  <Alert severity="error">
                    現在ブラウザでログイン中の 🐘銀行アカウントは、この Resonite
                    ユーザーと一致しません。正しいアカウントでログインし直してください。
                  </Alert>
                ) : (
                  <>
                    <TextField
                      label="ウォレット画面の4桁確認コード"
                      value={confirmCode}
                      onChange={(e) =>
                        setConfirmCode(
                          e.target.value.replace(/\D/g, "").slice(0, 4),
                        )
                      }
                      inputProps={{ inputMode: "numeric", maxLength: 4 }}
                      autoFocus
                      fullWidth
                      required
                    />
                    {error && <Alert severity="error">{error}</Alert>}
                    <Button
                      type="submit"
                      variant="contained"
                      fullWidth
                      disabled={submitting || confirmCode.length !== 4}
                    >
                      {submitting ? (
                        <CircularProgress size={22} color="inherit" />
                      ) : (
                        "承認してウォレットにログイン"
                      )}
                    </Button>
                  </>
                )}
              </Box>
            ) : (
              <Alert severity="error">
                {error ?? "認証リクエストが見つかりませんでした。"}
              </Alert>
            )}
          </CardContent>
        </Card>
      </Container>
    </BankLayout>
  );
}

export default WalletConfirmPage;
