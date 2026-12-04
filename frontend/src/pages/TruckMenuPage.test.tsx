import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, Link } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import App from "../App";
import TruckMenuPage from "./TruckMenuPage";
import { AuthProvider } from "../auth/AuthContext";
import { addCartItem, readCart, setCartQuantity } from "../features/cart/cart";
import { saveCheckoutAttempt } from '../features/cart/checkoutAttempt';

const truck = {
  id: -2, name: "Database Taco", category: "Tacos", location: "Northridge",
  menu: [{ id: 40, name: "Veggie Taco", description: "Beans and salsa", price: 4.5, available: false }],
};
// Review API/form behavior is tested in features/reviews/ReviewsSection.test.tsx.
// Keep these menu/cart tests isolated from that independent network feature.
vi.mock("../features/reviews/ReviewsSection", () => ({ default: () => <section aria-label="Customer reviews" /> }));
const fetchMock = vi.fn();
vi.mock("../services/auth", async (importOriginal) => ({
  ...await importOriginal<typeof import("../services/auth")>(),
  getCurrentAccount: vi.fn(async () => null),
}));
const response = (body: unknown, status = 200) => ({ ok: status === 200, status, json: async () => body });
const app = <AuthProvider><App /></AuthProvider>;
const open = (id = "-2") => render(<MemoryRouter initialEntries={[`/trucks/${id}`]}>{app}</MemoryRouter>);

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  sessionStorage.clear();
});

it('shows a compact profile and a cart-backed pickup order summary', async () => {
  fetchMock.mockResolvedValue(response({ ...truck, menu: [{ ...truck.menu[0], available: true }] }));
  open();
  await screen.findByRole('heading', { name: truck.name });
  expect(document.querySelector('.truck-chef-bear')).toBeNull();
  const summary = screen.getByRole('complementary', { name: 'Your pickup order' });
  expect(within(summary).getByText('Your cart is empty.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Add to cart: Veggie Taco' }));
  expect(within(summary).getByText('Estimated subtotal')).toBeInTheDocument();
  expect(within(summary).getByRole('link', { name: 'Review order' })).toHaveAttribute('href', '/cart');
  fireEvent.click(screen.getByRole('button', { name: 'Increase Veggie Taco quantity' }));
  expect(within(summary).getByLabelText('Estimated subtotal')).toHaveTextContent('$9.00');
  fireEvent.click(screen.getByRole('button', { name: 'Remove Veggie Taco from cart' }));
  expect(within(summary).getByText('Your cart is empty.')).toBeInTheDocument();
});

it('does not present another truck’s cart as this truck’s pickup order', async () => {
  addCartItem(99, 'Other truck', truck.menu[0]);
  fetchMock.mockResolvedValue(response(truck));
  open();
  const summary = await screen.findByRole('complementary', { name: 'Your pickup order' });
  expect(within(summary).getByText(/Your cart contains items from Other truck/)).toBeInTheDocument();
  expect(within(summary).queryByText('Estimated subtotal')).not.toBeInTheDocument();
  expect(readCart()?.vendorId).toBe(99);
});

