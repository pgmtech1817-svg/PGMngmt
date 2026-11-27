import React, { useEffect, useState } from 'react';
import api from '../api';

export default function Dashboard(){
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const role = String(user?.role || 'OCCUPANT').toUpperCase();

  if (role === 'OCCUPANT') return <OccupantDashboard user={user} />;
  if (role === 'ADMIN') return <AdminDashboard user={user} />;
  return <OwnerDashboard user={user} />;
}

function WorkspaceIntro({ eyebrow, title, text, status }) {
  return <div className="page-intro">
    <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="subtle">{text}</p></div>
    <span className="status">{status}</span>
  </div>;
}

function parseSharingSummary(rawValue) {
  if (!rawValue) return {};
  try {
    const parsed = JSON.parse(rawValue);
    if (parsed && typeof parsed === 'object') return Object.fromEntries(Object.entries(parsed).map(([key, value]) => [Number(key), Number(value)]));
  } catch (_) {
    // ignore invalid summary payloads
  }
  return {};
}

const FACILITY_GROUPS = [
  { title: 'Property amenities', options: [
    'Wi-Fi', 'Hot water', 'Power backup', 'Clean drinking water', 'Attached bathroom',
    'Shared bathrooms', 'Daily cleaning', 'Laundry service', 'Housekeeping', 'CCTV security',
    'Security guard', 'Gated entry', 'Fire safety equipment', 'Kitchen access', 'Meals available',
    'Refrigerator', 'Parking', 'Lift / elevator', 'Common living area', 'Study area',
    'Air conditioning', 'Water purifier'
  ] },
  { title: 'Nearby conveniences', options: [
    'Grocery store', 'Restaurants and food shops', 'Street food / cafes', 'Metro station',
    'Bus stop', 'Public transport', 'Park / garden', 'Hospital / clinic', 'Pharmacy',
    'ATM / bank', 'Gym / fitness center'
  ] }
];

function FacilityPicker({ value, onChange }) {
  const facilities = String(value || '').split(',').map(item => item.trim()).filter(Boolean);
  const knownFacilities = new Set(FACILITY_GROUPS.flatMap(group => group.options));
  const customFacilities = facilities.filter(item => !knownFacilities.has(item));

  function toggleFacility(facility, checked) {
    const selected = facilities.filter(item => knownFacilities.has(item));
    const next = checked
      ? [...new Set([...selected, facility])]
      : selected.filter(item => item !== facility);
    onChange([...customFacilities, ...next].join(', '));
  }

  return <div className="facility-picker" aria-label="Property facilities and nearby conveniences">
    {FACILITY_GROUPS.map(group => <fieldset className="facility-group" key={group.title}>
      <legend>{group.title}</legend>
      <div className="facility-options">{group.options.map(facility => <label className="facility-option" key={facility}>
        <input type="checkbox" checked={facilities.includes(facility)} onChange={event => toggleFacility(facility, event.target.checked)} />
        <span>{facility}</span>
      </label>)}</div>
    </fieldset>)}
    {customFacilities.length > 0 && <p className="subtle">Existing custom facilities kept: {customFacilities.join(', ')}</p>}
  </div>;
}

const STANDARD_FLOOR_NAMES = [
  'Ground Floor', 'First Floor', 'Second Floor', 'Third Floor', 'Fourth Floor',
  'Fifth Floor', 'Sixth Floor', 'Seventh Floor', 'Eighth Floor', 'Ninth Floor', 'Tenth Floor'
];

function readOwnerPgDraft(ownerId) {
  if (!ownerId) return {};
  try {
    return JSON.parse(localStorage.getItem(`pg-onboarding-draft:${ownerId}`) || '{}');
  } catch (_) {
    return {};
  }
}

