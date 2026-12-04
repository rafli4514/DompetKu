import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

describe("POST /api/investments/prices", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns 400 for malformed JSON and empty quotes array for empty items", async () => {
    const badRes = await POST(
      new Request("http://localhost/api/investments/prices", {
        method: "POST",
        body: "{bad",
      })
    );
    expect(badRes.status).toBe(400);

    const emptyRes = await POST(
      new Request("http://localhost/api/investments/prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: [] }),
      })
    );
    expect(emptyRes.status).toBe(200);
    const emptyJson = (await emptyRes.json()) as {
      ok: boolean;
      data: { quotes: unknown[] };
    };
    expect(emptyJson.ok).toBe(true);
    expect(emptyJson.data.quotes).toEqual([]);
  });

  it("silently drops SSRF/malicious tickers and unsupported providers without making outbound requests", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      new Request("http://localhost/api/investments/prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [
            {
              id: "inv-ssrf",
              ticker: "http://169.254.169.254/latest",
              provider: "yahoo",
              asset_type: "saham",
            },
            {
              id: "inv-bad-provider",
              ticker: "BBCA.JK",
              provider: "evil_provider",
              asset_type: "saham",
            },
          ],
        }),
      })
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      data: { quotes: unknown[] };
    };
    expect(fetchMock).not.toHaveBeenCalled();
    expect(json.data.quotes).toEqual([]);
  });

  it("resolves a valid Indodax crypto quote in IDR cleanly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ticker: {
              last: "1520000000",
              open: "1500000000",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    const res = await POST(
      new Request("http://localhost/api/investments/prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [
            {
              id: "inv-btc",
              ticker: "btc_idr",
              provider: "indodax",
              asset_type: "kripto",
            },
          ],
        }),
      })
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      data: {
        quotes: Array<{
          id: string;
          priceIdr: number;
          currency: string;
          error?: string;
        }>;
      };
    };
    expect(json.data.quotes).toHaveLength(1);
    expect(json.data.quotes[0].id).toBe("inv-btc");
    expect(json.data.quotes[0].priceIdr).toBe(1_520_000_000);
    expect(json.data.quotes[0].currency).toBe("IDR");
    expect(json.data.quotes[0].error).toBeUndefined();
  });
});
