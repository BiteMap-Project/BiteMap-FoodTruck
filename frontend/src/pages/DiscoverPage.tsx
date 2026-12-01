import { useDiscoveryQuery } from "../features/discover/discoveryQuery";
import { SearchIcon } from "../components/icons";
import StopResults from "../features/discover/StopResults";
import "../features/discover/discover.css";
import "../features/discover/simple-discovery.css";

export default function DiscoverPage() {
  const { q: search, update } = useDiscoveryQuery();
  const setSearch = (q: string) => update({ q }, true);
  return <main className="discover-content simple-map-page" id="browse">
    <h1>Find your pickup spot</h1>
    <StopResults search={search} showMap searchControl={
      <div className="search-field">
        <label htmlFor="vendor-search" className="visually-hidden">Search trucks, food, or location</label>
        <SearchIcon />
        <input id="vendor-search" type="search" maxLength={200}
          placeholder="Search food, truck, or location" value={search}
          onChange={event => setSearch(event.target.value)} />
        {search && <button type="button" className="text-button" onClick={() => setSearch("")} aria-label="Clear search">×</button>}
      </div>
    } />
  </main>;
}
