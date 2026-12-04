import { describe, expect, it } from "vitest";
import {
  DEFAULT_DASHBOARD_LAYOUT,
  WIDGET_CATALOG,
  sanitizeDashboardLayout,
  sizeToColSpan,
} from "./dashboard-layout";

describe("sanitizeDashboardLayout", () => {
  it("returns default v2 layout for null or malformed inputs", () => {
    expect(sanitizeDashboardLayout(null)).toEqual(DEFAULT_DASHBOARD_LAYOUT);
    expect(sanitizeDashboardLayout("corrupt")).toEqual(DEFAULT_DASHBOARD_LAYOUT);
  });

  it("migrates legacy v1 layout to v2 defaults while preserving user quickNote (max 2000 chars)", () => {
    const longNote = "A".repeat(2500);
    const migrated = sanitizeDashboardLayout({
      version: 1,
      widgets: [{ id: "net_worth_kpi", visible: false, size: "sm", order: 0 }],
      quickNote: longNote,
    });

    expect(migrated.version).toBe(2);
    expect(migrated.quickNote).toHaveLength(2000);
    expect(migrated.widgets.find((w) => w.id === "net_worth_kpi")?.visible).toBe(true);
  });

  it("deduplicates widgets, drops unknown IDs, repairs invalid sizes, and appends missing catalog widgets", () => {
    const result = sanitizeDashboardLayout({
      version: 2,
      quickNote: "Catatan saya",
      widgets: [
        { id: "cashflow_chart", visible: true, size: "sm", order: 0 }, // sm not allowed -> defaults to full
        { id: "cashflow_chart", visible: false, size: "full", order: 1 }, // duplicate
        { id: "unknown_widget", visible: true, size: "full", order: 2 }, // unknown
        { id: "net_worth_kpi", visible: false, size: "lg", order: 3 },
      ],
    });

    expect(result.widgets).toHaveLength(WIDGET_CATALOG.length);
    expect(result.widgets.find((w) => w.id === "cashflow_chart")?.size).toBe("full");
    expect(result.widgets.find((w) => w.id === "net_worth_kpi")?.visible).toBe(false);
    // Newly added widget like expense_category_bar must be appended automatically
    expect(result.widgets.find((w) => w.id === "expense_category_bar")?.visible).toBe(true);
    // Orders must be contiguous 0..N-1
    expect(result.widgets.map((w) => w.order)).toEqual(
      Array.from({ length: WIDGET_CATALOG.length }, (_, i) => i)
    );
  });
});

describe("sizeToColSpan", () => {
  it("maps widget sizes to responsive grid column spans", () => {
    expect(sizeToColSpan("sm")).toContain("lg:col-span-4");
    expect(sizeToColSpan("md")).toContain("lg:col-span-6");
    expect(sizeToColSpan("lg")).toContain("lg:col-span-8");
    expect(sizeToColSpan("full")).toContain("lg:col-span-12");
  });
});
