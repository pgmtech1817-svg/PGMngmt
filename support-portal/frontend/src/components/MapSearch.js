import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Tooltip, Circle, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const PG_BASE = process.env.REACT_APP_PG_URL || 'http://localhost:4001/api';
const BENGALURU_CENTER = [12.9716, 77.5946];

function MapViewport({ center, zoom = 13 }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [map, center, zoom]);
  return null;
}

export default function MapSearch(){
  const [query, setQuery] = useState('');
  const [center, setCenter] = useState(BENGALURU_CENTER);
  const [markers, setMarkers] = useState([]);
  const [radiusKm, setRadiusKm] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [searchedLocation, setSearchedLocation] = useState('Bengaluru');
  const [userLocation, setUserLocation] = useState(null);
  const [locating, setLocating] = useState(false);

  function splitValues(value){
    if (!value) return [];
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return String(value).split(',').map(item => item.trim()).filter(Boolean);
    }
  }

  async function geocode(q){
    try{
      const searchTerm = /^\d{6}$/.test(q.trim()) ? `${q.trim()}, India` : q.trim();
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(searchTerm)}`;
      const res = await fetch(url, { headers: { 'User-Agent': 'PGM-Local' } });
      if (!res.ok) throw new Error('Location lookup failed');
      const json = await res.json();
      if (json && json.length) return { lat: parseFloat(json[0].lat), lon: parseFloat(json[0].lon) };
    } catch(e){ console.error(e); }
    return null;
  }

  async function onSearch(e){
    e && e.preventDefault();
    setLoading(true); setError(null);
    try {
      const loc = query.trim() ? await geocode(query) : { lat: BENGALURU_CENTER[0], lon: BENGALURU_CENTER[1] };
      if (!loc) throw new Error('Location not found. Try a full address, area, or 6-digit PIN code.');
      await loadNearby(loc.lat, loc.lon, query.trim() || 'Bengaluru');
    } catch (searchError) {
      setError(searchError.message);
      setMarkers([]);
    } finally { setLoading(false); }
  }

  async function loadNearby(lat, lon, label) {
      setCenter([lat, lon]);
      setSearchedLocation(label);
      const resp = await fetch(`${PG_BASE}/pgs/search?lat=${lat}&lng=${lon}&radiusKm=${radiusKm}`);
      if (!resp.ok) throw new Error('The property search is unavailable right now.');
      const data = await resp.json();
      setMarkers(data);
      setSelected(data[0] || null);
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError('Location is not supported by this browser.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(async position => {
      try {
        const { latitude, longitude } = position.coords;
        setUserLocation([latitude, longitude]);
        await loadNearby(latitude, longitude, 'Your current location');
      } catch (locationError) {
        setError(locationError.message);
      } finally {
        setLocating(false);
      }
    }, locationError => {
      setLocating(false);
      setError(locationError.code === 1
        ? 'Location permission was denied. Allow location access in your browser and try again.'
        : 'Unable to determine your location. Please try again.');
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }

  return (
    <div>
      <div className="page-intro">
        <div><p className="eyebrow">Explore</p><h1>Find a PG</h1><p className="subtle">Search around a location and see available properties within your preferred radius.</p></div>
        <span className="status">{markers.length} nearby</span>
      </div>
      <div className="map-layout">
        <aside className="card map-panel">
          <p className="eyebrow">Search nearby</p>
          <h3>Where would you like to stay?</h3>
          <form onSubmit={onSearch}>
            <label htmlFor="location-search">Location or address</label>
            <input id="location-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Address, area, or PIN code (e.g. 560034)" />
            <label htmlFor="search-radius">Search radius</label>
            <select id="search-radius" value={radiusKm} onChange={e=>setRadiusKm(Number(e.target.value))}>
              <option value={1}>1 km</option>
              <option value={3}>3 km</option>
              <option value={5}>5 km</option>
              <option value={10}>10 km</option>
            </select>
            <button className="btn" type="submit" disabled={loading}>{loading ? 'Searching...' : (query.trim() ? 'Search properties' : 'Show all Bengaluru PGs')}</button>
            <button className="btn btn-secondary location-button" type="button" onClick={useMyLocation} disabled={locating || loading}>
              {locating ? 'Finding your location...' : 'Use my location'}
            </button>
          </form>
          {error && <div className="error" role="alert">{error}</div>}
          <div className="map-results">
            <div className="section-heading"><h3>Nearby properties</h3><span className="subtle">{markers.length}</span></div>
            {markers.length === 0 ? <div className="empty-state">Search a location to see matching properties here.</div> : <ul className="list">
              {markers.map(m => <li className="list-item map-result" key={m.id} onClick={() => setSelected(m)}><span><strong>{m.name}</strong><small>{m.address || 'Address unavailable'}</small></span><span className="status">{m.distanceKm ? `${m.distanceKm.toFixed(1)} km` : 'Nearby'}</span></li>)}
            </ul>}
          </div>
        </aside>
        <div className="map-canvas">
        <div className="map-location-label">Showing PGs near <strong>{searchedLocation}</strong></div>
        <MapContainer center={center} zoom={13}>
         <MapViewport center={center} />
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {markers.map(m => (
            <Marker key={m.id} position={[m.latitude, m.longitude]}>
              <Tooltip permanent direction="top" offset={[0, -12]} className="property-tooltip">
                <strong>{m.name}</strong><br />
                <span>{m.address || 'Location unavailable'}</span>
              </Tooltip>
              <Popup>
                <strong>{m.name}</strong><br />
                {m.address}<br />
                {m.googleMapLink ? <a href={m.googleMapLink} target="_blank" rel="noreferrer">Open in Google Maps</a> : null}
              </Popup>
            </Marker>
          ))}
          {userLocation && <Circle center={userLocation} radius={80} pathOptions={{ color: '#ee765d', fillColor: '#ee765d', fillOpacity: 0.35 }} />}
          <Circle center={center} radius={radiusKm*1000} />
        </MapContainer>
        </div>
      </div>
      {selected && <section className="card pg-detail-card">
        <div className="section-heading"><div><p className="eyebrow">Property details</p><h2>{selected.name}</h2><p className="subtle">{selected.address}</p></div><span className="rating">★ {selected.rating || 'New'} <small>({selected.reviewCount || 0} reviews)</small></span></div>
        <p className="subtle">{selected.description || 'A comfortable property with practical facilities and flexible room options.'}</p>
        <div className="detail-grid">
          <div><span className="stat-label">Available beds</span><strong className="detail-value">{selected.availableBeds ?? 0} <small>of {selected.totalBeds ?? 0}</small></strong></div>
          <div><span className="stat-label">Single room</span><strong className="detail-value">₹{selected.singleBedRate || '—'} <small>/ month</small></strong></div>
          <div><span className="stat-label">Double sharing</span><strong className="detail-value">₹{selected.doubleSharingRate || '—'} <small>/ month</small></strong></div>
          <div><span className="stat-label">Shared room</span><strong className="detail-value">₹{selected.sharedRate || '—'} <small>/ month</small></strong></div>
        </div>
        <div className="facility-list">{splitValues(selected.facilities).map(facility => <span className="facility" key={facility}>{facility}</span>)}</div>
      </section>}
    </div>
  );
}
