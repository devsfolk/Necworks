import {AdminLoginForm} from '@/components/admin/AdminLoginForm';

export default function AdminLoginPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());

  return (
    <main className="admin-login page-container">
      <section className="admin-panel admin-login__panel" aria-labelledby="admin-login-title">
        <p className="admin-eyebrow">National Engineering Co.</p>
        <h1 id="admin-login-title">Admin sign in</h1>
        {configured ? <AdminLoginForm /> : <p className="admin-notice" role="status">Supabase is not configured</p>}
      </section>
    </main>
  );
}
