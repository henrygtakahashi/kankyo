import { useNavigate } from "@tanstack/react-router";
import { api, attempt } from "./api";

/** Logs out: the server deletes the session, then the browser goes to the login page. */
export function useLogOut(): () => Promise<void> {
  const navigate = useNavigate();
  return async () => {
    await attempt(() => api.logout.$post());
    void navigate({ to: "/login", replace: true });
  };
}
