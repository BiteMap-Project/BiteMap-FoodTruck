import CartScreen from '../features/cart/CartScreen';

// A separate route always starts a fresh menu and pickup check, including on deep links.
export default function CartReview() {
  return <CartScreen review />;
}
