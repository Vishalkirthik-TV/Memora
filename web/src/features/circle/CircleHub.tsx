import React, { useEffect, useState, type ComponentProps } from 'react';
import { apiRequest, selectCircle } from '../../api';
import BrandLogo from '../../components/BrandLogo';
import Icon from '../../components/Icon';
import Dashboard from '../dashboard/Dashboard';
import { useCircleFlow, types, portraitHelp, type CircleFlow, type Call } from './useCircleFlow';
import { preparePortrait } from './portrait';
import './circle.css';

const call: Call = async <T,>(path: string, body?: unknown, mime?: string) => {
  const photo = mime ? await preparePortrait(body as File) : null;
  return apiRequest<T>('/api/circle' + path, body === undefined ? {} : {
    method: 'POST', body: photo ?? JSON.stringify(body),
    headers: photo ? { 'Content-Type': photo.type || 'image/jpeg' } : {},
  });
};

export function captureInvite() {
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.has('invite')) {
    sessionStorage.setItem('neo-invite', hash.get('invite') || 'invalid');
    history.replaceState(null, '', '/auth');
  }
}

function ProfileFields({ flow: f }: { flow: CircleFlow }) {
  const photo = f.state?.profile.photoUrl;
  return <>
    <label className="cc-portrait">
      <span>{photo ? <img src={photo} alt="Profile preview" /> : <Icon name="people" size={32} />}</span>
      <strong>{photo ? 'Change photo' : 'Choose a profile photo'}<small>Required · JPG, PNG or WebP</small></strong>
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
        const file = e.currentTarget.files?.[0];
        if (file && (!f.editing || window.confirm('Replace your profile photo now? This saves immediately for your Care Circle.'))) {
          void f.upload(file, file.type || 'image/jpeg');
        }
        e.currentTarget.value = '';
      }} />
    </label>
    <p className="cc-help">{portraitHelp}</p>
    <label>Your name<input autoComplete="name" maxLength={80} required placeholder="Full name" value={f.form.name}
      onChange={e => f.change({ name: e.target.value })} /></label>
    <div className="cc-split">
      <label>Birthday<input type="date" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} required
        value={f.form.birthday} onChange={e => f.change({ birthday: e.target.value })} /></label>
      <label>{f.isPatient ? 'Relation' : 'Relation to patient'}<input maxLength={80} required placeholder="e.g. Daughter"
        value={f.form.relation} onChange={e => f.change({ relation: e.target.value })} /></label>
    </div>
    {!f.isPatient && <label>Your phone with country code<input type="tel" autoComplete="tel" placeholder="+91 98765 43210"
      maxLength={48} required value={f.form.phone} onChange={e => f.change({ phone: e.target.value })} /></label>}
  </>;
}

