import { Link } from 'react-router-dom';
import { cartItemCount, cartTotal, type Cart } from '../cart/cart';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** A view of the existing cart, never a second cart or checkout submission path. */
export default function MenuOrderSummary({ cart, vendorId, locked }: { cart: Cart | null; vendorId: number; locked: boolean }) {
  const otherTruck = cart && cart.vendorId !== vendorId;
  const currentCart = !otherTruck ? cart : null;
  const count = cartItemCount(currentCart);
  const total = dollars.format(cartTotal(currentCart));
  return <>
    <aside className="menu-order-summary" aria-labelledby="menu-order-title">
      <h2 id="menu-order-title">Your pickup order</h2>
      {locked ? <p>An earlier checkout needs recovery. Your saved order will not be changed.</p>
        : otherTruck ? <p>Your cart contains items from {cart.vendorName}. Review that cart before starting an order here.</p>
        : count === 0 ? <p>Your cart is empty.</p> : null}
      {currentCart && count > 0 && <>
        <ul className="menu-summary-items">{currentCart.items.map(item => <li key={item.id}>
          <div><strong>{item.name}</strong><span>Quantity: {item.quantity}</span></div>
          <span>{dollars.format(item.price * item.quantity)}</span>
        </li>)}</ul>
        <div className="menu-summary-total"><span>Estimated subtotal</span><strong aria-label="Estimated subtotal">{total}</strong></div>
        {!locked && <p className="menu-summary-note">Adjust quantities in the menu. Current prices and pickup availability are checked at checkout.</p>}
      </>}
      {locked || cart ? <Link className="menu-review-order" to="/cart">{locked ? 'Continue checkout recovery' : otherTruck ? 'View existing cart' : 'Review order'}</Link>
        : <p className="menu-summary-note">Choose an item from the menu to get started.</p>}
      <p className="menu-summary-note">No online payment is collected here.</p>
    </aside>
    {(locked || cart) && <div className="menu-mobile-cart">
      <Link to="/cart">{locked ? 'Continue checkout recovery' : otherTruck ? 'View existing cart' : `View cart · ${count} ${count === 1 ? 'item' : 'items'} · ${total}`}</Link>
    </div>}
  </>;
}
