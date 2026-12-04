import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useLayoutEffect, useRef } from 'react';
import { BagIcon, PinIcon } from "../../components/icons";
import AccountNavigation from "./AccountNavigation";
import ResponsiveNavigation from "./ResponsiveNavigation";
import { useCartCount } from "../cart/useCartCount";
import { useAuth } from '../../auth/authState';
import "./discover.css";
import "./customer-layout.css";
import "./simple-discovery.css";

export default function CustomerLayout() {
  const count = useCartCount();
  const { account, status } = useAuth();
  const location = useLocation();
  const content = useRef<HTMLDivElement>(null);
  const previousPath = useRef(location.pathname);
  useLayoutEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    // Dialog cleanup runs before layout setup. Finish the focus handoff before
    // paint, so it cannot steal focus from the user's next Tab action.
    const target = content.current?.querySelector<HTMLElement>('main') ?? content.current;
    target?.setAttribute('tabindex', '-1');
    target?.focus();
  }, [location.pathname]);
  return <div className="discovery customer-layout">
    <a className="discover-skip" href="#customer-content">Skip to content</a>
    <aside className="discover-sidebar" aria-label="BiteMap explorer">
      <Link className="discover-brand" to="/" aria-label="BiteMap home"><span className="discover-brand-mark"><PinIcon /></span><span>BiteMap<span className="discover-dot">.</span></span></Link>
      <NavLink className="customer-cart-shortcut" to="/cart" aria-label={`My cart, ${count} items`}><BagIcon /><span>Cart</span>{count > 0 && <> <span className="customer-cart-badge" aria-hidden="true">{count}</span></>}</NavLink>
      {status === 'ready' && <Link className="customer-auth-shortcut" to={account ? '/account' : '/customer/login'}
        state={account ? undefined : { returnTo: location.pathname + location.search + location.hash }}>{account ? 'Account' : 'Sign in'}</Link>}
      <ResponsiveNavigation>
        <nav className="discover-menu" aria-label="Explore">
          <NavLink className="discover-menu-link" to="/" end><PinIcon />Truck map</NavLink>
        </nav>
        <AccountNavigation />
      </ResponsiveNavigation>
    </aside>
    <div id="customer-content" ref={content} className="customer-content" tabIndex={-1}><Outlet /></div>
  </div>;
}
