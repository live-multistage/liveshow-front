import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Button } from "./button";

const VARIANTS = ["default", "destructive", "outline", "secondary", "ghost", "link"] as const;
const SIZES = ["default", "sm", "lg", "xl", "icon"] as const;

describe("Button", () => {
  it.each(VARIANTS)("renders the %s variant as a native button", (variant) => {
    render(<Button variant={variant}>Ação</Button>);

    expect(screen.getByRole("button", { name: "Ação" })).toBeInTheDocument();
  });

  it.each(SIZES)("renders the %s size as a native button", (size) => {
    render(<Button size={size}>Ação</Button>);

    expect(screen.getByRole("button", { name: "Ação" })).toBeInTheDocument();
  });

  it("is not busy and has no spinner by default", () => {
    render(<Button>Salvar</Button>);

    const button = screen.getByRole("button", { name: "Salvar" });
    expect(button).not.toHaveAttribute("aria-busy");
    expect(button).toBeEnabled();
    expect(button.querySelector("svg")).toBeNull();
  });

  it("disables the button when disabled", () => {
    render(<Button disabled>Salvar</Button>);

    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
  });

  describe("loading", () => {
    it("marks the button busy, disables it and shows a hidden spinner before the text", () => {
      render(<Button loading>Salvar</Button>);

      const button = screen.getByRole("button", { name: "Salvar" });
      const spinner = button.querySelector("svg");
      expect(button).toHaveAttribute("aria-busy", "true");
      expect(button).toBeDisabled();
      expect(spinner).not.toBeNull();
      expect(spinner).toHaveAttribute("aria-hidden", "true");
      expect(button.firstElementChild).toBe(spinner);
    });

    it("does not fire onClick while loading", () => {
      const onClick = vi.fn();
      render(
        <Button loading onClick={onClick}>
          Salvar
        </Button>,
      );

      fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

      expect(onClick).not.toHaveBeenCalled();
    });

    it("does not forward the loading prop to the DOM", () => {
      render(<Button loading>Salvar</Button>);

      expect(screen.getByRole("button", { name: "Salvar" })).not.toHaveAttribute("loading");
    });
  });

  describe("asChild", () => {
    it("renders the child element with the button classes and props", () => {
      render(
        <Button asChild>
          <a href="/eventos">Ver eventos</a>
        </Button>,
      );

      const link = screen.getByRole("link", { name: "Ver eventos" });
      expect(link).toHaveAttribute("href", "/eventos");
      expect(link).toHaveAttribute("data-slot", "button");
    });

    it("passes disabled through to the child", () => {
      render(
        <Button asChild disabled>
          <a href="/eventos">Ver eventos</a>
        </Button>,
      );

      expect(screen.getByRole("link", { name: "Ver eventos" })).toHaveAttribute("disabled");
    });

    it("keeps the child as the only node and adds no spinner while loading", () => {
      render(
        <Button asChild loading>
          <a href="/eventos">Ver eventos</a>
        </Button>,
      );

      const link = screen.getByRole("link", { name: "Ver eventos" });
      expect(link).toHaveAttribute("aria-busy", "true");
      expect(link.querySelector("svg")).toBeNull();
      expect(link.childNodes).toHaveLength(1);
    });
  });
});
