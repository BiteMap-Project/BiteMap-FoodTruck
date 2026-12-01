import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "../../components/StatusViews";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AuthApiError } from "../../services/auth";
import { getOwnerOrder, listOwnerOrders, updateOrderEstimate, updateOwnerOrder, verifyOrderPickup, type OrderStatus, type OwnerOrder, type OwnerOrderSummary } from "../../services/operatorOrders";
import type { Page } from "../../services/operatorWorkspace";
import "./orders.css";
import { PickupLocation } from "../orders/PickupLocation";
import OrderingControl from "./OrderingControl";
import ActionError from "../../components/ActionError";
import AcceptanceDeadline from '../orders/AcceptanceDeadline';
import { useAcceptanceDeadline } from '../orders/useAcceptanceDeadline';

const labels: Record<OrderStatus, string> = { PLACED: "Placed", ACCEPTED: "Accepted", READY: "Ready", COMPLETED: "Completed", CANCELLED: "Cancelled" };
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const date = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const errorText = (error: unknown) => error instanceof AuthApiError ? error.message : "Connection interrupted. Refresh to check the latest order state.";

export default function OrdersPanel({ vendorId, notificationRevision=0 }: { vendorId: number; notificationRevision?:number }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filterValue = params.get("status") ?? "";
  const filter: OrderStatus | "" = Object.hasOwn(labels, filterValue) ? filterValue as OrderStatus : "";
  const pageValue = Number(params.get("page") ?? "0");
  const page = Number.isSafeInteger(pageValue) && pageValue >= 0 ? pageValue : 0;
  const setQuery = (updates: Record<string, string | null>) => setParams(previous => {
    const next = new URLSearchParams(previous);
    for (const [key, value] of Object.entries(updates)) { if (value === null) next.delete(key); else next.set(key, value); }
    return next;
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<Page<OwnerOrderSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const orderValue = Number(params.get("order"));
  const selected = Number.isSafeInteger(orderValue) && orderValue > 0 ? orderValue : null;
  const queue = useRef<HTMLDivElement>(null);
  const queueHeading = useRef<HTMLHeadingElement>(null);
  const previousSelection = useRef(selected);
  useLayoutEffect(() => {
    const previous = previousSelection.current;
    previousSelection.current = selected;
    if (previous !== null && selected === null) {
      (queue.current?.querySelector<HTMLButtonElement>(`[data-order-id="${previous}"]`) ?? queueHeading.current)?.focus();
    }
  }, [selected]);
  const setSelected = (id: number | null) => setQuery({ order: id === null ? null : String(id) });
  const [busy, setBusy] = useState(false);
  const changeFilter = (status: string) => {
    setLoading(true); setQuery({ status: status || null, page: null, order: null }); setData(null);
  };
  const refresh = () => { setLoading(true); setAttempt(value => value + 1); };
  const observedRevision = useRef(notificationRevision);
  useEffect(()=>{
    if(!busy && observedRevision.current!==notificationRevision) { observedRevision.current=notificationRevision; refresh(); }
  },[notificationRevision,busy]);
  useEffect(() => {
    const controller = new AbortController();
    listOwnerOrders(vendorId, page, filter, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setData(result); setError(""); setLoading(false);
    }, cause => {
      if (controller.signal.aborted) return;
      if (cause instanceof AuthApiError && cause.status === 401) navigate("/operator/login", { replace: true });
      else { setError(errorText(cause)); setLoading(false); setData(null); }
    });
    return () => controller.abort();
  }, [vendorId, page, filter, attempt, navigate]);
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible" && !busy) { setLoading(true); setAttempt(value => value + 1); } };
    const timer = window.setInterval(tick, 30000);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [busy]);

  return <>
    <OrderingControl key={vendorId} vendorId={vendorId} />
    <section className="ow-panel ow-orders" aria-labelledby="orders-heading">
    <div className="ow-toolbar"><div><h2 id="orders-heading" tabIndex={-1} ref={queueHeading}>Orders for your truck</h2></div>
      <button className="od-button od-button-secondary" disabled={busy || loading} onClick={refresh}>Refresh orders</button></div>
    <div className="ow-order-views" role="group" aria-label="Order views">
      {([['', 'All orders'], ['PLACED', 'Needs attention'], ['ACCEPTED', 'Preparing'], ['READY', 'Ready'], ['COMPLETED', 'History']] as const).map(([status, label]) =>
        <button key={label} type="button" disabled={busy} aria-pressed={status === filter || (status === 'COMPLETED' && filter === 'CANCELLED')}
          onClick={() => changeFilter(status)}>{label}</button>)}
    </div>
    <label className="ow-order-filter">Order status<select value={filter} disabled={busy} onChange={event => changeFilter(event.target.value)}><option value="">All statuses</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    {(filter === 'COMPLETED' || filter === 'CANCELLED') && <p className="ow-order-help">History: use Order status to switch between completed and cancelled orders.</p>}
    {loading && !data && <LoadingState label="Refreshing orders…" />}
    {error && !loading && <ErrorState message="We couldn’t load orders." onRetry={busy ? undefined : refresh} />}
    <div className={`ow-order-layout${selected !== null ? ' has-selection' : ''}`}>
      <div className="ow-order-queue" ref={queue} aria-label="Order queue">
        {data && <>
          <p>{data.totalElements} matching orders</p>
          {!data.items.length && <EmptyState title="No orders match this filter." hint="Choose another order view or check again when new orders arrive." />}
          <ul className="ow-order-list">{data.items.map(order => <li key={order.id}>
            <div className="ow-order-row-heading"><strong>Order #{order.id}</strong><span className={`ow-order-status ow-order-${order.status.toLowerCase()}`}>{labels[order.status]}</span></div>
            <p><time dateTime={order.createdAt}>{date(order.createdAt)}</time></p>
            <AcceptanceDeadline status={order.status} deadline={order.acceptanceDeadline} owner />
            <div className="ow-order-row-heading"><strong>{money.format(order.total)}</strong><button disabled={busy}
              data-order-id={order.id} aria-pressed={selected === order.id} onClick={() => setSelected(order.id)}>View order #{order.id}</button></div>
          </li>)}</ul>
          <nav className="ow-pagination" aria-label="Order pages">
            <button disabled={busy || loading || page === 0} onClick={() => { setLoading(true); setQuery({ page: String(page - 1), order: null }); setData(null); }}>Previous orders</button>
            <span>Page {page + 1} of {Math.max(1, data.totalPages)}</span>
            <button disabled={busy || loading || page + 1 >= data.totalPages} onClick={() => { setLoading(true); setQuery({ page: String(page + 1), order: null }); setData(null); }}>Next orders</button>
          </nav>
        </>}
      </div>
      {selected !== null ? <OrderDetail key={`${vendorId}-${selected}`} vendorId={vendorId} orderId={selected}
        observedVersion={data?.items.find(item => item.id === selected)?.version}
        onBusy={setBusy} onSaved={refresh} onBack={() => setSelected(null)} /> : <div className="ow-order-placeholder"><h3>Order details</h3><p>Select an order to review its items and manage preparation.</p></div>}
    </div>
  </section></>;
}

