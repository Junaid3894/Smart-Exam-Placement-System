import { useEffect, useState } from 'react';
import { Check, Crown, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

export default function PlansPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [checkoutOrder, setCheckoutOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const pRes = await api.get('/subscriptions/plans');
      setPlans(pRes.plans || []);
      if (user) {
        const sRes = await api.get('/subscriptions/me');
        setSubscription(sRes.subscription);
        setTransactions(sRes.transactions || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const startCheckout = async (plan) => {
    if (!user) return navigate('/login');
    try {
      const res = await api.post('/subscriptions/checkout', { planId: plan._id });
      if (res.activated) {
        showToast(`Activated ${plan.name}!`, 'success');
        load();
      } else {
        setCheckoutOrder(res.order);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const confirmPayment = async (outcome) => {
    try {
      await api.post('/payments/webhook', {
        orderId: checkoutOrder.orderId,
        status: outcome,
      });
      showToast('Payment verified & subscription activated!', 'success');
      setCheckoutOrder(null);
      load();
    } catch (err) {
      showToast(err.message, 'error');
      setCheckoutOrder(null);
      load();
    }
  };

  if (loading) return <div className="empty-state">Loading plans…</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Subscription Plans</h1>
          <p className="page-subtitle">
            Free &amp; Premium plans unlocking exclusive company packs and prime mock tests.
          </p>
        </div>
        {subscription && (
          <div className={`badge ${subscription.isPremium ? 'badge-gold' : 'badge-easy'}`} style={{ padding: '8px 14px', fontSize: '0.84rem' }}>
            <Crown size={14} /> Active: {subscription.planName} (until {new Date(subscription.expiresAt).toLocaleDateString()})
          </div>
        )}
      </div>

      <div className="grid grid-3">
        {plans.map((plan) => (
          <div
            key={plan._id}
            className="card"
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 18,
              border: plan.isPremium ? '2px solid var(--primary)' : '1px solid var(--border)',
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <h3 style={{ margin: 0, fontSize: '1.2rem' }}>{plan.name}</h3>
                {plan.badge && <span className={`badge ${plan.isPremium ? 'badge-gold' : 'badge-neutral'}`}>{plan.badge}</span>}
              </div>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--primary)', marginBottom: 4 }}>
                {plan.price === 0 ? 'Free' : `₹${plan.price}`}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-subtle)', marginBottom: 16 }}>
                Valid for {plan.durationDays} days
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 9 }}>
                {plan.features.map((f) => (
                  <li key={f} style={{ display: 'flex', gap: 8, fontSize: '0.87rem', color: 'var(--text-muted)' }}>
                    <Check size={16} color="var(--easy)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              className={`btn btn-block ${plan.isPremium ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => startCheckout(plan)}
            >
              {subscription?.planName === plan.name
                ? 'Current Active Plan'
                : plan.price === 0
                  ? 'Select Free Plan'
                  : 'Upgrade Now'}
            </button>
          </div>
        ))}
      </div>

      {user && transactions.length > 0 && (
        <div className="card table-wrap">
          <h3 className="section-heading">Payment Transaction History</h3>
          <table className="data-table">
            <thead>
              <tr><th>Order ID</th><th>Plan</th><th>Amount</th><th>Status</th><th>Date</th></tr>
            </thead>
            <tbody>
              {transactions.map((tx) => (
                <tr key={tx._id}>
                  <td className="mono">{tx.orderId}</td>
                  <td>{tx.planId?.name || 'Plan'}</td>
                  <td className="mono">₹{tx.amount}</td>
                  <td>
                    <span className={`badge ${tx.status === 'Verified' ? 'badge-easy' : tx.status === 'Failed' ? 'badge-hard' : 'badge-medium'}`}>
                      {tx.status}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-subtle)' }}>
                    {new Date(tx.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Sandbox Checkout Verification Modal (FR-134, TC-019) */}
      {checkoutOrder && (
        <div className="modal-backdrop" onClick={() => setCheckoutOrder(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <ShieldCheck size={24} color="var(--accent)" />
              <h3 style={{ margin: 0 }}>Demo Payment Verification</h3>
            </div>
            <div className="alert alert-info" style={{ marginBottom: 14 }}>
              <div>
                Sandbox gateway mode for academic evaluation. Simulates webhook verification before activating premium access (TC-019).
              </div>
            </div>
            <p style={{ fontSize: '0.92rem' }}>
              Order: <strong className="mono">{checkoutOrder.orderId}</strong><br />
              Plan: <strong>{checkoutOrder.planName}</strong><br />
              Amount: <strong>₹{checkoutOrder.amount}</strong>
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button className="btn btn-outline" onClick={() => confirmPayment('failed')}>
                Simulate Failed Payment
              </button>
              <button className="btn btn-accent" onClick={() => confirmPayment('success')}>
                Simulate Verified Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
