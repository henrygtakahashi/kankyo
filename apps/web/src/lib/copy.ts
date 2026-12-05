import { PASSWORD_MIN_LENGTH } from "@kankyo/core";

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
    passwordLabel: "App password",
    passwordHint: "In Pi-hole: Settings, Web interface / API, Configure app password. Kankyō encrypts it and never shows it again.",
    nameLabel: "Name",
    nameHint: "How it appears on the Board. Leave empty to use the App’s name.",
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
    replaceTitle: "Replace the app password",
    replaceHint: "Kankyō tests the new one before it replaces the saved one.",
    newPasswordLabel: "New app password",
    replace: "Replace password",
    replaceAnyway: "Replace anyway",
    replaced: "App password replaced.",
    renameTitle: "Name",
    rename: "Rename",
    renamed: "Renamed.",
    actionsTitle: "Actions",
    actionsLabel: "Allow Actions",
    actionsHint: "Lets the Board change this Instance, such as pausing blocking. Off until you turn it on.",
    actionsOn: "Actions are allowed.",
    actionsOff: "Actions are off.",
    deleteTitle: "Delete",
    deleteHint: "Removes the Instance and its saved app password from Kankyō. Pi-hole itself is not changed.",
    delete: "Delete Instance",
    deleteConfirmTitle: (name: string) => `Delete ${name}?`,
    deleteConfirmBody: "Its saved app password is deleted with it. This can’t be undone.",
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
    },
    /** A test's outcome as a sentence, with what to do next. */
    outcome: {
      ok: "Connected. The app password works.",
      credential_rejected: (app: string) => `${app} rejected the app password. Check it, or create a new one in ${app}.`,
      unreachable: (app: string) => `No answer. Check the URL and that ${app} is running. You can save it anyway; it starts down.`,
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
