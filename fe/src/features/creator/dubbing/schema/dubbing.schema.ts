import { z } from "zod";
import { validator } from "@/src/core/lib/validations";

export const editVideoUrlSchema = z.object({
  url: validator
    .string("Vui lòng dán đường link video hợp lệ", 6, 1000)
    .refine(
      (val) => val.startsWith("http://") || val.startsWith("https://"),
      "Đường link video phải bắt đầu bằng http:// hoặc https://"
    ),
});
