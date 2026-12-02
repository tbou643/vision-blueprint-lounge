// Replaces the database client while pages are rendered at build time.
// Rendering must not talk to the backend; any access here is a bug and fails the build.
export const supabase = new Proxy(
  {},
  {
    get(_target, prop) {
      throw new Error(`Database client accessed during prerender (supabase.${String(prop)})`);
    },
  },
);
