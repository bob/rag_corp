import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ChatPage } from "../src/ChatPage";
import userEvent from "@testing-library/user-event";

afterEach(() => vi.unstubAllGlobals());

it("sends a real widget message and renders its source link", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      Response.json({ output: "The allowance is $500. [1](/sources/chunk-1)" }),
    );
  vi.stubGlobal("fetch", fetcher);
  const { container } = render(<ChatPage />);
  const input = await screen.findByPlaceholderText("Ask a complete question…");
  expect(
    container.querySelector('[data-test-id="chat-attach-file-button"]'),
  ).toBeNull();
  const user = userEvent.setup();
  await user.type(input, "What is the home office allowance?");
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("link", { name: "1" })).toHaveAttribute(
    "href",
    "/sources/chunk-1",
  );
  expect(fetcher.mock.calls[0][0]).toContain("/api/chat");
  const payload = JSON.parse(fetcher.mock.calls[0][1].body);
  expect(payload.action).toBe("sendMessage");
  expect(payload.chatInput).toBe("What is the home office allowance?");
});