it("shows only the selected truck section and preserves the cart", async () => {
  fetchMock.mockResolvedValue(response(truck));
  addCartItem(truck.id, truck.name, truck.menu[0]);
  open();
  await screen.findByRole("region", { name: "Pick your favorite" });
  expect(screen.queryByRole('region', { name: 'Customer reviews' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Current pickup stop' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Pickup location' }));
  expect(await screen.findByRole('region', { name: 'Current pickup stop' })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Pick your favorite' })).not.toBeInTheDocument();
  expect(screen.queryByRole('complementary', { name: 'Your pickup order' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Reviews' }));
  expect(screen.getByRole('region', { name: 'Customer reviews' })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Current pickup stop' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Reviews' })).toHaveAttribute('aria-current', 'page');
  fireEvent.click(screen.getByRole('link', { name: 'Menu' }));
  expect(screen.getByRole('region', { name: 'Pick your favorite' })).toBeInTheDocument();
  expect(readCart()?.items[0].quantity).toBe(1);
});

it('opens existing review deep links directly', async () => {
  fetchMock.mockResolvedValue(response(truck));
  open('-2#customer-reviews');
  expect(await screen.findByRole('region', { name: 'Customer reviews' })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Pick your favorite' })).not.toBeInTheDocument();
});

it('locks menu cart controls while a checkout needs recovery', async () => {
  addCartItem(truck.id,truck.name,truck.menu[0]);
  saveCheckoutAttempt({accountId:7,key:crypto.randomUUID(),cart:readCart()!,pickupStopId:3});
  fetchMock.mockResolvedValue(response({...truck,menu:[{...truck.menu[0],available:true}]}));
  open();
  expect(await screen.findByRole('link',{name:'Recover order'})).toHaveAttribute('href','/cart');
  expect(screen.getByRole('button',{name:'Remove Veggie Taco from cart'})).toBeDisabled();
  expect(screen.getByRole('button',{name:'Increase Veggie Taco quantity'})).toBeDisabled();
  const summary = screen.getByRole('complementary', { name: 'Your pickup order' });
  expect(within(summary).getByRole('link', { name: 'Continue checkout recovery' })).toHaveAttribute('href', '/cart');
  expect(within(summary).queryByRole('link', { name: 'Review order' })).not.toBeInTheDocument();
});

it("adds an available database menu item to the customer cart", async () => {
  fetchMock.mockResolvedValue(response({ ...truck, menu: [{ ...truck.menu[0], available: true }] }));
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Add to cart: Veggie Taco" }));
  expect(screen.getByRole("status")).toHaveTextContent("Veggie Taco added");
  expect(screen.getByRole("link", { name: "My cart, 1 items" })).toHaveAttribute("href", "/cart");
});

it("preserves focus when cart controls replace the activated menu button", async () => {
  fetchMock.mockResolvedValue(response({ ...truck, menu: [{ ...truck.menu[0], available: true }] }));
  open();
  const add = await screen.findByRole("button", { name: "Add to cart: Veggie Taco" });
  add.focus(); fireEvent.click(add);
  expect(screen.getByRole("button", { name: "Remove Veggie Taco from cart" })).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Remove Veggie Taco from cart" }));
  expect(screen.getByRole("button", { name: "Add to cart: Veggie Taco" })).toHaveFocus();
});

it("shows inline quantity controls, updates the cart and removes the whole item", async () => {
  fetchMock.mockResolvedValue(response({ ...truck, menu: [{ ...truck.menu[0], available: true }] }));
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Add to cart: Veggie Taco" }));
  expect(screen.getByText("Added to cart (1)")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Decrease Veggie Taco quantity" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Increase Veggie Taco quantity" }));
  expect(screen.getByText("Added to cart (2)")).toBeInTheDocument();
  expect(readCart()?.items[0].quantity).toBe(2);
  expect(screen.getByRole("link", { name: "My cart, 2 items" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Decrease Veggie Taco quantity" }));
  expect(readCart()?.items[0].quantity).toBe(1);
  fireEvent.click(screen.getByRole("button", { name: "Remove Veggie Taco from cart" }));
  expect(readCart()).toBeNull();
  expect(screen.getByRole("button", { name: "Add to cart: Veggie Taco" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "My cart, 0 items" })).toBeInTheDocument();
});

it("restores quantities and synchronizes other cart changes, with a maximum of ten", async () => {
  addCartItem(truck.id, truck.name, truck.menu[0]);
  setCartQuantity(40, 9);
  fetchMock.mockResolvedValue(response({ ...truck, menu: [{ ...truck.menu[0], available: true }] }));
  open();
  expect(await screen.findByText("Added to cart (9)")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Increase Veggie Taco quantity" }));
  expect(screen.getByRole("button", { name: "Increase Veggie Taco quantity" })).toBeDisabled();
  expect(readCart()?.items[0].quantity).toBe(10);
  act(() => { setCartQuantity(40, 3); });
  expect(screen.getByText("Added to cart (3)")).toBeInTheDocument();
});

it("does not modify another truck's cart even when menu item IDs match", async () => {
  addCartItem(99, "Other truck", truck.menu[0]);
  fetchMock.mockResolvedValue(response({ ...truck, menu: [{ ...truck.menu[0], available: true }] }));
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Add to cart: Veggie Taco" }));
  expect(screen.getByRole("status")).toHaveTextContent("another truck");
  expect(screen.queryByText(/Added to cart/)).not.toBeInTheDocument();
  expect(readCart()?.vendorId).toBe(99);
});

it("allows removing unavailable items but not increasing their quantity", async () => {
  addCartItem(truck.id, truck.name, truck.menu[0]);
  fetchMock.mockResolvedValue(response(truck));
  open();
  expect(await screen.findByText("Currently unavailable")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Increase Veggie Taco quantity" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Remove Veggie Taco from cart" }));
  expect(readCart()).toBeNull();
  expect(screen.queryByRole("button", { name: "Add to cart: Veggie Taco" })).not.toBeInTheDocument();
});

it("opens the styled discovery page at /trucks", async () => {
  fetchMock.mockResolvedValue(response({ items: [], totalElements: 0, totalPages: 0, page: 0, size: 20 }));
  render(<MemoryRouter initialEntries={["/trucks"]}>{app}</MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Find your pickup spot" })).toBeInTheDocument();
  expect(await screen.findByRole("searchbox")).toBeInTheDocument();
});

it("loads a direct URL with matching details, USD prices and unavailable items", async () => {
  fetchMock.mockResolvedValue(response(truck));
  open();
  expect(screen.getByRole("status")).toHaveTextContent("Loading truck");
  expect(await screen.findByRole("heading", { name: truck.name })).toBeInTheDocument();
  expect(fetchMock.mock.calls[0][0]).toBe("/api/vendors/-2");
  expect(screen.getByText("Location: Northridge")).toBeInTheDocument();
  expect(screen.getByText("Veggie Taco")).toBeInTheDocument();
  expect(screen.getByText("$4.50")).toBeInTheDocument();
  expect(screen.getByText("Currently unavailable")).toBeInTheDocument();
  expect(screen.queryByText(/Open until|Demo menu/)).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Back to trucks/ })).toHaveAttribute("href", "/trucks");
});

it("shows an empty menu for a valid truck", async () => {
  fetchMock.mockResolvedValue(response({ ...truck, menu: [] }));
  open();
  expect(await screen.findByText("No menu available yet.")).toBeInTheDocument();
  expect(screen.getByText(/hasn.t posted its menu/)).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: truck.name })).toBeInTheDocument();
});

