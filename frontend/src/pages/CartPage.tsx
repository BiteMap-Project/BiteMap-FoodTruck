import ActionError from "../components/ActionError";
import { EmptyState, ErrorState } from "../components/StatusViews";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { cartItemCount, cartTotal, clearCart, readCart, setCartQuantity } from "../features/cart/cart";
import "./cart.css";
import { useAuth } from "../auth/authState";
import { createCustomerOrder } from "../services/orders";
import { PinIcon } from "../components/icons";
import { directionsUrl } from "../features/discover/directions";
import { formatStopTime } from "../features/discover/format";
import { usePickupStop } from "../features/orders/usePickupStop";
import { readCheckoutAttempt } from '../features/cart/checkoutAttempt';
import { useCheckoutLock } from '../features/cart/useCheckoutLock';

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export default function CartPage() {
  const { account } = useAuth();
  return <CartContent key={account?.id ?? 'guest'} />;
}

function CartContent() {
  const navigate = useNavigate();
  const [draft, setCart] = useState(readCart);
  const { account } = useAuth();
  const locked = useCheckoutLock();
  const attempt = locked ? readCheckoutAttempt() : null;
  const recoveryBlocked = locked && (!attempt || attempt.accountId !== account?.id);
  const cart = recoveryBlocked ? null : attempt?.cart ?? draft;
  const itemCount = cartItemCount(cart);
  const mounted = useRef(true);
  const submittingRef = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState("");
  const stop = usePickupStop(cart?.vendorId);
  const [cartMessage, setCartMessage] = useState('');
  const pageRef = useRef<HTMLElement>(null);
  const focusAfterRemoval = useRef<number | 'empty' | null>(null);
  useLayoutEffect(() => {
    const target = focusAfterRemoval.current;
    if (target === null) return;
    pageRef.current?.querySelector<HTMLElement>(target === 'empty' ? '.cart-empty h2' : `[data-cart-quantity="${target}"]`)?.focus();
    focusAfterRemoval.current = null;
  }, [cart]);
  function removeItem(id: number, name: string) {
    if (locked || submitting || !cart) return;
    const index = cart.items.findIndex(item => item.id === id);
    const next = setCartQuantity(id, 0);
    focusAfterRemoval.current = next?.items[Math.min(index, next.items.length - 1)]?.id ?? 'empty';
    setCart(next);
    setCartMessage(`${name} removed from your cart.`);
  }

  async function placeOrder() {
    if (!cart || !account || submittingRef.current || recoveryBlocked || (!attempt && (stop.loading || !stop.pickup))) return;
    submittingRef.current = true;
    setOrderError("");
    setSubmitting(true);
    try {
      const order = await createCustomerOrder(cart, attempt?.pickupStopId ?? stop.pickup!.stopId, account.id);
      if (!mounted.current) return;
      setCart(null);
      navigate(`/orders/${order.id}/confirmation`);
    } catch (cause) {
      if (!mounted.current) return;
      setOrderError(cause instanceof Error ? cause.message : "Unable to place the order. Please try again.");
      setSubmitting(false);
    } finally {
      submittingRef.current = false;
    }
  }

  return <div className="cart-site cart-screen">
    <main className="cart-page cart-review" ref={pageRef}>
      <Link className="cart-back" to={cart ? `/trucks/${cart.vendorId}` : "/trucks"}>
        <span aria-hidden="true">←</span> <span>{cart ? "Back to menu" : "Browse trucks"}</span>
      </Link>
      <div className="cart-heading">
        <h1>Your cart</h1>
        {cart && <span>{itemCount} {itemCount === 1 ? "item" : "items"}</span>}
      </div>
      <p className="a11y-only" role="status">{submitting ? 'Submitting your order. Please wait.' : cartMessage}</p>
      {recoveryBlocked ? <ErrorState title="Checkout needs recovery" message="Sign in with the account that started checkout to recover its order. If recovery data is unavailable, check My orders and contact support before starting another order. Do not clear browser storage."><Link to="/customer/login" state={{ returnTo: "/cart" }}>Customer sign in</Link></ErrorState>
      : !cart ? <EmptyState announce={false} title="Your cart is empty." hint="Choose an available item from a truck menu to get started."><Link className="cart-primary" to="/trucks">Find a food truck</Link></EmptyState> : <>
        <CartPickupSummary vendorName={cart.vendorName} stop={stop} savedStopId={attempt?.pickupStopId} submitting={submitting} />

        <section aria-labelledby="cart-items-heading">
          <div className="cart-items-heading">
            <h2 id="cart-items-heading">Your items</h2>
            {!locked && !submitting && <Link to={`/trucks/${cart.vendorId}`}><span aria-hidden="true">+</span> <span>Add items</span></Link>}
          </div>
          <div className="cart-columns" aria-hidden="true"><span>Qty</span></div>
          <ul className="cart-lines">
            {cart.items.map(item => <li key={item.id}>
              <div><h3>{item.name}</h3><p>{dollars.format(item.price)} each</p></div>
              <label className="cart-quantity">
                <span className="a11y-only">Quantity for {item.name}</span>
                <select data-cart-quantity={item.id} disabled={locked || submitting} value={item.quantity}
                  onChange={event => {
                    setCart(setCartQuantity(item.id, Number(event.target.value)));
                    setCartMessage(`${item.name} quantity updated to ${event.target.value}.`);
                  }}>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(quantity => <option key={quantity} value={quantity}>{quantity}</option>)}
                </select>
              </label>
              <strong>{dollars.format(item.price * item.quantity)}</strong>
              <button disabled={locked || submitting} className="cart-remove-item" type="button" aria-label={`Remove ${item.name}`} title="Remove item" onClick={() => removeItem(item.id, item.name)}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></svg>
              </button>
            </li>)}
          </ul>
        </section>

        <section className="cart-payment" aria-label="Checkout">
          <div className="cart-estimate"><span>Estimated total</span><strong>{dollars.format(cartTotal(cart))}</strong></div>
          {attempt && !submitting && !orderError && <div className="cart-recovery" role="status">
            <h2>Recover your checkout</h2>
            <p>Your order may already be placed. Recover it using the same items, pickup stop and order reference.</p>
          </div>}
          {account ? <>
            <ActionError className={attempt ? "cart-order-error cart-recovery" : "cart-order-error"} message={orderError} />
            <button className="cart-checkout" type="button" disabled={submitting || (!attempt && (stop.loading || !stop.pickup))} onClick={placeOrder}>
              {submitting ? "Placing order…" : attempt ? "Recover order" : "Place pickup order"}
            </button>
          </> : <Link className="cart-checkout" to="/customer/login" state={{ returnTo: "/cart" }}>Sign in to continue</Link>}
          <p>Final prices are confirmed at checkout. No online payment is collected.</p>
        </section>
        <div className="cart-footer">
          {account && <p>Signed in as {account.displayName}</p>}
          <button disabled={locked || submitting} className="cart-clear" type="button" onClick={() => { focusAfterRemoval.current = 'empty'; clearCart(); setCart(null); setCartMessage('Your cart was cleared.'); }}>Clear cart</button>
        </div>
      </>}
    </main>
  </div>;
}

