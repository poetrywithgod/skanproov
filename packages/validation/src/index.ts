import { z } from "zod";

/** Outcome of a consumer scan. Rules for reaching a verdict live in @skanproov/core. */
export const verdictSchema = z.enum(["genuine", "not_verified"]);
export type Verdict = z.infer<typeof verdictSchema>;

export * from "./auth";
export * from "./retailer";
export * from "./manufacturer";
export * from "./product";
export * from "./batch";
export * from "./codes";
export * from "./team";
export * from "./settings";
export * from "./recall";
export * from "./fraud";
export * from "./applications";
export * from "./billing";
export * from "./staff";
