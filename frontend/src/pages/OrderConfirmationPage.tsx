import { Link, useParams } from "react-router-dom";
import { useRef } from 'react';
import { useCustomerOrder } from "../features/orders/useCustomerOrder";
import "./cart.css";
import "./order-tracking.css";
import { PickupLocation } from "../features/orders/PickupLocation";
import CustomerCancellation from '../features/orders/CustomerCancellation';
import AcceptanceDeadline from '../features/orders/AcceptanceDeadline';
import { cancellationMessage } from '../features/orders/cancellationMessage';
import ActionError from "../components/ActionError";
import { ErrorState, LoadingState } from "../components/StatusViews";

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const steps = ["PLACED", "ACCEPTED", "READY", "COMPLETED"];
const labels = ["Placed", "Accepted", "Ready for pickup", "Collected"];
const messages: Record<string, string> = {
  PLACED: "Your order has been placed.",
  ACCEPTED: "Your order has been accepted.",
  READY: "Your order is ready for pickup.",
  COMPLETED: "Your order has been collected.",
  CANCELLED: "Your order was cancelled.",
};

export default function OrderConfirmationPage() {
  const id = Number(useParams().id);
  const valid = Number.isSafeInteger(id) && id > 0;
  return <div className="cart-site">
    <nav className="customer-page-links" aria-label="Page navigation"><Link to="/trucks">Browse trucks</Link></nav>
    <main className="cart-page order-confirmation">
      <Link to="/orders">← My orders</Link>
      {valid ? <OrderDetails key={id} id={id} /> : <ErrorState title="We couldn’t load this order." message="Order not found."><Link className="cart-primary" to="/trucks">Return to trucks</Link></ErrorState>}
    </main>
  </div>;
}

