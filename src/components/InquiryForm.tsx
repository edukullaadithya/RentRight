import { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import type { Property } from '../types';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { Button } from './ui/Button';
import { Field, Input, Textarea } from './ui/Field';

export function InquiryForm({ property }: { property: Property }) {
  const { user } = useAuth();
  const { addInquiry } = useStore();
  const { notify } = useToast();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError('Enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.');
    if (message.trim().length < 10) return setError('Write at least 10 characters.');
    addInquiry({
      propertyId: property.id,
      userId: user?.id,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      message: message.trim(),
    });
    setError('');
    setMessage('');
    setSent(true);
    notify('Inquiry sent to the property admin');
  };

  if (sent) {
    return (
      <div className="rounded-xl border border-forest/20 bg-forest-soft p-5">
        <div className="flex items-center gap-2 font-medium text-forest">
          <MessageSquare className="size-4" />Inquiry sent
        </div>
        <p className="mt-1.5 text-sm text-ink/80">
          Thanks, {name.split(' ')[0]}. The property manager has received your message and will reply to {email}.
        </p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={() => setSent(false)}>
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name">{(id) => <Input id={id} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="Rohan Mehta" />}</Field>
        <Field label="Phone (optional)">{(id) => <Input id={id} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98xxx xxxxx" />}</Field>
      </div>
      <Field label="Email">{(id) => <Input id={id} type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} placeholder="you@example.com" />}</Field>
      <Field label="Question for the owner" error={error}>
        {(id) => (
          <Textarea
            id={id}
            rows={3}
            maxLength={1000}
            value={message}
            onChange={(e) => { setMessage(e.target.value); setError(''); }}
            placeholder="Ask about lease terms, deposit flexibility, parking, or move-in dates…"
          />
        )}
      </Field>
      <Button type="submit" variant="secondary" className="self-start">
        <Send className="size-4" />Send inquiry
      </Button>
    </form>
  );
}
