import { PASSWORD_MIN_LENGTH, type AppKey } from "@kankyo/core";

/**
 * Every interface string, in one place so it can be translated later. Voice: terse and factual,
 * no exclamation marks (PRODUCT.md). Values are whole sentences, never fragments to concatenate.
 */
export const copy = {
  brand: "Kankyō",
  brandJa: "環境",
  stepOf: (step: number, total: number) => `${String(step).padStart(2, "0")}/${String(total).padStart(2, "0")}`,
  footLocal: "Local to this homelab",
  theme: { label: "Theme", system: "System", light: "Light", dark: "Dark" },

  setup: {
    codeTitle: "Claim this Kankyō",
    codeLede: "Kankyō printed a setup code in its log when it started. Only someone with access to the host can read it.",
    codeLabel: "Setup code",
    codeHint: "Run {command}, or read the terminal that started it. A restart prints a new code.",
    codeHintCommand: "docker logs kankyo",
    continue: "Continue",
    checking: "Checking…",
    ownerTitle: "Create the owner",
    ownerLede: "This is the only account. You’ll sign in with it on every device.",
    usernameLabel: "Username",
    passwordLabel: "Password",
    passwordHint: `At least ${PASSWORD_MIN_LENGTH} characters. There is no reset, so store it in a password manager.`,
    repeatLabel: "Repeat password",
    create: "Create owner",
    creating: "Creating…",
    back: "Use a different code",
  },

  login: {
    title: "Sign in",
    lede: "Kankyō has one owner.",
    created: "Owner created. Sign in to continue.",
    usernameLabel: "Username",
    passwordLabel: "Password",
    submit: "Sign in",
    submitting: "Signing in…",
    rateLimited: (minutes: number) =>
      `Too many failed sign-ins from this device. Try again in ${minutes === 1 ? "1 minute" : `${minutes} minutes`}.`,
  },

  shell: {
    navBoard: "Board",
    navInstances: "Instances",
    navActivity: "Activity",
    signedInAs: (username: string) => `Signed in as ${username}`,
    logout: "Log out",
  },

  board: {
    title: "Board",
    instances: (n: number) => (n === 1 ? "1 Instance" : `${n} Instances`),
    asOf: "as of",
    emptyTitle: "No Instances yet",
    emptyBody: "Widgets appear here once an Instance is added.",
    addInstance: "Add Instance",
    /** Why an Action didn't work, as the Widget says it: the same words the Audit entry keeps. */
    actionVerb: { pause_blocking: "Pause", resume_blocking: "Resume" } as Record<string, string>,
    actionReason: {
      unreachable: "instance unreachable",
      credential_rejected: "password rejected",
      certificate_changed: "certificate changed",
      unexpected_answer: "unexpected answer from the instance",
    } as Record<string, string>,
    actionFailed: (verb: string, reason: string) => `${verb} failed: ${reason}.`,
    actionDenied: (verb: string) => `${verb} refused: Actions are switched off for this Instance.`,
    actionUnanswered: (verb: string) => `${verb} failed: Kankyō didn't answer.`,
  },

  activity: {
    title: "Activity",
    lede: "Every Action and account event, newest first. Kept for 90 days; nothing here can be changed.",
    listName: "Audit entries",
    emptyTitle: "No activity yet",
    emptyBody: "Pausing or resuming an Instance, and logging out everywhere, are recorded here.",
    result: { ok: "ok", error: "error", denied: "denied" },
    denied: "Actions were switched off",
    /** Account events, which no Integration declares. */
    events: { log_out_everywhere: "Log out everywhere" } as Record<string, string>,
    minutes: (n: number) => `${n} min`,
    otherSessions: (n: number) => (n === 1 ? "1 other session" : `${n} other sessions`),
    showMore: "Show more",
    loading: "Loading…",
    failed: "Kankyō didn't answer. Try again.",
    loadFailed: "Kankyō didn't answer, so the activity couldn't be shown. Reload the page to try again.",
  },

  instances: {
    title: "Instances",
    lede: "Each Instance is one running App that Kankyō reads and acts on.",
    add: "Add Instance",
    addTitle: "Add an Instance",
    addLede: "Kankyō tests the connection before it saves anything.",
    emptyTitle: "No Instances yet",
    emptyBody: "Add one to see its Data points on the Board.",
    appLabel: "App",
    urlLabel: "URL",
    urlHint: "Its address on your network, such as http://192.168.1.2 or https://pihole.home.arpa.",
    urlInvalid: "Use an address that starts with http:// or https://, with no user name in it.",
    /** The Credential field's label comes from the App's declaration ("App password", "Password"). */
    passwordHint: {
      pihole: "In Pi-hole: Settings, Web interface / API, Configure app password. Kankyō encrypts it and never shows it again.",
      host: "The password for the user kankyo in node_exporter’s web config (docs/deployment.md). Kankyō encrypts it and never shows it again.",
    } satisfies Record<AppKey, string>,
    nameLabel: "Name",
    /** For an App with a default name, and for one the owner must name. */
    nameHint: "How it appears on the Board. Leave empty to use the App’s name.",
    nameHintRequired: "How it appears on the Board, such as the machine’s name.",
    namePlaceholder: "server",
    nameRequired: "Give it a name, such as the machine’s name.",
    test: "Test connection",
    testing: "Testing…",
    save: "Save Instance",
    saving: "Saving…",
    saveAnyway: "Save anyway",
    trust: "Trust this certificate",
    fingerprintLabel: "SHA-256 fingerprint",
    lastTest: "Last test",
    testAgain: "Test again",
    neverTested: "not tested",
    testedAt: "at",
    passwordSavedOn: "Password saved on",
    certificatePinned: "Trusted certificate",
    /** Side by side when the pinned certificate changed. */
    certificates: "Certificates",
    certificateTrusted: "Trusted",
    certificatePresented: "Presented now",
    connection: "Connection",
    replaceTitle: { pihole: "Replace the app password", host: "Replace the password" } satisfies Record<AppKey, string>,
    replaceHint: "Kankyō tests the new one before it replaces the saved one.",
    newPasswordLabel: { pihole: "New app password", host: "New password" } satisfies Record<AppKey, string>,
    replace: "Replace password",
    replaceAnyway: "Replace anyway",
    replaced: { pihole: "App password replaced.", host: "Password replaced." } satisfies Record<AppKey, string>,
    renameTitle: "Name",
    rename: "Rename",
    renamed: "Renamed.",
    actionsTitle: "Actions",
    actionsLabel: "Allow Actions",
    actionsHint: "Lets the Board change this Instance, such as pausing blocking. Off until you turn it on.",
    actionsOn: "Actions are allowed.",
    actionsOff: "Actions are off.",
    deleteTitle: "Delete",
    deleteHint: {
      pihole: "Removes the Instance and its saved app password from Kankyō. Pi-hole itself is not changed.",
      host: "Removes the Instance and its saved password from Kankyō. node_exporter itself is not changed.",
    } satisfies Record<AppKey, string>,
    delete: "Delete Instance",
    deleteConfirmTitle: (name: string) => `Delete ${name}?`,
    deleteConfirmBody: {
      pihole: "Its saved app password is deleted with it. This can’t be undone.",
      host: "Its saved password is deleted with it. This can’t be undone.",
    } satisfies Record<AppKey, string>,
    cancel: "Cancel",
    deleting: "Deleting…",
    deleteFailed: "Couldn’t delete it. Try again.",
    notFound: "This Instance no longer exists.",
    back: "All Instances",
    failed: "Kankyō couldn’t do that. Its log has the details.",
    /** A test's outcome in a word or two, beside its glyph. */
    result: {
      ok: "ok",
      credential_rejected: "password rejected",
      unreachable: "unreachable",
      untrusted_certificate: "certificate not trusted",
      certificate_changed: "certificate changed",
      unexpected_response: "unexpected answer",
      no_authentication: "no password asked",
    },
    /** A test's outcome as a sentence, with what to do next. */
    outcome: {
      ok: { pihole: "Connected. The app password works.", host: "Connected. The password works." } satisfies Record<AppKey, string>,
      credential_rejected: {
        pihole: "Pi-hole rejected the app password. Check it, or create a new one in Pi-hole.",
        host: "node_exporter rejected the password. Check it against the hash in its web config.",
      } satisfies Record<AppKey, string>,
      unreachable: {
        pihole: "No answer. Check the URL and that Pi-hole is running. You can save it anyway; it starts down.",
        host: "No answer. Check the URL, that node_exporter is running and that the firewall lets Kankyō in. You can save it anyway; it starts down.",
      } satisfies Record<AppKey, string>,
      unexpected_response: {
        pihole: "Something answered, but not as Pi-hole. Check the URL.",
        host: "Something answered, but not as Host. Check the URL and its port, 9100.",
      } satisfies Record<AppKey, string>,
      no_authentication: {
        pihole: "Pi-hole answered without asking for a password. Set one in Pi-hole first.",
        host: "node_exporter answered without asking for a password, so its web config isn’t loaded. Load it first, as docs/deployment.md shows.",
      } satisfies Record<AppKey, string>,
      untrusted_certificate:
        "No certificate authority vouches for this certificate. Trust it only if this fingerprint matches the one on the server.",
      certificate_changed:
        "The certificate is not the one you trusted. Trust the new one only if you replaced it yourself.",
    },
  },

  sessions: {
    logOutEverywhere: "Log out everywhere",
    ended: (n: number) =>
      n === 0 ? "No other sessions." : n === 1 ? "Logged out 1 other session." : `Logged out ${n} other sessions.`,
    failed: "Couldn’t log out the other sessions. Try again.",
  },

  errors: {
    invalid_setup_code: "That code doesn’t match. Use the code from Kankyō’s most recent start.",
    setup_closed: "Setup is already done. Sign in instead.",
    invalid_credentials: "Wrong username or password.",
    rate_limited: "Too many failed sign-ins from this device. Try again in a few minutes.",
    password_too_short: `The password needs at least ${PASSWORD_MIN_LENGTH} characters.`,
    passwords_differ: "The passwords don’t match.",
    invalid_request: "Something in the form isn’t valid. Check each field.",
    unreachable: "Kankyō isn’t answering. Check that it’s running, then try again.",
    unexpected: "Kankyō couldn’t do that. Its log has the details.",
  },
} as const;

export type ErrorKey = keyof typeof copy.errors;
