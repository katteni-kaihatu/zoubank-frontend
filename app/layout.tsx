"use client";

import "./global.css";
import "@fontsource/noto-sans-jp/400.css";
import "@fontsource/noto-sans-jp/500.css";
import "@fontsource/noto-sans-jp/700.css";
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";

const theme = createTheme({
  palette: {
    primary: { main: "#244b61", dark: "#17364b" },
    secondary: { main: "#17364b" },
    background: { default: "#f7f8f9", paper: "#ffffff" },
    text: { primary: "#28343c", secondary: "#616b72" },
    divider: "#dfe3e6",
  },
  typography: {
    fontFamily:
      '"Noto Sans JP", "Yu Gothic UI", "Hiragino Kaku Gothic ProN", sans-serif',
    button: { textTransform: "none", fontWeight: 500 },
  },
  shape: { borderRadius: 6 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { minHeight: 44, borderRadius: 6, paddingInline: 20 },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: { root: { backgroundColor: "#fff", borderRadius: 6 } },
    },
  },
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