function Manage({ flow: f }: { flow: CircleFlow }) {
  const { profile, invitation, members } = f.state!;
  const expired = invitation && Date.parse(invitation.expiresAt) <= Date.now();
  const copy = async (value: string) => {
    try { await navigator.clipboard.writeText(value); f.setNotice('Copied to clipboard.'); }
    catch { f.setError('Select the text and copy it manually.'); }
  };
  return <>
    <div className="cc-line">
      {profile.photoUrl && <img className="cc-mini" src={profile.photoUrl} alt="" />}
      <div><strong>{profile.name}</strong><small>{profile.relation || 'Personal account'} · {profile.birthday}</small></div>
      <button type="button" onClick={() => f.open('edit')}>{f.complete ? 'Edit profile' : 'Set up'}</button>
    </div>
    {invitation && <section className="cc-invite">
      <strong>{expired ? 'Invitation expired' : invitation.paused ? 'Invitations paused' : 'Invite your caregivers'}</strong>
      <p>Anyone with this invitation can join immediately. Share privately.</p>
      {!expired && !invitation.paused && <>
        <div className="cc-line"><code>{invitation.code}</code>
          <button type="button" onClick={() => copy(invitation.code)}>Copy code</button></div>
        <input aria-label="Invite link" readOnly value={invitation.link} onFocus={event => event.target.select()} />
        <div className="cc-actions">
          <button type="button" onClick={() => copy(invitation.link)}>Copy link</button>
          {typeof navigator.share === 'function' && <button type="button" onClick={() =>
            void navigator.share({ title: 'NeoMemory', url: invitation.link, text: 'Join my Care Circle · ' + invitation.code }).catch(() => {})}>Share</button>}
          <small>Expires {new Date(invitation.expiresAt).toLocaleDateString()}</small>
        </div>
      </>}
      <div className="cc-actions">
        {!expired && <button type="button" onClick={() => f.manage('/invite', { action: invitation.paused ? 'resume' : 'pause' })}>
          {invitation.paused ? 'Resume invites' : 'Pause invites'}</button>}
        <button type="button" onClick={() => window.confirm('Replace your link and code? The old ones will stop working.') &&
          f.manage('/invite', { action: 'regenerate' })}>New link and code</button>
      </div>
    </section>}
    {f.complete && <>
      <div className="cc-line"><strong>{invitation ? 'Caregivers' : 'Your circles'}</strong>
        <button type="button" onClick={() => f.manage('')}>Refresh</button></div>
      {!members.length && <p>{invitation ? 'Requests and new members will appear here.' : 'No active circles yet. Check your invitation or ask the patient to approve your request.'}</p>}
      {members.map(member => <div className="cc-line cc-member" key={member.id}>
        <div><strong>{member.name}</strong><small>{[member.relation, member.careType, member.phone, member.status].filter(Boolean).join(' · ')}</small></div>
        {invitation ? <>
          {member.status === 'pending' && <button type="button" onClick={() => f.manage('/members', { id: member.id, approve: true })}>Approve</button>}
          <button className="cc-remove" type="button" onClick={() => window.confirm('Remove ' + member.name + ' from your circle? To keep them from rejoining with an old invite, replace the link and code too.') &&
            f.manage('/members', { id: member.id, approve: false })}>Remove</button>
        </> : member.status === 'active' && <button type="button" onClick={() => { f.select(member.id); f.open('home'); }}>Open</button>}
      </div>)}
      {!invitation && <button className="button button-quiet" type="button" onClick={() => f.open('join')}>Join a circle</button>}
    </>}
    {(profile.role !== 'caregiver' || !f.complete || f.selected) &&
      <button type="button" className="button button-primary" onClick={() => f.open('home')}>Go to dashboard <Icon name="arrow" /></button>}
  </>;
}

