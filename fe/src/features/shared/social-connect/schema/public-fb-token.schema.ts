import { z } from "zod";
import { validator } from "@/src/core/lib/validations";

export const publicFbTokenSchema = z.object({
  user_token: validator.string(
    "Vui lòng dán Meta User Access Token hoặc Page Token hợp lệ",
    10,
    4096
  ),
});

export type PublicFbTokenFormValues = z.infer<typeof publicFbTokenSchema>;
