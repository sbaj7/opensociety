import variant from "@jitl/quickjs-wasmfile-release-sync";
import {
  newQuickJSWASMModuleFromVariant,
  newVariant,
} from "quickjs-emscripten-core";
export async function sandbox(wasmModule) {
  const Q = await newQuickJSWASMModuleFromVariant(
    wasmModule ? newVariant(variant, { wasmModule }) : variant,
  );
  return (source, input, rule = false) => {
    const rt = Q.newRuntime();
    rt.setMemoryLimit(2 * 1024 * 1024);
    rt.setMaxStackSize(96 * 1024);
    // Bound interpreter work by interrupt count even when the host clock is frozen.
    let fuel = 8;
    rt.setInterruptHandler(() => --fuel < 0);
    const ctx = rt.newContext();
    try {
      const result = ctx.evalCode(
        '"use strict"; JSON.stringify((' +
          source +
          "\n)(JSON.parse(" +
          JSON.stringify(JSON.stringify(input)) +
          ")))",
        "world.js",
        { type: "global" },
      );
      if (result.error) {
        result.error.dispose();
        throw Error("Script error or budget exceeded");
      }
      const handle = result.value;
      try {
        if (ctx.typeof(handle) !== "string") throw Error("Expected JSON");
        const raw = ctx.getString(handle);
        if (raw.length > (rule ? 32768 : 12288))
          throw Error("Output too large");
        return JSON.parse(raw);
      } finally {
        handle.dispose();
      }
    } finally {
      ctx.dispose();
      rt.dispose();
    }
  };
}
