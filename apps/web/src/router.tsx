import { createRootRoute, createRoute, createRouter, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { api } from "./lib/api";
import { ActivityPage, loadActivity } from "./features/activity";
import { LoginPage, SetupPage } from "./features/auth";
import { BoardPage, loadBoard } from "./features/board";
import { AddInstancePage, InstancePage, InstancesPage, loadInstance, loadInstances, loadStatuses } from "./features/instances";

/**
 * The server gates every page before sending HTML (apps/server/src/features/web-app/pages.ts). These checks repeat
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

/** Every signed-in page: no session sends the browser to the login page. */
async function signedIn(): Promise<{ username: string }> {
  const me = await api.me.$get();
  if (!me.ok) throw redirect({ to: "/login" });
  const { username } = await me.json();
  return { username };
}

const boardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: signedIn,
  loader: () => loadBoard(),
  component: function BoardRoute() {
    const { username } = boardRoute.useRouteContext();
    return <BoardPage username={username} initial={boardRoute.useLoaderData()} />;
  },
});

const instancesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/instances",
  beforeLoad: signedIn,
  loader: async () => {
    const [instances, statuses] = await Promise.all([loadInstances(), loadStatuses()]);
    return { instances, statuses };
  },
  component: function Instances() {
    const { username } = instancesRoute.useRouteContext();
    const { instances, statuses } = instancesRoute.useLoaderData();
    return <InstancesPage username={username} instances={instances} statuses={statuses} />;
  },
});

const addInstanceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/instances/new",
  beforeLoad: signedIn,
  component: function AddInstance() {
    const { username } = addInstanceRoute.useRouteContext();
    const navigate = useNavigate();
    return (
      <AddInstancePage
        username={username}
        onSaved={(instance) => void navigate({ to: "/instances/$id", params: { id: instance.id } })}
      />
    );
  },
});

const instanceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/instances/$id",
  // ?review=certificate: arrived from the Board's "Review the certificate".
  validateSearch: (search: Record<string, unknown>): { review?: "certificate" } =>
    search.review === "certificate" ? { review: "certificate" } : {},
  beforeLoad: signedIn,
  loader: async ({ params }) => {
    const [instance, statuses] = await Promise.all([loadInstance(params.id), loadStatuses()]);
    return { instance, statuses };
  },
  component: function Instance() {
    const { username } = instanceRoute.useRouteContext();
    const navigate = useNavigate();
    const { instance, statuses } = instanceRoute.useLoaderData();
    return (
      <InstancePage
        username={username}
        instance={instance}
        statuses={statuses}
        onDeleted={() => void navigate({ to: "/instances", replace: true })}
        reviewCertificate={instanceRoute.useSearch().review === "certificate"}
      />
    );
  },
});

const activityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/activity",
  beforeLoad: signedIn,
  loader: () => loadActivity(),
  component: function Activity() {
    const { username } = activityRoute.useRouteContext();
    return <ActivityPage username={username} initial={activityRoute.useLoaderData()} />;
  },
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([boardRoute, instancesRoute, activityRoute, addInstanceRoute, instanceRoute, loginRoute, setupRoute]),
  defaultPreload: false,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
