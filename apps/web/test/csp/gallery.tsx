/**
 * Every UI component Kankyō uses, in each state it uses, for the CSP test (ticket 05). Built like
 * production and served with Kankyō's own headers. Not part of the shipped app.
 * `?canary` adds one inline <style> element, so the test can prove it sees violations.
 */
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/martian-mono";
import "../../src/index.css";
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

if (new URLSearchParams(location.search).has("canary")) {
  const style = document.createElement("style");
  style.textContent = "body { outline: 1px solid red }";
  document.head.append(style);
}

function Gallery() {
  return (
    <main className="grid gap-6 p-6" data-ready="true">
      <section aria-label="Buttons" className="flex flex-wrap items-center gap-3">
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
      <Card render={<article />} aria-label="A card as an article" className="p-4">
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
        <AlertDialogTrigger render={<Button variant="danger" />}>Delete Instance</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogTitle>Delete Pi-hole?</AlertDialogTitle>
          <AlertDialogDescription>Its saved app password is deleted with it.</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="quiet" />}>Cancel</AlertDialogClose>
            <Button variant="danger">Delete Instance</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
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
