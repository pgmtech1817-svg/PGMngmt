import React, { useEffect, useState } from 'react';
import api from '../api';

export default function Tickets(){
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ title:'', description:'', customer_id:'' });
  const [error, setError] = useState(null);

  useEffect(()=>{ load(); },[]);
  async function load(){ setLoading(true); try{ const t = await api.getTickets(); setList(t); }catch(e){ setError('Failed'); } finally{ setLoading(false); } }

  async function create(e){ e.preventDefault(); setError(null); try{ const saved = await api.createTicket({ title: form.title, description: form.description, customer_id: Number(form.customer_id) }); setList(prev => [saved, ...prev]); setForm({ title:'', description:'', customer_id:'' }); }catch(err){ setError('Create failed'); } }

  return (
    <div>
      <div className="page-intro">
        <div><p className="eyebrow">Support desk</p><h1>Tickets</h1><p className="subtle">Capture issues clearly and keep follow-up visible for everyone.</p></div>
        <span className="status">{list.length} requests</span>
      </div>
      <div className="two-col">
        <div>
          <form onSubmit={create} className="card">
            <p className="eyebrow">New request</p><h3>Create a ticket</h3><p className="subtle">Give your team enough context to resolve it quickly.</p>
            <label htmlFor="ticket-title">Short summary</label>
            <input id="ticket-title" value={form.title} onChange={e=>setForm({...form, title:e.target.value})} placeholder="e.g. Water heater needs attention" required />
            <label htmlFor="ticket-description">What happened?</label>
            <textarea id="ticket-description" value={form.description} onChange={e=>setForm({...form, description:e.target.value})} placeholder="Add useful details, location, or timing" />
            <label htmlFor="ticket-customer">Customer ID</label>
            <input id="ticket-customer" type="number" min="1" value={form.customer_id} onChange={e=>setForm({...form, customer_id:e.target.value})} placeholder="Optional" />
            <button className="btn" type="submit">Create ticket</button>
            {error && <div className="error" role="alert">{error}</div>}
          </form>
        </div>

        <div>
          <div className="card">
            <div className="section-heading"><div><p className="eyebrow">Queue</p><h3>Ticket list</h3></div></div>
            {loading ? <div className="empty-state">Loading tickets...</div> : list.length === 0 ? <div className="empty-state">No support requests are waiting.</div> : (
              <div className="table-wrap"><table className="table">
                <thead><tr><th>Title</th><th>Customer</th><th>Status</th><th>Priority</th></tr></thead>
                <tbody>
                  {list.map(t => (
                    <tr key={t.id}><td><strong>{t.title}</strong></td><td>{t.customer_name || t.customer?.name || 'Unassigned'}</td><td><span className="status">{t.status}</span></td><td>{t.priority || 'Normal'}</td></tr>
                  ))}
                </tbody>
              </table></div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