function OnboardingRoomBuilder({ sharing, setSharing, roomCount, setRoomCount, rooms, setRooms, activeStep, setActiveStep, savedFloors, setSavedFloors, activeFloor, setActiveFloor }) {
  const [editingBed, setEditingBed] = useState(null);
  const [occupantDraft, setOccupantDraft] = useState({ name: '', email: '', phone: '' });
  const [error, setError] = useState('');
  const [completed, setCompleted] = useState(false);
  const [activeSharing, setActiveSharing] = useState(null);
  const [editingSavedFloor, setEditingSavedFloor] = useState(false);

  function generateRooms() {
    const count = Number(roomCount);
    const capacity = Number(sharing);
    if (!Number.isInteger(count) || count < 1 || rooms.length + count > 100) {
      setError(`Add between 1 and ${100 - rooms.length} rooms.`);
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 16) {
      setError('Choose a sharing capacity between 1 and 16.');
      return;
    }
    const firstRoomNumber = rooms.filter(room => Number(room.sharing) === capacity).length + 1;
    const addedRooms = Array.from({ length: count }, (_, index) => {
      const number = capacity * 100 + firstRoomNumber + index;
      return { roomNumber: String(number), floorName: activeFloor, sharing: capacity, lowerBeds: capacity, upperBeds: 0, occupants: [] };
    });
    setRooms(current => [...current, ...addedRooms]);
    setActiveStep(rooms.length);
    setActiveSharing(capacity);
    setEditingBed(null);
    setCompleted(false);
    setError('');
  }

  function updateCurrentRoom(values) {
    setRooms(current => current.map((room, index) => index === activeStep ? { ...room, ...values } : room));
  }

  function occupancyFor(room, bedNumber) {
    return room.occupants.find(person => person.bedNumber === bedNumber) || null;
  }

  function roomStats(room, bedType) {
    const count = bedType === 'LOWER' ? room.lowerBeds : room.upperBeds;
    const first = bedType === 'LOWER' ? 1 : room.lowerBeds + 1;
    const occupied = room.occupants.filter(person => person.bedNumber >= first && person.bedNumber < first + count).length;
    return { total: count, occupied, available: count - occupied };
  }

  function toggleBed(room, bedNumber) {
    const occupant = occupancyFor(room, bedNumber);
    if (occupant) {
      updateCurrentRoom({ occupants: room.occupants.filter(person => person.bedNumber !== bedNumber) });
      setEditingBed(null);
    } else {
      setEditingBed(bedNumber);
      setOccupantDraft({ name: '', email: '', phone: '' });
    }
    setError('');
  }

  function assignOccupant(room, bedNumber) {
    const name = occupantDraft.name.trim();
    const email = occupantDraft.email.trim().toLowerCase();
    const phone = occupantDraft.phone.trim();
    if (!name || (!email && !phone)) {
      setError('Enter the occupant name and at least an email address or phone number.');
      return;
    }
    const duplicate = rooms.some((candidate, roomIndex) => candidate.occupants.some(person =>
      !(roomIndex === activeStep && person.bedNumber === bedNumber)
      && ((email && person.email?.trim().toLowerCase() === email) || (phone && person.phone?.trim() === phone))));
    if (duplicate) {
      setError('This person is already assigned to another bed in this property.');
      return;
    }
    updateCurrentRoom({ occupants: [...room.occupants.filter(person => person.bedNumber !== bedNumber), { bedNumber, name, email, phone }] });
    setEditingBed(null);
    setError('');
  }

  function renderBeds(room, bedType) {
    const count = bedType === 'LOWER' ? room.lowerBeds : room.upperBeds;
    const first = bedType === 'LOWER' ? 1 : room.lowerBeds + 1;
    return <div className="sleeper-beds">{Array.from({ length: count }, (_, index) => {
      const bedNumber = first + index;
      const occupant = occupancyFor(room, bedNumber);
      const editing = editingBed === bedNumber;
      return <div className={`sleeper-unit ${occupant ? 'sleeper-occupied' : 'sleeper-available'}`} key={bedNumber}>
        <button className="sleeper-bed" type="button" onClick={() => toggleBed(room, bedNumber)} aria-label={`${occupant ? 'Mark available' : 'Assign occupant'} for bed ${bedNumber}, ${bedType}`}>
          <span className="bed-icon" aria-hidden="true"><i /></span>
          <span className="sleeper-bed-copy"><strong>Bed {bedNumber}</strong><small>{bedType}</small></span>
          <span className="bed-status">{occupant ? 'Filled' : 'Available to book'}</span>
          {occupant && <span className="bed-resident">{occupant.name}</span>}
        </button>
        {editing && <div className="occupant-assignment" onKeyDown={event => {
          if (event.key === 'Enter') {
            event.preventDefault();
            assignOccupant(room, bedNumber);
          }
        }}>
          <label>PG owner / occupant name<input value={occupantDraft.name} onChange={event => setOccupantDraft(current => ({ ...current, name: event.target.value }))} required /></label>
          <label>Email<input type="email" value={occupantDraft.email} onChange={event => setOccupantDraft(current => ({ ...current, email: event.target.value }))} /></label>
          <label>Phone<input type="tel" value={occupantDraft.phone} onChange={event => setOccupantDraft(current => ({ ...current, phone: event.target.value }))} /></label>
          <div className="assignment-actions"><button className="btn btn-secondary" type="button" onClick={() => assignOccupant(room, bedNumber)}>Mark filled</button><button className="btn-link-light" type="button" onClick={() => setEditingBed(null)}>Cancel</button></div>
        </div>}
      </div>;
    })}{count === 0 && <p className="empty-sleeper">No {bedType.toLowerCase()} beds configured.</p>}</div>;
  }

  const floorOptions = [...new Set([...STANDARD_FLOOR_NAMES, ...rooms.map(item => item.floorName).filter(Boolean)])];
  const availableFloors = floorOptions.filter(floor => !savedFloors.includes(floor));
  const floorRooms = rooms.map((item, index) => ({ room: item, index }))
    .filter(({ room: item }) => (item.floorName || 'Ground Floor') === activeFloor);
  const propertySummary = rooms.reduce((summary, item) => {
    summary.beds += item.sharing;
    summary.filled += item.occupants.length;
    return summary;
  }, { beds: 0, filled: 0 });
  const sharingGroups = Object.entries(floorRooms.reduce((groups, entry) => {
    (groups[entry.room.sharing] ||= []).push(entry);
    return groups;
  }, {})).sort(([left], [right]) => Number(left) - Number(right));
  const allSharingGroups = Object.entries(rooms.reduce((groups, item, index) => {
    (groups[item.sharing] ||= []).push({ room: item, index });
    return groups;
  }, {})).sort(([left], [right]) => Number(left) - Number(right));
  const room = floorRooms.find(({ index }) => index === activeStep)?.room;
  const selectedSharingGroup = sharingGroups.find(([value]) => Number(value) === Number(activeSharing ?? sharingGroups[0]?.[0])) || sharingGroups[0];
  const selectedSharingRooms = selectedSharingGroup?.[1] || [];
  const selectedRoomPosition = selectedSharingRooms.findIndex(({ index }) => index === activeStep);

  function returnToLastRoom() {
    const index = rooms.length - 1;
    const lastRoom = rooms[index];
    if (lastRoom) {
      setActiveFloor(lastRoom.floorName || 'Ground Floor');
      setActiveSharing(Number(lastRoom.sharing));
      setActiveStep(index);
      setEditingSavedFloor(savedFloors.includes(lastRoom.floorName || 'Ground Floor'));
    }
    setCompleted(false);
  }

  function editSavedFloor(floorName) {
    const firstRoom = rooms.findIndex(item => (item.floorName || 'Ground Floor') === floorName);
    setActiveFloor(floorName);
    setActiveSharing(firstRoom >= 0 ? Number(rooms[firstRoom].sharing) : null);
    setActiveStep(firstRoom);
    setEditingSavedFloor(true);
    setCompleted(false);
    setError('');
  }

  function closeSavedFloor() {
    const nextFloor = availableFloors[0] || 'Ground Floor';
    const firstRoom = rooms.findIndex(item => (item.floorName || 'Ground Floor') === nextFloor);
    setActiveFloor(nextFloor);
    setActiveSharing(firstRoom >= 0 ? Number(rooms[firstRoom].sharing) : null);
    setActiveStep(firstRoom);
    setEditingSavedFloor(false);
  }

  function saveCurrentRoom() {
    const roomNumber = room.roomNumber.trim();
    const floorName = (room.floorName || '').trim();
    if (!roomNumber || roomNumber.length > 32) {
      setError('Enter a room number up to 32 characters.');
      return;
    }
    if (!floorName || floorName.length > 64) {
      setError('Enter a floor name up to 64 characters.');
      return;
    }
    if (rooms.some((candidate, index) => index !== activeStep && candidate.roomNumber.trim().toLowerCase() === roomNumber.toLowerCase())) {
      setError('Each room number or floor name must be unique.');
      return;
    }
    if (roomNumber !== room.roomNumber) updateCurrentRoom({ roomNumber });
    setError('');
    if (selectedRoomPosition < selectedSharingRooms.length - 1) {
      setActiveStep(selectedSharingRooms[selectedRoomPosition + 1].index);
      return;
    }
    const nextSharingGroup = sharingGroups.find(([sharing]) => Number(sharing) > Number(room.sharing));
    if (nextSharingGroup) {
      setActiveSharing(Number(nextSharingGroup[0]));
      setActiveStep(nextSharingGroup[1][0].index);
      return;
    }
    if (editingSavedFloor) {
      closeSavedFloor();
      return;
    }
    setSavedFloors(current => current.includes(activeFloor) ? current : [...current, activeFloor]);
    const floorIndex = floorOptions.indexOf(activeFloor);
    const nextFloor = floorOptions.find((floor, index) => index > floorIndex && !savedFloors.includes(floor) && floor !== activeFloor);
    if (nextFloor) {
      const nextFloorRoom = rooms.findIndex(item => (item.floorName || 'Ground Floor') === nextFloor);
      setActiveFloor(nextFloor);
      setActiveSharing(nextFloorRoom >= 0 ? Number(rooms[nextFloorRoom].sharing) : null);
      setActiveStep(nextFloorRoom);
      return;
    }
    setCompleted(true);
  }

  if (completed) return <div className="onboarding-room-builder">
    <div className="final-summary-heading"><div><p className="eyebrow">PG onboarding</p><h3>Room allocation summary</h3></div><button className="btn btn-secondary" type="button" onClick={returnToLastRoom}>Add more rooms</button></div>
    {savedFloors.map(floor => <section className="sharing-room-section" key={floor}>
      <div className="final-summary-heading"><div><h4 className="sharing-section-title">{floor}<span>{rooms.filter(item => (item.floorName || 'Ground Floor') === floor).length} rooms</span></h4></div><button className="btn btn-secondary" type="button" onClick={() => editSavedFloor(floor)}>Edit floor</button></div>
      {allSharingGroups.map(([sharing, groupRooms]) => {
        const floorGroupRooms = groupRooms.filter(({ room: item }) => (item.floorName || 'Ground Floor') === floor);
        if (!floorGroupRooms.length) return null;
        return <div key={sharing}><h4 className="sharing-section-title">{sharing}-sharing rooms</h4><div className="room-summary-list">{floorGroupRooms.map(({ room: item, index }) => {
        const itemLower = roomStats(item, 'LOWER');
        const itemUpper = roomStats(item, 'UPPER');
        const itemFilled = itemLower.occupied + itemUpper.occupied;
        return <div className="room-summary-block" key={index}>
          <h4>Room {item.roomNumber} <span className="room-floor-label">{item.floorName || 'Ground Floor'}</span></h4>
          <div className="table-wrap"><table className="allocation-table"><thead><tr><th>Bed type</th><th>Total</th><th>Filled</th><th>Available</th></tr></thead><tbody>
            <tr><td>Lower</td><td>{itemLower.total}</td><td>{itemLower.occupied}</td><td>{itemLower.available}</td></tr>
            <tr><td>Upper</td><td>{itemUpper.total}</td><td>{itemUpper.occupied}</td><td>{itemUpper.available}</td></tr>
            <tr className="summary-total"><td>Total</td><td>{item.sharing}</td><td>{itemFilled}</td><td>{item.sharing - itemFilled}</td></tr>
          </tbody></table></div>
        </div>;
        })}</div></div>;
      })}
    </section>)}
    <div className="onboarding-allocation-summary"><strong>Property total</strong><span>{rooms.length} rooms</span><span>{propertySummary.beds} beds</span><span>{propertySummary.filled} filled</span><span>{propertySummary.beds - propertySummary.filled} available to book</span></div>
  </div>;
  if (!room) return <div className="onboarding-room-builder">
    {savedFloors.length > 0 && <section className="saved-floor-list"><div className="section-heading"><div><p className="eyebrow">Ready floors</p><h3>Saved room sections</h3></div></div>{savedFloors.map(floor => <div className="saved-floor-row" key={floor}><span><strong>{floor}</strong><small>{rooms.filter(item => (item.floorName || 'Ground Floor') === floor).length} rooms configured</small></span><button className="btn btn-secondary" type="button" onClick={() => editSavedFloor(floor)}>Edit room and bed allocation</button></div>)}</section>}
    <div className="room-generation-controls onboarding-generation-controls">
      {editingSavedFloor ? <div className="editing-floor-indicator"><strong>Editing {activeFloor}</strong><button className="btn-link-light" type="button" onClick={closeSavedFloor}>Done editing</button></div> : <label htmlFor="onboarding-floor">Floor<select id="onboarding-floor" value={activeFloor} onChange={event => {
        const nextFloor = event.target.value;
        const firstRoom = rooms.findIndex(item => (item.floorName || 'Ground Floor') === nextFloor);
        const firstFloorRoom = rooms[firstRoom];
        setActiveFloor(nextFloor);
        setActiveSharing(firstFloorRoom ? Number(firstFloorRoom.sharing) : null);
        setActiveStep(firstRoom);
      }}>{availableFloors.map(floor => <option key={floor} value={floor}>{floor}</option>)}</select></label>}
      <label htmlFor="onboarding-sharing">Sharing<select id="onboarding-sharing" value={sharing} onChange={event => setSharing(Number(event.target.value))}>{Array.from({ length: 16 }, (_, index) => index + 1).map(value => <option key={value} value={value}>{value} sharing</option>)}</select></label>
      <label htmlFor="onboarding-room-count">Rooms to add<input id="onboarding-room-count" type="number" min="1" max={Math.max(1, 100 - rooms.length)} value={roomCount} onChange={event => setRoomCount(event.target.value)} /></label>
      <button className="btn btn-secondary" type="button" onClick={generateRooms}>Add rooms</button>
    </div>
    {error && <div className="error" role="alert">{error}</div>}
    <p className="subtle">Choose a floor and sharing capacity, then add and configure its rooms. Saved floors stay available above for later editing.</p>
    {rooms.length > 0 && <button className="btn btn-secondary" type="button" onClick={() => setCompleted(true)}>Finish room setup</button>}
  </div>;

  const lower = roomStats(room, 'LOWER');
  const upper = roomStats(room, 'UPPER');
  const occupied = lower.occupied + upper.occupied;
  const total = lower.total + upper.total;
  return <div className="onboarding-room-builder">
    {savedFloors.length > 0 && <section className="saved-floor-list"><div className="section-heading"><div><p className="eyebrow">Ready floors</p><h3>Saved room sections</h3></div></div>{savedFloors.map(floor => <div className="saved-floor-row" key={floor}><span><strong>{floor}</strong><small>{rooms.filter(item => (item.floorName || 'Ground Floor') === floor).length} rooms configured</small></span><button className="btn btn-secondary" type="button" onClick={() => editSavedFloor(floor)}>Edit room and bed allocation</button></div>)}</section>}
    <div className="room-generation-controls onboarding-generation-controls">
      {editingSavedFloor ? <div className="editing-floor-indicator"><strong>Editing {activeFloor}</strong><button className="btn-link-light" type="button" onClick={closeSavedFloor}>Done editing</button></div> : <label htmlFor="onboarding-floor">Floor<select id="onboarding-floor" value={activeFloor} onChange={event => {
        const nextFloor = event.target.value;
        const firstRoom = rooms.findIndex(item => (item.floorName || 'Ground Floor') === nextFloor);
        const firstFloorRoom = rooms[firstRoom];
        setActiveFloor(nextFloor);
        setActiveSharing(firstFloorRoom ? Number(firstFloorRoom.sharing) : null);
        setActiveStep(firstRoom);
      }}>{availableFloors.map(floor => <option key={floor} value={floor}>{floor}</option>)}</select></label>}
      <label htmlFor="onboarding-sharing">Sharing<select id="onboarding-sharing" value={sharing} onChange={event => setSharing(Number(event.target.value))}>{Array.from({ length: 16 }, (_, index) => index + 1).map(value => <option key={value} value={value}>{value} sharing</option>)}</select></label>
      <label htmlFor="onboarding-room-count">Rooms to add<input id="onboarding-room-count" type="number" min="1" max={Math.max(1, 100 - rooms.length)} value={roomCount} onChange={event => setRoomCount(event.target.value)} /></label>
      <button className="btn btn-secondary" type="button" onClick={generateRooms}>Add rooms</button>
    </div>
    <div className="sharing-type-selector" aria-label="Sharing type sections">{sharingGroups.map(([sharing, groupRooms]) => <button key={sharing} type="button" className={`sharing-type-option ${Number(sharing) === Number(activeSharing ?? sharingGroups[0][0]) ? 'is-selected' : ''}`} aria-pressed={Number(sharing) === Number(activeSharing ?? sharingGroups[0][0])} onClick={() => {
      setActiveSharing(Number(sharing));
      setActiveStep(groupRooms[0].index);
      setEditingBed(null);
      setError('');
    }}>{sharing} sharing <span>{groupRooms.length} rooms</span></button>)}</div>
    {selectedSharingGroup && <section className="sharing-room-section">
      <h4 className="sharing-section-title">{selectedSharingGroup[0]}-sharing rooms <span>{selectedSharingRooms.length} rooms</span></h4>
      <nav className="room-stepper" aria-label={`${selectedSharingGroup[0]} sharing room steps`}>{selectedSharingRooms.map(({ room: item, index }, position) => <button key={index} type="button" className={`room-step ${index === activeStep ? 'is-current' : ''} ${position < selectedRoomPosition ? 'is-complete' : ''}`} onClick={() => setActiveStep(index)}><span>{position < selectedRoomPosition ? '✓' : position + 1}</span>Room {item.roomNumber}</button>)}</nav>
    </section>}
    <div className="active-room-heading"><div><p className="eyebrow">{activeFloor} · Room setup · Step {selectedRoomPosition + 1} of {selectedSharingRooms.length}</p><h3>Room {room.roomNumber}</h3><label className="room-name-field">Room number<input value={room.roomNumber} maxLength={32} placeholder="Example: 101" onChange={event => updateCurrentRoom({ roomNumber: event.target.value })} /></label></div><label className="sharing-field">Sharing<input value={`${room.sharing} sharing`} readOnly aria-readonly="true" /></label></div>
    <div className="bed-count-controls">
      <label>Lower beds<input type="number" min="0" max={room.sharing} value={room.lowerBeds} onChange={event => {
        const lowerBeds = Math.min(room.sharing, Math.max(0, Number(event.target.value)));
        updateCurrentRoom({ lowerBeds, upperBeds: room.sharing - lowerBeds });
      }} /></label>
      <label>Upper beds<input type="number" min="0" max={room.sharing} value={room.upperBeds} onChange={event => {
        const upperBeds = Math.min(room.sharing, Math.max(0, Number(event.target.value)));
        updateCurrentRoom({ lowerBeds: room.sharing - upperBeds, upperBeds });
      }} /></label>
      <p className="capacity-check valid">{room.sharing} beds total for this room</p>
    </div>
    <div className="sleeper-layout">
      <section className="sleeper-deck"><div className="deck-heading"><h4>Lower</h4><span>{lower.available} available to book</span></div>{renderBeds(room, 'LOWER')}</section>
      <section className="sleeper-deck"><div className="deck-heading"><h4>Upper</h4><span>{upper.available} available to book</span></div>{renderBeds(room, 'UPPER')}</section>
    </div>
    <div className="table-wrap"><table className="allocation-table"><thead><tr><th>Bed type</th><th>Total</th><th>Filled</th><th>Available</th></tr></thead><tbody>
      <tr><td>Lower</td><td>{lower.total}</td><td>{lower.occupied}</td><td>{lower.available}</td></tr>
      <tr><td>Upper</td><td>{upper.total}</td><td>{upper.occupied}</td><td>{upper.available}</td></tr>
      <tr className="summary-total"><td>Room total</td><td>{total}</td><td>{occupied}</td><td>{total - occupied}</td></tr>
    </tbody></table></div>
    {error && <div className="error" role="alert">{error}</div>}
    <div className="wizard-actions"><button className="btn btn-secondary" type="button" disabled={selectedRoomPosition <= 0} onClick={() => setActiveStep(selectedSharingRooms[selectedRoomPosition - 1].index)}>Back</button><button className="btn" type="button" onClick={saveCurrentRoom}>{selectedRoomPosition === selectedSharingRooms.length - 1 ? 'Save / complete' : 'Save room and next'}</button></div>
    <div className="onboarding-allocation-summary"><strong>Property room summary</strong><span>{rooms.length} rooms</span><span>{propertySummary.beds} beds</span><span>{propertySummary.filled} filled</span><span>{propertySummary.beds - propertySummary.filled} available to book</span></div>
  </div>;
}

