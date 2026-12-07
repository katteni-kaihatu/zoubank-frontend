import {
  Card,
  CardContent,
  Typography,
  Button,
  Container,
} from "@mui/material";
import { BankLayout } from "@/components/BankLayout";
import React, { useEffect } from "react";
import { useApi } from "@/contexts/Api";
import { useApplication } from "@/contexts/Application";
import { useRouter } from "next/router";
import { authOrigin } from "@/lib/config";

function LoginPage() {
  const app = useApplication();
  const { reloadUserInfo } = app;
  const api = useApi();
  const router = useRouter();

  const handleLogin = () => {
    const url = new URL("/", authOrigin);
    url.searchParams.set("link", new URL("/login", location.origin).href);
    url.searchParams.set("linkType", "REDIRECT");
    location.href = url.href;
  };

  // リダイレクトされて戻ってきて、QueryにRLTokenがあるとき、ログイン処理を行う
  useEffect(() => {
    const url = new URL(location.href);
    const RLToken = url.searchParams.get("RLToken");
    if (RLToken) {
      // urlからRLTokenをけす
      url.searchParams.delete("RLToken");
      history.replaceState(null, "", url.toString());
      api.login(RLToken).then(async (result) => {
        if (result) {
          await reloadUserInfo();
          const redirectPath = localStorage.getItem("redirectPath");
          localStorage.removeItem("redirectPath");
          const target = new URL(redirectPath || "/", location.origin);
          await router.replace(
            target.origin === location.origin && target.pathname !== "/login"
              ? target.pathname + target.search + target.hash
              : "/",
          );
        }
      });
    }
  }, [api, router, reloadUserInfo]);

  if (!app.appReady) return <></>;

  return (
    <BankLayout
      title="ログイン"
      description="KokoAuthのアカウントで🐘銀行をご利用いただけます。"
      publicPage
    >
      <Container maxWidth="xs" sx={{ paddingTop: 3 }}>
        <Card>
          <CardContent
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center", // 中央揃え
            }}
          >
            <Typography variant="h5" component="div" sx={{ mb: 2 }}>
              ログイン
            </Typography>
            <Button variant="contained" onClick={handleLogin}>
              KokoAuthでログイン
            </Button>
          </CardContent>
        </Card>
      </Container>
    </BankLayout>
  );
}

export default LoginPage;