function CartPickupSummary({ vendorName, stop, savedStopId, submitting }: {
  vendorName: string;
  stop: ReturnType<typeof usePickupStop>;
  savedStopId?: number;
  submitting: boolean;
}) {
  const { pickup, loading, error, refresh } = stop;
  const directions = pickup && directionsUrl(pickup.latitude, pickup.longitude);
  const changedStop = savedStopId != null && pickup && pickup.stopId !== savedStopId;
  return <section className="cart-summary" aria-labelledby="cart-truck">
    <div className="cart-truck">
      <p>Ordering from</p>
      <h2 id="cart-truck">{vendorName}</h2>
    </div>
    <div className="cart-stop" role="group" aria-label="Pickup availability">
      <PinIcon />
      <div>
        {loading ? <p role="status">Checking current pickup location…</p>
          : changedStop ? <p role="status">The current stop has changed. Recovery uses your original pickup stop.</p>
          : error ? <p role="alert">{error}</p>
          : !pickup ? <p role="status">No active pickup stop. {savedStopId != null ? "You can still recover your order." : "This truck is not accepting orders right now."}</p>
          : <>
            <strong>{pickup.venueName}</strong>
            <p>{pickup.address}</p>
            <p>{formatStopTime(pickup.startsAt, pickup.endsAt, pickup.timeZone)}<span className="a11y-only"> ({pickup.timeZone})</span></p>
            <p className="cart-hours-note">Serving hours, not a ready time.</p>
          </>}
      </div>
      <div className="cart-stop-actions">
        {directions && !changedStop && <a href={directions} target="_blank" rel="noopener noreferrer"><span>Get directions</span><span aria-hidden="true">↗</span></a>}
        <button type="button" disabled={loading || submitting} onClick={refresh} aria-label="Refresh pickup details">
          {pickup ? "Refresh" : "Refresh pickup details"}
        </button>
      </div>
    </div>
    {!changedStop && pickup?.acceptanceMinutes != null && <details className="cart-acceptance-notice">
      <summary>This truck may take up to {pickup.acceptanceMinutes} minutes to accept your order, but no later than pickup closing time.</summary>
      <p>Preparation time is separate. If the truck misses the deadline, your order automatically cancels. You’ll see the exact deadline after checkout.</p>
    </details>}
  </section>;
}
