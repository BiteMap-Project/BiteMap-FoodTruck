import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { AuthContext, type AuthContextValue } from "../../auth/authState";
import CustomerLayout from "./CustomerLayout";
import { addCartItem, readCart, setCartQuantity } from "../cart/cart";
import { readCheckoutAttempt, saveCheckoutAttempt } from "../cart/checkoutAttempt";

const customer = { id: 7, displayName: "Customer A", email: "a@example.test", roles: ["ROLE_CUSTOMER"] };
const auth = { account: customer, status: "ready", error: "", refreshAccount: vi.fn(), signIn: vi.fn(), signOut: vi.fn(), activateOperator: vi.fn(), updateProfile: vi.fn() } as AuthContextValue;
const paths = ["/cart", "/orders", "/orders/12/confirmation", "/favorites", "/account", "/trucks/2"];
function show(path: string, value = auth) {
  const result = render(<AuthContext.Provider value={value}><MemoryRouter initialEntries={[path]}><Routes><Route element={<CustomerLayout />}>
    {paths.map(url => <Route key={url} path={url} element={<h1>{url}</h1>} />)}
  </Route></Routes></MemoryRouter></AuthContext.Provider>);
  fireEvent.click(screen.getByRole("button", { name: "Menu" }));
  return result;
}
beforeEach(() => { sessionStorage.clear();
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
it("hides empty badges and keeps a cart navigation link for guests", () => {
  const view = show("/cart", { ...auth, account: null });
  expect(screen.getByRole("link", { name: /^My cart/ })).toHaveAttribute("href", "/cart");
  expect(view.container.querySelectorAll(".customer-cart-badge")).toHaveLength(0);
  act(() => { addCartItem(2, "Truck", { id: 3, name: "Taco", price: 4 }); });
  expect(view.container.querySelectorAll(".customer-cart-badge")).toHaveLength(1);
  act(() => { setCartQuantity(3, 0); });
  expect(view.container.querySelectorAll(".customer-cart-badge")).toHaveLength(0);
});
it.each(paths)("keeps customer navigation accessible on %s", path => {
  show(path);
  for (const name of ["My orders", "Favorites", "Account settings"]) expect(screen.getByRole("link", { name })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Access your truck/ })).not.toBeInTheDocument();
  const active = path.includes("/orders") ? "My orders" : path === "/cart" ? "My cart" : path === "/favorites" ? "Favorites" : path === "/account" ? "Account settings" : null;
  if (active) expect(screen.getByRole("link", { name: active === "My cart" ? /^My cart/ : active })).toHaveAttribute("aria-current", "page");
  expect(screen.queryByRole("link", { name: "Discover trucks" })).not.toBeInTheDocument();
});
it("updates the quantity badge from the existing store without changing cart contents", () => {
  addCartItem(2, "Truck", { id: 3, name: "Taco", price: 4 });
  show("/orders");
  expect(screen.getByRole("link", { name: "My cart, 1 items" })).toBeInTheDocument();
  act(() => { setCartQuantity(3, 3); });
  expect(screen.getByRole("link", { name: "My cart, 3 items" })).toBeInTheDocument();
  expect(readCart()?.items[0].quantity).toBe(3);
});
it("separates the visible cart label and count for label-in-name accessibility", () => {
  addCartItem(2, "Truck", { id: 3, name: "Taco", price: 4 });
  setCartQuantity(3, 3);
  const view = show("/orders");
  const shortcut = view.container.querySelector(".customer-cart-shortcut");
  expect(shortcut).toHaveTextContent("Cart 3");
  expect(shortcut).toHaveAccessibleName("My cart, 3 items");
});
it("preserves the cart snapshot and unresolved checkout key across navigation", () => {
  addCartItem(2, "Truck", { id: 3, name: "Taco", price: 4 });
  const attempt = { accountId: 7, key: crypto.randomUUID(), pickupStopId: 4, cart: readCart()! };
  saveCheckoutAttempt(attempt);
  show("/cart");
  fireEvent.click(screen.getByRole("link", { name: "My orders" }));
  fireEvent.click(screen.getByRole("link", { name: /^My cart/ }));
  expect(readCheckoutAttempt()).toEqual(attempt);
  expect(readCart()).toEqual(attempt.cart);
});
it("uses backend roles to expose the owner workspace", () => {
  show("/cart", { ...auth, account: { ...customer, roles: ["ROLE_CUSTOMER", "ROLE_OPERATOR"] } });
  expect(screen.getByRole("link", { name: /Access your truck/ })).toHaveAttribute("href", "/operator");
});

it('offers one header sign-in shortcut for guests and account access after login', () => {
  const guest = show('/cart', { ...auth, account: null });
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/customer/login');
  expect(screen.queryByRole('link', { name: 'Account' })).not.toBeInTheDocument();
  guest.unmount();
  show('/orders');
  expect(screen.getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/account');
  expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
});
