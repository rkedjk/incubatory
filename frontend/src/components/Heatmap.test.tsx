import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Heatmap } from "./Heatmap";

describe("Heatmap", () => {
  it("renders resources and dates", () => {
    render(
      <Heatmap
        resources={[
          { id: "incubator:1", name: "Универсальный 1000", kind: "universal_1000", capacity: 1000 }
        ]}
        dates={["2026-03-16", "2026-03-17"]}
        cells={[
          {
            resource_id: "incubator:1",
            date: "2026-03-16",
            load_ratio: 0.7,
            has_conflict: false,
            has_warning: false
          }
        ]}
      />
    );

    expect(screen.getByText("Универсальный 1000")).toBeInTheDocument();
    expect(screen.getByText("16.03")).toBeInTheDocument();
    expect(screen.getByText("17.03")).toBeInTheDocument();
  });
});
