import React, { useEffect, useState } from 'react';
import api from '../api';

export default function Customers(){
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name:'', email:'', company:'', phone:'' });
  const [error, setError] = useState(null);

  useEffect(()=>{ load(); },[]);
  async function load(){ setLoading(true); try{ const c = await api.getCustomers(); setList(c); }catch(e){ setError('Failed'); } finally{ setLoading(false); } }

  async function create(e){ e.preventDefault(); setError(null); try{ const saved = await api.createCustomer(form); setList(prev => [saved, ...prev]); setForm({ name:'', email:'', company:'', phone:'' }); }catch(err){ setError('Create failed'); } }

  return (
    <div>
      <div className="page-intro">
        <div><p className="eyebrow">People</p><h1>Customers</h1><p className="subtle">Keep contact details close and your resident records organized.</p></div>
        <span className="status">{list.length} records</span>
      </div>
      <div className="two-col">
        <div>
          <form onSubmit={create} className="card">
            <p className="eyebrow">New record</p><h3>Add a customer</h3><p className="subtle">Add the details your team needs for quick follow-up.</p>
            <label htmlFor="customer-name">Full name</label>
            <input id="customer-name" value={form.name} onChange={e=>setForm({...form, name:e.target.value})} placeholder="e.g. Priya Sharma" required />
            <label htmlFor="customer-email">Email address</label>
            <input id="customer-email" type="email" value={form.email} onChange={e=>setForm({...form, email:e.target.value})} placeholder="priya@example.com" required />
            <label htmlFor="customer-company">Company or college</label>
            <input id="customer-company" value={form.company} onChange={e=>setForm({...form, company:e.target.value})} placeholder="Optional" />
            <label htmlFor="customer-phone">Phone number</label>
            <input id="customer-phone" type="tel" value={form.phone} onChange={e=>setForm({...form, phone:e.target.value})} placeholder="Optional" />
            <button className="btn" type="submit">Save customer</button>
            {error && <div className="error" role="alert">{error}</div>}
          </form>
        </div>

        <div>
          <div className="card">
            <div className="section-heading"><div><p className="eyebrow">Directory</p><h3>Customer list</h3></div></div>
            {loading ? <div className="empty-state">Loading customers...</div> : list.length === 0 ? <div className="empty-state">Your customer directory is empty.</div> : (
              <div className="table-wrap"><table className="table">
                <thead><tr><th>Name</th><th>Email</th><th>Company</th><th>Phone</th></tr></thead>
                <tbody>
                  {list.map(c => (
                    <tr key={c.id}><td>{c.name}</td><td>{c.email}</td><td>{c.company}</td><td>{c.phone}</td></tr>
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
