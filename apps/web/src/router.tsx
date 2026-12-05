import { createRootRoute, createRoute, createRouter, Outlet, redirect } from "@tanstack/react-router";
import { api } from "./lib/api";
import { BoardPage } from "./pages/BoardPage";
import { LoginPage } from "./pages/LoginPage";
import { SetupPage } from "./pages/SetupPage";

/**
 * The server gates every page before sending HTML (apps/server/src/pages.ts). These checks repeat
 * it for navigation inside the app, so a page never renders for someone who can't see it.
 */
async function setupRequired(): Promise<boolean> {
  const res = await api.access.$get();
  return (await res.json()).setupRequired;
}

const rootRoute = createRootRoute({ component: Outlet });

const setupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/setup",
  beforeLoad: async () => {
    if (!(await setupRequired())) throw redirect({ to: "/login" });
  },
  component: SetupPage,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  validateSearch: (search: Record<string, unknown>): { username?: string; created?: boolean } => ({
    ...(typeof search.username === "string" ? { username: search.username.slice(0, 64) } : {}),
    ...(search.created === true || search.created === "true" ? { created: true } : {}),
  }),
  beforeLoad: async () => {
    if (await setupRequired()) throw redirect({ to: "/setup" });
    const me = await api.me.$get();
    if (me.ok) throw redirect({ to: "/" });
  },
  component: LoginPage,
});

const boardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: async () => {
    const me = await api.me.$get();
    if (!me.ok) throw redirect({ to: "/login" });
    const { username } = await me.json();
    return { username };
  },
  component: BoardPage,
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([boardRoute, loginRoute, setupRoute]),
  defaultPreload: false,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
