import React from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createBrowserHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { Toaster } from "sonner";

import { CaseProvider } from "@/lib/case/store";
import { MODULES } from "@/lib/case/progress";
import type { Tab } from "@/components/nav";
import { EarthHome } from "@/components/home/earth/EarthHome";
import { Privacy } from "@/components/site/Privacy";
import { About } from "@/components/site/About";
import { AccountDeleted } from "@/components/site/AccountDeleted";
import { AuthResult } from "@/components/auth/AuthResult";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { Workspace } from "@/components/app/Workspace";
import { ProofCheck } from "@/components/proof/ProofCheck";
import { FamiliesPage } from "@/components/helper/FamiliesPage";
import { AskSaathi } from "@/components/site/AskSaathi";
import { ConnectionBanner } from "@/components/site/ConnectionBanner";
import { LanguageGate } from "@/components/shared/LanguageGate";
import "@/styles.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

function AppShell() {
  return (
    <QueryClientProvider client={queryClient}>
      <CaseProvider>
        <ConnectionBanner />
        <Outlet />
        <AskSaathi />
        <Toaster position="bottom-right" richColors />
        <LanguageGate />
      </CaseProvider>
    </QueryClientProvider>
  );
}

const rootRoute = createRootRoute({ component: AppShell });

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: EarthHome,
});

const validTabs = ["overview", ...MODULES] as Tab[];
const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/app",
  validateSearch: (search: Record<string, unknown>) => ({
    tab: validTabs.includes(search.tab as Tab) ? (search.tab as Tab) : "overview",
    case: typeof search.case === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(search.case) ? search.case : undefined,
  }),
  component: AppScreen,
});

function AppScreen() {
  const { tab } = appRoute.useSearch();
  return <Workspace tab={tab} />;
}

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  validateSearch: (search: Record<string, unknown>) => ({
    guest: search.guest === 1 || search.guest === "1" ? 1 : undefined,
  }),
  component: LoginScreenPage,
});

function LoginScreenPage() {
  const { guest } = loginRoute.useSearch();
  return <LoginScreen startAsGuest={guest === 1} />;
}

const authRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/auth/$kind",
  component: function AuthPage() {
    return <AuthResult kind={authRoute.useParams().kind} />;
  },
});

const helperRoute = createRoute({ getParentRoute: () => rootRoute, path: "/helper", component: FamiliesPage });
const proofRoute = createRoute({ getParentRoute: () => rootRoute, path: "/check", component: ProofCheck });
const privacyRoute = createRoute({ getParentRoute: () => rootRoute, path: "/privacy", component: Privacy });
const aboutRoute = createRoute({ getParentRoute: () => rootRoute, path: "/about", component: About });
const deletedRoute = createRoute({ getParentRoute: () => rootRoute, path: "/account-deleted", component: AccountDeleted });

const routeTree = rootRoute.addChildren([homeRoute, loginRoute, appRoute, authRoute, privacyRoute, aboutRoute, deletedRoute, helperRoute, proofRoute]);
const router = createRouter({
  routeTree,
  history: createBrowserHistory(),
  scrollRestoration: true,
  defaultPreloadStaleTime: 0,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

function App() {
  return <RouterProvider router={router} />;
}

const root = document.getElementById("root");
if (!root) throw new Error("Gram Saathi root element is missing.");
createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
