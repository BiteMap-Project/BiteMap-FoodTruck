import { usePickupStop } from '../orders/usePickupStop';
import { PickupLocation } from '../orders/PickupLocation';

export default function MenuPickupDetails({ vendorId }: { vendorId: number }) {
  const { pickup, loading, error, refresh } = usePickupStop(vendorId);
  return <section id="truck-pickup" className="menu-pickup-details" aria-label="Current pickup stop">
    {pickup ? <PickupLocation pickup={pickup} /> : <>
      <h2>Pickup location</h2>
      <p>{loading ? 'Checking current pickup location…' : error || 'No active pickup stop. Check back when this truck is accepting orders.'}</p>
    </>}
    <button type="button" disabled={loading} onClick={refresh}>Refresh pickup details</button>
  </section>;
}
