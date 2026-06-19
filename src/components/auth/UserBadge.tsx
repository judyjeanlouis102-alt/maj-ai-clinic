type UserBadgeProps = {
fullName?: string | null;
email?: string | null;
clinicName?: string | null;
role?: string | null;
};

export default function UserBadge({
fullName,
email,
clinicName,
role,
}: UserBadgeProps) {
const initials = (fullName || email || "U")
.split(" ")
.map((part) => part[0])
.join("")
.slice(0, 2)
.toUpperCase();

return (
<div
style={{
display: "flex",
alignItems: "center",
gap: 12,
background: "#fff",
border: "1px solid #e5e7eb",
borderRadius: 16,
padding: "10px 14px",
}}
>
<div
style={{
width: 38,
height: 38,
borderRadius: "999px",
background: "#dbeafe",
color: "#1d4ed8",
display: "grid",
placeItems: "center",
fontWeight: 900,
}}
>
{initials}
</div>

<div style={{ lineHeight: 1.25 }}>
<div style={{ fontWeight: 800, color: "#111827", fontSize: 14 }}>
{fullName || "User"}
</div>
<div style={{ color: "#6b7280", fontSize: 12 }}>
{email || "No email"}
</div>
<div style={{ color: "#2563eb", fontSize: 12, fontWeight: 700 }}>
{(clinicName || "Clinic") + " • " + (role || "member")}
</div>
</div>
</div>
);
}