function OwnerPropertyEditor({ property, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState(() => ({
    name: property.name || '',
    address: property.address || '',
    description: property.description || '',
    latitude: property.latitude ?? '',
    longitude: property.longitude ?? '',
    googleMapLink: property.googleMapLink || '',
    singleBedRate: property.singleBedRate ?? '',
    doubleSharingRate: property.doubleSharingRate ?? '',
    tripleSharingRate: property.tripleSharingRate ?? '',
    sharedRate: property.sharedRate ?? '',
    facilities: property.facilities || '',
  }));

  async function saveProperty(event) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const updated = await api.updatePg(property.id, {
        ...form,
        ownerId: property.ownerId,
        latitude: form.latitude === '' ? null : Number(form.latitude),
        longitude: form.longitude === '' ? null : Number(form.longitude),
        singleBedRate: form.singleBedRate === '' ? null : Number(form.singleBedRate),
        doubleSharingRate: form.doubleSharingRate === '' ? null : Number(form.doubleSharingRate),
        tripleSharingRate: form.tripleSharingRate === '' ? null : Number(form.tripleSharingRate),
        sharedRate: form.sharedRate === '' ? null : Number(form.sharedRate),
      });
      onSaved(updated);
      setEditing(false);
      setMessage('Property details saved. The current approval remains active.');
    } catch (saveError) {
      setMessage(saveError?.data?.message || 'Unable to save property details.');
    } finally {
      setSaving(false);
    }
  }

  function updateField(field, value) {
    setForm(current => ({ ...current, [field]: value }));
  }

  return <div className="owner-property-editor">
    <div className="section-heading"><div><p className="eyebrow">Approved property</p><h3>{property.name}</h3></div><button className="btn btn-secondary" type="button" onClick={() => setEditing(current => !current)}>{editing ? 'Cancel edit' : 'Edit property'}</button></div>
    {editing && <form className="form-grid" onSubmit={saveProperty}>
      <input aria-label="PG name" placeholder="PG name" value={form.name} onChange={event => updateField('name', event.target.value)} required />
      <input aria-label="Address" placeholder="Full address / PIN code" value={form.address} onChange={event => updateField('address', event.target.value)} required />
      <textarea aria-label="Description" placeholder="Description and business details" value={form.description} onChange={event => updateField('description', event.target.value)} />
      <input aria-label="Latitude" placeholder="Latitude" type="number" step="any" value={form.latitude} onChange={event => updateField('latitude', event.target.value)} />
      <input aria-label="Longitude" placeholder="Longitude" type="number" step="any" value={form.longitude} onChange={event => updateField('longitude', event.target.value)} />
      <input aria-label="Map link" placeholder="Google Maps link" value={form.googleMapLink} onChange={event => updateField('googleMapLink', event.target.value)} />
      <input aria-label="Single bed monthly rate" placeholder="Single bed monthly rate" type="number" min="0" value={form.singleBedRate} onChange={event => updateField('singleBedRate', event.target.value)} />
      <input aria-label="Double sharing rate" placeholder="Double sharing rate" type="number" min="0" value={form.doubleSharingRate} onChange={event => updateField('doubleSharingRate', event.target.value)} />
      <input aria-label="Triple sharing rate" placeholder="Triple sharing rate" type="number" min="0" value={form.tripleSharingRate} onChange={event => updateField('tripleSharingRate', event.target.value)} />
      <input aria-label="Shared room rate" placeholder="Other shared room monthly rate" type="number" min="0" value={form.sharedRate} onChange={event => updateField('sharedRate', event.target.value)} />
      <FacilityPicker value={form.facilities} onChange={value => updateField('facilities', value)} />
      <button className="btn" type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save property details'}</button>
    </form>}
    {message && <p className="subtle" role="status">{message}</p>}
  </div>;
}

