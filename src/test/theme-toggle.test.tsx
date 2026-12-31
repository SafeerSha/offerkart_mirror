import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

const setThemeMock = vi.fn();
let currentTheme = "light";
let currentResolvedTheme = "light";

vi.mock("next-themes", () => ({
  useTheme: () => ({
    theme: currentTheme,
    resolvedTheme: currentResolvedTheme,
    setTheme: setThemeMock,
  }),
}));

beforeEach(() => {
  setThemeMock.mockClear();
  currentTheme = "light";
  currentResolvedTheme = "light";
});

afterEach(() => {
  cleanup();
});

describe("ThemeToggle", () => {
  it("toggles from light to dark in icon variant", async () => {
    render(<ThemeToggle />);
    const btn = await screen.findByRole("button", { name: "Switch to dark mode" });
    fireEvent.click(btn);
    expect(setThemeMock).toHaveBeenCalledWith("dark");
  });

  it("toggles from dark to light in icon variant", async () => {
    currentTheme = "dark";
    currentResolvedTheme = "dark";
    render(<ThemeToggle />);
    const btn = await screen.findByRole("button", { name: "Switch to light mode" });
    fireEvent.click(btn);
    expect(setThemeMock).toHaveBeenCalledWith("light");
  });

  it("allows selecting Light, Dark, and Auto in segmented variant", async () => {
    render(<ThemeToggle variant="segmented" />);
    const darkBtn = await screen.findByRole("button", { name: "Dark" });
    const autoBtn = screen.getByRole("button", { name: "Auto" });
    const lightBtn = screen.getByRole("button", { name: "Light" });

    fireEvent.click(darkBtn);
    expect(setThemeMock).toHaveBeenCalledWith("dark");

    fireEvent.click(autoBtn);
    expect(setThemeMock).toHaveBeenCalledWith("system");

    fireEvent.click(lightBtn);
    expect(setThemeMock).toHaveBeenCalledWith("light");
  });
});
