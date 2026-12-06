import type { InstanceView, StatusesResponse } from "@kankyo/core";
import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PageFoot } from "../../components/page-foot";
import { ShellBar } from "../../components/shell-bar";
import { copy } from "../../lib/copy";
import { useLogOut } from "../../lib/use-log-out";
import { AddInstanceForm } from "./add-instance-form";
import { InstanceList } from "./instance-list";
import { InstanceSettings } from "./instance-settings";
import { addInstanceApi, instanceApi } from "./instances-api";
import { useLiveStatuses } from "./live-status";

function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · ${copy.brand}`;
  }, [title]);
}

/** The frame of the Instance pages: the top bar with Instances current, a column, a quiet foot. */
function InstancesFrame({ username, children }: { username: string; children: ReactNode }) {
  const logout = useLogOut();
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto]">
      <ShellBar username={username} current="instances" onLogout={() => void logout()} />
      <main className="mx-auto w-full max-w-[90rem] px-6 pt-8 pb-12 narrow:px-4">{children}</main>
      <PageFoot />
    </div>
  );
}

function BackToList() {
  return (
    <a href="/instances" className="mb-3 inline-block text-label font-medium text-muted underline decoration-1 underline-offset-[0.2em] hover:text-ink">
      {copy.instances.back}
    </a>
  );
}

function Failed() {
  return <p className="text-pretty text-danger">{copy.instances.failed}</p>;
}

export function InstancesPage({
  username,
  instances,
  statuses: initialStatuses,
}: {
  username: string;
  instances: InstanceView[] | "failed";
  statuses: StatusesResponse | "failed";
}) {
  useTitle(copy.instances.title);
  const { statuses, now } = useLiveStatuses(initialStatuses);
  return (
    <InstancesFrame username={username}>
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4">
        <div className="grid gap-1">
          <h1 className="text-title font-semibold tracking-[-0.015em]">{copy.instances.title}</h1>
          <p className="text-pretty text-muted">{copy.instances.lede}</p>
        </div>
        <Button render={<a href="/instances/new" />} nativeButton={false} className="w-auto">
          {copy.instances.add}
        </Button>
      </div>
      {instances === "failed" ? <Failed /> : <InstanceList instances={instances} statuses={statuses} now={now} />}
    </InstancesFrame>
  );
}

export function AddInstancePage({ username, onSaved }: { username: string; onSaved: (instance: InstanceView) => void }) {
  useTitle(copy.instances.addTitle);
  return (
    <InstancesFrame username={username}>
      <div className="max-w-[34rem]">
        <BackToList />
        <h1 className="text-title font-semibold tracking-[-0.015em]">{copy.instances.addTitle}</h1>
        <p className="mt-1 mb-6 text-pretty text-muted">{copy.instances.addLede}</p>
        <AddInstanceForm port={addInstanceApi} onSaved={onSaved} />
      </div>
    </InstancesFrame>
  );
}

export function InstancePage({
  username,
  instance,
  statuses: initialStatuses,
  onDeleted,
  reviewCertificate = false,
}: {
  username: string;
  instance: InstanceView | "missing" | "failed";
  statuses: StatusesResponse | "failed";
  onDeleted: () => void;
  reviewCertificate?: boolean;
}) {
  useTitle(typeof instance === "string" ? copy.instances.title : instance.name);
  const { statuses, now } = useLiveStatuses(initialStatuses);
  return (
    <InstancesFrame username={username}>
      <div className="max-w-[40rem]">
        <BackToList />
        {instance === "failed" ? (
          <Failed />
        ) : instance === "missing" ? (
          <p className="text-pretty text-ink">{copy.instances.notFound}</p>
        ) : (
          <InstanceSettings
            key={instance.id}
            instance={instance}
            live={statuses?.find((s) => s.instanceId === instance.id)}
            now={now}
            port={instanceApi(instance.id)}
            onDeleted={onDeleted}
            reviewCertificate={reviewCertificate}
          />
        )}
      </div>
    </InstancesFrame>
  );
}
