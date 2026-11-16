import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ApiError } from "../src/api";
import { ErrorNotice, formatSize } from "../src/shared";

it("shows a request ID only when the server provided it", () => {
  const { rerender } = render(
    <ErrorNotice error={new ApiError("Unavailable", 500)} />,
  );
  expect(screen.queryByText(/Request ID/)).not.toBeInTheDocument();
  rerender(<ErrorNotice error={new ApiError("Unavailable", 500, "42")} />);
  expect(screen.getByText("Request ID: 42")).toBeVisible();
});

it("formats file sizes consistently across the KiB/MiB boundary", () => {
  expect(formatSize(1536)).toBe("1.5 KiB");
  expect(formatSize(1048576)).toBe("1.0 MiB");
  expect(formatSize(1572864)).toBe("1.5 MiB");
});
