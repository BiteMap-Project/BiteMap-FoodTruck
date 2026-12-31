import { fireEvent, render as rtlRender, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { addCartItem } from "../features/cart/cart";
import CartPage from "./CartPage";
import AuthTestHarness from "../test/AuthTestHarness";
const render = (ui: ReactElement) => rtlRender(<AuthTestHarness>{ui}</AuthTestHarness>);

const fetchMock = vi.fn();
const response = (status: number, body?: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: vi.fn(async () => body),
}) as unknown as Response;

beforeEach(() => {
  sessionStorage.clear();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(response(401));
  vi.stubGlobal("fetch", fetchMock);
});

it("shows an empty cart with a discovery link", () => {
  render(<MemoryRouter><CartPage /></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Your cart is empty." })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Find a food truck" })).toHaveAttribute("href", "/trucks");
});

it("reviews items, updates quantity and calculates the total", async () => {
  addCartItem(4, "Taco Truck", { id: 8, name: "Taco", price: 4.5 });
  render(<MemoryRouter><CartPage /></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Taco Truck" })).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Checkout" })).toHaveTextContent("Final prices are confirmed at checkout. No online payment is collected.");
  expect(screen.getByRole("link", { name: "Back to menu" })).toHaveAttribute("href", "/trucks/4");
  expect(screen.getByRole("link", { name: "Add items" })).toHaveAttribute("href", "/trucks/4");
  expect(screen.getByText("1 item")).toBeInTheDocument();
  expect(screen.queryByText(/when ordering is connected/i)).not.toBeInTheDocument();
  expect(screen.getByText('Quantity for Taco')).toHaveClass('a11y-only');
  expect(screen.getByRole('combobox', { name: 'Quantity for Taco' })).toBeEnabled();
  fireEvent.change(screen.getByLabelText("Quantity for Taco"), { target: { value: "3" } });
  expect(screen.getByText("3 items")).toBeInTheDocument();
  expect(screen.getAllByText("$13.50")).toHaveLength(2);
  expect(await screen.findByRole("link", { name: "Sign in to continue" })).toHaveAttribute("href", "/customer/login");
});

it("recognizes a signed-in customer without changing the cart", async () => {
  addCartItem(4, "Taco Truck", { id: 8, name: "Taco", price: 4.5 });
  fetchMock.mockImplementation(async (url: string) => url.endsWith('/pickup-stop') ? response(200, {
    stopId: 9, venueName: 'Campus', address: '18111 Nordhoff St', latitude: 34.24, longitude: -118.53,
    startsAt: '2026-01-01T00:00:00Z', endsAt: '2099-01-01T00:00:00Z', timeZone: 'America/Los_Angeles',
  }) : response(200, {
    id: 7,
    displayName: "Casey",
    email: "casey@example.com",
    roles: ["ROLE_CUSTOMER"],
  }));

  render(<MemoryRouter><CartPage /></MemoryRouter>);

  expect(await screen.findByText("Signed in as Casey")).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("button", { name: "Place pickup order" })).toBeEnabled());
  expect(screen.queryByRole("heading", { name: "Recover your checkout" })).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Taco Truck" })).toBeInTheDocument();
});

it("shows the pending action without asking for recovery until the response is lost", async () => {
  addCartItem(4, "Taco Truck", { id: 8, name: "Taco", price: 4.5 });
  let loseResponse!: () => void;
  const pending = new Promise<Response>((_, reject) => {
    loseResponse = () => reject(new TypeError("Lost response"));
  });
  fetchMock.mockImplementation(async (url: string) => {
    if (url === "/api/auth/me") return response(200, { id: 7, displayName: "Casey", roles: ["ROLE_CUSTOMER"] });
    if (url.endsWith("/pickup-stop")) return response(200, {
      stopId: 9, venueName: "Campus", address: "18111 Nordhoff St", latitude: 34.24, longitude: -118.53,
      startsAt: "2026-01-01T00:00:00Z", endsAt: "2099-01-01T00:00:00Z", timeZone: "America/Los_Angeles",
    });
    if (url === "/api/auth/csrf") return response(200, { headerName: "X-CSRF-TOKEN", token: "token" });
    if (url === "/api/customer/orders") return pending;
    return response(500);
  });
  render(<MemoryRouter><CartPage /></MemoryRouter>);
  const place = await screen.findByRole("button", { name: "Place pickup order" });
  await waitFor(() => expect(place).toBeEnabled());
  fireEvent.click(place);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/customer/orders", expect.anything()));
  expect(screen.getByRole("button", { name: "Placing order…" })).toBeDisabled();
  expect(screen.getByLabelText("Quantity for Taco")).toBeDisabled();
  expect(screen.queryByText("Recover your checkout")).not.toBeInTheDocument();
  loseResponse();
  expect(await screen.findByRole("button", { name: "Recover order" })).toBeEnabled();
  await waitFor(() => expect(screen.getByRole("alert")).toHaveFocus());
  expect(screen.getAllByText(/may already be placed/i)).toHaveLength(1);
  expect(screen.getByLabelText("Quantity for Taco")).toBeDisabled();
});

it("removes the final item", () => {
  addCartItem(4, "Taco Truck", { id: 8, name: "Taco", price: 4.5 });
  render(<MemoryRouter><CartPage /></MemoryRouter>);
  const remove = screen.getByRole("button", { name: "Remove Taco" });
  expect(remove).toHaveTextContent(/^$/);
  expect(remove.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  fireEvent.click(remove);
  expect(screen.getByRole("heading", { name: "Your cart is empty." })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Your cart is empty." })).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent("Taco removed from your cart.");
});

it("moves focus to the next quantity after removing a cart row", () => {
  addCartItem(4, "Taco Truck", { id: 8, name: "Taco", price: 4.5 });
  addCartItem(4, "Taco Truck", { id: 9, name: "Lassi", price: 3 });
  render(<MemoryRouter><CartPage /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Remove Taco" }));
  expect(screen.getByLabelText("Quantity for Lassi")).toHaveFocus();
});
