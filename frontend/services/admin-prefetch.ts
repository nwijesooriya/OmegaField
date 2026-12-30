import { cachedGet } from "./api";

const listParams = { page: 1, limit: 20 };

export function prefetchAdminSection(href: string): Promise<unknown> {
  switch (href) {
    case "/admin/dashboard":
      return cachedGet("/admin/dashboard");
    case "/admin/articles":
      return Promise.all([
        cachedGet("/admin/articles", {
          params: { ...listParams, status: "all", categoryId: "all", search: "" },
        }),
        cachedGet("/categories"),
      ]);
    case "/admin/advertisements":
      return cachedGet("/advertisements", {
        params: { ...listParams, search: "", status: "all", placement: "all" },
      });
    case "/admin/users":
      return cachedGet("/user", {
        params: { ...listParams, search: "", status: "all", role: "all" },
      });
    case "/admin/categories":
      return cachedGet("/categories/admin");
    default:
      return Promise.resolve();
  }
}
