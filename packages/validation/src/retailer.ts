import { z } from "zod";

export const STORE_TYPES = [
  "Supermarket",
  "Provision store",
  "Pharmacy",
  "Wholesaler",
  "Open market stall",
  "Other",
] as const;

/** Business details a Super Admin checks before they apply. The RC number is only for registered businesses. */
export const retailerProfileSchema = z.object({
  business: z.string().trim().min(2, "Enter your business name").max(160, "Name is too long"),
  storeType: z.enum(STORE_TYPES, { error: "Choose your type of store" }),
  rcNumber: z
    .string()
    .trim()
    .min(3, "Enter your CAC registration (RC) number")
    .max(20, "That RC number is too long")
    .regex(/^[A-Za-z0-9 -]+$/, "Use letters, numbers and dashes only")
    .optional(),
});
export type RetailerProfileInput = z.input<typeof retailerProfileSchema>;

/**
 * Step 3 of retailer sign-up: the business application a Super Admin reviews. The state and LGA
 * pair is checked against the full list in the web app (the list lives there).
 * A registered business gives its RC number; an open market stall may not have one.
 */
export const retailerApplicationSchema = z
  .object({
    business: z.string().trim().min(2, "Enter your business name").max(160, "Name is too long"),
    rcNumber: z
      .string()
      .trim()
      .max(20, "That RC number is too long")
      .regex(/^[A-Za-z0-9 -]*$/, "Use letters, numbers and dashes only"),
    storeType: z.enum(STORE_TYPES, { error: "Choose your type of business" }),
    contactName: z
      .string()
      .trim()
      .min(2, "Enter the contact person's full name")
      .max(120, "Name is too long"),
    address: z.string().trim().min(3, "Enter the street address").max(200, "Address is too long"),
    state: z.string().trim().min(1, "Choose a state"),
    lga: z.string().trim().min(1, "Choose a local government area"),
  })
  .superRefine((data, ctx) => {
    if (data.storeType !== "Open market stall" && data.rcNumber.length < 3) {
      ctx.addIssue({
        code: "custom",
        path: ["rcNumber"],
        message: "Enter your CAC registration (RC) number",
      });
    }
  });
export type RetailerApplicationInput = z.input<typeof retailerApplicationSchema>;
export type RetailerApplicationData = z.output<typeof retailerApplicationSchema>;
