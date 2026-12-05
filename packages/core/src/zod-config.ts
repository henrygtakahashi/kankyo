import { config } from "zod";

// Kankyō's CSP has no 'unsafe-eval' (ticket 04). Zod 4 would otherwise probe for eval with
// Function("") once, which the browser reports as a CSP violation. Imported first by every
// module that defines schemas, so it runs before any schema exists.
config({ jitless: true });