it.each([404, 400])("shows a return link for a missing or malformed truck (%s)", async (status) => {
  fetchMock.mockResolvedValue(response({}, status));
  open(status === 400 ? "invalid" : "999");
  expect(await screen.findByText("Truck not found.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Back to trucks/ })).toHaveAttribute("href", "/trucks");
});

it.each(["http", "network"])("recovers from a %s failure with Retry", async (kind) => {
  if (kind === "http") fetchMock.mockResolvedValueOnce(response({}, 503));
  else fetchMock.mockRejectedValueOnce(new Error("offline"));
  fetchMock.mockResolvedValue(response(truck));
  open();
  expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load this truck");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("heading", { name: truck.name })).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("ignores a late response from a previous truck", async () => {
  let resolveOld!: (value: ReturnType<typeof response>) => void;
  fetchMock.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
    .mockResolvedValue(response({ ...truck, id: 22, name: "Second Truck" }));
  render(<MemoryRouter initialEntries={["/trucks/11"]}>
    <Link to="/trucks/22">Next truck</Link>
    <Routes><Route path="/trucks/:id" element={<TruckMenuPage />} /></Routes>
  </MemoryRouter>);
  const oldSignal = fetchMock.mock.calls[0][1].signal;
  fireEvent.click(screen.getByRole("link", { name: "Next truck" }));
  expect(await screen.findByRole("heading", { name: "Second Truck" })).toBeInTheDocument();
  expect(oldSignal.aborted).toBe(true);
  await act(async () => resolveOld(response(truck)));
  expect(screen.queryByRole("heading", { name: truck.name })).not.toBeInTheDocument();
});

it("navigates from a database discovery card to its profile and back", async () => {
  fetchMock.mockImplementation((url: string) => Promise.resolve(response(url.startsWith("/api/vendor-stops?")
    ? { items: [{ stopId: 7, vendor: truck, venueName: "CSUN", address: "Northridge", latitude: 34.24, longitude: -118.53, startsAt: "2090-06-10T18:00:00Z", endsAt: "2090-06-10T21:00:00Z", timeZone: "America/Los_Angeles", status: "scheduled", lastConfirmedAt: null, distanceMeters: null }], totalElements: 1, totalPages: 1, page: 0, size: 20 } : truck)));
  render(<MemoryRouter initialEntries={["/trucks"]}>{app}</MemoryRouter>);
  fireEvent.click(await screen.findByRole("link", { name: "View Profile & Menu" }));
  expect(await screen.findByText("Veggie Taco")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: /Back to trucks/ }));
  expect(await screen.findByRole("searchbox")).toBeInTheDocument();
});