function OwnerDashboard({ user }) {
  const [onboardingDraft] = useState(() => readOwnerPgDraft(user?.id));
  const draftKey = user?.id ? `pg-onboarding-draft:${user.id}` : null;
  const [customers, setCustomers] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [ownedPgs, setOwnedPgs] = useState([]);
  const [selectedPgId, setSelectedPgId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pgForm, setPgForm] = useState(() => onboardingDraft.pgForm || { name: '', address: '', description: '', latitude: '', longitude: '', totalBeds: '', availableBeds: '', singleRooms: '', doubleRooms: '', tripleRooms: '', singleBedRate: '', doubleSharingRate: '', tripleSharingRate: '', facilities: '' });
  const [documents, setDocuments] = useState({});
  const [pgMessage, setPgMessage] = useState(null);
  const [inventory, setInventory] = useState(null);
  const [inventoryError, setInventoryError] = useState(null);
  const [roomSharing, setRoomSharing] = useState(() => onboardingDraft.roomSharing ?? 4);
  const [roomCount, setRoomCount] = useState(() => onboardingDraft.roomCount ?? 1);
  const [onboardingRooms, setOnboardingRooms] = useState(() => onboardingDraft.rooms || []);
  const [onboardingRoomStep, setOnboardingRoomStep] = useState(() => onboardingDraft.roomStep || 0);
  const [savedFloors, setSavedFloors] = useState(() => onboardingDraft.savedFloors || []);
  const [onboardingActiveFloor, setOnboardingActiveFloor] = useState(() => onboardingDraft.activeFloor || 'Ground Floor');

  useEffect(() => {
    if (!draftKey) return;
    const hasDraft = Object.values(pgForm).some(value => String(value || '').trim())
      || onboardingRooms.length > 0
      || savedFloors.length > 0
      || roomSharing !== 4
      || roomCount !== 1;
    if (!hasDraft) {
      localStorage.removeItem(draftKey);
      return;
    }
    try {
      localStorage.setItem(draftKey, JSON.stringify({
        pgForm,
        roomSharing,
        roomCount,
        rooms: onboardingRooms,
        roomStep: onboardingRoomStep,
        savedFloors,
        activeFloor: onboardingActiveFloor,
      }));
    } catch (_) {
      setPgMessage('Unable to save this draft in browser storage.');
    }
  }, [draftKey, pgForm, roomSharing, roomCount, onboardingRooms, onboardingRoomStep, savedFloors, onboardingActiveFloor]);

  useEffect(()=>{
    async function load(){
      try{
        const [c, t, allPgs] = await Promise.all([api.getCustomers(), api.getTickets(), api.getAllPgs()]);
        const ownerPgs = allPgs.filter(pg => String(pg.ownerId) === String(user?.id));
        setCustomers(c);
        setTickets(t);
        setOwnedPgs(ownerPgs);
        if (ownerPgs.length) setSelectedPgId(String(ownerPgs[0].id));
      }catch(e){ setError('Failed to load data'); }
      finally{ setLoading(false); }
    }
    load();
  },[user?.id]);

  useEffect(() => {
    if (!selectedPgId) { setInventory(null); return; }
    let active = true;
    api.getPgInventory(selectedPgId)
      .then(value => { if (active) { setInventory(value); setInventoryError(null); } })
      .catch(() => { if (active) setInventoryError('Unable to load this property inventory.'); });
    return () => { active = false; };
  }, [selectedPgId]);

  if (loading) return <div className="card empty-state">Loading your workspace...</div>;
  if (error) return <div className="error" role="alert">{error}</div>;
  const derivedTotalBeds = onboardingRooms.reduce((sum, room) => sum + room.sharing, 0);
  const derivedOccupiedBeds = onboardingRooms.reduce((sum, room) => sum + room.occupants.length, 0);

  async function submitPg(event) {
    event.preventDefault();
    setPgMessage(null);
    try {
      const required = ['ownershipProof','ownerKyc','propertyRegistration','fireSafetyCertificate','addressProof'];
      if (required.some(key => !documents[key])) { setPgMessage('Upload all five required documents.'); return; }
      if (!onboardingRooms.length) { setPgMessage('Generate and configure the room layouts before submitting the PG.'); return; }
      if (onboardingRooms.some(room => room.lowerBeds + room.upperBeds !== room.sharing)) { setPgMessage('Each room must have lower and upper bed counts equal to its sharing capacity.'); return; }
      const assignedPeople = onboardingRooms.flatMap(room => room.occupants);
      const identifiers = assignedPeople.flatMap(person => [person.email && `email:${person.email.trim().toLowerCase()}`, person.phone && `phone:${person.phone.trim()}`].filter(Boolean));
      if (new Set(identifiers).size !== identifiers.length) { setPgMessage('A person can only be assigned to one bed in this property.'); return; }
      const roomSharingCounts = onboardingRooms.reduce((accumulator, room) => {
        const sharing = Number(room.sharing);
        accumulator[sharing] = (accumulator[sharing] || 0) + 1;
        return accumulator;
      }, {});
      const legacyRoomCounts = [1, 2, 3].map(capacity => onboardingRooms.filter(room => room.sharing === capacity).length);
      const saved = await api.submitPg({
        ...pgForm,
        ownerId: user?.id,
        latitude: Number(pgForm.latitude),
        longitude: Number(pgForm.longitude),
        totalBeds: derivedTotalBeds,
        availableBeds: derivedTotalBeds - derivedOccupiedBeds,
        singleRooms: legacyRoomCounts[0], doubleRooms: legacyRoomCounts[1], tripleRooms: legacyRoomCounts[2],
        roomSharingCounts: JSON.stringify(roomSharingCounts),
        roomSharingRates: JSON.stringify({
          1: pgForm.singleBedRate ? Number(pgForm.singleBedRate) : null,
          2: pgForm.doubleSharingRate ? Number(pgForm.doubleSharingRate) : null,
          3: pgForm.tripleSharingRate ? Number(pgForm.tripleSharingRate) : null,
        }),
        singleBedRate: Number(pgForm.singleBedRate), doubleSharingRate: Number(pgForm.doubleSharingRate), tripleSharingRate: Number(pgForm.tripleSharingRate)
      }, documents, onboardingRooms.map(room => ({
        roomNumber: room.roomNumber,
        floorName: room.floorName,
        sharing: room.sharing,
        lowerBeds: room.lowerBeds,
        upperBeds: room.upperBeds,
        occupants: room.occupants.map(({ bedNumber, name, email, phone }) => ({ bedNumber, name, email, phone }))
      })));
      if (draftKey) localStorage.removeItem(draftKey);
      setPgForm({ name: '', address: '', description: '', latitude: '', longitude: '', totalBeds: '', availableBeds: '', singleRooms: '', doubleRooms: '', tripleRooms: '', singleBedRate: '', doubleSharingRate: '', tripleSharingRate: '', facilities: '' });
      setDocuments({});
      setRoomSharing(4); setRoomCount(1); setOnboardingRooms([]); setOnboardingRoomStep(0);
      setSavedFloors([]); setOnboardingActiveFloor('Ground Floor');
      setPgMessage('PG details, room layouts, and bed occupancy submitted for review.');
      setOwnedPgs(current => [...current.filter(pg => pg.id !== saved.id), saved]);
      setSelectedPgId(String(saved.id));
    } catch (submitError) {
      setPgMessage(submitError?.data?.message || 'Unable to submit PG details.');
    }
  }

  return (
    <div>
      <WorkspaceIntro eyebrow="Owner workspace" title={`Welcome, ${user?.name || 'owner'}`} text="Manage your properties, occupants, collections, and maintenance from one place." status="Owner" />
      <div className="grid">
        <div className="card stat-card">
          <span className="stat-label">Active customers</span>
          <strong className="stat-value">{customers.length}</strong>
        </div>
        <div className="card stat-card">
          <span className="stat-label">Open requests</span>
          <strong className="stat-value">{tickets.length}</strong>
        </div>
      </div>

      <section className="card">
        <div className="section-heading">
          <div><p className="eyebrow">Latest activity</p><h3>Recent customers</h3></div>
          <span className="subtle">{customers.length} total</span>
        </div>
        {customers.length === 0 ? <div className="empty-state">No customers yet. Add your first customer to get started.</div> : (
          <ul className="list">
            {customers.slice(0,5).map(c => <li className="list-item" key={c.id}><span><strong>{c.name}</strong><small>{c.email}</small></span><span className="status">Customer</span></li>)}
          </ul>
        )}
      </section>
      <section className="card">
        <p className="eyebrow">Property submission</p><h3>Add PG details for admin review</h3>
        <form onSubmit={submitPg} className="form-grid">
          <input placeholder="PG name" value={pgForm.name} onChange={e=>setPgForm({...pgForm,name:e.target.value})} required />
          <input placeholder="Full address / PIN code" value={pgForm.address} onChange={e=>setPgForm({...pgForm,address:e.target.value})} required />
          <textarea placeholder="Description and business details" value={pgForm.description} onChange={e=>setPgForm({...pgForm,description:e.target.value})} />
          <input placeholder="Latitude" type="number" step="any" value={pgForm.latitude} onChange={e=>setPgForm({...pgForm,latitude:e.target.value})} required />
          <input placeholder="Longitude" type="number" step="any" value={pgForm.longitude} onChange={e=>setPgForm({...pgForm,longitude:e.target.value})} required />
          <button className="btn btn-secondary location-button" type="button" onClick={() => navigator.geolocation?.getCurrentPosition(pos => setPgForm({...pgForm, latitude: pos.coords.latitude, longitude: pos.coords.longitude}), () => setPgMessage('Location permission is required.'))}>Use current browser location</button>
          <input placeholder="Total beds (calculated)" type="number" value={derivedTotalBeds} readOnly />
          <input placeholder="Available beds (calculated)" type="number" value={derivedTotalBeds - derivedOccupiedBeds} readOnly />
          <input placeholder="Single bed monthly rate" type="number" value={pgForm.singleBedRate} onChange={e=>setPgForm({...pgForm,singleBedRate:e.target.value})} />
          <input placeholder="Double sharing rate" type="number" min="0" value={pgForm.doubleSharingRate} onChange={e=>setPgForm({...pgForm,doubleSharingRate:e.target.value})} />
          <input placeholder="Triple sharing rate" type="number" min="0" value={pgForm.tripleSharingRate} onChange={e=>setPgForm({...pgForm,tripleSharingRate:e.target.value})} />
          <FacilityPicker value={pgForm.facilities} onChange={facilities => setPgForm(current => ({ ...current, facilities }))} />
          <div className="document-grid onboarding-room-section"><strong>Room and bed allocation</strong><p className="subtle">Choose sharing and room count, then configure each bed before submitting the PG.</p><OnboardingRoomBuilder sharing={roomSharing} setSharing={setRoomSharing} roomCount={roomCount} setRoomCount={setRoomCount} rooms={onboardingRooms} setRooms={setOnboardingRooms} activeStep={onboardingRoomStep} setActiveStep={setOnboardingRoomStep} savedFloors={savedFloors} setSavedFloors={setSavedFloors} activeFloor={onboardingActiveFloor} setActiveFloor={setOnboardingActiveFloor} /></div>
          <div className="document-grid"><strong>Required documents</strong>{[['ownershipProof','Ownership / lease proof'],['ownerKyc','Owner ID / KYC'],['propertyRegistration','Property registration'],['fireSafetyCertificate','Fire / safety certificate'],['addressProof','Address proof']].map(([key,label]) => <label key={key}>{label}<input type="file" required onChange={e=>setDocuments({...documents,[key]:e.target.files[0]})} /></label>)}</div>
          <button className="btn" type="submit">Submit for approval</button>
        </form>
        {pgMessage && <div className="error" role="status">{pgMessage}</div>}
      </section>
      <section className="card owner-inventory-picker">
        <div className="section-heading"><div><p className="eyebrow">Room management</p><h3>Room and bed allocation</h3></div></div>
        {ownedPgs.length === 0 ? <div className="empty-state">Submit a PG property to configure rooms and assign occupants to beds.</div> : <>
          <label htmlFor="owner-pg-select">Property</label>
          <select id="owner-pg-select" value={selectedPgId} onChange={event => setSelectedPgId(event.target.value)}>
            {ownedPgs.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
          </select>
            {ownedPgs.find(pg => String(pg.id) === String(selectedPgId))?.approved && <OwnerPropertyEditor
              key={selectedPgId}
              property={ownedPgs.find(pg => String(pg.id) === String(selectedPgId))}
              onSaved={updated => setOwnedPgs(current => current.map(pg => pg.id === updated.id ? updated : pg))}
            />}
        </>}
      </section>
      {inventory && <InventoryCard key={selectedPgId} pgId={selectedPgId} inventory={inventory} onChange={setInventory} setError={setInventoryError} />}
      {inventoryError && <div className="error" role="alert">{inventoryError}</div>}
    </div>
  );
}

function InventoryCard({ pgId, inventory, onChange, setError }) {
  const initialRooms = inventory.rooms || [];
  const [rooms, setRooms] = useState(() => initialRooms.map(room => ({
    roomNumber: room.roomNumber,
    floorName: room.floorName || 'Ground Floor',
    sharing: Number(room.capacity || room.beds?.length || 4),
    lowerBeds: room.beds?.filter(bed => (bed.bedType || 'LOWER') === 'LOWER').length ?? Number(room.capacity || 4),
    upperBeds: room.beds?.filter(bed => bed.bedType === 'UPPER').length ?? 0,
    beds: room.beds || []
  })));
  const [activeFloor, setActiveFloor] = useState(initialRooms[0]?.floorName || 'Ground Floor');
  const [requestedRoomCount, setRequestedRoomCount] = useState(initialRooms.filter(room => (room.floorName || 'Ground Floor') === (initialRooms[0]?.floorName || 'Ground Floor')).length || 1);
  const [selectedSharing, setSelectedSharing] = useState(Number(initialRooms[0]?.capacity || 4));
  const [activeStep, setActiveStep] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingBed, setEditingBed] = useState(null);
  const [occupant, setOccupant] = useState({ name: '', email: '', phone: '' });
  const [pendingOccupants, setPendingOccupants] = useState({});
  const [localError, setLocalError] = useState('');
  const [bookingHistory, setBookingHistory] = useState([]);
  const [historyError, setHistoryError] = useState('');
  const floorOptions = [...new Set([...STANDARD_FLOOR_NAMES, ...rooms.map(room => room.floorName || 'Ground Floor')])];
  const floorRooms = rooms.map((room, index) => ({ room, index }))
    .filter(({ room }) => (room.floorName || 'Ground Floor') === activeFloor);
  const roomCount = floorRooms.length;

  async function refreshBookingHistory() {
    try {
      setBookingHistory(await api.getPgBookingHistory(pgId));
      setHistoryError('');
    } catch (_) {
      setHistoryError('Booking history could not be loaded.');
    }
  }

  useEffect(() => {
    let active = true;
    api.getPgBookingHistory(pgId)
      .then(history => { if (active) { setBookingHistory(history); setHistoryError(''); } })
      .catch(() => { if (active) setHistoryError('Booking history could not be loaded.'); });
    return () => { active = false; };
  }, [pgId]);

  function roomKey(roomNumber, bedNumber) { return `${roomNumber}:${bedNumber}`; }
  function resizeRooms(nextCount) {
    const count = Math.max(1, Math.min(100, nextCount));
    if (count < floorRooms.length) {
      const removed = floorRooms.slice(count).map(({ room }) => room);
      const removedNumbers = new Set(removed.map(room => room.roomNumber));
      const hasPendingOccupant = Object.entries(pendingOccupants).some(([key, details]) => details && removedNumbers.has(key.split(':')[0]));
      if (hasPendingOccupant || removed.some(room => room.beds.some(bed => bed.status === 'OCCUPIED'))) {
        setLocalError('Move occupants from rooms being removed before reducing the room count.');
        return;
      }
    }
    const nextFloorRooms = floorRooms.slice(0, count).map(({ room }) => room);
    while (nextFloorRooms.length < count) {
      const number = rooms.length + (nextFloorRooms.length - floorRooms.length) + 1;
      nextFloorRooms.push({ roomNumber: `Room ${String(number).padStart(2, '0')}`, floorName: activeFloor, sharing: selectedSharing, lowerBeds: selectedSharing, upperBeds: 0, beds: [] });
    }
    const otherFloorRooms = rooms.filter(room => (room.floorName || 'Ground Floor') !== activeFloor);
    setRooms([...otherFloorRooms, ...nextFloorRooms]);
    setRequestedRoomCount(count);
    setLocalError('');
    setCompleted(false);
    if (activeStep >= count) setActiveStep(Math.max(count - 1, 0));
  }
  function updateRoom(index, values) {
    setRooms(current => current.map((room, roomIndex) => roomIndex === index ? { ...room, ...values } : room));
    setCompleted(false);
  }
  function moveRoomToFloor(index, floorName) {
    const movedRooms = rooms.map((room, roomIndex) => roomIndex === index ? { ...room, floorName } : room);
    const destinationPosition = movedRooms
      .map((room, roomIndex) => ({ room, index: roomIndex }))
      .filter(({ room }) => (room.floorName || 'Ground Floor') === floorName)
      .findIndex(({ index: roomIndex }) => roomIndex === index);
    setRooms(movedRooms);
    setActiveFloor(floorName);
    setActiveStep(destinationPosition);
    setCompleted(false);
  }
  function bedFor(room, bedNumber) {
    return room.beds.find(bed => Number(bed.bedNumber) === bedNumber) || null;
  }
  function occupancyFor(room, bedNumber) {
    const key = roomKey(room.roomNumber, bedNumber);
    if (Object.prototype.hasOwnProperty.call(pendingOccupants, key)) return pendingOccupants[key];
    const bed = bedFor(room, bedNumber);
    return bed?.status === 'OCCUPIED' ? { name: bed.occupantName || '', email: bed.occupantEmail || '', phone: bed.occupantPhone || '' } : null;
  }
  function statsFor(room, type) {
    const count = type === 'LOWER' ? room.lowerBeds : room.upperBeds;
    const first = type === 'LOWER' ? 1 : room.lowerBeds + 1;
    let occupied = 0;
    for (let number = first; number < first + count; number++) if (occupancyFor(room, number)) occupied++;
    return { total: count, occupied, available: count - occupied };
  }
  const overall = rooms.reduce((summary, room) => {
    const lower = statsFor(room, 'LOWER');
    const upper = statsFor(room, 'UPPER');
    summary.totalBeds += lower.total + upper.total;
    summary.occupied += lower.occupied + upper.occupied;
    return summary;
  }, { totalBeds: 0, occupied: 0 });
  overall.available = overall.totalBeds - overall.occupied;
  const floorTotals = floorRooms.reduce((summary, { room }) => {
    const lower = statsFor(room, 'LOWER');
    const upper = statsFor(room, 'UPPER');
    summary.totalBeds += lower.total + upper.total;
    summary.occupied += lower.occupied + upper.occupied;
    return summary;
  }, { totalBeds: 0, occupied: 0 });
  floorTotals.available = floorTotals.totalBeds - floorTotals.occupied;

  async function saveConfiguration(destination) {
    const selectedRooms = rooms;
    if (floorRooms.some(({ room }) => room.lowerBeds < 0 || room.upperBeds < 0 || room.lowerBeds + room.upperBeds !== room.sharing)) {
      setLocalError('For every room, lower and upper beds must add up to its read-only sharing capacity.');
      return;
    }
    setSaving(true);
    setLocalError('');
    try {
      let saved = await api.configurePgRooms(pgId, selectedRooms.map(room => ({
        roomNumber: room.roomNumber,
        floorName: room.floorName || 'Ground Floor',
        sharing: room.sharing,
        lowerBeds: room.lowerBeds,
        upperBeds: room.upperBeds
      })));
      for (const [key, details] of Object.entries(pendingOccupants)) {
        if (!details) continue;
        const [roomNumber, bedNumber] = key.split(':');
        const targetRoom = saved.rooms.find(room => room.roomNumber === roomNumber);
        const targetBed = targetRoom?.beds.find(bed => Number(bed.bedNumber) === Number(bedNumber));
        if (targetBed) {
          await api.updateBedOccupancy(targetBed.id, { occupied: true, occupancySource: 'ONBOARDING', occupantName: details.name, occupantEmail: details.email, occupantPhone: details.phone });
        }
      }
      saved = await api.getPgInventory(pgId);
      onChange(saved);
      await refreshBookingHistory();
      setRooms(saved.rooms.map(room => ({
        roomNumber: room.roomNumber,
        floorName: room.floorName || 'Ground Floor',
        sharing: Number(room.capacity),
        lowerBeds: room.beds.filter(bed => bed.bedType === 'LOWER').length,
        upperBeds: room.beds.filter(bed => bed.bedType === 'UPPER').length,
        beds: room.beds
      })));
      setRequestedRoomCount(saved.rooms.filter(room => (room.floorName || 'Ground Floor') === activeFloor).length || 1);
      setPendingOccupants({});
      if (destination === 'complete') setCompleted(true);
      else setActiveStep(destination);
    } catch (saveError) {
      setLocalError(saveError?.data?.message || 'Unable to save room allocation.');
    } finally {
      setSaving(false);
    }
  }
  async function toggleBed(room, bedNumber) {
    const key = roomKey(room.roomNumber, bedNumber);
    const currentOccupant = occupancyFor(room, bedNumber);
    if (currentOccupant) {
      const bed = bedFor(room, bedNumber);
      if (!bed) {
        setPendingOccupants(current => ({ ...current, [key]: null }));
      } else {
        try {
          await api.updateBedOccupancy(bed.id, { occupied: false });
          const updated = await api.getPgInventory(pgId);
          onChange(updated);
          await refreshBookingHistory();
          setRooms(current => current.map(item => item.roomNumber === room.roomNumber ? { ...item, beds: item.beds.map(existing => existing.id === bed.id ? { ...existing, status: 'VACANT', occupantName: null, occupantEmail: null, occupantPhone: null } : existing) } : item));
        } catch (vacateError) { setLocalError(vacateError?.data?.message || 'Unable to mark this bed available.'); }
      }
      return;
    }
    setEditingBed(key);
    setOccupant({ name: '', email: '', phone: '' });
  }
  async function saveOccupant(room, bedNumber) {
    if (!occupant.name.trim() || (!occupant.email.trim() && !occupant.phone.trim())) {
      setLocalError('Enter the occupant name and at least an email address or phone number.');
      return;
    }
    const email = occupant.email.trim().toLowerCase();
    const phone = occupant.phone.trim();
    const duplicate = rooms.some(candidate => candidate.beds.some(bed => bed.status === 'OCCUPIED' && bed.id !== bedFor(room, bedNumber)?.id
      && ((email && bed.occupantEmail?.trim().toLowerCase() === email) || (phone && bed.occupantPhone?.trim() === phone))))
      || Object.entries(pendingOccupants).some(([key, details]) => key !== roomKey(room.roomNumber, bedNumber) && details
        && ((email && details.email?.trim().toLowerCase() === email) || (phone && details.phone?.trim() === phone)));
    if (duplicate) { setLocalError('This person is already assigned to another bed in this property.'); return; }

    const bed = bedFor(room, bedNumber);
    const details = { name: occupant.name.trim(), email, phone };
    if (!bed) setPendingOccupants(current => ({ ...current, [roomKey(room.roomNumber, bedNumber)]: details }));
    else {
      try {
        await api.updateBedOccupancy(bed.id, { occupied: true, occupancySource: 'ONBOARDING', occupantName: details.name, occupantEmail: details.email, occupantPhone: details.phone });
        const updated = await api.getPgInventory(pgId);
        onChange(updated);
        await refreshBookingHistory();
        setRooms(current => current.map(item => item.roomNumber === room.roomNumber ? { ...item, beds: item.beds.map(existing => existing.id === bed.id ? { ...existing, status: 'OCCUPIED', occupantName: details.name, occupantEmail: details.email, occupantPhone: details.phone } : existing) } : item));
      } catch (occupancyError) { setLocalError(occupancyError?.data?.message || 'Unable to assign this occupant.'); return; }
    }
    setEditingBed(null);
    setOccupant({ name: '', email: '', phone: '' });
    setLocalError('');
  }
  function renderBeds(room, type) {
    const count = type === 'LOWER' ? room.lowerBeds : room.upperBeds;
    const first = type === 'LOWER' ? 1 : room.lowerBeds + 1;
    return <div className="sleeper-beds">{Array.from({ length: count }, (_, index) => {
      const bedNumber = first + index;
      const bed = bedFor(room, bedNumber);
      const key = roomKey(room.roomNumber, bedNumber);
      const details = occupancyFor(room, bedNumber);
      const editing = editingBed === key;
      return <div className={`sleeper-unit ${details ? 'sleeper-occupied' : 'sleeper-available'}`} key={key}>
        <button className="sleeper-bed" type="button" onClick={() => toggleBed(room, bedNumber)} aria-label={`${details ? 'Vacate' : 'Assign'} bed ${bedNumber}, ${type}`}>
          <span className="bed-icon" aria-hidden="true"><i /></span>
          <span className="sleeper-bed-copy"><strong>Bed {bedNumber}</strong><small>{type}</small></span>
          <span className="bed-status">{details ? 'Occupied' : 'Available'}</span>
          {details && <span className="bed-resident">{details.name || 'Assigned occupant'}</span>}
          {bed?.occupantEmail && details && <span className="bed-contact">{bed.occupantEmail}</span>}
        </button>
        {editing && <form className="occupant-assignment" onSubmit={event => { event.preventDefault(); saveOccupant(room, bedNumber); }}>
          <label>Occupant name<input value={occupant.name} onChange={event => setOccupant(current => ({ ...current, name: event.target.value }))} required /></label>
          <label>Email<input type="email" value={occupant.email} onChange={event => setOccupant(current => ({ ...current, email: event.target.value }))} /></label>
          <label>Phone<input type="tel" value={occupant.phone} onChange={event => setOccupant(current => ({ ...current, phone: event.target.value }))} /></label>
          <div className="assignment-actions"><button className="btn btn-secondary" type="submit">Assign bed</button><button className="btn-link-light" type="button" onClick={() => setEditingBed(null)}>Cancel</button></div>
        </form>}
      </div>;
    })}{count === 0 && <p className="empty-sleeper">No {type.toLowerCase()} beds configured.</p>}</div>;
  }
  function renderRoomSummary(room, index) {
    const lower = statsFor(room, 'LOWER');
    const upper = statsFor(room, 'UPPER');
    const total = lower.total + upper.total;
    const occupied = lower.occupied + upper.occupied;
    return <div className="room-summary-block" key={room.roomNumber}>
      <h4>Room {room.roomNumber} <span className="room-floor-label">{room.floorName || 'Ground Floor'}</span></h4>
      <div className="table-wrap"><table className="allocation-table"><thead><tr><th>Bed type</th><th>Total</th><th>Occupied</th><th>Available</th></tr></thead><tbody>
        <tr><td>Lower</td><td>{lower.total}</td><td>{lower.occupied}</td><td>{lower.available}</td></tr>
        <tr><td>Upper</td><td>{upper.total}</td><td>{upper.occupied}</td><td>{upper.available}</td></tr>
        <tr className="summary-total"><td>Total</td><td>{total}</td><td>{occupied}</td><td>{total - occupied}</td></tr>
      </tbody></table></div>
    </div>;
  }

  const activeRoom = floorRooms[activeStep]?.room;
  return <section className="card allocation-card">
    <div className="allocation-heading"><div><p className="eyebrow">PG owner inventory</p><h3>Room and bed allocation</h3><p className="subtle">Configure each room independently, then assign current occupants to specific beds.</p></div></div>
    <div className="allocation-totals">
      {[['Rooms on ' + activeFloor, roomCount], ['Beds on ' + activeFloor, floorTotals.totalBeds], ['Occupied', floorTotals.occupied], ['Available', floorTotals.available]].map(([label, value]) => <div className="allocation-total" key={label}><span>{label}</span><strong>{value}</strong></div>)}
    </div>
    <div className="room-generation-controls inventory-floor-controls">
      <label htmlFor="inventory-floor-select">Floor<select id="inventory-floor-select" value={activeFloor} onChange={event => {
        const nextFloor = event.target.value;
        const nextFloorRooms = rooms.filter(room => (room.floorName || 'Ground Floor') === nextFloor);
        setActiveFloor(nextFloor);
        setActiveStep(0);
        setSelectedSharing(Number(nextFloorRooms[0]?.sharing || selectedSharing));
        setRequestedRoomCount(nextFloorRooms.length || 1);
        setCompleted(false);
        setLocalError('');
      }}>{floorOptions.map(floor => <option key={floor} value={floor}>{floor}</option>)}</select></label>
      <label htmlFor="room-sharing">Sharing<select id="room-sharing" value={selectedSharing} onChange={event => setSelectedSharing(Number(event.target.value))}>{Array.from({ length: 16 }, (_, index) => index + 1).map(sharing => <option key={sharing} value={sharing}>{sharing} sharing</option>)}</select></label>
      <label htmlFor="room-count">No. of Rooms<input id="room-count" type="number" min="1" max="100" value={requestedRoomCount} onChange={event => setRequestedRoomCount(Math.max(1, Math.min(100, Number(event.target.value) || 1)))} /></label>
      <button className="btn btn-secondary" type="button" disabled={saving} onClick={() => resizeRooms(requestedRoomCount)}>{roomCount ? 'Add / update rooms' : 'Add rooms'}</button>
    </div>
    {completed ? <>
      <div className="final-summary-heading"><div><p className="eyebrow">Completed allocation</p><h3>Room allocation summary</h3></div><button className="btn btn-secondary" type="button" onClick={() => { setCompleted(false); setActiveStep(Math.max(roomCount - 1, 0)); }}>Edit rooms</button></div>
      {floorOptions.filter(floor => rooms.some(room => (room.floorName || 'Ground Floor') === floor)).map(floor => <section className="sharing-room-section" key={floor}><h4 className="sharing-section-title">{floor}<span>{rooms.filter(room => (room.floorName || 'Ground Floor') === floor).length} rooms</span></h4><div className="room-summary-list">{rooms.filter(room => (room.floorName || 'Ground Floor') === floor).map(renderRoomSummary)}</div></section>)}
      <div className="overall-summary"><strong>All floors</strong><span>{rooms.length} rooms</span><span>{overall.totalBeds} beds</span><span>{overall.occupied} occupied</span><span>{overall.available} available</span></div>
    </> : activeRoom ? <>
      <nav className="room-stepper" aria-label={`${activeFloor} room configuration steps`}>{floorRooms.map(({ room, index }, position) => <button key={room.roomNumber} type="button" className={`room-step ${position === activeStep ? 'is-current' : ''} ${position < activeStep ? 'is-complete' : ''}`} onClick={() => setActiveStep(position)} disabled={saving}><span>{position < activeStep ? '✓' : position + 1}</span>Room {room.roomNumber}</button>)}</nav>
      <div className="active-room-heading"><div><p className="eyebrow">{activeFloor} · Step {activeStep + 1} of {roomCount}</p><h3>{activeRoom.roomNumber}</h3><label className="room-name-field">Floor<select value={activeRoom.floorName || 'Ground Floor'} onChange={event => moveRoomToFloor(floorRooms[activeStep].index, event.target.value)}>{floorOptions.map(floor => <option key={floor} value={floor}>{floor}</option>)}</select></label></div><label className="sharing-field">Sharing<input value={`${activeRoom.sharing} sharing`} readOnly aria-readonly="true" /></label></div>
      <div className="bed-count-controls">
        <label>Lower beds<input type="number" min="0" max={activeRoom.sharing} value={activeRoom.lowerBeds} onChange={event => updateRoom(floorRooms[activeStep].index, { lowerBeds: Math.min(activeRoom.sharing, Math.max(0, Number(event.target.value))) })} /></label>
        <label>Upper beds<input type="number" min="0" max={activeRoom.sharing} value={activeRoom.upperBeds} onChange={event => updateRoom(floorRooms[activeStep].index, { upperBeds: Math.min(activeRoom.sharing, Math.max(0, Number(event.target.value))) })} /></label>
        <p className={activeRoom.lowerBeds + activeRoom.upperBeds === activeRoom.sharing ? 'capacity-check valid' : 'capacity-check invalid'}>{activeRoom.lowerBeds + activeRoom.upperBeds} of {activeRoom.sharing} beds configured</p>
      </div>
      <div className="sleeper-layout">
        <section className="sleeper-deck"><div className="deck-heading"><h4>Lower</h4><span>{statsFor(activeRoom, 'LOWER').available} available</span></div>{renderBeds(activeRoom, 'LOWER')}</section>
        <section className="sleeper-deck"><div className="deck-heading"><h4>Upper</h4><span>{statsFor(activeRoom, 'UPPER').available} available</span></div>{renderBeds(activeRoom, 'UPPER')}</section>
      </div>
      <div className="room-summary-current">{renderRoomSummary(activeRoom, activeStep)}</div>
      {localError && <div className="error" role="alert">{localError}</div>}
      <div className="wizard-actions"><button className="btn btn-secondary" type="button" disabled={activeStep === 0 || saving} onClick={() => setActiveStep(step => step - 1)}>Back</button>{activeStep < roomCount - 1
        ? <button className="btn" type="button" disabled={saving} onClick={() => saveConfiguration(activeStep + 1)}>{saving ? 'Saving...' : 'Save and next'}</button>
        : <button className="btn" type="button" disabled={saving} onClick={() => saveConfiguration('complete')}>{saving ? 'Saving...' : 'Save / complete'}</button>}</div>
    </> : <div className="empty-state">Choose a sharing capacity and number of rooms, then select Add rooms to generate the room steps.</div>}
    <section className="booking-history-section">
      <div className="section-heading"><div><p className="eyebrow">Result set</p><h3>Booked rooms history</h3></div><span className="status">{bookingHistory.length} events</span></div>
      {historyError ? <div className="error" role="alert">{historyError}</div> : bookingHistory.length === 0 ? <div className="empty-state">No room bookings yet. Filled and released beds will appear here.</div> : <div className="table-wrap"><table className="table booking-history-table"><thead><tr><th>Date / time</th><th>Room</th><th>Bed</th><th>Type</th><th>Result</th><th>Occupant</th><th>Contact</th></tr></thead><tbody>
        {bookingHistory.map(entry => <tr key={entry.id}><td>{entry.changedAt ? new Date(entry.changedAt).toLocaleString() : '—'}</td><td>{entry.roomNumber}</td><td>{entry.bedNumber}</td><td>{entry.bedType}</td><td><span className={`history-action ${entry.action === 'BOOKED' ? 'history-booked' : 'history-released'}`}>{entry.action === 'BOOKED' ? 'Booked' : 'Released'}</span></td><td>{entry.occupantName || '—'}</td><td>{entry.occupantEmail || entry.occupantPhone || '—'}</td></tr>)}
      </tbody></table></div>}
    </section>
  </section>;
}

