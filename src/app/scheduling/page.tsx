"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import Link from "next/link";

const marketplaceSupabase = createClient(
  process.env.NEXT_PUBLIC_MARKETPLACE_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_MARKETPLACE_SUPABASE_ANON_KEY!
);

type Appointment = {
  id: string;
  provider_id?: string;
  patient_name?: string;
  patient_email?: string;
  patient_phone?: string;
  reason_for_visit?: string;
  appointment_type?: string;
  appointment_date?: string;
  appointment_time?: string;
  status?: string;
  zoom_link?: string;
  created_at?: string;
  updated_at?: string;
};

export default function SchedulingPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  function getTelehealthLink(id: string) {
    if (typeof window === "undefined") {
      return `/telehealth?appointment=${id}`;
    }

    return `${window.location.origin}/telehealth?appointment=${id}`;
  }

  async function loadAppointments() {
    setLoading(true);
    setMessage("");

    const { data, error } = await marketplaceSupabase
      .from("appointments")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    setAppointments(data || []);
    setLoading(false);
  }

  async function updateStatus(id: string, status: "accepted" | "cancelled") {
    setMessage("");
    setUpdatingId(id);

    const appointment = appointments.find((a) => a.id === id);

    if (!appointment) {
      setMessage("Appointment not found.");
      setUpdatingId(null);
      return;
    }

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === id
          ? { ...a, status, updated_at: new Date().toISOString() }
          : a
      )
    );

    const { data, error } = await marketplaceSupabase
      .from("appointments")
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select();

    if (error) {
      setMessage(`Supabase update failed: ${error.message}`);
      setUpdatingId(null);
      await loadAppointments();
      return;
    }

    if (!data || data.length === 0) {
      setMessage("Supabase updated 0 rows. Check Row Level Security.");
      setUpdatingId(null);
      await loadAppointments();
      return;
    }

    if (appointment.patient_email) {
      const emailRes = await fetch("/api/appointment-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patientEmail: appointment.patient_email,
          patientName: appointment.patient_name,
          status,
          appointmentDate: appointment.appointment_date,
          appointmentTime: appointment.appointment_time,
          appointmentType: appointment.appointment_type,
          reasonForVisit: appointment.reason_for_visit,
        }),
      });

      const emailText = await emailRes.text();

      if (!emailRes.ok) {
        setMessage(`Appointment ${status}, but email failed: ${emailText}`);
        setUpdatingId(null);
        return;
      }
    }

    setMessage(
      status === "accepted"
        ? "Appointment accepted and confirmation email sent."
        : "Appointment cancelled and cancellation email sent."
    );

    setUpdatingId(null);
  }

  async function createTelehealthLink(id: string) {
    setMessage("");
    setUpdatingId(id);

    const appointment = appointments.find((a) => a.id === id);

    if (!appointment) {
      setMessage("Appointment not found.");
      setUpdatingId(null);
      return;
    }

    const telehealthLink = getTelehealthLink(id);

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              zoom_link: telehealthLink,
              updated_at: new Date().toISOString(),
            }
          : a
      )
    );

    const { data, error } = await marketplaceSupabase
      .from("appointments")
      .update({
        zoom_link: telehealthLink,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select();

    if (error) {
      setMessage(`Telehealth link save failed: ${error.message}`);
      setUpdatingId(null);
      await loadAppointments();
      return;
    }

    if (!data || data.length === 0) {
      setMessage("Telehealth link saved 0 rows. Check Row Level Security.");
      setUpdatingId(null);
      await loadAppointments();
      return;
    }

    if (appointment.patient_email) {
      await fetch("/api/telehealth-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patientEmail: appointment.patient_email,
          patientName: appointment.patient_name,
          telehealthLink,
        }),
      });
    }

    setMessage("Telehealth visit link created and emailed to patient.");
    setUpdatingId(null);
  }

  useEffect(() => {
    loadAppointments();
  }, []);

  return (
    <main style={styles.page}>
      <aside style={styles.sidebar}>
        <div style={styles.logo}>M</div>
        <div style={styles.brand}>MAJ HEALTHCARE OS</div>
        <h2 style={styles.sideTitle}>Command Center</h2>

        <Nav href="/dashboard" label="Command Center" />
        <Nav href="/scheduling" label="Appointment Scheduling" active />
        <Nav href="/claims" label="Denied Claim Recovery" />
        <Nav href="/risk" label="Prior Authorization" />
        <Nav href="/scribe" label="Clinical Documentation Assistant" />
        <Nav href="/telehealth" label="Telehealth" />
      </aside>

      <section style={styles.content}>
        <p style={styles.kicker}>APPOINTMENT SCHEDULING</p>
        <h1 style={styles.title}>Provider Appointment Dashboard</h1>

        <p style={styles.subtitle}>
          Appointments booked from MAJ Care Connect will appear here. Providers
          can accept, cancel, create telehealth meetings, and move patients into
          documentation or claim workflows.
        </p>

        <div style={styles.metricsGrid}>
          <Metric title="Total Appointments" value={String(appointments.length)} />
          <Metric
            title="Pending"
            value={String(
              appointments.filter((a) => !a.status || a.status === "pending")
                .length
            )}
          />
          <Metric
            title="Accepted"
            value={String(
              appointments.filter((a) => a.status === "accepted").length
            )}
          />
          <Metric
            title="Cancelled"
            value={String(
              appointments.filter((a) => a.status === "cancelled").length
            )}
          />
        </div>

        {message && <div style={styles.message}>{message}</div>}

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <p style={styles.sectionLabel}>LIVE APPOINTMENTS</p>
              <h2 style={styles.cardTitle}>Patient Booking Requests</h2>
            </div>

            <button style={styles.refreshButton} onClick={loadAppointments}>
              Refresh
            </button>
          </div>

          {loading ? (
            <p>Loading appointments...</p>
          ) : appointments.length === 0 ? (
            <p style={styles.empty}>
              No appointments found yet. Once patients book on MAJ Care Connect,
              they will appear here.
            </p>
          ) : (
            <div style={styles.appointmentGrid}>
              {appointments.map((appt) => {
                const isAccepted = appt.status === "accepted";
                const isCancelled = appt.status === "cancelled";
                const isUpdating = updatingId === appt.id;
                const telehealthLink = getTelehealthLink(appt.id);

                return (
                  <div key={appt.id} style={styles.appointmentCard}>
                    <div style={styles.appointmentTop}>
                      <div>
                        <h3 style={styles.patientName}>
                          {appt.patient_name || "Unnamed Patient"}
                        </h3>
                        <p style={styles.gray}>
                          {appt.patient_email || "No email"} ·{" "}
                          {appt.patient_phone || "No phone"}
                        </p>
                      </div>

                      <span style={getStatusStyle(appt.status)}>
                        {appt.status || "pending"}
                      </span>
                    </div>

                    <div style={styles.detailsGrid}>
                      <Info label="Date" value={appt.appointment_date || "—"} />
                      <Info label="Time" value={appt.appointment_time || "—"} />
                      <Info
                        label="Type"
                        value={appt.appointment_type || "Not specified"}
                      />
                    </div>

                    <div style={styles.reasonBox}>
                      <strong>Reason for visit</strong>
                      <p>{appt.reason_for_visit || "Not documented"}</p>
                    </div>

                    {appt.zoom_link && (
                      <div style={styles.linkBox}>
                        <strong>Telehealth Link:</strong>
                        <br />
                        <a href={telehealthLink} target="_blank" rel="noreferrer">
                          {telehealthLink}
                        </a>
                      </div>
                    )}

                    <div style={styles.actions}>
                      {isAccepted ? (
                        <button style={styles.acceptedButton} disabled>
                          Accepted
                        </button>
                      ) : (
                        <button
                          style={styles.acceptButton}
                          disabled={isUpdating}
                          onClick={() => updateStatus(appt.id, "accepted")}
                        >
                          {isUpdating ? "Updating..." : "Accept"}
                        </button>
                      )}

                      {isCancelled ? (
                        <button style={styles.cancelledButton} disabled>
                          Cancelled
                        </button>
                      ) : (
                        <button
                          style={styles.cancelButton}
                          disabled={isUpdating}
                          onClick={() => updateStatus(appt.id, "cancelled")}
                        >
                          {isUpdating ? "Updating..." : "Cancel"}
                        </button>
                      )}

                      {appt.zoom_link ? (
                        <a
                          href={telehealthLink}
                          target="_blank"
                          rel="noreferrer"
                          style={styles.telehealthButton}
                        >
                          Open Telehealth Visit
                        </a>
                      ) : (
                        <button
                          style={styles.telehealthButton}
                          disabled={isUpdating}
                          onClick={() => createTelehealthLink(appt.id)}
                        >
                          {isUpdating ? "Creating..." : "Create Telehealth Visit"}
                        </button>
                      )}

                      <Link href="/scribe" style={styles.lightButton}>
                        Start Note
                      </Link>

                      <Link href="/risk" style={styles.lightButton}>
                        Prior Auth
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

function Nav({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      style={{
        display: "block",
        textDecoration: "none",
        marginBottom: 10,
        padding: "14px 16px",
        borderRadius: 16,
        background: active ? "rgba(255,255,255,0.12)" : "transparent",
        color: "white",
        fontWeight: 800,
      }}
    >
      {label}
    </Link>
  );
}

function Metric({ title, value }: { title: string; value: string }) {
  return (
    <div style={styles.metric}>
      <p style={styles.smallLabel}>{title}</p>
      <h3 style={styles.metricValue}>{value}</h3>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p style={styles.smallLabel}>{label}</p>
      <strong>{value}</strong>
    </div>
  );
}

function getStatusStyle(status?: string): React.CSSProperties {
  if (status === "accepted") return styles.acceptedPill;
  if (status === "cancelled") return styles.cancelledPill;
  return styles.pendingPill;
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    display: "grid",
    gridTemplateColumns: "280px 1fr",
    background: "#eef5ff",
    fontFamily: "Inter, Arial, sans-serif",
  },
  sidebar: {
    background: "linear-gradient(180deg,#07111f,#101d35)",
    color: "white",
    padding: 30,
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: 14,
    background: "linear-gradient(135deg,#60a5fa,#2563eb)",
    display: "grid",
    placeItems: "center",
    fontWeight: 900,
    marginBottom: 16,
  },
  brand: {
    fontSize: 12,
    fontWeight: 900,
    letterSpacing: "0.08em",
    color: "#93c5fd",
    marginBottom: 8,
  },
  sideTitle: {
    fontSize: 34,
    lineHeight: 1.05,
    marginBottom: 28,
  },
  content: {
    padding: 36,
  },
  kicker: {
    fontSize: 12,
    letterSpacing: 2,
    color: "#2563eb",
    fontWeight: 900,
  },
  title: {
    fontSize: 54,
    margin: 0,
    color: "#111827",
    fontWeight: 900,
    letterSpacing: "-0.05em",
  },
  subtitle: {
    fontSize: 18,
    color: "#64748b",
    maxWidth: 900,
    lineHeight: 1.7,
  },
  metricsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4,1fr)",
    gap: 18,
    marginTop: 24,
  },
  metric: {
    background: "white",
    borderRadius: 24,
    padding: 24,
    boxShadow: "0 18px 40px rgba(15,23,42,.07)",
  },
  smallLabel: {
    fontSize: 12,
    textTransform: "uppercase",
    color: "#64748b",
    fontWeight: 900,
    letterSpacing: 1,
  },
  metricValue: {
    fontSize: 34,
    margin: 0,
    color: "#111827",
  },
  message: {
    marginTop: 20,
    padding: 16,
    borderRadius: 18,
    background: "#fef3c7",
    color: "#92400e",
    fontWeight: 800,
  },
  card: {
    marginTop: 28,
    background: "white",
    borderRadius: 32,
    padding: 30,
    boxShadow: "0 20px 50px rgba(15,23,42,.08)",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
  },
  sectionLabel: {
    color: "#2563eb",
    fontSize: 12,
    fontWeight: 900,
    letterSpacing: 1.5,
  },
  cardTitle: {
    fontSize: 30,
    marginTop: 6,
    color: "#111827",
  },
  refreshButton: {
    padding: "12px 18px",
    borderRadius: 14,
    border: "none",
    background: "#111827",
    color: "white",
    fontWeight: 900,
    cursor: "pointer",
  },
  empty: {
    color: "#64748b",
    lineHeight: 1.7,
  },
  appointmentGrid: {
    display: "grid",
    gap: 18,
    marginTop: 18,
  },
  appointmentCard: {
    border: "1px solid #e5e7eb",
    borderRadius: 24,
    padding: 22,
    background: "#f8fafc",
  },
  appointmentTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: 20,
    alignItems: "flex-start",
  },
  patientName: {
    margin: 0,
    fontSize: 22,
    color: "#111827",
  },
  gray: {
    color: "#64748b",
  },
  detailsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3,1fr)",
    gap: 14,
    marginTop: 18,
    background: "white",
    padding: 18,
    borderRadius: 18,
  },
  reasonBox: {
    marginTop: 18,
    background: "white",
    padding: 18,
    borderRadius: 18,
    color: "#334155",
  },
  linkBox: {
    marginTop: 18,
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    padding: 18,
    borderRadius: 18,
    color: "#1e3a8a",
    wordBreak: "break-word",
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 18,
  },
  acceptButton: {
    padding: "12px 16px",
    borderRadius: 14,
    border: "none",
    background: "#16a34a",
    color: "white",
    fontWeight: 900,
    cursor: "pointer",
  },
  acceptedButton: {
    padding: "12px 16px",
    borderRadius: 14,
    border: "none",
    background: "#dcfce7",
    color: "#166534",
    fontWeight: 900,
    cursor: "not-allowed",
  },
  cancelButton: {
    padding: "12px 16px",
    borderRadius: 14,
    border: "none",
    background: "#dc2626",
    color: "white",
    fontWeight: 900,
    cursor: "pointer",
  },
  cancelledButton: {
    padding: "12px 16px",
    borderRadius: 14,
    border: "none",
    background: "#fee2e2",
    color: "#991b1b",
    fontWeight: 900,
    cursor: "not-allowed",
  },
  lightButton: {
    padding: "12px 16px",
    borderRadius: 14,
    background: "white",
    border: "1px solid #e5e7eb",
    color: "#111827",
    fontWeight: 900,
    textDecoration: "none",
  },
  telehealthButton: {
    padding: "12px 16px",
    borderRadius: 14,
    border: "none",
    background: "#2563eb",
    color: "white",
    fontWeight: 900,
    textDecoration: "none",
    cursor: "pointer",
  },
  pendingPill: {
    background: "#fef3c7",
    color: "#92400e",
    padding: "8px 12px",
    borderRadius: 999,
    fontWeight: 900,
  },
  acceptedPill: {
    background: "#dcfce7",
    color: "#166534",
    padding: "8px 12px",
    borderRadius: 999,
    fontWeight: 900,
  },
  cancelledPill: {
    background: "#fee2e2",
    color: "#991b1b",
    padding: "8px 12px",
    borderRadius: 999,
    fontWeight: 900,
  },
};