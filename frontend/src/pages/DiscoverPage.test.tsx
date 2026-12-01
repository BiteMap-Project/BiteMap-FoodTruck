import { MemoryRouter } from "react-router-dom";
import type { ReactElement } from "react";
import { act, fireEvent, render as renderView, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import DiscoverPage from "./DiscoverPage";
import type { StopPage } from "../services/stops";
import { AuthProvider } from "../auth/AuthContext";

const render = (view: ReactElement) => renderView(
  <MemoryRouter initialEntries={["/trucks"]}>
    <AuthProvider>{view}</AuthProvider>
  </MemoryRouter>,
);

const vendor = { id: -2, name: "Database Taco", category: "Tacos", location: "Northridge" };
const data: StopPage = { items: [{ stopId: 7, vendor, venueName: "CSUN", address: "Northridge", latitude: 34.24, longitude: -118.53, startsAt: "2090-06-10T18:00:00Z", endsAt: "2090-06-10T21:00:00Z", timeZone: "America/Los_Angeles", status: "scheduled", lastConfirmedAt: null, distanceMeters: null }], page: 0, size: 20, totalElements: 1, totalPages: 1, evaluatedAt: "2090-06-10T18:00:00Z" };
const fetchMock = vi.fn();
vi.mock("../services/auth", () => ({ getCurrentAccount: vi.fn(async () => null) }));
const response = (body: StopPage) => ({ ok: true, json: async () => body });
const tick = () => act(async () => { await vi.advanceTimersByTimeAsync(300); });
const search = (value: string) => fireEvent.change(screen.getByRole("searchbox"), { target: { value } });

beforeEach(() => {
  vi.stubEnv("VITE_GEOAPIFY_API_KEY", "");
  vi.useFakeTimers();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

it("shows loading then database cards under StrictMode with matching profile links", async () => {
  fetchMock.mockResolvedValue(response(data));
  render(<StrictMode><DiscoverPage /></StrictMode>);
  expect(screen.getByRole("status")).toHaveTextContent("Loading schedules");
  await tick();
  expect(screen.getByRole("region", { name: "Schedule results" })).toBeInTheDocument();
  expect(screen.getByText("1 stop found")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: vendor.name })).toBeInTheDocument();
  expect(screen.getByText("Northridge")).toBeInTheDocument();
  expect(screen.queryByText(/Open until/)).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View Profile & Menu" })).toHaveAttribute("href", "/trucks/-2");
});

it("debounces search, encodes special characters, and uses backend results", async () => {
  fetchMock.mockResolvedValue(response(data));
  render(<DiscoverPage />);
  await tick();
  search("t");
  search("taco & tea%");
  await tick();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  const url = new URL(fetchMock.mock.calls[1][0], "http://localhost");
  expect(url.searchParams.get("q")).toBe("taco & tea%");
  expect(url.searchParams.get("page")).toBe("0");
  expect(url.searchParams.get("size")).toBe("20");
  expect(screen.getByText(vendor.name)).toBeInTheDocument();
});

it("distinguishes an empty database from no matching search results", async () => {
  fetchMock.mockResolvedValue(response({ ...data, items: [], totalElements: 0, totalPages: 0 }));
  render(<DiscoverPage />);
  await tick();
  expect(screen.getByText("No trucks are scheduled in the next 7 days.")).toBeInTheDocument();
  search("no-match");
  await tick();
  expect(screen.getByText(/No trucks match these filters/)).toBeInTheDocument();
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
});

it.each(["http", "network", "json"])("shows an error and allows retry after a %s failure", async (kind) => {
  if (kind === "http") fetchMock.mockResolvedValueOnce({ ok: false });
  else if (kind === "network") fetchMock.mockRejectedValueOnce(new Error("offline"));
  else fetchMock.mockResolvedValueOnce({ ok: true, json: async () => { throw new Error("invalid JSON"); } });
  fetchMock.mockResolvedValue(response(data));
  render(<DiscoverPage />);
  await tick();
  expect(screen.getByRole("alert")).toHaveTextContent("Unable to load schedules");
  expect(screen.queryByText(/No trucks match these filters/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await tick();
  expect(screen.getByText(vendor.name)).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("paginates and resets the page when the search changes", async () => {
  fetchMock.mockResolvedValueOnce(response({ ...data, totalElements: 21, totalPages: 2 }))
    .mockResolvedValueOnce(response({ ...data, page: 1, totalElements: 21, totalPages: 2 }))
    .mockResolvedValue(response(data));
  render(<DiscoverPage />);
  await tick();
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await tick();
  expect(fetchMock.mock.calls[1][0]).toContain("page=1");
  expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  search("taco");
  await tick();
  expect(fetchMock.mock.calls[2][0]).toContain("page=0");
});

it("allows going back when vendors disappear from a later page", async () => {
  fetchMock.mockResolvedValueOnce(response({ ...data, totalElements: 21, totalPages: 2 }))
    .mockResolvedValueOnce(response({ ...data, items: [], page: 1, totalElements: 1, totalPages: 1 }))
    .mockResolvedValue(response(data));
  render(<DiscoverPage />);
  await tick();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await tick();
  expect(screen.getByText(/No stops on this page/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
  await tick();
  expect(screen.getByText(vendor.name)).toBeInTheDocument();
});

it("ignores an older response that resolves after a newer search", async () => {
  let resolveOld!: (value: ReturnType<typeof response>) => void;
  fetchMock.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
    .mockResolvedValue(response(data));
  render(<DiscoverPage />);
  await tick();
  const oldSignal = fetchMock.mock.calls[0][1].signal;
  search("new search");
  await tick();
  expect(oldSignal.aborted).toBe(true);
  await act(async () => { resolveOld(response({ ...data, items: [{ ...data.items[0], vendor: { ...vendor, name: "Stale vendor" } }] })); });
  expect(screen.getByText(vendor.name)).toBeInTheDocument();
  expect(screen.queryByText("Stale vendor")).not.toBeInTheDocument();
});

it("cancels the pending request when the page unmounts", async () => {
  fetchMock.mockImplementation(() => new Promise(() => {}));
  const { unmount } = render(<DiscoverPage />);
  await tick();
  const signal = fetchMock.mock.calls[0][1].signal;
  unmount();
  expect(signal.aborted).toBe(true);
});