function OccupantDashboard({ user }) {
  return <div>
    <WorkspaceIntro eyebrow="Occupant workspace" title={`Welcome, ${user?.name || 'occupant'}`} text="Find a comfortable home, keep your payments visible, and raise support requests when you need help." status="Occupant" />
    <div className="grid">
      <div className="card stat-card"><span className="stat-label">Current stay</span><strong className="stat-value">Not assigned</strong><p className="subtle">Search approved properties to send a join request.</p></div>
      <div className="card stat-card"><span className="stat-label">Next payment</span><strong className="stat-value">—</strong><p className="subtle">Your invoice will appear here after you join a property.</p></div>
    </div>
    <section className="card">
      <p className="eyebrow">Getting started</p><h3>Find your next stay</h3>
      <p className="subtle">Explore available PGs by location and review beds, pricing, facilities, and property details before requesting a place.</p>
      <a className="btn" href="/map">Explore PGs</a>
    </section>
  </div>;
}

function AdminDashboard({ user }) {
  const [owners, setOwners] = useState([]);
  const [pgs, setPgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [docs, setDocs] = useState({});

  useEffect(() => {
    Promise.all([api.getPendingOwners(), api.getAllPgs()])
      .then(async ([pendingOwners, allPgs]) => {
        setOwners(pendingOwners);
        setPgs(allPgs);
        await Promise.all(allPgs.map(async pg => { try { const values = await api.getPgDocuments(pg.id); setDocs(current => ({ ...current, [pg.id]: values })); } catch (_) { /* property list remains usable */ } }));
      })
      .catch(() => setError('Unable to load admin data'))
      .finally(() => setLoading(false));
  }, []);

  async function approveOwner(id) {
    try {
      await api.approveOwner(id);
      setOwners(current => current.filter(owner => owner.id !== id));
    } catch (approvalError) {
      setError(approvalError?.data?.message || 'Unable to approve owner');
    }

  }
  async function reviewPg(id, approved) {
    const comment = window.prompt(approved ? 'Approval comment (optional)' : 'Reason for denial');
    if (!approved && !comment) return;
    try {
      await api.reviewPg(id, approved, comment || '');
      setPgs(current => current.map(pg => pg.id === id ? { ...pg, approved, reviewComment: comment || '' } : pg));
    } catch (reviewError) { setError(reviewError?.data?.message || 'Unable to review PG'); }
  }
  async function reviewDocument(id, approved) {
    const comment = window.prompt(approved ? 'Document approval comment (optional)' : 'Reason for document denial');
    if (!approved && !comment) return;
    try {
      await api.reviewPgDocument(id, approved, comment || '');
      setDocs(current => Object.fromEntries(Object.entries(current).map(([pgId, values]) => [pgId, values.map(doc => doc.id === id ? {...doc, approved, reviewComment: comment || ''} : doc)])));
    } catch (reviewError) { setError(reviewError?.data?.message || 'Unable to review document'); }
  }

  function formatSharingSummary(rawValue) {
    const parsed = parseSharingSummary(rawValue);
    const summary = Object.entries(parsed)
      .filter(([, count]) => Number(count) > 0)
      .map(([sharing, count]) => `${sharing}-sharing x ${count}`)
      .join(', ');
    return summary || '3-sharing only';
  }

  return <div>
    <WorkspaceIntro eyebrow="Admin workspace" title={`Welcome, ${user?.name || 'administrator'}`} text="Review platform activity and keep owners, properties, and users operating safely." status="Admin" />
    <div className="grid">
      <div className="card stat-card"><span className="stat-label">Owner approvals</span><strong className="stat-value">{loading ? '...' : owners.length}</strong><p className="subtle">Accounts waiting for review.</p></div>
      <div className="card stat-card"><span className="stat-label">PG properties</span><strong className="stat-value">{loading ? '...' : pgs.length}</strong><p className="subtle">All property records in the platform.</p></div>
    </div>
    {error && <div className="error" role="alert">{error}</div>}
    <section className="card">
      <p className="eyebrow">Owner approvals</p><h3>Review pending owners</h3>
      {loading ? <div className="empty-state">Loading approvals...</div> : owners.length === 0 ? <div className="empty-state">No owners are waiting for approval.</div> : (
        <ul className="list">{owners.map(owner => <li className="list-item" key={owner.id}>
          <span><strong>{owner.name}</strong><small>{owner.email} · {owner.phone || 'No phone'}</small></span>
          <button className="btn btn-secondary" type="button" onClick={() => approveOwner(owner.id)}>Approve</button>
        </li>)}</ul>
      )}
    </section>
    <section className="card">
      <p className="eyebrow">PG directory</p><h3>All property details</h3>
      {loading ? <div className="empty-state">Loading properties...</div> : pgs.length === 0 ? <div className="empty-state">No properties found.</div> : (
        <div className="table-wrap"><table className="table"><thead><tr><th>Property</th><th>Address</th><th>Beds</th><th>Approval</th></tr></thead>
          <tbody>{pgs.map(pg => <tr key={pg.id}><td><strong>{pg.name}</strong><small>{pg.description || 'No description'}</small><small>{formatSharingSummary(pg.roomSharingCounts)}</small></td><td>{pg.address || '—'}<small>{pg.latitude}, {pg.longitude}</small></td><td>{pg.availableBeds ?? 0} / {pg.totalBeds ?? 0}</td><td><span className="status">{pg.approved ? 'Approved' : 'Pending'}</span><div className="admin-actions"><button className="btn btn-secondary" type="button" onClick={() => reviewPg(pg.id, true)}>Approve</button><button className="btn btn-danger" type="button" onClick={() => reviewPg(pg.id, false)}>Deny</button></div>{pg.reviewComment && <small>{pg.reviewComment}</small>}<ul className="document-list">{(docs[pg.id] || []).map(doc => <li key={doc.id}><span>{doc.documentType}: {doc.fileName}</span><span className="admin-actions"><button className="btn btn-secondary" type="button" onClick={() => reviewDocument(doc.id, true)}>Approve</button><button className="btn btn-danger" type="button" onClick={() => reviewDocument(doc.id, false)}>Deny</button></span></li>)}</ul></td></tr>)}</tbody>
        </table></div>
      )}
    </section>
  </div>;
}
