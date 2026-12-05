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