type Props = Omit<ComponentProps<typeof Dashboard>, 'onCircle' | 'circleName'>;
export default function CircleHub(props: Props) {
  const [invite] = useState(() => sessionStorage.getItem('neo-invite') || '');
  const f = useCircleFlow(React, call, invite, () => sessionStorage.removeItem('neo-invite'));
  const { form, screen, state, busy } = f;
  const caregiver = f.complete && state?.profile.role === 'caregiver';
  const page = screen === 'home' && caregiver && !f.selected ? 'manage' : screen;
  useEffect(() => { window.scrollTo(0, 0); }, [page]);
  useEffect(() => {
    if (!caregiver || page !== 'home') return;
    const check = () => { void f.manage(''); };
    window.addEventListener('focus', check);
    const interval = setInterval(check, 30000);
    return () => { window.removeEventListener('focus', check); clearInterval(interval); };
  }, [caregiver, page]);
  if (page === 'home' && state) {
    selectCircle(caregiver ? f.selected?.id : undefined);
    return <Dashboard key={f.selected?.id || props.user.id} {...props}
      user={{...props.user, displayName: state.profile.name, role: state.profile.role, setup:state.profile.setup }}
      circleName={caregiver ? f.selected?.name : undefined} onCircle={() => f.open('manage')} />;
  }
  const hasNext = ['details','link','review','join'].includes(page);
  return <main className="cc-page">
    <header><BrandLogo onClick={props.onOpenLanding} />
      <button className="button button-quiet" onClick={props.onSignOut}>Sign out</button></header>
    <div className="cc-frame">
      <section className="cc-card" key={page}>
        <div className="cc-top">
          <span className="cc-symbol"><Icon name={page === 'review' ? 'shield' : page === 'role' ? 'heart' : 'people'} size={26} /></span>
          {f.progress > 0 && <div className="cc-progress">Step {f.progress} of {f.steps.length}
            <div>{f.steps.map((step,i) => <i key={step} data-filled={i < f.progress} />)}</div></div>}
        </div>
        <h1>{screen === 'home' ? 'Your Care Circle' : f.title}</h1>
        <p>{screen === 'home' ? 'Refresh to see whether your request has been approved.' : f.subtitle}</p>
        <form onSubmit={e => { e.preventDefault(); if (hasNext) void f.next(); }}>
          <fieldset disabled={busy}>
            {page === 'loading' && !f.error && <span className="spinner" />}
            {page === 'role' && <>
              <button type="button" className="cc-option" onClick={() => f.choose('patient')}>
                <span><Icon name="heart" /></span><div><strong>Patient</strong><small>I want support in my daily life.</small></div><Icon name="arrow" /></button>
              <button type="button" className="cc-option" onClick={() => f.choose('caregiver')}>
                <span><Icon name="people" /></span><div><strong>Caregiver</strong><small>I’m here to support someone.</small></div><Icon name="arrow" /></button>
            </>}
            {page === 'type' && types.map(t => <button type="button" key={t} className="cc-option cc-type"
              onClick={() => f.go('details', { ...form, careType: t })}>
              <strong>{t}</strong><Icon name={t === form.careType ? 'check' : 'arrow'} size={18} /></button>)}
            {page === 'details' && <ProfileFields flow={f} />}
            {(page === 'link' || page === 'join') && (f.patient ?
              <div className="cc-invite"><strong>Join {f.patient}’s Care Circle</strong>
                <p>You’ll be able to view and add people and memories.</p>
                <button type="button" onClick={() => f.change({ destination: '' })}>Use another invitation</button></div> :
              <label>Patient email or join code<input required maxLength={254} value={form.destination}
                onChange={e => f.change({ destination: e.target.value })} placeholder="Email address, code or invite link" />
                <small>A valid invitation connects you immediately. An email request needs patient approval.</small></label>)}
            {page === 'review' && <div className="cc-review">
              <img src={state?.profile.photoUrl || ''} alt="Your profile" />
              <strong>{form.name}</strong>
              <small>{f.isPatient ? 'Patient' : 'Caregiver · ' + form.careType}</small>
              {[['Birthday',form.birthday],['Relation', form.relation],['Phone',!f.isPatient && form.phone],
                ['Care Circle',!f.editing && !f.isPatient && (f.patient || form.destination)]].map(([label,value]) =>
                value ? <div className="cc-line" key={String(label)}><span>{label}</span><b>{value}</b></div> : null)}
            </div>}
            {page === 'manage' && state && <Manage flow={f} />}
            {f.error && <p className="cc-error" role="alert">{f.error}</p>}
            {page === 'loading' && f.error && <button type="button" onClick={f.load}>Try again</button>}
            {f.notice && <p role="status">{f.notice}</p>}
            {hasNext && <button className="button button-primary" disabled={busy}>{busy ? 'Please wait…' : f.action}<Icon name="arrow" size={18} /></button>}
            {page !== 'role' && page !== 'loading' && page !== 'manage' &&
              <button className="cc-back" type="button" onClick={f.back}>Back</button>}
          </fieldset>
        </form>
      </section>
    </div>
  </main>;
}