function OrderDetails({ id }: { id: number }) {
  const statusHeading = useRef<HTMLHeadingElement>(null);
  const { order, loading, error, denied, checkedAt, paused, refresh, applyOrder, connection } = useCustomerOrder(id);
  const current = order ? steps.indexOf(order.status) : -1;
  const active = order && ["PLACED", "ACCEPTED", "READY"].includes(order.status);
  const readyTime = order?.estimatedReadyAt ? new Date(order.estimatedReadyAt) : null;
  const cancelled = order?.status === 'CANCELLED';
  return <>
    {!order && !denied && <div className="customer-order-refresh"><button className="cart-primary" disabled={loading || paused} onClick={refresh}>Refresh status</button></div>}
    {error && order && <ActionError className="cart-order-error" message={error} />}
    {error && !order && <ErrorState message={error} onRetry={denied ? undefined : refresh}>
      {denied === 401 && <Link className="cart-primary" to="/customer/login" state={{ returnTo: `/orders/${id}/confirmation` }}>Customer sign in</Link>}
      {denied && <Link className="cart-primary" to="/trucks">Return to trucks</Link>}
    </ErrorState>}
    {!order && loading && <LoadingState label="Loading your order…" />}
    {order && <>
      <header className="order-tracking-heading">
        <div><h1>{cancelled ? 'Order cancelled' : `Order #${order.id}`}</h1>
        <p className="confirmation-number">{cancelled ? `Order #${order.id} · ` : ''}{order.vendorName}</p></div>
        <span className={`order-tracking-badge ${cancelled ? 'is-cancelled' : ''}`}>{cancelled ? 'Cancelled' : labels[current] ?? 'Status unavailable'}</span>
      </header>
      {active && <p className="cart-note">{connection==='live' ? 'Live order updates connected.' : connection==='connecting' ? 'Connecting live updates…' : 'Live updates disconnected or paused. Periodic status checks remain available while this page is visible.'}</p>}
      <AcceptanceDeadline status={order.status} deadline={order.acceptanceDeadline} />
      <section className={`customer-order-status ${order.status === "CANCELLED" ? "is-cancelled" : ""}`} aria-label="Order status">
        {!denied && order.status !== 'COMPLETED' && <div className="customer-order-refresh"><button className="cart-primary" disabled={loading || paused} onClick={refresh}>Refresh status</button>
          <span>{loading ? "Checking order…" : checkedAt ? `Last checked ${checkedAt.toLocaleTimeString()}` : ""}</span></div>}
        <div role="status" aria-live="polite" aria-atomic="true">
          <h2 ref={statusHeading} tabIndex={-1}>{cancelled ? cancellationMessage(order.cancellationSource) : messages[order.status] ?? "Order status is unavailable."}</h2>
          {cancelled && <><h3>Cancellation reason</h3><p className="customer-cancellation-reason">{order.cancellationReason || "No cancellation reason was recorded."}</p></>}
        </div>
        {cancelled && <div className="customer-cancellation-next">
          <p>This order will not be prepared. Browse available trucks when you are ready to place a new order.</p>
          <Link className="cart-primary" to="/trucks">Browse available trucks</Link>
        </div>}
        {current >= 0 && <ol className="customer-order-progress" aria-label="Preparation progress">{steps.map((step, index) =>
          <li key={step} className={index <= current ? "is-reached" : ""} aria-current={index === current ? "step" : undefined}>
            <span aria-hidden="true">{index < current || order.status === 'COMPLETED' ? "✓" : index + 1}</span>{labels[index]}
          </li>)}</ol>}
        {order.status === "PLACED" && <p>Waiting for the truck to accept your order.</p>}
        {order.status === "ACCEPTED" && <p>The truck is preparing your food.</p>}
        {active && <section className="customer-pickup-code" aria-label="Pickup verification">
          <h3>Your pickup code</h3>
          {order.pickupCode ? <strong><span aria-hidden="true">{order.pickupCode}</span><span className="a11y-only">Pickup code {order.pickupCode.split('').join(' ')}</span></strong>
            : <p>Refresh your order to load your pickup code.</p>}
          <p>Share this code with the truck only when you collect your food. You can find it again in My orders.</p>
        </section>}
        {readyTime && ["PLACED", "ACCEPTED"].includes(order.status) && <p className="customer-ready-estimate">
          <span>Estimated ready time</span><strong><time dateTime={order.estimatedReadyAt!}>{readyTime.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></strong>
        </p>}
        {active && paused && <p className="cart-note">Automatic updates paused while this tab is hidden.</p>}
      </section>
      {cancelled && order.pickup && <details className="customer-cancelled-pickup">
        <summary>Original pickup location</summary><p>This pickup is no longer active for this order.</p>
        <PickupLocation pickup={order.pickup} showDirections={false} />
      </details>}
      <CustomerCancellation order={order} statusHeading={statusHeading} loading={loading || paused}
        onSaved={applyOrder} onRefresh={refresh}/>
      <section className="order-tracking-receipt" aria-label="Order summary"><ul className="cart-items">{order.items.map(item => <li key={item.menuItemId}>
        <div><h3>{item.name}</h3><p>{dollars.format(item.unitPrice)} × {item.quantity}</p></div><strong>{dollars.format(item.lineTotal)}</strong>
      </li>)}</ul>
      <div className="cart-total"><span>Order total</span><strong>{dollars.format(order.total)}</strong></div></section>
      {!cancelled && <details className="order-tracking-pickup" key={`${order.id}-${order.status === 'COMPLETED'}`} open={active || undefined}>
        <summary>Pickup details{order.pickup && <span>{order.pickup.address}</span>}</summary>
        <PickupLocation pickup={order.pickup} />
      </details>}
      <p className="cart-note">Online payment is not recorded here. Order status tracks preparation, not live truck GPS.</p>
      {!cancelled && <Link className="cart-primary order-tracking-menu" to={`/trucks/${order.vendorId}`}>View menu</Link>}
    </>}
  </>;
}
