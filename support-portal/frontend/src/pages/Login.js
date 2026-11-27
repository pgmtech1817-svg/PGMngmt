import React, { useState } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';

export default function Login(){
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('OCCUPANT');
  const [registering, setRegistering] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [resetCodeRequested, setResetCodeRequested] = useState(false);
  const [devCode, setDevCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const clearAuthFlowState = () => {
    setOtp('');
    setOtpRequested(false);
    setResetCodeRequested(false);
    setDevCode('');
    setPassword('');
  };

  const submit = async (e) => {
    e.preventDefault(); setLoading(true); setError(null);
    try{
      if (resetting) {
        if (!resetCodeRequested) {
          const response = await api.forgotPassword(email);
          setDevCode(response.developmentCode || '');
          setResetCodeRequested(true);
          setError('A password reset code was sent to your email.');
        } else {
          await api.resetPassword(email, otp, password);
          setError('Password reset successfully. You can sign in now.');
          setResetting(false);
          setResetCodeRequested(false);
          setOtp('');
        }
      } else if (registering) {
        if (!otpRequested) {
          const response = await api.signup({ name, email, phone, password, role });
          const otpResponse = await api.requestOtp(email, 'SIGNUP');
          setDevCode(otpResponse.developmentCode || '');
          setOtpRequested(true);
          setError(response.message || 'Registration submitted. Verify your OTP to continue.');
        } else {
          await api.verifyOtp(email, otp, 'SIGNUP');
          setError(role === 'OWNER'
            ? 'OTP verified. Your owner account is now waiting for admin approval.'
            : 'OTP verified. You can sign in now.');
          setRegistering(false);
          setOtpRequested(false);
          setOtp('');
          setPassword('');
        }
      } else {
        await api.login({ email, password });
        navigate('/');
      }
    }catch(err){
      const message = err?.data?.message || 'Login failed';
      if (registering && !otpRequested && message === 'Email is already registered') {
        try {
          const otpResponse = await api.requestOtp(email, 'SIGNUP');
          setDevCode(otpResponse.developmentCode || '');
          setOtpRequested(true);
          setError('This email is already registered. A new verification code was sent.');
        } catch (otpError) {
          setError(otpError?.data?.message || message);
        }
      } else {
        setError(message === 'Account is not active'
          ? 'Your owner account is waiting for admin approval.'
          : message);
      }
    }finally{ setLoading(false); }
  };

  return (
    <div className="auth-layout">
      <section className="auth-pitch">
        <span className="pitch-note">PG operations workspace</span>
        <h1>Make every stay feel well managed.</h1>
        <p className="subtle">Keep residents, tickets, and property activity moving from one calm, focused workspace.</p>
      </section>
      <section className="auth-card">
        <p className="eyebrow">Welcome back</p>
        <h2>{resetting ? 'Reset your password' : registering ? 'Create your account' : 'Sign in to your workspace'}</h2>
        <p className="auth-help">{resetting ? 'Request a verification code and choose a new password.' : registering ? 'Owners are reviewed before they can publish a property.' : 'Use your registered account to continue.'}</p>
        <form onSubmit={submit}>
          {registering && !resetting && <>
            <label htmlFor="name">Full name</label>
            <input id="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name" required />
            <label htmlFor="phone">Phone number</label>
            <input id="phone" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Optional until OTP is configured" />
            <label htmlFor="role">Account type</label>
            <select id="role" value={role} onChange={e=>setRole(e.target.value)}>
              <option value="OCCUPANT">Occupant</option>
              <option value="OWNER">PG owner</option>
            </select>
          </>}
          {((registering && otpRequested) || (resetting && resetCodeRequested)) && <>
            <label htmlFor="otp">Verification code</label>
            <input id="otp" inputMode="numeric" maxLength="6" value={otp} onChange={e=>setOtp(e.target.value)} placeholder="Enter your 6-digit OTP" required />
            {devCode && <p className="auth-help">Development OTP: {devCode}</p>}
          </>}
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" required />
          <label htmlFor="password">{resetting ? 'New password' : 'Password'}</label>
          <input id="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={resetting ? 'Choose a new password' : 'Enter your password'} required />
          <button type="submit" className="btn" disabled={loading}>{loading ? 'Please wait...' : resetting ? (resetCodeRequested ? 'Reset password' : 'Send reset code') : registering ? (otpRequested ? 'Verify OTP' : 'Create account') : 'Sign in'}</button>
          {error && <div className="error" role="alert">{error}</div>}
        </form>
        <button className="auth-switch" type="button" onClick={() => {
          setRegistering(!registering);
          setResetting(false);
          clearAuthFlowState();
          setError(null);
        }}>
          {registering ? 'Already have an account? Sign in' : 'Need an account? Register'}
        </button>
        {!registering && <button className="auth-switch" type="button" onClick={() => {
          setResetting(!resetting);
          setRegistering(false);
          clearAuthFlowState();
          setError(null);
        }}>
          {resetting ? 'Back to sign in' : 'Forgot password?'}
        </button>}
      </section>
    </div>
  );
}
