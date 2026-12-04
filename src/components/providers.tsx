"use client";

import { RainbowKitProvider, darkTheme, lightTheme } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { WagmiProvider } from "wagmi";
import { ProfileProvider } from "@/components/profile-card";
import { ThemeProvider, useTheme } from "@/components/theme";
import { config } from "@/lib/wagmi";
import "@rainbow-me/rainbowkit/styles.css";

const kit = {
  accentColor: "#c6f000",
  accentColorForeground: "#111318",
  borderRadius: "large" as const,
  overlayBlur: "small" as const,
};

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <ThemeProvider>
      <WagmiProvider config={config}>
        <QueryClientProvider client={queryClient}>
          <ThemedKit>
            <ProfileProvider>{children}</ProfileProvider>
          </ThemedKit>
        </QueryClientProvider>
      </WagmiProvider>
    </ThemeProvider>
  );
}

function ThemedKit({ children }: { children: ReactNode }) {
  const { theme } = useTheme();

  return (
    <RainbowKitProvider theme={theme === "light" ? lightTheme(kit) : darkTheme(kit)}>
      {children}
    </RainbowKitProvider>
  );
}
