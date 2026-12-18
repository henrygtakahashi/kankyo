/**
 * Every UI component Kankyō uses, in each state it uses, for the CSP test (ticket 05). Built like
 * production and served with Kankyō's own headers. Not part of the shipped app.
 * `?canary` adds one inline <style> element, so the test can prove it sees violations.
 */
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/martian-mono";
import "../../src/index.css";
import type { BoardWidget } from "@kankyo/core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Alert } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { UiProviders } from "../../src/providers";
import { LogOutEverywhere } from "../../src/features/auth";
import { ThemeSwitch } from "../../src/components/theme-switch";
import { ActivityList } from "../../src/features/activity";
import { PiholeActions, Widget } from "../../src/features/board";
import { piholeBoardWidget } from "../../src/features/board/testing/pihole-board-widget";
import { InstanceList } from "../../src/features/instances";

const NOW = Date.UTC(2026, 11, 5, 12, 0, 0);

if (new URLSearchParams(location.search).has("canary")) {
  const style = document.createElement("style");
  style.textContent = "body { outline: 1px solid red }";
  document.head.append(style);
}

function Gallery() {
  return (
    <main className="grid gap-6 p-6" data-ready="true">
      <section
        aria-label="Buttons"
        className="flex flex-wrap items-center gap-3"
      >
        <Button>Primary</Button>
        <Button aria-busy="true">Primary busy</Button>
        <Button disabled>Primary disabled</Button>
        <Button variant="quiet">Quiet</Button>
        <Button variant="quiet" disabled>
          Quiet disabled
        </Button>
        <Button variant="link">Link</Button>
        <Button variant="action">Action</Button>
        <Button variant="action" disabled>
          Action disabled
        </Button>
        <Button variant="resume">Resume</Button>
        <Button variant="resume" disabled>
          Resume disabled
        </Button>
        <Button variant="danger">Danger</Button>
      </section>
      <section aria-label="Fields" className="grid max-w-sm gap-2">
        <Label htmlFor="g-name">Name</Label>
        <Input id="g-name" name="name" />
        <Label htmlFor="g-bad">Invalid</Label>
        <Input id="g-bad" name="bad" aria-invalid="true" />
      </section>
      <Alert>Something went wrong.</Alert>
      <section aria-label="Badges" className="flex gap-3">
        <Badge tone="ok">ok</Badge>
        <Badge tone="danger">down</Badge>
        <Badge tone="muted">unknown</Badge>
      </section>
      <Card className="p-4">A card</Card>
      <Card
        render={<article />}
        aria-label="A card as an article"
        className="p-4"
      >
        An article card
      </Card>
      <section aria-label="Switches" className="flex items-center gap-3">
        <Switch aria-label="Allow Actions" />
        <Switch aria-label="Switch disabled" defaultChecked disabled />
      </section>
      <ThemeSwitch />
      <LogOutEverywhere endOthers={() => Promise.resolve(2)} />
      {/* Opened and closed by the test, so it runs with its scroll lock and focus trap active. */}
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="danger" />}>
          Delete Instance
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogTitle>Delete Pi-hole?</AlertDialogTitle>
          <AlertDialogDescription>
            Its saved app password is deleted with it.
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="quiet" />}>
              Cancel
            </AlertDialogClose>
            <Button variant="danger">Delete Instance</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Last, so it doesn't push the dialog's trigger out of the test's viewport. */}
      <GalleryWidget
        onRemove={() => undefined}
        widget={(() => {
          const w = piholeBoardWidget(
            { blocking: { value: "paused", remainingSeconds: 360 }, queriesTotal: 22248, percentBlocked: 7.8 },
            { status: "down", statusDetail: "certificate_changed", snapshotTakenAt: NOW - 240_000, instance: { name: "Basement Pi-hole", actionsEnabled: false } },
          );
          return {
            ...w,
            dataPoints: [...w.dataPoints, { key: "upstream_latency", position: 3, placeholder: true as const }],
            actions: [...w.actions, { key: "flush_cache", position: 2, placeholder: true as const }],
          };
        })()}
      />
      {/* Actions on, paused, after a failed Resume. */}
      <GalleryWidget
        failure="Resume failed: instance unreachable."
        widget={piholeBoardWidget(
          { blocking: { value: "paused", remainingSeconds: 293 }, queriesTotal: 22248, percentBlocked: 7.8 },
          { title: "DNS with Actions", snapshotTakenAt: NOW - 3_000, instance: { id: "i2", name: "Basement Pi-hole", actionsEnabled: true } },
        )}
      />
      {/* Live Statuses: ok, down, and checking… with no data yet. */}
      <InstanceList
        now={NOW}
        instances={(["i1", "i2", "i3"] as const).map((id, i) => ({
          id,
          app: "pihole",
          name: ["Basement Pi-hole", "Attic Pi-hole", "Garage Pi-hole"][i]!,
          url: "https://10.0.0.2",
          actionsEnabled: false,
          certificateFingerprint: null,
          credentialSavedAt: NOW / 1000 - 86_400,
          lastTest: { at: NOW / 1000 - 86_400, result: i === 1 ? "unreachable" : "ok" },
        }))}
        statuses={[
          { instanceId: "i1", status: "ok", statusDetail: null, snapshotTakenAt: NOW - 12_000 },
          { instanceId: "i2", status: "down", statusDetail: null, snapshotTakenAt: NOW - 240_000 },
          { instanceId: "i3", status: "unknown", statusDetail: null, snapshotTakenAt: null },
        ]}
      />
      <ActivityList
        now={NOW}
        loadMore={() => Promise.resolve("failed")}
        initial={{
          more: true,
          entries: [
            {
              id: 3,
              at: NOW / 1000 - 60,
              username: "owner",
              device: "web",
              app: "pihole",
              instanceName: "Basement Pi-hole",
              action: "resume_blocking",
              params: {},
              result: "error",
              errorMessage: "instance unreachable",
            },
            {
              id: 2,
              at: NOW / 1000 - 120,
              username: "owner",
              device: "web",
              app: "pihole",
              instanceName: "Basement Pi-hole",
              action: "pause_blocking",
              params: { duration_minutes: 5 },
              result: "ok",
              errorMessage: null,
            },
            {
              id: 1,
              at: NOW / 1000 - 3 * 86_400,
              username: "owner",
              device: "web",
              app: null,
              instanceName: null,
              action: "log_out_everywhere",
              params: { ended: 1 },
              result: "ok",
              errorMessage: null,
            },
          ],
        }}
      />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <UiProviders>
      <Gallery />
    </UiProviders>
  </StrictMode>,
);

/** A Pi-hole Widget as the Board draws it, with its Actions row. */
function GalleryWidget({ widget, failure, onRemove }: { widget: BoardWidget; failure?: string; onRemove?: () => void }) {
  return (
    <Widget
      widget={widget}
      now={NOW}
      onRemove={onRemove}
      actions={<PiholeActions widget={widget} failure={failure} onPause={() => undefined} onResume={() => undefined} />}
    />
  );
}