function OrderDetail({ vendorId, orderId, observedVersion, onBusy, onSaved, onBack }: {
  vendorId: number; orderId: number; observedVersion?: number; onBusy: (value: boolean) => void; onSaved: () => void;
  onBack: () => void;
}) {
  const navigate = useNavigate();
  const [order, setOrder] = useState<OwnerOrder | null>(null);
  const acceptance = useAcceptanceDeadline(order?.status ?? '',order?.acceptanceDeadline);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [estimateMinutes, setEstimateMinutes] = useState("20");
  const [pickupCode, setPickupCode] = useState("");
  const lock = useRef(false);
  const mounted = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { mounted.current = true; title.current?.focus(); return () => { mounted.current = false; onBusy(false); }; }, [onBusy]);
  useEffect(() => {
    const controller = new AbortController();
    getOwnerOrder(vendorId, orderId, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setOrder(result); setLoading(false); setBlocked(false); setCancelling(false); setReason("");
    }, cause => {
      if (controller.signal.aborted) return;
      if (cause instanceof AuthApiError && cause.status === 401) navigate("/operator/login", { replace: true });
      else { setError(errorText(cause)); setLoading(false); }
    });
    return () => controller.abort();
  }, [vendorId, orderId, attempt, observedVersion, navigate]);
  async function change(status: OrderStatus) {
    if (!order || lock.current || blocked || loading) return;
    if (status === "CANCELLED" && (!reason.trim() || reason.length > 500)) return;
    lock.current = true; setBusy(true); onBusy(true); setError(""); setMessage("");
    try {
      const updated = status === "COMPLETED" ? await verifyOrderPickup(vendorId, orderId, pickupCode, order.version) : await updateOwnerOrder(vendorId, orderId, {
        status, version: order.version, ...(status === "CANCELLED" ? { cancellationReason: reason.trim() } : {}),
      });
      if (!mounted.current) return;
      title.current?.focus();
      setOrder(updated); setCancelling(false); setReason(""); setMessage(`Order #${orderId} updated to ${labels[updated.status]}.`); onSaved();
      setPickupCode("");
    } catch (cause) {
      if (!mounted.current) return;
      if (cause instanceof AuthApiError && cause.status === 401) navigate("/operator/login", { replace: true });
      else { setError(errorText(cause)); setBlocked(true); }
    } finally {
      lock.current = false;
      if (mounted.current) { setBusy(false); onBusy(false); }
    }
  }
  async function saveEstimate() {
    if (!order || lock.current || blocked || loading) return;
    lock.current = true; setBusy(true); onBusy(true); setError(""); setMessage("");
    try {
      const estimatedReadyAt = new Date(Date.now() + Number(estimateMinutes) * 60_000).toISOString();
      const updated = await updateOrderEstimate(vendorId, orderId, { estimatedReadyAt, version: order.version });
      if (!mounted.current) return;
      setOrder(updated); setMessage(`Estimated ready time updated to ${date(updated.estimatedReadyAt!)}.`); onSaved();
    } catch (cause) {
      if (!mounted.current) return;
      if (cause instanceof AuthApiError && cause.status === 401) navigate("/operator/login", { replace: true });
      else { setError(errorText(cause)); setBlocked(true); }
    } finally {
      lock.current = false;
      if (mounted.current) { setBusy(false); onBusy(false); }
    }
  }
  const next: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
    PLACED: { status: "ACCEPTED", label: "Accept order" }, ACCEPTED: { status: "READY", label: "Mark ready" }, READY: { status: "COMPLETED", label: "Mark collected" },
  };
  const action = order ? next[order.status] : undefined;
  return <section className="ow-order-detail" aria-labelledby="order-detail-heading">
    <button className="ow-order-back" type="button" disabled={busy} onClick={onBack}>Back to orders</button>
    <h3 id="order-detail-heading" tabIndex={-1} ref={title}>Order #{orderId} details</h3>
    <button disabled={busy || loading} onClick={() => {
      setLoading(true); setOrder(null); setError(""); setMessage(""); setAttempt(value => value + 1);
    }}>Refresh order details</button>
    {loading && <p role="status">Loading order details…</p>}
    <ActionError id="owner-order-action-error" className="ow-error" message={error} />
    {blocked && <p>Refresh order details before taking another action. The previous request may already have succeeded.</p>}
    {message && <p role="status" className="ow-message">{message}</p>}
    {order && <>
      <p><span className={`ow-order-status ow-order-${order.status.toLowerCase()}`}>{labels[order.status]}</span></p>
      <p>Placed <time dateTime={order.createdAt}>{date(order.createdAt)}</time></p>
      <ul className="ow-order-items">{order.items.map(item => <li key={item.menuItemId}>
        <div><strong>{item.name}</strong><div>{item.quantity} × {money.format(item.unitPrice)}</div></div><strong>{money.format(item.lineTotal)}</strong>
      </li>)}</ul>
      <p className="ow-order-total"><span>Order total</span><strong>{money.format(order.total)}</strong></p>
      <p className="ow-order-help">Saved checkout prices. No online payment is recorded here.</p>
      <PickupLocation pickup={order.pickup} />
      <AcceptanceDeadline status={order.status} deadline={order.acceptanceDeadline} owner />
      {order.estimatedReadyAt && <p className="ow-order-estimate"><strong>Estimated ready</strong><time dateTime={order.estimatedReadyAt}>{date(order.estimatedReadyAt)}</time></p>}
      {["PLACED", "ACCEPTED"].includes(order.status) && <div className="ow-estimate-control">
        <label>Ready-time estimate<select value={estimateMinutes} disabled={busy || blocked} onChange={event => setEstimateMinutes(event.target.value)}>
          {[10, 15, 20, 30, 45, 60].map(minutes => <option key={minutes} value={minutes}>{minutes} minutes from now</option>)}
        </select></label>
        <button type="button" className="od-button od-button-secondary" disabled={busy || blocked || loading} onClick={() => void saveEstimate()}>
          {order.estimatedReadyAt ? "Update estimate" : "Set estimate"}
        </button>
      </div>}
      {order.cancellationReason && <div><strong>Cancellation reason</strong><p>{order.cancellationReason}</p></div>}
      <div className="ow-order-actions">
        {action && order.status !== "READY" && !cancelling && <button className="od-button od-button-primary" disabled={busy || blocked || loading || acceptance.expired} onClick={() => void change(action.status)}>{action.label}</button>}
        {["PLACED", "ACCEPTED"].includes(order.status) && !cancelling && <button disabled={busy || blocked || loading} onClick={() => setCancelling(true)}>Cancel order</button>}
      </div>
      {order.status === "READY" && <form className="ow-pickup-verification" aria-label="Verify pickup" onSubmit={event => { event.preventDefault(); if (/^[0-9]{6}$/.test(pickupCode)) void change("COMPLETED"); }}>
        <h4>Confirm food handoff</h4><p id="pickup-code-help">Enter all six digits, including any starting zero. Ask the customer for the code from their order. There is no manual override.</p>
        <label>Customer pickup code<input aria-describedby={`pickup-code-help${error ? ' owner-order-action-error' : ''}`} type="text" inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" maxLength={6}
          required value={pickupCode} disabled={busy || blocked || loading} onChange={event => setPickupCode(event.target.value.replace(/[^0-9]/g, ""))} /></label>
        <button className="od-button od-button-primary" disabled={busy || blocked || loading || !/^[0-9]{6}$/.test(pickupCode)}>
          {busy ? "Verifying pickup…" : "Verify pickup & mark collected"}</button>
      </form>}
      {cancelling && <form aria-label="Cancel order" onSubmit={event => { event.preventDefault(); void change("CANCELLED"); }}>
        <p>Cancel order #{orderId}? This cannot be undone.</p>
        <label>Reason visible to the customer<textarea value={reason} maxLength={500} required disabled={busy || blocked}
          onChange={event => setReason(event.target.value)} /></label>
        <p className="ow-order-help">{reason.length}/500 characters</p>
        <div className="ow-order-actions"><button className="od-button od-button-primary" disabled={busy || blocked || !reason.trim() || reason.length > 500}>Confirm cancellation</button>
          <button type="button" disabled={busy} onClick={() => setCancelling(false)}>Keep order</button></div>
      </form>}
      {order.status === "COMPLETED" && <p>This order is completed. No further changes are allowed.</p>}
      {order.status === "CANCELLED" && <p>This order is cancelled. No further changes are allowed.</p>}
      <p className="ow-order-help">Last changed {date(order.updatedAt)} · Version {order.version}</p>
    </>}
  </section>;
}
