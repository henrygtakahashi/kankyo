# Kankyō

A self-hosted dashboard for one homelab: it reads data from the homelab's apps, shows it on a configurable Board, and triggers actions on those apps.

## Apps and connections

**App**:
A piece of homelab software, or a machine in the homelab, that Kankyō knows how to talk to, such as Pi-hole, Syncthing or Host.
_Avoid_: Service, application type

**Host**:
The App for a homelab machine itself: its processor, memory, disks, temperature and network. Read-only: it has no Actions.
_Avoid_: Server, system, node, machine metrics

**Integration**:
Kankyō's built-in support for one App: the Data points it can read and the Actions it can perform. Exactly one per App; it ships with Kankyō and the user never creates one.
_Avoid_: Adapter, plugin, connector

**Instance**:
One running copy of an App that the user has connected Kankyō to, identified by its URL and Credential and given a name by the user.
_Avoid_: Integration, connection, service, server

**Credential**:
The secret Kankyō uses to authenticate to one Instance. Each Instance has exactly one; changing it means replacing it.
_Avoid_: Password (it may be an API key), login

**Link**:
A named URL to an App Kankyō doesn't integrate with. It has no Credential, Status or Snapshot.
_Avoid_: Bookmark, shortcut

## Capabilities

**Capability**:
Something an Integration offers: either a Data point or an Action.

**Data point**:
A value Kankyō can read from an Instance, such as total queries or blocking status. Reading never changes the Instance.
_Avoid_: Metric, item, field, stat

**Action**:
An operation that changes an Instance's state, such as pausing blocking. A read is never an Action.
_Avoid_: Command, operation, button

**Risk level**:
How careful the user must be before running an Action: safe (runs immediately), confirm (asks first) or dangerous (asks for typed confirmation and is never shown on a Widget).
_Avoid_: Severity, danger level

**Audit entry**:
The unchangeable record of one attempted Action or one account event (such as "log out everywhere"): what, when, by whom, from which device, the parameters, the result (ok, error or denied), and, for an Action, the Instance's name and App as they were at that moment. An account event has no Instance or App. Kept for 90 days, then deleted by a daily cleanup.
_Avoid_: Log line, event, history

## State

**Status**:
Kankyō's current view of whether it can reach an Instance: ok, down (unreachable) or auth_error (Credential rejected).
_Avoid_: State, health (for a single Instance)

**Health**:
The combined Status of all Instances: the answer to "is everything OK?".
_Avoid_: Overall status

**Attention**:
A reading that crosses a threshold its Integration declares, such as a disk above 90 % full. It is separate from Status: an Instance can be ok and still need attention.
_Avoid_: Warning, alert, alarm

**Snapshot**:
The most recent successful read of an Instance's Data points, together with when it was taken.
_Avoid_: Cache, last state, data

## Board

**Board**:
The configurable grid of Widgets the user sees on opening Kankyō. There is exactly one.
_Avoid_: Dashboard, home screen, layout, page

**Widget**:
A card on the Board showing the Data points and Actions chosen from exactly one Instance.
_Avoid_: Card, tile, panel

**Display**:
How one Data point is drawn inside a Widget: number, status badge or list, limited by the kind of value it is.
_Avoid_: Visualization, format, view

**Default Widget**:
The Widget Kankyō creates when an Instance is saved, using the selection its Integration suggests.
